import { describe, expect, it } from 'vitest';
import { MASTER_QUESTION_BANK } from '../server/data/questionBankData';
import { SUBJECT_ASSESSMENT_PRESETS, MULTISUBJECT_TOPIC_QUESTIONS } from '../server/data/multiSubjectAssessmentBank';
import { CURRICULUM_DATA } from '../src/data/curriculumData';
import { QuestionSelectionEngine } from '../server/services/questionSelectionEngine';
import { gradeQuestionAnswer } from '../src/utils/gradeAnswer';

describe('English, Data Science and Computer Science assessments', () => {
  it('registers every authored topic question against a real curriculum concept', () => {
    expect(MULTISUBJECT_TOPIC_QUESTIONS).toHaveLength(30);
    for (const subjectId of ['english', 'data_science', 'cs'] as const) {
      expect(MULTISUBJECT_TOPIC_QUESTIONS.filter(question => question.subjectId === subjectId)).toHaveLength(10);
    }
    const conceptIds = new Set(CURRICULUM_DATA.flatMap(subject =>
      subject.chapters.flatMap(chapter =>
        chapter.topics.flatMap(topic =>
          topic.subtopics.flatMap(subtopic => subtopic.concepts.map(concept => concept.id))
        )
      )
    ));
    for (const question of MULTISUBJECT_TOPIC_QUESTIONS) {
      expect(conceptIds.has(question.conceptId), question.id).toBe(true);
      expect(MASTER_QUESTION_BANK.some(item => item.id === question.id), question.id).toBe(true);
      expect(gradeQuestionAnswer(question, question.correctAnswer), question.id).toBe(true);
      expect(question.stepByStepSolution.length, question.id).toBeGreaterThanOrEqual(3);
      expect(question.hints.length, question.id).toBeGreaterThanOrEqual(2);
    }
  });

  it('provides diagnostic, timed chapter and mastery presets for each subject', () => {
    for (const subjectId of ['english', 'data_science', 'cs'] as const) {
      const presets = SUBJECT_ASSESSMENT_PRESETS[subjectId];
      expect(presets.map(preset => preset.id)).toHaveLength(3);
      expect(presets[0].config.subjectId).toBe(subjectId);
      expect(presets[1].config.timed).toBe(true);
      expect(presets[1].config.timeLimitSeconds).toBeGreaterThan(0);
      expect(presets[2].config.questionCount).toBe(30);
    }
  });

  it('runs subject-scoped preset configurations through the real question selector', () => {
    for (const subjectId of ['english', 'data_science', 'cs'] as const) {
      const config = SUBJECT_ASSESSMENT_PRESETS[subjectId][0].config;
      const questions = QuestionSelectionEngine.selectPracticeSession('subject-assessment-smoke', config);
      expect(questions).toHaveLength(config.questionCount);
      expect(questions.every(question => question.subjectId === subjectId)).toBe(true);
    }
  });

  it('does not label generated LearnCo practice as verified official PYQs', () => {
    const generated = MASTER_QUESTION_BANK.filter(question =>
      question.id.startsWith('q-gen-') ||
      question.id.startsWith('q-facet-') ||
      question.id.startsWith('q-concept-')
    );
    expect(generated.length).toBeGreaterThan(0);
    for (const question of generated) {
      expect(question.verificationStatus, question.id).toBe('ai_synthesized');
      expect(question.sourceType, question.id).toBe('learnco_authored');
      expect(question.source, question.id).toMatch(/LearnCo authored/i);
    }
  });
});
