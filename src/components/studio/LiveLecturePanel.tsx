import React, { useEffect, useRef, useState } from 'react';
import {
  Download,
  Gamepad2,
  Headphones,
  Loader2,
  Mic,
  Square,
  Upload,
} from 'lucide-react';
import { useLanguage } from '../../i18n/LanguageContext';
import { StudyStudioClient } from '../../services/studyStudioClient';
import type { ArcadeCard, StructuredLectureNotes } from '../../types/studyStudio';

interface LiveLecturePanelProps {
  isAuthenticated: boolean;
  onRequireAuth?: () => void;
  onSendToPodcast?: (title: string, text: string) => void;
  onSendToArcade?: (title: string, cards: ArcadeCard[]) => void;
}

function formatTimer(sec: number): string {
  const m = Math.floor(sec / 60);
  const s = sec % 60;
  return `${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
}

function buildMarkdownFromNotes(notes: StructuredLectureNotes): string {
  const lines: string[] = [`# ${notes.title}`, '', notes.summary, ''];
  for (const sec of notes.sections) {
    lines.push(`## ${sec.heading}`);
    for (const b of sec.bullets) lines.push(`- ${b}`);
    lines.push('');
  }
  if (notes.keyTerms.length > 0) {
    lines.push('## Key Terms');
    for (const kt of notes.keyTerms) lines.push(`- **${kt.term}**: ${kt.definition}`);
    lines.push('');
  }
  if (notes.examAlerts.length > 0) {
    lines.push('## Exam Alerts');
    for (const alert of notes.examAlerts) lines.push(`- ${alert}`);
    lines.push('');
  }
  return lines.join('\n');
}

