import http from 'node:http';
import { Modality, Type } from '@google/genai';
import { WebSocketServer, WebSocket } from 'ws';
import { Database } from '../db';
import { resolveSessionFromSql } from '../../src/db/persistence';
import { AUTH_COOKIE_NAME } from '../middleware/csrf';
import { getAllowedOrigins, isWebSocketOriginAllowed } from '../middleware/originPolicy';
import { AMI_MODELS, createMemoryRecord, getAmiLiveGeminiClient } from './amiService';
import { getAiCostConfig } from './aiCostConfig';
import { AiCostControlService, CreditReservation } from './aiCostControlService';
import type { AmiAgentMode, AmiVoiceName } from '../../src/types/ami';
import {
  STUDY_ONLY_ERROR_CODE,
  STUDY_ONLY_REFUSAL_MESSAGE,
  STUDY_ONLY_SYSTEM_POLICY,
  evaluateStudyRelevance,
} from './studyGuardrail';

const VALID_VOICES = new Set<AmiVoiceName>(['Zephyr', 'Puck', 'Charon', 'Kore', 'Fenrir']);
const VALID_TABS = new Set([
  'dashboard',
  'learn',
  'practice',
  'copilot',
  'create',
  'planner',
  'focus',
  'mentor',
  'simulations',
  'intelligence',
  'study-rooms',
  'ami',
]);

function parseCookiesHeader(cookieHeader?: string): Record<string, string> {
  const out: Record<string, string> = {};
  if (!cookieHeader) return out;
  for (const part of cookieHeader.split(';')) {
    const idx = part.indexOf('=');
    if (idx <= 0) continue;
    const key = part.slice(0, idx).trim();
    const val = part.slice(idx + 1).trim();
    if (key) {
      try {
        out[key] = decodeURIComponent(val);
      } catch {
        out[key] = val;
      }
    }
  }
  return out;
}

export async function authenticateUpgradeRequest(request: http.IncomingMessage): Promise<{ userId: string } | null> {
  const authHeader = String(request.headers.authorization || '');
  let token = '';
  if (authHeader.startsWith('Bearer ')) {
    token = authHeader.slice(7).trim();
  }
  if (!token) {
    const cookies = parseCookiesHeader(request.headers.cookie);
    token = cookies[AUTH_COOKIE_NAME] || '';
  }
  if (!token || token === 'null' || token === 'undefined' || token.length < 8 || token.length > 4096 || /\s/.test(token)) {
    return null;
  }

  const sessionUser = Database.getSessionUser(token);
  if (sessionUser?.id) {
    return { userId: sessionUser.id };
  }

  const sqlResolved = await resolveSessionFromSql(token).catch(() => null);
  if (sqlResolved?.user?.id) {
    Database.cacheResolvedSqlIdentity({ ...sqlResolved, token });
    return { userId: sqlResolved.user.id };
  }
  return null;
}

class AmiLiveHubService {
  private wss: WebSocketServer | null = null;

