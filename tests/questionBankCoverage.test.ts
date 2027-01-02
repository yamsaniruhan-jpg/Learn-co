import { describe, it, expect } from 'vitest';
import { MASTER_QUESTION_BANK } from '../server/data/questionBankData';
import { CURRICULUM_DATA } from '../src/data/curriculumData';
import { getTopicQuestionCoverage } from '../server/data/questionBankCoverage';

/**
 * Per-topic question-bank coverage regression tests.
 *
 * The platform standard is 200 meaningful, non-duplicate questions per
 * curriculum topic. This suite locks in that floor so a future change that
 * accidentally lowers the per-topic generator count or drops topics is
 * caught immediately. It also guards the minimum question-type diversity
 * the curriculum promises (the bank must not collapse to a single type).
 */

// Every curriculum topic key is subjectId::chapterId::topicId.
function buildTopicKeySet(): Set<string> {
  const keys = new Set<string>();
  for (const subject of CURRICULUM_DATA) {
    for (const chapter of subject.chapters) {
      for (const topic of chapter.topics) {
        keys.add(`${subject.id}::${chapter.id}::${topic.id}`);
      }
    }
  }
  return keys;
}

describe('per-topic question-bank coverage', () => {
  const MIN_QUESTIONS_PER_TOPIC = 200;
  const topicKeys = buildTopicKeySet();

  it('provides at least 200 questions for every curriculum topic', () => {
    const counts = new Map<string, number>();
    for (const q of MASTER_QUESTION_BANK) {
      const key = `${q.subjectId}::${q.chapterId}::${q.topicId}`;
      counts.set(key, (counts.get(key) || 0) + 1);
    }

    const deficits: Array<{ key: string; count: number }> = [];
    for (const key of topicKeys) {
      const count = counts.get(key) || 0;
      if (count < MIN_QUESTIONS_PER_TOPIC) {
        deficits.push({ key, count });
      }
    }

    // Surface the deficit list so a failure is diagnosable, not just a count.
    expect(deficits).toEqual([]);
  });

  it('has no duplicate question ids anywhere in the bank', () => {
    const seen = new Set<string>();
    const duplicates: string[] = [];
    for (const q of MASTER_QUESTION_BANK) {
      if (seen.has(q.id)) duplicates.push(q.id);
      seen.add(q.id);
    }
    expect(duplicates).toEqual([]);
  });

  it('covers at least three distinct question types across the bank', () => {
    const types = new Set<string>();
    for (const q of MASTER_QUESTION_BANK) types.add(q.questionType);
    expect(types.size).toBeGreaterThanOrEqual(3);
  });

  it('covers the two foundational types (numerical and single-choice) broadly', () => {
    const byType = new Map<string, number>();
    for (const q of MASTER_QUESTION_BANK) {
      byType.set(q.questionType, (byType.get(q.questionType) || 0) + 1);
    }
    expect(byType.get('numerical')).toBeGreaterThan(0);
    expect(byType.get('single_choice')).toBeGreaterThan(0);
  });
});

describe('per-topic question-bank coverage audit', () => {
  it('reports every curriculum topic, including topics with no questions', () => {
    const report = getTopicQuestionCoverage();
    const topicCount = CURRICULUM_DATA.reduce((sum, subject) =>
      sum + subject.chapters.reduce((chapterSum, chapter) => chapterSum + chapter.topics.length, 0), 0);
    expect(report).toHaveLength(topicCount);
    expect(new Set(report.map(row => `${row.subjectId}::${row.chapterId}::${row.topicId}`)).size).toBe(topicCount);
  });

  it('counts only questions mapped to the exact subject, chapter and topic', () => {
    const report = getTopicQuestionCoverage();
    for (const row of report) {
      const actual = MASTER_QUESTION_BANK.filter(question =>
        question.subjectId === row.subjectId && question.chapterId === row.chapterId && question.topicId === row.topicId
      );
      expect(row.questionCount, row.topicId).toBe(actual.length);
      expect(row.learnCoAuthoredCount, row.topicId).toBe(actual.filter(q => q.sourceType === 'learnco_authored').length);
      expect(row.deficitTo200, row.topicId).toBe(Math.max(0, 200 - actual.length));
    }
  });

  it('does not count a PYQ as officially verified without its individual official provenance', () => {
    for (const row of getTopicQuestionCoverage()) {
      const official = MASTER_QUESTION_BANK.filter(question =>
        question.subjectId === row.subjectId && question.chapterId === row.chapterId && question.topicId === row.topicId &&
        question.sourceType === 'official_pyq' && question.verificationStatus === 'verified' &&
        question.officialProvenance?.verificationStatus === 'verified_official'
      );
      expect(row.verifiedOfficialPyqCount, row.topicId).toBe(official.length);
    }
  });
});
