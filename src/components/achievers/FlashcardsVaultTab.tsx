import React, { useEffect, useState } from 'react';
import { Layers, Sparkles, Plus, Trash2, RotateCw } from 'lucide-react';
import { AchieversClient } from '../../services/achieversClient';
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
  const [aiTopic, setAiTopic] = useState('Thermodynamics & Calculus Identities');
  const [generating, setGenerating] = useState(false);

  const [front, setFront] = useState('');
  const [back, setBack] = useState('');
  const [subject, setSubject] = useState('Physics');

  const nowMs = Date.now();
  const visibleCards = dueOnly
    ? profile.flashcards.filter((c) => new Date(c.nextReviewAt).getTime() <= nowMs)
    : profile.flashcards;
  const activeCard = visibleCards[0] || profile.flashcards[0] || null;

  const rateCard = async (quality: 1 | 3 | 4 | 5) => {
    if (!activeCard) return;
    try {
      const updated = await AchieversClient.mutateFlashcard('review', { id: activeCard.id, quality });
      onProfileUpdate(updated);
      setFlipped(false);
    } catch (err: any) {
      onError(err?.message || 'Review update failed.');
    }
  };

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
  });

  return (
    <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
      {/* Left: SM-2 Review Stage */}
      <div className="lg:col-span-7 space-y-4">
        <div className="p-5 rounded-2xl bg-[#FFFFFF] dark:bg-[#111114] border-2 border-[#C8BFEB] dark:border-[#2C2C38] space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h3 className="text-sm font-black text-[#191536] dark:text-[#FFFFFF] flex items-center gap-2">
              <Layers className="w-4 h-4 text-[#6C5CE7] dark:text-[#CCFF00]" />
              SM-2 Spaced Repetition Vault ({visibleCards.length} shown / {profile.flashcards.length} total)
            </h3>
            <button
              type="button"
              onClick={() => setDueOnly((d) => !d)}
              className="min-h-[36px] px-3 py-1 rounded-lg bg-[#F7F5FF] dark:bg-[#18181F] border-2 border-[#C8BFEB] dark:border-[#2C2C38] text-xs font-black cursor-pointer"
            >
              {dueOnly ? 'Showing Due Only' : 'Showing All Cards'}
            </button>
          </div>

          {activeCard ? (
            <div className="space-y-4">
              <button
                type="button"
                onClick={() => setFlipped((f) => !f)}
                className="w-full min-h-[210px] p-6 rounded-2xl bg-[#191536] dark:bg-[#18181F] text-white border-2 border-[#6C5CE7] dark:border-[#CCFF00] text-center flex flex-col items-center justify-center gap-3 cursor-pointer"
              >
                <span className="text-[10px] font-mono font-black uppercase tracking-wider text-[#CCFF00]">
                  {activeCard.subject} · {flipped ? 'ANSWER (Space to flip)' : 'PROMPT (Click or Space to reveal)'}
                </span>
                <div className="text-base sm:text-lg font-black max-w-lg">
                  {flipped ? activeCard.back : activeCard.front}
                </div>
                <div className="text-[11px] font-mono text-[#B8B8C6] flex items-center gap-1">
                  <RotateCw className="w-3.5 h-3.5" />
                  Interval: {activeCard.intervalDays}d · Reps: {activeCard.reps}
                </div>
              </button>

              <div className="grid grid-cols-4 gap-2">
                {[
                  { label: '1 · Again', q: 1 as const, style: 'bg-[#FFE0E2] text-[#9E1C24] border-[#E53935]' },
                  { label: '2 · Hard', q: 3 as const, style: 'bg-[#FFF0C7] text-[#78350F] border-[#D97706]' },
                  { label: '3 · Good', q: 4 as const, style: 'bg-[#DDF7ED] text-[#0E5E40] border-[#2FA87A]' },
                  { label: '4 · Easy', q: 5 as const, style: 'bg-[#E6F2FF] text-[#0E4A8A] border-[#2B5AA6]' },
                ].map((btn) => (
                  <button
                    key={btn.label}
                    type="button"
                    onClick={() => void rateCard(btn.q)}
                    className={`min-h-[44px] px-2 py-2 rounded-xl border-2 text-xs font-black cursor-pointer ${btn.style}`}
                  >
                    {btn.label}
                  </button>
                ))}
              </div>
            </div>
          ) : (
            <div className="p-8 rounded-xl bg-[#F7F5FF] dark:bg-[#18181F] border-2 border-[#C8BFEB] dark:border-[#2C2C38] text-center text-xs font-bold">
              All flashcards caught up! Generate an AI deck or add new study cards on the right.
            </div>
          )}
        </div>
      </div>

      {/* Right: AI Deck Generator & Manual Card Creator */}
      <div className="lg:col-span-5 space-y-4">
        <div className="p-5 rounded-2xl bg-[#FFFFFF] dark:bg-[#111114] border-2 border-[#C8BFEB] dark:border-[#2C2C38] space-y-3">
          <h4 className="text-sm font-black text-[#191536] dark:text-[#FFFFFF]">AI Flashcard Deck Generator</h4>
          <div className="flex gap-2">
            <input
              type="text"
              value={aiTopic}
              onChange={(e) => setAiTopic(e.target.value)}
              className="flex-1 min-h-[42px] px-3 py-2 rounded-xl bg-[#F7F5FF] dark:bg-[#18181F] border-2 border-[#C8BFEB] dark:border-[#2C2C38] text-xs font-bold"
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
              className="min-h-[42px] px-3.5 py-2 rounded-xl bg-[#6C5CE7] dark:bg-[#CCFF00] text-white dark:text-[#09090B] text-xs font-black cursor-pointer flex items-center gap-1"
            >
              <Sparkles className="w-3.5 h-3.5" />
              {generating ? 'Building...' : 'Generate'}
            </button>
          </div>
        </div>

        <div className="p-5 rounded-2xl bg-[#FFFFFF] dark:bg-[#111114] border-2 border-[#C8BFEB] dark:border-[#2C2C38] space-y-3">
          <h4 className="text-sm font-black text-[#191536] dark:text-[#FFFFFF]">Add Custom Card &amp; Vault List</h4>
          <input
            type="text"
            placeholder="Subject (e.g., Physics)"
            value={subject}
            onChange={(e) => setSubject(e.target.value)}
            className="w-full min-h-[40px] px-3 py-1.5 rounded-xl bg-[#F7F5FF] dark:bg-[#18181F] border-2 border-[#C8BFEB] dark:border-[#2C2C38] text-xs font-bold"
          />
          <input
            type="text"
            placeholder="Front prompt..."
            value={front}
            onChange={(e) => setFront(e.target.value)}
            className="w-full min-h-[40px] px-3 py-1.5 rounded-xl bg-[#F7F5FF] dark:bg-[#18181F] border-2 border-[#C8BFEB] dark:border-[#2C2C38] text-xs font-bold"
          />
          <input
            type="text"
            placeholder="Back answer..."
            value={back}
            onChange={(e) => setBack(e.target.value)}
            className="w-full min-h-[40px] px-3 py-1.5 rounded-xl bg-[#F7F5FF] dark:bg-[#18181F] border-2 border-[#C8BFEB] dark:border-[#2C2C38] text-xs font-bold"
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
            className="w-full min-h-[42px] px-4 py-2 rounded-xl bg-[#00B8A9] text-white text-xs font-black cursor-pointer flex items-center justify-center gap-1.5"
          >
            <Plus className="w-4 h-4" />
            Save Flashcard to Vault
          </button>

          <div className="space-y-1.5 max-h-[200px] overflow-y-auto pt-2">
            {profile.flashcards.map((c) => (
              <div
                key={c.id}
                className="p-2.5 rounded-lg bg-[#F7F5FF] dark:bg-[#18181F] border border-[#C8BFEB] dark:border-[#2C2C38] flex items-center justify-between gap-2 text-xs"
              >
                <span className="font-bold truncate">{c.front}</span>
                <button
                  type="button"
                  onClick={async () => {
                    const updated = await AchieversClient.mutateFlashcard('delete', { id: c.id });
                    onProfileUpdate(updated);
                  }}
                  className="p-1 text-[#48436E] hover:text-rose-600 cursor-pointer"
                  aria-label="Delete flashcard"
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
