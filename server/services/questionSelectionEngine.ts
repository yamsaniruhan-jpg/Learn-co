import { MASTER_QUESTION_BANK } from '../data/questionBankData';
import { CURRICULUM_DATA } from '../../src/data/curriculumData';
import { Database } from '../db';
import {
  QuestionBankItem,
  PracticeSessionConfig,
  WeakTopicSignal,
  PracticeRecommendation,
  SubjectId,
  DifficultyLevel,
} from '../../src/types/curriculum';
import {
  generateFreshParameterizedQuestions,
  OlympiadDiscipline,
} from './parameterizedQuestionGenerator';

// Build fast lookup maps for human-readable topic and concept titles
const TOPIC_META_BY_ID = new Map<string, { title: string; subjectId: SubjectId; chapterId: string }>();
const CONCEPT_TITLE_BY_ID = new Map<string, string>();
for (const subject of CURRICULUM_DATA) {
  for (const chapter of subject.chapters) {
    for (const topic of chapter.topics) {
      TOPIC_META_BY_ID.set(topic.id, {
        title: topic.title,
        subjectId: subject.id,
        chapterId: chapter.id,
      });
      for (const subtopic of topic.subtopics) {
        for (const concept of subtopic.concepts) {
          CONCEPT_TITLE_BY_ID.set(concept.id, concept.title);
        }
      }
    }
  }
}

export function resolveTopicTitle(topicId?: string): string {
  if (!topicId) return 'General Practice';
  return TOPIC_META_BY_ID.get(topicId)?.title || topicId;
}

export function resolveConceptTitle(conceptId?: string): string | undefined {
  if (!conceptId) return undefined;
  return CONCEPT_TITLE_BY_ID.get(conceptId) || conceptId;
}

function normalizeQuestionStem(text: string): string {
  return String(text || '')
    .replace(/^\[[^\]]+\]\s*/, '')
    .replace(/\s+/g, ' ')
    .trim()
    .toLowerCase();
}

