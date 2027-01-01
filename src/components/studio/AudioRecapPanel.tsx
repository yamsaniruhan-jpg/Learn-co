import React, { useEffect, useRef, useState } from 'react';
import {
  Download,
  Headphones,
  Loader2,
  Pause,
  Play,
  RotateCcw,
  Volume2,
  VolumeX,
} from 'lucide-react';
import { useLanguage } from '../../i18n/LanguageContext';
import { base64ToAudioBlobUrl, StudyStudioClient } from '../../services/studyStudioClient';
import type { PodcastScript } from '../../types/studyStudio';

interface AudioRecapPanelProps {
  initialText?: string;
  initialTitle?: string;
  isAuthenticated: boolean;
  onRequireAuth?: () => void;
}

const VOICE_OPTIONS = [
  { id: 'Puck', label: 'Puck (Upbeat)' },
  { id: 'Kore', label: 'Kore (Clear)' },
  { id: 'Zephyr', label: 'Zephyr (Warm)' },
  { id: 'Charon', label: 'Charon (Deep)' },
  { id: 'Fenrir', label: 'Fenrir (Bold)' },
];

const SAMPLE_TOPIC = `Cellular respiration converts glucose and oxygen into ATP across four stages. First, glycolysis in the cytoplasm splits one 6-carbon glucose into two 3-carbon pyruvate molecules, netting 2 ATP and 2 NADH without oxygen. Next, pyruvate oxidation inside the mitochondrial matrix turns each pyruvate into Acetyl-CoA, releasing CO2. Third, the citric acid (Krebs) cycle runs twice per glucose, generating NADH, FADH2, 2 ATP, and 4 CO2. Finally, oxidative phosphorylation along the inner mitochondrial membrane uses the electron transport chain and ATP synthase to harvest roughly 28 to 32 ATP while reducing oxygen to water.`;

function formatTime(sec: number): string {
  if (!Number.isFinite(sec) || sec < 0) return '0:00';
  const m = Math.floor(sec / 60);
  const s = Math.floor(sec % 60);
  return `${m}:${String(s).padStart(2, '0')}`;
}

