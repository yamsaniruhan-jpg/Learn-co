import http from 'node:http';
import { Modality, Type } from '@google/genai';
import { WebSocketServer, WebSocket } from 'ws';
import { Database } from '../db';
import { resolveSessionFromSql } from '../../src/db/persistence';
import { AUTH_COOKIE_NAME } from '../middleware/csrf';
import { AMI_MODELS, createMemoryRecord, getAmiLiveGeminiClient } from './amiService';
import type { AmiAgentMode, AmiVoiceName } from '../../src/types/ami';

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
  if (!token || token === 'null' || token === 'undefined') {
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

  attachWebSocketServer(server: http.Server): WebSocketServer {
    if (this.wss) return this.wss;

    const wss = new WebSocketServer({ noServer: true });
    this.wss = wss;

    server.on('upgrade', (request, socket, head) => {
      const urlPath = (request.url || '').split('?')[0];
      if (urlPath !== '/ws/ami-live') {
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

      const sendJson = (payload: unknown) => {
        if (!closed && ws.readyState === WebSocket.OPEN) {
          ws.send(JSON.stringify(payload));
        }
      };

      const closeUpstream = () => {
        if (liveSession) {
          const toClose = liveSession;
          liveSession = null;
          try {
            toClose.close();
          } catch {
            // ignore close error
          }
        }
      };

      const startLiveSession = async (opts?: {
        voiceName?: AmiVoiceName;
        agentMode?: AmiAgentMode;
        systemPromptAddon?: string;
      }) => {
        const mySeq = ++sessionSeq;
        closeUpstream();
        const ai = getAmiLiveGeminiClient();
        if (!ai) {
          sendJson({
            type: 'error',
            error: 'Gemini API key is not configured on the server.',
          });
          return;
        }

        const voiceName: AmiVoiceName = VALID_VOICES.has(opts?.voiceName as AmiVoiceName)
          ? (opts!.voiceName as AmiVoiceName)
          : 'Zephyr';

        const memories = Database.listAmiMemories(userId)
          .slice(0, 8)
          .map((m) => `- ${m.title}: ${m.content}`)
          .join('\n');

        const systemInstruction = `You are AMI Live Voice, a calm, concise, intelligent multimodal assistant inside Learn.co.
Speak naturally and clearly in conversational turns; keep answers direct unless asked for depth.
${opts?.systemPromptAddon ? `Session focus: ${String(opts.systemPromptAddon).slice(0, 300)}` : ''}
${memories ? `User Personal Memory Vault:\n${memories}` : ''}
You may call save_memory when the user asks you to remember a preference or project goal, or navigate_tab to open a Learn.co view.`;

        try {
          let setupErrorForwarded = false;
          const connectedSession = await ai.live.connect({
            model: AMI_MODELS.live,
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
                  sendJson({
                    type: 'input_transcript',
                    text: sc.inputTranscription.text,
                  });
                }
                if (sc?.outputTranscription?.text) {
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
                      sendJson({
                        type: 'audio_out',
                        mimeType: part.inlineData.mimeType || 'audio/pcm;rate=24000',
                        data: part.inlineData.data,
                      });
                    } else if (part?.text) {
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
                sendJson({
                  type: 'error',
                  error: err?.message || 'Live voice session encountered an upstream error.',
                });
              },
              onclose: (event: any) => {
                if (mySeq !== sessionSeq) return;
                liveSession = null;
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
            return;
          }

          liveSession = connectedSession;
          sendJson({ type: 'ready', model: AMI_MODELS.live, voiceName });
        } catch (err: any) {
          if (mySeq !== sessionSeq) return;
          liveSession = null;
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
            closeUpstream();
            sendJson({ type: 'closed' });
          } else if (msg.type === 'audio_pcm' && liveSession && typeof msg.data === 'string') {
            liveSession.sendRealtimeInput({
              audio: {
                data: msg.data,
                mimeType: 'audio/pcm;rate=16000',
              },
            });
          } else if (msg.type === 'video_frame' && liveSession && typeof msg.data === 'string') {
            liveSession.sendRealtimeInput({
              video: {
                data: msg.data,
                mimeType: 'image/jpeg',
              },
            });
          } else if (msg.type === 'text_turn' && liveSession && typeof msg.text === 'string' && msg.text.trim()) {
            const cleanText = msg.text.trim().slice(0, 2000);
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
        closeUpstream();
      });
    });

    return wss;
  }
}

export const amiLiveHub = new AmiLiveHubService();
