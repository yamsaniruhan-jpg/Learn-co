import { CURRICULUM_DATA } from '../../src/data/curriculumData';
import { MASTER_QUESTION_BANK } from './questionBankData';
import { ExamTrackId, SubjectId } from '../../src/types/curriculum';

export interface TopicQuestionCoverage {
  subjectId: SubjectId;
  chapterId: string;
  topicId: string;
  topicTitle: string;
  questionCount: number;
  learnCoAuthoredCount: number;
  verifiedOfficialPyqCount: number;
  synthesizedCount: number;
  countsByExamTrack: Partial<Record<ExamTrackId, number>>;
  deficitTo200: number;
}

/** Honest, live coverage metrics. A question is counted only against its stored topicId. */
export function getTopicQuestionCoverage(): TopicQuestionCoverage[] {
  return CURRICULUM_DATA.flatMap(subject => subject.chapters.flatMap(chapter =>
    chapter.topics.map(topic => {
      const items = MASTER_QUESTION_BANK.filter(question =>
        question.subjectId === subject.id && question.chapterId === chapter.id && question.topicId === topic.id
      );
      const countsByExamTrack: Partial<Record<ExamTrackId, number>> = {};
      for (const item of items) {
        for (const track of item.examTracks || []) countsByExamTrack[track] = (countsByExamTrack[track] || 0) + 1;
      }
      return {
        subjectId: subject.id,
        chapterId: chapter.id,
        topicId: topic.id,
        topicTitle: topic.title,
        questionCount: items.length,
        learnCoAuthoredCount: items.filter(item => item.sourceType === 'learnco_authored').length,
        verifiedOfficialPyqCount: items.filter(item =>
          item.sourceType === 'official_pyq' && item.verificationStatus === 'verified' &&
          item.officialProvenance?.verificationStatus === 'verified_official'
        ).length,
        synthesizedCount: items.filter(item => item.verificationStatus === 'ai_synthesized').length,
        countsByExamTrack,
        deficitTo200: Math.max(0, 200 - items.length),
      };
    })
  ));
}
