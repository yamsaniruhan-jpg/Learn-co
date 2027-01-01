import type { ChapterAddition } from './curriculumExpansion';

/**
 * Official Biology syllabus crosswalk.
 * The chapter links below identify LearnCo curriculum destinations; they do not
 * imply that every olympiad practical/experimental competency is already covered.
 */
export interface BiologySyllabusUnitMap {
  id: string;
  title: string;
  chapterIds: string[];
}
export interface BiologyOfficialTrackMap {
  track: 'neet' | 'iapt_exams' | 'nsejs' | 'stem_olympiad';
  exam: string;
  level: string;
  sourceUrl: string;
  mapStatus: 'chapter_crosswalk' | 'broad_level_alignment_only' | 'international_syllabus_review_pending';
  units: BiologySyllabusUnitMap[];
}

const nsebUnits: BiologySyllabusUnitMap[] = [
  { id: 'diversity', title: 'Diversity of living organisms and classification', chapterIds: ['bio-ch-diversity-systematics'] },
  { id: 'structural-organisation', title: 'Structural organisation in plants and animals', chapterIds: ['bio-ch-structural-diversity'] },
  { id: 'cell', title: 'Cell structure, biomolecules, cell cycle and division', chapterIds: ['bio-ch-cell-bio'] },
  { id: 'plant-physiology', title: 'Plant transport, nutrition, photosynthesis, respiration and growth', chapterIds: ['bio-ch-plant-physiology'] },
  { id: 'human-physiology', title: 'Human physiology and coordination', chapterIds: ['bio-ch-physiology'] },
  { id: 'reproduction', title: 'Plant and human reproduction and reproductive health', chapterIds: ['bio-ch-reproduction'] },
  { id: 'genetics-evolution', title: 'Inheritance, molecular genetics and evolution', chapterIds: ['bio-ch-genetics', 'bio-ch-evolution'] },
  { id: 'human-welfare', title: 'Human health, disease and microbes in human welfare', chapterIds: ['bio-ch-human-health', 'bio-ch-microbes-applications'] },
  { id: 'biotechnology', title: 'Biotechnology principles, applications and biosafety', chapterIds: ['bio-ch-biotechnology-tools'] },
  { id: 'ecology', title: 'Organisms, populations, ecosystems and conservation', chapterIds: ['bio-ch-ecology-conservation', 'bio-ch-ecology'] }
];

export const BIOLOGY_OFFICIAL_SYLLABUS_MAP: BiologyOfficialTrackMap[] = [
  {
    track: 'neet',
    exam: 'NEET (UG) 2026 Biology',
    level: 'NMC-published NEET-UG 2026 syllabus',
    sourceUrl: 'https://neet.nta.nic.in/document/syllabus-for-neet-ug-2026-examination/',
    mapStatus: 'chapter_crosswalk',
    units: [
      { id: 'diversity', title: 'Diversity in the Living World', chapterIds: ['bio-ch-diversity-systematics'] },
      { id: 'structural-organisation', title: 'Structural Organisation in Animals and Plants', chapterIds: ['bio-ch-structural-diversity'] },
      { id: 'cell', title: 'Cell Structure and Function', chapterIds: ['bio-ch-cell-bio'] },
      { id: 'plant-physiology', title: 'Plant Physiology', chapterIds: ['bio-ch-plant-physiology'] },
      { id: 'human-physiology', title: 'Human Physiology', chapterIds: ['bio-ch-physiology'] },
      { id: 'reproduction', title: 'Reproduction', chapterIds: ['bio-ch-reproduction'] },
      { id: 'genetics-evolution', title: 'Genetics and Evolution', chapterIds: ['bio-ch-genetics', 'bio-ch-evolution'] },
      { id: 'human-welfare', title: 'Biology and Human Welfare', chapterIds: ['bio-ch-human-health', 'bio-ch-microbes-applications'] },
      { id: 'biotechnology', title: 'Biotechnology and Its Applications', chapterIds: ['bio-ch-biotechnology-tools'] },
      { id: 'ecology', title: 'Ecology and Environment', chapterIds: ['bio-ch-ecology-conservation', 'bio-ch-ecology'] }
    ]
  },
  {
    track: 'iapt_exams',
    exam: 'NSEB / INBO',
    level: 'Senior-secondary Biology; broadly CBSE Class 12 plus lower-class foundations',
    sourceUrl: 'https://olympiads.hbcse.tifr.res.in/syllabus/',
    mapStatus: 'chapter_crosswalk',
    units: nsebUnits
  },
  {
    track: 'nsejs',
    exam: 'NSEJS / INJSO',
    level: 'Secondary-level science and mathematics; broadly CBSE Class 10',
    sourceUrl: 'https://olympiads.hbcse.tifr.res.in/syllabus/',
    mapStatus: 'broad_level_alignment_only',
    units: nsebUnits.map((unit) => ({
      ...unit,
      title: 'Junior-level foundations related to: ' + unit.title
    }))
  },
  {
    track: 'stem_olympiad',
    exam: 'International Biology Olympiad (IBO)',
    level: 'International theoretical and experimental Biology Olympiad',
    sourceUrl: 'https://www.ibo-info.org/en/',
    mapStatus: 'international_syllabus_review_pending',
    units: []
  }
];

/** Exported for validation and future detailed per-topic syllabus audits. */
export const BIOLOGY_SYLLABUS_CROSSWALK_CHAPTERS = [
  ...new Set(BIOLOGY_OFFICIAL_SYLLABUS_MAP.flatMap((track) =>
    track.units.flatMap((unit) => unit.chapterIds)
  ))
];