export const LiveLecturePanel: React.FC<LiveLecturePanelProps> = ({
  isAuthenticated,
  onRequireAuth,
  onSendToPodcast,
  onSendToArcade,
}) => {
  const { language } = useLanguage();
  const [lectureTitle, setLectureTitle] = useState('');
  const [transcript, setTranscript] = useState('');
  const [interimText, setInterimText] = useState('');
  const [depth, setDepth] = useState<'summarized' | 'standard' | 'comprehensive'>('standard');

  const [isRecording, setIsRecording] = useState(false);
  const [elapsedSec, setElapsedSec] = useState(0);
  const [audioLevel, setAudioLevel] = useState(0);
  const [isTranscribing, setIsTranscribing] = useState(false);
  const [isGeneratingNotes, setIsGeneratingNotes] = useState(false);
  const [notes, setNotes] = useState<StructuredLectureNotes | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [statusMessage, setStatusMessage] = useState<string | null>(null);

  const mediaRecorderRef = useRef<MediaRecorder | null>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const chunksRef = useRef<Blob[]>([]);
  const recognitionRef = useRef<any>(null);
  const timerRef = useRef<ReturnType<typeof setInterval> | null>(null);
  const rafRef = useRef<number | null>(null);
  const audioCtxRef = useRef<AudioContext | null>(null);
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const cleanupMedia = () => {
    if (timerRef.current) {
      clearInterval(timerRef.current);
      timerRef.current = null;
    }
    if (rafRef.current) {
      cancelAnimationFrame(rafRef.current);
      rafRef.current = null;
    }
    if (recognitionRef.current) {
      try {
        recognitionRef.current.stop();
      } catch {
        // ignore stop errors
      }
      recognitionRef.current = null;
    }
    if (streamRef.current) {
      streamRef.current.getTracks().forEach((t) => t.stop());
      streamRef.current = null;
    }
    if (audioCtxRef.current) {
      audioCtxRef.current.close().catch(() => {});
      audioCtxRef.current = null;
    }
    setAudioLevel(0);
    setInterimText('');
  };

  useEffect(() => {
    return () => cleanupMedia();
  }, []);

  const blobToBase64 = (blob: Blob): Promise<string> =>
    new Promise((resolve, reject) => {
      const reader = new FileReader();
      reader.onload = () => resolve(String(reader.result || ''));
      reader.onerror = () => reject(new Error('Failed to read recorded audio.'));
      reader.readAsDataURL(blob);
    });

  const transcribeBlob = async (blob: Blob, fallbackMime = 'audio/webm') => {
    if (!isAuthenticated) {
      onRequireAuth?.();
      return;
    }
    if (blob.size > 10 * 1024 * 1024) {
      setError('Audio file exceeds 10 MB. Please trim or compress the recording first.');
      return;
    }
    setIsTranscribing(true);
    setError(null);
    setStatusMessage('Transcribing lecture audio with AI...');
    try {
      const base64 = await blobToBase64(blob);
      const res = await StudyStudioClient.transcribeLectureAudio({
        audioBase64: base64,
        mimeType: blob.type || fallbackMime,
        language: language.name,
      });
      setTranscript((prev) => (prev.trim() ? `${prev.trim()}\n\n${res.transcript}` : res.transcript));
      setStatusMessage('Transcription complete. Review or click Generate Structured Notes.');
    } catch (err: any) {
      setError(err?.message || 'Audio transcription failed. You can also paste or edit the transcript manually.');
      setStatusMessage(null);
    } finally {
      setIsTranscribing(false);
    }
  };

  const startRecording = async () => {
    setError(null);
    setStatusMessage(null);
    if (typeof navigator === 'undefined' || !navigator.mediaDevices?.getUserMedia) {
      setError('Microphone recording is not supported in this browser. Upload an audio file or paste a transcript instead.');
      return;
    }
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      streamRef.current = stream;
      chunksRef.current = [];

      // Audio level meter
      const AudioCtx = window.AudioContext || (window as any).webkitAudioContext;
      if (AudioCtx) {
        const ctx = new AudioCtx();
        audioCtxRef.current = ctx;
        const source = ctx.createMediaStreamSource(stream);
        const analyser = ctx.createAnalyser();
        analyser.fftSize = 128;
        source.connect(analyser);
        const data = new Uint8Array(analyser.frequencyBinCount);
        const tick = () => {
          analyser.getByteFrequencyData(data);
          const avg = data.reduce((a, b) => a + b, 0) / data.length;
          setAudioLevel(Math.min(1, avg / 90));
          rafRef.current = requestAnimationFrame(tick);
        };
        tick();
      }

      const recorder = new MediaRecorder(stream);
      mediaRecorderRef.current = recorder;
      recorder.ondataavailable = (event) => {
        if (event.data.size > 0) chunksRef.current.push(event.data);
      };
      recorder.onstop = () => {
        const blob = new Blob(chunksRef.current, { type: recorder.mimeType || 'audio/webm' });
        cleanupMedia();
        setIsRecording(false);
        if (blob.size > 1500 && isAuthenticated) {
          void transcribeBlob(blob, recorder.mimeType || 'audio/webm');
        } else if (blob.size > 1500) {
          setStatusMessage('Recording stopped. Sign in to run high-accuracy AI transcription, or keep editing the live transcript.');
        }
      };

      // Optional live browser SpeechRecognition preview while recording
      const SpeechRec = (window as any).SpeechRecognition || (window as any).webkitSpeechRecognition;
      if (SpeechRec) {
        const rec = new SpeechRec();
        rec.continuous = true;
        rec.interimResults = true;
        rec.lang = language.speechLang;
        rec.onresult = (event: any) => {
          let finalText = '';
          let live = '';
          for (let i = event.resultIndex; i < event.results.length; i += 1) {
            const phrase = event.results[i][0]?.transcript || '';
            if (event.results[i].isFinal) finalText += `${phrase} `;
            else live += phrase;
          }
          if (finalText.trim()) {
            setTranscript((prev) => `${prev}${prev ? ' ' : ''}${finalText.trim()}`);
          }
          setInterimText(live);
        };
        rec.onerror = () => {
          // Live preview is optional; MediaRecorder + server transcription still runs.
        };
        try {
          rec.start();
          recognitionRef.current = rec;
        } catch {
          // ignore
        }
      }

      recorder.start();
      setIsRecording(true);
      setElapsedSec(0);
      const startedAt = Date.now();
      timerRef.current = setInterval(() => {
        setElapsedSec(Math.floor((Date.now() - startedAt) / 1000));
      }, 500);
    } catch {
      setError('Microphone permission was denied. Please allow mic access or upload an audio file.');
      cleanupMedia();
    }
  };

  const stopRecording = () => {
    if (mediaRecorderRef.current && mediaRecorderRef.current.state !== 'inactive') {
      mediaRecorderRef.current.stop();
    } else {
      cleanupMedia();
      setIsRecording(false);
    }
  };

  const handleFileUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    if (!file.type.startsWith('audio/')) {
      setError('Please select a valid audio file (MP3, WAV, M4A, WebM, or OGG).');
      return;
    }
    void transcribeBlob(file, file.type || 'audio/mp3');
  };

  const handleGenerateNotes = async () => {
    if (!isAuthenticated) {
      onRequireAuth?.();
      return;
    }
    if (transcript.trim().length < 25) {
      setError('Record a lecture or enter at least 25 characters of transcript text first.');
      return;
    }
    setError(null);
    setStatusMessage(null);
    setIsGeneratingNotes(true);
    try {
      const res = await StudyStudioClient.generateLectureNotes({
        title: lectureTitle.trim() || undefined,
        transcript: transcript.trim(),
        depth,
        language: language.name,
      });
      setNotes(res.notes);
    } catch (err: any) {
      setError(err?.message || 'Failed to generate structured lecture notes.');
    } finally {
      setIsGeneratingNotes(false);
    }
  };

  const handleDownloadNotes = () => {
    if (!notes) return;
    const blob = new Blob([buildMarkdownFromNotes(notes)], { type: 'text/markdown' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `${notes.title.toLowerCase().replace(/[^a-z0-9]+/g, '-').slice(0, 48) || 'lecture-notes'}.md`;
    a.click();
    URL.revokeObjectURL(url);
  };

  return (
    <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
      {/* Left: Live Recorder & Transcript */}
      <section className="lg:col-span-5 rounded-2xl bg-surface border border-line p-5 sm:p-6 space-y-5">
        <div className="flex items-start justify-between gap-3">
          <div>
            <h2 className="text-lg font-semibold text-ink">Live Lecture Capture</h2>
            <p className="text-xs text-ink-soft mt-1">
              Record a live class or upload an audio recording to transcribe and generate structured notes and flashcards.
            </p>
          </div>
          <Mic className="w-5 h-5 text-brand-text shrink-0 mt-0.5" />
        </div>

        {/* Recorder Control Stage */}
        <div className="rounded-xl bg-subtle border border-line p-4 space-y-4">
          <div className="flex items-center justify-between gap-3">
            <div className="flex items-center gap-3">
              {isRecording && (
                <span className="w-2.5 h-2.5 rounded-full bg-rose-600 animate-pulse shrink-0" aria-hidden="true" />
              )}
              <div>
                <div className="text-xs font-medium text-ink">
                  {isRecording ? 'Recording live audio' : isTranscribing ? 'Transcribing audio' : 'Ready to record'}
                </div>
                <div className="text-lg font-semibold text-ink font-mono tabular-nums">
                  {formatTimer(elapsedSec)}
                </div>
              </div>
            </div>

            <div className="flex items-center gap-2">
              {!isRecording ? (
                <button
                  type="button"
                  onClick={startRecording}
                  disabled={isTranscribing}
                  className="min-h-[40px] px-4 py-2 rounded-lg bg-action hover:bg-action-hover disabled:opacity-60 text-white text-xs font-medium flex items-center gap-2 cursor-pointer whitespace-nowrap"
                >
                  <Mic className="w-3.5 h-3.5" />
                  Start Recording
                </button>
              ) : (
                <button
                  type="button"
                  onClick={stopRecording}
                  className="min-h-[40px] px-4 py-2 rounded-lg bg-rose-600 hover:bg-rose-700 text-white text-xs font-medium flex items-center gap-2 cursor-pointer whitespace-nowrap"
                >
                  <Square className="w-3.5 h-3.5 fill-current" />
                  Stop &amp; Transcribe
                </button>
              )}
            </div>
          </div>

          {/* Live Microphone Level Bar */}
          <div className="h-2 rounded-full bg-progress-track overflow-hidden">
            <div
              className="h-full bg-action transition-all duration-100"
              style={{ width: `${Math.round(audioLevel * 100)}%` }}
            />
          </div>

          <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
            <input
              ref={fileInputRef}
              type="file"
              accept="audio/*"
              onChange={handleFileUpload}
              className="hidden"
            />
            <button
              type="button"
              onClick={() => fileInputRef.current?.click()}
              disabled={isRecording || isTranscribing}
              className="min-h-[36px] px-3 py-1.5 rounded-lg border border-line bg-surface hover:bg-hover disabled:opacity-50 text-xs font-medium text-ink flex items-center gap-1.5 cursor-pointer whitespace-nowrap"
            >
              <Upload className="w-3.5 h-3.5" />
              Upload Audio File (max 10 MB)
            </button>
            <span className="text-xs text-ink-muted">MP3 · WAV · M4A · WebM</span>
          </div>
        </div>

        <div className="space-y-4">
          <div>
            <label htmlFor="lecture-title" className="block text-xs font-medium text-ink-soft mb-1.5">
              Lecture Title (optional)
            </label>
            <input
              id="lecture-title"
              type="text"
              value={lectureTitle}
              onChange={(e) => setLectureTitle(e.target.value)}
              placeholder="e.g., Week 4: Thermodynamics & Entropy"
              className="w-full px-3.5 py-2.5 rounded-lg border border-line bg-subtle text-sm text-ink placeholder:text-ink-muted focus:outline-none focus:ring-2 focus:ring-brand"
            />
          </div>

          <div>
            <label htmlFor="lecture-transcript" className="block text-xs font-medium text-ink-soft mb-1.5">
              Lecture Transcript
            </label>
            <textarea
              id="lecture-transcript"
              rows={7}
              value={transcript}
              onChange={(e) => setTranscript(e.target.value)}
              placeholder="Start recording above, upload a lecture clip, or paste raw transcript text here..."
              className="w-full px-3.5 py-2.5 rounded-lg border border-line bg-subtle text-sm text-ink placeholder:text-ink-muted focus:outline-none focus:ring-2 focus:ring-brand resize-y"
            />
            {interimText && (
              <p className="text-xs text-ink-muted italic mt-1">Hearing: {interimText}</p>
            )}
          </div>

          <div className="space-y-2">
            <span className="block text-xs font-medium text-ink-soft">Note Detail Level</span>
            <div className="grid grid-cols-3 gap-1 p-1 rounded-lg bg-subtle border border-line">
              {(['summarized', 'standard', 'comprehensive'] as const).map((level) => (
                <button
                  key={level}
                  type="button"
                  onClick={() => setDepth(level)}
                  className={`min-h-[36px] px-2 py-1.5 rounded-md text-xs font-medium capitalize transition-colors cursor-pointer whitespace-nowrap ${
                    depth === level ? 'bg-surface text-ink shadow-sm' : 'text-ink-soft hover:text-ink'
                  }`}
                >
                  {level}
                </button>
              ))}
            </div>
          </div>

          {statusMessage && (
            <div className="p-3 rounded-lg bg-tint text-brand-text text-xs font-medium">
              {statusMessage}
            </div>
          )}
          {error && (
            <div className="p-3 rounded-lg bg-rose-50 dark:bg-rose-950/30 border border-rose-200 dark:border-rose-800 text-xs text-rose-700 dark:text-rose-300">
              {error}
            </div>
          )}

          <button
            type="button"
            onClick={handleGenerateNotes}
            disabled={isGeneratingNotes || isTranscribing}
            className="w-full min-h-[44px] px-4 py-2.5 rounded-lg bg-action hover:bg-action-hover disabled:opacity-60 text-white text-sm font-medium flex items-center justify-center gap-2 cursor-pointer"
          >
            {isGeneratingNotes ? (
              <>
                <Loader2 className="w-4 h-4 animate-spin" />
                Structuring Lecture Notes...
              </>
            ) : (
              'Generate Structured Notes'
            )}
          </button>
        </div>
      </section>

      {/* Right: Structured Notes Output */}
      <section className="lg:col-span-7">
        {!notes ? (
          <div className="rounded-2xl bg-surface border border-line p-8 sm:p-10 text-center space-y-3">
            <div className="w-12 h-12 rounded-xl bg-tint text-brand-text flex items-center justify-center mx-auto">
              <Mic className="w-6 h-6" />
            </div>
            <h3 className="text-base font-semibold text-ink">Structured notes appear here</h3>
            <p className="text-sm text-ink-soft max-w-md mx-auto">
              Once your lecture transcript is ready, generate organized outline sections, key definitions, exam alerts, and flashcards ready for the Study Arcade or Audio Recap.
            </p>
          </div>
        ) : (
          <div className="rounded-2xl bg-surface border border-line p-5 sm:p-6 space-y-6">
            <div className="flex flex-wrap items-start justify-between gap-3">
              <div className="space-y-1">
                <div className="text-xs text-ink-muted tabular-nums">
                  {notes.sections.length} sections · {notes.keyTerms.length} terms · {notes.flashcards.length} flashcards
                </div>
                <h3 className="text-xl font-semibold text-ink">{notes.title}</h3>
              </div>
              <div className="flex flex-wrap items-center gap-2">
                {onSendToPodcast && (
                  <button
                    type="button"
                    onClick={() => onSendToPodcast(notes.title, buildMarkdownFromNotes(notes))}
                    className="min-h-[36px] px-3 py-1.5 rounded-lg border border-line bg-subtle hover:bg-hover text-xs font-medium text-ink flex items-center gap-1.5 cursor-pointer whitespace-nowrap"
                  >
                    <Headphones className="w-3.5 h-3.5" />
                    Make Audio Recap
                  </button>
                )}
                {onSendToArcade && notes.flashcards.length > 0 && (
                  <button
                    type="button"
                    onClick={() =>
                      onSendToArcade(
                        notes.title,
                        notes.flashcards.map((fc, i) => ({
                          id: `lec_${Date.now()}_${i}`,
                          term: fc.front,
                          definition: fc.back,
                        }))
                      )
                    }
                    className="min-h-[36px] px-3 py-1.5 rounded-lg border border-line bg-subtle hover:bg-hover text-xs font-medium text-ink flex items-center gap-1.5 cursor-pointer whitespace-nowrap"
                  >
                    <Gamepad2 className="w-3.5 h-3.5" />
                    Play in Arcade
                  </button>
                )}
                <button
                  type="button"
                  onClick={handleDownloadNotes}
                  className="min-h-[36px] px-3 py-1.5 rounded-lg border border-line bg-surface hover:bg-hover text-xs font-medium text-ink flex items-center gap-1.5 cursor-pointer whitespace-nowrap"
                >
                  <Download className="w-3.5 h-3.5" />
                  Export MD
                </button>
              </div>
            </div>

            <p className="text-sm text-ink-soft leading-relaxed">{notes.summary}</p>

            <div className="space-y-4 border-t border-line pt-5">
              {notes.sections.map((section, idx) => (
                <div key={idx} className="space-y-2">
                  <h4 className="text-sm font-semibold text-ink">
                    {idx + 1}. {section.heading}
                  </h4>
                  <ul className="list-disc pl-5 space-y-1.5 text-sm text-ink-soft">
                    {section.bullets.map((bullet, bIdx) => (
                      <li key={bIdx}>{bullet}</li>
                    ))}
                  </ul>
                </div>
              ))}
            </div>

            {notes.keyTerms.length > 0 && (
              <div className="space-y-3 border-t border-line pt-5">
                <h4 className="text-sm font-semibold text-ink">Key Definitions</h4>
                <dl className="grid grid-cols-1 sm:grid-cols-2 gap-x-6 gap-y-3">
                  {notes.keyTerms.map((item, idx) => (
                    <div key={idx} className="border-b border-line pb-2">
                      <dt className="text-xs font-semibold text-ink">{item.term}</dt>
                      <dd className="text-xs text-ink-soft mt-0.5 leading-relaxed">{item.definition}</dd>
                    </div>
                  ))}
                </dl>
              </div>
            )}

            {notes.examAlerts.length > 0 && (
              <div className="space-y-2 border-t border-line pt-5">
                <h4 className="text-sm font-semibold text-ink">Likely Exam Focus</h4>
                <ul className="list-disc pl-5 space-y-1 text-sm text-ink-soft">
                  {notes.examAlerts.map((alert, idx) => (
                    <li key={idx}>{alert}</li>
                  ))}
                </ul>
              </div>
            )}
          </div>
        )}
      </section>
    </div>
  );
};