  attachWebSocketServer(
    server: http.Server,
    allowedOrigins: ReadonlySet<string> = getAllowedOrigins()
  ): WebSocketServer {
    if (this.wss) return this.wss;

    const wss = new WebSocketServer({ noServer: true });
    this.wss = wss;

    server.on('upgrade', (request, socket, head) => {
      const urlPath = (request.url || '').split('?')[0];
      if (urlPath !== '/ws/ami-live') {
        return;
      }
      if (!isWebSocketOriginAllowed(request, allowedOrigins)) {
        socket.write('HTTP/1.1 403 Forbidden\r\nConnection: close\r\n\r\n');
        socket.destroy();
        return;
      }

      void authenticateUpgradeRequest(request)
        .then((identity) => {
          if (!identity) {
            socket.write('HTTP/1.1 401 Unauthorized\r\nConnection: close\r\n\r\n');
            socket.destroy();
            return;
          }
          wss.handleUpgrade(request, socket, head, (ws) => {
            (ws as any).__amiUserId = identity.userId;
            wss.emit('connection', ws, request);
          });
        })
        .catch(() => {
          socket.destroy();
        });
    });

    wss.on('connection', (ws: WebSocket) => {
      const userId: string = (ws as any).__amiUserId;
      let liveSession: any = null;
      let closed = false;
      let sessionSeq = 0;
      let activeReservation: CreditReservation | null = null;
      let activeModel = getAiCostConfig().models.live || AMI_MODELS.live;
      let sessionStartedAt = 0;
      let sessionReady = false;
      let estInputChars = 0;
      let estOutputChars = 0;
      let estAudioInBytes = 0;
      let estAudioOutBytes = 0;

      const settleActiveSession = async (success: boolean, errorCode?: string) => {
        if (!activeReservation && estInputChars === 0 && estOutputChars === 0 && estAudioInBytes === 0 && estAudioOutBytes === 0) {
          return;
        }
        const reservation = activeReservation;
        activeReservation = null;
        const inputTokens = Math.max(0, Math.ceil(estInputChars / 4) + Math.ceil(estAudioInBytes / 640));
        const outputTokens = Math.max(0, Math.ceil(estOutputChars / 4) + Math.ceil(estAudioOutBytes / 640));
        const latencyMs = sessionStartedAt ? Date.now() - sessionStartedAt : 0;
        estInputChars = 0;
        estOutputChars = 0;
        estAudioInBytes = 0;
        estAudioOutBytes = 0;
        sessionStartedAt = 0;
        try {
          await AiCostControlService.recordUsageOutcome({
            reservation: reservation || undefined,
            userId,
            feature: 'ami_live',
            model: activeModel,
            tier: 'live',
            inputTokens,
            outputTokens,
            cacheHit: false,
            cacheLayer: 'none',
            latencyMs,
            success: success && sessionReady,
            errorCode,
          });
        } catch {
          // Avoid unhandled rejection inside WS close path
        }
        sessionReady = false;
      };

      const sendJson = (payload: unknown) => {
        if (!closed && ws.readyState === WebSocket.OPEN) {
          ws.send(JSON.stringify(payload));
        }
      };

      const closeUpstream = (success = true, errorCode?: string) => {
        if (liveSession) {
          const toClose = liveSession;
          liveSession = null;
          try {
            toClose.close();
          } catch {
            // ignore close error
          }
        }
        void settleActiveSession(success, errorCode);
      };

      const startLiveSession = async (opts?: {
        voiceName?: AmiVoiceName;
        agentMode?: AmiAgentMode;
        systemPromptAddon?: string;
      }) => {
        const mySeq = ++sessionSeq;
        closeUpstream(true);
        const ai = getAmiLiveGeminiClient();
        if (!ai) {
          sendJson({
            type: 'error',
            error: 'Gemini API key is not configured on the server.',
          });
          return;
        }

        const focusCheck = evaluateStudyRelevance(opts?.systemPromptAddon || '');
        if (!focusCheck.allowed) {
          sendJson({
            type: 'error',
            code: STUDY_ONLY_ERROR_CODE,
            error: focusCheck.message || STUDY_ONLY_REFUSAL_MESSAGE,
          });
          return;
        }

        const cfg = getAiCostConfig();
        activeModel = cfg.models.live || AMI_MODELS.live;
        try {
          activeReservation = await AiCostControlService.reserveForRequest({
            userId,
            feature: 'ami_live',
          });
        } catch (policyErr: any) {
          sendJson({
            type: 'error',
            error: policyErr?.message || 'AI live voice usage limit or credit threshold reached.',
            code: policyErr?.code,
          });
          return;
        }
        sessionStartedAt = Date.now();
        sessionReady = false;
        estInputChars = 0;
        estOutputChars = 0;
        estAudioInBytes = 0;
        estAudioOutBytes = 0;

        const voiceName: AmiVoiceName = VALID_VOICES.has(opts?.voiceName as AmiVoiceName)
          ? (opts!.voiceName as AmiVoiceName)
          : 'Zephyr';

        const memories = Database.listAmiMemories(userId)
          .slice(0, 6)
          .map((m) => `- ${m.title}: ${m.content.slice(0, 120)}`)
          .join('\n');

        const systemInstruction = `${STUDY_ONLY_SYSTEM_POLICY}

AMI Live Voice in Learn.co (Study-Only Tutor). Natural, concise spoken responses strictly focused on studying, coursework, academic topics, coding, or exam preparation. If spoken audio, text, or camera video shows non-study/personal errands, entertainment, shopping, recipes, or casual misuse, refuse clearly: "${STUDY_ONLY_REFUSAL_MESSAGE}"
${opts?.systemPromptAddon ? `Study Focus: ${String(opts.systemPromptAddon).slice(0, 220)}` : ''}
${memories ? `Study Memory:\n${memories}` : ''}
Tools: save_memory (study preferences/goals only), navigate_tab (open Learn.co tab).`;
        estInputChars += systemInstruction.length;

        try {
          let setupErrorForwarded = false;
          const connectedSession = await ai.live.connect({
            model: activeModel,
            config: {
              responseModalities: [Modality.AUDIO],
              speechConfig: {
                voiceConfig: {
                  prebuiltVoiceConfig: { voiceName },
                },
              },
              inputAudioTranscription: {},
              outputAudioTranscription: {},
              systemInstruction,
              tools: [
                {
                  functionDeclarations: [
                    {
                      name: 'save_memory',
                      description: 'Save a user study preference, goal, or note to the Personal Memory Vault.',
                      parameters: {
                        type: Type.OBJECT,
                        properties: {
                          title: { type: Type.STRING },
                          content: { type: Type.STRING },
                          category: { type: Type.STRING },
                        },
                        required: ['title', 'content'],
                      },
                    },
                    {
                      name: 'navigate_tab',
                      description: 'Navigate Learn.co to a workspace tab like practice, planner, focus, learn, create, or mentor.',
                      parameters: {
                        type: Type.OBJECT,
                        properties: {
                          tabId: { type: Type.STRING },
                        },
                        required: ['tabId'],
                      },
                    },
                  ],
                },
              ],
            },
            callbacks: {
              onmessage: (message: any) => {
                if (closed || mySeq !== sessionSeq) return;
                const sc = message?.serverContent;
                if (sc?.interrupted) {
                  sendJson({ type: 'interrupted' });
                }
                if (sc?.inputTranscription?.text) {
                  estInputChars += String(sc.inputTranscription.text).length;
                  sendJson({
                    type: 'input_transcript',
                    text: sc.inputTranscription.text,
                  });
                }
                if (sc?.outputTranscription?.text) {
                  estOutputChars += String(sc.outputTranscription.text).length;
                  sendJson({
                    type: 'output_transcript',
                    text: sc.outputTranscription.text,
                  });
                }
                if (Array.isArray(sc?.modelTurn?.parts)) {
                  for (const part of sc.modelTurn.parts) {
                    if (
                      part?.inlineData?.data &&
                      (!part.inlineData.mimeType || String(part.inlineData.mimeType).startsWith('audio/'))
                    ) {
                      estAudioOutBytes += Math.floor((String(part.inlineData.data).length * 3) / 4);
                      sendJson({
                        type: 'audio_out',
                        mimeType: part.inlineData.mimeType || 'audio/pcm;rate=24000',
                        data: part.inlineData.data,
                      });
                    } else if (part?.text) {
                      estOutputChars += String(part.text).length;
                      sendJson({ type: 'output_text', text: part.text });
                    }
                  }
                }
                if (sc?.turnComplete) {
                  sendJson({ type: 'turn_complete' });
                }

                if (Array.isArray(message?.toolCall?.functionCalls)) {
                  const responses: any[] = [];
                  for (const fc of message.toolCall.functionCalls) {
                    const args = fc?.args || {};
                    if (fc.name === 'save_memory') {
                      try {
                        const memCheck = evaluateStudyRelevance([
                          String(args.title || ''),
                          String(args.content || ''),
                        ]);
                        if (!memCheck.allowed) {
                          responses.push({
                            id: fc.id,
                            name: fc.name,
                            response: { ok: false, error: STUDY_ONLY_REFUSAL_MESSAGE },
                          });
                        } else {
                          const saved = createMemoryRecord(userId, {
                            title: String(args.title || 'Live Voice Note'),
                            content: String(args.content || ''),
                            category: args.category,
                            importance: 'medium',
                          });
                          sendJson({ type: 'tool_action', action: 'memory_saved', memory: saved });
                          responses.push({
                            id: fc.id,
                            name: fc.name,
                            response: { ok: true, id: saved.id },
                          });
                        }
                      } catch (err: any) {
                        responses.push({
                          id: fc.id,
                          name: fc.name,
                          response: { ok: false, error: err?.message || 'Failed to save memory' },
                        });
                      }
                    } else if (fc.name === 'navigate_tab') {
                      const requestedTab = String(args.tabId || '').trim();
                      if (VALID_TABS.has(requestedTab)) {
                        sendJson({ type: 'tool_action', action: 'navigate_tab', tabId: requestedTab });
                        responses.push({ id: fc.id, name: fc.name, response: { ok: true, tabId: requestedTab } });
                      } else {
                        responses.push({ id: fc.id, name: fc.name, response: { ok: false, error: 'Unsupported tab' } });
                      }
                    } else {
                      responses.push({ id: fc.id, name: fc.name, response: { ok: false, error: 'Unknown tool' } });
                    }
                  }
                  if (responses.length > 0 && liveSession) {
                    try {
                      liveSession.sendToolResponse({ functionResponses: responses });
                    } catch {
                      // ignore send error on closing session
                    }
                  }
                }
              },
              onerror: (err: any) => {
                if (closed || mySeq !== sessionSeq) return;
                setupErrorForwarded = true;
                void settleActiveSession(false, 'LIVE_UPSTREAM_ERROR');
                sendJson({
                  type: 'error',
                  error: err?.message || 'Live voice session encountered an upstream error.',
                });
              },
              onclose: (event: any) => {
                if (mySeq !== sessionSeq) return;
                liveSession = null;
                void settleActiveSession(sessionReady, sessionReady ? undefined : 'LIVE_CLOSED_EARLY');
                if (closed) return;
                const code = Number(event?.code);
                const reason = typeof event?.reason === 'string' ? event.reason.trim() : '';
                if (!setupErrorForwarded && ((Number.isFinite(code) && code !== 1000 && code !== 1005) || reason)) {
                  setupErrorForwarded = true;
                  sendJson({
                    type: 'error',
                    error: reason || `Live voice connection closed unexpectedly (code ${code}).`,
                  });
                }
                sendJson({ type: 'closed' });
              },
            },
          });

          if (closed || mySeq !== sessionSeq) {
            try {
              connectedSession.close();
            } catch {
              // ignore
            }
            void settleActiveSession(false, 'CLIENT_CANCELLED');
            return;
          }

          liveSession = connectedSession;
          sessionReady = true;
          sendJson({ type: 'ready', model: activeModel, voiceName });
        } catch (err: any) {
          if (mySeq !== sessionSeq) return;
          liveSession = null;
          void settleActiveSession(false, 'LIVE_CONNECT_FAILED');
          sendJson({
            type: 'error',
            error: err?.message || 'Unable to connect to Gemini Live Voice.',
          });
        }
      };

      ws.on('message', (raw) => {
        try {
          const msg = JSON.parse(raw.toString());
          if (msg.type === 'start') {
            void startLiveSession({
              voiceName: msg.voiceName,
              agentMode: msg.agentMode,
              systemPromptAddon: msg.systemPromptAddon,
            });
          } else if (msg.type === 'stop') {
            sessionSeq += 1;
            closeUpstream(true);
            sendJson({ type: 'closed' });
          } else if (msg.type === 'audio_pcm' && liveSession && typeof msg.data === 'string') {
            estAudioInBytes += Math.floor((msg.data.length * 3) / 4);
            liveSession.sendRealtimeInput({
              audio: {
                data: msg.data,
                mimeType: 'audio/pcm;rate=16000',
              },
            });
          } else if (msg.type === 'video_frame' && liveSession && typeof msg.data === 'string') {
            estInputChars += 250;
            liveSession.sendRealtimeInput({
              video: {
                data: msg.data,
                mimeType: 'image/jpeg',
              },
            });
          } else if (msg.type === 'text_turn' && typeof msg.text === 'string' && msg.text.trim()) {
            const cleanText = msg.text.trim().slice(0, 2000);
            const textVerdict = evaluateStudyRelevance(cleanText);
            if (!textVerdict.allowed) {
              sendJson({
                type: 'error',
                code: STUDY_ONLY_ERROR_CODE,
                error: textVerdict.message || STUDY_ONLY_REFUSAL_MESSAGE,
              });
              return;
            }
            if (!liveSession) return;
            estInputChars += cleanText.length;
            if (typeof liveSession.sendClientContent === 'function') {
              liveSession.sendClientContent({
                turns: [{ role: 'user', parts: [{ text: cleanText }] }],
                turnComplete: true,
              });
            } else {
              liveSession.sendRealtimeInput({ text: cleanText });
            }
          }
        } catch {
          sendJson({ type: 'error', error: 'Malformed live session message.' });
        }
      });

      ws.on('close', () => {
        closed = true;
        sessionSeq += 1;
        closeUpstream(true);
      });
    });

    return wss;
  }

  /** Close all active AMI live WebSocket clients and release the server. */
  close() {
    if (!this.wss) return;
    for (const client of this.wss.clients) {
      try {
        client.close(1001, 'Server shutting down');
      } catch {
        // Ignore already-closed sockets
      }
    }
    try {
      this.wss.close();
    } catch {
      // Ignore close errors during shutdown
    }
    this.wss = null;
  }
}

export const amiLiveHub = new AmiLiveHubService();
