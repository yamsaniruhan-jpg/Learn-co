import React, { useEffect, useMemo, useState } from 'react';
import { Gamepad2, Zap, Brain, Target, Code2, Crosshair, RotateCcw, Trophy } from 'lucide-react';
import {
  CODE_OUTPUT_PUZZLES,
  FORMULA_SNIPER_QUESTIONS,
  STEM_MEMORY_PAIRS,
  generateEquationBlitzQuestion,
} from '../../data/achieversData';
import type { AchieversProfileState } from '../../types/achievers';

interface MiniGamesTabProps {
  profile: AchieversProfileState;
  busy: boolean;
  onCompleteGame: (payload: {
    game: 'blitz' | 'memory' | 'reflex' | 'sniper' | 'code';
    score: number;
    moves?: number;
  }) => Promise<void>;
}

type MiniGameId = 'blitz' | 'memory' | 'reflex' | 'sniper' | 'code';

interface MemoryCard {
  uid: number;
  pairId: string;
  label: string;
}

export const MiniGamesTab: React.FC<MiniGamesTabProps> = ({ profile, busy, onCompleteGame }) => {
  const [activeGame, setActiveGame] = useState<MiniGameId>('blitz');

  // 1. Equation Blitz (45s)
  const [blitzActive, setBlitzActive] = useState(false);
  const [blitzTime, setBlitzTime] = useState(45);
  const [blitzScore, setBlitzScore] = useState(0);
  const [blitzCombo, setBlitzCombo] = useState(0);
  const [blitzRound, setBlitzRound] = useState(1);
  const [blitzQ, setBlitzQ] = useState(() => generateEquationBlitzQuestion(1));
  const [blitzDone, setBlitzDone] = useState(false);

  useEffect(() => {
    if (!blitzActive) return;
    const id = window.setInterval(() => {
      setBlitzTime((prev) => {
        if (prev <= 1) {
          setBlitzActive(false);
          setBlitzDone(true);
          return 0;
        }
        return prev - 1;
      });
    }, 1000);
    return () => clearInterval(id);
  }, [blitzActive]);

  useEffect(() => {
    if (blitzDone && blitzScore > 0) {
      void onCompleteGame({ game: 'blitz', score: blitzScore });
      setBlitzDone(false);
    }
  }, [blitzDone, blitzScore, onCompleteGame]);

  const startBlitz = () => {
    setBlitzScore(0);
    setBlitzCombo(0);
    setBlitzRound(1);
    setBlitzTime(45);
    setBlitzDone(false);
    setBlitzQ(generateEquationBlitzQuestion(1));
    setBlitzActive(true);
  };

  const answerBlitz = (opt: number) => {
    if (!blitzActive) return;
    if (opt === blitzQ.answer) {
      const nextCombo = blitzCombo + 1;
      setBlitzCombo(nextCombo);
      setBlitzScore((s) => s + 20 + nextCombo * 5);
    } else {
      setBlitzCombo(0);
      setBlitzScore((s) => Math.max(0, s - 5));
    }
    const nextRound = blitzRound + 1;
    setBlitzRound(nextRound);
    setBlitzQ(generateEquationBlitzQuestion(nextRound));
  };

  // 2. STEM Memory Match
  const createMemoryDeck = (): MemoryCard[] => {
    const raw: MemoryCard[] = [];
    STEM_MEMORY_PAIRS.forEach((p, idx) => {
      raw.push({ uid: idx * 2, pairId: p.id, label: p.a });
      raw.push({ uid: idx * 2 + 1, pairId: p.id, label: p.b });
    });
    return raw.sort(() => Math.random() - 0.5);
  };

  const [memoryCards, setMemoryCards] = useState<MemoryCard[]>(() => createMemoryDeck());
  const [flippedUids, setFlippedUids] = useState<number[]>([]);
  const [matchedPairs, setMatchedPairs] = useState<string[]>([]);
  const [memoryMoves, setMemoryMoves] = useState(0);
  const [memoryLocked, setMemoryLocked] = useState(false);
  const [memoryWon, setMemoryWon] = useState(false);

  const resetMemory = () => {
    setMemoryCards(createMemoryDeck());
    setFlippedUids([]);
    setMatchedPairs([]);
    setMemoryMoves(0);
    setMemoryLocked(false);
    setMemoryWon(false);
  };

  const handleFlipCard = (card: MemoryCard) => {
    if (memoryLocked || memoryWon) return;
    if (flippedUids.includes(card.uid) || matchedPairs.includes(card.pairId)) return;

    const nextFlipped = [...flippedUids, card.uid];
    setFlippedUids(nextFlipped);

    if (nextFlipped.length === 2) {
      const nextMoves = memoryMoves + 1;
      setMemoryMoves(nextMoves);
      const first = memoryCards.find((c) => c.uid === nextFlipped[0]);
      const second = memoryCards.find((c) => c.uid === nextFlipped[1]);
      if (first && second && first.pairId === second.pairId) {
        const nextMatched = [...matchedPairs, first.pairId];
        setMatchedPairs(nextMatched);
        setFlippedUids([]);
        if (nextMatched.length === STEM_MEMORY_PAIRS.length) {
          setMemoryWon(true);
          const score = Math.max(60, 220 - nextMoves * 6);
          void onCompleteGame({ game: 'memory', score, moves: nextMoves });
        }
      } else {
        setMemoryLocked(true);
        window.setTimeout(() => {
          setFlippedUids([]);
          setMemoryLocked(false);
        }, 650);
      }
    }
  };

  // 3. Precision Focus Reflex Grid (30s)
  const [reflexActive, setReflexActive] = useState(false);
  const [reflexTime, setReflexTime] = useState(30);
  const [reflexScore, setReflexScore] = useState(0);
  const [reflexTarget, setReflexTarget] = useState(5);
  const [reflexDecoy, setReflexDecoy] = useState(11);
  const [reflexDone, setReflexDone] = useState(false);

  useEffect(() => {
    if (!reflexActive) return;
    const id = window.setInterval(() => {
      setReflexTime((prev) => {
        if (prev <= 1) {
          setReflexActive(false);
          setReflexDone(true);
          return 0;
        }
        return prev - 1;
      });
    }, 1000);
    return () => clearInterval(id);
  }, [reflexActive]);

  useEffect(() => {
    if (reflexDone && reflexScore > 0) {
      void onCompleteGame({ game: 'reflex', score: reflexScore });
      setReflexDone(false);
    }
  }, [reflexDone, reflexScore, onCompleteGame]);

  const rollReflexCells = () => {
    const t = Math.floor(Math.random() * 16);
    let d = Math.floor(Math.random() * 16);
    if (d === t) d = (t + 5) % 16;
    setReflexTarget(t);
    setReflexDecoy(d);
  };

  const startReflex = () => {
    setReflexScore(0);
    setReflexTime(30);
    setReflexDone(false);
    rollReflexCells();
    setReflexActive(true);
  };

  const hitReflexCell = (idx: number) => {
    if (!reflexActive) return;
    if (idx === reflexTarget) {
      setReflexScore((s) => s + 18);
      rollReflexCells();
    } else if (idx === reflexDecoy) {
      setReflexScore((s) => Math.max(0, s - 12));
      rollReflexCells();
    }
  };

  // 4. Formula Sniper
  const [sniperIdx, setSniperIdx] = useState(0);
  const [sniperScore, setSniperScore] = useState(0);
  const [sniperStreak, setSniperStreak] = useState(0);
  const [sniperFinished, setSniperFinished] = useState(false);
  const sniperQuestion = FORMULA_SNIPER_QUESTIONS[sniperIdx % FORMULA_SNIPER_QUESTIONS.length];
  const sniperShuffledOpts = useMemo(
    () => [...sniperQuestion.options].sort((a, b) => a.localeCompare(b)),
    [sniperQuestion]
  );

  const answerSniper = (choice: string) => {
    if (sniperFinished) return;
    const isRight = choice === sniperQuestion.answer;
    const nextStreak = isRight ? sniperStreak + 1 : 0;
    const nextScore = isRight ? sniperScore + 25 + nextStreak * 5 : sniperScore;
    setSniperStreak(nextStreak);
    setSniperScore(nextScore);

    if (sniperIdx + 1 >= FORMULA_SNIPER_QUESTIONS.length) {
      setSniperFinished(true);
      if (nextScore > 0) void onCompleteGame({ game: 'sniper', score: nextScore });
    } else {
      setSniperIdx((i) => i + 1);
    }
  };

  const resetSniper = () => {
    setSniperIdx(0);
    setSniperScore(0);
    setSniperStreak(0);
    setSniperFinished(false);
  };

  // 5. Code Output Predictor
  const [codeIdx, setCodeIdx] = useState(0);
  const [codeScore, setCodeScore] = useState(0);
  const [codeFeedback, setCodeFeedback] = useState<string | null>(null);
  const [codeFinished, setCodeFinished] = useState(false);
  const currentCodePuzzle = CODE_OUTPUT_PUZZLES[codeIdx % CODE_OUTPUT_PUZZLES.length];

  const answerCodePuzzle = (opt: string) => {
    if (codeFinished) return;
    const right = opt === currentCodePuzzle.answer;
    const nextScore = right ? codeScore + 35 : codeScore;
    setCodeScore(nextScore);
    setCodeFeedback(
      right ? `Correct! Output is ${currentCodePuzzle.answer}` : `Incorrect — expected ${currentCodePuzzle.answer}`
    );

    if (codeIdx + 1 >= CODE_OUTPUT_PUZZLES.length) {
      setCodeFinished(true);
      if (nextScore > 0) void onCompleteGame({ game: 'code', score: nextScore });
    } else {
      setCodeIdx((i) => i + 1);
    }
  };

  const resetCodeGame = () => {
    setCodeIdx(0);
    setCodeScore(0);
    setCodeFeedback(null);
    setCodeFinished(false);
  };

  const gamesList: Array<{
    id: MiniGameId;
    label: string;
    pb: number;
    icon: React.ComponentType<{ className?: string }>;
  }> = [
    { id: 'blitz', label: 'Equation Blitz', pb: profile.miniGamePbs.blitz, icon: Zap },
    { id: 'memory', label: 'STEM Memory Match', pb: profile.miniGamePbs.memory, icon: Brain },
    { id: 'reflex', label: 'Focus Reflex Grid', pb: profile.miniGamePbs.reflex, icon: Target },
    { id: 'sniper', label: 'Formula Sniper', pb: profile.miniGamePbs.sniper, icon: Crosshair },
    { id: 'code', label: 'Code Output Predictor', pb: profile.miniGamePbs.code, icon: Code2 },
  ];

  return (
    <div className="space-y-5">
      {/* Arena Header & Game Switcher */}
      <div className="p-4 rounded-2xl bg-[#FFFFFF] dark:bg-[#111114] border-2 border-[#C8BFEB] dark:border-[#2C2C38] space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h3 className="text-sm font-black text-[#191536] dark:text-[#FFFFFF] flex items-center gap-2">
            <Gamepad2 className="w-4 h-4 text-[#6C5CE7] dark:text-[#CCFF00]" />
            STEM Arcade &amp; Boss Damage Arena (Arena Streak: {profile.arenaStreak}x)
          </h3>
          <span className="text-xs font-mono font-bold text-[#0E5E40] dark:text-[#6EE7B7]">
            Every finished game strikes Boss + grants XP &amp; Gold!
          </span>
        </div>

        <div className="grid grid-cols-2 sm:grid-cols-5 gap-2">
          {gamesList.map((g) => {
            const Icon = g.icon;
            const active = activeGame === g.id;
            return (
              <button
                key={g.id}
                type="button"
                onClick={() => setActiveGame(g.id)}
                className={`min-h-[48px] p-2.5 rounded-xl border-2 text-left cursor-pointer transition-colors ${
                  active
                    ? 'bg-[#6C5CE7] text-white border-[#4737C9] dark:bg-[#CCFF00] dark:text-[#09090B] dark:border-[#99BF00]'
                    : 'bg-[#F7F5FF] dark:bg-[#18181F] text-[#191536] dark:text-[#FFFFFF] border-[#C8BFEB] dark:border-[#2C2C38]'
                }`}
              >
                <div className="flex items-center justify-between gap-1">
                  <Icon className="w-4 h-4 shrink-0" />
                  <span className="text-[10px] font-mono font-black tabular-nums">PB: {g.pb}</span>
                </div>
                <div className="text-xs font-black mt-1 truncate">{g.label}</div>
              </button>
            );
          })}
        </div>
      </div>

      {/* GAME 1: EQUATION BLITZ */}
      {activeGame === 'blitz' && (
        <div className="p-6 rounded-2xl bg-[#FFFFFF] dark:bg-[#111114] border-2 border-[#C8BFEB] dark:border-[#2C2C38] space-y-5">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <h4 className="text-base font-black text-[#191536] dark:text-[#FFFFFF]">45-Second Equation Blitz</h4>
              <p className="text-xs text-[#48436E] dark:text-[#B8B8C6]">
                Score 120+ to unlock the Blitz Tactician badge.
              </p>
            </div>
            <div className="flex items-center gap-4 font-mono tabular-nums">
              <span className="px-3 py-1 rounded-lg bg-[#F7F5FF] dark:bg-[#18181F] border-2 border-[#C8BFEB] dark:border-[#2C2C38] text-xs font-black">
                Score: {blitzScore}
              </span>
              <span className="px-3 py-1 rounded-lg bg-[#FFF0C7] dark:bg-[#2F2107] border-2 border-[#D97706] text-xs font-black text-[#78350F] dark:text-[#FCD34D]">
                Combo: {blitzCombo}x
              </span>
              <span className="px-3 py-1 rounded-lg bg-[#FFE0E2] dark:bg-[#361116] border-2 border-[#E53935] text-xs font-black text-[#9E1C24] dark:text-[#FCA5A5]">
                {blitzTime}s
              </span>
            </div>
          </div>

          {!blitzActive ? (
            <div className="p-6 rounded-xl bg-[#F7F5FF] dark:bg-[#18181F] border-2 border-[#C8BFEB] dark:border-[#2C2C38] text-center space-y-3">
              {blitzScore > 0 && (
                <div className="text-sm font-black text-[#0E5E40] dark:text-[#6EE7B7]">
                  Round Complete! Final Score: {blitzScore} (Boss Strike Committed)
                </div>
              )}
              <button
                type="button"
                disabled={busy}
                onClick={startBlitz}
                className="min-h-[44px] px-6 py-2.5 rounded-xl bg-[#6C5CE7] dark:bg-[#CCFF00] text-white dark:text-[#09090B] text-sm font-black cursor-pointer"
              >
                {blitzScore > 0 ? 'Play Blitz Again' : 'Start 45s Equation Blitz'}
              </button>
            </div>
          ) : (
            <div className="space-y-4">
              <div className="p-6 rounded-xl bg-[#191536] text-white border-2 border-[#6C5CE7] text-center text-2xl font-mono font-black tabular-nums">
                {blitzQ.prompt}
              </div>
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                {blitzQ.options.map((opt) => (
                  <button
                    key={opt}
                    type="button"
                    onClick={() => answerBlitz(opt)}
                    className="min-h-[52px] rounded-xl bg-[#F7F5FF] dark:bg-[#18181F] hover:bg-[#6C5CE7] hover:text-white dark:hover:bg-[#CCFF00] dark:hover:text-[#09090B] border-2 border-[#C8BFEB] dark:border-[#2C2C38] text-lg font-mono font-black tabular-nums cursor-pointer transition-colors"
                  >
                    {opt}
                  </button>
                ))}
              </div>
            </div>
          )}
        </div>
      )}

      {/* GAME 2: STEM MEMORY MATCH */}
      {activeGame === 'memory' && (
        <div className="p-6 rounded-2xl bg-[#FFFFFF] dark:bg-[#111114] border-2 border-[#C8BFEB] dark:border-[#2C2C38] space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <h4 className="text-base font-black text-[#191536] dark:text-[#FFFFFF]">STEM Memory Match (8 Pairs)</h4>
              <p className="text-xs text-[#48436E] dark:text-[#B8B8C6]">
                Match element symbols and physics laws. Clear in &le; 14 moves for Memory Ace!
              </p>
            </div>
            <div className="flex items-center gap-3">
              <span className="text-xs font-mono font-black tabular-nums">
                Moves: {memoryMoves} · Pairs: {matchedPairs.length}/{STEM_MEMORY_PAIRS.length}
              </span>
              <button
                type="button"
                onClick={resetMemory}
                className="min-h-[40px] px-3 py-1.5 rounded-lg bg-[#F7F5FF] dark:bg-[#18181F] border-2 border-[#C8BFEB] dark:border-[#2C2C38] text-xs font-black cursor-pointer flex items-center gap-1"
              >
                <RotateCcw className="w-3.5 h-3.5" />
                Reset
              </button>
            </div>
          </div>

          {memoryWon && (
            <div className="p-3 rounded-xl bg-[#DDF7ED] dark:bg-[#113325] border-2 border-[#2FA87A] text-xs font-black text-[#0E5E40] dark:text-[#6EE7B7] flex items-center gap-2">
              <Trophy className="w-4 h-4" />
              Board Cleared in {memoryMoves} moves! Rewards &amp; Boss Damage credited.
            </div>
          )}

          <div className="grid grid-cols-4 gap-2.5">
            {memoryCards.map((card) => {
              const revealed = flippedUids.includes(card.uid) || matchedPairs.includes(card.pairId);
              const matched = matchedPairs.includes(card.pairId);
              return (
                <button
                  key={card.uid}
                  type="button"
                  onClick={() => handleFlipCard(card)}
                  className={`min-h-[72px] p-2 rounded-xl border-2 text-xs sm:text-sm font-black transition-colors cursor-pointer ${
                    matched
                      ? 'bg-[#DDF7ED] dark:bg-[#113325] border-[#2FA87A] text-[#0E5E40] dark:text-[#6EE7B7]'
                      : revealed
                      ? 'bg-[#6C5CE7] text-white border-[#4737C9] dark:bg-[#CCFF00] dark:text-[#09090B] dark:border-[#99BF00]'
                      : 'bg-[#F7F5FF] dark:bg-[#18181F] border-[#C8BFEB] dark:border-[#2C2C38] text-[#48436E] dark:text-[#B8B8C6]'
                  }`}
                >
                  {revealed ? card.label : '?'}
                </button>
              );
            })}
          </div>
        </div>
      )}

      {/* GAME 3: PRECISION REFLEX GRID */}
      {activeGame === 'reflex' && (
        <div className="p-6 rounded-2xl bg-[#FFFFFF] dark:bg-[#111114] border-2 border-[#C8BFEB] dark:border-[#2C2C38] space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <h4 className="text-base font-black text-[#191536] dark:text-[#FFFFFF]">Precision Focus Reflex Grid</h4>
              <p className="text-xs text-[#48436E] dark:text-[#B8B8C6]">
                Click green TARGET cells (+18 pts). Avoid red DECOY cells (-12 pts). Score 150+ for Reflex Champion!
              </p>
            </div>
            <div className="flex items-center gap-3 font-mono tabular-nums text-xs font-black">
              <span>Score: {reflexScore}</span>
              <span>{reflexTime}s</span>
              {!reflexActive && (
                <button
                  type="button"
                  onClick={startReflex}
                  className="min-h-[40px] px-4 py-1.5 rounded-lg bg-[#6C5CE7] dark:bg-[#CCFF00] text-white dark:text-[#09090B] cursor-pointer"
                >
                  {reflexScore > 0 ? 'Restart 30s Sprint' : 'Start 30s Sprint'}
                </button>
              )}
            </div>
          </div>

          <div className="grid grid-cols-4 gap-2.5 max-w-md mx-auto">
            {Array.from({ length: 16 }).map((_, idx) => {
              const isTarget = reflexActive && idx === reflexTarget;
              const isDecoy = reflexActive && idx === reflexDecoy;
              return (
                <button
                  key={idx}
                  type="button"
                  disabled={!reflexActive}
                  onClick={() => hitReflexCell(idx)}
                  className={`h-16 rounded-xl border-2 text-xs font-black cursor-pointer transition-colors ${
                    isTarget
                      ? 'bg-[#00B8A9] border-[#007D73] text-white'
                      : isDecoy
                      ? 'bg-[#F25F5C] border-[#B91C1C] text-white'
                      : 'bg-[#F7F5FF] dark:bg-[#18181F] border-[#C8BFEB] dark:border-[#2C2C38] text-[#48436E] dark:text-[#9494A3]'
                  }`}
                >
                  {isTarget ? 'FOCUS' : isDecoy ? 'TRAP' : '·'}
                </button>
              );
            })}
          </div>
        </div>
      )}

      {/* GAME 4: FORMULA SNIPER */}
      {activeGame === 'sniper' && (
        <div className="p-6 rounded-2xl bg-[#FFFFFF] dark:bg-[#111114] border-2 border-[#C8BFEB] dark:border-[#2C2C38] space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <h4 className="text-base font-black text-[#191536] dark:text-[#FFFFFF]">STEM Formula Sniper</h4>
              <p className="text-xs text-[#48436E] dark:text-[#B8B8C6]">
                Question {Math.min(sniperIdx + 1, FORMULA_SNIPER_QUESTIONS.length)} of {FORMULA_SNIPER_QUESTIONS.length} ·
                Streak: {sniperStreak}x
              </p>
            </div>
            <div className="font-mono font-black text-xs tabular-nums">Score: {sniperScore}</div>
          </div>

          {sniperFinished ? (
            <div className="p-6 rounded-xl bg-[#DDF7ED] dark:bg-[#113325] border-2 border-[#2FA87A] text-center space-y-3">
              <div className="text-base font-black text-[#0E5E40] dark:text-[#6EE7B7]">
                Drill Completed — Final Score: {sniperScore}
              </div>
              <button
                type="button"
                onClick={resetSniper}
                className="min-h-[44px] px-5 py-2 rounded-xl bg-[#6C5CE7] dark:bg-[#CCFF00] text-white dark:text-[#09090B] text-xs font-black cursor-pointer"
              >
                Run Formula Sniper Again
              </button>
            </div>
          ) : (
            <div className="space-y-4">
              <div className="p-5 rounded-xl bg-[#191536] text-white border-2 border-[#6C5CE7] text-center text-lg font-black">
                {sniperQuestion.clue}
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                {sniperShuffledOpts.map((opt) => (
                  <button
                    key={opt}
                    type="button"
                    onClick={() => answerSniper(opt)}
                    className="min-h-[48px] px-4 py-2.5 rounded-xl bg-[#F7F5FF] dark:bg-[#18181F] hover:bg-[#6C5CE7] hover:text-white dark:hover:bg-[#CCFF00] dark:hover:text-[#09090B] border-2 border-[#C8BFEB] dark:border-[#2C2C38] text-sm font-black cursor-pointer"
                  >
                    {opt}
                  </button>
                ))}
              </div>
            </div>
          )}
        </div>
      )}

      {/* GAME 5: CODE OUTPUT PREDICTOR */}
      {activeGame === 'code' && (
        <div className="p-6 rounded-2xl bg-[#FFFFFF] dark:bg-[#111114] border-2 border-[#C8BFEB] dark:border-[#2C2C38] space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <h4 className="text-base font-black text-[#191536] dark:text-[#FFFFFF]">
                Code Output Predictor ({currentCodePuzzle.lang})
              </h4>
              <p className="text-xs text-[#48436E] dark:text-[#B8B8C6]">
                Puzzle {Math.min(codeIdx + 1, CODE_OUTPUT_PUZZLES.length)} of {CODE_OUTPUT_PUZZLES.length}
              </p>
            </div>
            <div className="font-mono font-black text-xs tabular-nums">Score: {codeScore}</div>
          </div>

          {codeFeedback && (
            <div className="p-3 rounded-xl bg-[#F7F5FF] dark:bg-[#18181F] border-2 border-[#C8BFEB] dark:border-[#2C2C38] text-xs font-bold">
              {codeFeedback}
            </div>
          )}

          {codeFinished ? (
            <div className="p-6 rounded-xl bg-[#DDF7ED] dark:bg-[#113325] border-2 border-[#2FA87A] text-center space-y-3">
              <div className="text-base font-black text-[#0E5E40] dark:text-[#6EE7B7]">
                All Code Puzzles Evaluated! Score: {codeScore}
              </div>
              <button
                type="button"
                onClick={resetCodeGame}
                className="min-h-[44px] px-5 py-2 rounded-xl bg-[#6C5CE7] dark:bg-[#CCFF00] text-white dark:text-[#09090B] text-xs font-black cursor-pointer"
              >
                Play Code Predictor Again
              </button>
            </div>
          ) : (
            <div className="space-y-4">
              <pre className="p-4 rounded-xl bg-[#09090B] text-[#CCFF00] border-2 border-[#2C2C38] text-xs sm:text-sm font-mono overflow-x-auto">
                {currentCodePuzzle.code}
              </pre>
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                {currentCodePuzzle.options.map((opt) => (
                  <button
                    key={opt}
                    type="button"
                    onClick={() => answerCodePuzzle(opt)}
                    className="min-h-[48px] px-3 py-2 rounded-xl bg-[#F7F5FF] dark:bg-[#18181F] hover:bg-[#6C5CE7] hover:text-white dark:hover:bg-[#CCFF00] dark:hover:text-[#09090B] border-2 border-[#C8BFEB] dark:border-[#2C2C38] text-sm font-mono font-black cursor-pointer"
                  >
                    {opt}
                  </button>
                ))}
              </div>
            </div>
          )}
        </div>
      )}
    </div>
  );
};
