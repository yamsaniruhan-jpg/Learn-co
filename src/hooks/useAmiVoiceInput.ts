import { useState, useRef, useCallback, useEffect } from 'react';
import { AmiClient } from '../services/amiClient';
import { AuthClient } from '../services/authClient';
import { blobToBase64, pickSupportedRecorderMime } from '../utils/amiAudio';

export interface UseAmiVoiceInputOptions {
  onTranscript: (text: string) => void;
  onInterim?: (text: string) => void;
  promptHint?: string;
}

export interface UseAmiVoiceInputReturn {
  isListening: boolean;
  isTranscribing: boolean;
  micLevel: number;
  interimText: string;
  voiceError: string | null;
  clearVoiceError: () => void;
  startListening: () => Promise<void>;
  stopListening: () => void;
  toggleListening: () => void;
}

export function useAmiVoiceInput(options: UseAmiVoiceInputOptions): UseAmiVoiceInputReturn {
  const { onTranscript, onInterim, promptHint } = options;

  const [isListening, setIsListening] = useState(false);
  const [isTranscribing, setIsTranscribing] = useState(false);
  const [micLevel, setMicLevel] = useState(0);
  const [interimText, setInterimText] = useState('');
  const [voiceError, setVoiceError] = useState<string | null>(null);

  const onTranscriptRef = useRef(onTranscript);
  const onInterimRef = useRef(onInterim);
  const promptHintRef = useRef(promptHint);
  onTranscriptRef.current = onTranscript;
  onInterimRef.current = onInterim;
  promptHintRef.current = promptHint;

  const isListeningRef = useRef(false);
  const streamRef = useRef<MediaStream | null>(null);
  const recorderRef = useRef<MediaRecorder | null>(null);
  const chunksRef = useRef<Blob[]>([]);
  const recognitionRef = useRef<any>(null);
  const audioCtxRef = useRef<AudioContext | null>(null);
  const rafRef = useRef<number | null>(null);
  const finalTranscriptRef = useRef('');
  const latestInterimRef = useRef('');
  const speechErroredRef = useRef(false);
  const recognitionEndPromiseRef = useRef<Promise<void> | null>(null);
  const recognitionEndResolveRef = useRef<(() => void) | null>(null);

  const cleanupHardware = useCallback(() => {
    if (rafRef.current !== null) {
      cancelAnimationFrame(rafRef.current);
      rafRef.current = null;
    }
    if (audioCtxRef.current && audioCtxRef.current.state !== 'closed') {
      void audioCtxRef.current.close().catch(() => {});
      audioCtxRef.current = null;
    }
    if (recognitionRef.current) {
      try {
        recognitionRef.current.stop();
      } catch {
        // ignore stop failure
      }
      recognitionRef.current = null;
    }
    if (recognitionEndResolveRef.current) {
      recognitionEndResolveRef.current();
      recognitionEndResolveRef.current = null;
    }
    recognitionEndPromiseRef.current = null;
    if (streamRef.current) {
      streamRef.current.getTracks().forEach((t) => t.stop());
      streamRef.current = null;
    }
    setMicLevel(0);
  }, []);

  const stopListening = useCallback(() => {
    if (!isListeningRef.current) return;
    isListeningRef.current = false;
    setIsListening(false);

    if (recognitionRef.current) {
      try {
        recognitionRef.current.stop();
      } catch {
        // ignore
      }
      recognitionRef.current = null;
    }

    const recorder = recorderRef.current;
    if (recorder && recorder.state !== 'inactive') {
      try {
        recorder.stop();
      } catch {
        cleanupHardware();
      }
    } else {
      cleanupHardware();
      const spoken = `${finalTranscriptRef.current} ${latestInterimRef.current}`.trim();
      if (spoken) {
        onTranscriptRef.current(spoken);
      }
    }
    setInterimText('');
  }, [cleanupHardware]);

  useEffect(() => {
    return () => {
      isListeningRef.current = false;
      recorderRef.current = null;
      cleanupHardware();
    };
  }, [cleanupHardware]);

  const startListening = useCallback(async () => {
    if (isListeningRef.current || isTranscribing) return;
    setVoiceError(null);
    setInterimText('');
    finalTranscriptRef.current = '';
    latestInterimRef.current = '';
    speechErroredRef.current = false;
    chunksRef.current = [];

    if (!navigator.mediaDevices?.getUserMedia) {
      setVoiceError('Microphone capture is not supported in this browser.');
      return;
    }

    let stream: MediaStream;
    try {
      stream = await navigator.mediaDevices.getUserMedia({
        audio: {
          echoCancellation: true,
          noiseSuppression: true,
        },
      });
    } catch {
      try {
        stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      } catch (err: any) {
        setVoiceError(
          err?.name === 'NotAllowedError'
            ? 'Microphone permission denied. Allow mic access in browser settings and try again.'
            : err?.message || 'Unable to access microphone.'
        );
        return;
      }
    }

    streamRef.current = stream;
    isListeningRef.current = true;
    setIsListening(true);

    // Real-time level meter
    try {
      const AudioCtx = window.AudioContext || (window as any).webkitAudioContext;
      if (AudioCtx) {
        const ctx = new AudioCtx();
        if (ctx.state === 'suspended') {
          await ctx.resume().catch(() => {});
        }
        audioCtxRef.current = ctx;
        const source = ctx.createMediaStreamSource(stream);
        const analyser = ctx.createAnalyser();
        analyser.fftSize = 64;
        source.connect(analyser);
        const buf = new Uint8Array(analyser.frequencyBinCount);
        const tick = () => {
          if (!isListeningRef.current || !audioCtxRef.current) return;
          analyser.getByteTimeDomainData(buf);
          let sumSq = 0;
          for (let i = 0; i < buf.length; i++) {
            const norm = (buf[i] - 128) / 128;
            sumSq += norm * norm;
          }
          const rms = Math.sqrt(sumSq / buf.length);
          setMicLevel(Math.min(100, Math.round(rms * 420)));
          rafRef.current = requestAnimationFrame(tick);
        };
        rafRef.current = requestAnimationFrame(tick);
      }
    } catch {
      // meter is optional
    }

    // Browser live SpeechRecognition (instant captions when allowed)
    const SpeechRec = (window as any).SpeechRecognition || (window as any).webkitSpeechRecognition;
    if (SpeechRec) {
      try {
        const rec = new SpeechRec();
        rec.continuous = true;
        rec.interimResults = true;
        rec.lang = 'en-US';

        rec.onresult = (event: any) => {
          let finalized = '';
          let interim = '';
          for (let i = 0; i < event.results.length; i++) {
            const piece = String(event.results[i]?.[0]?.transcript || '');
            if (event.results[i].isFinal) {
              finalized += (finalized ? ' ' : '') + piece.trim();
            } else {
              interim += (interim ? ' ' : '') + piece.trim();
            }
          }
          finalTranscriptRef.current = finalized;
          latestInterimRef.current = interim;
          const combinedLive = `${finalized} ${interim}`.trim();
          setInterimText(combinedLive);
          onInterimRef.current?.(combinedLive);
        };

        rec.onerror = (ev: any) => {
          const code = String(ev?.error || '');
          if (code !== 'no-speech' && code !== 'aborted') {
            speechErroredRef.current = true;
          }
        };

        rec.onend = () => {
          recognitionRef.current = null;
          if (recognitionEndResolveRef.current) {
            recognitionEndResolveRef.current();
            recognitionEndResolveRef.current = null;
          }
        };

        recognitionEndPromiseRef.current = new Promise<void>((resolve) => {
          recognitionEndResolveRef.current = resolve;
        });
        rec.start();
        recognitionRef.current = rec;
      } catch {
        speechErroredRef.current = true;
        recognitionEndPromiseRef.current = null;
        recognitionEndResolveRef.current = null;
      }
    }

    // MediaRecorder audio backup for server transcription when SpeechRecognition is unavailable/blocked
    try {
      const mimeType = pickSupportedRecorderMime();
      const recorder = mimeType ? new MediaRecorder(stream, { mimeType }) : new MediaRecorder(stream);
      recorderRef.current = recorder;

      recorder.ondataavailable = (ev) => {
        if (ev.data && ev.data.size > 0) {
          chunksRef.current.push(ev.data);
        }
      };

      recorder.onstop = async () => {
        recorderRef.current = null;
        const mime = recorder.mimeType || mimeType || 'audio/webm';
        const blobs = [...chunksRef.current];
        chunksRef.current = [];

        const pendingRecEnd = recognitionEndPromiseRef.current;
        if (pendingRecEnd && !`${finalTranscriptRef.current} ${latestInterimRef.current}`.trim()) {
          await Promise.race([pendingRecEnd, new Promise((r) => setTimeout(r, 250))]);
        }

        const browserText = `${finalTranscriptRef.current} ${latestInterimRef.current}`.trim();
        cleanupHardware();
        if (browserText) {
          onTranscriptRef.current(browserText);
          return;
        }

        if (blobs.length > 0) {
          const audioBlob = new Blob(blobs, { type: mime });
          if (audioBlob.size > 300) {
            if (AuthClient.hasSession()) {
              setIsTranscribing(true);
              try {
                const audioBase64 = await blobToBase64(audioBlob);
                const res = await AmiClient.transcribeAudio({
                  audioBase64,
                  mimeType: mime,
                  promptHint: promptHintRef.current,
                });
                if (res.transcript.trim()) {
                  onTranscriptRef.current(res.transcript.trim());
                } else {
                  setVoiceError('No speech detected in the recording. Please speak closer to the mic and try again.');
                }
              } catch (err: any) {
                setVoiceError(err?.message || 'Unable to transcribe recorded voice.');
              } finally {
                setIsTranscribing(false);
              }
            } else {
              setVoiceError(
                'Browser speech recognition returned empty in Guest Mode. Sign in for Gemini cloud voice transcription, or try Chrome/Edge speech dictation.'
              );
            }
            return;
          }
        }

        if (speechErroredRef.current || !SpeechRec) {
          setVoiceError('Voice recognition unavailable in this browser context.');
        }
      };

      recorder.start(250);
    } catch {
      // SpeechRecognition alone will provide text if MediaRecorder fails
    }
  }, [cleanupHardware, isTranscribing]);

  const toggleListening = useCallback(() => {
    if (isListeningRef.current) {
      stopListening();
    } else {
      void startListening();
    }
  }, [startListening, stopListening]);

  return {
    isListening,
    isTranscribing,
    micLevel,
    interimText,
    voiceError,
    clearVoiceError: () => setVoiceError(null),
    startListening,
    stopListening,
    toggleListening,
  };
}
