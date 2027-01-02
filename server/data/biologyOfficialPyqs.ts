import type { QuestionBankItem } from '../../src/types/curriculum';

/**
 * Editorially paraphrased NSEB 2026 Paper Code 21 questions.
 * Answers are checked against the IAPT/ATBS final answer key.
 * These are authentic past-paper references, not LearnCo-authored questions.
 */
const sourceUrl = 'https://iapt.org.in/wp-content/uploads/NSEB-2026-Set-21.pdf';
const keyUrl = 'https://iapt.org.in/wp-content/uploads/NSEB-2026-Final-Answer-Key-1.pdf';

function nseb2026(
  id: string,
  questionNumber: number,
  chapterId: string,
  topicId: string,
  conceptId: string,
  questionText: string,
  options: string[],
  correctAnswer: string,
  explanation: string,
  difficulty: QuestionBankItem['difficulty'] = 'medium'
): QuestionBankItem {
  return {
    id,
    subjectId: 'biology',
    examTracks: ['iapt_exams', 'stem_olympiad'],
    chapterId,
    topicId,
    conceptId,
    difficulty,
    questionType: 'single_choice',
    questionText,
    options,
    correctAnswer,
    explanation,
    stepByStepSolution: [
      'Identify the biological principle tested by the question.',
      'Evaluate each option against the stated biological evidence.',
      'Select the option consistent with the official final answer key.'
    ],
    hints: [
      'Identify the defining structure or mechanism before evaluating the options.',
      'Eliminate options that contradict the biological evidence.'
    ],
    tags: ['NSEB', 'NSEB 2026', 'Official PYQ', 'Paper Code 21'],
    source: 'NSEB 2026 Paper Code 21 — editorially paraphrased from the official paper',
    sourceType: 'official_pyq',
    officialProvenance: {
      issuingBody: 'Indian Association of Physics Teachers / Association of Teachers in Biological Sciences',
      examName: 'National Standard Examination in Biology (NSEB)',
      year: 2026,
      paperOrSession: 'Paper Code 21',
      questionNumber: String(questionNumber),
      officialSourceUrl: sourceUrl,
      answerKeySourceUrl: keyUrl,
      verificationStatus: 'verified_official'
    },
    verificationStatus: 'verified',
    version: 1
  };
}

