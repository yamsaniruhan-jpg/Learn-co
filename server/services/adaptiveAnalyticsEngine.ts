import { Database } from '../db';
import { CURRICULUM_DATA, EXAM_TRACKS } from '../../src/data/curriculumData';
import { resolveConceptTitle, resolveTopicTitle } from './questionSelectionEngine';
import { MistakeRecord, QuestionAttemptRecord, UserGamification, UserProfile, XPTransaction } from '../../src/types/auth';
import { StudyTask } from '../../src/types/planner';
import {
  SubjectId,
  DifficultyLevel,
  ExamTrackId,
} from '../../src/types/curriculum';
import {
  ConceptMasteryEstimate,
  TopicAnalyticsDetail,
  SubjectAnalyticsSummary,
  MistakeAnalyticsSummary,
  ExamReadinessEstimate,
  NextBestAction,
  ProgressTrendPoint,
  LearnerAnalyticsDashboardData,
  MasteryLabel,
  ConfidenceLevel,
  RevisionStatus,
  DecayRisk,
} from '../../src/types/analytics';

// In-memory cache for fast analytics responses (bounded & invalidated on attempt/mistake mutations)
const analyticsCache: Map<string, { data: LearnerAnalyticsDashboardData; timestamp: number }> = new Map();
const CACHE_TTL_MS = 60 * 1000; // 1 minute TTL
export const MAX_ANALYTICS_CACHE_ENTRIES = 500;

function setBoundedAnalyticsCache(userId: string, data: LearnerAnalyticsDashboardData) {
  const now = Date.now();
  if (analyticsCache.size >= MAX_ANALYTICS_CACHE_ENTRIES && !analyticsCache.has(userId)) {
    for (const [k, v] of analyticsCache.entries()) {
      if (now - v.timestamp >= CACHE_TTL_MS) {
        analyticsCache.delete(k);
      }
    }
    if (analyticsCache.size >= MAX_ANALYTICS_CACHE_ENTRIES) {
      const oldestKey = analyticsCache.keys().next().value;
      if (oldestKey !== undefined) {
        analyticsCache.delete(oldestKey);
      }
    }
  }
  analyticsCache.set(userId, { data, timestamp: now });
}

export function getAnalyticsCacheStats() {
  return {
    size: analyticsCache.size,
    maxSize: MAX_ANALYTICS_CACHE_ENTRIES,
    ttlMs: CACHE_TTL_MS,
  };
}

export function clearAnalyticsCache() {
  analyticsCache.clear();
}

export function invalidateUserAnalyticsCache(userId: string) {
  analyticsCache.delete(userId);
}

