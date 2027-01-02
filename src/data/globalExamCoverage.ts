import { CURRICULUM_DATA, EXAM_TRACKS } from './curriculumData';
import { ConceptDetail, ExamTrackId, SubjectId } from '../types/curriculum';

/**
 * Auditable inventory of every concept currently shipped in CURRICULUM_DATA.
 *
 * This is deliberately a coverage inventory, not a completeness claim. Existing
 * concepts are indexed per exam tag, and missing derivations, worked examples,
 * practice/PYQ links or source verification remain visible as gaps.
 */

export type CoverageState =
  | 'present_unverified'
  | 'missing'
  | 'not_applicable'
  | 'verified';

export interface ConceptCoverageRecord {
  examTrackId: ExamTrackId;
  subjectId: SubjectId;
  chapterId: string;
  chapterTitle: string;
  topicId: string;
  topicTitle: string;
  subtopicId: string;
  subtopicTitle: string;
  conceptId: string;
  conceptTitle: string;
  theory: CoverageState;
  formulas: CoverageState;
  derivationsOrProofs: CoverageState;
  workedExamples: CoverageState;
  practiceQuestions: CoverageState;
  hintsAndSolutions: CoverageState;
  officialPyqs: CoverageState;
  authoritativeSyllabusMapping: CoverageState;
  notes: string[];
}

const present = (value: string | undefined | null): CoverageState =>
  value && value.trim().length > 0 ? 'present_unverified' : 'missing';

const nonEmpty = (value: unknown): boolean =>
  Array.isArray(value) && value.length > 0;

/**
 * Build a per-exam index from all concepts actually loaded by LearnCo.
 * Concepts tagged 'all' are indexed for every catalogue exam, but are never
 * considered verified exam-specific syllabus coverage by this function.
 */
export function buildGlobalExamConceptCoverage(): ConceptCoverageRecord[] {
  const records: ConceptCoverageRecord[] = [];

  for (const exam of EXAM_TRACKS) {
    if (exam.id === 'all') continue;

    for (const subject of CURRICULUM_DATA) {
      if (!exam.subjects.includes(subject.id)) continue;

      for (const chapter of subject.chapters) {
        for (const topic of chapter.topics) {
          for (const subtopic of topic.subtopics) {
            for (const concept of subtopic.concepts) {
              const explicitlyTagged = concept.examTracks.includes(exam.id);
              const universalTag = concept.examTracks.includes('all');
              if (!explicitlyTagged && !universalTag) continue;

              const notes: string[] = [];
              if (!explicitlyTagged && universalTag) {
                notes.push('Inherited from the universal curriculum tag; exam-specific syllabus mapping is not verified.');
              }
              if (!nonEmpty(concept.workedExamples)) {
                notes.push('No worked example is currently attached to this concept.');
              }
              if (!nonEmpty(concept.keyFormulas)) {
                notes.push('No formula is currently attached; verify whether the concept requires one.');
              }

              records.push({
                examTrackId: exam.id,
                subjectId: subject.id,
                chapterId: chapter.id,
                chapterTitle: chapter.title,
                topicId: topic.id,
                topicTitle: topic.title,
                subtopicId: subtopic.id,
                subtopicTitle: subtopic.title,
                conceptId: concept.id,
                conceptTitle: concept.title,
                theory:
                  present(concept.formalDefinition) === 'present_unverified' &&
                  present(concept.intuitiveExplanation) === 'present_unverified'
                    ? 'present_unverified'
                    : 'missing',
                formulas: nonEmpty(concept.keyFormulas)
                  ? 'present_unverified'
                  : 'missing',
                // Only explicit authored derivation/proof records count here.
                derivationsOrProofs: nonEmpty(concept.derivationsOrProofs)
                  ? 'present_unverified'
                  : 'missing',
                workedExamples: nonEmpty(concept.workedExamples)
                  ? 'present_unverified'
                  : 'missing',
                // Question-bank and PYQ data live outside ConceptDetail. Until
                // linked by stable conceptId and provenance, report the gap.
                practiceQuestions: 'missing',
                hintsAndSolutions: 'missing',
                officialPyqs: 'missing',
                authoritativeSyllabusMapping: explicitlyTagged
                  ? 'present_unverified'
                  : 'missing',
                notes,
              });
            }
          }
        }
      }
    }
  }

  return records;
}

export const GLOBAL_EXAM_CONCEPT_COVERAGE =
  buildGlobalExamConceptCoverage();

export function getExamConceptCoverage(examTrackId: ExamTrackId) {
  return GLOBAL_EXAM_CONCEPT_COVERAGE.filter(
    (record) => record.examTrackId === examTrackId
  );
}

export function getCoverageSummary(examTrackId: ExamTrackId) {
  const records = getExamConceptCoverage(examTrackId);
  const count = (key: keyof Pick<
    ConceptCoverageRecord,
    | 'theory'
    | 'formulas'
    | 'derivationsOrProofs'
    | 'workedExamples'
    | 'practiceQuestions'
    | 'hintsAndSolutions'
    | 'officialPyqs'
    | 'authoritativeSyllabusMapping'
  >) => ({
    present: records.filter((record) => record[key] === 'present_unverified').length,
    missing: records.filter((record) => record[key] === 'missing').length,
    verified: records.filter((record) => record[key] === 'verified').length,
  });

  return {
    examTrackId,
    indexedConcepts: records.length,
    theory: count('theory'),
    formulas: count('formulas'),
    derivationsOrProofs: count('derivationsOrProofs'),
    workedExamples: count('workedExamples'),
    practiceQuestions: count('practiceQuestions'),
    hintsAndSolutions: count('hintsAndSolutions'),
    officialPyqs: count('officialPyqs'),
    authoritativeSyllabusMapping: count('authoritativeSyllabusMapping'),
    completion: 'not_verified' as const,
  };
}
