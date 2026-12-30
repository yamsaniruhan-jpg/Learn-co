export interface SavedBookmarkItem {
  id: string;
  title: string;
  type: 'concept' | 'qa' | 'course' | 'note';
  preview: string;
  subject?: string;
  timestamp: string;
  tabTarget?: string;
}

const BOOKMARKS_BASE_KEY = 'learnco_bookmarked_items';
export const BOOKMARKS_UPDATED_EVENT = 'learnco:bookmarks-updated';

export function getSavedBookmarksStorageKey(userId?: string | null): string {
  const normalized = typeof userId === 'string' ? userId.trim() : '';
  return normalized ? `${BOOKMARKS_BASE_KEY}_${normalized}` : BOOKMARKS_BASE_KEY;
}

export function loadSavedBookmarks(userId?: string | null): SavedBookmarkItem[] {
  try {
    const raw = localStorage.getItem(getSavedBookmarksStorageKey(userId));
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

export function saveSavedBookmarks(
  userId: string | null | undefined,
  items: SavedBookmarkItem[]
): void {
  try {
    localStorage.setItem(getSavedBookmarksStorageKey(userId), JSON.stringify(items));
    if (typeof window !== 'undefined') {
      window.dispatchEvent(new CustomEvent(BOOKMARKS_UPDATED_EVENT));
    }
  } catch {
    // Ignore storage quota/availability errors
  }
}

export function toggleSavedBookmark(
  userId: string | null | undefined,
  item: Omit<SavedBookmarkItem, 'timestamp'>
): { items: SavedBookmarkItem[]; isBookmarked: boolean } {
  const current = loadSavedBookmarks(userId);
  const exists = current.some((entry) => entry.id === item.id);
  const next = exists
    ? current.filter((entry) => entry.id !== item.id)
    : [{ ...item, timestamp: new Date().toISOString() }, ...current];
  saveSavedBookmarks(userId, next);
  return { items: next, isBookmarked: !exists };
}

export function removeSavedBookmark(
  userId: string | null | undefined,
  id: string
): SavedBookmarkItem[] {
  const next = loadSavedBookmarks(userId).filter((entry) => entry.id !== id);
  saveSavedBookmarks(userId, next);
  return next;
}