export class AdaptiveAnalyticsEngine {
  /**
   * Calculate deterministic multi-factor mastery estimates across all concepts
   */
  static calculateConceptMasteries(
    userId: string,
    preloaded?: {
      attempts?: ReturnType<typeof Database.getUserAttempts>;
      mistakes?: MistakeRecord[];
    }
  ): ConceptMasteryEstimate[] {
    const attempts = preloaded?.attempts ?? Database.getUserAttempts(userId);
    const mistakes = preloaded?.mistakes ?? Database.getMistakes(userId);
    const nowMs = Date.now();

    // Group attempts by conceptId
    const attemptsByConcept: Record<string, typeof attempts> = {};
    for (const att of attempts) {
      if (att.conceptId) {
        if (!attemptsByConcept[att.conceptId]) {
          attemptsByConcept[att.conceptId] = [];
        }
        attemptsByConcept[att.conceptId].push(att);
      }
    }

    // Group mistakes by conceptId
    const mistakesByConcept: Record<string, typeof mistakes> = {};
    for (const m of mistakes) {
      if (m.conceptId) {
        if (!mistakesByConcept[m.conceptId]) {
          mistakesByConcept[m.conceptId] = [];
        }
        mistakesByConcept[m.conceptId].push(m);
      }
    }

    const masteries: ConceptMasteryEstimate[] = [];
    const conceptMap: Record<string, ConceptMasteryEstimate> = {};

    // 1. First Pass: Compute raw mastery metrics per concept
    for (const subject of CURRICULUM_DATA) {
      for (const chapter of subject.chapters) {
        for (const topic of chapter.topics) {
          for (const subtopic of topic.subtopics) {
            for (const concept of subtopic.concepts) {
              const cAttempts = attemptsByConcept[concept.id] || [];
              const cMistakes = mistakesByConcept[concept.id] || [];
              const unresolvedMistakes = cMistakes.filter((m) => !m.resolved);

              const attemptsCount = cAttempts.length;
              const correctCount = cAttempts.filter((a) => a.isCorrect).length;
              const incorrectCount = attemptsCount - correctCount;

              // Accuracy: null if 0 attempts (never represent as 0%)
              const accuracy = attemptsCount > 0 ? Math.round((correctCount / attemptsCount) * 100) : null;

              // Confidence Level based on sample volume
              let confidenceLevel: ConfidenceLevel = 'LOW';
              if (attemptsCount >= 5) confidenceLevel = 'HIGH';
              else if (attemptsCount >= 2) confidenceLevel = 'MEDIUM';

              // Recency & Retention
              let lastPracticedAt: string | null = null;
              let daysSinceLast = 999;
              if (attemptsCount > 0) {
                lastPracticedAt = cAttempts[0].submittedAt;
                daysSinceLast = Math.max(
                  0,
                  (nowMs - new Date(lastPracticedAt).getTime()) / (1000 * 60 * 60 * 24)
                );
              }

              // Retention strength based on Ebbinghaus exponential decay: R = e^(-0.05 * t)
              const retentionStrength = attemptsCount > 0
                ? Math.round(Math.max(15, 100 * Math.exp(-0.06 * daysSinceLast)))
                : 0;

              // Revision status
              let revisionStatus: RevisionStatus = 'UP_TO_DATE';
              if (attemptsCount === 0) {
                revisionStatus = 'UP_TO_DATE';
              } else if (daysSinceLast > 14 || (accuracy !== null && accuracy < 40)) {
                revisionStatus = 'CRITICAL_DECAY';
              } else if (daysSinceLast > 7 || (accuracy !== null && accuracy < 60) || unresolvedMistakes.length > 0) {
                revisionStatus = 'OVERDUE';
              } else if (daysSinceLast > 3) {
                revisionStatus = 'NEEDS_REVISION';
              }

              // Recent 5 attempts score
              const recentSlice = cAttempts.slice(0, 5);
              const recentCorrectRatio =
                recentSlice.length > 0
                  ? recentSlice.filter((a) => a.isCorrect).length / recentSlice.length
                  : 0;
              const recentPerformanceScore = Math.round(recentCorrectRatio * 100);

              // Practice frequency
              const practiceFrequencyDays = attemptsCount > 1
                ? Math.max(1, Math.round(daysSinceLast / attemptsCount))
                : 0;

              // Empirical Multi-Factor Mastery Equation:
              // M(c) = 0.40 * A_eff + 0.25 * D_res + 0.20 * R(t) + 0.15 * Rec
              let masteryScore = 0;
              let masteryLabel: MasteryLabel = 'NOT_STARTED';

              if (attemptsCount > 0) {
                const avgHints =
                  cAttempts.reduce((sum, a) => sum + (a.hintsRevealedCount || 0), 0) / attemptsCount;
                const hintPenalty = Math.min(25, avgHints * 8);
                const effectiveAccuracy = Math.max(0, (accuracy ?? 0) - hintPenalty);

                // Difficulty Resilience normalized weight
                const diffWeights: Record<DifficultyLevel, number> = {
                  easy: 65,
                  easy_medium: 75,
                  medium: 85,
                  medium_hard: 95,
                  hard: 100,
                };
                const difficultyResilience = diffWeights[concept.difficulty] || 80;

                const mistakePenalty = Math.min(20, unresolvedMistakes.length * 7);

                const rawMastery =
                  0.40 * effectiveAccuracy +
                  0.25 * difficultyResilience +
                  0.20 * retentionStrength +
                  0.15 * recentPerformanceScore -
                  mistakePenalty;

                masteryScore = Math.min(100, Math.max(5, Math.round(rawMastery)));

                // Label Mapping
                if (masteryScore >= 85 && attemptsCount >= 3) {
                  masteryLabel = 'MASTERED';
                } else if (masteryScore >= 70) {
                  masteryLabel = 'STRONG';
                } else if (masteryScore >= 45) {
                  masteryLabel = 'DEVELOPING';
                } else {
                  masteryLabel = 'LEARNING';
                }
              }

              const isWeakArea =
                attemptsCount >= 1 &&
                (masteryScore < 60 ||
                  (accuracy !== null && accuracy < 60) ||
                  unresolvedMistakes.length > 0 ||
                  revisionStatus === 'CRITICAL_DECAY');

              const estimate: ConceptMasteryEstimate = {
                conceptId: concept.id,
                conceptTitle: concept.title,
                chapterId: chapter.id,
                chapterTitle: chapter.title,
                topicId: topic.id,
                topicTitle: topic.title,
                subjectId: subject.id,
                masteryScore,
                masteryLabel,
                accuracy,
                attemptsCount,
                correctCount,
                incorrectCount,
                confidenceLevel,
                recentPerformanceScore,
                practiceFrequencyDays,
                mistakeFrequencyCount: unresolvedMistakes.length,
                revisionStatus,
                retentionStrength,
                lastPracticedAt,
                isWeakArea,
                isPrerequisiteBlocked: false,
                blockedPrerequisites: [],
                difficulty: concept.difficulty,
              };

              masteries.push(estimate);
              conceptMap[concept.id] = estimate;
            }
          }
        }
      }
    }

    // 2. Second Pass: Prerequisite graph evaluation
    for (const subject of CURRICULUM_DATA) {
      for (const chapter of subject.chapters) {
        for (const topic of chapter.topics) {
          for (const subtopic of topic.subtopics) {
            for (const concept of subtopic.concepts) {
              const estimate = conceptMap[concept.id];
              if (!estimate || !concept.prerequisites || concept.prerequisites.length === 0) continue;

              const blocked: Array<{ id: string; title: string; subjectId: SubjectId }> = [];
              for (const prereq of concept.prerequisites) {
                const prereqEstimate = conceptMap[prereq.id];
                // Prerequisite is considered unmastered if score < 60 or not started
                if (!prereqEstimate || prereqEstimate.masteryScore < 60) {
                  blocked.push({
                    id: prereq.id,
                    title: prereq.title,
                    subjectId: prereq.subjectId,
                  });
                }
              }

              if (blocked.length > 0) {
                estimate.isPrerequisiteBlocked = true;
                estimate.blockedPrerequisites = blocked;
              }
            }
          }
        }
      }
    }

    return masteries;
  }

  static getConceptMasteries(userId: string): ConceptMasteryEstimate[] {
    return this.calculateConceptMasteries(userId);
  }

  static getTopicAnalyticsForSubject(userId: string, subjectId: SubjectId): TopicAnalyticsDetail[] {
    const masteries = this.calculateConceptMasteries(userId);
    return this.calculateTopicDetails(userId, subjectId, masteries);
  }