export class QuestionSelectionEngine {
  /**
   * Select a set of questions tailored to user configuration and history.
   * Enforces strict deduplication across both question IDs and question stems,
   * prioritizing unseen questions and randomizing matching candidate pools.
   */
  static selectPracticeSession(
    userId: string,
    config: PracticeSessionConfig
  ): QuestionBankItem[] {
    const userAttempts = Database.getUserAttempts(userId);
    const userMistakes = Database.getMistakes(userId);
    const allAttemptedIds = new Set<string>(userAttempts.map((a) => a.questionId));
    const clientExcluded = Array.isArray(config.excludeQuestionIds)
      ? config.excludeQuestionIds.filter((id): id is string => typeof id === 'string')
      : [];
    const seenIds = new Set<string>([...allAttemptedIds, ...clientExcluded]);
    const resolvedAttemptIds = new Set(
      userAttempts.filter((a) => a.isCorrect).map((a) => a.questionId)
    );
    const count = Math.max(1, config.questionCount || 5);

    // Get all available questions (master bank) without eagerly cloning until filtered/shuffled
    let candidatePool: readonly QuestionBankItem[] = MASTER_QUESTION_BANK;

    // Filter by subject if specified
    if (config.subjectId && config.subjectId !== ('all' as any)) {
      candidatePool = candidatePool.filter((q) => q.subjectId === config.subjectId);
    }

    // Filter by track if specified
    if (config.examTrack && config.examTrack !== 'all') {
      candidatePool = candidatePool.filter(
        (q) =>
          q.examTracks.includes(config.examTrack!) ||
          (config.examTrack === 'ioitc' && q.examTracks.includes('ioi')) ||
          q.examTracks.includes('all')
      );
    }

    // IOITC is a specialised training-camp pathway. Never silently substitute
    // unrelated general CS questions when no IOI-tagged material is available.
    if (config.examTrack === 'ioitc' && candidatePool.length === 0) {
      return [];
    }

    // Filter by chapter/topic/subtopic/concept if specified
    if (config.chapterId) {
      candidatePool = candidatePool.filter((q) => q.chapterId === config.chapterId);
    }
    if (config.topicId) {
      candidatePool = candidatePool.filter((q) => q.topicId === config.topicId);
    }
    if (config.subtopicId) {
      candidatePool = candidatePool.filter((q) => q.subtopicId === config.subtopicId);
    }
    if (config.conceptId) {
      candidatePool = candidatePool.filter((q) => q.conceptId === config.conceptId);
    }

    // Filter by question types if specified
    if (config.questionTypes && config.questionTypes.length > 0) {
      candidatePool = candidatePool.filter((q) => config.questionTypes!.includes(q.questionType));
    }

    // Fallback if candidate pool is empty: preserve subtopic/topic/chapter/subject scope before broadening
    if (candidatePool.length === 0 && config.subtopicId) {
      candidatePool = MASTER_QUESTION_BANK.filter((q) => q.subtopicId === config.subtopicId);
    }
    if (candidatePool.length === 0 && config.topicId) {
      candidatePool = MASTER_QUESTION_BANK.filter((q) => q.topicId === config.topicId);
    }
    if (candidatePool.length === 0 && config.chapterId) {
      candidatePool = MASTER_QUESTION_BANK.filter((q) => q.chapterId === config.chapterId);
    }
    if (candidatePool.length === 0 && config.questionTypes && config.questionTypes.length > 0) {
      const byTypeInSubject = config.subjectId
        ? MASTER_QUESTION_BANK.filter(
            (q) => q.subjectId === config.subjectId && config.questionTypes!.includes(q.questionType)
          )
        : [];
      const byTypeGlobal = MASTER_QUESTION_BANK.filter((q) =>
        config.questionTypes!.includes(q.questionType)
      );
      candidatePool = byTypeInSubject.length > 0 ? byTypeInSubject : byTypeGlobal;
    }
    if (candidatePool.length === 0) {
      candidatePool = config.subjectId
        ? MASTER_QUESTION_BANK.filter((q) => q.subjectId === config.subjectId)
        : MASTER_QUESTION_BANK;
    }

    // Unbiased Fisher-Yates shuffle so repeated sessions draw uniformly
    const shuffle = <T,>(items: readonly T[]): T[] => {
      const arr = [...items];
      for (let i = arr.length - 1; i > 0; i--) {
        const j = Math.floor(Math.random() * (i + 1));
        [arr[i], arr[j]] = [arr[j], arr[i]];
      }
      return arr;
    };

    // Deduplicate candidate pool by normalized stem so a single session never shows identical prompts
    const dedupeStems = (items: QuestionBankItem[], existingStems = new Set<string>()): QuestionBankItem[] => {
      const result: QuestionBankItem[] = [];
      for (const item of items) {
        const stem = normalizeQuestionStem(item.questionText);
        if (existingStems.has(stem)) continue;
        existingStems.add(stem);
        result.push(item);
      }
      return result;
    };

    // When a learner opens practice for one specific concept, lead with the
    // items derived from that concept's own mini-check and worked examples.
    const isConceptScoped = Boolean(config.conceptId);
    const conceptNative = isConceptScoped
      ? candidatePool.filter((q) => q.id.startsWith('q-concept-'))
      : [];
    const conceptNativeIds = new Set(conceptNative.map((q) => q.id));
    const remainder = candidatePool.filter((q) => !conceptNativeIds.has(q.id));
    const shuffledPool = dedupeStems([...shuffle(conceptNative), ...shuffle(remainder)]);

    // Helper: pick unseen items strictly before revisiting already-seen items
    const selectUnseenFirst = (
      pool: QuestionBankItem[],
      targetCount: number,
      excludeExtraIds: Set<string> = new Set()
    ): QuestionBankItem[] => {
      const available = pool.filter((q) => !excludeExtraIds.has(q.id));
      const unseen = available.filter((q) => !seenIds.has(q.id));
      if (unseen.length >= targetCount) {
        return unseen.slice(0, targetCount);
      }
      const unseenSet = new Set(unseen.map((q) => q.id));
      const unresolvedSeen = available.filter(
        (q) => !unseenSet.has(q.id) && !resolvedAttemptIds.has(q.id)
      );
      const resolvedSeen = available.filter(
        (q) => !unseenSet.has(q.id) && resolvedAttemptIds.has(q.id)
      );
      return [...unseen, ...unresolvedSeen, ...resolvedSeen].slice(0, targetCount);
    };

    // 1. Mistake Remediation Mode: include ALL unresolved mistakes first, then backfill from weak/related concepts
    if (config.mode === 'mistake_remediation') {
      const unresolvedMistakes = userMistakes.filter((m) => !m.resolved);
      const mistakeQuestionIds = new Set(unresolvedMistakes.map((m) => m.questionId));
      const mistakeConceptIds = new Set(
        unresolvedMistakes.map((m) => m.conceptId).filter(Boolean) as string[]
      );
      const mistakeTopicIds = new Set(
        unresolvedMistakes.map((m) => m.topicId).filter(Boolean)
      );

      // Search both filtered pool and broader subject/master bank for the user's exact unresolved mistake questions
      const scopedMistakes = shuffledPool.filter((q) => mistakeQuestionIds.has(q.id));
      const scopedMistakeIds = new Set(scopedMistakes.map((q) => q.id));
      const globalMistakes = shuffle(
        MASTER_QUESTION_BANK.filter(
          (q) =>
            mistakeQuestionIds.has(q.id) &&
            !scopedMistakeIds.has(q.id) &&
            (!config.subjectId || config.subjectId === ('all' as any) || q.subjectId === config.subjectId)
        )
      );
      const primaryMistakes = [...scopedMistakes, ...globalMistakes].filter(
        (q) => !clientExcluded.includes(q.id)
      );
      if (primaryMistakes.length >= count) {
        return primaryMistakes.slice(0, count);
      }

      const usedIds = new Set(primaryMistakes.map((q) => q.id));
      const usedStems = new Set(primaryMistakes.map((q) => normalizeQuestionStem(q.questionText)));
      const relatedPool = shuffledPool.filter(
        (q) =>
          !usedIds.has(q.id) &&
          !usedStems.has(normalizeQuestionStem(q.questionText)) &&
          (mistakeConceptIds.has(q.conceptId) || mistakeTopicIds.has(q.topicId))
      );
      const backfill = selectUnseenFirst(
        relatedPool.length > 0
          ? relatedPool
          : shuffledPool.filter(
              (q) => !usedIds.has(q.id) && !usedStems.has(normalizeQuestionStem(q.questionText))
            ),
        count - primaryMistakes.length,
        usedIds
      );
      return [...primaryMistakes, ...backfill].slice(0, count);
    }

    // 2. Weak Topics Remediation Mode: focus on lowest-accuracy topics for the learner
    if (config.mode === 'weak_topics' || config.mode === 'weak_topics_remediation') {
      const weakSignals = this.getWeakTopics(userId).filter(
        (w) => !config.subjectId || config.subjectId === ('all' as any) || w.subjectId === config.subjectId
      );
      if (weakSignals.length > 0) {
        const weakTopicSet = new Set(weakSignals.slice(0, 5).map((w) => w.topicId));
        const weakConceptSet = new Set(
          weakSignals.map((w) => w.conceptId).filter(Boolean) as string[]
        );
        const weakPool = shuffledPool.filter(
          (q) => weakTopicSet.has(q.topicId) || weakConceptSet.has(q.conceptId)
        );
        if (weakPool.length > 0) {
          const chosenWeak = selectUnseenFirst(weakPool, count);
          if (chosenWeak.length >= count) return chosenWeak;
          const usedIds = new Set(chosenWeak.map((q) => q.id));
          const extra = selectUnseenFirst(shuffledPool, count - chosenWeak.length, usedIds);
          return [...chosenWeak, ...extra].slice(0, count);
        }
      }
    }

    // 3. Boss Battle Mode: medium_hard & hard items spanning concepts in the chapter/subject
    if (config.mode === 'boss_battle') {
      const bossDifficulties = new Set<DifficultyLevel>(['medium_hard', 'hard', 'medium']);
      const bossPool = shuffledPool
        .filter((q) => bossDifficulties.has(q.difficulty))
        .sort((a, b) => {
          const rank = (d: DifficultyLevel) => (d === 'hard' ? 0 : d === 'medium_hard' ? 1 : 2);
          return rank(a.difficulty) - rank(b.difficulty);
        });
      const pickedBoss = selectUnseenFirst(bossPool.length > 0 ? bossPool : shuffledPool, count);
      if (pickedBoss.length >= count) return pickedBoss;
    }

    // 4. Chapter Test Mode: balanced coverage across all topics/concepts in the chapter
    if (config.mode === 'chapter_test') {
      const byTopic = new Map<string, QuestionBankItem[]>();
      for (const q of shuffledPool) {
        const bucket = byTopic.get(q.topicId) || [];
        bucket.push(q);
        byTopic.set(q.topicId, bucket);
      }
      const topicBuckets = Array.from(byTopic.values());
      if (topicBuckets.length > 1) {
        const selected: QuestionBankItem[] = [];
        const usedIds = new Set<string>();
        let cursor = 0;
        while (selected.length < count && cursor < count * 4) {
          const bucket = topicBuckets[cursor % topicBuckets.length];
          cursor++;
          const nextUnseen =
            bucket.find((q) => !seenIds.has(q.id) && !usedIds.has(q.id)) ||
            bucket.find((q) => !usedIds.has(q.id));
          if (nextUnseen) {
            usedIds.add(nextUnseen.id);
            selected.push(nextUnseen);
          }
        }
        if (selected.length >= count) return selected.slice(0, count);
      }
    }

    // 5. Survival Mode: escalating difficulty ramp from easy -> hard
    if (config.mode === 'survival') {
      const diffOrder: Record<DifficultyLevel, number> = {
        easy: 0,
        easy_medium: 1,
        medium: 2,
        medium_hard: 3,
        hard: 4,
      };
      const pickedSurvival = selectUnseenFirst(shuffledPool, count).sort(
        (a, b) => diffOrder[a.difficulty] - diffOrder[b.difficulty]
      );
      if (pickedSurvival.length >= count) return pickedSurvival;
    }

    // 6. Real Adaptive Difficulty Mode: compute learner's accuracy in the target scope and tailor difficulty distribution
    if (config.difficultyMode === 'adaptive') {
      const relevantAttempts = userAttempts.filter((a) => {
        if (config.conceptId && a.conceptId === config.conceptId) return true;
        if (config.topicId && a.topicId === config.topicId) return true;
        if (config.subjectId && config.subjectId !== ('all' as any) && a.subjectId === config.subjectId) return true;
        return !config.subjectId;
      });
      const sample = relevantAttempts.length >= 3 ? relevantAttempts.slice(-20) : userAttempts.slice(-20);
      const accuracy =
        sample.length > 0
          ? sample.filter((a) => a.isCorrect).length / sample.length
          : 0.65; // balanced medium default on cold start

      let schedule: DifficultyLevel[];
      if (accuracy < 0.5) {
        // Remediation band: build confidence with easy & easy_medium, plus 1 medium bridge
        schedule = ['easy', 'easy', 'easy_medium', 'easy_medium', 'medium'];
      } else if (accuracy < 0.8) {
        // Growth band: centered on easy_medium, medium, and medium_hard
        schedule = ['easy_medium', 'medium', 'medium', 'medium_hard', 'medium_hard'];
      } else {
        // Mastery / stretch band: medium_hard and hard challenges
        schedule = ['medium', 'medium_hard', 'medium_hard', 'hard', 'hard'];
      }

      const selected: QuestionBankItem[] = [];
      const usedInSessionIds = new Set<string>();
      for (let i = 0; i < count; i++) {
        const targetDiff = schedule[Math.min(schedule.length - 1, Math.floor((i * schedule.length) / count))];
        const match =
          shuffledPool.find(
            (q) => q.difficulty === targetDiff && !seenIds.has(q.id) && !usedInSessionIds.has(q.id)
          ) ||
          shuffledPool.find((q) => !seenIds.has(q.id) && !usedInSessionIds.has(q.id)) ||
          shuffledPool.find((q) => q.difficulty === targetDiff && !usedInSessionIds.has(q.id)) ||
          shuffledPool.find((q) => !usedInSessionIds.has(q.id));
        if (match) {
          selected.push(match);
          usedInSessionIds.add(match.id);
        }
      }

      const unseenSelected = selected.filter((q) => !seenIds.has(q.id));
      if (unseenSelected.length < count) {
        const freshVariants = generateFreshParameterizedQuestions({
          count: count - unseenSelected.length,
          subjectId: config.subjectId,
          examTrack: config.examTrack,
          excludeIds: new Set([...seenIds, ...unseenSelected.map((q) => q.id)]),
        });
        const combined = [...unseenSelected, ...freshVariants];
        if (combined.length >= count) {
          return combined.slice(0, count);
        }
      }
      if (selected.length > 0) return selected;
    }

    // 7. Calibrated Ladder Mode (default 5-question ascending difficulty)
    if (!config.difficultyMode || config.difficultyMode === 'calibrated_ladder') {
      const ladderDifficulties: DifficultyLevel[] = [
        'easy',
        'easy_medium',
        'medium',
        'medium_hard',
        'hard',
      ];
      const selected: QuestionBankItem[] = [];
      const usedInSessionIds = new Set<string>();

      for (let i = 0; i < count; i++) {
        const targetDiff = ladderDifficulties[i % ladderDifficulties.length];

        let match = shuffledPool.find(
          (q) => q.difficulty === targetDiff && !seenIds.has(q.id) && !usedInSessionIds.has(q.id)
        );
        if (!match) {
          match = shuffledPool.find(
            (q) => !seenIds.has(q.id) && !usedInSessionIds.has(q.id)
          );
        }
        if (!match) {
          match = shuffledPool.find(
            (q) =>
              q.difficulty === targetDiff &&
              !resolvedAttemptIds.has(q.id) &&
              !usedInSessionIds.has(q.id)
          );
        }
        if (!match) {
          match = shuffledPool.find(
            (q) => q.difficulty === targetDiff && !usedInSessionIds.has(q.id)
          );
        }
        if (!match) {
          match = shuffledPool.find((q) => !usedInSessionIds.has(q.id));
        }

        if (match) {
          selected.push(match);
          usedInSessionIds.add(match.id);
        }
      }

      if (selected.length > 0) {
        const unseenSelected = selected.filter((q) => !seenIds.has(q.id));
        if (unseenSelected.length < count) {
          const usedIds = new Set<string>([
            ...seenIds,
            ...unseenSelected.map((q) => q.id),
          ]);
          const needed = count - unseenSelected.length;
          const freshVariants = generateFreshParameterizedQuestions({
            count: needed,
            subjectId: config.subjectId,
            examTrack: config.examTrack,
            excludeIds: usedIds,
          });
          const combined = [...unseenSelected, ...freshVariants];
          if (combined.length >= count) {
            return combined.slice(0, count);
          }
        }
        return selected;
      }
    }

    // 8. Fixed difficulty modes ('easy' | 'medium' | 'hard'): exact difficulty first, then adjacent band, then rest
    if (config.difficultyMode && config.difficultyMode !== 'calibrated_ladder') {
      const adjacentMap: Record<string, DifficultyLevel[]> = {
        easy: ['easy_medium'],
        medium: ['easy_medium', 'medium_hard'],
        hard: ['medium_hard'],
      };
      const exactPool = shuffledPool.filter((q) => q.difficulty === config.difficultyMode);
      const adjacentLevels = adjacentMap[config.difficultyMode] || [];
      const adjacentPool = shuffledPool.filter((q) => adjacentLevels.includes(q.difficulty));

      const unseenExact = exactPool.filter((q) => !seenIds.has(q.id));
      if (unseenExact.length >= count) {
        return unseenExact.slice(0, count);
      }
      const unseenAdjacent = adjacentPool.filter((q) => !seenIds.has(q.id));
      if (unseenExact.length + unseenAdjacent.length >= count) {
        return [...unseenExact, ...unseenAdjacent].slice(0, count);
      }
      const unseenOther = shuffledPool.filter(
        (q) =>
          !seenIds.has(q.id) &&
          q.difficulty !== config.difficultyMode &&
          !adjacentLevels.includes(q.difficulty)
      );
      if (unseenExact.length + unseenAdjacent.length + unseenOther.length >= count) {
        return [...unseenExact, ...unseenAdjacent, ...unseenOther].slice(0, count);
      }
      const unseenStatic = [...unseenExact, ...unseenAdjacent, ...unseenOther];
      const freshVariants = generateFreshParameterizedQuestions({
        count: count - unseenStatic.length,
        subjectId: config.subjectId,
        examTrack: config.examTrack,
        excludeIds: new Set([...seenIds, ...unseenStatic.map((q) => q.id)]),
      });
      if (unseenStatic.length + freshVariants.length >= count) {
        return [...unseenStatic, ...freshVariants].slice(0, count);
      }
      const fallbackPool =
        exactPool.length + adjacentPool.length >= count
          ? [...exactPool, ...adjacentPool]
          : shuffledPool;
      return selectUnseenFirst(fallbackPool, count);
    }

    // General fallback: return strictly unseen candidates before any revisit
    const picked = selectUnseenFirst(shuffledPool, count);
    const unseenOnly = picked.filter((q) => !seenIds.has(q.id));
    if (unseenOnly.length < count) {
      const freshVariants = generateFreshParameterizedQuestions({
        count: count - unseenOnly.length,
        subjectId: config.subjectId,
        examTrack: config.examTrack,
        excludeIds: new Set([...seenIds, ...unseenOnly.map((q) => q.id)]),
      });
      if (unseenOnly.length + freshVariants.length > 0) {
        return [...unseenOnly, ...freshVariants].slice(0, count);
      }
    }
    return picked;
  }

