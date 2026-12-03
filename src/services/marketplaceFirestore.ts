import { doc, getDoc, getDocs, collection } from 'firebase/firestore';
import { auth, db, isFirebaseConfigured, handleFirestoreError, OperationType } from './firebaseClient';
import { AuthClient } from './authClient';
import { hasMatchingFirebaseIdentity } from './clientFirestoreSync';

export interface MarketplaceCourseProgress {
  courseId: string;
  completedLessonIds: string[];
  quizResults: Record<string, { selectedIndex: number; correct: boolean; answeredAt: string }>;
  completionPercent: number;
  updatedAt: string;
}

function getAuthenticatedUid(): string | null {
  const local = AuthClient.getCurrentUser();
  const firebaseUser = auth?.currentUser;
  if (!AuthClient.getSessionId() || !local?.id || !firebaseUser?.emailVerified ||
      !hasMatchingFirebaseIdentity(firebaseUser.email, local.email)) return null;
  return firebaseUser.uid;
}

/**
 * Read the caller's server-owned progress mirror. Writes are intentionally
 * absent: the server verifies lessons/quizzes and persists progress itself.
 */
export async function fetchCourseProgressFromFirestore(): Promise<Record<string, MarketplaceCourseProgress>> {
  if (!isFirebaseConfigured() || !db) return {};
  const uid = getAuthenticatedUid();
  if (!uid) return {};

  const path = `users/${uid}/progress`;
  try {
    const snap = await getDocs(collection(db, 'users', uid, 'progress'));
    if (getAuthenticatedUid() !== uid) return {};
    const out: Record<string, MarketplaceCourseProgress> = {};
    snap.docs.forEach((d) => {
      const data = d.data() || {};
      if (Array.isArray(data.completedLessonIds)) {
        out[d.id] = {
          courseId: d.id,
          completedLessonIds: data.completedLessonIds,
          quizResults: (data.quizResults as MarketplaceCourseProgress['quizResults']) || {},
          completionPercent: Number(data.completionPercent || 0),
          updatedAt: String(data.updatedAt || new Date().toISOString()),
        };
      }
    });
    return out;
  } catch (error) {
    try {
      handleFirestoreError(error, OperationType.LIST, path);
    } catch {
      return {};
    }
  }
}

/** Marketplace publication is server-only; the browser cannot forge a listing. */
export async function syncPublishedCourseToFirestore(_course: Record<string, any>): Promise<boolean> {
  return false;
}

export async function fetchPublishedCoursesFromFirestore(): Promise<Record<string, any>[]> {
  if (!isFirebaseConfigured() || !db) return [];
  const path = 'marketplace';
  try {
    const snap = await getDocs(collection(db, 'marketplace'));
    const rows: Record<string, any>[] = snap.docs.map((d) => ({
      ...(d.data() as Record<string, any>),
      id: d.id,
    }));
    return rows.filter((c) => c.status === 'published');
  } catch (error) {
    try {
      handleFirestoreError(error, OperationType.LIST, path);
    } catch {
      return [];
    }
    return [];
  }
}

export async function fetchSingleCourseProgressFromFirestore(
  courseId: string
): Promise<MarketplaceCourseProgress | null> {
  if (!isFirebaseConfigured() || !db) return null;
  const uid = getAuthenticatedUid();
  if (!uid || !/^[A-Za-z0-9_-]{1,128}$/.test(courseId)) return null;

  const path = `users/${uid}/progress/${courseId}`;
  try {
    const snap = await getDoc(doc(db, 'users', uid, 'progress', courseId));
    if (getAuthenticatedUid() !== uid || !snap.exists()) return null;
    const data = snap.data() || {};
    return {
      courseId,
      completedLessonIds: Array.isArray(data.completedLessonIds) ? data.completedLessonIds : [],
      quizResults: (data.quizResults as MarketplaceCourseProgress['quizResults']) || {},
      completionPercent: Number(data.completionPercent || 0),
      updatedAt: String(data.updatedAt || new Date().toISOString()),
    };
  } catch {
    return null;
  }
}