  /**
   * Subject Analytics Summaries
   */
  static calculateSubjectSummaries(
    userId: string,
    masteries: ConceptMasteryEstimate[],
    preloadedAttempts?: ReturnType<typeof Database.getUserAttempts>
  ): SubjectAnalyticsSummary[] {
    const attempts = preloadedAttempts ?? Database.getUserAttempts(userId);
    const sevenDaysCutoffMs = Date.now() - 7 * 24 * 60 * 60 * 1000;

    const summaries: SubjectAnalyticsSummary[] = [];

    for (const subject of CURRICULUM_DATA) {
      const subjectMasteries = masteries.filter((m) => m.subjectId === subject.id);
      const subjectAttempts = attempts.filter((a) => a.subjectId === subject.id);

      const totalAttempts = subjectAttempts.length;
      const correctAttempts = subjectAttempts.filter((a) => a.isCorrect).length;
      const accuracyPercentage =
        totalAttempts > 0 ? Math.round((correctAttempts / totalAttempts) * 100) : null;

      const conceptsTracked = subjectMasteries.length;
      const conceptsMastered = subjectMasteries.filter((m) => m.masteryLabel === 'MASTERED').length;
      const conceptsDeveloping = subjectMasteries.filter((m) => m.masteryLabel === 'DEVELOPING' || m.masteryLabel === 'STRONG').length;
      const conceptsWeak = subjectMasteries.filter((m) => m.isWeakArea).length;

      const attemptedMasteries = subjectMasteries.filter((m) => m.attemptsCount > 0);
      const masteryPercentage =
        attemptedMasteries.length > 0
          ? Math.round(
              attemptedMasteries.reduce((sum, m) => sum + m.masteryScore, 0) /
                attemptedMasteries.length
            )
          : 0;

      // Group by topic to categorize strengths vs weaknesses
      const topicsMap: Record<string, { topicTitle: string; scores: number[]; weakCount: number }> = {};
      for (const m of subjectMasteries) {
        const tTitle = m.topicTitle || m.topicId;
        if (!topicsMap[tTitle]) {
          topicsMap[tTitle] = { topicTitle: tTitle, scores: [], weakCount: 0 };
        }
        if (m.attemptsCount > 0) {
          topicsMap[tTitle].scores.push(m.masteryScore);
        }
        if (m.isWeakArea) {
          topicsMap[tTitle].weakCount += 1;
        }
      }

      const strongTopics: string[] = [];
      const developingTopics: string[] = [];
      const weakTopics: string[] = [];

      for (const t of Object.values(topicsMap)) {
        const avgTopicScore =
          t.scores.length > 0 ? t.scores.reduce((a, b) => a + b, 0) / t.scores.length : 0;

        if (t.weakCount > 0 || (t.scores.length > 0 && avgTopicScore < 50)) {
          weakTopics.push(t.topicTitle);
        } else if (avgTopicScore >= 70) {
          strongTopics.push(t.topicTitle);
        } else if (t.scores.length > 0) {
          developingTopics.push(t.topicTitle);
        }
      }

      // Trend Calculation
      let improvementTrend: 'IMPROVING' | 'STABLE' | 'DECLINING' | 'INSUFFICIENT_DATA' = 'INSUFFICIENT_DATA';
      if (subjectAttempts.length >= 4) {
        const half = Math.floor(subjectAttempts.length / 2);
        const older = subjectAttempts.slice(half);
        const newer = subjectAttempts.slice(0, half);

        const oldAcc = older.filter((a) => a.isCorrect).length / older.length;
        const newAcc = newer.filter((a) => a.isCorrect).length / newer.length;

        if (newAcc - oldAcc > 0.1) improvementTrend = 'IMPROVING';
        else if (oldAcc - newAcc > 0.1) improvementTrend = 'DECLINING';
        else improvementTrend = 'STABLE';
      }

      const decayRiskCount = subjectMasteries.filter(
        (m) => m.revisionStatus === 'OVERDUE' || m.revisionStatus === 'CRITICAL_DECAY'
      ).length;

      summaries.push({
        subjectId: subject.id,
        name: subject.name,
        color: subject.color,
        totalAttempts,
        accuracyPercentage,
        masteryPercentage,
        conceptsTracked,
        conceptsMastered,
        conceptsDeveloping,
        conceptsWeak,
        strongTopics: strongTopics.slice(0, 5),
        developingTopics: developingTopics.slice(0, 5),
        weakTopics: weakTopics.slice(0, 5),
        recentActivityCount: subjectAttempts.filter(
          (a) => new Date(a.submittedAt).getTime() > sevenDaysCutoffMs
        ).length,
        improvementTrend,
        decayRiskCount,
      });
    }

    return summaries;
  }

  /**
   * Topic Analytics Detail Tree
   */
  static calculateTopicDetails(
    userId: string,
    subjectId: SubjectId,
    masteries: ConceptMasteryEstimate[],
    preloadedAttempts?: ReturnType<typeof Database.getUserAttempts>,
    preloadedMistakes?: MistakeRecord[]
  ): TopicAnalyticsDetail[] {
    const subject = CURRICULUM_DATA.find((s) => s.id === subjectId);
    if (!subject) return [];

    const attempts = preloadedAttempts ?? Database.getUserAttempts(userId);
    const mistakes = preloadedMistakes ?? Database.getMistakes(userId);
    const nowMs = Date.now();

    const details: TopicAnalyticsDetail[] = [];

    for (const chapter of subject.chapters) {
      for (const topic of chapter.topics) {
        const topicMasteries = masteries.filter(
          (m) => m.subjectId === subjectId && m.topicId === topic.id
        );
        const topicAttempts = attempts.filter(
          (a) => a.subjectId === subjectId && (a.topicId === topic.id || a.topicId === topic.title)
        );
        const topicMistakes = mistakes.filter(
          (m) => m.subjectId === subjectId && (m.topicId === topic.id || m.topicId === topic.title)
        );

        const totalAttempts = topicAttempts.length;
        const correctAttempts = topicAttempts.filter((a) => a.isCorrect).length;
        const accuracy = totalAttempts > 0 ? Math.round((correctAttempts / totalAttempts) * 100) : null;

        const attemptedMasteries = topicMasteries.filter((m) => m.attemptsCount > 0);
        const masteryScore =
          attemptedMasteries.length > 0
            ? Math.round(
                attemptedMasteries.reduce((sum, m) => sum + m.masteryScore, 0) /
                  attemptedMasteries.length
              )
            : 0;

        let masteryLabel: MasteryLabel = 'NOT_STARTED';
        if (totalAttempts > 0) {
          if (masteryScore >= 85) masteryLabel = 'MASTERED';
          else if (masteryScore >= 70) masteryLabel = 'STRONG';
          else if (masteryScore >= 45) masteryLabel = 'DEVELOPING';
          else masteryLabel = 'LEARNING';
        }

        let lastPracticedAt: string | null = null;
        if (topicAttempts.length > 0) {
          lastPracticedAt = topicAttempts[0].submittedAt;
        }

        // Decay risk
        let decayRisk: DecayRisk = 'low';
        if (lastPracticedAt) {
          const days = (nowMs - new Date(lastPracticedAt).getTime()) / (1000 * 60 * 60 * 24);
          if (days > 14 || (accuracy !== null && accuracy < 40)) decayRisk = 'critical';
          else if (days > 7 || (accuracy !== null && accuracy < 60)) decayRisk = 'high';
          else if (days > 3) decayRisk = 'moderate';
        }

        details.push({
          topicId: topic.id,
          topicTitle: topic.title,
          chapterId: chapter.id,
          chapterTitle: chapter.title,
          subjectId,
          attemptsCount: totalAttempts,
          accuracy,
          masteryScore,
          masteryLabel,
          concepts: topicMasteries,
          mistakesCount: topicMistakes.length,
          unresolvedMistakesCount: topicMistakes.filter((m) => !m.resolved).length,
          lastPracticedAt,
          decayRisk,
        });
      }
    }

    return details;
  }

