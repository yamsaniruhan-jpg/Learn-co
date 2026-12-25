import React, { useState, useRef, useEffect, useCallback } from 'react';
import {
  Mic,
  MicOff,
  Camera,
  CameraOff,
  Radio,
  Volume2,
  VolumeX,
  Send,
  Sparkles,
  Square,
  AlertCircle,
  CheckCircle2,
  Loader2,
  Copy,
  Check,
  BookmarkPlus,
  Bot,
  Trash2,
} from 'lucide-react';
import { AuthClient } from '../../services/authClient';
import { AmiClient } from '../../services/amiClient';
import {
  base64PCM16ToFloat32,
  floatTo16BitPCMBase64,
  resampleFloat32,
} from '../../utils/amiAudio';
import { useAmiVoiceInput } from '../../hooks/useAmiVoiceInput';
import {
  evaluateStudyRelevance,
  isStudyRestrictionErrorMessage,
  STUDY_ONLY_ERROR_CODE,
  STUDY_ONLY_REFUSAL_MESSAGE,
} from '../../utils/studyGuardrail';
import type { AmiAgentMode, AmiVoiceName } from '../../types/ami';

interface AmiLiveVoicePanelProps {
  onNavigateToTab?: (tabId: string) => void;
  onMemorySaved?: () => void;
  onSendToAgent?: (prompt: string, agentMode?: AmiAgentMode) => void;
}

interface TranscriptLine {
  id: string;
  speaker: 'you' | 'ami' | 'system';
  text: string;
  timestamp: string;
  streaming?: boolean;
}

const VOICES: Array<{ id: AmiVoiceName; label: string; tone: string }> = [
  { id: 'Zephyr', label: 'Zephyr', tone: 'Balanced & Crisp' },
  { id: 'Puck', label: 'Puck', tone: 'Energetic & Bright' },
  { id: 'Charon', label: 'Charon', tone: 'Deep & Analytical' },
  { id: 'Kore', label: 'Kore', tone: 'Calm & Warm' },
  { id: 'Fenrir', label: 'Fenrir', tone: 'Direct & Focused' },
];