export const VERIFIED_NSEB_2026_BIOLOGY_PYQS: QuestionBankItem[] = [
  nseb2026(
    'pyq-nseb-2026-p21-q1', 1, 'bio-ch-diversity-systematics',
    'bio-topic-animal-kingdom-diagnostic', 'bio-neet-animal-phyla',
    'A Venn diagram compares diagnostic body-plan features across animal phyla. Which pairing of phyla best fits the two indicated groups?',
    ['A: Cnidaria and Ctenophora; B: Echinodermata', 'A: Arthropoda and Ctenophora; B: Echinodermata', 'A: Annelida and Cnidaria; B: Mollusca', 'A: Mollusca and Ctenophora; B: Annelida'],
    'A: Cnidaria and Ctenophora; B: Echinodermata',
    'The answer is A: Cnidaria and Ctenophora; B: Echinodermata. The official key gives option A. The classification depends on matching the shared diagnostic characters in the diagram to the characteristic body plans of the named phyla.'
  ),
  nseb2026(
    'pyq-nseb-2026-p21-q2', 2, 'bio-ch-physiology',
    'bio-topic-human-systems', 'bio-concept-nephron-osmoregulation',
    'If the absorptive epithelial lining of the proximal convoluted tubule were replaced by a thin squamous lining, which consequence is most likely?',
    ['Creatinine would appear in urine', 'Urine would become strongly acidic', 'Glucose could remain in urine, causing glucosuria', 'Plasma proteins would pass into urine'],
    'Glucose could remain in urine, causing glucosuria',
    'The answer is Glucose could remain in urine, causing glucosuria. The official key gives option C. The proximal convoluted tubule normally reabsorbs filtered glucose; loss of its specialised absorptive epithelium can impair this reabsorption.'
  ),
  nseb2026(
    'pyq-nseb-2026-p21-q3', 3, 'bio-ch-diversity-systematics',
    'bio-topic-kingdom-diversity', 'bio-concept-protista-fungi-lichens',
    'Which pair of statements best explains why viruses depend on a living host cell for replication?',
    ['They are small and structurally simple', 'They lack their own protein-synthesis machinery and replicate only inside living host cells', 'They are facultative intracellular parasites and have complete independent metabolism', 'They can reproduce in nutrient medium without cells'],
    'They lack their own protein-synthesis machinery and replicate only inside living host cells',
    'The answer is They lack their own protein-synthesis machinery and replicate only inside living host cells. The official key gives option B. Viruses depend on host-cell machinery for protein synthesis and genome replication.'
  ),
  nseb2026(
    'pyq-nseb-2026-p21-q4', 4, 'bio-ch-physiology',
    'bio-topic-human-systems', 'bio-concept-gas-exchange-transport',
    'A graph compares oxygen-dissociation curves for foetal and adult haemoglobin. Which interpretation best explains the physiological advantage of the difference?',
    ['Adult haemoglobin always has greater oxygen affinity', 'Foetal haemoglobin is less saturated at every oxygen partial pressure', 'Foetal haemoglobin needs a higher oxygen pressure to reach the same saturation', 'The difference supports oxygen transfer from maternal blood to the foetus'],
    'The difference supports oxygen transfer from maternal blood to the foetus',
    'The answer is The difference supports oxygen transfer from maternal blood to the foetus. The official key gives option D. Foetal haemoglobin has a higher oxygen affinity, favouring oxygen uptake across the placenta.'
  ),
  nseb2026(
    'pyq-nseb-2026-p21-q5', 5, 'bio-ch-genetics',
    'bio-topic-genetics-neet-detail', 'bio-neet-lac-operon-gene-regulation',
    'In an E. coli strain, the lac operator is altered so the repressor cannot bind. What is the expected effect on lac-enzyme production across different lactose and glucose conditions?',
    ['Production can occur in all tested conditions', 'Production occurs only when lactose is present', 'Production stops whenever glucose is present', 'Production is absent whenever lactose is absent'],
    'Production can occur in all tested conditions',
    'The answer is Production can occur in all tested conditions. The official key gives option A. If the repressor cannot bind the operator, repression by the LacI protein is lost; glucose can still influence expression through catabolite repression, but the keyed option describes the operator mutation.'
  ),
  nseb2026(
    'pyq-nseb-2026-p21-q6', 6, 'bio-ch-evolution',
    'bio-topic-evolution-evidence-human', 'bio-neet-evolution-evidence',
    'A harmful allele remains relatively common in a malaria-endemic population because heterozygotes gain a survival advantage. Which evolutionary mechanism explains this pattern?',
    ['Directional selection favouring the allele in every genotype', 'Balancing selection through heterozygote advantage', 'Stabilising selection eliminating both homozygotes', 'Genetic drift alone in a large population'],
    'Balancing selection through heterozygote advantage',
    'The answer is Balancing selection through heterozygote advantage. The official key gives option B. Heterozygote advantage can maintain both alleles in a population, a form of balancing selection.'
  ),
  nseb2026(
    'pyq-nseb-2026-p21-q7', 7, 'bio-ch-physiology',
    'bio-topic-human-physiology-systems', 'bio-concept-gas-exchange-transport',
    'As carbon monoxide concentration in an enclosed room rises, measured oxygen saturation falls. Which mechanism best accounts for the trend?',
    ['Carbon monoxide binds haemoglobin with much greater affinity than oxygen, reducing oxygen transport', 'Carbon monoxide increases oxygen solubility in plasma', 'Carbon monoxide causes haemoglobin to release oxygen more readily', 'Carbon monoxide increases oxygen binding sites on haemoglobin'],
    'Carbon monoxide binds haemoglobin with much greater affinity than oxygen, reducing oxygen transport',
    'The answer is Carbon monoxide binds haemoglobin with much greater affinity than oxygen, reducing oxygen transport. The official key gives option A. Carbon monoxide forms carboxyhaemoglobin and competes strongly with oxygen for haemoglobin binding.'
  ),
  nseb2026(
    'pyq-nseb-2026-p21-q8', 8, 'bio-ch-physiology',
    'bio-topic-human-systems', 'bio-concept-nerve-impulse-synapse',
    'An isolated axon can conduct an impulse in either direction, but physiological nerve impulses normally propagate forward. Which feature helps prevent immediate backward propagation?',
    ['Voltage-gated channels exist only at one end of the axon', 'Myelin physically blocks backward conduction', 'The refractory period temporarily prevents recently activated membrane from firing again', 'Neurotransmitters are released along the entire axon'],
    'The refractory period temporarily prevents recently activated membrane from firing again',
    'The answer is The refractory period temporarily prevents recently activated membrane from firing again. The official key gives option C. Recently depolarised membrane enters a refractory state, favouring propagation into the resting membrane ahead.'
  )
];


