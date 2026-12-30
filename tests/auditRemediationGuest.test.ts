// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { LearningClient } from '../src/services/learningClient';

describe('Audit remediation: guest-mode API guards in LearningClient', () => {
  beforeEach(() => {
    localStorage.clear();
    sessionStorage.clear();
  });

  afterEach(() => {
    vi.restoreAllMocks();
    vi.unstubAllGlobals();
  });

  it('getRecommendations returns [] without firing a fetch when signed out', async () => {
    const fetchSpy = vi.fn(async () => {
      throw new Error('network must not be called in guest mode');
    });
    vi.stubGlobal('fetch', fetchSpy);

    const result = await LearningClient.getRecommendations();
    expect(result).toEqual([]);
    expect(fetchSpy).not.toHaveBeenCalled();
  });

  it('getWeakTopics returns [] without firing a fetch when signed out', async () => {
    const fetchSpy = vi.fn(async () => {
      throw new Error('network must not be called in guest mode');
    });
    vi.stubGlobal('fetch', fetchSpy);

    const result = await LearningClient.getWeakTopics();
    expect(result).toEqual([]);
    expect(fetchSpy).not.toHaveBeenCalled();
  });
});
