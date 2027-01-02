import React, { useEffect, useRef, useState } from 'react';
import {
  ChevronLeft,
  ChevronRight,
  Clapperboard,
  Loader2,
  Pause,
  Play,
  RotateCcw,
  Volume2,
} from 'lucide-react';
import { useLanguage } from '../../i18n/LanguageContext';
import { base64ToAudioBlobUrl, StudyStudioClient } from '../../services/studyStudioClient';
import type { ExplainerScene, ExplainerStoryboard } from '../../types/studyStudio';

interface ExplainerPlayerPanelProps {
  initialTopic?: string;
  initialContext?: string;
  isAuthenticated: boolean;
  onRequireAuth?: () => void;
}

const SceneDiagram: React.FC<{ scene: ExplainerScene }> = ({ scene }) => {
  const nodes = scene.nodes.slice(0, 4);

  if (scene.diagramType === 'formula') {
    return (
      <div className="flex flex-col items-center justify-center gap-5 py-6 px-4 w-full">
        {scene.formula && (
          <div className="px-6 py-4 rounded-xl bg-surface border border-line-strong text-xl sm:text-2xl font-mono font-semibold text-ink text-center">
            {scene.formula}
          </div>
        )}
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3 w-full max-w-3xl">
          {nodes.map((node, idx) => (
            <div key={idx} className="rounded-xl bg-surface border border-line p-3.5 text-left">
              <div className="text-xs font-semibold text-brand-text">{node.label}</div>
              <div className="text-xs text-ink-soft mt-1 leading-relaxed">{node.detail}</div>
            </div>
          ))}
        </div>
      </div>
    );
  }

  if (scene.diagramType === 'cycle') {
    return (
      <div className="relative flex flex-wrap items-center justify-center gap-4 py-6 px-4 w-full max-w-3xl mx-auto">
        {nodes.map((node, idx) => (
          <React.Fragment key={idx}>
            <div className="w-40 sm:w-44 rounded-xl bg-surface border border-line p-3.5 text-center">
              <div className="text-xs font-mono text-ink-muted tabular-nums">Step {idx + 1}</div>
              <div className="text-sm font-semibold text-ink mt-1">{node.label}</div>
              <div className="text-xs text-ink-soft mt-1 leading-snug">{node.detail}</div>
            </div>
            {idx < nodes.length - 1 && (
              <span className="text-brand-text font-semibold text-lg hidden sm:inline" aria-hidden="true">
                →
              </span>
            )}
          </React.Fragment>
        ))}
        <div className="w-full text-center text-xs text-ink-muted mt-1">
          Continuous feedback loop back to Step 1
        </div>
      </div>
    );
  }

  if (scene.diagramType === 'comparison') {
    return (
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 w-full max-w-3xl mx-auto py-4 px-2">
        {nodes.map((node, idx) => (
          <div key={idx} className="rounded-xl bg-surface border border-line p-4 space-y-1.5">
            <div className="text-xs font-mono text-ink-muted tabular-nums">Track {String.fromCharCode(65 + idx)}</div>
            <div className="text-base font-semibold text-ink">{node.label}</div>
            <p className="text-xs text-ink-soft leading-relaxed">{node.detail}</p>
          </div>
        ))}
      </div>
    );
  }

  if (scene.diagramType === 'timeline') {
    return (
      <div className="w-full max-w-3xl mx-auto py-5 px-2 space-y-3">
        {nodes.map((node, idx) => (
          <div key={idx} className="flex items-start gap-4">
            <div className="w-8 h-8 rounded-lg bg-action text-white text-xs font-mono font-semibold flex items-center justify-center shrink-0 tabular-nums">
              {idx + 1}
            </div>
            <div className="flex-1 rounded-xl bg-surface border border-line px-4 py-3">
              <div className="text-sm font-semibold text-ink">{node.label}</div>
              <div className="text-xs text-ink-soft mt-0.5 leading-relaxed">{node.detail}</div>
            </div>
          </div>
        ))}
      </div>
    );
  }

  if (scene.diagramType === 'pillars') {
    return (
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 w-full max-w-3xl mx-auto py-4 px-2">
        {nodes.map((node, idx) => (
          <div key={idx} className="rounded-xl bg-surface border border-line p-4 flex flex-col justify-between gap-2">
            <div className="text-xs font-mono text-brand-text tabular-nums">0{idx + 1}</div>
            <div className="text-sm font-semibold text-ink">{node.label}</div>
            <p className="text-xs text-ink-soft leading-relaxed">{node.detail}</p>
          </div>
        ))}
      </div>
    );
  }

  // Default: flow
  return (
    <div className="flex flex-col sm:flex-row items-stretch justify-center gap-3 w-full max-w-3xl mx-auto py-5 px-2">
      {nodes.map((node, idx) => (
        <React.Fragment key={idx}>
          <div className="flex-1 rounded-xl bg-surface border border-line p-4 flex flex-col justify-between gap-1.5">
            <div className="text-xs font-mono text-ink-muted tabular-nums">Stage {idx + 1}</div>
            <div className="text-sm font-semibold text-ink">{node.label}</div>
            <div className="text-xs text-ink-soft leading-relaxed">{node.detail}</div>
          </div>
          {idx < nodes.length - 1 && (
            <div className="hidden sm:flex items-center justify-center text-brand-text font-semibold text-lg" aria-hidden="true">
              →
            </div>
          )}
        </React.Fragment>
      ))}
    </div>
  );
};

