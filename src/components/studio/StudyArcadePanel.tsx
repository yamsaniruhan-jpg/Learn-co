import React, { useEffect, useMemo, useState } from 'react';
import { Gamepad2, Loader2, RotateCcw, Trophy } from 'lucide-react';
import { useLanguage } from '../../i18n/LanguageContext';
import { StudyStudioClient } from '../../services/studyStudioClient';
import type { ArcadeCard, ArcadeDeck } from '../../types/studyStudio';

interface StudyArcadePanelProps {
  incomingDeck?: { title: string; cards: ArcadeCard[] } | null;
  initialTitle?: string;
  initialNotes?: string;
  isAuthenticated: boolean;
  onRequireAuth?: () => void;
}

const DEFAULT_DECKS: ArcadeDeck[] = [
  {
    id: 'bio-cell',
    title: 'Cell Biology Essentials',
    subject: 'Biology',
    createdAt: '2026-01-01',
    cards: [
      { id: 'b1', term: 'Mitochondria', definition: 'Generates most cellular ATP via oxidative phosphorylation' },
      { id: 'b2', term: 'Ribosome', definition: 'Assembles polypeptide chains from mRNA instructions' },
      { id: 'b3', term: 'Golgi Apparatus', definition: 'Modifies, sorts, and packages proteins for transport' },
      { id: 'b4', term: 'Lysosome', definition: 'Breaks down waste and damaged organelles using enzymes' },
      { id: 'b5', term: 'Chloroplast', definition: 'Converts solar energy into glucose via photosynthesis' },
      { id: 'b6', term: 'Osmosis', definition: 'Passive diffusion of water across a semipermeable membrane' },
    ],
  },
  {
    id: 'cs-algo',
    title: 'Algorithms & Complexity',
    subject: 'Computer Science',
    createdAt: '2026-01-01',
    cards: [
      { id: 'cs1', term: 'Binary Search', definition: 'Halves a sorted search space in O(log n) time' },
      { id: 'cs2', term: 'Hash Table', definition: 'Maps keys to buckets for average O(1) lookup' },
      { id: 'cs3', term: 'Dijkstra', definition: 'Finds shortest paths in graphs with non-negative weights' },
      { id: 'cs4', term: 'Merge Sort', definition: 'Divide-and-conquer stable sort running in O(n log n)' },
      { id: 'cs5', term: 'Stack', definition: 'Last-in, first-out linear data structure' },
      { id: 'cs6', term: 'BFS', definition: 'Explores graph nodes level by level using a queue' },
    ],
  },
];

const STORAGE_KEY = 'learnco_study_arcade_decks_v1';
const BEST_KEY = 'learnco_study_arcade_best_v1';

type GameMode = 'match' | 'blitz' | 'builder';

function shuffle<T>(arr: T[]): T[] {
  const copy = [...arr];
  for (let i = copy.length - 1; i > 0; i -= 1) {
    const j = Math.floor(Math.random() * (i + 1));
    [copy[i], copy[j]] = [copy[j], copy[i]];
  }
  return copy;
}

