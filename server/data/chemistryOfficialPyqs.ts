import type { QuestionBankItem } from '../../src/types/curriculum';

const paperUrl = 'https://iapt.org.in/wp-content/uploads/NSEC-2026-Set-31.pdf';
const keyUrl = 'https://iapt.org.in/wp-content/uploads/NSEC-2026-Final-Answer-Key-2.pdf';

/**
 * Selected NSEC 2026 Paper Code 31 questions. Wording is editorially
 * paraphrased for LearnCo; answers are checked against the IAPT/ACT final key.
 * Question 1 is omitted because the final key dropped it.
 */
export const VERIFIED_NSEC_2026_CHEMISTRY_PYQS: QuestionBankItem[] = [
  {
    id: 'nsec-2026-31-q2', subjectId: 'chemistry', examTracks: ['iapt_exams'],
    chapterId: 'chem-ch-inorganic-chemistry-extended',
    topicId: 'chem-topic-transition-coordination',
    conceptId: 'chem-concept-permanganate-dichromate',
    difficulty: 'hard', questionType: 'single_choice',
    questionText: 'In the NSEC problem, oxidation of Mn²⁺ by sodium bismuthate in acidic medium produces a dark, diamagnetic manganese species. On heating, it changes to a dark paramagnetic oxide; reaction with thiosulfate gives an insoluble brown oxide. Which assignment matches the official key?',
    options: [
      'A = KMnO₄; B = K₂MnO₄; C = MnO₂',
      'A = K₂MnO₄; B = KMnO₄; C = Mn₂O₃',
      'A = Mn₂O₃; B = K₂MnO₄; C = Mn₃O₄',
      'A = KMnO₄; B = Mn₃O₄; C = MnO₂'
    ],
    correctAnswer: 'A = KMnO₄; B = K₂MnO₄; C = MnO₂',
    explanation: 'The selected assignment is option (a), as recorded in the IAPT/ACT final answer key for Paper Code 31, Question 2.',
    stepByStepSolution: [
      'Identify the source paper as NSEC 2026, Paper Code 31, Question 2.',
      'Check the final, not tentative, IAPT/ACT answer key.',
      'The final key records option (a): KMnO₄, K₂MnO₄ and MnO₂.'
    ],
    hints: ['Use the final answer key; the tentative key is not the final authority.'],
    tags: ['NSEC 2026', 'Inorganic chemistry', 'Redox', 'Official PYQ'],
    source: 'NSEC 2026 Paper Code 31, Question 2 (editorially paraphrased)',
    sourceType: 'official_pyq',
    officialProvenance: {
      issuingBody: 'Indian Association of Physics Teachers / Association of Chemistry Teachers',
      examName: 'National Standard Examination in Chemistry (NSEC)',
      year: 2026, paperOrSession: 'Paper Code 31', questionNumber: '2',
      officialSourceUrl: paperUrl, answerKeySourceUrl: keyUrl,
      verificationStatus: 'verified_official'
    },
    verificationStatus: 'verified', version: 1
  },
  {
    id: 'nsec-2026-31-q3', subjectId: 'chemistry', examTracks: ['iapt_exams'],
    chapterId: 'chem-ch-physical-chemistry-extended',
    topicId: 'chem-topic-kinetics',
    conceptId: 'chem-concept-rate-law-order',
    difficulty: 'medium_hard', questionType: 'single_choice',
    questionText: 'For rate = k[A]²[B], [A] is changed to one-third of its initial value. What factor must multiply [B] so that the new rate is one-third of the original rate?',
    options: ['1/3', '1', '3', '9'],
    correctAnswer: '3',
    explanation: 'The rate factor is (1/3)² × f = 1/3, so f = 3.',
    stepByStepSolution: [
      'Write rate ratio = (1/3)² × ([B]new/[B]old).',
      'Set the ratio equal to 1/3.',
      'Thus (1/9)f = 1/3, giving f = 3.'
    ],
    hints: ['Use the experimentally given rate law and form a rate ratio.'],
    tags: ['NSEC 2026', 'Chemical kinetics', 'Rate law', 'Official PYQ'],
    source: 'NSEC 2026 Paper Code 31, Question 3 (editorially paraphrased)',
    sourceType: 'official_pyq',
    officialProvenance: {
      issuingBody: 'Indian Association of Physics Teachers / Association of Chemistry Teachers',
      examName: 'National Standard Examination in Chemistry (NSEC)',
      year: 2026, paperOrSession: 'Paper Code 31', questionNumber: '3',
      officialSourceUrl: paperUrl, answerKeySourceUrl: keyUrl,
      verificationStatus: 'verified_official'
    },
    verificationStatus: 'verified', version: 1
  },
  {
    id: 'nsec-2026-31-q4', subjectId: 'chemistry', examTracks: ['iapt_exams'],
    chapterId: 'chem-ch-inorganic-chemistry-extended',
    topicId: 'chem-topic-transition-coordination',
    conceptId: 'chem-concept-transition-metal-properties',
    difficulty: 'hard', questionType: 'single_choice',
    questionText: 'A bis(β-diketonato)beryllium(II) complex is reported in two non-superimposable forms. Which structural description accounts for the pair?',
    options: [
      'Square planar with a plane of symmetry',
      'Tetrahedral, lacking a plane of symmetry; the forms are non-superimposable',
      'Tetrahedral with a plane of symmetry',
      'Octahedral with a plane of symmetry'
    ],
    correctAnswer: 'Tetrahedral, lacking a plane of symmetry; the forms are non-superimposable',
    explanation: 'The official key selects option (b), describing a chiral tetrahedral arrangement.',
    stepByStepSolution: [
      'Recognise that non-superimposable mirror-related forms indicate chirality.',
      'A tetrahedral arrangement can be chiral when its ligand environment lacks the relevant symmetry plane.',
      'The IAPT/ACT final key records option (b).'
    ],
    hints: ['Connect non-superimposability with molecular chirality and symmetry.'],
    tags: ['NSEC 2026', 'Coordination chemistry', 'Stereochemistry', 'Official PYQ'],
    source: 'NSEC 2026 Paper Code 31, Question 4 (editorially paraphrased)',
    sourceType: 'official_pyq',
    officialProvenance: {
      issuingBody: 'Indian Association of Physics Teachers / Association of Chemistry Teachers',
      examName: 'National Standard Examination in Chemistry (NSEC)',
      year: 2026, paperOrSession: 'Paper Code 31', questionNumber: '4',
      officialSourceUrl: paperUrl, answerKeySourceUrl: keyUrl,
      verificationStatus: 'verified_official'
    },
    verificationStatus: 'verified', version: 1
  },
  {
    id: 'nsec-2026-31-q5', subjectId: 'chemistry', examTracks: ['iapt_exams'],
    chapterId: 'chem-ch-inorganic-chemistry-extended',
    topicId: 'chem-topic-main-group',
    conceptId: 'chem-concept-s-block-p-block',
    difficulty: 'medium', questionType: 'single_choice',
    questionText: 'Compared with benzene, borazine is more readily hydrolysed mainly because its ring bonds are:',
    options: [
      'More strongly delocalised and non-polar',
      'Polar B–N bonds',
      'Non-existent π bonds',
      'Completely ionic B–N bonds'
    ],
    correctAnswer: 'Polar B–N bonds',
    explanation: 'The B–N bonds are polar because boron and nitrogen have different electronegativities; this makes borazine more susceptible to hydrolysis than benzene.',
    stepByStepSolution: [
      'Compare the electronegativities of boron and nitrogen.',
      'The B–N bonds are polar, unlike the largely non-polar C–C framework of benzene.',
      'The official final key records option (b).'
    ],
    hints: ['Compare bond polarity in B–N and C–C frameworks.'],
    tags: ['NSEC 2026', 'p-Block chemistry', 'Borazine', 'Official PYQ'],
    source: 'NSEC 2026 Paper Code 31, Question 5 (editorially paraphrased)',
    sourceType: 'official_pyq',
    officialProvenance: {
      issuingBody: 'Indian Association of Physics Teachers / Association of Chemistry Teachers',
      examName: 'National Standard Examination in Chemistry (NSEC)',
      year: 2026, paperOrSession: 'Paper Code 31', questionNumber: '5',
      officialSourceUrl: paperUrl, answerKeySourceUrl: keyUrl,
      verificationStatus: 'verified_official'
    },
    verificationStatus: 'verified', version: 1
  }
];
