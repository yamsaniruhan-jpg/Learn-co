import { EXAM_TRACKS } from './curriculumMeta';
import type { ExamTrackId, SubjectId } from '../types/curriculum';

export type SyllabusVerificationState =
  | 'official_current'
  | 'official_prior_year'
  | 'official_update_pending'
  | 'source_not_yet_verified';

export interface ExamSyllabusManifest {
  examTrackId: Exclude<ExamTrackId, 'all'>;
  issuingBody: string | null;
  syllabusYear: number | null;
  syllabusTitle: string | null;
  syllabusSourceUrl: string | null;
  patternYear: number | null;
  patternSourceUrl: string | null;
  subjects: SubjectId[];
  verificationState: SyllabusVerificationState;
  notes: string[];
}

/**
 * The manifest deliberately creates a record for every catalogue exam.
 * Unknown issuing bodies and syllabus URLs remain null until researched from
 * the official authority; no third-party syllabus is silently promoted.
 */
const VERIFIED_OR_PENDING_MANIFESTS: Partial<
  Record<Exclude<ExamTrackId, 'all'>, Omit<ExamSyllabusManifest, 'examTrackId' | 'subjects'>>
> = {
  jee_main: {
    issuingBody: 'National Testing Agency (NTA)',
    syllabusYear: 2027,
    syllabusTitle: 'JEE (Main) 2027 Syllabus',
    syllabusSourceUrl: 'https://jeemain.nta.nic.in/document/syllabus-2027/',
    patternYear: 2027,
    patternSourceUrl: 'https://jeemain.nta.nic.in/document/information-bulletin-2027/',
    verificationState: 'official_current',
    notes: [
      'Official NTA 2027 syllabus and information bulletin are listed on the JEE Main website.',
      'Chapter-to-topic-to-concept mapping still requires line-by-line extraction and validation against the official syllabus document.'
    ]
  },
  neet: {
    issuingBody: 'National Medical Commission (UGMEB); examination conducted by National Testing Agency (NTA)',
    syllabusYear: 2026,
    syllabusTitle: 'NEET (UG) 2026 Syllabus — Chemistry units I–XX',
    syllabusSourceUrl: 'https://neet.nta.nic.in/document/syllabus-for-neet-ug-2026-examination/',
    patternYear: 2026,
    patternSourceUrl: 'https://www.nta.gov.in/uploads/neet_Information_Bulletin_2026_6aee60b758.pdf',
    verificationState: 'official_prior_year',
    notes: [
      'The official NMC syllabus for NEET (UG) 2026 is the latest official syllabus located for this track; do not label it as a 2027 syllabus.',
      'Chemistry spans physical, inorganic, organic and practical chemistry. The curriculum still requires unit-by-unit concept reconciliation and exam-specific depth checks.',
      'The 2027 syllabus and pattern must be checked when the NMC/NTA publish the next official documents.'
    ]
  },
  jee_advanced: {
    issuingBody: 'Joint Admission Board (JAB), conducted by the organising IIT',
    syllabusYear: 2026,
    syllabusTitle: 'JEE (Advanced) 2026 Information Brochure — Annexure I syllabus',
    syllabusSourceUrl: 'https://jeeadv.ac.in/documents/IBEnglish_2026.pdf',
    patternYear: 2026,
    patternSourceUrl: 'https://jeeadv.ac.in/documents/IBEnglish_2026.pdf',
    verificationState: 'official_update_pending',
    notes: [
      'The official JEE (Advanced) 2027 syllabus page currently says it will be updated shortly.',
      'Use the 2026 official brochure only as a clearly labelled prior-year reference until the 2027 syllabus and brochure are published.',
      'The 2026 brochure specifies two compulsory three-hour papers; the 2027 pattern must be rechecked against its own brochure.'
    ]
  }
};

export const EXAM_SYLLABUS_MANIFEST: ExamSyllabusManifest[] = EXAM_TRACKS
  .filter((exam) => exam.id !== 'all')
  .map((exam) => {
    const details = VERIFIED_OR_PENDING_MANIFESTS[exam.id as Exclude<ExamTrackId, 'all'>];
    return {
      examTrackId: exam.id as Exclude<ExamTrackId, 'all'>,
      issuingBody: details?.issuingBody ?? null,
      syllabusYear: details?.syllabusYear ?? null,
      syllabusTitle: details?.syllabusTitle ?? null,
      syllabusSourceUrl: details?.syllabusSourceUrl ?? null,
      patternYear: details?.patternYear ?? null,
      patternSourceUrl: details?.patternSourceUrl ?? null,
      subjects: exam.subjects,
      verificationState: details?.verificationState ?? 'source_not_yet_verified',
      notes: details?.notes ?? [
        'Official issuing body, current syllabus, exam pattern and source links have not yet been verified for this catalogue track.'
      ]
    };
  });

export function getExamSyllabusManifest(examTrackId: Exclude<ExamTrackId, 'all'>) {
  return EXAM_SYLLABUS_MANIFEST.find((entry) => entry.examTrackId === examTrackId);
}

export function getSyllabusResearchQueue() {
  return EXAM_SYLLABUS_MANIFEST.filter(
    (entry) => entry.verificationState !== 'official_current'
  );
}