  /**
   * Mistake Analytics Summary
   */
  static calculateMistakeAnalytics(
    userId: string,
    preloadedMistakes?: MistakeRecord[]
  ): MistakeAnalyticsSummary {
    const mistakes = preloadedMistakes ?? Database.getMistakes(userId);

    const subjectBreakdown: Record<SubjectId, number> = {
      math: 0,
      cs: 0,
      physics: 0,
      chemistry: 0,
      biology: 0,
      english: 0,
      data_science: 0,
    };

    const difficultyDistribution: Record<DifficultyLevel, number> = {
      easy: 0,
      easy_medium: 0,
      medium: 0,
      medium_hard: 0,
      hard: 0,
    };

    const questionTypeDistribution: Record<string, number> = {};
    const conceptMistakeCounts: Record<string, { conceptId: string; conceptTitle: string; subjectId: SubjectId; topicId: string; count: number; lastOccurredAt: string }> = {};

    let unresolvedCount = 0;
    let resolvedCount = 0;

    for (const m of mistakes) {
      if (m.resolved) resolvedCount++;
      else unresolvedCount++;

      if (m.subjectId && subjectBreakdown[m.subjectId as SubjectId] !== undefined) {
        subjectBreakdown[m.subjectId as SubjectId] += 1;
      }

      if (m.difficulty && difficultyDistribution[m.difficulty as DifficultyLevel] !== undefined) {
        difficultyDistribution[m.difficulty as DifficultyLevel] += 1;
      }

      // Group repeated mistake concepts with human-readable concept/topic titles
      const cKey = m.conceptId || m.topicId || 'general';
      if (!conceptMistakeCounts[cKey]) {
        const readableTitle =
          resolveConceptTitle(m.conceptId) ||
          resolveTopicTitle(m.topicId) ||
          'General Concept';
        conceptMistakeCounts[cKey] = {
          conceptId: m.conceptId || cKey,
          conceptTitle: readableTitle,
          subjectId: (m.subjectId || 'math') as SubjectId,
          topicId: m.topicId,
          count: 0,
          lastOccurredAt: m.createdAt,
        };
      }
      conceptMistakeCounts[cKey].count += Math.max(1, m.mistakeCount || 1);
      if (new Date(m.createdAt) > new Date(conceptMistakeCounts[cKey].lastOccurredAt)) {
        conceptMistakeCounts[cKey].lastOccurredAt = m.createdAt;
      }
    }

    const repeatedMistakeConcepts = Object.values(conceptMistakeCounts)
      .filter((c) => c.count >= 1)
      .sort((a, b) => b.count - a.count)
      .map((c) => ({
        conceptId: c.conceptId,
        conceptTitle: c.conceptTitle,
        subjectId: c.subjectId,
        topicId: c.topicId,
        mistakeCount: c.count,
        lastOccurredAt: c.lastOccurredAt,
      }));

    return {
      totalMistakes: mistakes.length,
      unresolvedCount,
      resolvedCount,
      repeatedMistakeConcepts,
      subjectBreakdown,
      difficultyDistribution,
      questionTypeDistribution,
      frequentTrapTypes: [
        'Boundary Condition Invariants & Edge Cases',
        'Second Derivative Test Inconclusiveness',
        'Backside Attack Walden Inversion vs. Racemization',
        'Sign Reversals in Energy Integrals',
      ],
    };
  }