export const AmiLiveVoicePanel: React.FC<AmiLiveVoicePanelProps> = ({
  onNavigateToTab,
  onMemorySaved,
  onSendToAgent,
}) => {
  const [isAuthenticated, setIsAuthenticated] = useState(() => AuthClient.hasSession());
  const [status, setStatus] = useState<'idle' | 'connecting' | 'live' | 'voice_turn' | 'error'>('idle');
  const [voiceName, setVoiceName] = useState<AmiVoiceName>('Zephyr');
  const [micMuted, setMicMuted] = useState(false);
  const [ttsMuted, setTtsMuted] = useState(false);
  const [cameraOn, setCameraOn] = useState(false);
  const [wakeWordEnabled, setWakeWordEnabled] = useState(false);
  const [wakeWordSupported, setWakeWordSupported] = useState(false);
  const [micLevel, setMicLevel] = useState(0);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [copiedTranscript, setCopiedTranscript] = useState(false);
  const [textDraft, setTextDraft] = useState('');
  const [sessionFocus, setSessionFocus] = useState('');
  const [turnPendingReply, setTurnPendingReply] = useState(false);
  const [transcripts, setTranscripts] = useState<TranscriptLine[]>([
    {
      id: 'init-1',
      speaker: 'system',
      text: AuthClient.hasSession()
        ? 'Press Start Live Voice for full-duplex Gemini 3.8 Live voice & optional webcam vision, or speak turns anytime.'
        : 'Guest Voice Turn Mode ready: press Start Voice to speak directly to AMI (microphone dictation + spoken reply). Sign in for real-time Gemini 3.8 Live streaming.',
      timestamp: new Date().toLocaleTimeString(),
    },
  ]);

  const wsRef = useRef<WebSocket | null>(null);
  const sessionReadyRef = useRef<boolean>(false);
  const inputCtxRef = useRef<AudioContext | null>(null);
  const playbackCtxRef = useRef<AudioContext | null>(null);
  const nextPlayTimeRef = useRef<number>(0);
  const activeSourcesRef = useRef<Set<AudioBufferSourceNode>>(new Set());
  const micStreamRef = useRef<MediaStream | null>(null);
  const camStreamRef = useRef<MediaStream | null>(null);
  const videoElRef = useRef<HTMLVideoElement | null>(null);
  const videoTimerRef = useRef<number | null>(null);
  const micSourceRef = useRef<MediaStreamAudioSourceNode | null>(null);
  const processorRef = useRef<ScriptProcessorNode | null>(null);
  const gainRef = useRef<GainNode | null>(null);
  const mutedRef = useRef(false);
  const ttsMutedRef = useRef(false);
  const wakeRecRef = useRef<any>(null);
  const transcriptEndRef = useRef<HTMLDivElement | null>(null);
  const statusRef = useRef(status);
  const turnMicListeningRef = useRef(false);
  const stopTurnMicRef = useRef<() => void>(() => {});
  const stopSessionRef = useRef<() => void>(() => {});

  mutedRef.current = micMuted;
  ttsMutedRef.current = ttsMuted;
  statusRef.current = status;

  useEffect(() => {
    const syncAuth = () => setIsAuthenticated(AuthClient.hasSession());
    window.addEventListener('focus', syncAuth);
    window.addEventListener('storage', syncAuth);
    return () => {
      window.removeEventListener('focus', syncAuth);
      window.removeEventListener('storage', syncAuth);
    };
  }, []);

  useEffect(() => {
    const SpeechRec = (window as any).SpeechRecognition || (window as any).webkitSpeechRecognition;
    setWakeWordSupported(Boolean(SpeechRec));
  }, []);

  useEffect(() => {
    transcriptEndRef.current?.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
  }, [transcripts]);

  const appendLine = useCallback((speaker: TranscriptLine['speaker'], text: string) => {
    const clean = text.trim();
    if (!clean) return;
    setTranscripts((prev) => [
      ...prev.slice(-60).map((item) => (item.streaming ? { ...item, streaming: false } : item)),
      {
        id: `tr-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
        speaker,
        text: clean,
        timestamp: new Date().toLocaleTimeString(),
        streaming: false,
      },
    ]);
  }, []);

  const mergeStreamingTranscript = useCallback((speaker: 'you' | 'ami', chunk: string) => {
    const piece = chunk;
    if (!piece.trim()) return;
    setTranscripts((prev) => {
      const last = prev[prev.length - 1];
      if (last && last.speaker === speaker && last.streaming) {
        const needsSpace =
          last.text.length > 0 &&
          !/[\s\-']$/.test(last.text) &&
          !/^[\s.,!?;:']/.test(piece);
        const merged = `${last.text}${needsSpace ? ' ' : ''}${piece.trimStart()}`;
        return [
          ...prev.slice(0, -1),
          { ...last, text: merged, timestamp: new Date().toLocaleTimeString() },
        ];
      }
      return [
        ...prev.slice(-60).map((item) => (item.streaming ? { ...item, streaming: false } : item)),
        {
          id: `tr-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
          speaker,
          text: piece.trim(),
          timestamp: new Date().toLocaleTimeString(),
          streaming: true,
        },
      ];
    });
  }, []);

  const finalizeStreamingTurns = useCallback(() => {
    setTranscripts((prev) => prev.map((item) => (item.streaming ? { ...item, streaming: false } : item)));
  }, []);

  const speakReplyOutLoud = useCallback((text: string) => {
    if (ttsMutedRef.current || typeof window === 'undefined' || !('speechSynthesis' in window)) return;
    try {
      window.speechSynthesis.cancel();
      const clean = text
        .replace(/\*\*([^*]+)\*\*/g, '$1')
        .replace(/\*([^*]+)\*/g, '$1')
        .replace(/`([^`]+)`/g, '$1')
        .replace(/#{1,6}\s*/g, '')
        .slice(0, 700);
      if (!clean.trim()) return;
      const utt = new SpeechSynthesisUtterance(clean);
      const voices = window.speechSynthesis.getVoices?.() || [];
      const en =
        voices.find((v) => v.lang.startsWith('en') && /natural|google|microsoft/i.test(v.name)) ||
        voices.find((v) => v.lang.startsWith('en'));
      if (en) utt.voice = en;
      utt.rate = 1.03;
      window.speechSynthesis.speak(utt);
    } catch {
      // ignore speechSynthesis failures
    }
  }, []);

  const sendVoiceTurnText = useCallback(
    async (spokenText: string) => {
      const clean = spokenText.trim();
      if (!clean) return;

      const relevance = evaluateStudyRelevance(clean);
      if (!relevance.allowed) {
        const refusal = relevance.message || STUDY_ONLY_REFUSAL_MESSAGE;
        appendLine('you', clean);
        appendLine('system', refusal);
        setErrorMsg(refusal);
        return;
      }

      // If full-duplex Live WS is open & ready, inject directly into Live session
      if (wsRef.current && wsRef.current.readyState === WebSocket.OPEN && sessionReadyRef.current) {
        wsRef.current.send(JSON.stringify({ type: 'text_turn', text: clean }));
        appendLine('you', clean);
        return;
      }

      appendLine('you', clean);
      setTurnPendingReply(true);
      setErrorMsg(null);
      try {
        const res = await AmiClient.chat({
          prompt: sessionFocus.trim()
            ? `[Session Focus: ${sessionFocus.trim()}]\n${clean}`
            : clean,
          agentMode: 'live',
          modelMode: 'fast',
          history: transcripts
            .filter((t) => t.speaker === 'you' || t.speaker === 'ami')
            .slice(-6)
            .map((t) => ({
              role: t.speaker === 'you' ? 'user' : 'assistant',
              content: t.text,
            })),
        });
        appendLine('ami', res.reply);
        speakReplyOutLoud(res.reply);
      } catch (err: any) {
        setErrorMsg(err?.message || 'Unable to send voice turn to AMI.');
      } finally {
        setTurnPendingReply(false);
      }
    },
    [appendLine, sessionFocus, speakReplyOutLoud, transcripts]
  );

  // Shared Voice Turn hook (used for Guest Mode & fallback turn-by-turn voice capture)
  const {
    isListening: turnMicListening,
    isTranscribing: turnMicTranscribing,
    micLevel: turnMicLevel,
    interimText: turnInterimText,
    voiceError: turnVoiceError,
    startListening: startTurnMic,
    stopListening: stopTurnMic,
  } = useAmiVoiceInput({
    promptHint: sessionFocus || 'AMI live voice assistant',
    onTranscript: (text) => {
      if (statusRef.current === 'voice_turn') {
        setStatus('idle');
      }
      void sendVoiceTurnText(text);
    },
  });

  turnMicListeningRef.current = turnMicListening;
  stopTurnMicRef.current = stopTurnMic;

  useEffect(() => {
    if (turnVoiceError) {
      setErrorMsg(turnVoiceError);
      if (statusRef.current === 'voice_turn') {
        setStatus('idle');
      }
    }
  }, [turnVoiceError]);

  const stopPlaybackQueue = useCallback(() => {
    for (const src of activeSourcesRef.current) {
      try {
        src.stop();
      } catch {
        // ignore already stopped
      }
    }
    activeSourcesRef.current.clear();
    if (playbackCtxRef.current) {
      nextPlayTimeRef.current = playbackCtxRef.current.currentTime;
    }
  }, []);

  const enqueueAudioOutput = useCallback((b64: string) => {
    try {
      if (!playbackCtxRef.current) {
        const AudioCtx = window.AudioContext || (window as any).webkitAudioContext;
        try {
          playbackCtxRef.current = new AudioCtx({ sampleRate: 24000 });
        } catch {
          playbackCtxRef.current = new AudioCtx();
        }
      }
      const ctx = playbackCtxRef.current;
      if (ctx.state === 'suspended') {
        void ctx.resume();
      }
      const samples = base64PCM16ToFloat32(b64);
      if (!samples.length) return;
      const buf = ctx.createBuffer(1, samples.length, 24000);
      buf.copyToChannel(samples, 0);
      const src = ctx.createBufferSource();
      src.buffer = buf;
      src.connect(ctx.destination);

      const startAt = Math.max(ctx.currentTime + 0.015, nextPlayTimeRef.current);
      nextPlayTimeRef.current = startAt + buf.duration;
      activeSourcesRef.current.add(src);
      src.onended = () => activeSourcesRef.current.delete(src);
      src.start(startAt);
    } catch {
      // ignore decoding edge cases
    }
  }, []);

  const stopCamera = useCallback(() => {
    if (videoTimerRef.current !== null) {
      window.clearInterval(videoTimerRef.current);
      videoTimerRef.current = null;
    }
    if (camStreamRef.current) {
      camStreamRef.current.getTracks().forEach((t) => t.stop());
      camStreamRef.current = null;
    }
    if (videoElRef.current) {
      videoElRef.current.srcObject = null;
    }
    setCameraOn(false);
  }, []);

  const cleanupLiveHardware = useCallback(() => {
    sessionReadyRef.current = false;
    if (wsRef.current) {
      const sock = wsRef.current;
      wsRef.current = null;
      try {
        if (sock.readyState === WebSocket.OPEN) {
          sock.send(JSON.stringify({ type: 'stop' }));
        }
        sock.close();
      } catch {
        // ignore
      }
    }
    if (micSourceRef.current) {
      try {
        micSourceRef.current.disconnect();
      } catch {
        // ignore
      }
      micSourceRef.current = null;
    }
    if (processorRef.current) {
      try {
        processorRef.current.onaudioprocess = null;
        processorRef.current.disconnect();
      } catch {
        // ignore
      }
      processorRef.current = null;
    }
    if (gainRef.current) {
      try {
        gainRef.current.disconnect();
      } catch {
        // ignore
      }
      gainRef.current = null;
    }
    if (micStreamRef.current) {
      micStreamRef.current.getTracks().forEach((t) => t.stop());
      micStreamRef.current = null;
    }
    if (inputCtxRef.current) {
      void inputCtxRef.current.close().catch(() => {});
      inputCtxRef.current = null;
    }
    stopPlaybackQueue();
    stopCamera();
    finalizeStreamingTurns();
    setMicLevel(0);
  }, [finalizeStreamingTurns, stopCamera, stopPlaybackQueue]);

  const stopSession = useCallback(() => {
    if (turnMicListeningRef.current) {
      stopTurnMicRef.current();
    }
    cleanupLiveHardware();
    setStatus('idle');
  }, [cleanupLiveHardware]);

  stopSessionRef.current = stopSession;

  useEffect(() => {
    return () => {
      stopSessionRef.current();
      if (wakeRecRef.current) {
        try {
          wakeRecRef.current.stop();
        } catch {
          // ignore
        }
      }
      if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
        try {
          window.speechSynthesis.cancel();
        } catch {
          // ignore
        }
      }
    };
  }, []);

  const startVoiceTurnFallback = useCallback(async () => {
    setErrorMsg(null);
    setStatus('voice_turn');
    appendLine(
      'system',
      AuthClient.hasSession()
        ? 'Voice Turn Mode active — speak naturally, then press Stop & Send to get AMI’s response.'
        : 'Guest Voice Mode active — speak your question, then press Stop & Send.'
    );
    await startTurnMic();
  }, [appendLine, startTurnMic]);

  const startSession = useCallback(async () => {
    setErrorMsg(null);

    const hasSession = AuthClient.hasSession();
    setIsAuthenticated(hasSession);

    // For Guest Mode, immediately capture voice using Voice Turn Mode instead of failing
    if (!hasSession) {
      await startVoiceTurnFallback();
      return;
    }

    setStatus('connecting');
    sessionReadyRef.current = false;

    try {
      // Unlock both playback and input AudioContexts during user gesture so browsers never keep them suspended
      const AudioCtx = window.AudioContext || (window as any).webkitAudioContext;
      if (!AudioCtx) {
        throw new Error('Web Audio API is not supported in this browser.');
      }
      if (!playbackCtxRef.current) {
        try {
          playbackCtxRef.current = new AudioCtx({ sampleRate: 24000 });
        } catch {
          playbackCtxRef.current = new AudioCtx();
        }
      }
      if (playbackCtxRef.current.state === 'suspended') {
        void playbackCtxRef.current.resume().catch(() => {});
      }

      let inputCtx: AudioContext;
      try {
        inputCtx = new AudioCtx({ sampleRate: 16000 });
      } catch {
        inputCtx = new AudioCtx();
      }
      if (inputCtx.state === 'suspended') {
        void inputCtx.resume().catch(() => {});
      }
      inputCtxRef.current = inputCtx;

      let micStream: MediaStream;
      try {
        micStream = await navigator.mediaDevices.getUserMedia({
          audio: {
            channelCount: 1,
            echoCancellation: true,
            noiseSuppression: true,
            autoGainControl: true,
          },
        });
      } catch {
        micStream = await navigator.mediaDevices.getUserMedia({ audio: true });
      }
      micStreamRef.current = micStream;

      const protocol = window.location.protocol === 'https:' ? 'wss:' : 'ws:';
      const ws = new WebSocket(`${protocol}//${window.location.host}/ws/ami-live`);
      wsRef.current = ws;
      let serverErrored = false;

      ws.onopen = () => {
        ws.send(
          JSON.stringify({
            type: 'start',
            voiceName,
            systemPromptAddon: sessionFocus,
          })
        );
      };

      ws.onmessage = (evt) => {
        try {
          const msg = JSON.parse(evt.data);
          if (msg.type === 'ready') {
            sessionReadyRef.current = true;
            setStatus('live');
            appendLine('system', `Connected to Gemini Live (${msg.voiceName}). Speak naturally.`);
          } else if (msg.type === 'audio_out' && msg.data) {
            enqueueAudioOutput(msg.data);
          } else if (msg.type === 'input_transcript' && msg.text) {
            mergeStreamingTranscript('you', msg.text);
          } else if (msg.type === 'output_transcript' && msg.text) {
            mergeStreamingTranscript('ami', msg.text);
          } else if (msg.type === 'output_text' && msg.text) {
            mergeStreamingTranscript('ami', msg.text);
          } else if (msg.type === 'turn_complete') {
            finalizeStreamingTurns();
          } else if (msg.type === 'interrupted') {
            stopPlaybackQueue();
            finalizeStreamingTurns();
          } else if (msg.type === 'tool_action') {
            if (msg.action === 'memory_saved') {
              appendLine('system', `Saved to Memory Vault: "${msg.memory?.title}"`);
              onMemorySaved?.();
            } else if (msg.action === 'navigate_tab' && msg.tabId) {
              appendLine('system', `Navigating to ${msg.tabId}...`);
              onNavigateToTab?.(msg.tabId);
            }
          } else if (msg.type === 'error') {
            const errText = msg.error || 'Live session error.';
            const isPolicyErr =
              msg.code === STUDY_ONLY_ERROR_CODE || isStudyRestrictionErrorMessage(errText);
            setErrorMsg(errText);
            if (isPolicyErr && sessionReadyRef.current) {
              appendLine('system', errText);
            } else {
              serverErrored = true;
              cleanupLiveHardware();
              setStatus('error');
            }
          } else if (msg.type === 'closed') {
            cleanupLiveHardware();
            if (!serverErrored) {
              setStatus('idle');
            }
          }
        } catch {
          // ignore malformed messages
        }
      };

      ws.onerror = () => {
        const wasReady = sessionReadyRef.current;
        cleanupLiveHardware();
        setStatus('idle');
        if (!wasReady) {
          // Automatic graceful fallback if Live WebSocket handshake was blocked (e.g. cookie restriction in iframe)
          void startVoiceTurnFallback();
        } else if (!serverErrored) {
          setErrorMsg('Live Voice connection interrupted. Tap Voice Turn or retry Start Live Voice.');
          setStatus('error');
        }
      };

      ws.onclose = (ev) => {
        if (wsRef.current === ws) {
          const wasReady = sessionReadyRef.current;
          wsRef.current = null;
          cleanupLiveHardware();
          if (!wasReady && ev.code !== 1000 && !serverErrored) {
            setStatus('idle');
            void startVoiceTurnFallback();
          } else if (!serverErrored) {
            setStatus('idle');
          }
        }
      };

      // Attach mic stream; if browser rejects forced 16kHz AudioContext rate (e.g. Firefox), fall back to native rate
      let source: MediaStreamAudioSourceNode;
      try {
        if (inputCtx.state === 'suspended') {
          await inputCtx.resume().catch(() => {});
        }
        source = inputCtx.createMediaStreamSource(micStream);
      } catch {
        await inputCtx.close().catch(() => {});
        inputCtx = new AudioCtx();
        if (inputCtx.state === 'suspended') {
          await inputCtx.resume().catch(() => {});
        }
        inputCtxRef.current = inputCtx;
        source = inputCtx.createMediaStreamSource(micStream);
      }
      micSourceRef.current = source;

      const processor = inputCtx.createScriptProcessor(4096, 1, 1);
      // Route through muted GainNode so raw mic never echoes through user speakers
      const zeroGain = inputCtx.createGain();
      zeroGain.gain.value = 0;

      processorRef.current = processor;
      gainRef.current = zeroGain;

      processor.onaudioprocess = (ev) => {
        const input = ev.inputBuffer.getChannelData(0);
        let sumSq = 0;
        for (let i = 0; i < input.length; i++) {
          sumSq += input[i] * input[i];
        }
        const rms = Math.sqrt(sumSq / input.length);
        setMicLevel(mutedRef.current ? 0 : Math.min(100, Math.round(rms * 420)));

        if (!mutedRef.current && ws.readyState === WebSocket.OPEN && sessionReadyRef.current) {
          const pcm16k =
            inputCtx.sampleRate === 16000
              ? input
              : resampleFloat32(input, inputCtx.sampleRate, 16000);
          ws.send(
            JSON.stringify({
              type: 'audio_pcm',
              data: floatTo16BitPCMBase64(pcm16k),
            })
          );
        }
      };

      source.connect(processor);
      processor.connect(zeroGain);
      zeroGain.connect(inputCtx.destination);
    } catch (err: any) {
      cleanupLiveHardware();
      setErrorMsg(
        err?.name === 'NotAllowedError'
          ? 'Microphone permission denied. Allow microphone access in your browser bar and retry.'
          : err?.message || 'Microphone permission denied or audio device unavailable.'
      );
      setStatus('error');
    }
  }, [
    appendLine,
    cleanupLiveHardware,
    enqueueAudioOutput,
    finalizeStreamingTurns,
    mergeStreamingTranscript,
    onMemorySaved,
    onNavigateToTab,
    sessionFocus,
    startVoiceTurnFallback,
    stopPlaybackQueue,
    voiceName,
  ]);

  // Wake-word ("Hey AMI") standby listener when idle
  useEffect(() => {
    const SpeechRec = (window as any).SpeechRecognition || (window as any).webkitSpeechRecognition;
    if (!wakeWordEnabled || !SpeechRec || status !== 'idle') {
      if (wakeRecRef.current) {
        try {
          wakeRecRef.current.stop();
        } catch {
          // ignore
        }
        wakeRecRef.current = null;
      }
      return;
    }

    let cancelled = false;
    const rec = new SpeechRec();
    rec.continuous = true;
    rec.interimResults = true;
    rec.lang = 'en-US';
    rec.onresult = (event: any) => {
      for (let i = event.resultIndex; i < event.results.length; i++) {
        const phrase = String(event.results[i][0]?.transcript || '').toLowerCase();
        if (phrase.includes('hey ami') || phrase.includes('okay ami') || phrase.includes('hey emi')) {
          setWakeWordEnabled(false);
          void startSession();
          break;
        }
      }
    };
    rec.onerror = (ev: any) => {
      const code = String(ev?.error || '');
      if (code === 'not-allowed' || code === 'service-not-allowed') {
        setWakeWordEnabled(false);
        setErrorMsg('Wake word requires microphone/speech recognition permission.');
      }
    };
    rec.onend = () => {
      if (!cancelled && wakeWordEnabled && statusRef.current === 'idle') {
        try {
          rec.start();
        } catch {
          setWakeWordEnabled(false);
        }
      }
    };
    try {
      rec.start();
      wakeRecRef.current = rec;
    } catch {
      setWakeWordEnabled(false);
    }

    return () => {
      cancelled = true;
      try {
        rec.stop();
      } catch {
        // ignore
      }
    };
  }, [wakeWordEnabled, status, startSession]);

  const toggleCamera = async () => {
    if (cameraOn) {
      stopCamera();
      return;
    }
    try {
      const camStream = await navigator.mediaDevices.getUserMedia({
        video: { width: 640, height: 480, facingMode: 'user' },
      });
      camStreamRef.current = camStream;
      if (videoElRef.current) {
        videoElRef.current.srcObject = camStream;
      }
      setCameraOn(true);

      const canvas = document.createElement('canvas');
      canvas.width = 480;
      canvas.height = 360;
      const ctx = canvas.getContext('2d');

      videoTimerRef.current = window.setInterval(() => {
        const ws = wsRef.current;
        const vid = videoElRef.current;
        if (!ws || ws.readyState !== WebSocket.OPEN || !sessionReadyRef.current || !vid || !ctx || vid.readyState < 2) {
          return;
        }
        ctx.drawImage(vid, 0, 0, canvas.width, canvas.height);
        const dataUrl = canvas.toDataURL('image/jpeg', 0.65);
        const b64 = dataUrl.split(',')[1];
        if (b64) {
          ws.send(JSON.stringify({ type: 'video_frame', data: b64 }));
        }
      }, 1000);
    } catch (err: any) {
      setErrorMsg(err?.message || 'Unable to access camera device.');
    }
  };

  const sendTextTurn = (e: React.FormEvent) => {
    e.preventDefault();
    const clean = textDraft.trim();
    if (!clean) return;
    setTextDraft('');
    void sendVoiceTurnText(clean);
  };

  const spokenTurns = transcripts.filter((t) => t.speaker === 'you' || t.speaker === 'ami');

  const handleCopyTranscript = async () => {
    const md = transcripts
      .map((t) => `**${t.speaker === 'you' ? 'You' : t.speaker === 'ami' ? 'AMI Live' : 'System'}** (${t.timestamp}):\n${t.text}`)
      .join('\n\n');
    try {
      await navigator.clipboard.writeText(`# AMI Live Voice Session\n\n${md}`);
      setCopiedTranscript(true);
      window.setTimeout(() => setCopiedTranscript(false), 1600);
    } catch {
      // ignore
    }
  };

  const handleSaveTranscriptToVault = async () => {
    if (spokenTurns.length === 0) return;
    setErrorMsg(null);
    try {
      const summary = spokenTurns
        .slice(-6)
        .map((t) => `${t.speaker === 'you' ? 'Q' : 'AMI'}: ${t.text.slice(0, 140)}`)
        .join(' | ');
      await AmiClient.saveMemory({
        title: `Voice Session: ${(sessionFocus || spokenTurns[0].text).slice(0, 70)}`,
        content: summary.slice(0, 850),
        category: 'learning',
        importance: 'medium',
      });
      setNotice('Saved Live Voice transcript highlights to Memory Vault.');
      onMemorySaved?.();
    } catch (err: any) {
      setErrorMsg(err?.message || 'Unable to save transcript to Memory Vault.');
    }
  };

  const handleClearTranscript = () => {
    setNotice(null);
    setTranscripts([
      {
        id: `init-${Date.now()}`,
        speaker: 'system',
        text: 'Transcript cleared. Ready for your next voice or text turn.',
        timestamp: new Date().toLocaleTimeString(),
      },
    ]);
  };

  const effectiveMicLevel = status === 'voice_turn' || turnMicListening ? turnMicLevel : micLevel;
  const isTurnActive = status === 'voice_turn' || turnMicListening;

  return (
    <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
      {/* Left Control Stage */}
      <div className="lg:col-span-5 space-y-4">
        <div className="rounded-xl p-5 bg-surface border border-line space-y-4">
          <div className="flex items-center justify-between gap-2">
            <div>
              <h3 className="text-base font-black text-ink flex items-center gap-2">
                <Radio className="w-4 h-4 text-brand-text" />
                AMI Live Voice Stage
              </h3>
              <p className="text-xs font-medium text-ink-soft">
                {isAuthenticated
                  ? 'Full-duplex 16kHz/24kHz Gemini Live + Voice Turn capture'
                  : 'Guest Voice Turn capture + spoken replies'}
              </p>
            </div>
            <span
              className={`px-2.5 py-1 rounded-md border text-caption font-black uppercase ${
                status === 'live' || isTurnActive
                  ? 'bg-[#D9F7EA] dark:bg-[#113325] border-[#2FA87A] text-[#0E5E40] dark:text-[#6EE7B7]'
                  : status === 'connecting' || turnMicTranscribing
                  ? 'bg-[#FEF3C7] dark:bg-[#3A270B] border-[#D97706] text-[#78350F] dark:text-[#FCD34D]'
                  : status === 'error'
                  ? 'bg-[#FFE0E2] dark:bg-[#361116] border-[#E53935] text-[#9E1C24] dark:text-[#FCA5A5]'
                  : 'bg-tint dark:bg-[#1A1A22] border-line dark:border-[#3A3A48] text-ink-soft'
              }`}
            >
              {status === 'live'
                ? 'LIVE ON AIR'
                : isTurnActive
                ? 'LISTENING'
                : turnMicTranscribing
                ? 'TRANSCRIBING'
                : status.toUpperCase()}
            </span>
          </div>

          {errorMsg && (
            <div className="p-3 rounded-lg bg-[#FFE0E2] dark:bg-[#361116] border border-[#E53935] text-xs font-bold text-[#9E1C24] dark:text-[#FCA5A5] flex items-start gap-2">
              <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
              <span>{errorMsg}</span>
            </div>
          )}

          {/* Voice Persona */}
          <div className="space-y-1.5">
            <label className="text-caption font-black uppercase tracking-wider text-ink-soft">
              Voice Persona
            </label>
            <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
              {VOICES.map((v) => (
                <button
                  key={v.id}
                  type="button"
                  disabled={status === 'live'}
                  onClick={() => setVoiceName(v.id)}
                  className={`p-2 rounded-lg border text-left transition-colors cursor-pointer disabled:bg-tint dark:disabled:bg-subtle disabled:text-ink-muted disabled:border-line disabled:cursor-not-allowed ${
                    voiceName === v.id
                      ? 'bg-action border-action text-white'
                      : 'bg-subtle border-line hover:border-brand text-ink'
                  }`}
                >
                  <div className="text-xs font-black">{v.label}</div>
                  <div
                    className={`text-caption font-semibold ${
                      voiceName === v.id ? 'text-white/90' : 'text-ink-soft'
                    }`}
                  >
                    {v.tone}
                  </div>
                </button>
              ))}
            </div>
          </div>

          {/* Session Context */}
          <div className="space-y-1.5">
            <label className="text-caption font-black uppercase tracking-wider text-ink-soft">
              Optional Session Focus
            </label>
            <input
              type="text"
              value={sessionFocus}
              disabled={status === 'live'}
              onChange={(e) => setSessionFocus(e.target.value)}
              placeholder="e.g., Practice calculus derivations or quiz me orally..."
              className="w-full px-3 py-2 rounded-lg bg-canvas dark:bg-subtle border border-line text-xs font-bold text-ink placeholder-[#6B6496] dark:placeholder-[#71717A] focus:outline-none focus:border-brand"
            />
          </div>

          {/* Live Mic Meter */}
          <div className="space-y-1.5">
            <div className="flex items-center justify-between text-caption font-bold text-ink-soft">
              <span className="flex items-center gap-1.5">
                <Volume2 className="w-3.5 h-3.5" /> Mic Input Level
              </span>
              <span className="tabular-nums">{micMuted && status === 'live' ? 'MUTED' : `${effectiveMicLevel}%`}</span>
            </div>
            <div className="w-full h-3 rounded-md bg-tint dark:bg-subtle border border-line overflow-hidden">
              <div
                className="h-full bg-action transition-all duration-100"
                style={{ width: `${effectiveMicLevel}%` }}
              />
            </div>
          </div>

          {/* Live Voice Interim Preview while speaking in Voice Turn mode */}
          {isTurnActive && (
            <div className="p-3 rounded-lg bg-tint dark:bg-[#1A1A22] border border-brand text-xs font-bold text-ink">
              <div className="text-caption font-black uppercase text-brand-text mb-1">
                Hearing your voice...
              </div>
              <p className="min-h-[18px]">
                {turnInterimText || 'Speak into your microphone now, then click Stop & Send.'}
              </p>
            </div>
          )}

          {/* Primary Controls */}
          <div className="flex flex-wrap gap-2 pt-1">
            {isTurnActive ? (
              <button
                type="button"
                onClick={stopTurnMic}
                className="flex-1 min-h-[44px] px-4 py-2 rounded-lg bg-[#E53935] hover:bg-[#D32F2F] border border-[#B71C1C] text-white text-xs font-black flex items-center justify-center gap-2 cursor-pointer transition-colors"
              >
                <Square className="w-3.5 h-3.5 fill-current" /> Stop &amp; Send Voice
              </button>
            ) : status === 'live' || status === 'connecting' ? (
              <button
                type="button"
                onClick={stopSession}
                className="flex-1 min-h-[44px] px-4 py-2 rounded-lg bg-[#E53935] hover:bg-[#D32F2F] border border-[#B71C1C] text-white text-xs font-black flex items-center justify-center gap-2 cursor-pointer transition-colors"
              >
                <Square className="w-3.5 h-3.5 fill-current" /> End Live Session
              </button>
            ) : (
              <>
                <button
                  type="button"
                  disabled={turnMicTranscribing || turnPendingReply}
                  onClick={() => void startSession()}
                  className="flex-1 min-h-[44px] px-4 py-2 rounded-lg bg-action hover:bg-action-hover dark:hover:bg-action-hover border border-action text-white text-xs font-black flex items-center justify-center gap-2 cursor-pointer disabled:opacity-60 transition-colors"
                >
                  {turnMicTranscribing || turnPendingReply ? (
                    <Loader2 className="w-4 h-4 animate-spin" />
                  ) : (
                    <Mic className="w-4 h-4" />
                  )}
                  {isAuthenticated ? 'Start Live Voice' : 'Start Voice Input'}
                </button>
                {isAuthenticated && (
                  <button
                    type="button"
                    disabled={turnMicTranscribing || turnPendingReply}
                    onClick={() => void startVoiceTurnFallback()}
                    title="Speak a single recorded turn transcribed via Gemini"
                    className="min-h-[44px] px-3 py-2 rounded-lg bg-canvas dark:bg-subtle border border-line hover:border-brand text-ink text-xs font-black flex items-center gap-1.5 cursor-pointer transition-colors"
                  >
                    <Mic className="w-3.5 h-3.5 text-brand-text" />
                    Voice Turn
                  </button>
                )}
              </>
            )}

            <button
              type="button"
              onClick={() => setMicMuted((m) => !m)}
              disabled={status !== 'live'}
              className={`min-h-[44px] px-3 py-2 rounded-lg border text-xs font-black flex items-center gap-1.5 cursor-pointer disabled:bg-tint dark:disabled:bg-subtle disabled:text-ink-muted disabled:border-line disabled:cursor-not-allowed ${
                micMuted
                  ? 'bg-[#FFE0E2] dark:bg-[#361116] border-[#E53935] text-[#9E1C24] dark:text-[#FCA5A5]'
                  : 'bg-canvas dark:bg-subtle border-line text-ink'
              }`}
            >
              {micMuted ? <MicOff className="w-4 h-4" /> : <Mic className="w-4 h-4" />}
              {micMuted ? 'Muted' : 'Mute'}
            </button>

            <button
              type="button"
              onClick={() => void toggleCamera()}
              disabled={status !== 'live'}
              className={`min-h-[44px] px-3 py-2 rounded-lg border text-xs font-black flex items-center gap-1.5 cursor-pointer disabled:bg-tint dark:disabled:bg-subtle disabled:text-ink-muted disabled:border-line disabled:cursor-not-allowed ${
                cameraOn
                  ? 'bg-[#D9F7EA] dark:bg-[#113325] border-[#2FA87A] text-[#0E5E40] dark:text-[#6EE7B7]'
                  : 'bg-canvas dark:bg-subtle border-line text-ink'
              }`}
            >
              {cameraOn ? <Camera className="w-4 h-4" /> : <CameraOff className="w-4 h-4" />}
              {cameraOn ? 'Cam On' : 'Camera'}
            </button>
          </div>

          <div className="flex flex-wrap gap-2">
            {wakeWordSupported && status === 'idle' && !isTurnActive && (
              <button
                type="button"
                onClick={() => setWakeWordEnabled((v) => !v)}
                className={`flex-1 min-h-[44px] px-3 py-2 rounded-lg border text-xs font-black flex items-center justify-between cursor-pointer ${
                  wakeWordEnabled
                    ? 'bg-[#D9F7EA] dark:bg-[#113325] border-[#2FA87A] text-[#0E5E40] dark:text-[#6EE7B7]'
                    : 'bg-canvas dark:bg-subtle border-line text-ink-soft'
                }`}
              >
                <span className="flex items-center gap-1.5">
                  <Sparkles className="w-3.5 h-3.5" />
                  Wake Word (&quot;Hey AMI&quot;)
                </span>
                <span>{wakeWordEnabled ? 'LISTENING' : 'OFF'}</span>
              </button>
            )}

            <button
              type="button"
              onClick={() => {
                setTtsMuted((prev) => {
                  const next = !prev;
                  if (next && typeof window !== 'undefined' && 'speechSynthesis' in window) {
                    window.speechSynthesis.cancel();
                  }
                  return next;
                });
              }}
              className={`min-h-[44px] px-3 py-2 rounded-lg border text-xs font-black flex items-center gap-1.5 cursor-pointer ${
                ttsMuted
                  ? 'bg-[#FFE0E2] dark:bg-[#361116] border-[#E53935] text-[#9E1C24] dark:text-[#FCA5A5]'
                  : 'bg-canvas dark:bg-subtle border-line text-ink'
              }`}
              title="Toggle spoken voice replies in Voice Turn mode"
            >
              {ttsMuted ? <VolumeX className="w-3.5 h-3.5" /> : <Volume2 className="w-3.5 h-3.5" />}
              <span>{ttsMuted ? 'Reply Muted' : 'Speak Reply'}</span>
            </button>
          </div>
        </div>

        {/* Camera Preview */}
        <div
          className={`rounded-xl overflow-hidden border border-line bg-canvas ${
            cameraOn ? 'block' : 'hidden'
          }`}
        >
          <div className="px-3 py-2 bg-surface border-b border-line flex items-center justify-between text-caption font-black text-brand-text">
            <span>LIVE CAMERA FEED (1 FPS)</span>
            <CheckCircle2 className="w-3.5 h-3.5" />
          </div>
          <video ref={videoElRef} autoPlay playsInline muted className="w-full h-48 object-cover" />
        </div>
      </div>

      {/* Right Live Transcript Feed */}
      <div className="lg:col-span-7 rounded-xl p-5 bg-surface border border-line flex flex-col min-h-[420px]">
        <div className="flex flex-wrap items-center justify-between gap-2 pb-3 border-b border-line">
          <div>
            <h4 className="text-sm font-black text-ink">Live Voice Transcript</h4>
            <span className="text-caption font-bold text-ink-soft">
              {status === 'live' ? 'Interrupt AMI anytime by speaking' : 'Voice input & text turns active'}
            </span>
          </div>
          <div className="flex flex-wrap items-center gap-1.5">
            <button
              type="button"
              onClick={() => void handleCopyTranscript()}
              className="min-h-[34px] px-2.5 py-1 rounded-lg bg-canvas dark:bg-subtle border border-line text-caption font-black text-ink flex items-center gap-1 cursor-pointer"
            >
              {copiedTranscript ? <Check className="w-3 h-3 text-positive" /> : <Copy className="w-3 h-3" />}
              {copiedTranscript ? 'Copied' : 'Copy'}
            </button>
            {spokenTurns.length > 0 && (
              <>
                <button
                  type="button"
                  onClick={() => void handleSaveTranscriptToVault()}
                  className="min-h-[34px] px-2.5 py-1 rounded-lg bg-canvas dark:bg-subtle border border-line text-caption font-black text-ink flex items-center gap-1 cursor-pointer"
                >
                  <BookmarkPlus className="w-3 h-3 text-brand-text" /> Save Vault
                </button>
                {onSendToAgent && (
                  <button
                    type="button"
                    onClick={() =>
                      onSendToAgent(
                        `Continue from my Live Voice session:\n${spokenTurns
                          .slice(-4)
                          .map((t) => `${t.speaker === 'you' ? 'Me' : 'AMI'}: ${t.text}`)
                          .join('\n')}\n\nProvide structured revision notes and 3 practice questions.`,
                        'education'
                      )
                    }
                    className="min-h-[34px] px-2.5 py-1 rounded-lg bg-action text-white text-caption font-black flex items-center gap-1 cursor-pointer"
                  >
                    <Bot className="w-3 h-3" /> Send to Agent
                  </button>
                )}
                <button
                  type="button"
                  aria-label="Clear voice transcript"
                  onClick={handleClearTranscript}
                  className="min-h-[34px] px-2 py-1 rounded-lg bg-canvas dark:bg-subtle border border-line text-caption font-black text-ink-soft hover:text-[#E53935] cursor-pointer"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                </button>
              </>
            )}
          </div>
        </div>

        {notice && (
          <div className="mt-2 p-2 rounded-lg bg-[#D9F7EA] dark:bg-[#113325] border border-[#2FA87A] text-caption font-bold text-[#0E5E40] dark:text-[#6EE7B7]">
            {notice}
          </div>
        )}

        <div className="flex-1 overflow-y-auto space-y-2.5 py-3 max-h-[340px]">
          {transcripts.map((line) => (
            <div
              key={line.id}
              className={`p-3 rounded-lg border text-xs ${
                line.speaker === 'you'
                  ? 'bg-tint dark:bg-[#1A1A22] border-brand text-ink ml-6'
                  : line.speaker === 'ami'
                  ? 'bg-canvas dark:bg-subtle border-line text-ink mr-6'
                  : 'bg-[#FAF8FF] dark:bg-canvas border-line dark:border-[#27272A] text-ink-soft font-bold'
              }`}
            >
              <div className="flex items-center justify-between text-caption font-black uppercase mb-1">
                <span>{line.speaker === 'you' ? 'You' : line.speaker === 'ami' ? 'AMI Live' : 'System'}</span>
                <span className="tabular-nums">{line.timestamp}</span>
              </div>
              <p className="font-medium leading-relaxed whitespace-pre-wrap">{line.text}</p>
            </div>
          ))}
          <div ref={transcriptEndRef} />
        </div>

        <form onSubmit={sendTextTurn} className="pt-3 border-t-2 border-[#E6E0FA] dark:border-[#27272A] flex gap-2">
          <input
            type="text"
            value={textDraft}
            onChange={(e) => setTextDraft(e.target.value)}
            placeholder={
              status === 'live'
                ? 'Send a text nudge into the live session...'
                : 'Type or tap Start Voice Input to speak with AMI...'
            }
            className="flex-1 min-h-[44px] px-3 py-2 rounded-lg bg-subtle border border-line text-xs font-bold text-ink placeholder-[#5F5A88] dark:placeholder-[#9494A3] focus:outline-none focus:border-brand"
          />
          <button
            type="submit"
            disabled={!textDraft.trim() || turnPendingReply}
            className="min-h-[44px] px-4 py-2 rounded-lg bg-action hover:bg-action-hover dark:hover:bg-action-hover border border-action text-white text-xs font-black flex items-center gap-1.5 cursor-pointer disabled:bg-tint dark:disabled:bg-subtle disabled:text-ink-muted disabled:border-line disabled:cursor-not-allowed transition-colors"
          >
            {turnPendingReply ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Send className="w-3.5 h-3.5" />}
            Send
          </button>
        </form>
      </div>
    </div>
  );
};
