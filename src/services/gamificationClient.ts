import { buildApiHeaders } from '../utils/csrf';
import type {
  ChallengeMissionItem,
  GamificationBadgeStatus,
  UnlockableAvatar,
  UnlockableTheme,
  UserGamification,
  UserGamificationExtras,
  XPTransaction,
} from '../types/auth';
import type { QuestionBankItem } from '../types/curriculum';

export interface GamificationSummaryResponse {
  success: boolean;
  gamification: UserGamification;
  extras: UserGamificationExtras;
  badges: GamificationBadgeStatus[];
  missions: ChallengeMissionItem[];
  avatars: UnlockableAvatar[];
  themes: UnlockableTheme[];
  mysteryChallenge: {
    date: string;
    completedToday: boolean;
    bonusXp: number;
    title: string;
    description: string;
  };
  recentRewards: XPTransaction[];
}

export const GamificationClient = {
  async getSummary(): Promise<GamificationSummaryResponse> {
    const res = await fetch('/api/gamification/summary', { credentials: 'include' });
    const data = await res.json().catch(() => ({}));
    if (!res.ok) throw new Error(data?.error || 'Failed to load gamification summary');
    return data as GamificationSummaryResponse;
  },

  async claimMission(missionId: string) {
    const res = await fetch('/api/gamification/claim-mission', {
      method: 'POST',
      headers: buildApiHeaders(),
      credentials: 'include',
      body: JSON.stringify({ missionId }),
    });
    const data = await res.json().catch(() => ({}));
    if (!res.ok) throw new Error(data?.error || 'Failed to claim mission');
    return data as {
      success: boolean;
      awarded: number;
      xp: number;
      level: number;
      summary: GamificationSummaryResponse;
    };
  },

  async selectAvatar(avatarId: string) {
    const res = await fetch('/api/gamification/select-avatar', {
      method: 'POST',
      headers: buildApiHeaders(),
      credentials: 'include',
      body: JSON.stringify({ avatarId }),
    });
    const data = await res.json().catch(() => ({}));
    if (!res.ok) throw new Error(data?.error || 'Failed to select avatar');
    return data;
  },

  async selectTheme(themeId: string) {
    const res = await fetch('/api/gamification/select-theme', {
      method: 'POST',
      headers: buildApiHeaders(),
      credentials: 'include',
      body: JSON.stringify({ themeId }),
    });
    const data = await res.json().catch(() => ({}));
    if (!res.ok) throw new Error(data?.error || 'Failed to select theme');
    return data;
  },

  async startMysteryChallenge() {
    const res = await fetch('/api/gamification/mystery-challenge/start', {
      method: 'POST',
      headers: buildApiHeaders(),
      credentials: 'include',
      body: JSON.stringify({}),
    });
    const data = await res.json().catch(() => ({}));
    if (!res.ok) throw new Error(data?.error || 'Failed to start mystery challenge');
    return data as {
      success: boolean;
      challengeId: string;
      date: string;
      timeLimitSeconds: number;
      questions: Omit<QuestionBankItem, 'correctAnswer' | 'explanation' | 'stepByStepSolution'>[];
    };
  },

  async submitMysteryChallenge(challengeId: string, answers: Record<string, any>) {
    const res = await fetch('/api/gamification/mystery-challenge/submit', {
      method: 'POST',
      headers: buildApiHeaders(),
      credentials: 'include',
      body: JSON.stringify({ challengeId, answers }),
    });
    const data = await res.json().catch(() => ({}));
    if (!res.ok) throw new Error(data?.error || 'Failed to submit mystery challenge');
    return data;
  },

  async startSurvival(subjectId?: string) {
    const res = await fetch('/api/gamification/survival/start', {
      method: 'POST',
      headers: buildApiHeaders(),
      credentials: 'include',
      body: JSON.stringify({ subjectId }),
    });
    const data = await res.json().catch(() => ({}));
    if (!res.ok) throw new Error(data?.error || 'Failed to start survival run');
    return data as { success: boolean; runId: string; questions: QuestionBankItem[] };
  },

  async completeSurvival(runId: string, submissions: Array<{ questionId: string; selectedAnswer: any }>) {
    const res = await fetch('/api/gamification/survival/complete', {
      method: 'POST',
      headers: buildApiHeaders(),
      credentials: 'include',
      body: JSON.stringify({ runId, submissions }),
    });
    const data = await res.json().catch(() => ({}));
    if (!res.ok) throw new Error(data?.error || 'Failed to complete survival run');
    return data as {
      success: boolean;
      verifiedStreak: number;
      bestStreak: number;
      isNewBest: boolean;
      xpAwarded: number;
      xp: number;
      level: number;
    };
  },

  async completeChapterBoss(chapterId: string, submissions: Array<{ questionId: string; selectedAnswer: any }>) {
    const res = await fetch('/api/gamification/boss/complete', {
      method: 'POST',
      headers: buildApiHeaders(),
      credentials: 'include',
      body: JSON.stringify({ chapterId, submissions }),
    });
    const data = await res.json().catch(() => ({}));
    if (!res.ok) throw new Error(data?.error || 'Failed to submit Chapter Boss Battle');
    return data as {
      success: boolean;
      chapterId: string;
      defeated: boolean;
      correct: number;
      total: number;
      accuracy: number;
      xpAwarded: number;
      xp: number;
      level: number;
    };
  },
};
