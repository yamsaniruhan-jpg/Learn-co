import React, { useState } from 'react';
import { FlashcardItem } from '../../types/creator';
import {
  ChevronLeft,
  ChevronRight,
  RotateCw,
  Sparkles,
  Shuffle,
  CheckCircle2,
  HelpCircle,
  Tag,
  Maximize2,
} from 'lucide-react';
import { Button } from '../ui/Button';
import { Badge } from '../ui/Badge';
import { latexToPlainText } from '../../utils/textSanitizer';

interface FlashcardDeckViewerProps {
  flashcards: FlashcardItem[];
  title?: string;
  onUpdateCardMastery?: (index: number, mastered: boolean) => void;
}

export const FlashcardDeckViewer: React.FC<FlashcardDeckViewerProps> = ({
  flashcards: initialCards,
  title,
  onUpdateCardMastery,
}) => {
  const [cards, setCards] = useState<FlashcardItem[]>(initialCards);
  const [currentIndex, setCurrentIndex] = useState<number>(0);
  const [isFlipped, setIsFlipped] = useState<boolean>(false);
  const [viewMode, setViewMode] = useState<'study' | 'grid'>('study');
  const [showHint, setShowHint] = useState<boolean>(false);

  // Sync if props change
  React.useEffect(() => {
    setCards(initialCards);
    setCurrentIndex(0);
    setIsFlipped(false);
    setShowHint(false);
  }, [initialCards]);

  if (!cards || cards.length === 0) {
    return (
      <div className="p-8 text-center text-slate-400 text-sm">
        No flashcards in this deck.
      </div>
    );
  }

  const currentCard = cards[currentIndex];
  const masteredCount = cards.filter((c) => c.mastered).length;
  const progressPercent = Math.round(((currentIndex + 1) / cards.length) * 100);

  const handleNext = () => {
    setIsFlipped(false);
    setShowHint(false);
    setCurrentIndex((prev) => (prev + 1) % cards.length);
  };

  const handlePrev = () => {
    setIsFlipped(false);
    setShowHint(false);
    setCurrentIndex((prev) => (prev - 1 + cards.length) % cards.length);
  };

  const handleShuffle = () => {
    const shuffled = [...cards].sort(() => Math.random() - 0.5);
    setCards(shuffled);
    setCurrentIndex(0);
    setIsFlipped(false);
    setShowHint(false);
  };

  const toggleMastered = (idx: number, e?: React.MouseEvent) => {
    if (e) e.stopPropagation();
    const updated = [...cards];
    updated[idx] = { ...updated[idx], mastered: !updated[idx].mastered };
    setCards(updated);
    if (onUpdateCardMastery) {
      onUpdateCardMastery(idx, updated[idx].mastered || false);
    }
  };

  return (
    <div className="space-y-6">
      {/* Header Controls */}
      <div className="flex flex-wrap items-center justify-between gap-3 border-b-2 border-[#ECE8FF] dark:border-[#2C2C38] pb-3">
        <div className="flex items-center gap-2">
          <Badge variant="primary" size="sm">
            {cards.length} CARDS
          </Badge>
          <span className="text-xs text-[#48436E] dark:text-[#B8B8C6] font-semibold tabular-nums">
            {masteredCount} of {cards.length} mastered
          </span>
        </div>

        <div className="flex items-center gap-2">
          <Button
            variant="ghost"
            size="sm"
            onClick={handleShuffle}
            leftIcon={<Shuffle className="w-3.5 h-3.5" />}
            className="text-xs"
          >
            Shuffle
          </Button>

          <div className="flex bg-[#F7F5FF] dark:bg-[#18181F] p-1 rounded-xl border-2 border-[#C8BFEB] dark:border-[#2C2C38] text-xs gap-1">
            <button
              onClick={() => setViewMode('study')}
              className={`px-3 py-1 rounded-lg font-bold transition-colors cursor-pointer ${
                viewMode === 'study'
                  ? 'bg-[#6C5CE7] text-white dark:bg-[#CCFF00] dark:text-[#09090B]'
                  : 'text-[#48436E] dark:text-[#B8B8C6] hover:text-[#191536] dark:hover:text-white'
              }`}
            >
              Focus Deck
            </button>
            <button
              onClick={() => setViewMode('grid')}
              className={`px-3 py-1 rounded-lg font-bold transition-colors cursor-pointer ${
                viewMode === 'grid'
                  ? 'bg-[#6C5CE7] text-white dark:bg-[#CCFF00] dark:text-[#09090B]'
                  : 'text-[#48436E] dark:text-[#B8B8C6] hover:text-[#191536] dark:hover:text-white'
              }`}
            >
              Grid View
            </button>
          </div>
        </div>
      </div>

      {viewMode === 'study' ? (
        <div className="space-y-4">
          {/* Progress bar */}
          <div className="w-full bg-[#ECE8FF] dark:bg-[#18181F] border border-[#C8BFEB] dark:border-[#2C2C38] rounded-md h-2 overflow-hidden">
            <div
              className="bg-[#6C5CE7] dark:bg-[#CCFF00] h-full transition-all duration-300"
              style={{ width: `${progressPercent}%` }}
            />
          </div>

          {/* Interactive 3D-feel Flashcard Flip Container */}
          <div
            onClick={() => setIsFlipped(!isFlipped)}
            className={`min-h-[260px] sm:min-h-[300px] p-6 sm:p-8 rounded-2xl border-2 transition-colors duration-200 cursor-pointer flex flex-col justify-between select-none relative ${
              isFlipped
                ? 'bg-[#191536] dark:bg-[#18181F] text-white border-[#4737C9] dark:border-[#CCFF00] shadow-[0_6px_0_#4737C9] dark:shadow-[0_6px_0_#99BF00]'
                : 'bg-[#FFFFFF] dark:bg-[#111114] border-[#C8BFEB] dark:border-[#2C2C38] text-[#191536] dark:text-white shadow-[0_4px_0_#DDD6FE] dark:shadow-[0_4px_0_#202028] hover:border-[#6C5CE7] dark:hover:border-[#CCFF00]'
            }`}
          >
            {/* Top Bar inside Card */}
            <div className="flex items-center justify-between text-xs font-semibold">
              <span
                className={`px-2.5 py-1 rounded-lg uppercase tracking-wider text-[10px] font-bold ${
                  isFlipped
                    ? 'bg-[#26204E] dark:bg-[#111114] text-[#CCFF00] border border-[#6C5CE7] dark:border-[#2C2C38]'
                    : 'bg-[#F7F5FF] dark:bg-[#18181F] text-[#48436E] dark:text-[#B8B8C6] border border-[#C8BFEB] dark:border-[#2C2C38]'
                }`}
              >
                {isFlipped ? 'Analytical Resolution' : 'Conceptual Question'}
              </span>

              <div className="flex items-center gap-2">
                <button
                  onClick={(e) => toggleMastered(currentIndex, e)}
                  className={`flex items-center gap-1 px-2.5 py-1 rounded-lg text-xs font-bold border transition-colors cursor-pointer ${
                    currentCard.mastered
                      ? 'bg-[#DDF7ED] dark:bg-[#0D2E23] text-emerald-800 dark:text-emerald-300 border-[#34B88A] dark:border-[#1E6F54]'
                      : isFlipped
                      ? 'bg-[#26204E] text-white border-[#6C5CE7] hover:bg-[#3A3175]'
                      : 'bg-[#F7F5FF] dark:bg-[#18181F] text-[#48436E] dark:text-[#B8B8C6] border-[#C8BFEB] dark:border-[#2C2C38] hover:text-[#191536] dark:hover:text-white'
                  }`}
                  title="Toggle mastery state"
                >
                  <CheckCircle2 className="w-3.5 h-3.5" />
                  <span>{currentCard.mastered ? 'Mastered' : 'Mark Mastered'}</span>
                </button>

                <span className={`text-xs font-bold tabular-nums ${isFlipped ? 'text-[#D6D0FF]' : 'text-[#5F5A88] dark:text-[#9494A3]'}`}>
                  {currentIndex + 1} / {cards.length}
                </span>
              </div>
            </div>

            {/* Main Question / Answer Body */}
            <div className="py-6 my-auto text-center space-y-4">
              <p className="text-base sm:text-lg font-bold leading-relaxed max-w-xl mx-auto">
                {latexToPlainText(isFlipped ? currentCard.back : currentCard.front)}
              </p>

              {/* Clean readable formula callout */}
              {currentCard.formula && (
                <div
                  className={`p-3 rounded-xl max-w-md mx-auto text-xs font-semibold border-2 ${
                    isFlipped
                      ? 'bg-[#26204E] dark:bg-[#111114] border-[#6C5CE7] dark:border-[#2C2C38] text-[#D6D0FF]'
                      : 'bg-[#F7F5FF] dark:bg-[#18181F] border-[#C8BFEB] dark:border-[#2C2C38] text-[#6C5CE7] dark:text-[#CCFF00]'
                  }`}
                >
                  <span className={`font-extrabold mr-1.5 ${isFlipped ? 'text-[#CCFF00]' : 'text-[#48436E] dark:text-[#B8B8C6]'}`}>Formula:</span>
                  <span>{latexToPlainText(currentCard.formula)}</span>
                </div>
              )}

              {/* Hint Display */}
              {currentCard.hint && showHint && !isFlipped && (
                <div className="p-2.5 rounded-xl bg-[#FFF0C7] dark:bg-[#2F2107] border-2 border-[#E6B84D] dark:border-[#996B15] text-amber-800 dark:text-amber-200 text-xs max-w-md mx-auto animate-in fade-in duration-150">
                  <strong>Hint:</strong> {latexToPlainText(currentCard.hint)}
                </div>
              )}
            </div>

            {/* Bottom Footer inside Card */}
            <div className={`flex items-center justify-between text-xs pt-2 ${isFlipped ? 'text-[#D6D0FF]' : 'text-[#48436E] dark:text-[#B8B8C6]'}`}>
              <div>
                {currentCard.hint && !isFlipped && (
                  <button
                    onClick={(e) => {
                      e.stopPropagation();
                      setShowHint(!showHint);
                    }}
                    className="flex items-center gap-1 text-[11px] font-bold hover:underline text-amber-600 dark:text-amber-400 cursor-pointer"
                  >
                    <HelpCircle className="w-3 h-3" />
                    <span>{showHint ? 'Hide Hint' : 'Reveal Diagnostic Hint'}</span>
                  </button>
                )}
              </div>

              <div className="flex items-center gap-1.5 text-[11px]">
                <RotateCw className="w-3 h-3 animate-spin-once" />
                <span>Tap card or spacebar to flip</span>
              </div>
            </div>
          </div>

          {/* Navigation Controls Below Card */}
          <div className="flex items-center justify-between pt-2">
            <Button
              variant="outline"
              size="md"
              onClick={handlePrev}
              leftIcon={<ChevronLeft className="w-4 h-4" />}
            >
              Previous
            </Button>

            <Button
              variant="secondary"
              size="md"
              onClick={() => setIsFlipped(!isFlipped)}
              leftIcon={<RotateCw className="w-4 h-4" />}
            >
              Flip Card
            </Button>

            <Button
              variant="primary"
              size="md"
              onClick={handleNext}
              rightIcon={<ChevronRight className="w-4 h-4" />}
            >
              Next Card
            </Button>
          </div>
        </div>
      ) : (
        /* Grid Overview of All Cards in Deck */
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          {cards.map((card, idx) => (
            <div
              key={card.id || idx}
              onClick={() => {
                setCurrentIndex(idx);
                setViewMode('study');
              }}
              className="p-4 rounded-2xl border-2 border-[#C8BFEB] dark:border-[#2C2C38] bg-[#FFFFFF] dark:bg-[#111114] shadow-[0_3px_0_#DDD6FE] dark:shadow-[0_3px_0_#202028] hover:border-[#6C5CE7] dark:hover:border-[#CCFF00] transition-colors cursor-pointer space-y-3"
            >
              <div className="flex items-center justify-between text-xs font-semibold">
                <span className="text-[#5F5A88] dark:text-[#9494A3] font-mono tabular-nums">Card {idx + 1}</span>
                {card.mastered && (
                  <Badge variant="success" size="sm">
                    Mastered
                  </Badge>
                )}
              </div>
              <p className="text-xs font-bold text-[#191536] dark:text-white line-clamp-2">
                {latexToPlainText(card.front)}
              </p>
              <p className="text-xs text-[#48436E] dark:text-[#B8B8C6] line-clamp-2 border-t-2 border-[#ECE8FF] dark:border-[#2C2C38] pt-2">
                {latexToPlainText(card.back)}
              </p>
            </div>
          ))}
        </div>
      )}
    </div>
  );
};
