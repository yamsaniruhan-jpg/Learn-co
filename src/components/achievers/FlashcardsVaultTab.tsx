import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { Layers, Sparkles, Plus, Trash2, RotateCw, Search } from 'lucide-react';
import { AchieversClient } from '../../services/achieversClient';
import { FormattedMathText } from '../common/FormattedMathText';
import type { AchieversProfileState } from '../../types/achievers';

interface FlashcardsVaultTabProps {
  profile: AchieversProfileState;
  onProfileUpdate: (p: AchieversProfileState) => void;
  onError: (msg: string) => void;
}

export const FlashcardsVaultTab: React.FC<FlashcardsVaultTabProps> = ({
  profile,
  onProfileUpdate,
  onError,
}) => {
  const [dueOnly, setDueOnly] = useState(true);
  const [flipped, setFlipped] = useState(false);
  const [subjectFilter, setSubjectFilter] = useState<string>('ALL');
  const [searchQuery, setSearchQuery] = useState('');
  const [aiTopic, setAiTopic] = useState('Thermodynamics & Calculus Identities');
  const [generating, setGenerating] = useState(false);

  const [front, setFront] = useState('');
  const [back, setBack] = useState('');
  const [subject, setSubject] = useState('Physics');

  const subjects = useMemo(() => {
    const uniq = Array.from(new Set(profile.flashcards.map((c) => c.subject.trim()).filter(Boolean)));
    return ['ALL', ...uniq];
  }, [profile.flashcards]);

  const visibleCards = useMemo(() => {
    const nowMs = Date.now();
    return profile.flashcards.filter((c) => {
      if (dueOnly && new Date(c.nextReviewAt).getTime() > nowMs) return false;
      if (subjectFilter !== 'ALL' && c.subject !== subjectFilter) return false;
      if (!searchQuery.trim()) return true;
      const q = searchQuery.trim().toLowerCase();
      return (
        c.front.toLowerCase().includes(q) ||
        c.back.toLowerCase().includes(q) ||
        c.subject.toLowerCase().includes(q)
      );
    });
  }, [profile.flashcards, dueOnly, subjectFilter, searchQuery]);

  const activeCard = visibleCards[0] || (!dueOnly ? profile.flashcards[0] : null) || null;

  const rateCard = useCallback(
    async (quality: 1 | 3 | 4 | 5) => {
      if (!activeCard) return;
      try {
        const updated = await AchieversClient.mutateFlashcard('review', { id: activeCard.id, quality });
        onProfileUpdate(updated);
        setFlipped(false);
      } catch (err: any) {
        onError(err?.message || 'Review update failed.');
      }
    },
    [activeCard, onError, onProfileUpdate]
  );

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (
        document.activeElement?.tagName === 'INPUT' ||
        document.activeElement?.tagName === 'TEXTAREA'
      ) {
        return;
      }
      if (e.code === 'Space' && activeCard) {
        e.preventDefault();
        setFlipped((f) => !f);
      } else if (flipped && activeCard) {
        if (e.key === '1') void rateCard(1);
        else if (e.key === '2') void rateCard(3);
        else if (e.key === '3') void rateCard(4);
        else if (e.key === '4') void rateCard(5);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [activeCard, flipped, rateCard]);

  return (
    <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
      {/* Left: SM-2 Review Stage */}
      <div className="lg:col-span-7 space-y-4">
        <div className="p-5 rounded-2xl bg-surface border border-line space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h3 className="text-sm font-black text-ink flex items-center gap-2">
              <Layers className="w-4 h-4 text-brand-text" />
              SM-2 Spaced Repetition Vault ({visibleCards.length} shown / {profile.flashcards.length} total)
            </h3>
            <button
              type="button"
              aria-pressed={dueOnly}
              onClick={() => setDueOnly((d) => !d)}
              className="min-h-[36px] px-3 py-1 rounded-lg bg-subtle border border-line text-xs font-black text-ink cursor-pointer"
            >
              {dueOnly ? 'Showing Due Only' : 'Showing All Cards'}
            </button>
          </div>

          {subjects.length > 1 && (
            <div className="flex flex-wrap gap-1.5">
              {subjects.map((subj) => (
                <button
                  key={subj}
                  type="button"
                  aria-pressed={subjectFilter === subj}
                  onClick={() => setSubjectFilter(subj)}
                  className={`min-h-[32px] px-2.5 py-1 rounded-lg border text-caption font-black uppercase cursor-pointer ${
                    subjectFilter === subj
                      ? 'bg-action border-action text-white'
                      : 'bg-subtle border-line text-ink-soft'
                  }`}
                >
                  {subj}
                </button>
              ))}
            </div>
          )}

          {activeCard ? (
            <div className="space-y-4">
              <button
                type="button"
                onClick={() => setFlipped((f) => !f)}
                className="w-full min-h-[210px] p-6 rounded-2xl bg-[#191536] dark:bg-subtle text-white dark:text-ink border border-brand text-center flex flex-col items-center justify-center gap-3 cursor-pointer"
              >
                <span className="text-caption font-black uppercase tracking-wider text-brand-text">
                  {activeCard.subject} · {flipped ? 'ANSWER (Space to flip)' : 'PROMPT (Click or Space to reveal)'}
                </span>
                <div className="text-base sm:text-lg font-black max-w-lg">
                  <FormattedMathText text={flipped ? activeCard.back : activeCard.front} inline />
                </div>
                <div className="text-caption text-[#D7D0FF] dark:text-ink-soft flex items-center gap-1 tabular-nums">
                  <RotateCw className="w-3.5 h-3.5" />
                  Interval: {activeCard.intervalDays}d · Reps: {activeCard.reps}
                </div>
              </button>

              <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
                {[
                  {
                    label: '1 · Again',
                    q: 1 as const,
                    style:
                      'bg-[#FFE0E2] dark:bg-[#361116] text-[#9E1C24] dark:text-[#FCA5A5] border-[#E53935]',
                  },
                  {
                    label: '2 · Hard',
                    q: 3 as const,
                    style:
                      'bg-[#FFF0C7] dark:bg-[#3A270B] text-[#78350F] dark:text-[#FCD34D] border-[#D97706]',
                  },
                  {
                    label: '3 · Good',
                    q: 4 as const,
                    style:
                      'bg-[#DDF7ED] dark:bg-[#113325] text-[#0E5E40] dark:text-[#6EE7B7] border-[#2FA87A]',
                  },
                  {
                    label: '4 · Easy',
                    q: 5 as const,
                    style:
                      'bg-[#E6F2FF] dark:bg-[#0F2442] text-[#0E4A8A] dark:text-[#93C5FD] border-[#2B5AA6]',
                  },
                ].map((btn) => (
                  <button
                    key={btn.label}
                    type="button"
                    onClick={() => void rateCard(btn.q)}
                    className={`min-h-[44px] px-2 py-2 rounded-xl border text-xs font-black cursor-pointer ${btn.style}`}
                  >
                    {btn.label}
                  </button>
                ))}
              </div>
            </div>
          ) : (
            <div className="p-8 rounded-xl bg-subtle border border-line text-center text-xs font-bold text-ink-soft space-y-2">
              <p>All due flashcards in this view are caught up!</p>
              {dueOnly && profile.flashcards.length > 0 && (
                <button
                  type="button"
                  onClick={() => setDueOnly(false)}
                  className="min-h-[36px] px-3 py-1 rounded-lg bg-action text-white text-xs font-black cursor-pointer"
                >
                  Review All {profile.flashcards.length} Cards
                </button>
              )}
            </div>
          )}
        </div>
      </div>

      {/* Right: AI Deck Generator & Manual Card Creator */}
      <div className="lg:col-span-5 space-y-4">
        <div className="p-5 rounded-2xl bg-surface border border-line space-y-3">
          <h4 className="text-sm font-black text-ink">AI Flashcard Deck Generator</h4>
          <div className="flex gap-2">
            <input
              type="text"
              value={aiTopic}
              onChange={(e) => setAiTopic(e.target.value)}
              aria-label="AI flashcard deck topic"
              className="flex-1 min-h-[42px] px-3 py-2 rounded-xl bg-subtle border border-line text-xs font-bold text-ink"
              placeholder="Deck topic..."
            />
            <button
              type="button"
              disabled={generating || !aiTopic.trim()}
              onClick={async () => {
                setGenerating(true);
                try {
                  const res = await AchieversClient.generateAiFlashcards(aiTopic.trim());
                  onProfileUpdate(res.profile);
                } catch (err: any) {
                  onError(err?.message || 'AI deck generation failed.');
                } finally {
                  setGenerating(false);
                }
              }}
              className="min-h-[42px] px-3.5 py-2 rounded-xl bg-action text-white text-xs font-black cursor-pointer flex items-center gap-1 disabled:opacity-50"
            >
              <Sparkles className="w-3.5 h-3.5" />
              {generating ? 'Building...' : 'Generate'}
            </button>
          </div>
        </div>

        <div className="p-5 rounded-2xl bg-surface border border-line space-y-3">
          <h4 className="text-sm font-black text-ink">Add Custom Card &amp; Vault List</h4>
          <input
            type="text"
            aria-label="Flashcard subject"
            placeholder="Subject (e.g., Physics)"
            value={subject}
            onChange={(e) => setSubject(e.target.value)}
            className="w-full min-h-[40px] px-3 py-1.5 rounded-xl bg-subtle border border-line text-xs font-bold text-ink"
          />
          <input
            type="text"
            aria-label="Flashcard front prompt"
            placeholder="Front prompt..."
            value={front}
            onChange={(e) => setFront(e.target.value)}
            className="w-full min-h-[40px] px-3 py-1.5 rounded-xl bg-subtle border border-line text-xs font-bold text-ink"
          />
          <input
            type="text"
            aria-label="Flashcard back answer"
            placeholder="Back answer..."
            value={back}
            onChange={(e) => setBack(e.target.value)}
            className="w-full min-h-[40px] px-3 py-1.5 rounded-xl bg-subtle border border-line text-xs font-bold text-ink"
          />
          <button
            type="button"
            disabled={!front.trim() || !back.trim()}
            onClick={async () => {
              const updated = await AchieversClient.mutateFlashcard('add', { front, back, subject });
              onProfileUpdate(updated);
              setFront('');
              setBack('');
            }}
            className="w-full min-h-[42px] px-4 py-2 rounded-xl bg-action hover:bg-action-hover text-white text-xs font-black cursor-pointer flex items-center justify-center gap-1.5 disabled:opacity-50"
          >
            <Plus className="w-4 h-4" />
            Save Flashcard to Vault
          </button>

          {profile.flashcards.length > 3 && (
            <div className="relative pt-1">
              <Search className="w-3.5 h-3.5 text-ink-muted absolute left-3 top-1/2 -translate-y-1/2" />
              <input
                type="search"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                aria-label="Search flashcards"
                placeholder="Search vault cards..."
                className="w-full min-h-[36px] pl-8 pr-3 py-1 rounded-lg bg-subtle border border-line text-xs font-semibold text-ink"
              />
            </div>
          )}

          <div className="space-y-1.5 max-h-[200px] overflow-y-auto pt-2">
            {profile.flashcards.map((c) => (
              <div
                key={c.id}
                className="p-2.5 rounded-lg bg-subtle border border-line flex items-center justify-between gap-2 text-xs"
              >
                <span className="font-bold text-ink truncate">{c.front}</span>
                <button
                  type="button"
                  onClick={async () => {
                    const updated = await AchieversClient.mutateFlashcard('delete', { id: c.id });
                    onProfileUpdate(updated);
                  }}
                  className="p-1 text-ink-soft hover:text-rose-600 cursor-pointer"
                  aria-label={`Delete flashcard ${c.front}`}
                >
                  <Trash2 className="w-3.5 h-3.5" />
                </button>
              </div>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
};