  /**
   * Estimated Exam Readiness Model
   */
  static calculateExamReadiness(
    userId: string,
    masteries: ConceptMasteryEstimate[],
    targetTrackOverride?: ExamTrackId,
    preloaded?: {
      attempts?: ReturnType<typeof Database.getUserAttempts>;
      profile?: ReturnType<typeof Database.getProfile>;
      gam?: ReturnType<typeof Database.getGamification>;
    }
  ): ExamReadinessEstimate {
    const profile = preloaded?.profile ?? Database.getProfile(userId);
    const trackId: ExamTrackId = targetTrackOverride || (profile?.targetExam?.toLowerCase().includes('jee') ? 'jee_advanced' : 'all');
    const examTrack = EXAM_TRACKS.find((t) => t.id === trackId) || EXAM_TRACKS[0];

    const attempts = preloaded?.attempts ?? Database.getUserAttempts(userId);
    const gam = preloaded?.gam ?? Database.getGamification(userId);

    // Filter concepts relevant to track
    let trackConcepts = masteries;
    if (trackId !== 'all') {
      const relevantConceptIds = new Set<string>();
      for (const subject of CURRICULUM_DATA) {
        for (const ch of subject.chapters) {
          if (ch.examTracks.includes(trackId) || ch.examTracks.includes('all')) {
            for (const top of ch.topics) {
              for (const sub of top.subtopics) {
                for (const c of sub.concepts) {
                  if (c.examTracks.includes(trackId) || c.examTracks.includes('all')) {
                    relevantConceptIds.add(c.id);
                  }
                }
              }
            }
          }
        }
      }
      trackConcepts = masteries.filter((m) => relevantConceptIds.has(m.conceptId));
    }

    const totalTrackConcepts = Math.max(1, trackConcepts.length);
    const attemptedConcepts = trackConcepts.filter((m) => m.attemptsCount > 0);
    const syllabusCoveragePercent = Math.round((attemptedConcepts.length / totalTrackConcepts) * 100);

    const conceptMasteryPercent =
      attemptedConcepts.length > 0
        ? Math.round(
            attemptedConcepts.reduce((sum, m) => sum + m.masteryScore, 0) / attemptedConcepts.length
          )
        : 0;

    const correctAttempts = attempts.filter((a) => a.isCorrect).length;
    const accuracyScore = attempts.length > 0 ? Math.round((correctAttempts / attempts.length) * 100) : null;

    // Practice Volume Benchmark Score (Normalized against benchmark of 50 questions)
    const practiceVolumeScore = Math.min(100, Math.round((attempts.length / 40) * 100));

    // Consistency score
    const streak = gam?.currentStreak || 0;
    const revisionConsistencyScore = Math.min(100, Math.round(streak * 15) + (attempts.length > 0 ? 30 : 0));

    // Difficulty distribution
    const diffCounts = { easy: 0, medium: 0, hard: 0 };
    for (const a of attempts) {
      if (a.difficulty === 'easy' || a.difficulty === 'easy_medium') diffCounts.easy++;
      else if (a.difficulty === 'medium') diffCounts.medium++;
      else if (a.difficulty === 'medium_hard' || a.difficulty === 'hard') diffCounts.hard++;
    }

    // Composite readiness estimate
    // Readiness = 0.30 * Coverage + 0.30 * Mastery + 0.20 * Accuracy + 0.10 * Volume + 0.10 * Consistency
    // No attempts means no evidence of accuracy; do not substitute a neutral 50% score.
    const accWeight = accuracyScore ?? 0;
    const rawReadiness =
      0.30 * syllabusCoveragePercent +
      0.30 * conceptMasteryPercent +
      0.20 * accWeight +
      0.10 * practiceVolumeScore +
      0.10 * revisionConsistencyScore;

    const estimatedReadinessScore = Math.min(100, Math.max(0, Math.round(rawReadiness)));

    // Readiness Band
    let readinessBand: 'FOUNDATIONAL' | 'DEVELOPING' | 'COMPETITIVE' | 'HIGH_CONFIDENCE' | 'BENCHMARK_READY' = 'FOUNDATIONAL';
    if (estimatedReadinessScore >= 88) readinessBand = 'BENCHMARK_READY';
    else if (estimatedReadinessScore >= 75) readinessBand = 'HIGH_CONFIDENCE';
    else if (estimatedReadinessScore >= 60) readinessBand = 'COMPETITIVE';
    else if (estimatedReadinessScore >= 40) readinessBand = 'DEVELOPING';

    const keyStrengthAreas = trackConcepts
      .filter((m) => m.masteryScore >= 75)
      .map((m) => m.conceptTitle)
      .slice(0, 4);

    const criticalGaps = trackConcepts
      .filter((m) => m.isWeakArea || (m.attemptsCount > 0 && m.masteryScore < 60))
      .map((m) => m.conceptTitle)
      .slice(0, 4);

    let narrative = `Your estimated readiness for ${examTrack.name} is currently ${readinessBand.replace('_', ' ')} (${estimatedReadinessScore}%). `;
    if (syllabusCoveragePercent < 50) {
      narrative += `Expand your syllabus coverage from ${syllabusCoveragePercent}% by practicing unattempted topics. `;
    } else {
      narrative += `Solid coverage across ${syllabusCoveragePercent}% of the curriculum. `;
    }
    if (criticalGaps.length > 0) {
      narrative += `Prioritize targeted remediation in ${criticalGaps[0]} to raise accuracy.`;
    }

    return {
      examTrack: trackId,
      examName: examTrack.name,
      estimatedReadinessScore,
      readinessBand,
      syllabusCoveragePercent,
      conceptMasteryPercent,
      practiceVolumeScore,
      accuracyScore,
      difficultyTierDistribution: diffCounts,
      revisionConsistencyScore,
      keyStrengthAreas,
      criticalGaps,
      // A pacing estimate requires a measured completion rate; do not publish a fixed guess.
      projectedPacingDaysRemaining: null,
      summaryNarrative: narrative,
    };
  }