export const ExplainerPlayerPanel: React.FC<ExplainerPlayerPanelProps> = ({
  initialTopic,
  initialContext,
  isAuthenticated,
  onRequireAuth,
}) => {
  const { language } = useLanguage();
  const [topic, setTopic] = useState(initialTopic || '');
  const [context, setContext] = useState(initialContext || '');
  const [sceneCount, setSceneCount] = useState(5);

  useEffect(() => {
    if (initialTopic) setTopic(initialTopic);
    if (initialContext) setContext(initialContext.slice(0, 600));
  }, [initialTopic, initialContext]);

  const [storyboard, setStoryboard] = useState<ExplainerStoryboard | null>(null);
  const [sceneIdx, setSceneIdx] = useState(0);
  const [isGenerating, setIsGenerating] = useState(false);
  const [isPlaying, setIsPlaying] = useState(false);
  const [narratingIdx, setNarratingIdx] = useState<number | null>(null);
  const [sceneAudioUrls, setSceneAudioUrls] = useState<Record<number, string>>({});
  const [error, setError] = useState<string | null>(null);

  const audioRef = useRef<HTMLAudioElement | null>(null);
  const autoAdvanceRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(() => {
    return () => {
      if (autoAdvanceRef.current) clearTimeout(autoAdvanceRef.current);
      Object.values(sceneAudioUrls).forEach((url) => URL.revokeObjectURL(url));
    };
  }, [sceneAudioUrls]);

  const activeScene = storyboard?.scenes[sceneIdx] || null;

  useEffect(() => {
    if (autoAdvanceRef.current) {
      clearTimeout(autoAdvanceRef.current);
      autoAdvanceRef.current = null;
    }
    if (!isPlaying || !storyboard || !activeScene) return;

    const existingUrl = sceneAudioUrls[sceneIdx];
    if (existingUrl && audioRef.current) {
      audioRef.current.currentTime = 0;
      void audioRef.current.play().catch(() => {});
      return;
    }

    // Fallback timed auto-advance when scene narration WAV hasn't been generated yet
    const ms = Math.max(4000, Math.min(14000, (activeScene.durationSeconds || 7) * 1000));
    autoAdvanceRef.current = setTimeout(() => {
      if (sceneIdx < storyboard.scenes.length - 1) {
        setSceneIdx((prev) => prev + 1);
      } else {
        setIsPlaying(false);
      }
    }, ms);
  }, [isPlaying, sceneIdx, storyboard, activeScene, sceneAudioUrls]);

  const handleGenerate = async () => {
    if (!isAuthenticated) {
      onRequireAuth?.();
      return;
    }
    if (topic.trim().length < 3 && context.trim().length < 20) {
      setError('Enter a topic name or paste at least 20 characters of reference notes.');
      return;
    }
    setError(null);
    setIsPlaying(false);
    setIsGenerating(true);
    try {
      const res = await StudyStudioClient.generateExplainerStoryboard({
        topic: topic.trim(),
        context: context.trim() || undefined,
        sceneCount,
        language: language.name,
      });
      Object.values(sceneAudioUrls).forEach((url) => URL.revokeObjectURL(url));
      setSceneAudioUrls({});
      setStoryboard(res.storyboard);
      setSceneIdx(0);
    } catch (err: any) {
      setError(err?.message || 'Failed to generate explainer storyboard.');
    } finally {
      setIsGenerating(false);
    }
  };

  const handleNarrateScene = async (index: number) => {
    if (!storyboard) return;
    if (!isAuthenticated) {
      onRequireAuth?.();
      return;
    }
    const target = storyboard.scenes[index];
    if (!target) return;
    setError(null);
    setNarratingIdx(index);
    try {
      const res = await StudyStudioClient.narrateExplainerScene({
        text: target.narration,
        voice: 'Zephyr',
        speechLang: language.speechLang,
      });
      const url = base64ToAudioBlobUrl(res.audioBase64, res.mimeType);
      setSceneAudioUrls((prev) => {
        if (prev[index]) URL.revokeObjectURL(prev[index]);
        return { ...prev, [index]: url };
      });
      setSceneIdx(index);
      setIsPlaying(true);
    } catch (err: any) {
      setError(err?.message || 'Could not generate narration for this scene.');
    } finally {
      setNarratingIdx(null);
    }
  };

  const handleAudioEnded = () => {
    if (!storyboard || !isPlaying) return;
    if (sceneIdx < storyboard.scenes.length - 1) {
      setSceneIdx((prev) => prev + 1);
    } else {
      setIsPlaying(false);
    }
  };

  return (
    <div className="space-y-6">
      {/* Top Generation Controls */}
      <section className="rounded-2xl bg-surface border border-line p-5 sm:p-6">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 items-end">
          <div className="lg:col-span-4">
            <label htmlFor="explainer-topic" className="block text-xs font-medium text-ink-soft mb-1">
              Concept to Visualize
            </label>
            <input
              id="explainer-topic"
              type="text"
              value={topic}
              onChange={(e) => setTopic(e.target.value)}
              placeholder="e.g., How TCP Three-Way Handshake Works"
              className="w-full px-3.5 py-2.5 rounded-lg border border-line bg-subtle text-sm text-ink placeholder:text-ink-muted focus:outline-none focus:ring-2 focus:ring-brand"
            />
          </div>
          <div className="lg:col-span-4">
            <label htmlFor="explainer-context" className="block text-xs font-medium text-ink-soft mb-1">
              Optional Notes / Context
            </label>
            <input
              id="explainer-context"
              type="text"
              value={context}
              onChange={(e) => setContext(e.target.value)}
              placeholder="Paste key bullet points or exam focus..."
              className="w-full px-3.5 py-2.5 rounded-lg border border-line bg-subtle text-sm text-ink placeholder:text-ink-muted focus:outline-none focus:ring-2 focus:ring-brand"
            />
          </div>
          <div className="lg:col-span-1">
            <label htmlFor="explainer-scenes" className="block text-xs font-medium text-ink-soft mb-1">
              Scenes
            </label>
            <select
              id="explainer-scenes"
              value={sceneCount}
              onChange={(e) => setSceneCount(Number(e.target.value))}
              className="w-full px-2.5 py-2.5 rounded-lg border border-line bg-subtle text-sm text-ink tabular-nums"
            >
              {[4, 5, 6, 7, 8].map((n) => (
                <option key={n} value={n}>
                  {n}
                </option>
              ))}
            </select>
          </div>
          <div className="lg:col-span-3 flex gap-2">
            <button
              type="button"
              onClick={handleGenerate}
              disabled={isGenerating}
              className="flex-1 min-h-[42px] px-4 py-2 rounded-lg bg-action hover:bg-action-hover disabled:opacity-60 text-white text-sm font-medium flex items-center justify-center gap-2 cursor-pointer whitespace-nowrap"
            >
              {isGenerating ? (
                <>
                  <Loader2 className="w-4 h-4 animate-spin" />
                  Building...
                </>
              ) : (
                'Create Explainer'
              )}
            </button>
          </div>
        </div>
        {error && (
          <div className="mt-3 p-3 rounded-lg bg-rose-50 dark:bg-rose-950/30 border border-rose-200 dark:border-rose-800 text-xs text-rose-700 dark:text-rose-300">
            {error}
          </div>
        )}
      </section>

      {/* Two-Zone Sandbox Stage */}
      {!storyboard || !activeScene ? (
        <div className="rounded-2xl bg-surface border border-line p-10 text-center space-y-3">
          <div className="w-12 h-12 rounded-xl bg-tint text-brand-text flex items-center justify-center mx-auto">
            <Clapperboard className="w-6 h-6" />
          </div>
          <h3 className="text-base font-semibold text-ink">Visual Explainer Player</h3>
          <p className="text-sm text-ink-soft max-w-lg mx-auto">
            Generate a step-by-step animated diagram walkthrough with synchronized captions and optional AI voiceover narration for any STEM or humanities concept.
          </p>
        </div>
      ) : (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-stretch">
          {/* Interactive Visual Stage */}
          <div className="lg:col-span-8 rounded-2xl bg-surface border border-line flex flex-col overflow-hidden">
            {sceneAudioUrls[sceneIdx] && (
              <audio
                ref={audioRef}
                src={sceneAudioUrls[sceneIdx]}
                onEnded={handleAudioEnded}
              />
            )}

            <div className="px-5 py-4 border-b border-line flex items-center justify-between gap-3">
              <div>
                <div className="text-xs text-ink-muted tabular-nums">
                  Scene {sceneIdx + 1} of {storyboard.scenes.length} · {activeScene.diagramType}
                </div>
                <h3 className="text-lg font-semibold text-ink">{activeScene.title}</h3>
              </div>
              <button
                type="button"
                onClick={() => handleNarrateScene(sceneIdx)}
                disabled={narratingIdx === sceneIdx}
                className="min-h-[36px] px-3 py-1.5 rounded-lg border border-line bg-subtle hover:bg-hover text-xs font-medium text-ink flex items-center gap-1.5 cursor-pointer whitespace-nowrap"
              >
                {narratingIdx === sceneIdx ? (
                  <>
                    <Loader2 className="w-3.5 h-3.5 animate-spin" />
                    Voicing...
                  </>
                ) : (
                  <>
                    <Volume2 className="w-3.5 h-3.5" />
                    {sceneAudioUrls[sceneIdx] ? 'Re-voice Scene' : 'Generate Voiceover'}
                  </>
                )}
              </button>
            </div>

            <div className="flex-1 bg-canvas/70 flex flex-col justify-center items-center p-5 min-h-[290px]">
              <SceneDiagram scene={activeScene} />
            </div>

            {/* Caption Bar */}
            <div className="px-5 py-3.5 bg-subtle border-t border-line space-y-1">
              <p className="text-sm font-medium text-ink text-center">{activeScene.caption}</p>
              <p className="text-xs text-ink-soft text-center">{activeScene.keyTakeaway}</p>
            </div>

            {/* Player Controls */}
            <div className="px-5 py-3 border-t border-line flex flex-wrap items-center justify-between gap-3">
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => {
                    setIsPlaying(false);
                    setSceneIdx(0);
                  }}
                  aria-label="Restart explainer"
                  className="w-9 h-9 rounded-lg border border-line bg-surface hover:bg-hover text-ink flex items-center justify-center cursor-pointer"
                >
                  <RotateCcw className="w-4 h-4" />
                </button>
                <button
                  type="button"
                  onClick={() => setSceneIdx((i) => Math.max(0, i - 1))}
                  disabled={sceneIdx === 0}
                  aria-label="Previous scene"
                  className="w-9 h-9 rounded-lg border border-line bg-surface hover:bg-hover disabled:opacity-40 text-ink flex items-center justify-center cursor-pointer"
                >
                  <ChevronLeft className="w-4 h-4" />
                </button>
                <button
                  type="button"
                  onClick={() => setIsPlaying((p) => !p)}
                  className="min-h-[38px] px-4 py-1.5 rounded-lg bg-action hover:bg-action-hover text-white text-xs font-medium flex items-center gap-1.5 cursor-pointer whitespace-nowrap"
                >
                  {isPlaying ? <Pause className="w-3.5 h-3.5" /> : <Play className="w-3.5 h-3.5" />}
                  {isPlaying ? 'Pause' : 'Play Walkthrough'}
                </button>
                <button
                  type="button"
                  onClick={() => setSceneIdx((i) => Math.min(storyboard.scenes.length - 1, i + 1))}
                  disabled={sceneIdx === storyboard.scenes.length - 1}
                  aria-label="Next scene"
                  className="w-9 h-9 rounded-lg border border-line bg-surface hover:bg-hover disabled:opacity-40 text-ink flex items-center justify-center cursor-pointer"
                >
                  <ChevronRight className="w-4 h-4" />
                </button>
              </div>
              <div className="flex-1 min-w-[120px] max-w-[240px] h-1.5 rounded-full bg-progress-track overflow-hidden">
                <div
                  className="h-full bg-action transition-all duration-300"
                  style={{ width: `${((sceneIdx + 1) / storyboard.scenes.length) * 100}%` }}
                />
              </div>
            </div>
          </div>

          {/* Chapter & Narration Script Deck */}
          <aside className="lg:col-span-4 rounded-2xl bg-surface border border-line p-5 flex flex-col gap-4">
            <div>
              <h4 className="text-sm font-semibold text-ink">{storyboard.title}</h4>
              <p className="text-xs text-ink-soft mt-1">{storyboard.overview}</p>
            </div>
            <div className="space-y-2 flex-1 overflow-y-auto max-h-[380px] pr-1">
              {storyboard.scenes.map((scene, idx) => (
                <button
                  key={scene.sceneNumber}
                  type="button"
                  onClick={() => {
                    setSceneIdx(idx);
                    setIsPlaying(false);
                  }}
                  className={`w-full text-left rounded-lg border p-3 transition-colors cursor-pointer ${
                    idx === sceneIdx
                      ? 'bg-tint border-brand text-ink'
                      : 'bg-subtle border-line text-ink-soft hover:text-ink'
                  }`}
                >
                  <div className="flex items-center justify-between text-xs text-ink-muted tabular-nums">
                    <span>Scene {idx + 1}</span>
                    <span>{scene.durationSeconds}s</span>
                  </div>
                  <div className="text-xs font-semibold text-ink mt-0.5">{scene.title}</div>
                  <p className="text-xs text-ink-soft mt-1 line-clamp-2">{scene.narration}</p>
                </button>
              ))}
            </div>
          </aside>
        </div>
      )}
    </div>
  );
};
