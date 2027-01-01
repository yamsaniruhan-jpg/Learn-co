import { describe, expect, it } from 'vitest';
import {
  GLOBAL_EXAM_BIOLOGY_CORE,
  GLOBAL_EXAM_BIOLOGY_DEPTH,
} from '../src/data/curricula/globalExamBiologyCore';
import { GLOBAL_EXAM_BIOLOGY_SYLLABUS_GAPS } from '../src/data/curricula/globalExamBiologySyllabusGaps';
import { NEET_BIOLOGY_DETAILED_COVERAGE } from '../src/data/curricula/neetBiologyDetailedCoverage';
import { buildTopic } from '../src/data/curricula/curriculumExpansion';
import { QuestionGeneratorEngine } from '../server/services/questionGeneratorEngine';
import { MASTER_QUESTION_BANK } from '../server/data/questionBankData';
import { VERIFIED_NSEB_2026_BIOLOGY_PYQS, VERIFIED_NSEB_HISTORICAL_BIOLOGY_PYQS } from '../server/data/biologyOfficialPyqs';
import { BIOLOGY_OFFICIAL_SYLLABUS_MAP, BIOLOGY_SYLLABUS_CROSSWALK_CHAPTERS } from '../src/data/curricula/biologyOfficialSyllabusMap';

const additions = [
  ...GLOBAL_EXAM_BIOLOGY_CORE,
  ...GLOBAL_EXAM_BIOLOGY_DEPTH,
  ...GLOBAL_EXAM_BIOLOGY_SYLLABUS_GAPS,
  ...NEET_BIOLOGY_DETAILED_COVERAGE,
];

const topics = additions.flatMap((addition) =>
  (addition.topics ?? []).map((seed) =>
    buildTopic(addition.subjectId, addition.chapterId, seed)
  )
);
const concepts = topics.flatMap((topic) =>
  topic.subtopics.flatMap((subtopic) => subtopic.concepts)
);

