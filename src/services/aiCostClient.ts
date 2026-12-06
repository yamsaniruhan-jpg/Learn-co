import { buildApiHeaders } from '../utils/csrf';
import type {
  AdminAiCostDashboard,
  AiCostConfigState,
  AiFeatureKey,
  AiUserCreditsSummary,
} from '../types/aiCost';

export interface UserCreditsResponse {
  success: boolean;
  credits: AiUserCreditsSummary;
  operations: Partial<Record<AiFeatureKey, number>>;
}

export const AiCostClient = {
  async getMyAiCredits(): Promise<UserCreditsResponse> {
    const res = await fetch('/api/ai/credits', {
      credentials: 'include',
    });
    const data = await res.json().catch(() => ({}));
    if (!res.ok) {
      throw new Error(data?.error || 'Failed to load AI credits');
    }
    return data as UserCreditsResponse;
  },

  async getAdminAiCosts(days = 30): Promise<AdminAiCostDashboard> {
    const res = await fetch(`/api/admin/ai/costs?days=${encodeURIComponent(days)}`, {
      credentials: 'include',
    });
    const data = await res.json().catch(() => ({}));
    if (!res.ok) {
      throw new Error(data?.error || 'Failed to load AI cost dashboard');
    }
    return data.dashboard as AdminAiCostDashboard;
  },

  async updateAdminAiConfig(patch: Partial<AiCostConfigState>): Promise<AiCostConfigState> {
    const res = await fetch('/api/admin/ai/config', {
      method: 'PUT',
      headers: buildApiHeaders(),
      credentials: 'include',
      body: JSON.stringify(patch),
    });
    const data = await res.json().catch(() => ({}));
    if (!res.ok) {
      throw new Error(data?.error || 'Failed to update AI configuration');
    }
    return data.config as AiCostConfigState;
  },

  async adjustUserAiCredits(params: {
    targetUserId: string;
    amount: number;
    reason?: string;
    idempotencyKey?: string;
  }): Promise<{ account: any; transaction: any }> {
    const res = await fetch('/api/admin/ai/credits/adjust', {
      method: 'POST',
      headers: buildApiHeaders(),
      credentials: 'include',
      body: JSON.stringify(params),
    });
    const data = await res.json().catch(() => ({}));
    if (!res.ok) {
      throw new Error(data?.error || 'Failed to adjust AI credits');
    }
    return data;
  },

  async clearAdminAiCache(): Promise<{ clearedPersistent: number; clearedCopilot: number }> {
    const res = await fetch('/api/admin/ai/cache/clear', {
      method: 'POST',
      headers: buildApiHeaders(),
      credentials: 'include',
      body: JSON.stringify({}),
    });
    const data = await res.json().catch(() => ({}));
    if (!res.ok) {
      throw new Error(data?.error || 'Failed to clear AI cache');
    }
    return data;
  },

  async generateAdminQuestionBatch(params: {
    subject: string;
    chapter?: string;
    topic: string;
    difficulty: 'easy' | 'medium' | 'hard';
    questionType: 'multiple_choice' | 'true_false' | 'fill_in_blank' | 'match';
    count: number;
  }): Promise<{ storedCount: number; bankStats: { curatedCount: number; generatedCount: number; totalCount: number } }> {
    const res = await fetch('/api/admin/ai/question-bank/batch', {
      method: 'POST',
      headers: buildApiHeaders(),
      credentials: 'include',
      body: JSON.stringify(params),
    });
    const data = await res.json().catch(() => ({}));
    if (!res.ok) {
      throw new Error(data?.error || 'Failed to generate Question Bank batch');
    }
    return data;
  },
};
