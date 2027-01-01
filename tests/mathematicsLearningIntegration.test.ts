import { describe, expect, it } from 'vitest';
import { CURRICULUM_DATA } from '../src/data/curriculumData';
import { MASTER_QUESTION_BANK } from '../server/data/questionBankData';
import { VERIFIED_JEE_ADVANCED_2026_MATHEMATICS_PYQS } from '../server/data/mathematicsOfficialPyqs';
import { QuestionSelectionEngine } from '../server/services/questionSelectionEngine';
import { AdaptiveAnalyticsEngine } from '../server/services/adaptiveAnalyticsEngine';
import { MATHEMATICS_OLYMPIAD_PROOF_DEPTH } from '../src/data/curricula/mathematicsOlympiadProofDepth';

describe('Mathematics verified PYQ and adaptive-practice integration', () => {\n  it('ships proof-first Olympiad lessons with explicit derivations and validity conditions', () => {\n    const concepts = MATHEMATICS_OLYMPIAD_PROOF_DEPTH.flatMap((chapter) => chapter.topics ?? [])\n      .flatMap((topic) => topic.subtopics.flatMap((subtopic) => subtopic.concepts));\n    expect(concepts).toHaveLength(8);\n    for (const concept of concepts) {\n      expect(concept.formalDefinition.length).toBeGreaterThan(50);\n      expect(concept.keyFormulas.length).toBeGreaterThan(0);\n      expect(concept.derivationsOrProofs?.length).toBeGreaterThan(0);\n      expect(concept.derivationsOrProofs?.[0].steps.length).toBeGreaterThan(2);\n      expect(concept.workedExamples[0].stepByStepSolution.length).toBeGreaterThan(2);\n    }\n  });
  it('registers each verified PYQ against a real Mathematics concept and official paper/key provenance', () => {
    const math = CURRICULUM_DATA.find((subject) => subject.id === 'math')!;
    const concepts = new Set(math.chapters.flatMap((chapter) =>
      chapter.topics.flatMap((topic) => topic.subtopics.flatMap((subtopic) =>
        subtopic.concepts.map((concept) => concept.id)
      ))
    ));
    expect(VERIFIED_JEE_ADVANCED_2026_MATHEMATICS_PYQS).toHaveLength(3);
    for (const question of VERIFIED_JEE_ADVANCED_2026_MATHEMATICS_PYQS) {
      expect(concepts.has(question.conceptId), question.id).toBe(true);
      expect(question.sourceType).toBe('official_pyq');
      expect(question.verificationStatus).toBe('verified');
      expect(question.officialProvenance?.verificationStatus).toBe('verified_official');
      expect(question.officialProvenance?.year).toBe(2026);
      expect(question.officialProvenance?.officialSourceUrl).toContain('jeeadv.ac.in');
      expect(question.officialProvenance?.answerKeySourceUrl).toContain('jeeadv.ac.in');
      expect(MASTER_QUESTION_BANK.some((item) => item.id === question.id)).toBe(true);
    }
  });

  it('selects JEE Advanced PYQs in concept-scoped sessions without leaking other subjects', () => {
    const userId = 'math-pyq-selection-integration';
    const question = VERIFIED_JEE_ADVANCED_2026_MATHEMATICS_PYQS[0];
    const selected = QuestionSelectionEngine.selectPracticeSession(userId, {
      subjectId: 'math',
      examTrack: 'jee_advanced',
      chapterId: question.chapterId,
      topicId: question.topicId,
      subtopicId: question.subtopicId,
      conceptId: question.conceptId,
      questionCount: 5,
      difficultyMode: 'adaptive',
      timed: true,
      timeLimitSeconds: 300,
    });
    expect(selected.length).toBeGreaterThan(0);
    expect(selected.every((item) => item.subjectId === 'math')).toBe(true);
    expect(selected.every((item) => item.examTracks.includes('jee_advanced'))).toBe(true);
    expect(selected.some((item) => item.id === question.id)).toBe(true);
  });

  it('feeds Mathematics attempts into concept mastery and weak-area analytics', () => {
    const question = VERIFIED_JEE_ADVANCED_2026_MATHEMATICS_PYQS[0];
    const attempts = [
      { id: 'math-adapt-1', questionId: question.id, conceptId: question.conceptId, topicId: question.topicId,
        subjectId: 'math', difficulty: 'hard', isCorrect: false, submittedAt: new Date().toISOString(),
        hintsRevealedCount: 1, solvingTimeSeconds: 90 },
      { id: 'math-adapt-2', questionId: question.id, conceptId: question.conceptId, topicId: question.topicId,
        subjectId: 'math', difficulty: 'hard', isCorrect: false, submittedAt: new Date().toISOString(),
        hintsRevealedCount: 0, solvingTimeSeconds: 110 },
    ] as any;
    const masteries = AdaptiveAnalyticsEngine.calculateConceptMasteries('math-adapt-user', {
      attempts,
      mistakes: [],
    });
    const mastery = masteries.find((item) => item.conceptId === question.conceptId);
    expect(mastery).toBeDefined();
    expect(mastery!.attemptsCount).toBe(2);
    expect(mastery!.incorrectCount).toBe(2);
    expect(mastery!.accuracy).toBe(0);
    expect(mastery!.isWeakArea).toBe(true);
  });
});