  /**
   * Select a balanced, non-repeating Olympiad Mock Contest problem set.
   */
  static selectOlympiadContest(
    userId: string,
    track: OlympiadDiscipline,
    questionCount: number,
    excludeIdsExtra: string[] = []
  ): QuestionBankItem[] {
    const userAttempts = Database.getUserAttempts(userId);
    const seenIds = new Set<string>([
      ...userAttempts.map((a) => a.questionId),
      ...excludeIdsExtra,
    ]);

    const disciplineFilter = (q: QuestionBankItem): boolean => {
      if (track === 'imo') {
        return (
          q.subjectId === 'math' &&
          (q.examTracks.includes('stem_olympiad') ||
            q.examTracks.includes('nsejs') ||
            q.chapterId.includes('inmo') ||
            q.chapterId.includes('number-theory') ||
            q.chapterId.includes('discrete-comb') ||
            q.difficulty === 'medium_hard' ||
            q.difficulty === 'hard')
        );
      }
      if (track === 'ipho') {
        return (
          q.subjectId === 'physics' &&
          (q.examTracks.includes('iapt_exams') ||
            q.examTracks.includes('stem_olympiad') ||
            q.chapterId.includes('ipho') ||
            q.difficulty !== 'easy')
        );
      }
      if (track === 'icho') {
        return (
          q.subjectId === 'chemistry' &&
          (q.examTracks.includes('iapt_exams') ||
            q.examTracks.includes('stem_olympiad') ||
            q.chapterId.includes('icho') ||
            q.difficulty !== 'easy')
        );
      }
      if (track === 'ibho') {
        return (
          q.subjectId === 'biology' &&
          (q.examTracks.includes('iapt_exams') ||
            q.examTracks.includes('stem_olympiad') ||
            q.chapterId.includes('ibho') ||
            q.difficulty !== 'easy')
        );
      }
      if (track === 'ijso') {
        return (
          ['physics', 'chemistry', 'biology', 'math'].includes(q.subjectId) &&
          (q.examTracks.includes('nsejs') ||
            q.examTracks.includes('stem_olympiad') ||
            q.chapterId.includes('ijso') ||
            q.chapterId.includes('nsejs'))
        );
      }
      if (track === 'ict') {
        return (
          q.subjectId === 'cs' &&
          (q.examTracks.includes('ict_hackathon') ||
            q.examTracks.includes('stem_olympiad') ||
            q.chapterId.includes('ict'))
        );
      }
      return (
        q.examTracks.includes('stem_olympiad') ||
        q.examTracks.includes('iapt_exams') ||
        q.examTracks.includes('nsejs') ||
        q.examTracks.includes('ict_hackathon')
      );
    };

    const candidateBank = MASTER_QUESTION_BANK.filter(
      (q) => disciplineFilter(q) && !seenIds.has(q.id)
    );
    const shuffled = [...candidateBank];
    for (let i = shuffled.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      [shuffled[i], shuffled[j]] = [shuffled[j], shuffled[i]];
    }

    // Deduplicate stems in contest selection as well
    const usedStems = new Set<string>();
    const dedupedBank: QuestionBankItem[] = [];
    for (const q of shuffled) {
      const stem = normalizeQuestionStem(q.questionText);
      if (usedStems.has(stem)) continue;
      usedStems.add(stem);
      dedupedBank.push(q);
    }

    // Mix ~40% fresh parameterized quantitative Olympiad items + ~60% unseen bank items
    const paramTarget = Math.max(2, Math.ceil(questionCount * 0.4));
    const bankTarget = Math.max(0, questionCount - paramTarget);
    const chosenBank = dedupedBank.slice(0, bankTarget);
    chosenBank.forEach((q) => seenIds.add(q.id));

    const neededParam = questionCount - chosenBank.length;
    const paramItems = generateFreshParameterizedQuestions({
      count: neededParam,
      olympiadDiscipline: track,
      excludeIds: seenIds,
    });

    const combined = [...chosenBank, ...paramItems];
    for (let i = combined.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      [combined[i], combined[j]] = [combined[j], combined[i]];
    }
    return combined.slice(0, questionCount);
  }

