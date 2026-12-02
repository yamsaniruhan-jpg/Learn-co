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
} from 'lucide-react';
import { AuthClient } from '../../services/authClient';
import { AmiClient } from '../../services/amiClient';
import {
  base64PCM16ToFloat32,
  floatTo16BitPCMBase64,
  resampleFloat32,
} from '../../utils/amiAudio';
import { useAmiVoiceInput } from '../../hooks/useAmiVoiceInput';
import type { AmiVoiceName } from '../../types/ami';

interface AmiLiveVoicePanelProps {
  onNavigateToTab?: (tabId: string) => void;
  onMemorySaved?: () => void;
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
}) => {
  const isAuthenticated = AuthClient.hasSession();
  const [status, setStatus] = useState<'idle' | 'connecting' | 'live' | 'voice_turn' | 'error'>('idle');
  const [voiceName, setVoiceName] = useState<AmiVoiceName>('Zephyr');
  const [micMuted, setMicMuted] = useState(false);
  const [ttsMuted, setTtsMuted] = useState(false);
  const [cameraOn, setCameraOn] = useState(false);
  const [wakeWordEnabled, setWakeWordEnabled] = useState(false);
  const [wakeWordSupported, setWakeWordSupported] = useState(false);
  const [micLevel, setMicLevel] = useState(0);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [textDraft, setTextDraft] = useState('');
  const [sessionFocus, setSessionFocus] = useState('');
  const [turnPendingReply, setTurnPendingReply] = useState(false);
  const [transcripts, setTranscripts] = useState<TranscriptLine[]>([
    {
      id: 'init-1',
      speaker: 'system',
      text: isAuthenticated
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
  const processorRef = useRef<ScriptProcessorNode | null>(null);
  const gainRef = useRef<GainNode | null>(null);
  const mutedRef = useRef(false);
  const ttsMutedRef = useRef(false);
  const wakeRecRef = useRef<any>(null);
  const transcriptEndRef = useRef<HTMLDivElement | null>(null);
  const statusRef = useRef(status);

  mutedRef.current = micMuted;
  ttsMutedRef.current = ttsMuted;
  statusRef.current = status;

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

  const stopSession = useCallback(() => {
    sessionReadyRef.current = false;
    if (turnMicListening) {
      stopTurnMic();
    }
    if (wsRef.current) {
      try {
        if (wsRef.current.readyState === WebSocket.OPEN) {
          wsRef.current.send(JSON.stringify({ type: 'stop' }));
        }
        wsRef.current.close();
      } catch {
        // ignore
      }
      wsRef.current = null;
    }
    if (processorRef.current) {
      processorRef.current.disconnect();
      processorRef.current = null;
    }
    if (gainRef.current) {
      gainRef.current.disconnect();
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
    setStatus('idle');
  }, [finalizeStreamingTurns, stopCamera, stopPlaybackQueue, stopTurnMic, turnMicListening]);

  useEffect(() => {
    return () => {
      stopSession();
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
  }, [stopSession]);

  const startVoiceTurnFallback = useCallback(async () => {
    setErrorMsg(null);
    setStatus('voice_turn');
    appendLine(
      'system',
      isAuthenticated
        ? 'Voice Turn Mode active — speak naturally, then press Stop & Send to get AMI’s response.'
        : 'Guest Voice Mode active — speak your question, then press Stop & Send.'
    );
    await startTurnMic();
  }, [appendLine, isAuthenticated, startTurnMic]);

  const startSession = useCallback(async () => {
    setErrorMsg(null);

    // For Guest Mode, immediately capture voice using Voice Turn Mode instead of failing
    if (!isAuthenticated) {
      await startVoiceTurnFallback();
      return;
    }

    setStatus('connecting');
    sessionReadyRef.current = false;

    try {
      // Unlock playback AudioContext during user gesture so Live voice output is never blocked by autoplay rules
      const AudioCtx = window.AudioContext || (window as any).webkitAudioContext;
      if (!playbackCtxRef.current && AudioCtx) {
        try {
          playbackCtxRef.current = new AudioCtx({ sampleRate: 24000 });
        } catch {
          playbackCtxRef.current = new AudioCtx();
        }
      }
      if (playbackCtxRef.current && playbackCtxRef.current.state === 'suspended') {
        await playbackCtxRef.current.resume().catch(() => {});
      }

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
            setErrorMsg(msg.error || 'Live session error.');
            setStatus('error');
          } else if (msg.type === 'closed') {
            sessionReadyRef.current = false;
            finalizeStreamingTurns();
            setStatus('idle');
          }
        } catch {
          // ignore malformed messages
        }
      };

      ws.onerror = () => {
        const wasReady = sessionReadyRef.current;
        stopSession();
        if (!wasReady) {
          // Automatic graceful fallback if Live WebSocket handshake was blocked (e.g. cookie restriction in iframe)
          void startVoiceTurnFallback();
        } else {
          setErrorMsg('Live Voice connection interrupted. Tap Voice Turn or retry Start Live Voice.');
          setStatus('error');
        }
      };

      ws.onclose = (ev) => {
        if (wsRef.current === ws) {
          const wasReady = sessionReadyRef.current;
          wsRef.current = null;
          sessionReadyRef.current = false;
          finalizeStreamingTurns();
          if (!wasReady && ev.code !== 1000) {
            stopSession();
            void startVoiceTurnFallback();
          } else {
            setStatus('idle');
          }
        }
      };

      // Capture mic audio and resample reliably from hardware sampleRate down to 16kHz PCM
      let inputCtx: AudioContext;
      try {
        inputCtx = new AudioCtx({ sampleRate: 16000 });
      } catch {
        inputCtx = new AudioCtx();
      }
      if (inputCtx.state === 'suspended') {
        await inputCtx.resume();
      }
      inputCtxRef.current = inputCtx;

      const source = inputCtx.createMediaStreamSource(micStream);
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
      stopSession();
      setErrorMsg(
        err?.name === 'NotAllowedError'
          ? 'Microphone permission denied. Allow microphone access in your browser bar and retry.'
          : err?.message || 'Microphone permission denied or audio device unavailable.'
      );
      setStatus('error');
    }
  }, [
    appendLine,
    enqueueAudioOutput,
    finalizeStreamingTurns,
    isAuthenticated,
    mergeStreamingTranscript,
    onMemorySaved,
    onNavigateToTab,
    sessionFocus,
    startVoiceTurnFallback,
    stopPlaybackQueue,
    stopSession,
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

  const effectiveMicLevel = status === 'voice_turn' || turnMicListening ? turnMicLevel : micLevel;
  const isTurnActive = status === 'voice_turn' || turnMicListening;

  return (
    <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
      {/* Left Control Stage */}
      <div className="lg:col-span-5 space-y-4">
        <div className="rounded-xl p-5 bg-[#FFFFFF] dark:bg-[#111114] border-2 border-[#C8BFEB] dark:border-[#2C2C38] space-y-4">
          <div className="flex items-center justify-between gap-2">
            <div>
              <h3 className="text-base font-black text-[#191536] dark:text-[#FFFFFF] flex items-center gap-2">
                <Radio className="w-4 h-4 text-[#6C5CE7] dark:text-[#CCFF00]" />
                AMI Live Voice Stage
              </h3>
              <p className="text-xs font-medium text-[#48436E] dark:text-[#B8B8C6]">
                {isAuthenticated
                  ? 'Full-duplex 16kHz/24kHz Gemini Live + Voice Turn capture'
                  : 'Guest Voice Turn capture + spoken replies'}
              </p>
            </div>
            <span
              className={`px-2.5 py-1 rounded-md border-2 text-[11px] font-black uppercase ${
                status === 'live' || isTurnActive
                  ? 'bg-[#D9F7EA] dark:bg-[#113325] border-[#2FA87A] text-[#0E5E40] dark:text-[#6EE7B7]'
                  : status === 'connecting' || turnMicTranscribing
                  ? 'bg-[#FEF3C7] dark:bg-[#3A270B] border-[#D97706] text-[#78350F] dark:text-[#FCD34D]'
                  : status === 'error'
                  ? 'bg-[#FFE0E2] dark:bg-[#361116] border-[#E53935] text-[#9E1C24] dark:text-[#FCA5A5]'
                  : 'bg-[#ECE7FF] dark:bg-[#1A1A22] border-[#C8BFEB] dark:border-[#3A3A48] text-[#48436E] dark:text-[#B8B8C6]'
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
            <div className="p-3 rounded-lg bg-[#FFE0E2] dark:bg-[#361116] border-2 border-[#E53935] text-xs font-bold text-[#9E1C24] dark:text-[#FCA5A5] flex items-start gap-2">
              <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
              <span>{errorMsg}</span>
            </div>
          )}

          {/* Voice Persona */}
          <div className="space-y-1.5">
            <label className="text-[11px] font-black uppercase tracking-wider text-[#48436E] dark:text-[#B8B8C6]">
              Voice Persona
            </label>
            <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
              {VOICES.map((v) => (
                <button
                  key={v.id}
                  type="button"
                  disabled={status === 'live'}
                  onClick={() => setVoiceName(v.id)}
                  className={`p-2 rounded-lg border-2 text-left transition-colors cursor-pointer disabled:bg-[#ECE8FF] dark:disabled:bg-[#18181F] disabled:text-[#5F5A88] dark:disabled:text-[#9494A3] disabled:border-[#C8BFEB] dark:disabled:border-[#2C2C38] disabled:cursor-not-allowed ${
                    voiceName === v.id
                      ? 'bg-[#6C5CE7] dark:bg-[#CCFF00] border-[#4737C9] dark:border-[#99BF00] text-white dark:text-[#09090B]'
                      : 'bg-[#F7F5FF] dark:bg-[#18181D] border-[#C8BFEB] dark:border-[#2C2C38] hover:border-[#6C5CE7] dark:hover:border-[#CCFF00] text-[#191536] dark:text-[#FFFFFF]'
                  }`}
                >
                  <div className="text-xs font-black">{v.label}</div>
                  <div
                    className={`text-[10px] font-semibold ${
                      voiceName === v.id ? 'text-[#EDE9FE] dark:text-[#18181B]' : 'text-[#48436E] dark:text-[#B8B8C6]'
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
            <label className="text-[11px] font-black uppercase tracking-wider text-[#48436E] dark:text-[#B8B8C6]">
              Optional Session Focus
            </label>
            <input
              type="text"
              value={sessionFocus}
              disabled={status === 'live'}
              onChange={(e) => setSessionFocus(e.target.value)}
              placeholder="e.g., Practice calculus derivations or quiz me orally..."
              className="w-full px-3 py-2 rounded-lg bg-[#F3F0FF] dark:bg-[#18181D] border-2 border-[#C8BFEB] dark:border-[#2C2C38] text-xs font-bold text-[#191536] dark:text-[#FFFFFF] placeholder-[#6B6496] dark:placeholder-[#71717A] focus:outline-none focus:border-[#6C5CE7] dark:focus:border-[#CCFF00]"
            />
          </div>

          {/* Live Mic Meter */}
          <div className="space-y-1.5">
            <div className="flex items-center justify-between text-[11px] font-bold text-[#48436E] dark:text-[#B8B8C6]">
              <span className="flex items-center gap-1.5">
                <Volume2 className="w-3.5 h-3.5" /> Mic Input Level
              </span>
              <span className="tabular-nums">{micMuted && status === 'live' ? 'MUTED' : `${effectiveMicLevel}%`}</span>
            </div>
            <div className="w-full h-3 rounded-md bg-[#ECE7FF] dark:bg-[#18181D] border-2 border-[#C8BFEB] dark:border-[#2C2C38] overflow-hidden">
              <div
                className="h-full bg-[#6C5CE7] dark:bg-[#CCFF00] transition-all duration-100"
                style={{ width: `${effectiveMicLevel}%` }}
              />
            </div>
          </div>

          {/* Live Voice Interim Preview while speaking in Voice Turn mode */}
          {isTurnActive && (
            <div className="p-3 rounded-lg bg-[#ECE7FF] dark:bg-[#1A1A22] border-2 border-[#6C5CE7] dark:border-[#CCFF00] text-xs font-bold text-[#191536] dark:text-[#FFFFFF]">
              <div className="text-[10px] font-black uppercase text-[#6C5CE7] dark:text-[#CCFF00] mb-1">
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
                className="flex-1 min-h-[44px] px-4 py-2 rounded-lg bg-[#E53935] hover:bg-[#D32F2F] border-2 border-[#B71C1C] text-white text-xs font-black flex items-center justify-center gap-2 cursor-pointer transition-colors"
              >
                <Square className="w-3.5 h-3.5 fill-current" /> Stop &amp; Send Voice
              </button>
            ) : status === 'live' || status === 'connecting' ? (
              <button
                type="button"
                onClick={stopSession}
                className="flex-1 min-h-[44px] px-4 py-2 rounded-lg bg-[#E53935] hover:bg-[#D32F2F] border-2 border-[#B71C1C] text-white text-xs font-black flex items-center justify-center gap-2 cursor-pointer transition-colors"
              >
                <Square className="w-3.5 h-3.5 fill-current" /> End Live Session
              </button>
            ) : (
              <>
                <button
                  type="button"
                  disabled={turnMicTranscribing || turnPendingReply}
                  onClick={() => void startSession()}
                  className="flex-1 min-h-[44px] px-4 py-2 rounded-lg bg-[#6C5CE7] hover:bg-[#5B4BD6] dark:bg-[#CCFF00] dark:hover:bg-[#BCEE00] border-2 border-[#4737C9] dark:border-[#99BF00] text-white dark:text-[#09090B] text-xs font-black flex items-center justify-center gap-2 cursor-pointer disabled:opacity-60 transition-colors"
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
                    className="min-h-[44px] px-3 py-2 rounded-lg bg-[#F3F0FF] dark:bg-[#18181D] border-2 border-[#C8BFEB] dark:border-[#2C2C38] hover:border-[#6C5CE7] dark:hover:border-[#CCFF00] text-[#191536] dark:text-[#FFFFFF] text-xs font-black flex items-center gap-1.5 cursor-pointer transition-colors"
                  >
                    <Mic className="w-3.5 h-3.5 text-[#6C5CE7] dark:text-[#CCFF00]" />
                    Voice Turn
                  </button>
                )}
              </>
            )}

            <button
              type="button"
              onClick={() => setMicMuted((m) => !m)}
              disabled={status !== 'live'}
              className={`min-h-[44px] px-3 py-2 rounded-lg border-2 text-xs font-black flex items-center gap-1.5 cursor-pointer disabled:bg-[#ECE8FF] dark:disabled:bg-[#18181F] disabled:text-[#5F5A88] dark:disabled:text-[#9494A3] disabled:border-[#C8BFEB] dark:disabled:border-[#2C2C38] disabled:cursor-not-allowed ${
                micMuted
                  ? 'bg-[#FFE0E2] dark:bg-[#361116] border-[#E53935] text-[#9E1C24] dark:text-[#FCA5A5]'
                  : 'bg-[#F3F0FF] dark:bg-[#18181D] border-[#C8BFEB] dark:border-[#2C2C38] text-[#191536] dark:text-[#FFFFFF]'
              }`}
            >
              {micMuted ? <MicOff className="w-4 h-4" /> : <Mic className="w-4 h-4" />}
              {micMuted ? 'Muted' : 'Mute'}
            </button>

            <button
              type="button"
              onClick={() => void toggleCamera()}
              disabled={status !== 'live'}
              className={`min-h-[44px] px-3 py-2 rounded-lg border-2 text-xs font-black flex items-center gap-1.5 cursor-pointer disabled:bg-[#ECE8FF] dark:disabled:bg-[#18181F] disabled:text-[#5F5A88] dark:disabled:text-[#9494A3] disabled:border-[#C8BFEB] dark:disabled:border-[#2C2C38] disabled:cursor-not-allowed ${
                cameraOn
                  ? 'bg-[#D9F7EA] dark:bg-[#113325] border-[#2FA87A] text-[#0E5E40] dark:text-[#6EE7B7]'
                  : 'bg-[#F3F0FF] dark:bg-[#18181D] border-[#C8BFEB] dark:border-[#2C2C38] text-[#191536] dark:text-[#FFFFFF]'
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
                className={`flex-1 min-h-[44px] px-3 py-2 rounded-lg border-2 text-xs font-black flex items-center justify-between cursor-pointer ${
                  wakeWordEnabled
                    ? 'bg-[#D9F7EA] dark:bg-[#113325] border-[#2FA87A] text-[#0E5E40] dark:text-[#6EE7B7]'
                    : 'bg-[#F3F0FF] dark:bg-[#18181D] border-[#C8BFEB] dark:border-[#2C2C38] text-[#48436E] dark:text-[#B8B8C6]'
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
              className={`min-h-[44px] px-3 py-2 rounded-lg border-2 text-xs font-black flex items-center gap-1.5 cursor-pointer ${
                ttsMuted
                  ? 'bg-[#FFE0E2] dark:bg-[#361116] border-[#E53935] text-[#9E1C24] dark:text-[#FCA5A5]'
                  : 'bg-[#F3F0FF] dark:bg-[#18181D] border-[#C8BFEB] dark:border-[#2C2C38] text-[#191536] dark:text-[#FFFFFF]'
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
          className={`rounded-xl overflow-hidden border-2 border-[#C8BFEB] dark:border-[#2C2C38] bg-[#09090B] ${
            cameraOn ? 'block' : 'hidden'
          }`}
        >
          <div className="px-3 py-2 bg-[#111114] border-b-2 border-[#2C2C38] flex items-center justify-between text-[11px] font-black text-[#CCFF00]">
            <span>LIVE CAMERA FEED (1 FPS)</span>
            <CheckCircle2 className="w-3.5 h-3.5" />
          </div>
          <video ref={videoElRef} autoPlay playsInline muted className="w-full h-48 object-cover" />
        </div>
      </div>

      {/* Right Live Transcript Feed */}
      <div className="lg:col-span-7 rounded-xl p-5 bg-[#FFFFFF] dark:bg-[#111114] border-2 border-[#C8BFEB] dark:border-[#2C2C38] flex flex-col min-h-[420px]">
        <div className="flex items-center justify-between pb-3 border-b-2 border-[#E6E0FA] dark:border-[#27272A]">
          <h4 className="text-sm font-black text-[#191536] dark:text-[#FFFFFF]">Live Voice Transcript</h4>
          <span className="text-[11px] font-bold text-[#48436E] dark:text-[#B8B8C6]">
            {status === 'live' ? 'Interrupt AMI anytime by speaking' : 'Voice input & text turns active'}
          </span>
        </div>

        <div className="flex-1 overflow-y-auto space-y-2.5 py-3 max-h-[340px]">
          {transcripts.map((line) => (
            <div
              key={line.id}
              className={`p-3 rounded-lg border-2 text-xs ${
                line.speaker === 'you'
                  ? 'bg-[#ECE7FF] dark:bg-[#1A1A22] border-[#6C5CE7] dark:border-[#CCFF00] text-[#191536] dark:text-[#FFFFFF] ml-6'
                  : line.speaker === 'ami'
                  ? 'bg-[#F3F0FF] dark:bg-[#18181D] border-[#C8BFEB] dark:border-[#2C2C38] text-[#191536] dark:text-[#FFFFFF] mr-6'
                  : 'bg-[#FAF8FF] dark:bg-[#09090B] border-[#C8BFEB] dark:border-[#27272A] text-[#48436E] dark:text-[#B8B8C6] font-bold'
              }`}
            >
              <div className="flex items-center justify-between text-[10px] font-black uppercase mb-1">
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
            className="flex-1 min-h-[44px] px-3 py-2 rounded-lg bg-[#F7F5FF] dark:bg-[#18181D] border-2 border-[#C8BFEB] dark:border-[#2C2C38] text-xs font-bold text-[#191536] dark:text-[#FFFFFF] placeholder-[#5F5A88] dark:placeholder-[#9494A3] focus:outline-none focus:border-[#6C5CE7] dark:focus:border-[#CCFF00]"
          />
          <button
            type="submit"
            disabled={!textDraft.trim() || turnPendingReply}
            className="min-h-[44px] px-4 py-2 rounded-lg bg-[#6C5CE7] hover:bg-[#5B4BD6] dark:bg-[#CCFF00] dark:hover:bg-[#BCEE00] border-2 border-[#4737C9] dark:border-[#99BF00] text-white dark:text-[#09090B] text-xs font-black flex items-center gap-1.5 cursor-pointer disabled:bg-[#ECE8FF] dark:disabled:bg-[#18181F] disabled:text-[#5F5A88] dark:disabled:text-[#9494A3] disabled:border-[#C8BFEB] dark:disabled:border-[#2C2C38] disabled:cursor-not-allowed transition-colors"
          >
            {turnPendingReply ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Send className="w-3.5 h-3.5" />}
            Send
          </button>
        </form>
      </div>
    </div>
  );
};