/**
 * Selected historical NSEB PYQs from official 2023–2025 papers.
 * Wording is editorially paraphrased; answer letters were checked against
 * the matching official paper-code answer keys.
 */
function historicalNseb(
  id: string,
  year: number,
  paperCode: string,
  questionNumber: number,
  sourceUrl: string,
  keyUrl: string,
  chapterId: string,
  topicId: string,
  conceptId: string,
  questionText: string,
  options: string[],
  correctAnswer: string,
  explanation: string
): QuestionBankItem {
  return {
    id,
    subjectId: 'biology',
    examTracks: ['iapt_exams', 'stem_olympiad'],
    chapterId,
    topicId,
    conceptId,
    difficulty: 'medium_hard',
    questionType: 'single_choice',
    questionText,
    options,
    correctAnswer,
    explanation,
    stepByStepSolution: [
      'Identify the biological mechanism or quantitative relationship being tested.',
      'Apply the relevant principle to the information supplied.',
      'Check the selected option against the official final answer key for this paper code.'
    ],
    hints: [
      'Separate the biological principle from the distracting details.',
      'Check the relevant mechanism or calculate the required quantity before choosing.'
    ],
    tags: ['NSEB', `NSEB ${year}`, 'Official PYQ', `Paper Code ${paperCode}`],
    source: `NSEB ${year} Paper Code ${paperCode} — editorially paraphrased from the official paper`,
    sourceType: 'official_pyq',
    officialProvenance: {
      issuingBody: 'Association of Teachers in Biological Sciences / Indian Association of Physics Teachers',
      examName: 'National Standard Examination in Biology (NSEB)',
      year,
      paperOrSession: `Paper Code ${paperCode}`,
      questionNumber: String(questionNumber),
      officialSourceUrl: sourceUrl,
      answerKeySourceUrl: keyUrl,
      verificationStatus: 'verified_official'
    },
    verificationStatus: 'verified',
    version: 1
  };
}

