import { QuestionBankItem } from '../../src/types/curriculum';

/**
 * Editorially paraphrased Mathematics PYQs. Each entry is checked against
 * the official paper and final key linked in officialProvenance.
 * The wording is intentionally not a verbatim reproduction.
 */
export const VERIFIED_JEE_ADVANCED_MATHEMATICS_PYQS: QuestionBankItem[] = [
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
    explanation: 'The answer is f has neither a local maximum nor a local minimum. Differentiate: f′(x)=(ln x+2)/(2√x)−1. Put t=√x>0. Then the sign of f′ is the sign of ln(t)+1−t, which is ≤0 by ln t≤t−1, with equality only at t=1. Thus f′ is non-positive and does not change sign at x=1; f is strictly decreasing and has no local extremum.',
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
    explanation: 'The answer is [[1,1,1],[2,3,4],[1,2,1]]. A matrix is obtainable from the identity by elementary row operations exactly when it is invertible, equivalently its determinant is nonzero. The four determinants are 0, −2, 0 and 0 respectively, so only option B qualifies.',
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
  ,
  {
    id: 'q-pyq-jeea-2024-p1-math-q1',
    subjectId: 'math',
    examTracks: ['jee_advanced'],
    chapterId: 'math-ch-completion-core',
    topicId: 'math-topic-completion-13',
    subtopicId: 'math-sub-completion-13',
    conceptId: 'math-completion-differential-equations',
    difficulty: 'hard',
    questionType: 'single_choice',
    questionText: 'A continuously differentiable function f on (0,∞) satisfies f(1)=2 and, for every x>0, the limit as t approaches x of [t¹⁰f(x)−x¹⁰f(t)]/[t⁹−x⁹] equals 1. Which expression gives f(x)?',
    options: [
      '31/(11x) − (9/11)x¹⁰',
      '9/(11x) + (13/11)x¹⁰',
      '−9/(11x) + (31/11)x¹⁰',
      '13/(11x) + (9/11)x¹⁰'
    ],
    correctAnswer: '9/(11x) + (13/11)x¹⁰',
    explanation: 'The answer is 9/(11x) + (13/11)x¹⁰. Differentiate numerator and denominator with respect to t and take t→x. This gives 10xf(x)−x²f′(x)=9, or f′−10f/x=−9/x². The integrating factor is x⁻¹⁰. Using f(1)=2 fixes the integration constant at 13/11.',
    stepByStepSolution: [
      'Apply L’Hôpital’s rule in the variable t: [10t⁹f(x)−x¹⁰f′(t)]/[9t⁸].',
      'Set t=x: (10xf(x)−x²f′(x))/9=1.',
      'Rearrange to f′−(10/x)f=−9/x².',
      'Use integrating factor x⁻¹⁰: d(fx⁻¹⁰)/dx=−9x⁻¹².',
      'Integrate: f(x)x⁻¹⁰=(9/11)x⁻¹¹+C, hence f(x)=9/(11x)+Cx¹⁰.',
      'Apply f(1)=2 to obtain C=13/11.'
    ],
    hints: ['Treat x as a constant and differentiate the limit quotient with respect to t.', 'The resulting relation is a first-order linear differential equation.'],
    tags: ['JEE Advanced 2024', 'official PYQ', 'differential equations', 'L’Hôpital'],
    source: 'JEE Advanced 2024, Paper 1, Mathematics, Question 1 (editorially paraphrased)',
    sourceType: 'official_pyq',
    officialProvenance: {
      issuingBody: 'Joint Admission Board, JEE Advanced 2024',
      examName: 'JEE Advanced',
      year: 2024,
      paperOrSession: 'Paper 1',
      questionNumber: 'Mathematics Q1',
      officialSourceUrl: 'https://jeeadv.ac.in/past_qps/2024_1_English.pdf',
      answerKeySourceUrl: 'https://jeeadv.ac.in/documents/Paper1_English_2024_With_Final_Keys.pdf',
      verificationStatus: 'verified_official'
    },
    verificationStatus: 'verified',
    version: 1
  },
  {
    id: 'q-pyq-jeea-2024-p1-math-q2',
    subjectId: 'math',
    examTracks: ['jee_advanced'],
    chapterId: 'math-ch-completion-core',
    topicId: 'math-topic-completion-4',
    subtopicId: 'math-sub-completion-4',
    conceptId: 'math-completion-probability',
    difficulty: 'medium_hard',
    questionType: 'single_choice',
    questionText: 'A student answers every true/false quiz question. They always answer correctly when they know the answer and otherwise guess. The chance of a correct guess is 1/2. Given that an answer is correct, the probability it was guessed is 1/6. What is the probability that the student knew the answer?',
    options: ['1/12', '1/7', '5/7', '5/12'],
    correctAnswer: '5/7',
    explanation: 'Let G mean guessed and K mean known. If P(G)=p, then P(G∩correct)=p/2 and P(correct)=1−p/2. The condition (p/2)/(1−p/2)=1/6 gives p=2/7, so P(K)=5/7.',
    stepByStepSolution: [
      'Let p=P(G), so P(K)=1−p.',
      'A guessed answer is correct with probability 1/2, so P(G∩C)=p/2.',
      'Known answers are always correct, hence P(C)=1−p+p/2=1−p/2.',
      'Use P(G|C)=P(G∩C)/P(C)=1/6: (p/2)/(1−p/2)=1/6.',
      'Solve 3p=1−p/2, giving p=2/7.',
      'Therefore P(K)=1−p=5/7.'
    ],
    hints: ['Use total probability to express P(correct) in terms of P(guess).', 'Apply Bayes’ theorem to the conditional probability supplied.'],
    tags: ['JEE Advanced 2024', 'official PYQ', 'Bayes theorem', 'conditional probability'],
    source: 'JEE Advanced 2024, Paper 1, Mathematics, Question 2 (editorially paraphrased)',
    sourceType: 'official_pyq',
    officialProvenance: {
      issuingBody: 'Joint Admission Board, JEE Advanced 2024',
      examName: 'JEE Advanced',
      year: 2024,
      paperOrSession: 'Paper 1',
      questionNumber: 'Mathematics Q2',
      officialSourceUrl: 'https://jeeadv.ac.in/past_qps/2024_1_English.pdf',
      answerKeySourceUrl: 'https://jeeadv.ac.in/documents/Paper1_English_2024_With_Final_Keys.pdf',
      verificationStatus: 'verified_official'
    },
    verificationStatus: 'verified',
    version: 1
  }

  ,
  {
    id: 'q-pyq-jeea-2023-p1-math-q1',
    subjectId: 'math',
    examTracks: ['jee_advanced'],
    chapterId: 'math-ch-completion-foundations',
    topicId: 'math-topic-foundation-2',
    subtopicId: 'math-sub-foundation-2',
    conceptId: 'math-foundation-functions-inverse',
    difficulty: 'hard',
    questionType: 'multiple_choice',
    questionText: 'Let S be the union of three disjoint open intervals (0,1), (1,2), and (3,4), and let T={0,1,2,3}. Which statements are true?',
    options: [
      'There are infinitely many functions from S to T.',
      'There are infinitely many strictly increasing functions from S to T.',
      'There are at most 120 continuous functions from S to T.',
      'Every continuous function from S to T is differentiable.'
    ],
    correctAnswer: [
      'There are infinitely many functions from S to T.',
      'There are at most 120 continuous functions from S to T.',
      'Every continuous function from S to T is differentiable.'
    ],
    explanation: 'The correct answers are There are infinitely many functions from S to T.,There are at most 120 continuous functions from S to T.,Every continuous function from S to T is differentiable. S is infinite while T is finite, so arbitrary assignments give infinitely many functions. A strictly increasing map from S to a four-element ordered set is impossible because S contains arbitrarily many ordered points. Since each connected interval component must map continuously into a discrete finite set, a continuous map is constant on each of the three components. There are 4³=64 such maps, and each is differentiable at every point of S with derivative zero.',
    stepByStepSolution: [
      'S contains infinitely many elements, so varying the image of points across S produces infinitely many functions S→T.',
      'A strictly increasing function would need distinct increasing images for any five ordered points of S, but T has only four elements. Thus statement B is false.',
      'A continuous image of a connected interval is connected. The only connected subsets of the discrete finite set T are singletons, so the function is constant on each of the three interval components.',
      'There are four choices for the constant value on each of three components, giving 4³=64 continuous functions, which is at most 120.',
      'A function constant on each open component is differentiable at every point in S, with derivative zero.'
    ],
    hints: ['Use connectedness: what can a continuous image of an interval look like inside a finite discrete set?', 'For strict increase, compare five ordered domain points with the four available codomain values.'],
    tags: ['JEE Advanced 2023', 'official PYQ', 'functions', 'continuity', 'multiple select'],
    source: 'JEE Advanced 2023, Paper 1, Mathematics, Question 1 (editorially paraphrased)',
    sourceType: 'official_pyq',
    officialProvenance: {
      issuingBody: 'Joint Admission Board, JEE Advanced 2023',
      examName: 'JEE Advanced',
      year: 2023,
      paperOrSession: 'Paper 1',
      questionNumber: 'Mathematics Q1',
      officialSourceUrl: 'https://jeeadv.ac.in/past_qps/2023_1_English.pdf',
      answerKeySourceUrl: 'https://jeeadv.ac.in/documents/Paper1_Final_Answer_Keys.pdf',
      verificationStatus: 'verified_official'
    },
    verificationStatus: 'verified',
    version: 1
  }

];
