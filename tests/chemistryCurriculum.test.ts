import { describe, expect, it } from 'vitest';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { GLOBAL_EXAM_CHEMISTRY_CORE } from '../src/data/curricula/globalExamChemistryCore';
import {
  CHEMISTRY_SYLLABUS_REFERENCES,
  GLOBAL_EXAM_CHEMISTRY_SYLLABUS_GAPS,
} from '../src/data/curricula/globalExamChemistrySyllabusGaps';
import { buildTopic } from '../src/data/curricula/curriculumExpansion';
import { CHEMISTRY_SYLLABUS_PRACTICE } from '../server/data/chemistrySyllabusPractice';
import { VERIFIED_NSEC_2026_CHEMISTRY_PYQS, VERIFIED_NSEC_2025_CHEMISTRY_PYQS, VERIFIED_NSEC_2024_CHEMISTRY_PYQS, OFFICIAL_NSEC_CHEMISTRY_ARCHIVE } from '../server/data/chemistryOfficialPyqs';
import { GLOBAL_EXAM_ICHO_CHEMISTRY, ICHO_CHEMISTRY_PRACTICE, ICHO_CORE_CONCEPT_IDS } from '../src/data/curricula/ichoChemistryCompletion';
import { isIchoChemistryQuestion } from '../server/services/olympiadQuestionFilters';
import { evaluateContestTiming } from '../server/services/contestTiming';

const additions = GLOBAL_EXAM_CHEMISTRY_SYLLABUS_GAPS;
const addedConcepts = additions.flatMap((chapter) =>
  (chapter.topics || []).flatMap((topic) =>
    topic.subtopics.flatMap((subtopic) => subtopic.concepts)
  )
);