export const VERIFIED_NSEB_HISTORICAL_BIOLOGY_PYQS: QuestionBankItem[] = [
  historicalNseb(
    'pyq-nseb-2023-p21-q1', 2023, '21', 1,
    'https://iapt.org.in/images/nse_2023/NSEB_2023_Set_21.pdf?id=11',
    'https://mail.iapt.org.in/images/nse_2023/NSEB_2023_TENTATIVE_ANSWER_KEY.pdf?id=11',
    'bio-ch-diversity-systematics', 'bio-topic-animal-kingdom-diagnostic', 'bio-neet-animal-phyla',
    'A turtle initially withdraws its head when touched, but stops responding after the same harmless touch is repeated. Which learning process does this demonstrate?',
    ['Classical conditioning', 'Habituation', 'Imprinting', 'Kinesis'],
    'Habituation',
    'The official 2023 Paper Code 21 key gives option B. Habituation is a reduced response to a repeated, harmless stimulus; it is a basic non-associative form of learning.'
  ),
  historicalNseb(
    'pyq-nseb-2023-p21-q2', 2023, '21', 2,
    'https://iapt.org.in/images/nse_2023/NSEB_2023_Set_21.pdf?id=11',
    'https://mail.iapt.org.in/images/nse_2023/NSEB_2023_TENTATIVE_ANSWER_KEY.pdf?id=11',
    'bio-ch-diversity-systematics', 'bio-topic-animal-kingdom-diagnostic', 'bio-neet-animal-phyla',
    'A male stickleback responds aggressively to a red belly or another red object during breeding season. Which example most closely illustrates the same kind of innate releasing stimulus?',
    [
      'Nestling sparrows opening their brightly coloured gape to elicit feeding from parents.',
      'A person regaining balance after slipping.',
      'A dog sitting when its leash is pulled.',
      'An earthworm moving deeper into soil during daylight.'
    ],
    'Nestling sparrows opening their brightly coloured gape to elicit feeding from parents.',
    'The answer is Nestling sparrows opening their brightly coloured gape to elicit feeding from parents. The official 2023 Paper Code 21 key gives option A. A conspicuous sign stimulus can release a stereotyped innate response; the nestling gape acts as a visual cue for parental feeding.'
  ),
  historicalNseb(
    'pyq-nseb-2023-p21-q4', 2023, '21', 4,
    'https://iapt.org.in/images/nse_2023/NSEB_2023_Set_21.pdf?id=11',
    'https://mail.iapt.org.in/images/nse_2023/NSEB_2023_TENTATIVE_ANSWER_KEY.pdf?id=11',
    'bio-ch-cell-bio', 'bio-topic-cell-cycle', 'bio-concept-biomolecule-structure-function',
    'Which sequence gives the predominant cellular locations of chaperonins, spliceosomes and calcium-dependent protein kinases, respectively?',
    [
      'Nucleus; cytoplasm; nucleus.',
      'Cytoplasm; mitochondria; cytoplasm.',
      'Nucleus; cytoplasm; cytoplasm.',
      'Cytoplasm; nucleus; cytoplasm.'
    ],
    'Cytoplasm; nucleus; cytoplasm.',
    'The answer is Cytoplasm; nucleus; cytoplasm. The official 2023 Paper Code 21 key gives option D. Chaperonins assist protein folding in the cytoplasm, spliceosomes process pre-mRNA in the nucleus, and calcium-dependent kinases act in cytoplasmic signalling.'
  ),
  historicalNseb(
    'pyq-nseb-2025-p21-q1', 2025, '21', 1,
    'https://mail.iapt.org.in/images/nse_2025/Question-papers/NSEB_-_2025_Set_211.pdf',
    'https://mail.iapt.org.in/images/nse_2025/Answer_key/NSEB_-_2025_Final_Answer_Key_UPDATED.pdf',
    'bio-ch-plant-physiology', 'bio-topic-photosynthesis-depth', 'bio-concept-light-reactions-photosynthesis',
    'Why can photorespiration increase in C3 plants under hot, dry conditions compared with C4 plants?',
    [
      'Their Rubisco has a stronger preference for oxygen than for carbon dioxide.',
      'C3 plants cannot survive at elevated temperatures.',
      'They cannot concentrate carbon dioxide around Rubisco as effectively, increasing oxygen competition.',
      'Their chloroplasts stop carrying out the Calvin cycle.'
    ],
    'They cannot concentrate carbon dioxide around Rubisco as effectively, increasing oxygen competition.',
    'The answer is They cannot concentrate carbon dioxide around Rubisco as effectively, increasing oxygen competition. The official 2025 Paper Code 21 key gives option C. C4 carbon-concentrating mechanisms reduce oxygenation of Rubisco, whereas C3 plants are more exposed to photorespiration when internal carbon dioxide falls.'
  ),
  historicalNseb(
    'pyq-nseb-2024-p25-q6', 2024, '25', 6,
    'https://www.iapt.org.in/images/nse_2024/NSEB_-_2024_Set_25.pdf',
    'https://mail.iapt.org.in/images/nse_2024/NSEB_-_2024_NCR_Final_Answer_key.pdf',
    'bio-ch-genetics', 'bio-topic-genetics-neet-detail', 'bio-concept-linkage-recombination',
    'A test cross produces 100 offspring: 14 are recombinant and 86 are parental types. What is the estimated map distance between the two linked genes?',
    ['43 cM', '36 cM', '14 cM', '7 cM'],
    '14 cM',
    'Recombination frequency is (14 / 100) × 100 = 14%. One percent recombination corresponds to approximately one map unit, so the estimated distance is 14 cM. The official 2024 Paper Code 25 key gives option C.'
  )
];
