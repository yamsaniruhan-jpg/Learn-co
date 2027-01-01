import { QuestionBankItem } from '../../src/types/curriculum';

/**
 * Editorially paraphrased Mathematics PYQs. Each entry is checked against
 * the official paper and final key linked in officialProvenance.
 * The wording is intentionally not a verbatim reproduction.
 */
export const VERIFIED_JEE_ADVANCED_2026_MATHEMATICS_PYQS: QuestionBankItem[] = [
  {
    id: 'q-pyq-jeea-2026-p1-math-q1',
    subjectId: 'math',
    examTracks: ['jee_advanced'],
    chapterId: 'math-ch-completion-advanced-depth',
    topicId: 'math-topic-advanced-depth-1',
    subtopicId: 'math-sub-advanced-depth-1',
    conceptId: 'math-advanced-derivative-extrema',
    difficulty: 'hard',
    questionType: 'single_choice',
    questionText: 'For x>0, let f(x)=√x ln(x)−x+1. Which statement correctly describes the local extrema of f on its domain?',
    options: [
      'f has a local maximum in (0,∞)',
      'f has a local minimum in (0,∞)',
      'f has both a local maximum and a local minimum',
      'f has neither a local maximum nor a local minimum'
    ],
    correctAnswer: 'f has neither a local maximum nor a local minimum',
    explanation: 'Differentiate: f′(x)=(ln x+2)/(2√x)−1. Put t=√x>0. Then the sign of f′ is the sign of ln(t)+1−t, which is ≤0 by ln t≤t−1, with equality only at t=1. Thus f′ is non-positive and does not change sign at x=1; f is strictly decreasing and has no local extremum.',
    stepByStepSolution: [
      'Differentiate using the product rule: d(√x ln x)/dx=(ln x+2)/(2√x).',
      'Set t=√x, so ln x=2 ln t and 2√x=2t. Hence f′(x)=(ln t+1−t)/t.',
      'For every t>0, ln t≤t−1, with equality only at t=1.',
      'Therefore f′(x)≤0 everywhere and is zero only at x=1; its sign does not change there.',
      'A stationary point without a sign change is not a local maximum or minimum. The correct option is D.'
    ],
    hints: ['Differentiate the product √x ln x carefully.', 'Use the standard inequality ln t≤t−1 for t>0.'],
    tags: ['JEE Advanced 2026', 'official PYQ', 'differentiation', 'monotonicity'],
    source: 'JEE Advanced 2026, Paper 1, Mathematics, Question 1 (editorially paraphrased)',
    sourceType: 'official_pyq',
    officialProvenance: {
      issuingBody: 'Joint Admission Board, JEE Advanced 2026',
      examName: 'JEE Advanced',
      year: 2026,
      paperOrSession: 'Paper 1',
      questionNumber: 'Mathematics Q1',
      officialSourceUrl: 'https://jeeadv.ac.in/past_qps/2026_1_English.pdf',
      answerKeySourceUrl: 'https://jeeadv.ac.in/documents/p1_solutions_final.pdf',
      verificationStatus: 'verified_official'
    },
    verificationStatus: 'verified',
    version: 1
  },
  {
    id: 'q-pyq-jeea-2026-p1-math-q3',
    subjectId: 'math',
    examTracks: ['jee_advanced'],
    chapterId: 'math-ch-completion-core',
    topicId: 'math-topic-completion-9',
    subtopicId: 'math-sub-completion-9',
    conceptId: 'math-completion-matrices',
    difficulty: 'hard',
    questionType: 'single_choice',
    questionText: 'Which of the following 3×3 matrices is obtainable from the identity matrix by a finite sequence of elementary row operations?',
    options: [
      '[[1,1,1],[1,1,1],[1,1,1]]',
      '[[1,1,1],[2,3,4],[1,2,1]]',
      '[[1,1,1],[2,3,4],[2,5,8]]',
      '[[1,1,1],[-1,1,2],[0,2,3]]'
    ],
    correctAnswer: '[[1,1,1],[2,3,4],[1,2,1]]',
    explanation: 'A matrix is obtainable from the identity by elementary row operations exactly when it is invertible, equivalently its determinant is nonzero. The four determinants are 0, −2, 0 and 0 respectively, so only option B qualifies.',
    stepByStepSolution: [
      'Elementary row operations preserve invertibility: each is multiplication by an invertible elementary matrix.',
      'For option B, expand the determinant along the first row: (3−8)−(2−4)+(4−3)=−5+2+1=−2.',
      'Since the determinant is nonzero, option B is invertible and can be reduced to the identity by row operations; reversing those operations constructs it from the identity.',
      'The other three options have determinant zero, so they are singular and cannot be obtained this way.'
    ],
    hints: ['A product of elementary matrices is always invertible.', 'Test the determinant of each candidate.'],
    tags: ['JEE Advanced 2026', 'official PYQ', 'matrices', 'determinants'],
    source: 'JEE Advanced 2026, Paper 1, Mathematics, Question 3 (editorially paraphrased)',
    sourceType: 'official_pyq',
    officialProvenance: {
      issuingBody: 'Joint Admission Board, JEE Advanced 2026',
      examName: 'JEE Advanced',
      year: 2026,
      paperOrSession: 'Paper 1',
      questionNumber: 'Mathematics Q3',
      officialSourceUrl: 'https://jeeadv.ac.in/past_qps/2026_1_English.pdf',
      answerKeySourceUrl: 'https://jeeadv.ac.in/documents/p1_solutions_final.pdf',
      verificationStatus: 'verified_official'
    },
    verificationStatus: 'verified',
    version: 1
  },
  {
    id: 'q-pyq-jeea-2026-p1-math-q11',
    subjectId: 'math',
    examTracks: ['jee_advanced'],
    chapterId: 'math-ch-completion-core',
    topicId: 'math-topic-completion-3',
    subtopicId: 'math-sub-completion-3',
    conceptId: 'math-completion-permutations',
    difficulty: 'hard',
    questionType: 'numerical',
    questionText: 'Ten identical red pens and fourteen identical blue pens are to be distributed among four people, with each person receiving exactly six pens in total. How many distributions are possible?',
    correctAnswer: 206,
    numericalTolerance: 0,
    explanation: 'Let rᵢ be the number of red pens given to person i. Then 0≤rᵢ≤6 and r₁+r₂+r₃+r₄=10; the blue allocation is forced as 6−rᵢ. By stars and bars there are C(13,3) unrestricted nonnegative solutions. Exclude solutions where one rᵢ≥7: for each of four choices, shifting that variable down by 7 leaves a sum of 3, giving C(6,3) solutions. Two variables cannot both be at least 7. Total = C(13,3)−4C(6,3)=286−80=206.',
    stepByStepSolution: [
      'Let r₁,r₂,r₃,r₄ count red pens. Each person then receives 6−rᵢ blue pens, so the blue total is automatically 24−10=14.',
      'We need nonnegative integer solutions of r₁+r₂+r₃+r₄=10 with every rᵢ≤6.',
      'Without upper bounds, stars and bars gives C(10+4−1,4−1)=C(13,3)=286.',
      'For a specified person with rᵢ≥7, put sᵢ=rᵢ−7. The remaining sum is 3, giving C(3+4−1,3)=C(6,3)=20 solutions.',
      'There are four disjoint choices for the person exceeding the bound; two people cannot each receive at least seven red pens because the total is ten.',
      'Subtract: 286−4×20=206.'
    ],
    hints: ['Track only the red-pen allocation; the blue allocation is then determined.', 'Use stars and bars, then inclusion-exclusion for the upper bound.'],
    tags: ['JEE Advanced 2026', 'official PYQ', 'combinatorics', 'stars and bars'],
    source: 'JEE Advanced 2026, Paper 1, Mathematics, Question 11 (editorially paraphrased)',
    sourceType: 'official_pyq',
    officialProvenance: {
      issuingBody: 'Joint Admission Board, JEE Advanced 2026',
      examName: 'JEE Advanced',
      year: 2026,
      paperOrSession: 'Paper 1',
      questionNumber: 'Mathematics Q11',
      officialSourceUrl: 'https://jeeadv.ac.in/past_qps/2026_1_English.pdf',
      answerKeySourceUrl: 'https://jeeadv.ac.in/documents/p1_solutions_final.pdf',
      verificationStatus: 'verified_official'
    },
    verificationStatus: 'verified',
    version: 1
  }
,

  {
    id: 'q-pyq-jeea-2025-p1-math-q1',
    subjectId: 'math',
    examTracks: ['jee_advanced'],
    chapterId: 'math-ch-olympiad-proof-depth',
    topicId: 'math-topic-olympiad-proof-3',
    subtopicId: 'math-sub-olympiad-proof-3',
    conceptId: 'math-olymp-polynomial-roots',
    difficulty: 'hard',
    questionType: 'single_choice',
    questionText: 'Let f and g be monic quartic polynomials whose coefficients of x are 10 and 3 respectively, and whose cubic coefficients are a₃ and b₃. Define h(x)=f(x+1)−g(x+2). If f(x) and g(x) are unequal for every real x, find the coefficient of x³ in h.',
    options: ['8', '2', '−4', '−6'],
    correctAnswer: '−4',
    explanation: 'The difference f(x)−g(x) is a polynomial of degree at most three. Its linear coefficient is 7. Since it has no real zero, it cannot be a genuine cubic (every real cubic has a real root), so its cubic coefficient a₃−b₃ must be zero. The x³ coefficients in f(x+1) and g(x+2) are a₃+4 and b₃+8, respectively. Their difference is −4.',
    stepByStepSolution: [
      'Write f(x)−g(x)=(a₁−b₁)+7x+(a₂−b₂)x²+(a₃−b₃)x³.',
      'A real polynomial of odd degree has at least one real root. The condition f(x)≠g(x) for every real x therefore forces the cubic coefficient to vanish: a₃=b₃.',
      'In f(x+1), the x⁴ term contributes 4x³ and the a₃(x+1)³ term contributes a₃x³. Total coefficient: a₃+4.',
      'In g(x+2), the x⁴ term contributes 8x³ and the b₃(x+2)³ term contributes b₃x³. Total coefficient: b₃+8.',
      'Subtract: (a₃+4)−(b₃+8)=a₃−b₃−4=−4.'
    ],
    hints: ['First examine the degree and real roots of f−g.', 'Then expand only the terms that can contribute to x³ after shifting.'],
    tags: ['JEE Advanced 2025', 'official PYQ', 'polynomial coefficients', 'proof'],
    source: 'JEE Advanced 2025, Paper 1, Mathematics, Question 1 (editorially paraphrased)',
    sourceType: 'official_pyq',
    officialProvenance: {
      issuingBody: 'Joint Admission Board, JEE Advanced 2025',
      examName: 'JEE Advanced',
      year: 2025,
      paperOrSession: 'Paper 1',
      questionNumber: 'Mathematics Q1',
      officialSourceUrl: 'https://jeeadv.ac.in/past_qps/2025_1_English.pdf',
      answerKeySourceUrl: 'https://www.jeeadv.ac.in/documents/p1_solutions_final.pdf',
      verificationStatus: 'verified_official'
    },
    verificationStatus: 'verified',
    version: 1
  }
];
