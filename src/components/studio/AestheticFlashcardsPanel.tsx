import React, { useEffect, useMemo, useState } from 'react';
import {
  ChevronLeft,
  ChevronRight,
  Gamepad2,
  Layers,
  Loader2,
  RotateCcw,
  Shuffle,
} from 'lucide-react';
import { useLanguage } from '../../i18n/LanguageContext';
import { StudyStudioClient } from '../../services/studyStudioClient';
import type { ArcadeCard } from '../../types/studyStudio';

interface AestheticFlashcardsPanelProps {
  deckTitle?: string;
  initialCards?: ArcadeCard[];
  sourceText?: string;
  isAuthenticated: boolean;
  onRequireAuth?: () => void;
  onSaveCards?: (cards: ArcadeCard[]) => void;
  onSendToArcade?: (title: string, cards: ArcadeCard[]) => void;
}

type CardThemeId = 'clean' | 'lavender' | 'midnight' | 'forest' | 'sunset';
type CardFontId = 'sans' | 'serif' | 'mono';
type Rating = 'again' | 'hard' | 'good' | 'easy';

const CARD_THEMES: Array<{ id: CardThemeId; label: string; surface: string; ink: string; muted: string; border: string }> = [
  {
    id: 'clean',
    label: 'Clean',
    surface: 'bg-surface',
    ink: 'text-ink',
    muted: 'text-ink-muted',
    border: 'border-line',
  },
  {
    id: 'lavender',
    label: 'Lavender',
    surface: 'bg-indigo-50 dark:bg-indigo-950/60',
    ink: 'text-indigo-950 dark:text-indigo-50',
    muted: 'text-indigo-600/80 dark:text-indigo-300/80',
    border: 'border-indigo-200 dark:border-indigo-800',
  },
  {
    id: 'midnight',
    label: 'Midnight',
    surface: 'bg-slate-900',
    ink: 'text-slate-50',
    muted: 'text-slate-400',
    border: 'border-slate-700',
  },
  {
    id: 'forest',
    label: 'Forest',
    surface: 'bg-emerald-50 dark:bg-emerald-950/60',
    ink: 'text-emerald-950 dark:text-emerald-50',
    muted: 'text-emerald-700/80 dark:text-emerald-300/80',
    border: 'border-emerald-200 dark:border-emerald-800',
  },
  {
    id: 'sunset',
    label: 'Sunset',
    surface: 'bg-amber-50 dark:bg-amber-950/50',
    ink: 'text-amber-950 dark:text-amber-50',
    muted: 'text-amber-700/80 dark:text-amber-300/80',
    border: 'border-amber-200 dark:border-amber-800',
  },
];

const FONT_CLASSES: Record<CardFontId, string> = {
  sans: 'font-sans',
  serif: 'font-serif',
  mono: 'font-mono',
};

const DEFAULT_CARDS: ArcadeCard[] = [
  { id: 'fc-1', term: 'Active Recall', definition: 'Retrieving information from memory without cues to strengthen long-term neural pathways.' },
  { id: 'fc-2', term: 'Spaced Repetition', definition: 'Reviewing items at increasing intervals just before the forgetting curve dips.' },
  { id: 'fc-3', term: 'Interleaving', definition: 'Mixing related problem types in a single session to sharpen discrimination.' },
  { id: 'fc-4', term: 'Feynman Technique', definition: 'Explaining a concept in plain language to quickly expose gaps in understanding.' },
  { id: 'fc-5', term: 'Elaborative Interrogation', definition: 'Asking “why” and “how” to anchor new facts to existing mental models.' },
  { id: 'fc-6', term: 'Dual Coding', definition: 'Pairing concise verbal notes with visual diagrams to create two retrieval paths.' },
];