  /**
   * Identify weak topics algorithmically based on user attempts and unresolved mistakes,
   * returning human-readable curriculum topic & concept titles without double-counting attempts.
   */
  static getWeakTopics(userId: string): WeakTopicSignal[] {
    const attempts = Database.getUserAttempts(userId);
    const mistakes = Database.getMistakes(userId);

    const topicStats: Record<
      string,
      {
        topicId: string;
        subjectId: SubjectId;
        conceptId?: string;
        total: number;
        incorrect: number;
        unresolvedMistakes: number;
        lastAttempt: string;
      }
    > = {};

    const attemptedQuestionIdsByTopic = new Map<string, Set<string>>();

    for (const att of attempts) {
      const key = att.topicId || 'general';
      if (!topicStats[key]) {
        topicStats[key] = {
          topicId: key,
          subjectId: att.subjectId,
          conceptId: att.conceptId,
          total: 0,
          incorrect: 0,
          unresolvedMistakes: 0,
          lastAttempt: att.submittedAt,
        };
      }
      topicStats[key].total += 1;
      if (!att.isCorrect) {
        topicStats[key].incorrect += 1;
        if (att.conceptId) topicStats[key].conceptId = att.conceptId;
      }
      if (!attemptedQuestionIdsByTopic.has(key)) {
        attemptedQuestionIdsByTopic.set(key, new Set());
      }
      attemptedQuestionIdsByTopic.get(key)!.add(att.questionId);
      if (new Date(att.submittedAt) > new Date(topicStats[key].lastAttempt)) {
        topicStats[key].lastAttempt = att.submittedAt;
      }
    }

    // Factor in unresolved mistakes without inflating attempt count when already recorded in attempts
    for (const m of mistakes) {
      if (m.resolved) continue;
      const key = m.topicId || 'general';
      const seenQSet = attemptedQuestionIdsByTopic.get(key);
      if (!topicStats[key]) {
        topicStats[key] = {
          topicId: key,
          subjectId: m.subjectId as SubjectId,
          conceptId: m.conceptId,
          total: 1,
          incorrect: 1,
          unresolvedMistakes: 1,
          lastAttempt: m.createdAt,
        };
      } else {
        topicStats[key].unresolvedMistakes += 1;
        if (!seenQSet || !seenQSet.has(m.questionId)) {
          topicStats[key].total += 1;
          topicStats[key].incorrect += 1;
        }
        if (m.conceptId && !topicStats[key].conceptId) {
          topicStats[key].conceptId = m.conceptId;
        }
      }
    }

    if (Object.keys(topicStats).length === 0) {
      return [];
    }

    const weakSignals: WeakTopicSignal[] = [];
    const nowMs = Date.now();

    for (const stat of Object.values(topicStats)) {
      const accuracy =
        stat.total > 0 ? Math.round(((stat.total - stat.incorrect) / stat.total) * 100) : 0;

      const daysSince = Math.floor(
        (nowMs - new Date(stat.lastAttempt).getTime()) / (1000 * 60 * 60 * 24)
      );

      let decayRisk: 'low' | 'moderate' | 'high' | 'critical' = 'low';
      if (accuracy < 40 || (stat.unresolvedMistakes >= 3 && accuracy < 65) || daysSince > 14) {
        decayRisk = 'critical';
      } else if (accuracy < 65 || stat.unresolvedMistakes >= 2 || daysSince > 7) {
        decayRisk = 'high';
      } else if (accuracy < 80 || daysSince > 3) {
        decayRisk = 'moderate';
      }

      if (
        accuracy < 75 ||
        stat.unresolvedMistakes > 0 ||
        decayRisk === 'critical' ||
        decayRisk === 'high'
      ) {
        const topicTitle = resolveTopicTitle(stat.topicId);
        const conceptTitle = resolveConceptTitle(stat.conceptId);
        weakSignals.push({
          topicId: stat.topicId,
          topicTitle,
          subjectId: stat.subjectId,
          conceptId: stat.conceptId,
          conceptTitle,
          totalAttempts: stat.total,
          incorrectAttempts: stat.incorrect,
          accuracyRate: accuracy,
          lastPracticedAt: stat.lastAttempt,
          decayRisk,
          recommendedAction:
            stat.unresolvedMistakes > 0
              ? `Resolve ${stat.unresolvedMistakes} open mistake${stat.unresolvedMistakes > 1 ? 's' : ''} in ${topicTitle} (${accuracy}% accuracy).`
              : `Targeted 5-question adaptive set recommended in ${topicTitle} (${accuracy}% accuracy).`,
        });
      }
    }

    return weakSignals.sort((a, b) => a.accuracyRate - b.accuracyRate);
  }