export const AudioRecapPanel: React.FC<AudioRecapPanelProps> = ({
  initialText,
  initialTitle,
  isAuthenticated,
  onRequireAuth,
}) => {
  const { language } = useLanguage();
  const [title, setTitle] = useState(initialTitle || '');
  const [content, setContent] = useState(initialText || '');
  const [format, setFormat] = useState<'dual_podcast' | 'solo_lecture'>('dual_podcast');
  const [length, setLength] = useState<'brief' | 'standard' | 'deep'>('standard');
  const [voiceAlex, setVoiceAlex] = useState('Puck');
  const [voiceSam, setVoiceSam] = useState('Kore');

  const [script, setScript] = useState<PodcastScript | null>(null);
  const [audioUrl, setAudioUrl] = useState<string | null>(null);
  const [isGeneratingScript, setIsGeneratingScript] = useState(false);
  const [isSynthesizing, setIsSynthesizing] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const audioRef = useRef<HTMLAudioElement | null>(null);
  const [isPlaying, setIsPlaying] = useState(false);
  const [currentTime, setCurrentTime] = useState(0);
  const [duration, setDuration] = useState(0);
  const [playbackRate, setPlaybackRate] = useState(1);
  const [isMuted, setIsMuted] = useState(false);
  const [isSpeakingLocal, setIsSpeakingLocal] = useState(false);
  const [activeLineIdx, setActiveLineIdx] = useState<number | null>(null);

  useEffect(() => {
    if (initialText) setContent(initialText);
    if (initialTitle) setTitle(initialTitle);
  }, [initialText, initialTitle]);

  useEffect(() => {
    return () => {
      if (audioUrl) URL.revokeObjectURL(audioUrl);
      if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
        window.speechSynthesis.cancel();
      }
    };
  }, [audioUrl]);

  useEffect(() => {
    if (audioRef.current) {
      audioRef.current.playbackRate = playbackRate;
      audioRef.current.muted = isMuted;
    }
  }, [playbackRate, isMuted]);

  const stopBrowserReadAloud = () => {
    if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
      window.speechSynthesis.cancel();
    }
    setIsSpeakingLocal(false);
    setActiveLineIdx(null);
  };

  const handleGenerateScript = async () => {
    if (!isAuthenticated) {
      onRequireAuth?.();
      return;
    }
    const trimmed = content.trim();
    if (trimmed.length < 30) {
      setError('Paste at least 30 characters of notes, a reading excerpt, or a topic outline.');
      return;
    }
    setError(null);
    stopBrowserReadAloud();
    setIsGeneratingScript(true);
    try {
      const res = await StudyStudioClient.generatePodcastScript({
        title: title.trim() || undefined,
        content: trimmed,
        format,
        length,
        language: language.name,
      });
      setScript(res.script);
      if (audioUrl) {
        URL.revokeObjectURL(audioUrl);
        setAudioUrl(null);
      }
      setIsPlaying(false);
      setCurrentTime(0);
      setDuration(0);
    } catch (err: any) {
      setError(err?.message || 'Could not generate the audio recap script.');
    } finally {
      setIsGeneratingScript(false);
    }
  };

  const handleSynthesizeAudio = async () => {
    if (!script) return;
    if (!isAuthenticated) {
      onRequireAuth?.();
      return;
    }
    setError(null);
    stopBrowserReadAloud();
    setIsSynthesizing(true);
    try {
      const res = await StudyStudioClient.synthesizePodcastAudio({
        dialogue: script.dialogue,
        voiceAlex,
        voiceSam,
        speechLang: language.speechLang,
      });
      if (audioUrl) URL.revokeObjectURL(audioUrl);
      const nextUrl = base64ToAudioBlobUrl(res.audioBase64, res.mimeType);
      setAudioUrl(nextUrl);
      setCurrentTime(0);
      setIsPlaying(false);
    } catch (err: any) {
      setError(err?.message || 'Could not synthesize studio audio.');
    } finally {
      setIsSynthesizing(false);
    }
  };

  const togglePlay = () => {
    const el = audioRef.current;
    if (!el || !audioUrl) return;
    stopBrowserReadAloud();
    if (el.paused) {
      void el.play().catch(() => setError('Audio playback could not start. Please press Play again.'));
    } else {
      el.pause();
    }
  };

  const handleBrowserPreview = () => {
    if (!script || typeof window === 'undefined' || !('speechSynthesis' in window)) return;
    if (isSpeakingLocal) {
      stopBrowserReadAloud();
      return;
    }
    audioRef.current?.pause();
    window.speechSynthesis.cancel();
    setIsSpeakingLocal(true);
    const voices = window.speechSynthesis.getVoices();
    const lines = script.dialogue;

    const speakIndex = (idx: number) => {
      if (idx >= lines.length) {
        setIsSpeakingLocal(false);
        setActiveLineIdx(null);
        return;
      }
      setActiveLineIdx(idx);
      const line = lines[idx];
      const utterance = new SpeechSynthesisUtterance(
        line.text.replace(/<[^>]+>/g, '').replace(/\|[^|]+\|/g, '')
      );
      utterance.lang = language.speechLang;
      utterance.rate = playbackRate;
      utterance.pitch = line.speaker === 'Sam' ? 1.08 : 0.96;
      if (voices.length > 1) {
        utterance.voice = line.speaker === 'Sam' ? voices[1] : voices[0];
      }
      utterance.onend = () => speakIndex(idx + 1);
      utterance.onerror = () => {
        setIsSpeakingLocal(false);
        setActiveLineIdx(null);
      };
      window.speechSynthesis.speak(utterance);
    };
    speakIndex(0);
  };

  const handleDownloadWav = () => {
    if (!audioUrl) return;
    const a = document.createElement('a');
    a.href = audioUrl;
    const slug = (script?.title || 'audio-recap').toLowerCase().replace(/[^a-z0-9]+/g, '-').slice(0, 48);
    a.download = `${slug || 'audio-recap'}.wav`;
    a.click();
  };

  return (
    <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
      {/* Left: Source Input & Controls */}
      <section className="lg:col-span-5 rounded-2xl bg-surface border border-line p-5 sm:p-6 space-y-5">
        <div className="flex items-start justify-between gap-3">
          <div>
            <h2 className="text-lg font-semibold text-ink">Audio Recap Studio</h2>
            <p className="text-xs text-ink-soft mt-1">
              Turn notes, readings, or outlines into a two-host podcast or solo lecture you can listen to anywhere.
            </p>
          </div>
          <Headphones className="w-5 h-5 text-brand-text shrink-0 mt-0.5" />
        </div>

        <div className="space-y-4">
          <div>
            <label htmlFor="podcast-title" className="block text-xs font-medium text-ink-soft mb-1.5">
              Episode Title (optional)
            </label>
            <input
              id="podcast-title"
              type="text"
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder="e.g., Cellular Respiration Deep Dive"
              className="w-full px-3.5 py-2.5 rounded-lg border border-line bg-subtle text-sm text-ink placeholder:text-ink-muted focus:outline-none focus:ring-2 focus:ring-brand"
            />
          </div>

          <div>
            <div className="flex items-center justify-between gap-2 mb-1.5">
              <label htmlFor="podcast-content" className="text-xs font-medium text-ink-soft">
                Study Material
              </label>
              <button
                type="button"
                onClick={() => {
                  setTitle('Cellular Respiration Overview');
                  setContent(SAMPLE_TOPIC);
                  setError(null);
                }}
                className="text-xs font-medium text-brand-text hover:underline cursor-pointer whitespace-nowrap"
              >
                Load sample notes
              </button>
            </div>
            <textarea
              id="podcast-content"
              rows={7}
              value={content}
              onChange={(e) => setContent(e.target.value)}
              placeholder="Paste lecture notes, textbook paragraphs, or exam topics..."
              className="w-full px-3.5 py-2.5 rounded-lg border border-line bg-subtle text-sm text-ink placeholder:text-ink-muted focus:outline-none focus:ring-2 focus:ring-brand resize-y"
            />
            <div className="mt-1 flex items-center justify-between text-xs text-ink-muted tabular-nums">
              <span>{content.trim().length} characters</span>
              <span>Minimum 30 characters</span>
            </div>
          </div>

          <div className="space-y-2">
            <span className="block text-xs font-medium text-ink-soft">Format</span>
            <div className="grid grid-cols-2 gap-1 p-1 rounded-lg bg-subtle border border-line">
              <button
                type="button"
                onClick={() => setFormat('dual_podcast')}
                className={`min-h-[38px] px-3 py-1.5 rounded-md text-xs font-medium transition-colors cursor-pointer whitespace-nowrap ${
                  format === 'dual_podcast'
                    ? 'bg-surface text-ink shadow-sm'
                    : 'text-ink-soft hover:text-ink'
                }`}
              >
                Two-Host Podcast
              </button>
              <button
                type="button"
                onClick={() => setFormat('solo_lecture')}
                className={`min-h-[38px] px-3 py-1.5 rounded-md text-xs font-medium transition-colors cursor-pointer whitespace-nowrap ${
                  format === 'solo_lecture'
                    ? 'bg-surface text-ink shadow-sm'
                    : 'text-ink-soft hover:text-ink'
                }`}
              >
                Solo Audio Lecture
              </button>
            </div>
          </div>

          <div className="space-y-2">
            <span className="block text-xs font-medium text-ink-soft">Episode Length</span>
            <div className="grid grid-cols-3 gap-1 p-1 rounded-lg bg-subtle border border-line">
              {(['brief', 'standard', 'deep'] as const).map((opt) => (
                <button
                  key={opt}
                  type="button"
                  onClick={() => setLength(opt)}
                  className={`min-h-[36px] px-2.5 py-1.5 rounded-md text-xs font-medium capitalize transition-colors cursor-pointer whitespace-nowrap ${
                    length === opt
                      ? 'bg-surface text-ink shadow-sm'
                      : 'text-ink-soft hover:text-ink'
                  }`}
                >
                  {opt}
                </button>
              ))}
            </div>
          </div>

          <div className={`grid gap-3 ${format === 'dual_podcast' ? 'grid-cols-2' : 'grid-cols-1'}`}>
            <div>
              <label htmlFor="voice-alex" className="block text-xs font-medium text-ink-soft mb-1">
                Host Alex Voice
              </label>
              <select
                id="voice-alex"
                value={voiceAlex}
                onChange={(e) => setVoiceAlex(e.target.value)}
                className="w-full px-3 py-2 rounded-lg border border-line bg-subtle text-xs text-ink focus:outline-none focus:ring-2 focus:ring-brand"
              >
                {VOICE_OPTIONS.map((v) => (
                  <option key={v.id} value={v.id}>
                    {v.label}
                  </option>
                ))}
              </select>
            </div>
            {format === 'dual_podcast' && (
              <div>
                <label htmlFor="voice-sam" className="block text-xs font-medium text-ink-soft mb-1">
                  Co-host Sam Voice
                </label>
                <select
                  id="voice-sam"
                  value={voiceSam}
                  onChange={(e) => setVoiceSam(e.target.value)}
                  className="w-full px-3 py-2 rounded-lg border border-line bg-subtle text-xs text-ink focus:outline-none focus:ring-2 focus:ring-brand"
                >
                  {VOICE_OPTIONS.map((v) => (
                    <option key={v.id} value={v.id}>
                      {v.label}
                    </option>
                  ))}
                </select>
              </div>
            )}
          </div>

          {error && (
            <div className="p-3 rounded-lg bg-rose-50 dark:bg-rose-950/30 border border-rose-200 dark:border-rose-800 text-xs text-rose-700 dark:text-rose-300">
              {error}
            </div>
          )}

          <button
            type="button"
            onClick={handleGenerateScript}
            disabled={isGeneratingScript}
            className="w-full min-h-[44px] px-4 py-2.5 rounded-lg bg-action hover:bg-action-hover disabled:opacity-60 text-white text-sm font-medium flex items-center justify-center gap-2 transition-colors cursor-pointer"
          >
            {isGeneratingScript ? (
              <>
                <Loader2 className="w-4 h-4 animate-spin" />
                Writing Podcast Script...
              </>
            ) : (
              'Generate Recap Script'
            )}
          </button>
        </div>
      </section>

      {/* Right: Studio Player & Transcript */}
      <section className="lg:col-span-7 space-y-5">
        {!script ? (
          <div className="rounded-2xl bg-surface border border-line p-8 sm:p-10 text-center space-y-3">
            <div className="w-12 h-12 rounded-xl bg-tint text-brand-text flex items-center justify-center mx-auto">
              <Headphones className="w-6 h-6" />
            </div>
            <h3 className="text-base font-semibold text-ink">No episode generated yet</h3>
            <p className="text-sm text-ink-soft max-w-md mx-auto">
              Add your study notes on the left and click Generate Recap Script to draft an engaging audio conversation with downloadable WAV synthesis.
            </p>
          </div>
        ) : (
          <div className="rounded-2xl bg-surface border border-line p-5 sm:p-6 space-y-6">
            <div className="space-y-1.5">
              <div className="flex items-center gap-2 text-xs text-ink-muted tabular-nums">
                <span>{format === 'dual_podcast' ? 'Two-host podcast' : 'Solo lecture'}</span>
                <span aria-hidden="true">·</span>
                <span>~{script.durationEstimateMinutes} min</span>
                <span aria-hidden="true">·</span>
                <span>{script.dialogue.length} segments</span>
              </div>
              <h3 className="text-xl font-semibold text-ink text-balance">{script.title}</h3>
              {script.summary && <p className="text-sm text-ink-soft leading-relaxed">{script.summary}</p>}
            </div>

            {/* Audio Synthesis & Player Controls */}
            <div className="rounded-xl bg-subtle border border-line p-4 space-y-4">
              {audioUrl && (
                <audio
                  ref={audioRef}
                  src={audioUrl}
                  onTimeUpdate={(e) => setCurrentTime(e.currentTarget.currentTime)}
                  onLoadedMetadata={(e) => setDuration(e.currentTarget.duration)}
                  onPlay={() => setIsPlaying(true)}
                  onPause={() => setIsPlaying(false)}
                  onEnded={() => setIsPlaying(false)}
                />
              )}

              <div className="flex flex-wrap items-center justify-between gap-3">
                <div className="flex flex-wrap items-center gap-2">
                  <button
                    type="button"
                    onClick={handleSynthesizeAudio}
                    disabled={isSynthesizing}
                    className="min-h-[40px] px-4 py-2 rounded-lg bg-action hover:bg-action-hover disabled:opacity-60 text-white text-xs font-medium flex items-center gap-2 transition-colors cursor-pointer whitespace-nowrap"
                  >
                    {isSynthesizing ? (
                      <>
                        <Loader2 className="w-3.5 h-3.5 animate-spin" />
                        Synthesizing Audio...
                      </>
                    ) : audioUrl ? (
                      <>
                        <RotateCcw className="w-3.5 h-3.5" />
                        Regenerate Studio Audio
                      </>
                    ) : (
                      <>
                        <Headphones className="w-3.5 h-3.5" />
                        Synthesize Studio WAV
                      </>
                    )}
                  </button>

                  {typeof window !== 'undefined' && 'speechSynthesis' in window && (
                    <button
                      type="button"
                      onClick={handleBrowserPreview}
                      className="min-h-[40px] px-3.5 py-2 rounded-lg bg-surface hover:bg-hover border border-line text-ink text-xs font-medium flex items-center gap-1.5 transition-colors cursor-pointer whitespace-nowrap"
                    >
                      {isSpeakingLocal ? <Pause className="w-3.5 h-3.5" /> : <Play className="w-3.5 h-3.5" />}
                      {isSpeakingLocal ? 'Stop Browser Read' : 'Quick Browser Listen'}
                    </button>
                  )}
                </div>

                <div className="flex items-center gap-2">
                  <select
                    aria-label="Playback speed"
                    value={playbackRate}
                    onChange={(e) => setPlaybackRate(Number(e.target.value))}
                    className="px-2.5 py-1.5 rounded-lg border border-line bg-surface text-xs text-ink tabular-nums"
                  >
                    {[0.75, 1, 1.25, 1.5, 2].map((r) => (
                      <option key={r} value={r}>
                        {r}x
                      </option>
                    ))}
                  </select>
                  {audioUrl && (
                    <button
                      type="button"
                      onClick={handleDownloadWav}
                      className="min-h-[36px] px-3 py-1.5 rounded-lg border border-line bg-surface hover:bg-hover text-xs font-medium text-ink flex items-center gap-1.5 cursor-pointer whitespace-nowrap"
                    >
                      <Download className="w-3.5 h-3.5" />
                      Download WAV
                    </button>
                  )}
                </div>
              </div>

              {audioUrl && (
                <div className="flex items-center gap-3 pt-1">
                  <button
                    type="button"
                    onClick={togglePlay}
                    aria-label={isPlaying ? 'Pause audio recap' : 'Play audio recap'}
                    className="w-10 h-10 rounded-full bg-action hover:bg-action-hover text-white flex items-center justify-center shrink-0 cursor-pointer transition-colors"
                  >
                    {isPlaying ? <Pause className="w-4 h-4" /> : <Play className="w-4 h-4 ml-0.5" />}
                  </button>
                  <div className="flex-1 space-y-1">
                    <input
                      type="range"
                      aria-label="Audio timeline scrubber"
                      min={0}
                      max={duration || 1}
                      step={0.1}
                      value={Math.min(currentTime, duration || 1)}
                      onChange={(e) => {
                        const next = Number(e.target.value);
                        if (audioRef.current) audioRef.current.currentTime = next;
                        setCurrentTime(next);
                      }}
                      className="w-full accent-[var(--action)] cursor-pointer"
                    />
                    <div className="flex justify-between text-xs text-ink-muted tabular-nums">
                      <span>{formatTime(currentTime)}</span>
                      <span>{formatTime(duration)}</span>
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={() => setIsMuted((prev) => !prev)}
                    aria-label={isMuted ? 'Unmute audio' : 'Mute audio'}
                    className="w-9 h-9 rounded-lg border border-line bg-surface hover:bg-hover text-ink-soft flex items-center justify-center shrink-0 cursor-pointer"
                  >
                    {isMuted ? <VolumeX className="w-4 h-4" /> : <Volume2 className="w-4 h-4" />}
                  </button>
                </div>
              )}
            </div>

            {/* Key Takeaways */}
            {script.keyTakeaways.length > 0 && (
              <div className="space-y-2 border-t border-line pt-5">
                <h4 className="text-sm font-semibold text-ink">Key Takeaways</h4>
                <ul className="space-y-1.5 text-sm text-ink-soft list-disc pl-5">
                  {script.keyTakeaways.map((point, idx) => (
                    <li key={idx}>{point}</li>
                  ))}
                </ul>
              </div>
            )}

            {/* Script Transcript */}
            <div className="space-y-3 border-t border-line pt-5">
              <h4 className="text-sm font-semibold text-ink">Episode Transcript</h4>
              <div className="space-y-2.5 max-h-[420px] overflow-y-auto pr-1">
                {script.dialogue.map((line, idx) => (
                  <div
                    key={idx}
                    className={`py-2.5 px-3 rounded-lg transition-colors ${
                      activeLineIdx === idx
                        ? 'bg-tint text-ink'
                        : idx % 2 === 0
                          ? 'bg-subtle/60'
                          : 'bg-transparent'
                    }`}
                  >
                    <div className="flex items-center gap-2 text-xs text-ink-muted mb-1">
                      <span className="font-semibold text-ink">{line.speaker}</span>
                      <span aria-hidden="true">·</span>
                      <span>Segment {idx + 1}</span>
                    </div>
                    <p className="text-sm text-ink leading-relaxed">
                      {line.text.replace(/<[^>]+>/g, '').replace(/\|([^|]+)\|/g, '$1')}
                    </p>
                  </div>
                ))}
              </div>
            </div>
          </div>
        )}
      </section>
    </div>
  );
};