export const AestheticFlashcardsPanel: React.FC<AestheticFlashcardsPanelProps> = ({
  deckTitle = 'Active Study Deck',
  initialCards,
  sourceText,
  isAuthenticated,
  onRequireAuth,
  onSaveCards,
  onSendToArcade,
}) => {
  const { language, t } = useLanguage();

  const [cards, setCards] = useState<ArcadeCard[]>(
    initialCards && initialCards.length > 0 ? initialCards : DEFAULT_CARDS
  );
  const [index, setIndex] = useState(0);
  const [isFlipped, setIsFlipped] = useState(false);
  const [themeId, setThemeId] = useState<CardThemeId>('lavender');
  const [fontId, setFontId] = useState<CardFontId>('sans');
  const [ratings, setRatings] = useState<Record<string, Rating>>({});
  const [isGenerating, setIsGenerating] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (initialCards && initialCards.length > 0) {
      setCards(initialCards);
      setIndex(0);
      setIsFlipped(false);
      setRatings({});
    }
  }, [initialCards]);

  const activeCard = cards[index] || cards[0];
  const theme = useMemo(
    () => CARD_THEMES.find((item) => item.id === themeId) || CARD_THEMES[0],
    [themeId]
  );

  const masteredCount = useMemo(
    () => Object.values(ratings).filter((r) => r === 'good' || r === 'easy').length,
    [ratings]
  );

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement | null;
      if (target && ['INPUT', 'TEXTAREA', 'SELECT'].includes(target.tagName)) return;
      if (e.code === 'Space') {
        e.preventDefault();
        setIsFlipped((f) => !f);
      } else if (e.key === 'ArrowRight') {
        setIsFlipped(false);
        setIndex((i) => Math.min(cards.length - 1, i + 1));
      } else if (e.key === 'ArrowLeft') {
        setIsFlipped(false);
        setIndex((i) => Math.max(0, i - 1));
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [cards.length]);

  const handleRate = (rating: Rating) => {
    if (!activeCard) return;
    setRatings((prev) => ({ ...prev, [activeCard.id]: rating }));
    if (rating === 'again') {
      // Push card to the back for another pass in the current session.
      setCards((prev) => [...prev.slice(0, index), ...prev.slice(index + 1), activeCard]);
      setIsFlipped(false);
      return;
    }
    setIsFlipped(false);
    if (index < cards.length - 1) {
      setIndex((i) => i + 1);
    }
  };

  const handleShuffle = () => {
    setCards((prev) => {
      const copy = [...prev];
      for (let i = copy.length - 1; i > 0; i -= 1) {
        const j = Math.floor(Math.random() * (i + 1));
        [copy[i], copy[j]] = [copy[j], copy[i]];
      }
      return copy;
    });
    setIndex(0);
    setIsFlipped(false);
  };

  const handleGenerateFromSet = async () => {
    if (!isAuthenticated) {
      onRequireAuth?.();
      return;
    }
    const text = (sourceText || '').trim();
    if (text.length < 30) {
      setError('Add notes or files to your active Study Set first to generate flashcards.');
      return;
    }
    setError(null);
    setIsGenerating(true);
    try {
      const res = await StudyStudioClient.extractArcadeDeck({
        title: deckTitle,
        text,
        count: 10,
        language: language.name,
      });
      setCards(res.deck.cards);
      setIndex(0);
      setIsFlipped(false);
      setRatings({});
      onSaveCards?.(res.deck.cards);
    } catch (err: any) {
      setError(err?.message || 'Could not generate flashcards.');
    } finally {
      setIsGenerating(false);
    }
  };

  return (
    <div className="space-y-5 max-w-4xl mx-auto">
      {/* Customization Bar */}
      <div className="rounded-2xl bg-surface border border-line p-4 flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-3">
          <div className="flex items-center gap-1 p-1 rounded-lg bg-subtle border border-line">
            {CARD_THEMES.map((opt) => (
              <button
                key={opt.id}
                type="button"
                onClick={() => setThemeId(opt.id)}
                className={`min-h-[30px] px-2.5 py-1 rounded-md text-[11px] font-medium cursor-pointer whitespace-nowrap transition-colors ${
                  themeId === opt.id ? 'bg-surface text-ink shadow-sm' : 'text-ink-soft hover:text-ink'
                }`}
              >
                {opt.label}
              </button>
            ))}
          </div>

          <div className="flex items-center gap-1 p-1 rounded-lg bg-subtle border border-line">
            {(['sans', 'serif', 'mono'] as const).map((f) => (
              <button
                key={f}
                type="button"
                onClick={() => setFontId(f)}
                className={`min-h-[30px] px-2.5 py-1 rounded-md text-[11px] font-medium capitalize cursor-pointer ${
                  fontId === f ? 'bg-surface text-ink shadow-sm' : 'text-ink-soft hover:text-ink'
                }`}
              >
                {f}
              </button>
            ))}
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={handleGenerateFromSet}
            disabled={isGenerating}
            className="min-h-[34px] px-3 py-1.5 rounded-lg bg-action hover:bg-action-hover disabled:opacity-60 text-white text-xs font-medium flex items-center gap-1.5 cursor-pointer whitespace-nowrap"
          >
            {isGenerating ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Layers className="w-3.5 h-3.5" />}
            Generate from Set
          </button>
          {onSendToArcade && (
            <button
              type="button"
              onClick={() => onSendToArcade(deckTitle, cards)}
              className="min-h-[34px] px-3 py-1.5 rounded-lg border border-line bg-subtle hover:bg-hover text-xs font-medium text-ink flex items-center gap-1.5 cursor-pointer whitespace-nowrap"
            >
              <Gamepad2 className="w-3.5 h-3.5" />
              Play in Arcade
            </button>
          )}
        </div>
      </div>

      {error && (
        <div className="p-3 rounded-lg bg-rose-50 dark:bg-rose-950/30 border border-rose-200 dark:border-rose-800 text-xs text-rose-700 dark:text-rose-300">
          {error}
        </div>
      )}

      {/* Progress Strip */}
      <div className="space-y-1.5">
        <div className="flex items-center justify-between text-xs text-ink-muted tabular-nums">
          <span>
            {deckTitle} · Card {index + 1} of {cards.length}
          </span>
          <span>
            {masteredCount} mastered · Space to flip · Arrows to step
          </span>
        </div>
        <div className="h-1.5 rounded-full bg-progress-track overflow-hidden">
          <div
            className="h-full bg-action transition-all duration-300"
            style={{ width: `${((index + 1) / Math.max(1, cards.length)) * 100}%` }}
          />
        </div>
      </div>

      {/* Interactive Flip Card Stage */}
      {activeCard && (
        <button
          type="button"
          onClick={() => setIsFlipped((f) => !f)}
          aria-label={isFlipped ? 'Show card term' : 'Reveal card definition'}
          className={`w-full min-h-[300px] sm:min-h-[340px] rounded-3xl border p-8 sm:p-12 flex flex-col items-center justify-center text-center gap-4 transition-all cursor-pointer shadow-sm ${theme.surface} ${theme.border} ${FONT_CLASSES[fontId]}`}
        >
          <span className={`text-xs font-medium tracking-wide uppercase ${theme.muted}`}>
            {isFlipped ? 'Answer' : 'Prompt'}
          </span>
          <div className={`text-2xl sm:text-3xl font-semibold leading-snug max-w-2xl text-balance ${theme.ink}`}>
            {isFlipped ? activeCard.definition : activeCard.term}
          </div>
          <span className={`text-xs mt-2 ${theme.muted}`}>
            {isFlipped ? 'Click or press Space to see prompt' : 'Click or press Space to reveal answer'}
          </span>
        </button>
      )}

      {/* Spaced-Repetition Rating Buttons */}
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
        <button
          type="button"
          onClick={() => handleRate('again')}
          className="min-h-[44px] px-3 py-2 rounded-xl border border-rose-200 dark:border-rose-800 bg-rose-50/70 dark:bg-rose-950/30 hover:bg-rose-100 dark:hover:bg-rose-950/50 text-rose-700 dark:text-rose-300 text-xs font-medium cursor-pointer"
        >
          Again · Review now
        </button>
        <button
          type="button"
          onClick={() => handleRate('hard')}
          className="min-h-[44px] px-3 py-2 rounded-xl border border-amber-200 dark:border-amber-800 bg-amber-50/70 dark:bg-amber-950/30 hover:bg-amber-100 dark:hover:bg-amber-950/50 text-amber-700 dark:text-amber-300 text-xs font-medium cursor-pointer"
        >
          Hard · 12h
        </button>
        <button
          type="button"
          onClick={() => handleRate('good')}
          className="min-h-[44px] px-3 py-2 rounded-xl border border-brand/30 bg-tint hover:bg-hover text-brand-text text-xs font-medium cursor-pointer"
        >
          Good · 2d
        </button>
        <button
          type="button"
          onClick={() => handleRate('easy')}
          className="min-h-[44px] px-3 py-2 rounded-xl border border-emerald-200 dark:border-emerald-800 bg-emerald-50/70 dark:bg-emerald-950/30 hover:bg-emerald-100 dark:hover:bg-emerald-950/50 text-emerald-700 dark:text-emerald-300 text-xs font-medium cursor-pointer"
        >
          Easy · 5d
        </button>
      </div>

      {/* Bottom Deck Controls */}
      <div className="flex flex-wrap items-center justify-between gap-3 pt-1">
        <div className="flex items-center gap-2">
          <button
            type="button"
            disabled={index === 0}
            onClick={() => {
              setIsFlipped(false);
              setIndex((i) => Math.max(0, i - 1));
            }}
            className="min-h-[38px] px-3.5 py-1.5 rounded-lg border border-line bg-surface hover:bg-hover disabled:opacity-40 text-xs font-medium text-ink flex items-center gap-1 cursor-pointer"
          >
            <ChevronLeft className="w-4 h-4 rtl:rotate-180" />
            {t('common.previous', 'Previous')}
          </button>
          <button
            type="button"
            disabled={index >= cards.length - 1}
            onClick={() => {
              setIsFlipped(false);
              setIndex((i) => Math.min(cards.length - 1, i + 1));
            }}
            className="min-h-[38px] px-3.5 py-1.5 rounded-lg border border-line bg-surface hover:bg-hover disabled:opacity-40 text-xs font-medium text-ink flex items-center gap-1 cursor-pointer"
          >
            {t('common.next', 'Next')}
            <ChevronRight className="w-4 h-4 rtl:rotate-180" />
          </button>
        </div>

        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={handleShuffle}
            className="min-h-[38px] px-3.5 py-1.5 rounded-lg border border-line bg-surface hover:bg-hover text-xs font-medium text-ink flex items-center gap-1.5 cursor-pointer"
          >
            <Shuffle className="w-3.5 h-3.5" />
            Shuffle
          </button>
          <button
            type="button"
            onClick={() => {
              setIndex(0);
              setIsFlipped(false);
              setRatings({});
            }}
            className="min-h-[38px] px-3.5 py-1.5 rounded-lg border border-line bg-surface hover:bg-hover text-xs font-medium text-ink flex items-center gap-1.5 cursor-pointer"
          >
            <RotateCcw className="w-3.5 h-3.5" />
            {t('common.restart', 'Restart')}
          </button>
        </div>
      </div>
    </div>
  );
};
