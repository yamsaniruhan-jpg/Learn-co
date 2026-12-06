import React, { useState, useEffect, useCallback } from 'react';
import { BookMarked, Search, Trash2, ArrowRight, FileText, Layers, Plus, RotateCw } from 'lucide-react';
import { useAuth } from '../../context/AuthContext';
import { AiToolsClient } from '../../services/aiToolsClient';
import type { SavedFlashcard, SavedNote } from '../../types/auth';
import { FormattedMathText } from '../common/FormattedMathText';
import { emitRewardToast } from '../common/LevelUpModal';

interface SavedBookmarkItem {
  id: string;
  title: string;
  type: 'concept' | 'qa' | 'course' | 'note';
  preview: string;
  subject?: string;
  timestamp: string;
  tabTarget?: string;
}

interface SavedViewProps {
  onNavigate: (tabId: string, context?: any) => void;
}

export const SavedView: React.FC<SavedViewProps> = ({ onNavigate }) => {
  const { isAuthenticated } = useAuth();
  const [activeSection, setActiveSection] = useState<'notes' | 'flashcards' | 'bookmarks'>('notes');
  const [searchTerm, setSearchTerm] = useState('');

  // Server-persisted per-user notes & flashcards
  const [notes, setNotes] = useState<SavedNote[]>([]);
  const [flashcards, setFlashcards] = useState<SavedFlashcard[]>([]);
  const [bookmarks, setBookmarks] = useState<SavedBookmarkItem[]>([]);
  const [flippedCardIds, setFlippedCardIds] = useState<Set<string>>(new Set());

  // Inline Create Flashcard Form
  const [showNewCard, setShowNewCard] = useState(false);
  const [cardFront, setCardFront] = useState('');
  const [cardBack, setCardBack] = useState('');
  const [cardSubject, setCardSubject] = useState('math');

  const loadLibrary = useCallback(async () => {
    try {
      const storedBookmarks = localStorage.getItem('learnco_bookmarked_items');
      setBookmarks(storedBookmarks ? JSON.parse(storedBookmarks) : []);
    } catch {
      setBookmarks([]);
    }

    if (!isAuthenticated) {
      setNotes([]);
      setFlashcards([]);
      return;
    }

    try {
      const [nList, fList] = await Promise.all([
        AiToolsClient.listSavedNotes(),
        AiToolsClient.listSavedFlashcards(),
      ]);
      setNotes(nList);
      setFlashcards(fList);
    } catch {
      // keep existing state cleanly
    }
  }, [isAuthenticated]);

  useEffect(() => {
    void loadLibrary();
  }, [loadLibrary]);

  const handleRemoveBookmark = (id: string) => {
    const updated = bookmarks.filter((item) => item.id !== id);
    setBookmarks(updated);
    try {
      localStorage.setItem('learnco_bookmarked_items', JSON.stringify(updated));
    } catch {}
  };

  const handleDeleteNote = async (id: string) => {
    try {
      await AiToolsClient.deleteNote(id);
      setNotes((prev) => prev.filter((n) => n.id !== id));
    } catch (err: any) {
      emitRewardToast({ title: err?.message || 'Could not delete note' });
    }
  };

  const handleDeleteFlashcard = async (id: string) => {
    try {
      await AiToolsClient.deleteFlashcard(id);
      setFlashcards((prev) => prev.filter((c) => c.id !== id));
    } catch (err: any) {
      emitRewardToast({ title: err?.message || 'Could not delete flashcard' });
    }
  };

  const handleReviewFlashcard = async (card: SavedFlashcard, quality: number) => {
    try {
      const res = await AiToolsClient.reviewFlashcard(card.id, quality);
      setFlashcards((prev) => prev.map((c) => (c.id === card.id ? res.flashcard : c)));
      setFlippedCardIds((prev) => {
        const next = new Set(prev);
        next.delete(card.id);
        return next;
      });
      emitRewardToast({
        title: 'Flashcard Scheduled',
        subtitle: `Next active recall in ${res.flashcard.intervalDays} day(s).`,
      });
    } catch (err: any) {
      emitRewardToast({ title: err?.message || 'Review update failed' });
    }
  };

  const handleCreateFlashcard = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!cardFront.trim() || !cardBack.trim()) return;
    try {
      const res = await AiToolsClient.saveFlashcard({
        front: cardFront.trim(),
        back: cardBack.trim(),
        subjectId: cardSubject,
      });
      setFlashcards((prev) => [res.flashcard, ...prev]);
      setCardFront('');
      setCardBack('');
      setShowNewCard(false);
      emitRewardToast({ title: 'Flashcard Added', subtitle: 'Saved to your personal Flashcard Arena.' });
    } catch (err: any) {
      emitRewardToast({ title: err?.message || 'Could not create flashcard' });
    }
  };

  const q = searchTerm.toLowerCase();
  const filteredNotes = notes.filter(
    (n) =>
      n.title.toLowerCase().includes(q) ||
      n.summary.toLowerCase().includes(q) ||
      n.markdownNotes.toLowerCase().includes(q)
  );
  const filteredCards = flashcards.filter(
    (c) =>
      c.front.toLowerCase().includes(q) ||
      c.back.toLowerCase().includes(q) ||
      c.subjectId.toLowerCase().includes(q)
  );
  const filteredBookmarks = bookmarks.filter(
    (b) => b.title.toLowerCase().includes(q) || b.preview.toLowerCase().includes(q)
  );

  return (
    <div className="max-w-5xl mx-auto space-y-6 pb-12 animate-in fade-in duration-200">
      {/* Header */}
      <div className="bg-[#FFFFFF] dark:bg-[#141419] rounded-2xl p-6 border border-[#E4E2F2] dark:border-[#2A2A36] elev-1 flex flex-col md:flex-row items-start md:items-center justify-between gap-4">
        <div>
          <div className="flex items-center gap-2 mb-1">
            <span className="p-2 rounded-xl bg-[#EDEDF8] dark:bg-[#1B1B22] border border-[#E4E2F2] dark:border-[#2A2A36] text-[#6C5CE7] dark:text-[#CCFF00]">
              <BookMarked className="w-5 h-5" />
            </span>
            <h1 className="text-xl sm:text-2xl font-black text-[#191536] dark:text-[#FFFFFF] font-display">
              Personal Study Library &amp; Flashcard Arena
            </h1>
          </div>
          <p className="text-xs sm:text-sm text-[#48436E] dark:text-[#B8B8C6]">
            Your private AI-organized notes, SM-2 spaced repetition flashcards, and saved bookmarks.
          </p>
        </div>

        <div className="relative w-full md:w-72">
          <Search className="absolute left-3.5 top-1/2 -translate-y-1/2 w-4 h-4 text-[#48436E] dark:text-[#9494A3]" />
          <input
            type="text"
            placeholder="Search notes & flashcards..."
            value={searchTerm}
            onChange={(e) => setSearchTerm(e.target.value)}
            className="w-full min-h-[44px] pl-10 pr-4 py-2 text-xs rounded-xl border border-[#E4E2F2] dark:border-[#2A2A36] bg-[#F0F0F9] dark:bg-[#1B1B22] text-[#191536] dark:text-[#FFFFFF]"
          />
        </div>
      </div>

      {/* Section Tabs */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-2">
          {[
            { id: 'notes' as const, label: `Saved Notes (${notes.length})`, icon: FileText },
            { id: 'flashcards' as const, label: `Flashcard Arena (${flashcards.length})`, icon: Layers },
            { id: 'bookmarks' as const, label: `Bookmarks (${bookmarks.length})`, icon: BookMarked },
          ].map((tab) => {
            const Icon = tab.icon;
            const active = activeSection === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                onClick={() => setActiveSection(tab.id)}
                className={`min-h-[44px] px-4 py-2 rounded-xl text-xs font-bold flex items-center gap-2 border cursor-pointer ${
                  active
                    ? 'bg-[#6C5CE7] text-white border-[#4737C9] dark:bg-[#CCFF00] dark:text-[#0B0B10] dark:border-[#99BF00]'
                    : 'bg-[#FFFFFF] dark:bg-[#141419] text-[#48436E] dark:text-[#B8B8C6] border-[#E4E2F2] dark:border-[#2A2A36]'
                }`}
              >
                <Icon className="w-4 h-4" />
                <span>{tab.label}</span>
              </button>
            );
          })}
        </div>

        {activeSection === 'flashcards' && isAuthenticated && (
          <button
            type="button"
            onClick={() => setShowNewCard((v) => !v)}
            className="min-h-[40px] px-3.5 py-2 rounded-xl bg-[#6C5CE7] text-white text-xs font-bold flex items-center gap-1.5 cursor-pointer"
          >
            <Plus className="w-4 h-4" />
            <span>New Flashcard</span>
          </button>
        )}
      </div>

      {/* New Flashcard Inline Form */}
      {activeSection === 'flashcards' && showNewCard && (
        <form
          onSubmit={handleCreateFlashcard}
          className="rounded-2xl bg-[#FFFFFF] dark:bg-[#141419] border border-[#E4E2F2] dark:border-[#2A2A36] p-5 space-y-3"
        >
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <select
              value={cardSubject}
              onChange={(e) => setCardSubject(e.target.value)}
              className="min-h-[44px] px-3 py-2 rounded-xl border border-[#E4E2F2] dark:border-[#2A2A36] bg-[#F0F0F9] dark:bg-[#1B1B22] text-xs font-bold"
            >
              <option value="math">Mathematics</option>
              <option value="cs">Computer Science</option>
              <option value="physics">Physics</option>
              <option value="chemistry">Chemistry</option>
              <option value="biology">Biology</option>
              <option value="data_science">Data Science</option>
              <option value="english">English</option>
            </select>
            <input
              type="text"
              required
              value={cardFront}
              onChange={(e) => setCardFront(e.target.value)}
              placeholder="Front (Question / Prompt)"
              className="sm:col-span-2 min-h-[44px] px-3 py-2 rounded-xl border border-[#E4E2F2] dark:border-[#2A2A36] bg-[#F0F0F9] dark:bg-[#1B1B22] text-xs"
            />
          </div>
          <textarea
            rows={2}
            required
            value={cardBack}
            onChange={(e) => setCardBack(e.target.value)}
            placeholder="Back (Answer / Formula / Explanation)"
            className="w-full p-3 rounded-xl border border-[#E4E2F2] dark:border-[#2A2A36] bg-[#F0F0F9] dark:bg-[#1B1B22] text-xs"
          />
          <div className="flex justify-end gap-2">
            <button
              type="button"
              onClick={() => setShowNewCard(false)}
              className="min-h-[38px] px-3.5 py-1.5 rounded-xl border border-[#E4E2F2] text-xs font-bold cursor-pointer"
            >
              Cancel
            </button>
            <button
              type="submit"
              className="min-h-[38px] px-4 py-1.5 rounded-xl bg-[#6C5CE7] text-white text-xs font-bold cursor-pointer"
            >
              Save Flashcard
            </button>
          </div>
        </form>
      )}

      {/* 1. SAVED NOTES */}
      {activeSection === 'notes' && (
        filteredNotes.length === 0 ? (
          <div className="bg-[#FFFFFF] dark:bg-[#141419] rounded-2xl p-10 text-center border border-[#E4E2F2] dark:border-[#2A2A36] space-y-3">
            <FileText className="w-10 h-10 text-[#5F5A88] mx-auto" />
            <h3 className="text-base font-bold text-[#191536] dark:text-white">
              {isAuthenticated ? 'No Saved Notes Yet' : 'Sign in to view your saved notes'}
            </h3>
            <p className="text-xs text-[#48436E] dark:text-[#B8B8C6]">
              Generate structured lessons or summaries in the AI Tools Studio and click Save to store them here privately.
            </p>
            <button
              type="button"
              onClick={() => onNavigate('ai-tools')}
              className="min-h-[44px] px-5 py-2.5 rounded-xl bg-[#6C5CE7] text-white text-xs font-bold cursor-pointer"
            >
              Open AI Tools Studio
            </button>
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {filteredNotes.map((note) => (
              <div
                key={note.id}
                className="bg-[#FFFFFF] dark:bg-[#141419] rounded-2xl p-5 border border-[#E4E2F2] dark:border-[#2A2A36] space-y-3 elev-1"
              >
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <div className="text-[11px] font-bold uppercase tracking-wider text-[#6C5CE7] dark:text-[#CCFF00]">
                      {note.subjectId} · {note.difficulty}
                    </div>
                    <h3 className="text-sm font-black text-[#191536] dark:text-white">{note.title}</h3>
                  </div>
                  <button
                    type="button"
                    onClick={() => handleDeleteNote(note.id)}
                    aria-label="Delete note"
                    className="p-2 rounded-lg text-rose-600 hover:bg-rose-500/10 cursor-pointer"
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                </div>
                <p className="text-xs text-[#48436E] dark:text-[#B8B8C6] line-clamp-2">{note.summary}</p>
                <div className="p-3 rounded-xl bg-[#F0F0F9] dark:bg-[#1B1B22] text-xs text-[#191536] dark:text-[#E2E0F0] max-h-40 overflow-y-auto whitespace-pre-line">
                  <FormattedMathText text={note.markdownNotes} inline />
                </div>
              </div>
            ))}
          </div>
        )
      )}

      {/* 2. FLASHCARD ARENA */}
      {activeSection === 'flashcards' && (
        filteredCards.length === 0 ? (
          <div className="bg-[#FFFFFF] dark:bg-[#141419] rounded-2xl p-10 text-center border border-[#E4E2F2] dark:border-[#2A2A36] space-y-3">
            <Layers className="w-10 h-10 text-[#5F5A88] mx-auto" />
            <h3 className="text-base font-bold text-[#191536] dark:text-white">
              {isAuthenticated ? 'No Flashcards Saved Yet' : 'Sign in to save & review flashcards'}
            </h3>
            <p className="text-xs text-[#48436E] dark:text-[#B8B8C6]">
              Save concepts from the Knowledge Tree or AI Tools Studio, or create custom flashcards above.
            </p>
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {filteredCards.map((card) => {
              const flipped = flippedCardIds.has(card.id);
              return (
                <div
                  key={card.id}
                  className="bg-[#FFFFFF] dark:bg-[#141419] rounded-2xl p-5 border border-[#E4E2F2] dark:border-[#2A2A36] flex flex-col justify-between gap-4 elev-1"
                >
                  <div className="flex items-center justify-between text-[11px] font-bold">
                    <span className="uppercase tracking-wider text-[#6C5CE7] dark:text-[#CCFF00]">
                      {card.subjectId} · Interval {card.intervalDays}d
                    </span>
                    <button
                      type="button"
                      onClick={() => handleDeleteFlashcard(card.id)}
                      aria-label="Delete flashcard"
                      className="p-1.5 rounded-lg text-rose-600 hover:bg-rose-500/10 cursor-pointer"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>

                  <button
                    type="button"
                    onClick={() =>
                      setFlippedCardIds((prev) => {
                        const next = new Set(prev);
                        if (next.has(card.id)) next.delete(card.id);
                        else next.add(card.id);
                        return next;
                      })
                    }
                    className="p-4 rounded-xl bg-[#F0F0F9] dark:bg-[#1B1B22] border border-[#E4E2F2] dark:border-[#2A2A36] text-left space-y-2 cursor-pointer min-h-[120px]"
                  >
                    <div className="flex items-center justify-between text-[10px] font-bold uppercase text-[#5F5A88]">
                      <span>{flipped ? 'Back (Answer)' : 'Front (Click to Flip)'}</span>
                      <RotateCw className="w-3.5 h-3.5" />
                    </div>
                    <div className="text-sm font-semibold text-[#191536] dark:text-white whitespace-pre-line">
                      <FormattedMathText text={flipped ? card.back : card.front} inline />
                    </div>
                  </button>

                  {flipped && (
                    <div className="grid grid-cols-4 gap-1.5">
                      {[
                        { label: 'Again', q: 1 },
                        { label: 'Hard', q: 3 },
                        { label: 'Good', q: 4 },
                        { label: 'Easy', q: 5 },
                      ].map((btn) => (
                        <button
                          key={btn.label}
                          type="button"
                          onClick={() => handleReviewFlashcard(card, btn.q)}
                          className="min-h-[36px] rounded-lg border border-[#E4E2F2] dark:border-[#2A2A36] bg-[#F5F5FB] dark:bg-[#1B1B22] hover:border-[#6C5CE7] text-[11px] font-bold cursor-pointer"
                        >
                          {btn.label}
                        </button>
                      ))}
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        )
      )}

      {/* 3. LOCAL BOOKMARKS */}
      {activeSection === 'bookmarks' && (
        filteredBookmarks.length === 0 ? (
          <div className="bg-[#FFFFFF] dark:bg-[#141419] rounded-2xl p-10 text-center border border-[#E4E2F2] dark:border-[#2A2A36] space-y-3">
            <BookMarked className="w-10 h-10 text-[#5F5A88] mx-auto" />
            <h3 className="text-base font-bold text-[#191536] dark:text-white">No Bookmarked Shortcuts Yet</h3>
            <p className="text-xs text-[#48436E] dark:text-[#B8B8C6]">
              Explore courses or lessons in Learn to bookmark quick-access shortcuts.
            </p>
            <button
              type="button"
              onClick={() => onNavigate('learn')}
              className="min-h-[44px] px-5 py-2.5 rounded-xl bg-[#6C5CE7] text-white text-xs font-bold cursor-pointer"
            >
              Explore Curriculum
            </button>
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {filteredBookmarks.map((item) => (
              <div
                key={item.id}
                className="bg-[#FFFFFF] dark:bg-[#141419] rounded-2xl p-5 border border-[#E4E2F2] dark:border-[#2A2A36] elev-1 flex flex-col justify-between"
              >
                <div>
                  <div className="flex items-center justify-between gap-2 mb-2 text-xs">
                    <span className="font-black uppercase text-[#4737C9] dark:text-[#CCFF00]">{item.type}</span>
                    <span className="text-[11px] text-[#48436E] dark:text-[#9494A3]">{item.timestamp}</span>
                  </div>
                  <h3 className="text-sm font-bold text-[#191536] dark:text-white mb-1">{item.title}</h3>
                  <p className="text-xs text-[#48436E] dark:text-[#B8B8C6] mb-4 line-clamp-2">{item.preview}</p>
                </div>
                <div className="flex items-center justify-between pt-3 border-t border-[#E4E2F2] dark:border-[#2A2A36]">
                  <span className="text-xs font-bold text-[#6C5CE7]">{item.subject || 'General'}</span>
                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={() => handleRemoveBookmark(item.id)}
                      aria-label="Remove bookmark"
                      className="min-h-[38px] p-2 rounded-xl text-rose-600 cursor-pointer"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                    {item.tabTarget && (
                      <button
                        type="button"
                        onClick={() => onNavigate(item.tabTarget!)}
                        className="min-h-[38px] px-3 py-1.5 rounded-xl bg-[#6C5CE7] text-white text-xs font-bold flex items-center gap-1 cursor-pointer"
                      >
                        <span>Open</span>
                        <ArrowRight className="w-3.5 h-3.5" />
                      </button>
                    )}
                  </div>
                </div>
              </div>
            ))}
          </div>
        )
      )}
    </div>
  );
};