describe('Biology curriculum content', () => {
  it('maps NEET and NSEB/INBO syllabus units to existing Biology chapters and marks incomplete tracks honestly', () => {
    const chapterIds = new Set(additions.map((addition) => addition.chapterId));
    expect(BIOLOGY_SYLLABUS_CROSSWALK_CHAPTERS.length).toBeGreaterThan(0);
    expect(BIOLOGY_SYLLABUS_CROSSWALK_CHAPTERS.every((id) => chapterIds.has(id))).toBe(true);
    const neet = BIOLOGY_OFFICIAL_SYLLABUS_MAP.find((entry) => entry.track === 'neet');
    const nseb = BIOLOGY_OFFICIAL_SYLLABUS_MAP.find((entry) => entry.exam === 'NSEB / INBO');
    const junior = BIOLOGY_OFFICIAL_SYLLABUS_MAP.find((entry) => entry.track === 'nsejs');
    const international = BIOLOGY_OFFICIAL_SYLLABUS_MAP.find((entry) => entry.track === 'stem_olympiad');
    expect(neet?.units).toHaveLength(10);
    expect(nseb?.units).toHaveLength(10);
    expect(junior?.mapStatus).toBe('chapter_crosswalk');
    expect(junior?.units).toHaveLength(6);
    expect(junior?.scopeNote).toContain('Biology-only');
    expect(international?.mapStatus).toBe('chapter_crosswalk');
    expect(international?.units).toHaveLength(7);
    expect(international?.units.reduce((sum, unit) => sum + (unit.weightPercent ?? 0), 0)).toBe(100);
    expect(international?.practicalCompetencies?.length).toBeGreaterThanOrEqual(8);
    expect(international?.practicalCompetencies?.every((competency) =>
      competency.skills.length > 0 && competency.relatedChapterIds.length > 0
    )).toBe(true);
  });

  it('includes only source-verified NSEB PYQs with complete provenance', () => {
    expect(VERIFIED_NSEB_2026_BIOLOGY_PYQS).toHaveLength(8);
    const ids = VERIFIED_NSEB_2026_BIOLOGY_PYQS.map((question) => question.id);
    expect(new Set(ids).size).toBe(ids.length);
    for (const question of VERIFIED_NSEB_2026_BIOLOGY_PYQS) {
      expect(question.subjectId).toBe('biology');
      expect(question.sourceType).toBe('official_pyq');
      expect(question.verificationStatus).toBe('verified');
      expect(question.officialProvenance?.verificationStatus).toBe('verified_official');
      expect(question.officialProvenance?.issuingBody).toContain('Indian Association');
      expect(question.officialProvenance?.year).toBe(2026);
      expect(question.officialProvenance?.paperOrSession).toBe('Paper Code 21');
      expect(question.officialProvenance?.officialSourceUrl).toContain('iapt.org.in');
      expect(question.officialProvenance?.answerKeySourceUrl).toContain('iapt.org.in');
      expect(question.examTracks).toEqual(['iapt_exams', 'stem_olympiad']);
    }
  });

  it('includes historical NSEB PYQs with year-specific official paper and answer-key provenance', () => {
    expect(VERIFIED_NSEB_HISTORICAL_BIOLOGY_PYQS).toHaveLength(3);
    const ids = VERIFIED_NSEB_HISTORICAL_BIOLOGY_PYQS.map((question) => question.id);
    expect(new Set(ids).size).toBe(ids.length);
    expect(VERIFIED_NSEB_HISTORICAL_BIOLOGY_PYQS.map((question) => question.officialProvenance?.year).sort()).toEqual([2023, 2024, 2025]);
    for (const question of VERIFIED_NSEB_HISTORICAL_BIOLOGY_PYQS) {
      expect(question.sourceType).toBe('official_pyq');
      expect(question.verificationStatus).toBe('verified');
      expect(question.officialProvenance?.verificationStatus).toBe('verified_official');
      expect(question.officialProvenance?.officialSourceUrl).toContain('iapt.org.in');
      expect(question.officialProvenance?.answerKeySourceUrl).toContain('iapt.org.in');
      expect(question.examTracks).toEqual(['iapt_exams', 'stem_olympiad']);
    }
  });

  it('registers every sourced NSEB question in the master question bank exactly once', () => {
    const sourced = [...VERIFIED_NSEB_2026_BIOLOGY_PYQS, ...VERIFIED_NSEB_HISTORICAL_BIOLOGY_PYQS];
    const bankIds = MASTER_QUESTION_BANK.map((question) => question.id);
    for (const question of sourced) {
      expect(bankIds.filter((id) => id === question.id), question.id).toHaveLength(1);
      const registered = MASTER_QUESTION_BANK.find((entry) => entry.id === question.id);
      expect(registered?.subjectId).toBe('biology');
      expect(registered?.sourceType).toBe('official_pyq');
      expect(registered?.officialProvenance?.year).toBe(question.officialProvenance?.year);
    }
  });

  it('contains at least 100 newly authored, uniquely identified concepts', () => {
    const ids = concepts.map((concept) => concept.id);
    expect(ids.length).toBeGreaterThanOrEqual(100);
    expect(new Set(ids).size).toBe(ids.length);
  });

  it('gives every concept theory, a worked example, a pitfall and a valid diagnostic check', () => {
    const incomplete = concepts.filter((concept) => {
      const check = concept.miniCheckQuestion;
      return (
        !concept.formalDefinition?.trim() ||
        !concept.intuitiveExplanation?.trim() ||
        !Array.isArray(concept.workedExamples) ||
        concept.workedExamples.length === 0 ||
        concept.workedExamples.some((example) => !example.finalAnswer || !Array.isArray(example.stepByStepSolution) || example.stepByStepSolution.length === 0) ||
        !Array.isArray(concept.commonPitfalls) ||
        concept.commonPitfalls.length === 0 ||
        !check ||
        !Array.isArray(check.options) ||
        check.options.length < 2 ||
        typeof check.correctIndex !== 'number' ||
        check.correctIndex < 0 ||
        check.correctIndex >= check.options.length
      );
    });
    expect(incomplete.map((concept) => concept.id)).toEqual([]);
  });

  it('does not tag Biology concepts for JEE', () => {
    const incorrectlyTagged = concepts.filter((concept) =>
      concept.examTracks.includes('jee_main' as never) ||
      concept.examTracks.includes('jee_advanced' as never)
    );
    expect(incorrectlyTagged.map((concept) => concept.id)).toEqual([]);
  });

  it('keeps detailed NEET concepts exclusive to the NEET track', () => {
    const detailed = concepts.filter((concept) => concept.id.startsWith('bio-neet-'));
    expect(detailed.length).toBeGreaterThanOrEqual(30);
    expect(detailed.every((concept) =>
      concept.examTracks.length === 1 && concept.examTracks[0] === 'neet'
    )).toBe(true);
  });

  it('generates topic practice that reaches every authored concept and preserves its exam track', () => {
    for (const topic of topics) {
      const entries = topic.subtopics.flatMap((subtopic) =>
        subtopic.concepts.map((concept) => ({
          id: concept.id,
          subtopicId: subtopic.id,
          concept,
        }))
      );
      const generated = QuestionGeneratorEngine.generateQuestionsForTopic(
        topic.id,
        'biology',
        topic.chapterId,
        topic.title,
        100,
        entries
      );
      const generatedConceptIds = new Set(generated.map((question) => question.conceptId));
      expect(entries.every((entry) => generatedConceptIds.has(entry.id)), topic.id).toBe(true);
      for (const question of generated) {
        const source = entries.find((entry) => entry.id === question.conceptId)?.concept;
        expect(source, question.id).toBeDefined();
        expect(question.examTracks).toEqual(source!.examTracks);
      }
    }
  });
});