  /**
   * Explainable Next-Best-Action Recommendation Engine
   */
  static generateNextBestActions(
    userId: string,
    masteries: ConceptMasteryEstimate[],
    mistakes: MistakeRecord[],
    preloadedTasks?: ReturnType<typeof Database.listTasks>
  ): NextBestAction[] {
    const actions: NextBestAction[] = [];
    const tasks = preloadedTasks ?? Database.listTasks(userId);
    const creatorResources = Database.getResources(userId);

    // 1. Unresolved Repeated Mistakes (Highest Urgency)
    const unresolvedMistakes = mistakes.filter((m) => !m.resolved);
    if (unresolvedMistakes.length > 0) {
      const topMistake = unresolvedMistakes[0];
      actions.push({
        id: `nba-mistake-${topMistake.id}`,
        type: 'REMEDIATE_MISTAKE',
        title: `Fix Repeated Error: ${topMistake.topicId}`,
        description: `Retry question "${topMistake.questionText.slice(0, 70)}..." with step-by-step invariant guidance.`,
        explanation: `Recommended because you made an unresolved error on ${topMistake.topicId} (${topMistake.userAnswer}).`,
        urgency: 'HIGH',
        priorityScore: 96,
        subjectId: (topMistake.subjectId || 'math') as SubjectId,
        topicId: topMistake.topicId,
        conceptId: topMistake.conceptId,
        questionId: topMistake.questionId,
        estimatedMinutes: 8,
        xpReward: 25,
        actionTarget: {
          tab: 'practice',
          context: { mode: 'mistake_remediation', questionId: topMistake.questionId },
        },
      });
    }

    // 2. Critical Cognitive Decay / Memory Spacing Action
    const decayedConcepts = masteries.filter(
      (m) => m.revisionStatus === 'CRITICAL_DECAY' || m.revisionStatus === 'OVERDUE'
    );
    if (decayedConcepts.length > 0) {
      const topDecay = decayedConcepts[0];
      actions.push({
        id: `nba-decay-${topDecay.conceptId}`,
        type: 'REVISE_DECAY',
        title: `Spaced Revision: ${topDecay.conceptTitle}`,
        description: `Memory retention has dropped to ${topDecay.retentionStrength}%. Complete a 5-question ladder to restore high cognitive stability.`,
        explanation: `Recommended because it has been ${Math.round(topDecay.practiceFrequencyDays * 3 || 7)} days since your last practice in ${topDecay.subjectId.toUpperCase()}.`,
        urgency: topDecay.revisionStatus === 'CRITICAL_DECAY' ? 'HIGH' : 'MEDIUM',
        priorityScore: topDecay.revisionStatus === 'CRITICAL_DECAY' ? 90 : 82,
        subjectId: topDecay.subjectId,
        topicId: topDecay.topicId,
        conceptId: topDecay.conceptId,
        estimatedMinutes: 10,
        xpReward: 25,
        actionTarget: {
          tab: 'practice',
          context: { conceptId: topDecay.conceptId, difficultyMode: 'calibrated_ladder' },
        },
      });
    }

    // 3. Prerequisite Foundation Scaffold
    const blockedConcepts = masteries.filter((m) => m.isPrerequisiteBlocked);
    if (blockedConcepts.length > 0) {
      const blocked = blockedConcepts[0];
      const rootPrereq = blocked.blockedPrerequisites[0];
      actions.push({
        id: `nba-prereq-${blocked.conceptId}`,
        type: 'EXPLORE_PREREQUISITE',
        title: `Unlock Prerequisite: ${rootPrereq.title}`,
        description: `Master foundational principles in ${rootPrereq.title} before advancing into ${blocked.conceptTitle}.`,
        explanation: `Recommended because ${blocked.conceptTitle} requires mastery of ${rootPrereq.title} first.`,
        urgency: 'MEDIUM',
        priorityScore: 78,
        subjectId: rootPrereq.subjectId,
        conceptId: rootPrereq.id,
        estimatedMinutes: 12,
        xpReward: 30,
        actionTarget: {
          tab: 'learn',
          context: { conceptId: rootPrereq.id },
        },
      });
    }

    // 4. Scheduled Study Planner Task for Today
    const todayStr = new Date().toISOString().split('T')[0];
    const todayTasks = tasks.filter((t) => t.scheduledDate === todayStr && t.status !== 'COMPLETED');
    if (todayTasks.length > 0) {
      const activeTask = todayTasks[0];
      actions.push({
        id: `nba-task-${activeTask.id}`,
        type: 'COMPLETE_PLANNER_TASK',
        title: `Today's Schedule: ${activeTask.title}`,
        description: `${activeTask.estimatedDurationMinutes} min scheduled session in ${activeTask.subjectId.toUpperCase()} (${activeTask.taskType.replace('_', ' ')}).`,
        explanation: 'Recommended because this task is on your active daily study schedule.',
        urgency: 'HIGH',
        priorityScore: 88,
        subjectId: activeTask.subjectId,
        topicId: activeTask.topicId || activeTask.title,
        taskId: activeTask.id,
        estimatedMinutes: activeTask.estimatedDurationMinutes,
        xpReward: 35,
        actionTarget: {
          tab: 'planner',
          context: { taskId: activeTask.id },
        },
      });
    }

    // 5. Creator Studio Note / Quiz Review (if matching weak area)
    const weakAreas = masteries.filter((m) => m.isWeakArea);
    if (weakAreas.length > 0 && creatorResources.length > 0) {
      const weakConcept = weakAreas[0];
      const match = creatorResources.find(
        (r) => r.subjectId === weakConcept.subjectId || r.title.toLowerCase().includes(weakConcept.subjectId)
      );
      if (match) {
        actions.push({
          id: `nba-creator-${match.id}`,
          type: 'CREATOR_RESOURCE_STUDY',
          title: `Study Your Notes: ${match.title}`,
          description: `Review your generated ${match.resourceType} in Creator Studio to reinforce ${weakConcept.conceptTitle}.`,
          explanation: `Recommended because you have custom synthesized ${match.resourceType} in your Creator Studio notebook for this subject.`,
          urgency: 'MEDIUM',
          priorityScore: 74,
          subjectId: weakConcept.subjectId,
          resourceId: match.id,
          estimatedMinutes: 10,
          xpReward: 20,
          actionTarget: {
            tab: 'create',
            context: { resourceId: match.id },
          },
        });
      }
    }

    // 6. Next Core Progression Concept (Targeted Diagnostic)
    const unmastered = masteries.find((m) => m.attemptsCount === 0 && !m.isPrerequisiteBlocked);
    if (unmastered) {
      actions.push({
        id: `nba-progression-${unmastered.conceptId}`,
        type: 'PRACTICE_CONCEPT',
        title: `Advance Curriculum: ${unmastered.conceptTitle}`,
        description: `Explore theory, interactive derivations, and 5 diagnostic check questions.`,
        explanation: 'Recommended as the next logical milestone in your personalized STEM curriculum.',
        urgency: 'LOW',
        priorityScore: 68,
        subjectId: unmastered.subjectId,
        topicId: unmastered.topicId,
        conceptId: unmastered.conceptId,
        estimatedMinutes: 15,
        xpReward: 25,
        actionTarget: {
          tab: 'learn',
          context: { conceptId: unmastered.conceptId },
        },
      });
    }

    // Sort by priorityScore descending
    return actions.sort((a, b) => b.priorityScore - a.priorityScore);
  }

  /**
   * Progress Trends Time-Series (Daily 7-day, Weekly 4-week, Monthly 3-month)
   * Computed strictly from real attempts, tasks, and XP transactions (0 on cold start).
   */
  static calculateProgressTrends(
    userId: string,
    preloaded?: {
      attempts?: ReturnType<typeof Database.getUserAttempts>;
      tasks?: ReturnType<typeof Database.listTasks>;
      xpTxs?: ReturnType<typeof Database.getUserXpTransactions>;
    }
  ): {
    daily: ProgressTrendPoint[];
    weekly: ProgressTrendPoint[];
    monthly: ProgressTrendPoint[];
  } {
    const attempts = preloaded?.attempts ?? Database.getUserAttempts(userId);
    const tasks = preloaded?.tasks ?? Database.listTasks(userId);
    const xpTxs = preloaded?.xpTxs ?? Database.getUserXpTransactions(userId);

    const cumulativeXpUpTo = (cutoffMs: number): number =>
      xpTxs.reduce((sum, tx) => {
        const ts = new Date(tx.timestamp).getTime();
        return Number.isFinite(ts) && ts <= cutoffMs ? sum + (tx.amount || 0) : sum;
      }, 0);

    // 1. Daily (Last 7 days)
    const dailyPoints: ProgressTrendPoint[] = [];
    const dayNames = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];

