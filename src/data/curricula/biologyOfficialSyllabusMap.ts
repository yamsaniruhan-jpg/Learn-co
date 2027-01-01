/**
 * Official Biology syllabus crosswalk.
 * IBO has no fixed syllabus: its weighted domains are an indicative coverage
 * guide, while practical themes are announced separately for each edition.
 */
export interface BiologySyllabusUnitMap {
  id: string;
  title: string;
  chapterIds: string[];
  weightPercent?: number;
}
export interface BiologyPracticalCompetency {
  id: string;
  title: string;
  skills: string[];
  relatedChapterIds: string[];
}
export interface BiologyOfficialTrackMap {
  track: 'neet' | 'iapt_exams' | 'nsejs' | 'stem_olympiad';
  exam: string;
  level: string;
  sourceUrl: string;
  mapStatus: 'chapter_crosswalk' | 'broad_level_alignment_only' | 'international_syllabus_review_pending';
  scopeNote?: string;
  units: BiologySyllabusUnitMap[];
  practicalCompetencies?: BiologyPracticalCompetency[];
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

const nsejsBiologyUnits: BiologySyllabusUnitMap[] = [
  { id: 'life-processes', title: 'Life processes: nutrition, respiration, transport and excretion', chapterIds: ['bio-ch-physiology', 'bio-ch-plant-physiology'] },
  { id: 'control-coordination', title: 'Control and coordination in plants and animals', chapterIds: ['bio-ch-physiology'] },
  { id: 'reproduction', title: 'Reproduction in organisms', chapterIds: ['bio-ch-reproduction'] },
  { id: 'heredity-evolution', title: 'Heredity, variation and evolution', chapterIds: ['bio-ch-genetics', 'bio-ch-evolution'] },
  { id: 'organisms-environment', title: 'Organisms, ecosystems and environmental interactions', chapterIds: ['bio-ch-ecology', 'bio-ch-ecology-conservation'] },
  { id: 'cell-foundations', title: 'Cell structure, tissues and biological organisation foundations', chapterIds: ['bio-ch-cell-bio', 'bio-ch-structural-diversity'] }
];

const iboTheoryUnits: BiologySyllabusUnitMap[] = [
  { id: 'ibo-cell-biology', title: 'Cell biology, microbiology and biotechnology', weightPercent: 20, chapterIds: ['bio-ch-cell-bio', 'bio-ch-microbes-applications', 'bio-ch-biotechnology-tools'] },
  { id: 'ibo-plant', title: 'Plant anatomy and physiology (emphasis on seed plants)', weightPercent: 15, chapterIds: ['bio-ch-plant-physiology', 'bio-ch-structural-diversity', 'bio-ch-reproduction'] },
  { id: 'ibo-animal', title: 'Animal anatomy and physiology (emphasis on vertebrates and humans)', weightPercent: 25, chapterIds: ['bio-ch-physiology', 'bio-ch-structural-diversity', 'bio-ch-reproduction'] },
  { id: 'ibo-ethology', title: 'Ethology and animal behaviour', weightPercent: 5, chapterIds: ['bio-ch-diversity-systematics', 'bio-ch-ecology'] },
  { id: 'ibo-genetics-evolution', title: 'Genetics and evolution', weightPercent: 20, chapterIds: ['bio-ch-genetics', 'bio-ch-evolution'] },
  { id: 'ibo-ecology', title: 'Ecology', weightPercent: 10, chapterIds: ['bio-ch-ecology', 'bio-ch-ecology-conservation'] },
  { id: 'ibo-biosystematics', title: 'Biosystematics', weightPercent: 5, chapterIds: ['bio-ch-diversity-systematics'] }
];

const iboPracticalCompetencies: BiologyPracticalCompetency[] = [
  { id: 'science-process', title: 'Scientific process and data analysis', skills: ['observation and measurement', 'hypothesis and prediction', 'experimental design and variable control', 'data tables, graphs and interpretation', 'calculations, precision and uncertainty'], relatedChapterIds: ['bio-ch-ecology', 'bio-ch-plant-physiology'] },
  { id: 'microscopy', title: 'Microscopy and biological observation', skills: ['microscope and stereomicroscope use', 'specimen observation', 'biological drawings and labelled descriptions'], relatedChapterIds: ['bio-ch-cell-bio', 'bio-ch-structural-diversity'] },
  { id: 'cytology', title: 'Cytological methods', skills: ['cell smear and squash concepts', 'staining principles', 'slide preparation and cell identification'], relatedChapterIds: ['bio-ch-cell-bio'] },
  { id: 'plant-methods', title: 'Plant anatomy and physiology methods', skills: ['plant organ observation', 'tissue section interpretation', 'photosynthesis and transpiration investigations'], relatedChapterIds: ['bio-ch-plant-physiology', 'bio-ch-structural-diversity'] },
  { id: 'animal-methods', title: 'Animal anatomy, physiology and behaviour methods', skills: ['anatomical observation', 'physiological data interpretation', 'behavioural observation and sampling'], relatedChapterIds: ['bio-ch-physiology', 'bio-ch-structural-diversity'] },
  { id: 'biochemistry', title: 'Biochemical and analytical methods', skills: ['food-molecule tests', 'chromatography', 'dilution and titration calculations', 'spectrophotometry data interpretation'], relatedChapterIds: ['bio-ch-cell-bio', 'bio-ch-biotechnology-tools'] },
  { id: 'molecular-biology', title: 'Molecular biology and biotechnology methods', skills: ['DNA and protein analysis concepts', 'gel electrophoresis interpretation', 'PCR workflow interpretation', 'sequence and phylogenetic data analysis'], relatedChapterIds: ['bio-ch-genetics', 'bio-ch-biotechnology-tools'] },
  { id: 'ecology-systematics', title: 'Ecology and systematics methods', skills: ['sampling and population estimates', 'diversity indices and ecological data', 'specimen identification and classification'], relatedChapterIds: ['bio-ch-ecology', 'bio-ch-diversity-systematics'] }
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
    exam: 'NSEJS / INJSO — Biology subset',
    level: 'Secondary-level science; broadly CBSE Class 10',
    sourceUrl: 'https://olympiads.hbcse.tifr.res.in/syllabus/',
    mapStatus: 'chapter_crosswalk',
    scopeNote: 'This is a Biology-only crosswalk. NSEJS/INJSO also assesses Physics, Chemistry and Mathematics; those subjects are not represented here.',
    units: nsejsBiologyUnits
  },
  {
    track: 'stem_olympiad',
    exam: 'International Biology Olympiad (IBO)',
    level: 'International theoretical and experimental Biology Olympiad',
    sourceUrl: 'https://www.ibo-info.org/en/info/rules-guidelines.html',
    mapStatus: 'chapter_crosswalk',
    scopeNote: 'IBO states that it has no fixed syllabus. These seven weighted domains are an indicative theory distribution from its Operational Guidelines; practical topics vary by edition and must be checked against the current host announcement.',
    units: iboTheoryUnits,
    practicalCompetencies: iboPracticalCompetencies
  }
];

/** All referenced LearnCo chapter IDs, exported for validation. */
export const BIOLOGY_SYLLABUS_CROSSWALK_CHAPTERS = [
  ...new Set(BIOLOGY_OFFICIAL_SYLLABUS_MAP.flatMap((track) =>
    [...track.units.flatMap((unit) => unit.chapterIds),
      ...(track.practicalCompetencies ?? []).flatMap((competency) => competency.relatedChapterIds)]
  ))
];