describe('Chemistry syllabus expansion', () => {
  it('adds all six identified JEE Advanced / senior-secondary chapter gaps', () => {
    expect(additions).toHaveLength(6);
    expect(additions.map((item) => item.newChapter?.id)).toEqual([
      'chem-ch-states-matter',
      'chem-ch-solid-state',
      'chem-ch-surface-chemistry',
      'chem-ch-hydrogen-sblock',
      'chem-ch-metallurgy-environment',
      'chem-ch-organic-aromatic-biomolecules',
    ]);
  });

  it('builds well-formed curriculum topics with unique concept IDs', () => {
    const ids = addedConcepts.map((concept) => concept.id);
    expect(new Set(ids).size).toBe(ids.length);
    for (const addition of additions) {
      expect(addition.newChapter).toBeDefined();
      for (const topic of addition.topics || []) {
        const built = buildTopic('chemistry', addition.chapterId, topic);
        expect(built.conceptCount).toBe(topic.subtopics.reduce((n, sub) => n + sub.concepts.length, 0));
        for (const subtopic of built.subtopics) {
          for (const concept of subtopic.concepts) {
            expect(concept.formalDefinition.length).toBeGreaterThan(20);
            expect(concept.intuitiveExplanation.length).toBeGreaterThan(10);
            expect(concept.workedExamples[0]?.stepByStepSolution.length).toBeGreaterThan(0);
            expect(concept.workedExamples[0]?.finalAnswer).toBeTruthy();
            expect(concept.commonPitfalls.length).toBeGreaterThan(0);
            expect(concept.miniCheckQuestion?.correctIndex).toBeGreaterThanOrEqual(0);
            expect(concept.miniCheckQuestion?.correctIndex).toBeLessThan(concept.miniCheckQuestion?.options.length || 0);
          }
        }
      }
    }
  });

  it('keeps the core senior-secondary Chemistry concepts mapped to IAPT/NSEC', () => {
    const core = GLOBAL_EXAM_CHEMISTRY_CORE.flatMap((chapter) =>
      (chapter.topics || []).flatMap((topic) =>
        topic.subtopics.flatMap((subtopic) => subtopic.concepts)
      )
    );
    expect(core.length).toBeGreaterThanOrEqual(60);
    expect(core.every((concept) => concept.examTracks.includes('iapt_exams'))).toBe(true);
  });

  it('provides one explicitly authored practice question for each new concept', () => {
    const conceptIds = new Set(addedConcepts.map((concept) => concept.id));
    const questions = CHEMISTRY_SYLLABUS_PRACTICE.filter((question) => conceptIds.has(question.conceptId));
    expect(questions).toHaveLength(addedConcepts.length);
    expect(new Set(questions.map((question) => question.id)).size).toBe(questions.length);
    for (const question of questions) {
      expect(question.sourceType).toBe('learnco_authored');
      expect(question.source).toContain('not a previous-year question');
      expect(question.officialProvenance).toBeUndefined();
      expect(question.options).toContain(question.correctAnswer);
      expect(question.stepByStepSolution.length).toBeGreaterThan(0);
      expect(question.hints.length).toBeGreaterThan(0);
    }
  });

  it('includes only officially sourced NSEC 2026 questions with final-key provenance', () => {
    expect(VERIFIED_NSEC_2026_CHEMISTRY_PYQS).toHaveLength(4);
    for (const question of VERIFIED_NSEC_2026_CHEMISTRY_PYQS) {
      expect(question.sourceType).toBe('official_pyq');
      expect(question.verificationStatus).toBe('verified');
      expect(question.officialProvenance?.verificationStatus).toBe('verified_official');
      expect(question.officialProvenance?.year).toBe(2026);
      expect(question.officialProvenance?.paperOrSession).toBe('Paper Code 31');
      expect(question.officialProvenance?.officialSourceUrl).toContain('NSEC-2026-Set-31.pdf');
      expect(question.officialProvenance?.answerKeySourceUrl).toContain('Final-Answer-Key');
      expect(question.options).toContain(question.correctAnswer);
    }
    expect(VERIFIED_NSEC_2026_CHEMISTRY_PYQS.map(q => q.officialProvenance?.questionNumber)).toEqual(['2','3','4','5']);
  });

  it('maps the official IChO Appendix C scope to a dedicated IChO-only curriculum', () => {
    const concepts = GLOBAL_EXAM_ICHO_CHEMISTRY.flatMap(ch => (ch.topics || []).flatMap(t => t.subtopics.flatMap(st => st.concepts)));
    expect(GLOBAL_EXAM_ICHO_CHEMISTRY).toHaveLength(4);
    expect(concepts.length).toBeGreaterThanOrEqual(16);
    expect(concepts.every(c => c.examTracks.includes('icho'))).toBe(true);
    expect(concepts.every(c => c.formalDefinition.length > 40 && c.workedExamples.length > 0 && c.miniCheckQuestion)).toBe(true);
    const coreConcepts = GLOBAL_EXAM_CHEMISTRY_CORE.flatMap(ch => (ch.topics || []).flatMap(t => t.subtopics.flatMap(st => st.concepts)));
    const coreIds = new Set(coreConcepts.map(c => c.id));
    expect(ICHO_CORE_CONCEPT_IDS.every(id => coreIds.has(id))).toBe(true);
    const practiceConceptIds = new Set(ICHO_CHEMISTRY_PRACTICE.map(q => q.conceptId));
    expect(ICHO_CORE_CONCEPT_IDS.every(id => practiceConceptIds.has(id))).toBe(true);
    expect(ICHO_CHEMISTRY_PRACTICE.length).toBeGreaterThan(concepts.length);
    expect(ICHO_CHEMISTRY_PRACTICE.every(q => q.examTracks.includes('icho') && q.sourceType === 'learnco_authored')).toBe(true);
  });

  it('enforces server-side timed contest expiry and rejects invalid clock data', () => {\n    const start = '2027-01-01T12:00:00.000Z';\n    expect(evaluateContestTiming(start, 60, Date.parse(start) + 30000)).toMatchObject({status:'active',elapsedSeconds:30,remainingSeconds:30});\n    expect(evaluateContestTiming(start, 60, Date.parse(start) + 60000).status).toBe('active');\n    expect(evaluateContestTiming(start, 60, Date.parse(start) + 60001).status).toBe('expired');\n    expect(evaluateContestTiming('not-a-date', 60).status).toBe('invalid');\n    expect(evaluateContestTiming(start, 60, Date.parse(start) - 1).status).toBe('invalid');\n  });\n\n  it('excludes NSEC-only and generic Chemistry questions from the IChO mock bank', () => {
    const candidates = [...ICHO_CHEMISTRY_PRACTICE, ...VERIFIED_NSEC_2024_CHEMISTRY_PYQS, ...VERIFIED_NSEC_2025_CHEMISTRY_PYQS, ...VERIFIED_NSEC_2026_CHEMISTRY_PYQS];
    const eligible = candidates.filter(isIchoChemistryQuestion);
    expect(eligible).toHaveLength(ICHO_CHEMISTRY_PRACTICE.length);
    expect(eligible.every(q => q.subjectId === 'chemistry' && q.examTracks.includes('icho'))).toBe(true);
  });

  it('includes selected NSEC PYQs from 2025 and 2026 and links the 2024 archive', () => {
    expect(VERIFIED_NSEC_2025_CHEMISTRY_PYQS).toHaveLength(4);
    expect(VERIFIED_NSEC_2026_CHEMISTRY_PYQS).toHaveLength(4);
    expect(OFFICIAL_NSEC_CHEMISTRY_ARCHIVE.map(x => x.year)).toEqual([2026,2025,2024]);
    for (const question of [...VERIFIED_NSEC_2024_CHEMISTRY_PYQS, ...VERIFIED_NSEC_2025_CHEMISTRY_PYQS, ...VERIFIED_NSEC_2026_CHEMISTRY_PYQS]) {
      expect(question.sourceType).toBe('official_pyq');
      expect(question.officialProvenance?.verificationStatus).toBe('verified_official');
      expect(question.options).toContain(question.correctAnswer);
    }
  });

  it('records pending status rather than inventing unpublished 2027 syllabi', () => {
    expect(CHEMISTRY_SYLLABUS_REFERENCES.find((item) => item.exam === 'JEE Advanced 2027')?.status).toBe('2027_syllabus_pending');
    expect(CHEMISTRY_SYLLABUS_REFERENCES.find((item) => item.exam === 'NEET UG 2027')?.status).toBe('2027_syllabus_pending');
  });

  it('registers the expansion and practice bank in the application data pipeline', () => {
    const root = fileURLToPath(new URL('../', import.meta.url));
    const curriculumSource = readFileSync(root + 'src/data/curriculumData.ts', 'utf8');
    const questionSource = readFileSync(root + 'server/data/questionBankData.ts', 'utf8');
    expect(curriculumSource).toContain('GLOBAL_EXAM_CHEMISTRY_SYLLABUS_GAPS');
    expect(questionSource).toContain('CHEMISTRY_SYLLABUS_PRACTICE');
  });
});
