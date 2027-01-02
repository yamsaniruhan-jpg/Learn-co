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
    explanation: 'The correct assignment is A = KMnO₄; B = K₂MnO₄; C = MnO₂, as recorded in the IAPT/ACT final answer key for Paper Code 31, Question 2 (option (a)).',
    stepByStepSolution: [
      'Identify the source paper as NSEC 2026, Paper Code 31, Question 2.',
      'Check the final, not tentative, IAPT/ACT answer key.',
      'The final key records option (a): A = KMnO₄; B = K₂MnO₄; C = MnO₂.'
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
    explanation: 'The official key selects option (b): Tetrahedral, lacking a plane of symmetry; the forms are non-superimposable, describing a chiral tetrahedral arrangement.',
    stepByStepSolution: [
      'Recognise that non-superimposable mirror-related forms indicate chirality.',
      'A tetrahedral arrangement can be chiral when its ligand environment lacks the relevant symmetry plane.',
      'The IAPT/ACT final key records option (b): Tetrahedral, lacking a plane of symmetry; the forms are non-superimposable.'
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
    explanation: 'The answer is Polar B–N bonds: the B–N bonds are polar because boron and nitrogen have different electronegativities; this makes borazine more susceptible to hydrolysis than benzene.',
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

const paper2025Url = 'https://iapt.org.in/wp-content/uploads/images/NSEC_-_2025_Set_311.pdf';
const key2025Url = 'https://iapt.org.in/wp-content/uploads/images/NSEC_-_2025_Final_Answer_Key.pdf';

function nsec2025Question(
  id: string, questionNumber: string, chapterId: string, topicId: string, conceptId: string,
  stem: string, options: string[], answer: string, explanation: string, steps: string[]
): QuestionBankItem {
  return {
    id, subjectId: 'chemistry', examTracks: ['iapt_exams'],
    chapterId, topicId, conceptId, difficulty: 'hard', questionType: 'single_choice',
    questionText: stem, options, correctAnswer: answer, explanation,
    stepByStepSolution: steps, hints: ['Use the chemical principle and verify against the final official key.'],
    tags: ['NSEC 2025', 'Official PYQ', 'Paper Code 31'],
    source: `NSEC 2025 Paper Code 31, Question ${questionNumber} (editorially paraphrased)`,
    sourceType: 'official_pyq',
    officialProvenance: {
      issuingBody: 'Association of Chemistry Teachers / Indian Association of Physics Teachers',
      examName: 'National Standard Examination in Chemistry (NSEC)',
      year: 2025, paperOrSession: 'Paper Code 31', questionNumber,
      officialSourceUrl: paper2025Url, answerKeySourceUrl: key2025Url,
      verificationStatus: 'verified_official'
    },
    verificationStatus: 'verified', version: 1
  };
}

/** Selected NSEC 2025 Paper Code 31 items, paraphrased and matched to the final key. */
export const VERIFIED_NSEC_2025_CHEMISTRY_PYQS: QuestionBankItem[] = [
  nsec2025Question(
    'nsec-2025-31-q1','1','chem-ch-atomic-bonding-extended','chem-topic-quantum-atom','chem-concept-periodic-trends',
    'Among Ca, V, Cr and Mn, which element has the highest second ionisation energy?',
    ['V','Ca','Cr','Mn'],'Cr',
    'The final NSEC 2025 key gives option (c), Cr. The unusually stable half-filled 3d configuration of Cr⁺ makes removal of the next electron energetically demanding.',
    ['Identify the electron configuration of the singly charged ions.','Cr⁺ has a 3d⁵ arrangement.','Removing an electron disrupts this particularly stable half-filled subshell; the official final key records option (c).']
  ),
  nsec2025Question(
    'nsec-2025-31-q2','2','chem-ch-atomic-bonding-extended','chem-topic-bonding-shape','chem-concept-vsepr-hybridisation',
    'Which of the following molecules has a non-zero permanent dipole moment?',
    ['BF₃','XeF₄','SiF₄','SF₄'],'SF₄',
    'The final NSEC 2025 key gives option (d). SF₄ has a seesaw molecular shape, so its bond dipoles do not cancel.',
    ['Determine the molecular geometry of each candidate.','BF₃, XeF₄ and SiF₄ have symmetric arrangements whose bond dipoles cancel.','SF₄ is seesaw-shaped and polar; the final key records option (d).']
  ),
  nsec2025Question(
    'nsec-2025-31-q10','10','chem-ch-quantum-structure-detail','chem-topic-atomic-models','chem-concept-molecular-orbital-bond-order',
    'For the species O₂⁺, O₂⁻, CO and O₂²⁻, which sequence gives their bond orders in that order?',
    ['3, 1.5, 3, 1','2, 2.5, 1, 1','1.5, 2.5, 3, 2','2.5, 1.5, 3, 1'],'2.5, 1.5, 3, 1',
    'The final key gives option (d): 2.5, 1.5, 3, 1. MO electron counting gives bond orders 2.5 for O₂⁺ and 1.5 for O₂⁻; CO has bond order 3 and peroxide O₂²⁻ has bond order 1.',
    ['Apply the molecular-orbital bond-order expression (bonding electrons − antibonding electrons)/2.','Removing one electron from O₂ increases bond order to 2.5; adding one lowers it to 1.5.','CO is conventionally assigned bond order 3, while O₂²⁻ has bond order 1.','The resulting sequence is 2.5, 1.5, 3, 1.']
  ),
  nsec2025Question(
    'nsec-2025-31-q12','12','chem-ch-practical-analytical-extended','chem-topic-volumetric-qualitative','chem-concept-qualitative-inorganic-analysis',
    'A 1.25 g sample containing 1.25 g CaCO₃ is made up to 1.00 L. A 10.0 mL aliquot is titrated with 0.0198 M EDTA in a 1:1 Ca²⁺:EDTA reaction. What pair matches the calculated EDTA volume and sample concentration?',
    ['6.31 mL and 0.125 M','10.00 mL and 0.0125 M','6.31 mL and 0.0125 M','10.00 mL and 0.125 M'],'6.31 mL and 0.0125 M',
    'The final key gives option (c): 6.31 mL and 0.0125 M. The 1.25 g CaCO₃ in 1.00 L corresponds to 0.0125 mol L⁻¹. A 10.0 mL aliquot contains 1.25×10⁻⁴ mol, requiring 6.31 mL of 0.0198 M EDTA.',
    ['Calculate total CaCO₃ amount: 1.25 g / 100.0 g mol⁻¹ = 0.0125 mol.','Divide by 1.00 L to obtain 0.0125 M.','The 10.0 mL aliquot contains 1.25×10⁻⁴ mol.','For 1:1 complexation, V= n/C = 0.000125/0.0198 L ≈ 6.31 mL.']
  )
];

const paper2024Url = 'https://mail.iapt.org.in/images/nse_2024/NSEC_-_2024_Set_31.pdf';
const key2024Url = 'https://iapt.org.in/wp-content/uploads/NSEC_-__2024_Final_Answer_Key.pdf';

export const OFFICIAL_NSEC_CHEMISTRY_ARCHIVE = [
  {year:2026,paperCode:'31',paperUrl:paperUrl,answerKeyUrl:keyUrl,selectedQuestions:4},
  {year:2025,paperCode:'31',paperUrl:paper2025Url,answerKeyUrl:key2025Url,selectedQuestions:4},
  {year:2024,paperCode:'31',paperUrl:paper2024Url,answerKeyUrl:key2024Url,selectedQuestions:2}
] as const;

/** Selected NSEC 2024 Paper Code 31 questions, editorially paraphrased. */
export const VERIFIED_NSEC_2024_CHEMISTRY_PYQS: QuestionBankItem[] = [
  {
    id: 'nsec-2024-31-q3', subjectId: 'chemistry', examTracks: ['iapt_exams'],
    chapterId: 'chem-ch-physical-chemistry-extended',
    topicId: 'chem-topic-kinetics', conceptId: 'chem-concept-rate-law-order',
    difficulty: 'medium_hard', questionType: 'single_choice',
    questionText: 'For a first-order reaction, lowering the temperature from 25 °C to −10 °C decreases the rate constant by a factor of 8.2. If the half-life at 25 °C is 3.2 h, what is the half-life at −10 °C?',
    options: ['12.8 h','19.8 h','26.2 h','23.4 min'],
    correctAnswer: '26.2 h',
    explanation: 'The final NSEC 2024 Paper Code 31 key gives option (c): 26.2 h. For a first-order reaction, t₁/₂ = ln 2/k, so an 8.2-fold decrease in k increases the half-life by 8.2.',
    stepByStepSolution: [
      'For a first-order reaction, half-life is inversely proportional to the rate constant.',
      'The rate constant becomes 1/8.2 of its original value.',
      'New half-life = 8.2 × 3.2 h = 26.24 h, approximately 26.2 h.'
    ],
    hints: ['Use the first-order half-life relation rather than the general reaction-rate intuition.'],
    tags: ['NSEC 2024','Chemical kinetics','Official PYQ','Paper Code 31'],
    source: 'NSEC 2024 Paper Code 31, Question 3 (editorially paraphrased)',
    sourceType: 'official_pyq',
    officialProvenance: {
      issuingBody: 'Association of Chemistry Teachers / Indian Association of Physics Teachers',
      examName: 'National Standard Examination in Chemistry (NSEC)',
      year: 2024, paperOrSession: 'Paper Code 31', questionNumber: '3',
      officialSourceUrl: paper2024Url, answerKeySourceUrl: key2024Url,
      verificationStatus: 'verified_official'
    },
    verificationStatus: 'verified', version: 1
  },
  {
    id: 'nsec-2024-31-q4', subjectId: 'chemistry', examTracks: ['iapt_exams'],
    chapterId: 'chem-ch-chemical-equilibrium-core',
    topicId: 'chem-topic-chemical-equilibrium', conceptId: 'chem-concept-dynamic-equilibrium',
    difficulty: 'medium', questionType: 'single_choice',
    questionText: 'An ideal-gas equilibrium is A + B ⇌ C + D. The system initially contains only A and B. Which mole relation must hold at equilibrium, regardless of the initial A:B ratio?',
    options: ['n(C)=n(A)','n(C)+n(D)=n(A)+n(B)','n(C)=n(D)','n(A)=n(B)'],
    correctAnswer: 'n(C)=n(D)',
    explanation: 'The final NSEC 2024 Paper Code 31 key gives option (c): n(C)=n(D). Starting with no C or D, the forward extent creates C and D in equal stoichiometric amounts.',
    stepByStepSolution: [
      'Let the forward extent of reaction be ξ.',
      'Because the stoichiometric coefficients of C and D are both +1, n(C)=ξ and n(D)=ξ.',
      'Therefore n(C)=n(D), independent of the initial amounts of A and B.'
    ],
    hints: ['Use the reaction extent and stoichiometric coefficients.'],
    tags: ['NSEC 2024','Chemical equilibrium','Stoichiometry','Official PYQ','Paper Code 31'],
    source: 'NSEC 2024 Paper Code 31, Question 4 (editorially paraphrased)',
    sourceType: 'official_pyq',
    officialProvenance: {
      issuingBody: 'Association of Chemistry Teachers / Indian Association of Physics Teachers',
      examName: 'National Standard Examination in Chemistry (NSEC)',
      year: 2024, paperOrSession: 'Paper Code 31', questionNumber: '4',
      officialSourceUrl: paper2024Url, answerKeySourceUrl: key2024Url,
      verificationStatus: 'verified_official'
    },
    verificationStatus: 'verified', version: 1
  }
];