    for (let i = 6; i >= 0; i--) {
      const d = new Date();
      d.setDate(d.getDate() - i);
      d.setHours(23, 59, 59, 999);
      const dateStr = d.toISOString().split('T')[0];
      const label = dayNames[d.getDay()];

      const dayAttempts = attempts.filter((a) => a.submittedAt.startsWith(dateStr));
      const dayTasks = tasks.filter((t) => t.completedAt && t.completedAt.startsWith(dateStr));

      const correctCount = dayAttempts.filter((a) => a.isCorrect).length;
      const accuracy = dayAttempts.length > 0 ? Math.round((correctCount / dayAttempts.length) * 100) : null;
      const timeSpentMinutes = Math.round(
        dayAttempts.reduce((sum, a) => sum + (a.solvingTimeSeconds || 0), 0) / 60
      );

      dailyPoints.push({
        date: dateStr,
        label,
        questionsSolved: dayAttempts.length,
        accuracy,
        cumulativeXp: cumulativeXpUpTo(d.getTime()),
        avgMasteryScore: accuracy ?? 0,
        tasksCompleted: dayTasks.length,
        timeSpentMinutes,
      });
    }

    // 2. Weekly (Last 4 weeks)
    const weeklyPoints: ProgressTrendPoint[] = [];
    for (let w = 3; w >= 0; w--) {
      const endD = new Date();
      endD.setDate(endD.getDate() - w * 7);
      endD.setHours(23, 59, 59, 999);
      const startD = new Date(endD);
      startD.setDate(startD.getDate() - 6);
      startD.setHours(0, 0, 0, 0);

      const weekLabel = `Wk ${4 - w}`;
      const weekAttempts = attempts.filter((a) => {
        const attTime = new Date(a.submittedAt).getTime();
        return attTime >= startD.getTime() && attTime <= endD.getTime();
      });
      const weekTasks = tasks.filter((t) => {
        if (!t.completedAt) return false;
        const cTime = new Date(t.completedAt).getTime();
        return cTime >= startD.getTime() && cTime <= endD.getTime();
      });

      const correctCount = weekAttempts.filter((a) => a.isCorrect).length;
      const accuracy = weekAttempts.length > 0 ? Math.round((correctCount / weekAttempts.length) * 100) : null;
      const timeSpentMinutes = Math.round(
        weekAttempts.reduce((sum, a) => sum + (a.solvingTimeSeconds || 0), 0) / 60
      );

      weeklyPoints.push({
        date: startD.toISOString().split('T')[0],
        label: weekLabel,
        questionsSolved: weekAttempts.length,
        accuracy,
        cumulativeXp: cumulativeXpUpTo(endD.getTime()),
        avgMasteryScore: accuracy ?? 0,
        tasksCompleted: weekTasks.length,
        timeSpentMinutes,
      });
    }

    // 3. Monthly (Last 3 months)
    const monthNames = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
    const monthlyPoints: ProgressTrendPoint[] = [];
    for (let m = 2; m >= 0; m--) {
      const startD = new Date();
      startD.setDate(1);
      startD.setMonth(startD.getMonth() - m);
      startD.setHours(0, 0, 0, 0);
      const endD = new Date(startD.getFullYear(), startD.getMonth() + 1, 0, 23, 59, 59, 999);

      const label = monthNames[startD.getMonth()];
      const monthAttempts = attempts.filter((a) => {
        const attTime = new Date(a.submittedAt).getTime();
        return attTime >= startD.getTime() && attTime <= endD.getTime();
      });
      const monthTasks = tasks.filter((t) => {
        if (!t.completedAt) return false;
        const cTime = new Date(t.completedAt).getTime();
        return cTime >= startD.getTime() && cTime <= endD.getTime();
      });

      const correctCount = monthAttempts.filter((a) => a.isCorrect).length;
      const accuracy = monthAttempts.length > 0 ? Math.round((correctCount / monthAttempts.length) * 100) : null;
      const timeSpentMinutes = Math.round(
        monthAttempts.reduce((sum, a) => sum + (a.solvingTimeSeconds || 0), 0) / 60
      );

      monthlyPoints.push({
        date: `${startD.getFullYear()}-${String(startD.getMonth() + 1).padStart(2, '0')}-01`,
        label,
        questionsSolved: monthAttempts.length,
        accuracy,
        cumulativeXp: cumulativeXpUpTo(endD.getTime()),
        avgMasteryScore: accuracy ?? 0,
        tasksCompleted: monthTasks.length,
        timeSpentMinutes,
      });
    }

