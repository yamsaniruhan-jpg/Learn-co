import { CURRICULUM_DATA } from './curriculumData';
import { ExamTrackId, SubjectCurriculum } from '../types/curriculum';

/**
 * Curriculum coverage register.
 *
 * Provides a per-chapter record that reconciles each chapter to a syllabus
 * basis and reports real content coverage, so that a chapter is never marked
 * complete on title-only. Coverage metrics are computed from the actual
 * curriculum data (not hand-asserted), and the syllabus basis distinguishes
 * confirmed-2027 syllabi from prior-year/standard references.
 *
 * Syllabus basis semantics:
 *   - 'confirmed_2027': the official 2027 syllabus for the relevant exam has
 *     been published and this chapter reconciles to it.
 *   - 'prior_year': the chapter follows the most recent published (pre-2027)
 *     syllabus for the relevant exam.
 *   - 'standard_reference': a platform/general chapter following standard
 *     reference material rather than a single exam's syllabus.
 *
 * As of this build, no Indian exam's 2027 syllabus has been confirmed from an
 * official published source within this environment, so CONFIRMED_2027_TRACKS
 * is empty and exam-specific chapters are recorded as 'prior_year'. This is
 * the honest default; flipping a track into CONFIRMED_2027_TRACKS requires a
 * verified official 2027 syllabus document.
 */

export type SyllabusBasis = 'confirmed_2027' | 'prior_year' | 'standard_reference';

export type CoverageStatus = 'complete' | 'in_progress';

/**
 * Exam tracks whose official 2027 syllabus has been confirmed and reconciled.
 * Empty by default: 2027 syllabi for the Indian exams in scope are not yet
 * published/confirmed from an official source. Documented rather than
 * fabricated.
 */
export const CONFIRMED_2027_TRACKS: ReadonlySet<ExamTrackId> = new Set<ExamTrackId>();

/** Tracks that are exam-specific (use a prior-year or confirmed syllabus). */
const EXAM_SPECIFIC_TRACKS: ReadonlySet<ExamTrackId> = new Set<ExamTrackId>([
  'jee_main', 'jee_advanced', 'nsejs', 'iapt_exams', 'cbse', 'nsep', 'nsec',
  'nseb', 'inpho', 'incho', 'inbo', 'imo', 'sat', 'act', 'ioict', 'zio',
  'zco', 'ielts', 'toefl', 'amc_aime', 'ukmt', 'kvpy', 'neet', 'inmo_rmo',
  'gre_gmat', 'pumac', 'hmmt', 'bamo', 'rmm', 'math_kangaroo', 'seamo',
  'physics_cup', 'aapt', 'usnco', 'cco', 'coci', 'noi', 'boi', 'apio',
  'pte', 'cambridge', 'duolingo', 'ssat', 'psat', 'hiset', 'stat_olympiad',
]);

export interface ChapterCoverageEntry {
  subjectId: string;
  chapterId: string;
  title: string;
  topicCount: number;
  conceptCount: number;
  /** Number of concepts with all required content sections populated. */
  fullyPopulatedConcepts: number;
  /** Concepts missing at least one required content section. */
  gapConcepts: number;
  coverageStatus: CoverageStatus;
  syllabusBasis: SyllabusBasis;
  /** Union of exam tracks across the chapter's concepts. */
  examTracks: ExamTrackId[];
}

/**
 * A concept is "fully populated" only when every required content section is
 * non-empty. This is what prevents a chapter from being marked complete on a
 * title and a summary alone.
 */
function isConceptFullyPopulated(concept: {
  formalDefinition: string;
  intuitiveExplanation: string;
  keyFormulas: Array<{ label: string; latex: string; explanation: string }>;
  workedExamples: unknown[];
  commonPitfalls: unknown[];
  miniCheckQuestion?: unknown;
}): boolean {
  return (
    Boolean(concept.formalDefinition && concept.formalDefinition.trim()) &&
    Boolean(concept.intuitiveExplanation && concept.intuitiveExplanation.trim()) &&
    Array.isArray(concept.keyFormulas) &&
    concept.keyFormulas.length > 0 &&
    concept.keyFormulas.every(
      (f) => Boolean(f.label) && Boolean(f.latex) && Boolean(f.explanation)
    ) &&
    Array.isArray(concept.workedExamples) &&
    concept.workedExamples.length > 0 &&
    Array.isArray(concept.commonPitfalls) &&
    concept.commonPitfalls.length > 0 &&
    Boolean(concept.miniCheckQuestion)
  );
}