  /**
   * Generate curated practice recommendations for user dashboard & learning studio
   * using real curriculum topic IDs and human-readable titles.
   */
  static getRecommendations(userId: string): PracticeRecommendation[] {
    const weakTopics = this.getWeakTopics(userId);
    const mistakes = Database.getMistakes(userId).filter((m) => !m.resolved);
    const profile = Database.getProfile(userId);
    const targetExam = profile?.targetExam || 'Advanced STEM';

    const recs: PracticeRecommendation[] = [];

    // 1. Weakness Remediation Rec
    if (weakTopics.length > 0) {
      const primaryWeakness = weakTopics[0];
      recs.push({
        id: `rec-weak-${primaryWeakness.topicId}`,
        type: 'weakness_remediation',
        title: `Remediate: ${primaryWeakness.topicTitle}`,
        description: `Your accuracy is currently ${primaryWeakness.accuracyRate}%. Solve a 5-question adaptive set to repair foundational invariant gaps.`,
        subjectId: primaryWeakness.subjectId,
        topicId: primaryWeakness.topicId,
        conceptId: primaryWeakness.conceptId,
        difficulty: primaryWeakness.accuracyRate < 50 ? 'easy_medium' : 'medium',
        estimatedMinutes: 10,
        xpPotential: 25,
        reason: `${primaryWeakness.incorrectAttempts} incorrect attempt${primaryWeakness.incorrectAttempts === 1 ? '' : 's'} recorded in ${primaryWeakness.topicTitle}.`,
      });
    }

    // 2. Recent Unresolved Mistake Rec (when distinct from primary weakness)
    if (mistakes.length > 0) {
      const latest = mistakes[0];
      const latestTopicTitle = resolveTopicTitle(latest.topicId);
      if (!recs.some((r) => r.topicId === latest.topicId)) {
        recs.push({
          id: `rec-mistake-${latest.id}`,
          type: 'recent_mistake',
          title: `Mistake Recovery: ${latestTopicTitle}`,
          description: `Re-attempt your unresolved ${latest.mistakeType} question and verify the governing principle.`,
          subjectId: latest.subjectId as SubjectId,
          topicId: latest.topicId,
          conceptId: latest.conceptId,
          difficulty: 'medium',
          estimatedMinutes: 8,
          xpPotential: 20,
          reason: `${mistakes.length} unresolved mistake${mistakes.length === 1 ? '' : 's'} in your Mistake Notebook.`,
        });
      }
    }

    // 3. Exam Readiness Rec (bound to valid curriculum topicId & conceptId)
    recs.push({
      id: 'rec-exam-prep',
      type: 'exam_readiness',
      title: `${targetExam} High-Yield Problem Ladder`,
      description:
        'Mixed multi-concept diagnostic ladder covering Monotonicity, Critical Points, and Calculus Optimization.',
      subjectId: 'math',
      topicId: 'math-topic-monotonicity',
      conceptId: 'concept-deriv-inc-dec',
      difficulty: 'medium_hard',
      estimatedMinutes: 15,
      xpPotential: 25,
      reason: 'Calibrated for your target exam benchmarks.',
    });

    // 4. Curriculum Progression Rec (bound to valid CS topicId & conceptId)
    const csTopic = TOPIC_META_BY_ID.has('cs-topic-ml-optimization')
      ? 'cs-topic-ml-optimization'
      : Array.from(TOPIC_META_BY_ID.entries()).find(([, meta]) => meta.subjectId === 'cs')?.[0] ||
        'math-topic-monotonicity';
    recs.push({
      id: 'rec-curr-progression',
      type: 'curriculum_progression',
      title: 'Gradient Descent & Learning Rate Convergence',
      description:
        'First-order convex optimization and Taylor series derivations in Machine Learning.',
      subjectId: 'cs',
      topicId: csTopic,
      conceptId: 'concept-grad-descent',
      difficulty: 'medium',
      estimatedMinutes: 12,
      xpPotential: 25,
      reason: 'Next unmastered core concept in your Computer Science curriculum.',
    });

    return recs;
  }
}