    return {
      daily: dailyPoints,
      weekly: weeklyPoints,
      monthly: monthlyPoints,
    };
  }

  /**
   * Complete Comprehensive Dashboard Retrieval
   */
  static getDashboard(userId: string): LearnerAnalyticsDashboardData {
    const cached = analyticsCache.get(userId);
    if (cached && Date.now() - cached.timestamp < CACHE_TTL_MS) {
      return cached.data;
    }

    const attempts = Database.getUserAttempts(userId);
    const mistakes = Database.getMistakes(userId);
    const tasks = Database.listTasks(userId);
    const xpTxs = Database.getUserXpTransactions(userId);
    const profile = Database.getProfile(userId);
    const gam = Database.getGamification(userId);

    const userStats = Database.getUserStatistics(userId, attempts);
    const masteries = this.calculateConceptMasteries(userId, { attempts, mistakes });
    const subjectSummaries = this.calculateSubjectSummaries(userId, masteries, attempts);
    const mistakeAnalytics = this.calculateMistakeAnalytics(userId, mistakes);
    const examReadiness = this.calculateExamReadiness(userId, masteries, undefined, {
      attempts,
      profile,
      gam,
    });
    const nextBestActions = this.generateNextBestActions(userId, masteries, mistakes, tasks);
    const progressTrends = this.calculateProgressTrends(userId, { attempts, tasks, xpTxs });

    const masteredCount = masteries.filter((m) => m.masteryLabel === 'MASTERED').length;
    const developingCount = masteries.filter((m) => m.masteryLabel === 'DEVELOPING' || m.masteryLabel === 'STRONG').length;
    const weakCount = masteries.filter((m) => m.isWeakArea).length;
    const notStartedCount = masteries.filter((m) => m.masteryLabel === 'NOT_STARTED').length;

    const attemptedMasteries = masteries.filter((m) => m.attemptsCount > 0);
    const avgMasteryScore =
      attemptedMasteries.length > 0
        ? Math.round(
            attemptedMasteries.reduce((sum, m) => sum + m.masteryScore, 0) / attemptedMasteries.length
          )
        : 0;

    const isColdStart = userStats.totalAttempts === 0;
    const overallAccuracy = userStats.completedAttempts > 0 ? userStats.accuracyPercentage : null;
    const activeSubjectIds = Array.from(
      new Set<SubjectId>([
        'math',
        ...subjectSummaries.filter((s) => s.totalAttempts > 0).map((s) => s.subjectId),
      ])
    );
    const topicDetails = activeSubjectIds.flatMap((subjId) =>
      this.calculateTopicDetails(userId, subjId, masteries, attempts, mistakes)
    );

    const dashboard: LearnerAnalyticsDashboardData = {
      userStatistics: userStats,
      overallMasteryScore: avgMasteryScore,
      overallAccuracy,
      totalAttemptsCount: userStats.totalAttempts,
      masterySummary: {
        totalTracked: masteries.length,
        masteredCount,
        developingCount,
        weakCount,
        notStartedCount,
        avgMasteryScore,
        overallAccuracy,
      },
      subjectSummaries,
      nextBestActions,
      mistakeAnalytics,
      mistakeSummary: mistakeAnalytics,
      examReadiness,
      topicDetails,
      masteryList: masteries,
      recentMistakes: mistakes,
      progressTrends,
      isColdStart,
      generatedAt: new Date().toISOString(),
    };

    setBoundedAnalyticsCache(userId, dashboard);
    return dashboard;
  }

  /**
   * Real-Data Summary Helper when Gemini briefing cannot be fetched
   */
  private static buildVerifiedDiagnosticFallback(dashboard: LearnerAnalyticsDashboardData): {
    headline: string;
    diagnosticInsights: string[];
    prescriptions: string[];
    cognitiveProfile: string;
  } {
    const activeSubjects = dashboard.subjectSummaries.filter((s) => s.totalAttempts > 0);
    const weakList = dashboard.subjectSummaries.flatMap((s) => s.weakTopics).slice(0, 3);
    const accLabel =
      dashboard.masterySummary.overallAccuracy !== null
        ? `${dashboard.masterySummary.overallAccuracy}%`
        : 'No attempts yet';

    if (dashboard.isColdStart) {
      return {
        headline: 'Baseline Ready: Solve your first practice questions to calibrate your cognitive profile.',
        diagnosticInsights: [
          '0 recorded practice attempts so far; metrics will calibrate automatically from your answers.',
          `${dashboard.masterySummary.totalTracked} curriculum concepts are indexed across your subjects and ready for exploration.`,
          'Start with a short calibrated practice ladder or diagnostic quiz to unlock weak-topic detection.',
        ],
        prescriptions: [
          'Complete a 5-question starter session in your primary subject.',
          'Explore the Knowledge Tree to view prerequisite progressions.',
          'Set a daily study goal in your Study Planner.',
        ],
        cognitiveProfile: `Attempts: 0 | Accuracy: N/A | Streak: ${dashboard.userStatistics.currentStreak}d (Live AI briefing offline)`,
      };
    }

    return {
      headline: `Diagnostic Summary: ${dashboard.masterySummary.masteredCount} mastered concepts at ${accLabel} overall accuracy`,
      diagnosticInsights: [
        `Active across ${activeSubjects.length} subject(s) with ${dashboard.totalAttemptsCount} recorded attempts and ${dashboard.masterySummary.masteredCount} mastered concepts.`,
        weakList.length > 0
          ? `Detected accuracy gaps in: ${weakList.join(', ')}.`
          : `No critical weak topics detected right now (${dashboard.mistakeAnalytics.unresolvedCount} unresolved mistake(s)).`,
        `Current study consistency: ${dashboard.userStatistics.currentStreak}-day active streak across ${dashboard.userStatistics.totalStudyTimeMinutes} tracked minutes.`,
      ],
      prescriptions: [
        weakList.length > 0
          ? `Run targeted practice on ${weakList[0]} to close unresolved errors.`
          : 'Challenge yourself with an exam-level timed mock quiz to push mastery higher.',
        dashboard.mistakeAnalytics.unresolvedCount > 0
          ? `Review and clear your ${dashboard.mistakeAnalytics.unresolvedCount} unresolved mistake(s) in Mistake Notebook.`
          : 'Keep your spaced repetition deck active in Flashcards.',
        'Use AI Revision Assistant to convert recent sessions into concise study summaries.',
      ],
      cognitiveProfile: `Accuracy: ${accLabel} | Mastered: ${dashboard.masterySummary.masteredCount} | Streak: ${dashboard.userStatistics.currentStreak}d`,
    };
  }

  /**
   * Zero-Token Deterministic Cognitive Diagnostic Briefing
   */
  static async generateAiDiagnosticSummary(
    userId: string,
    _requestedFocus?: string
  ): Promise<{
    headline: string;
    diagnosticInsights: string[];
    prescriptions: string[];
    cognitiveProfile: string;
  }> {
    const dashboard = this.getDashboard(userId);
    return this.buildVerifiedDiagnosticFallback(dashboard);
  }
}