function resolveSyllabusBasis(tracks: ExamTrackId[]): SyllabusBasis {
  if (tracks.some((t) => CONFIRMED_2027_TRACKS.has(t))) {
    return 'confirmed_2027';
  }
  if (tracks.some((t) => EXAM_SPECIFIC_TRACKS.has(t))) {
    return 'prior_year';
  }
  return 'standard_reference';
}

function buildCoverageEntry(subject: SubjectCurriculum, chapter: SubjectCurriculum['chapters'][number]): ChapterCoverageEntry {
  const allConcepts: Array<{
    formalDefinition: string;
    intuitiveExplanation: string;
    keyFormulas: Array<{ label: string; latex: string; explanation: string }>;
    workedExamples: unknown[];
    commonPitfalls: unknown[];
    miniCheckQuestion?: unknown;
    examTracks: ExamTrackId[];
  }> = [];

  for (const topic of chapter.topics) {
    for (const subtopic of topic.subtopics) {
      for (const concept of subtopic.concepts) {
        allConcepts.push(concept);
      }
    }
  }

  const trackSet = new Set<ExamTrackId>();
  for (const c of allConcepts) {
    for (const t of c.examTracks) trackSet.add(t);
  }
  const examTracks = [...trackSet];

  const fullyPopulated = allConcepts.filter(isConceptFullyPopulated).length;
  const conceptCount = allConcepts.length;

  // A chapter is 'complete' only when it has concepts AND every concept is
  // fully populated. Title-only chapters (or chapters with summary-only
  // concepts) are 'in_progress'.
  const coverageStatus: CoverageStatus =
    conceptCount > 0 && fullyPopulated === conceptCount ? 'complete' : 'in_progress';

  return {
    subjectId: subject.id,
    chapterId: chapter.id,
    title: chapter.title,
    topicCount: chapter.topics.length,
    conceptCount,
    fullyPopulatedConcepts: fullyPopulated,
    gapConcepts: conceptCount - fullyPopulated,
    coverageStatus,
    syllabusBasis: resolveSyllabusBasis(examTracks),
    examTracks,
  };
}

/**
 * The full coverage register, computed once from CURRICULUM_DATA.
 * Re-exported from the curriculum module so the API and tests share one source.
 */
export const CURRICULUM_COVERAGE_REGISTER: ChapterCoverageEntry[] = (() => {
  const entries: ChapterCoverageEntry[] = [];
  for (const subject of CURRICULUM_DATA) {
    for (const chapter of subject.chapters) {
      entries.push(buildCoverageEntry(subject, chapter));
    }
  }
  return entries;
})();

export function getChapterCoverage(chapterId: string): ChapterCoverageEntry | undefined {
  return CURRICULUM_COVERAGE_REGISTER.find((e) => e.chapterId === chapterId);
}

export function getCoverageSummary(): {
  totalChapters: number;
  completeChapters: number;
  inProgressChapters: number;
  confirmed2027Chapters: number;
  priorYearChapters: number;
  standardReferenceChapters: number;
  totalConcepts: number;
  fullyPopulatedConcepts: number;
} {
  let completeChapters = 0;
  let inProgressChapters = 0;
  let confirmed2027Chapters = 0;
  let priorYearChapters = 0;
  let standardReferenceChapters = 0;
  let totalConcepts = 0;
  let fullyPopulatedConcepts = 0;

  for (const e of CURRICULUM_COVERAGE_REGISTER) {
    if (e.coverageStatus === 'complete') completeChapters += 1;
    else inProgressChapters += 1;
    if (e.syllabusBasis === 'confirmed_2027') confirmed2027Chapters += 1;
    else if (e.syllabusBasis === 'prior_year') priorYearChapters += 1;
    else standardReferenceChapters += 1;
    totalConcepts += e.conceptCount;
    fullyPopulatedConcepts += e.fullyPopulatedConcepts;
  }

  return {
    totalChapters: CURRICULUM_COVERAGE_REGISTER.length,
    completeChapters,
    inProgressChapters,
    confirmed2027Chapters,
    priorYearChapters,
    standardReferenceChapters,
    totalConcepts,
    fullyPopulatedConcepts,
  };
}