export const StudyArcadePanel: React.FC<StudyArcadePanelProps> = ({
  incomingDeck,
  initialTitle,
  initialNotes,
  isAuthenticated,
  onRequireAuth,
}) => {
  const { language } = useLanguage();
  const [decks, setDecks] = useState<ArcadeDeck[]>(() => {
    try {
      const saved = JSON.parse(localStorage.getItem(STORAGE_KEY) || '[]');
      if (Array.isArray(saved) && saved.length > 0) return [...saved, ...DEFAULT_DECKS];
    } catch {
      // ignore storage errors
    }
    return DEFAULT_DECKS;
  });
  const [selectedDeckId, setSelectedDeckId] = useState<string>(DEFAULT_DECKS[0].id);
  const [mode, setMode] = useState<GameMode>('match');

  // Deck builder state
  const [rawNotes, setRawNotes] = useState(initialNotes || '');
  const [deckTitle, setDeckTitle] = useState(initialTitle || '');
  const [isExtracting, setIsExtracting] = useState(false);
  const [extractError, setExtractError] = useState<string | null>(null);

  useEffect(() => {
    if (initialNotes) setRawNotes(initialNotes);
    if (initialTitle) setDeckTitle(initialTitle);
  }, [initialNotes, initialTitle]);

  // Match game state
  const [tiles, setTiles] = useState<Array<{ uid: string; cardId: string; kind: 'term' | 'def'; text: string }>>([]);
  const [selectedTile, setSelectedTile] = useState<string | null>(null);
  const [matchedIds, setMatchedIds] = useState<Set<string>>(new Set());
  const [wrongPair, setWrongPair] = useState<string[]>([]);
  const [moves, setMoves] = useState(0);
  const [matchSeconds, setMatchSeconds] = useState(0);
  const [matchComplete, setMatchComplete] = useState(false);
  const [bestTime, setBestTime] = useState<number | null>(() => {
    try {
      const raw = JSON.parse(localStorage.getItem(BEST_KEY) || '{}');
      return typeof raw[DEFAULT_DECKS[0].id] === 'number' ? raw[DEFAULT_DECKS[0].id] : null;
    } catch {
      return null;
    }
  });

  // Speed recall blitz state
  const [blitzOrder, setBlitzOrder] = useState<ArcadeCard[]>([]);
  const [blitzIdx, setBlitzIdx] = useState(0);
  const [blitzScore, setBlitzScore] = useState(0);
  const [blitzStreak, setBlitzStreak] = useState(0);
  const [blitzFeedback, setBlitzFeedback] = useState<{ correct: boolean; answer: string } | null>(null);
  const [blitzDone, setBlitzDone] = useState(false);

  const activeDeck = useMemo(
    () => decks.find((d) => d.id === selectedDeckId) || decks[0],
    [decks, selectedDeckId]
  );

  // Ingest incoming flashcards sent from Live Lecture
  useEffect(() => {
    if (!incomingDeck || incomingDeck.cards.length < 2) return;
    const newDeck: ArcadeDeck = {
      id: `lecture_${Date.now()}`,
      title: incomingDeck.title || 'Lecture Flashcards',
      subject: 'Live Lecture',
      cards: incomingDeck.cards.slice(0, 12),
      createdAt: new Date().toISOString(),
    };
    setDecks((prev) => {
      const next = [newDeck, ...prev];
      try {
        localStorage.setItem(
          STORAGE_KEY,
          JSON.stringify(next.filter((d) => !DEFAULT_DECKS.some((dd) => dd.id === d.id)).slice(0, 12))
        );
      } catch {
        // ignore
      }
      return next;
    });
    setSelectedDeckId(newDeck.id);
    setMode('match');
  }, [incomingDeck]);

  const startMatchGame = (deck: ArcadeDeck) => {
    const subset = deck.cards.slice(0, 6);
    const items = subset.flatMap((c) => [
      { uid: `t_${c.id}`, cardId: c.id, kind: 'term' as const, text: c.term },
      { uid: `d_${c.id}`, cardId: c.id, kind: 'def' as const, text: c.definition },
    ]);
    setTiles(shuffle(items));
    setSelectedTile(null);
    setMatchedIds(new Set());
    setWrongPair([]);
    setMoves(0);
    setMatchSeconds(0);
    setMatchComplete(false);
    try {
      const raw = JSON.parse(localStorage.getItem(BEST_KEY) || '{}');
      setBestTime(typeof raw[deck.id] === 'number' ? raw[deck.id] : null);
    } catch {
      setBestTime(null);
    }
  };

  const startBlitzGame = (deck: ArcadeDeck) => {
    setBlitzOrder(shuffle(deck.cards));
    setBlitzIdx(0);
    setBlitzScore(0);
    setBlitzStreak(0);
    setBlitzFeedback(null);
    setBlitzDone(false);
  };

  useEffect(() => {
    if (!activeDeck) return;
    startMatchGame(activeDeck);
    startBlitzGame(activeDeck);
  }, [activeDeck?.id]);

  useEffect(() => {
    if (mode !== 'match' || matchComplete || tiles.length === 0) return;
    const id = setInterval(() => setMatchSeconds((s) => s + 1), 1000);
    return () => clearInterval(id);
  }, [mode, matchComplete, tiles.length]);

  const handleTileClick = (uid: string) => {
    const tile = tiles.find((t) => t.uid === uid);
    if (!tile || matchedIds.has(tile.cardId) || wrongPair.length > 0) return;
    if (!selectedTile) {
      setSelectedTile(uid);
      return;
    }
    if (selectedTile === uid) {
      setSelectedTile(null);
      return;
    }
    const prevTile = tiles.find((t) => t.uid === selectedTile);
    if (!prevTile) {
      setSelectedTile(uid);
      return;
    }
    setMoves((m) => m + 1);
    if (prevTile.cardId === tile.cardId && prevTile.kind !== tile.kind) {
      const next = new Set(matchedIds);
      next.add(tile.cardId);
      setMatchedIds(next);
      setSelectedTile(null);
      const totalPairs = tiles.length / 2;
      if (next.size >= totalPairs) {
        setMatchComplete(true);
        try {
          const raw = JSON.parse(localStorage.getItem(BEST_KEY) || '{}');
          if (typeof raw[activeDeck.id] !== 'number' || matchSeconds < raw[activeDeck.id]) {
            raw[activeDeck.id] = matchSeconds;
            localStorage.setItem(BEST_KEY, JSON.stringify(raw));
            setBestTime(matchSeconds);
          }
        } catch {
          // ignore
        }
      }
    } else {
      setWrongPair([prevTile.uid, tile.uid]);
      setSelectedTile(null);
      setTimeout(() => setWrongPair([]), 550);
    }
  };

  const currentBlitzCard = blitzOrder[blitzIdx];
  const blitzOptions = useMemo(() => {
    if (!currentBlitzCard || !activeDeck) return [];
    const distractors = shuffle(
      activeDeck.cards.filter((c) => c.id !== currentBlitzCard.id)
    ).slice(0, 3);
    return shuffle([currentBlitzCard, ...distractors]);
  }, [currentBlitzCard, activeDeck]);

  const handleBlitzAnswer = (cardId: string) => {
    if (!currentBlitzCard || blitzFeedback) return;
    const correct = cardId === currentBlitzCard.id;
    setBlitzFeedback({ correct, answer: currentBlitzCard.definition });
    if (correct) {
      setBlitzScore((s) => s + 100 + blitzStreak * 20);
      setBlitzStreak((st) => st + 1);
    } else {
      setBlitzStreak(0);
    }
    setTimeout(() => {
      setBlitzFeedback(null);
      if (blitzIdx + 1 < blitzOrder.length) {
        setBlitzIdx((i) => i + 1);
      } else {
        setBlitzDone(true);
      }
    }, 800);
  };

  const handleExtractDeck = async () => {
    if (!isAuthenticated) {
      onRequireAuth?.();
      return;
    }
    if (rawNotes.trim().length < 30) {
      setExtractError('Paste at least 30 characters of notes to extract playable game cards.');
      return;
    }
    setExtractError(null);
    setIsExtracting(true);
    try {
      const res = await StudyStudioClient.extractArcadeDeck({
        title: deckTitle.trim() || undefined,
        text: rawNotes.trim(),
        count: 6,
        language: language.name,
      });
      setDecks((prev) => {
        const next = [res.deck, ...prev];
        try {
          localStorage.setItem(
            STORAGE_KEY,
            JSON.stringify(next.filter((d) => !DEFAULT_DECKS.some((dd) => dd.id === d.id)).slice(0, 12))
          );
        } catch {
          // ignore
        }
        return next;
      });
      setSelectedDeckId(res.deck.id);
      setRawNotes('');
      setDeckTitle('');
      setMode('match');
    } catch (err: any) {
      setExtractError(err?.message || 'Failed to build deck from notes.');
    } finally {
      setIsExtracting(false);
    }
  };

  return (
    <div className="space-y-5">
      {/* Toolbar: Deck Picker & Mode Switch */}
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl bg-surface border border-line p-4">
        <div className="flex flex-wrap items-center gap-3">
          <label htmlFor="arcade-deck" className="text-xs font-medium text-ink-soft">
            Deck
          </label>
          <select
            id="arcade-deck"
            value={activeDeck.id}
            onChange={(e) => setSelectedDeckId(e.target.value)}
            className="px-3 py-2 rounded-lg border border-line bg-subtle text-xs font-medium text-ink"
          >
            {decks.map((d) => (
              <option key={d.id} value={d.id}>
                {d.title} ({d.cards.length} cards)
              </option>
            ))}
          </select>
        </div>

        <div className="flex items-center gap-1 p-1 rounded-lg bg-subtle border border-line">
          {(
            [
              { id: 'match', label: 'Term Match' },
              { id: 'blitz', label: 'Speed Recall' },
              { id: 'builder', label: 'Notes to Game' },
            ] as const
          ).map((tab) => (
            <button
              key={tab.id}
              type="button"
              onClick={() => setMode(tab.id)}
              className={`min-h-[34px] px-3 py-1.5 rounded-md text-xs font-medium transition-colors cursor-pointer whitespace-nowrap ${
                mode === tab.id ? 'bg-surface text-ink shadow-sm' : 'text-ink-soft hover:text-ink'
              }`}
            >
              {tab.label}
            </button>
          ))}
        </div>
      </div>

      {/* Mode 1: Term Match Grid */}
      {mode === 'match' && (
        <section className="rounded-2xl bg-surface border border-line p-5 sm:p-6 space-y-5">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <h2 className="text-lg font-semibold text-ink">{activeDeck.title}</h2>
              <div className="text-xs text-ink-muted tabular-nums mt-0.5">
                {matchedIds.size} / {tiles.length / 2} matched · {moves} moves · {matchSeconds}s
                {bestTime !== null ? ` · Best ${bestTime}s` : ''}
              </div>
            </div>
            <button
              type="button"
              onClick={() => startMatchGame(activeDeck)}
              className="min-h-[36px] px-3 py-1.5 rounded-lg border border-line bg-subtle hover:bg-hover text-xs font-medium text-ink flex items-center gap-1.5 cursor-pointer whitespace-nowrap"
            >
              <RotateCcw className="w-3.5 h-3.5" />
              Shuffle Board
            </button>
          </div>

          {matchComplete ? (
            <div className="rounded-xl bg-tint p-8 text-center space-y-3">
              <Trophy className="w-8 h-8 text-brand-text mx-auto" />
              <h3 className="text-lg font-semibold text-ink">Board cleared in {matchSeconds}s</h3>
              <p className="text-sm text-ink-soft tabular-nums">
                Completed {tiles.length / 2} pairs in {moves} moves.
              </p>
              <button
                type="button"
                onClick={() => startMatchGame(activeDeck)}
                className="min-h-[40px] px-4 py-2 rounded-lg bg-action hover:bg-action-hover text-white text-xs font-medium cursor-pointer"
              >
                Play Again
              </button>
            </div>
          ) : (
            <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-3">
              {tiles.map((tile) => {
                const isMatched = matchedIds.has(tile.cardId);
                const isSelected = selectedTile === tile.uid;
                const isWrong = wrongPair.includes(tile.uid);
                return (
                  <button
                    key={tile.uid}
                    type="button"
                    disabled={isMatched}
                    onClick={() => handleTileClick(tile.uid)}
                    className={`min-h-[92px] p-3.5 rounded-xl border text-left transition-all cursor-pointer flex flex-col justify-between ${
                      isMatched
                        ? 'opacity-35 bg-subtle border-line cursor-default'
                        : isWrong
                          ? 'bg-rose-50 dark:bg-rose-950/40 border-rose-500 text-ink'
                          : isSelected
                            ? 'bg-tint border-brand text-ink ring-2 ring-brand/40'
                            : 'bg-subtle hover:bg-hover border-line text-ink'
                    }`}
                  >
                    <span className="text-[11px] font-medium text-ink-muted">
                      {tile.kind === 'term' ? 'Term' : 'Definition'}
                    </span>
                    <span className={`text-xs leading-snug ${tile.kind === 'term' ? 'font-semibold' : ''}`}>
                      {tile.text}
                    </span>
                  </button>
                );
              })}
            </div>
          )}
        </section>
      )}

      {/* Mode 2: Speed Recall Quiz */}
      {mode === 'blitz' && (
        <section className="rounded-2xl bg-surface border border-line p-5 sm:p-6 space-y-5 max-w-3xl mx-auto">
          <div className="flex items-center justify-between gap-3">
            <div className="text-xs text-ink-muted tabular-nums">
              Card {Math.min(blitzIdx + 1, blitzOrder.length)} of {blitzOrder.length} · Score {blitzScore} · Streak {blitzStreak}x
            </div>
            <button
              type="button"
              onClick={() => startBlitzGame(activeDeck)}
              className="min-h-[34px] px-3 py-1 rounded-lg border border-line bg-subtle hover:bg-hover text-xs font-medium text-ink cursor-pointer"
            >
              Restart
            </button>
          </div>

          {blitzDone || !currentBlitzCard ? (
            <div className="rounded-xl bg-tint p-8 text-center space-y-3">
              <Gamepad2 className="w-8 h-8 text-brand-text mx-auto" />
              <h3 className="text-lg font-semibold text-ink">Round complete</h3>
              <p className="text-sm text-ink-soft tabular-nums">Final score: {blitzScore} points</p>
              <button
                type="button"
                onClick={() => startBlitzGame(activeDeck)}
                className="min-h-[40px] px-4 py-2 rounded-lg bg-action hover:bg-action-hover text-white text-xs font-medium cursor-pointer"
              >
                Play Another Round
              </button>
            </div>
          ) : (
            <div className="space-y-4">
              <div className="rounded-xl bg-subtle border border-line p-6 text-center">
                <div className="text-xs text-ink-muted mb-1">Match the definition for</div>
                <div className="text-xl font-semibold text-ink">{currentBlitzCard.term}</div>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                {blitzOptions.map((opt) => {
                  const showState = Boolean(blitzFeedback);
                  const isCorrectOpt = opt.id === currentBlitzCard.id;
                  return (
                    <button
                      key={opt.id}
                      type="button"
                      disabled={showState}
                      onClick={() => handleBlitzAnswer(opt.id)}
                      className={`p-4 rounded-xl border text-left text-xs leading-relaxed transition-colors cursor-pointer ${
                        showState && isCorrectOpt
                          ? 'bg-emerald-50 dark:bg-emerald-950/40 border-emerald-500 text-ink'
                          : 'bg-surface hover:bg-hover border-line text-ink'
                      }`}
                    >
                      {opt.definition}
                    </button>
                  );
                })}
              </div>
            </div>
          )}
        </section>
      )}

      {/* Mode 3: Convert Notes to Playable Game */}
      {mode === 'builder' && (
        <section className="rounded-2xl bg-surface border border-line p-5 sm:p-6 space-y-4 max-w-2xl mx-auto">
          <div>
            <h2 className="text-lg font-semibold text-ink">Turn Notes into a Playable Game</h2>
            <p className="text-xs text-ink-soft mt-1">
              Paste any notes, textbook excerpt, or study guide to automatically extract term-definition pairs for Term Match and Speed Recall.
            </p>
          </div>
          <div>
            <label htmlFor="arcade-deck-title" className="block text-xs font-medium text-ink-soft mb-1">
              Deck Name
            </label>
            <input
              id="arcade-deck-title"
              type="text"
              value={deckTitle}
              onChange={(e) => setDeckTitle(e.target.value)}
              placeholder="e.g., Microeconomics Exam 2"
              className="w-full px-3.5 py-2 rounded-lg border border-line bg-subtle text-sm text-ink placeholder:text-ink-muted"
            />
          </div>
          <div>
            <label htmlFor="arcade-notes" className="block text-xs font-medium text-ink-soft mb-1">
              Raw Study Notes
            </label>
            <textarea
              id="arcade-notes"
              rows={7}
              value={rawNotes}
              onChange={(e) => setRawNotes(e.target.value)}
              placeholder="Paste notes or definitions here..."
              className="w-full px-3.5 py-2.5 rounded-lg border border-line bg-subtle text-sm text-ink placeholder:text-ink-muted resize-y"
            />
          </div>
          {extractError && (
            <div className="p-3 rounded-lg bg-rose-50 dark:bg-rose-950/30 border border-rose-200 dark:border-rose-800 text-xs text-rose-700 dark:text-rose-300">
              {extractError}
            </div>
          )}
          <button
            type="button"
            onClick={handleExtractDeck}
            disabled={isExtracting}
            className="w-full min-h-[44px] px-4 py-2.5 rounded-lg bg-action hover:bg-action-hover disabled:opacity-60 text-white text-sm font-medium flex items-center justify-center gap-2 cursor-pointer"
          >
            {isExtracting ? (
              <>
                <Loader2 className="w-4 h-4 animate-spin" />
                Extracting Game Deck...
              </>
            ) : (
              'Create Playable Deck'
            )}
          </button>
        </section>
      )}
    </div>
  );
};
