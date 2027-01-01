import { describe, expect, it } from 'vitest';
import { CURRICULUM_DATA } from '../src/data/curriculumData';
import { MASTER_QUESTION_BANK } from '../server/data/questionBankData';
import { getTopicQuestionCoverage } from '../server/data/questionBankCoverage';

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
