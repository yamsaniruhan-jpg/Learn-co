import { SubjectCurriculum, ExamTrack, ExamTrackId } from '../types/curriculum';
import { ENGLISH_CURRICULUM } from './curricula/englishCurriculum';
import { DATA_SCIENCE_CURRICULUM } from './curricula/dataScienceCurriculum';
import { AMPLIFIED_CONCEPTS } from './curricula/amplifiedConcepts';
import { applyCurriculumExpansion, CURRICULUM_EXPANSION } from './curricula/curriculumExpansion';
import { CURRICULUM_EXPANSION_2 } from './curricula/curriculumExpansion2';
import { CURRICULUM_EXPANSION_3 } from './curricula/curriculumExpansion3';
import { CURRICULUM_EXPANSION_4 } from './curricula/curriculumExpansion4';
import { CURRICULUM_EXPANSION_5 } from './curricula/curriculumExpansion5';
import { CURRICULUM_EXPANSION_6 } from './curricula/curriculumExpansion6';
import { OLYMPIAD_EXPANSION_7 } from './curricula/olympiadExpansion7';
import { COMPREHENSIVE_EXAM_EXPANSION_8 } from './curricula/comprehensiveExamExpansion8';
import { PLATFORM_COURSES_EXPANSION } from './curricula/platformCoursesExpansion';
import { COMPETITIVE_EXAM_EXPANSION } from './curricula/competitiveExamsExpansion';
import { COMPETITIVE_EXAM_EXPANSION_2 } from './curricula/competitiveExamsExpansion2';
import {
  CONCEPT_ENRICHMENT,
  CONCEPT_ENRICHMENT_2,
  CONCEPT_ENRICHMENT_3,
  CONCEPT_ENRICHMENT_4,
} from './curricula/conceptEnrichment';

import { COMPUTER_SCIENCE_COMPLETION } from './curricula/computerScienceCompletion';
import { GLOBAL_EXAM_CHEMISTRY_CORE } from './curricula/globalExamChemistryCore';
import { GLOBAL_EXAM_CHEMISTRY_SYLLABUS_GAPS } from './curricula/globalExamChemistrySyllabusGaps';
import { GLOBAL_EXAM_ICHO_CHEMISTRY, ICHO_CORE_CONCEPT_IDS } from './curricula/ichoChemistryCompletion';
import { GLOBAL_EXAM_BIOLOGY_CORE, GLOBAL_EXAM_BIOLOGY_DEPTH } from './curricula/globalExamBiologyCore';
import { GLOBAL_EXAM_BIOLOGY_SYLLABUS_GAPS } from './curricula/globalExamBiologySyllabusGaps';
import { NEET_BIOLOGY_DETAILED_COVERAGE } from './curricula/neetBiologyDetailedCoverage';
import { EXAM_TRACKS } from './curriculumMeta';
import { CONCEPT_DERIVATIONS } from './curricula/conceptDerivations';
import { GLOBAL_EXAM_PHYSICS_EXPANSION } from './curricula/globalExamPhysicsExpansion';
import { GLOBAL_EXAM_KINEMATICS_EXPANSION } from './curricula/globalExamKinematicsExpansion';
import { GLOBAL_EXAM_PHYSICS_COMPLETE_CORE } from './curricula/globalExamPhysicsCompleteCore';
import { GLOBAL_EXAM_PHYSICS_REMAINDER } from './curricula/globalExamPhysicsRemainder';
import { GLOBAL_EXAM_PHYSICS_FOUNDATIONS } from './curricula/globalExamPhysicsFoundations';
import { GLOBAL_EXAM_PHYSICS_ADVANCED } from './curricula/globalExamPhysicsAdvanced';
import { MATHEMATICS_COMPLETION } from './curricula/mathematicsCompletion';
import { MATHEMATICS_SYLLABUS_GAPS } from './curricula/mathematicsSyllabusGaps';
import { MATHEMATICS_ADVANCED_DEPTH } from './curricula/mathematicsAdvancedDepth';
import { MATHEMATICS_OLYMPIAD_PROOF_DEPTH } from './curricula/mathematicsOlympiadProofDepth';
import { MATHEMATICS_FOUNDATION_COMPLETION } from './curricula/mathematicsFoundationCompletion';
import { DATA_SCIENCE_COMPLETION } from './curricula/dataScienceCompletion';
import { ENGLISH_DEPTH_ADDITIONS, DATA_SCIENCE_DEPTH_ADDITIONS, COMPUTER_SCIENCE_DEPTH_ADDITIONS } from './curricula/multiSubjectDepth9';
import { ENGLISH_DEPTH_ADDITIONS_10, DATA_SCIENCE_DEPTH_ADDITIONS_10, COMPUTER_SCIENCE_DEPTH_ADDITIONS_10 } from './curricula/multiSubjectDepth10';
import { ENGLISH_DEPTH_ADDITIONS_11, DATA_SCIENCE_DEPTH_ADDITIONS_11, COMPUTER_SCIENCE_DEPTH_ADDITIONS_11 } from './curricula/multiSubjectDepth11';
import { ENGLISH_DEPTH_ADDITIONS_12, DATA_SCIENCE_DEPTH_ADDITIONS_12, COMPUTER_SCIENCE_DEPTH_ADDITIONS_12 } from './curricula/multiSubjectDepth12';
export { EXAM_TRACKS };

const BASE_CURRICULUM_DATA: SubjectCurriculum[] = [
  // ==========================================
  // MATHEMATICS (6 Chapters)
  // ==========================================
  {
    id: 'math',
    name: 'Mathematics',
    tagline: 'Differential calculus, linear algebra, multivariable optimization, and probability.',
    iconName: 'Calculator',
    color: '#4f46e5',
    chapters: [
      {
        id: 'math-ch-diff-calc',
        subjectId: 'math',
        examTracks: ['all', 'jee_advanced', 'jee_main', 'ap_stem', 'stem_olympiad', 'ai_ml_foundations'],
        title: 'Differential Calculus & Real Analysis',
        sequenceOrder: 1,
        description: 'Rigorous limits, continuity, first and second derivative tests, and extremal optimization.',
        topics: [
          {
            id: 'math-topic-monotonicity',
            chapterId: 'math-ch-diff-calc',
            title: 'Monotonicity & Extrema Optimization',
            description: 'Analyzing sign changes of derivatives, stationary points, and global extrema.',
            conceptCount: 2,
            estimatedHours: 4,
            subtopics: [
              {
                id: 'math-sub-first-deriv',
                title: 'First Derivative Invariants',
                description: 'Sign charts, increasing/decreasing criteria, and critical points.',
                concepts: [
                  {
                    id: 'concept-deriv-inc-dec',
                    subjectId: 'math',
                    examTracks: ['all', 'jee_advanced', 'jee_main', 'ap_stem', 'ai_ml_foundations'],
                    chapterId: 'math-ch-diff-calc',
                    topicId: 'math-topic-monotonicity',
                    subtopicId: 'math-sub-first-deriv',
                    title: 'Monotonicity & First Derivative Test',
                    summary: 'Determine where a function increases or decreases and classify critical points into local extrema.',
                    difficulty: 'medium',
                    estimatedMinutes: 12,
                    xpReward: 25,
                    formalDefinition: 'Let $f$ be continuous on $[a, b]$ and differentiable on $(a, b)$. If $f\'(x) > 0$ for all $x \\in (a, b)$, then $f$ is strictly increasing on $[a, b]$. If $f\'(x) < 0$ for all $x \\in (a, b)$, then $f$ is strictly decreasing on $[a, b]$.',
                    intuitiveExplanation: 'The derivative $f\'(x)$ represents the instantaneous slope of the tangent line. A positive slope means moving rightwards increases height; a negative slope means descending.',
                    keyFormulas: [
                      {
                        label: 'Mean Value Theorem Invariant',
                        latex: 'f(b) - f(a) = f\'(c)(b - a) \\quad \\text{for some } c \\in (a, b)',
                        explanation: 'Guarantees that positive instantaneous rate of change over an interval dictates a positive net difference.',
                      },
                      {
                        label: 'Critical Point Criterion',
                        latex: 'f\'(c) = 0 \\quad \\text{or} \\quad f\'(c) \\text{ is undefined}',
                        explanation: 'Local extrema can only occur at critical points in the interior of the domain.',
                      },
                    ],
                    keyObservations: [
                      'A function can be strictly increasing even if $f\'(x) = 0$ at isolated points (e.g. $f(x) = x^3$ at $x=0$).',
                      'Stationary points occur when $f\'(x) = 0$; critical points also include points of non-differentiability.',
                      'Sign change of $f\'(x)$ from $(+)$ to $(-)$ creates a local maximum; $(-)$ to $(+)$ creates a local minimum.',
                    ],
                    workedExamples: [
                      {
                        id: 'we-math-01',
                        title: 'Finding Intervals of Strict Decrease',
                        problemStatement: 'Determine all intervals where $f(x) = 2x^3 - 9x^2 + 12x + 5$ is strictly decreasing.',
                        difficulty: 'medium',
                        stepByStepSolution: [
                          'Differentiate $f(x)$: $f\'(x) = 6x^2 - 18x + 12$.',
                          'Factor out the constant: $f\'(x) = 6(x^2 - 3x + 2) = 6(x - 1)(x - 2)$.',
                          'Identify critical points where $f\'(x) = 0$: $x = 1$ and $x = 2$.',
                          'Set up sign intervals: $(-\\infty, 1)$, $(1, 2)$, $(2, \\infty)$.',
                          'Test a point in $(1, 2)$, e.g., $x = 1.5$: $f\'(1.5) = 6(0.5)(-0.5) = -1.5 < 0$.',
                          'Hence, $f\'(x) < 0$ on $(1, 2)$.',
                        ],
                        finalAnswer: '$(1, 2)$',
                        keyTakeaway: 'Always factor the derivative polynomial to find roots before performing sign chart testing.',
                      },
                    ],
                    commonPitfalls: [
                      {
                        id: 'cp-math-01',
                        trapTitle: 'Assuming $f\'(c) = 0$ guarantees a local extremum',
                        flawedReasoning: 'If $f\'(c) = 0$, then $c$ must be either a local maximum or a local minimum.',
                        correctConcept: 'If $f\'(x)$ does not change sign across $c$, $c$ is a stationary point of inflection (e.g. $y=x^3$ at $x=0$).',
                        counterExample: '$f(x) = x^3 \\implies f\'(0) = 0$, but $f\'(x) = 3x^2 \\ge 0$ for all $x$, so no extremum exists.',
                      },
                    ],
                    interactiveWidget: 'sign_chart',
                    prerequisites: [
                      { id: 'concept-limit-definition', title: 'Epsilon-Delta Definition of a Limit', subjectId: 'math' },
                    ],
                    relatedConcepts: [
                      { id: 'concept-concavity-second-deriv', title: 'Concavity & Second Derivative Test', subjectId: 'math' },
                    ],
                    miniCheckQuestion: {
                      prompt: 'If $f\'(x) = (x - 3)^2(x + 1)$, at which point does $f$ have a local extremum?',
                      options: [
                        'At $x = -1$ (local minimum)',
                        'At $x = 3$ (local minimum)',
                        'At both $x = 3$ and $x = -1$',
                        'No local extrema exist',
                      ],
                      correctIndex: 0,
                      explanation: '$(x-3)^2 \\ge 0$ always, so sign change only occurs across $(x+1)$ at $x = -1$ from negative to positive (local minimum).',
                    },
                  },
                  {
                    id: 'concept-concavity-second-deriv',
                    subjectId: 'math',
                    examTracks: ['all', 'jee_advanced', 'jee_main', 'ap_stem'],
                    chapterId: 'math-ch-diff-calc',
                    topicId: 'math-topic-monotonicity',
                    subtopicId: 'math-sub-first-deriv',
                    title: 'Concavity, Inflection & Second Derivative Test',
                    summary: 'Characterize curvature of functions, point of inflection, and local extrema classification via $f\'\'(x)$.',
                    difficulty: 'medium',
                    estimatedMinutes: 10,
                    xpReward: 25,
                    formalDefinition: 'Let $f$ be twice differentiable on $(a, b)$. If $f\'\'(x) > 0$ for all $x \\in (a, b)$, the graph of $f$ is concave up. If $f\'\'(x) < 0$, it is concave down. A point where concavity changes is an inflection point.',
                    intuitiveExplanation: 'Concave up means the tangent line lies below the curve and slope is increasing (like a cup holding water).',
                    keyFormulas: [
                      {
                        label: 'Second Derivative Test',
                        latex: 'f\'(c) = 0 \\land f\'\'(c) > 0 \\implies \\text{Local Min at } c',
                        explanation: 'A zero slope with upward curvature confirms a local minimum.',
                      },
                    ],
                    keyObservations: [
                      'If $f\'\'(c) = 0$, the second derivative test is inconclusive; one must check first derivative sign changes.',
                    ],
                    workedExamples: [],
                    commonPitfalls: [],
                    prerequisites: [{ id: 'concept-deriv-inc-dec', title: 'Monotonicity & First Derivative', subjectId: 'math' }],
                    relatedConcepts: [],
                  },
                ],
              },
            ],
          },
        ],
      },
      {
        id: 'math-ch-integral-calc',
        subjectId: 'math',
        examTracks: ['all', 'jee_advanced', 'jee_main', 'ap_stem', 'ai_ml_foundations'],
        title: 'Integral Calculus & Differential Equations',
        sequenceOrder: 2,
        description: 'Riemann sums, Fundamental Theorem of Calculus, substitution techniques, integration by parts, and first-order ODEs.',
        topics: [
          {
            id: 'math-topic-ftc',
            chapterId: 'math-ch-integral-calc',
            title: 'Fundamental Theorem & Definite Integrals',
            description: 'Connecting differentiation and integration via accumulation functions.',
            conceptCount: 1,
            estimatedHours: 4,
            subtopics: [
              {
                id: 'math-sub-ftc',
                title: 'Leibniz Integral Rule',
                description: 'Differentiating under the integral sign and evaluating bounded areas.',
                concepts: [
                  {
                    id: 'concept-ftc-leibniz',
                    subjectId: 'math',
                    examTracks: ['all', 'jee_advanced', 'ap_stem'],
                    chapterId: 'math-ch-integral-calc',
                    topicId: 'math-topic-ftc',
                    subtopicId: 'math-sub-ftc',
                    title: 'Fundamental Theorem of Calculus & Leibniz Rule',
                    summary: 'Evaluate definite integrals and compute derivatives of accumulation integrals with variable boundaries.',
                    difficulty: 'medium_hard',
                    estimatedMinutes: 14,
                    xpReward: 30,
                    formalDefinition: '\\frac{d}{dx} \\left( \\int_{u(x)}^{v(x)} f(t) dt \\right) = f(v(x)) v\'(x) - f(u(x)) u\'(x)',
                    intuitiveExplanation: 'The rate at which accumulated area grows is the height of the function at the boundary times the speed at which that boundary moves.',
                    keyFormulas: [
                      {
                        label: 'Leibniz Rule',
                        latex: '\\frac{d}{dx} \\int_{a}^{x} f(t) dt = f(x)',
                        explanation: 'Derivative of an accumulation function is the integrand evaluated at x.',
                      },
                    ],
                    keyObservations: ['Always apply the chain rule when upper or lower limits are non-linear functions of x.'],
                    workedExamples: [],
                    commonPitfalls: [],
                    prerequisites: [{ id: 'concept-deriv-inc-dec', title: 'Monotonicity & First Derivative', subjectId: 'math' }],
                    relatedConcepts: [],
                  },
                ],
              },
            ],
          },
        ],
      },
      {
        id: 'math-ch-linalg',
        subjectId: 'math',
        examTracks: ['all', 'jee_advanced', 'ai_ml_foundations', 'stem_olympiad'],
        title: 'Linear Algebra & Vector Spaces',
        sequenceOrder: 3,
        description: 'Vector spaces, linear maps, matrix rank, determinants, eigenvalues, and singular value decomposition.',
        topics: [
          {
            id: 'math-topic-eigen',
            chapterId: 'math-ch-linalg',
            title: 'Eigenvalues & Spectral Decomposition',
            description: 'Invariant directions of linear transformations and diagonalizability.',
            conceptCount: 1,
            estimatedHours: 5,
            subtopics: [
              {
                id: 'math-sub-eigenvalues',
                title: 'Eigenvalue Calculation',
                description: 'Characteristic polynomials, geometric multiplicity, and spectral decomposition.',
                concepts: [
                  {
                    id: 'concept-eigenvalues-vectors',
                    subjectId: 'math',
                    examTracks: ['all', 'jee_advanced', 'ai_ml_foundations', 'stem_olympiad'],
                    chapterId: 'math-ch-linalg',
                    topicId: 'math-topic-eigen',
                    subtopicId: 'math-sub-eigenvalues',
                    title: 'Eigenvalues, Eigenvectors & Geometric Invariants',
                    summary: 'Calculate eigenvalues $\\lambda$ and eigenvectors $\\mathbf{v}$ satisfying $A\\mathbf{v} = \\lambda \\mathbf{v}$.',
                    difficulty: 'medium_hard',
                    estimatedMinutes: 15,
                    xpReward: 30,
                    formalDefinition: 'An eigenvector of a square matrix $A \\in \\mathbb{R}^{n \\times n}$ is a non-zero vector $\\mathbf{v}$ such that $A\\mathbf{v} = \\lambda \\mathbf{v}$ for scalar $\\lambda \\in \\mathbb{C}$. The scalars $\\lambda$ are roots of the characteristic polynomial $\\det(A - \\lambda I) = 0$.',
                    intuitiveExplanation: 'Applying the matrix transformation $A$ to an eigenvector does not change its direction in space; it only stretches, shrinks, or reverses its length by factor $\\lambda$.',
                    keyFormulas: [
                      {
                        label: 'Characteristic Equation',
                        latex: '\\det(A - \\lambda I) = 0',
                        explanation: 'Roots yield all eigenvalues of the transformation matrix A.',
                      },
                      {
                        label: 'Trace and Determinant Invariants',
                        latex: '\\text{Tr}(A) = \\sum_{i=1}^n \\lambda_i, \\quad \\det(A) = \\prod_{i=1}^n \\lambda_i',
                        explanation: 'Sum of eigenvalues equals the matrix trace; product equals determinant.',
                      },
                    ],
                    keyObservations: [
                      'Eigenvectors corresponding to distinct eigenvalues are linearly independent.',
                      'Real symmetric matrices always possess real eigenvalues and an orthonormal basis of eigenvectors.',
                    ],
                    workedExamples: [],
                    commonPitfalls: [],
                    interactiveWidget: 'vector_projection',
                    prerequisites: [],
                    relatedConcepts: [],
                  },
                ],
              },
            ],
          },
        ],
      },
      {
        id: 'math-ch-multivariable',
        subjectId: 'math',
        examTracks: ['all', 'jee_advanced', 'ai_ml_foundations', 'ap_stem'],
        title: 'Multivariable Calculus & Vector Fields',
        sequenceOrder: 4,
        description: 'Partial derivatives, gradient vectors, Hessian matrices, Lagrange multipliers, double/triple integrals, and Green/Stokes theorems.',
        topics: [
          {
            id: 'math-topic-grad-fields',
            chapterId: 'math-ch-multivariable',
            title: 'Gradients & Constrained Optimization',
            description: 'Directional derivatives, gradient descent direction, and Lagrange multipliers.',
            conceptCount: 1,
            estimatedHours: 4,
            subtopics: [
              {
                id: 'math-sub-lagrange',
                title: 'Lagrange Multipliers',
                description: 'Optimizing $f(x,y)$ subject to constraint $g(x,y) = k$.',
                concepts: [
                  {
                    id: 'concept-lagrange-multipliers',
                    subjectId: 'math',
                    examTracks: ['all', 'jee_advanced', 'ai_ml_foundations'],
                    chapterId: 'math-ch-multivariable',
                    topicId: 'math-topic-grad-fields',
                    subtopicId: 'math-sub-lagrange',
                    title: 'Lagrange Multipliers & Constrained Extrema',
                    summary: 'Find extrema of multivariable functions subject to equality constraints where gradient vectors align: $\\nabla f = \\lambda \\nabla g$.',
                    difficulty: 'hard',
                    estimatedMinutes: 16,
                    xpReward: 35,
                    formalDefinition: 'To find extrema of $f(\\mathbf{x})$ subject to $g(\\mathbf{x}) = 0$, solve the system $\\nabla f(\\mathbf{x}) = \\lambda \\nabla g(\\mathbf{x})$ along with the constraint $g(\\mathbf{x}) = 0$.',
                    intuitiveExplanation: 'At the constrained optimum point, the level curves of the objective function and constraint function are tangent to each other, meaning their gradient normal vectors point along the same line.',
                    keyFormulas: [
                      {
                        label: 'Lagrange System',
                        latex: '\\nabla f(\\mathbf{x}) - \\lambda \\nabla g(\\mathbf{x}) = \\mathbf{0}',
                        explanation: 'Gradients must be parallel at the point of tangency.',
                      },
                    ],
                    keyObservations: ['Check boundary endpoints and verify whether constraint gradient vanishes.'],
                    workedExamples: [],
                    commonPitfalls: [],
                    prerequisites: [{ id: 'concept-deriv-inc-dec', title: 'Monotonicity & Derivatives', subjectId: 'math' }],
                    relatedConcepts: [],
                  },
                ],
              },
            ],
          },
        ],
      },
      {
        id: 'math-ch-prob-stat',
        subjectId: 'math',
        examTracks: ['all', 'jee_advanced', 'jee_main', 'ai_ml_foundations'],
        title: 'Probability, Statistics & Stochastic Systems',
        sequenceOrder: 5,
        description: 'Conditional probability, Bayes\' theorem, discrete and continuous random variables, expectation, variance, and Central Limit Theorem.',
        topics: [
          {
            id: 'math-topic-bayes',
            chapterId: 'math-ch-prob-stat',
            title: 'Bayesian Inference & Conditional Probability',
            description: 'Updating probability distributions with observed evidence.',
            conceptCount: 1,
            estimatedHours: 4,
            subtopics: [
              {
                id: 'math-sub-bayes-law',
                title: 'Bayes Theorem & Total Probability',
                description: 'Prior, likelihood, and posterior probability calculations.',
                concepts: [
                  {
                    id: 'concept-bayes-theorem',
                    subjectId: 'math',
                    examTracks: ['all', 'jee_advanced', 'jee_main', 'ai_ml_foundations'],
                    chapterId: 'math-ch-prob-stat',
                    topicId: 'math-topic-bayes',
                    subtopicId: 'math-sub-bayes-law',
                    title: 'Bayes Theorem & Posterior Estimation',
                    summary: 'Calculate conditional probabilities $P(A|B) = \\frac{P(B|A)P(A)}{P(B)}$ using evidence updates.',
                    difficulty: 'medium',
                    estimatedMinutes: 12,
                    xpReward: 25,
                    formalDefinition: 'For events $A$ and $B$ with $P(B) > 0$, Bayes\' theorem states $P(A|B) = \\frac{P(B|A) P(A)}{P(B)} = \\frac{P(B|A) P(A)}{\\sum_i P(B|A_i) P(A_i)}$.',
                    intuitiveExplanation: 'We start with our prior belief $P(A)$ and multiply by the likelihood $P(B|A)$ of seeing the evidence if $A$ is true, normalizing to obtain our updated posterior belief.',
                    keyFormulas: [
                      {
                        label: 'Bayes Formula',
                        latex: 'P(A|B) = \\frac{P(B|A) P(A)}{P(B)}',
                        explanation: 'Posterior = (Likelihood * Prior) / Marginal Evidence',
                      },
                    ],
                    keyObservations: ['Base rate neglect is the most common cognitive trap in probability.'],
                    workedExamples: [],
                    commonPitfalls: [],
                    prerequisites: [],
                    relatedConcepts: [],
                  },
                ],
              },
            ],
          },
        ],
      },
      {
        id: 'math-ch-discrete-comb',
        subjectId: 'math',
        examTracks: ['all', 'jee_advanced', 'stem_olympiad', 'ai_ml_foundations'],
        title: 'Discrete Mathematics, Combinatorics & Graph Theory',
        sequenceOrder: 6,
        description: 'Permutations, combinations, inclusion-exclusion principle, generating functions, recurrence relations, and graph connectivity.',
        topics: [
          {
            id: 'math-topic-combinatorics',
            chapterId: 'math-ch-discrete-comb',
            title: 'Counting Invariants & Recurrences',
            description: 'Pigeonhole principle, double counting, and solving linear homogeneous recurrence relations.',
            conceptCount: 1,
            estimatedHours: 4,
            subtopics: [
              {
                id: 'math-sub-pigeonhole',
                title: 'Pigeonhole & Invariants',
                description: 'Proof by contradiction and invariant transformations in discrete systems.',
                concepts: [
                  {
                    id: 'concept-pigeonhole-invariants',
                    subjectId: 'math',
                    examTracks: ['all', 'stem_olympiad', 'jee_advanced'],
                    chapterId: 'math-ch-discrete-comb',
                    topicId: 'math-topic-combinatorics',
                    subtopicId: 'math-sub-pigeonhole',
                    title: 'Pigeonhole Principle & Discrete Invariants',
                    summary: 'Apply Dirichlet\'s box principle and monovariant tracking to solve existence and bounds problems.',
                    difficulty: 'medium_hard',
                    estimatedMinutes: 12,
                    xpReward: 30,
                    formalDefinition: 'If $n$ items are put into $m$ containers, with $n > m$, then at least one container must contain more than one item: $\\lceil n/m \\rceil$.',
                    intuitiveExplanation: 'If you have more pigeons than holes, at least one hole must be shared.',
                    keyFormulas: [
                      {
                        label: 'Generalized Pigeonhole',
                        latex: 'k = \\left\\lceil \\frac{n}{m} \\right\\rceil',
                        explanation: 'Guarantees at least one bin has at least k elements.',
                      },
                    ],
                    keyObservations: ['Define the boxes carefully based on modular remainders or geometric regions.'],
                    workedExamples: [],
                    commonPitfalls: [],
                    prerequisites: [],
                    relatedConcepts: [],
                  },
                ],
              },
            ],
          },
        ],
      },
      {
        id: 'math-ch-conics-geo',
        subjectId: 'math',
        examTracks: ['all', 'jee_advanced', 'jee_main', 'iapt_exams', 'stem_olympiad'],
        title: 'Coordinate Geometry & Conic Sections',
        sequenceOrder: 7,
        description: 'Locus equations, circles, confocal conics, eccentricities, tangents, normals, and focal properties.',
        topics: [
          {
            id: 'math-topic-conics-foci',
            chapterId: 'math-ch-conics-geo',
            title: 'Conic Sections & Focal Reflection Properties',
            description: 'Parabola, Ellipse, and Hyperbola invariants under focal directrix definitions.',
            conceptCount: 1,
            estimatedHours: 5,
            subtopics: [
              {
                id: 'math-sub-focal-invariants',
                title: 'Focal Conic Invariants',
                description: 'Eccentricity e, directrix distances, and focal angle bisectors.',
                concepts: [
                  {
                    id: 'concept-conics-focal-properties',
                    subjectId: 'math',
                    examTracks: ['all', 'jee_advanced', 'jee_main', 'iapt_exams'],
                    chapterId: 'math-ch-conics-geo',
                    topicId: 'math-topic-conics-foci',
                    subtopicId: 'math-sub-focal-invariants',
                    title: 'Focal Invariants & Eccentricity Relations',
                    summary: 'For any point on a conic, the ratio of distance to focus over distance to directrix equals constant eccentricity e.',
                    difficulty: 'medium_hard',
                    estimatedMinutes: 15,
                    xpReward: 35,
                    formalDefinition: 'The locus of point P(x, y) satisfying SP/PM = e, where S is focus and PM is perpendicular distance to directrix.',
                    intuitiveExplanation: 'Parabola has e=1, ellipse has e<1 (closed bounded loop), and hyperbola has e>1 (two open branches).',
                    keyFormulas: [
                      {
                        label: 'Standard Ellipse & Hyperbola',
                        latex: '\\frac{x^2}{a^2} \\pm \\frac{y^2}{b^2} = 1',
                        explanation: 'b^2 = a^2(1 - e^2) for ellipse, b^2 = a^2(e^2 - 1) for hyperbola.',
                      },
                      {
                        label: 'Tangent at (x1, y1)',
                        latex: '\\frac{xx_1}{a^2} + \\frac{yy_1}{b^2} = 1',
                        explanation: 'Standard tangent representation via replacement operator.',
                      },
                    ],
                    keyObservations: [
                      'Reflection property: rays emitted from one focus of an ellipse reflect into the second focus.',
                      'The director circle is the locus of intersection of perpendicular tangents.',
                    ],
                    workedExamples: [],
                    commonPitfalls: [],
                    prerequisites: [],
                    relatedConcepts: [],
                  },
                ],
              },
            ],
          },
        ],
      },
      {
        id: 'math-ch-number-theory',
        subjectId: 'math',
        examTracks: ['all', 'nsejs', 'stem_olympiad', 'ict_hackathon'],
        title: 'Olympiad Number Theory & Modular Invariants',
        sequenceOrder: 8,
        description: 'Prime factorization, Euclidean algorithm, Bezout identity, Euler totient, modular arithmetic, and Diophantine equations.',
        topics: [
          {
            id: 'math-topic-mod-arithmetic',
            chapterId: 'math-ch-number-theory',
            title: 'Modular Arithmetic & Fermat-Euler Theorems',
            description: 'Congruences, inverses, CRT (Chinese Remainder Theorem), and primitive roots.',
            conceptCount: 1,
            estimatedHours: 4,
            subtopics: [
              {
                id: 'math-sub-fermat-euler',
                title: 'Fermat Little Theorem & Invariants',
                description: 'Power congruences modulo primes and coprimality testing.',
                concepts: [
                  {
                    id: 'concept-euler-totient-fermat',
                    subjectId: 'math',
                    examTracks: ['all', 'nsejs', 'stem_olympiad', 'ict_hackathon'],
                    chapterId: 'math-ch-number-theory',
                    topicId: 'math-topic-mod-arithmetic',
                    subtopicId: 'math-sub-fermat-euler',
                    title: 'Fermat\'s Little Theorem & Modular Inverses',
                    summary: 'For prime p and gcd(a, p) = 1, a^(p-1) = 1 (mod p), facilitating fast inverse calculations.',
                    difficulty: 'medium',
                    estimatedMinutes: 14,
                    xpReward: 30,
                    formalDefinition: 'If p is prime and p does not divide a, then a^(p-1) = 1 (mod p). Consequently a^(-1) = a^(p-2) (mod p).',
                    intuitiveExplanation: 'Multiplying the nonzero residue classes modulo p by a simply permutes the set.',
                    keyFormulas: [
                      {
                        label: 'Fermat\'s Little Theorem',
                        latex: 'a^{p-1} \\equiv 1 \\pmod p',
                        explanation: 'Fundamental identity for prime modulus exponents.',
                      },
                      {
                        label: 'Modular Inverse',
                        latex: 'a^{-1} \\equiv a^{p-2} \\pmod p',
                        explanation: 'Direct exponentiation formula for division modulo p.',
                      },
                    ],
                    keyObservations: [
                      'Used extensively in RSA cryptography, competitive programming, and NSEJS combinatorics.',
                    ],
                    workedExamples: [],
                    commonPitfalls: [],
                    prerequisites: [],
                    relatedConcepts: [],
                  },
                ],
              },
            ],
          },
        ],
      },
    ],
  },

  // ==========================================
  // COMPUTER SCIENCE & AI (7 Chapters)
  // ==========================================
  {
    id: 'cs',
    name: 'Computer Science & AI',
    tagline: 'Gradient descent, neural architectures, data structures, and algorithmic complexity.',
    iconName: 'Terminal',
    color: '#f59e0b',
    chapters: [
      {
        id: 'cs-ch-python-dsa',
        subjectId: 'cs',
        examTracks: ['all', 'ai_ml_foundations', 'ap_stem'],
        title: 'Python, Algorithms & Data Structures',
        sequenceOrder: 1,
        description: 'Asymptotic analysis, balanced binary trees, heaps, graph traversals (BFS/DFS), and dynamic programming.',
        topics: [
          {
            id: 'cs-topic-complexity',
            chapterId: 'cs-ch-python-dsa',
            title: 'Asymptotic Complexity & Big-O Notation',
            description: 'Analyzing worst-case, average-case time and auxiliary space consumption of algorithms.',
            conceptCount: 1,
            estimatedHours: 4,
            subtopics: [
              {
                id: 'cs-sub-big-o',
                title: 'Asymptotic Invariants',
                description: 'Formal definitions of $\\mathcal{O}$, $\\Omega$, $\\Theta$, and Master Theorem for divide-and-conquer.',
                concepts: [
                  {
                    id: 'concept-asymptotic-big-o',
                    subjectId: 'cs',
                    examTracks: ['all', 'ai_ml_foundations', 'ap_stem'],
                    chapterId: 'cs-ch-python-dsa',
                    topicId: 'cs-topic-complexity',
                    subtopicId: 'cs-sub-big-o',
                    title: 'Asymptotic Big-O Complexity Analysis',
                    summary: 'Classify computational growth rates and identify runtime bottlenecks in algorithmic code.',
                    difficulty: 'medium',
                    estimatedMinutes: 12,
                    xpReward: 25,
                    formalDefinition: '$f(n) = \\mathcal{O}(g(n))$ if there exist constants $c > 0$ and $n_0 > 0$ such that $0 \\le f(n) \\le c \\cdot g(n)$ for all $n \\ge n_0$.',
                    intuitiveExplanation: 'Big-O describes the worst-case upper bound of runtime as the input scale grows to infinity, ignoring constant hardware coefficients.',
                    keyFormulas: [
                      {
                        label: 'Master Theorem for Divide & Conquer',
                        latex: 'T(n) = aT(n/b) + \\mathcal{O}(n^d) \\implies T(n) = \\mathcal{O}(n^{\\log_b a}) \\quad \\text{if } d < \\log_b a',
                        explanation: 'Recursion tree leaves dominate runtime when branching factor exceeds subproblem shrink rate.',
                      },
                    ],
                    keyObservations: [
                      'Sorting lower bound for comparison-based algorithms is strictly $\\Omega(n \\log n)$.',
                      'Hash map lookup is $\\mathcal{O}(1)$ average, but degrades to $\\mathcal{O}(n)$ under full hash collision.',
                    ],
                    workedExamples: [],
                    commonPitfalls: [],
                    prerequisites: [],
                    relatedConcepts: [],
                  },
                ],
              },
            ],
          },
        ],
      },
      {
        id: 'cs-ch-ml-opt',
        subjectId: 'cs',
        examTracks: ['all', 'ai_ml_foundations', 'jee_advanced'],
        title: 'Machine Learning Foundations & Optimization',
        sequenceOrder: 2,
        description: 'Empirical risk minimization, loss gradients, convex optimization, regularization (L1/L2), and stochastic gradient descent.',
        topics: [
          {
            id: 'cs-topic-grad-opt',
            chapterId: 'cs-ch-ml-opt',
            title: 'Gradient Descent & Convex Optimization',
            description: 'Iterative parameter updates along the direction of steepest descent on differentiable loss surfaces.',
            conceptCount: 1,
            estimatedHours: 4,
            subtopics: [
              {
                id: 'cs-sub-first-order',
                title: 'First-Order Methods',
                description: 'Batch, Mini-batch, and Stochastic gradient descent with momentum and adaptive learning rates.',
                concepts: [
                  {
                    id: 'concept-grad-descent',
                    subjectId: 'cs',
                    examTracks: ['all', 'ai_ml_foundations'],
                    chapterId: 'cs-ch-ml-opt',
                    topicId: 'cs-topic-grad-opt',
                    subtopicId: 'cs-sub-first-order',
                    title: 'Gradient Descent & Learning Rate Dynamics',
                    summary: 'Minimize objective functions by updating parameters proportional to the negative gradient: $\\theta_{t+1} = \\theta_t - \\eta \\nabla L(\\theta_t)$.',
                    difficulty: 'medium_hard',
                    estimatedMinutes: 14,
                    xpReward: 30,
                    formalDefinition: 'Given differentiable loss $L: \\mathbb{R}^d \\to \\mathbb{R}$, standard gradient descent updates parameter vector $\\theta \\in \\mathbb{R}^d$ via $\\theta^{(t+1)} = \\theta^{(t)} - \\eta \\nabla_\\theta L(\\theta^{(t)})$, where $\\eta > 0$ is the learning rate step size.',
                    intuitiveExplanation: 'Imagine being trapped on a foggy mountain peak at night; to reach the lowest valley, you feel the slope beneath your feet and take a step in the direction that goes downhill most steeply.',
                    keyFormulas: [
                      {
                        label: 'Gradient Update Rule',
                        latex: '\\theta^{(t+1)} = \\theta^{(t)} - \\eta \\nabla_\\theta L(\\theta^{(t)})',
                        explanation: 'Iteratively moves parameters against the gradient towards local/global minimum.',
                      },
                    ],
                    keyObservations: [
                      'If $\\eta$ is too large, the optimizer oscillates and diverges; if too small, convergence is agonizingly slow.',
                    ],
                    workedExamples: [],
                    commonPitfalls: [],
                    interactiveWidget: 'gradient_descent',
                    prerequisites: [{ id: 'concept-deriv-inc-dec', title: 'Monotonicity & Derivatives', subjectId: 'math' }],
                    relatedConcepts: [],
                  },
                ],
              },
            ],
          },
        ],
      },
      {
        id: 'cs-ch-deep-learning',
        subjectId: 'cs',
        examTracks: ['all', 'ai_ml_foundations'],
        title: 'Deep Learning, Neural Networks & Transformers',
        sequenceOrder: 3,
        description: 'Multi-layer perceptrons, backpropagation chain rule, convolutional layers, self-attention, and transformer architectures.',
        topics: [
          {
            id: 'cs-topic-attention',
            chapterId: 'cs-ch-deep-learning',
            title: 'Self-Attention & Transformer Mechanics',
            description: 'Scaled dot-product attention, query-key-value projections, and multi-head attention blocks.',
            conceptCount: 1,
            estimatedHours: 5,
            subtopics: [
              {
                id: 'cs-sub-attention',
                title: 'Scaled Dot-Product Attention',
                description: 'Matrix formulation of queries, keys, values, and softmax weighting.',
                concepts: [
                  {
                    id: 'concept-transformer-attention',
                    subjectId: 'cs',
                    examTracks: ['all', 'ai_ml_foundations'],
                    chapterId: 'cs-ch-deep-learning',
                    topicId: 'cs-topic-attention',
                    subtopicId: 'cs-sub-attention',
                    title: 'Scaled Dot-Product Attention & Self-Attention',
                    summary: 'Compute dynamic contextual representations via $\\text{Attention}(Q, K, V) = \\text{softmax}\\left(\\frac{QK^T}{\\sqrt{d_k}}\\right)V$.',
                    difficulty: 'hard',
                    estimatedMinutes: 16,
                    xpReward: 35,
                    formalDefinition: 'Given query matrix $Q$, key matrix $K$, and value matrix $V$ with key dimension $d_k$, attention weights are computed via softmax normalization scaled by $\\frac{1}{\\sqrt{d_k}}$ to prevent gradient vanishing in large dimensions.',
                    intuitiveExplanation: 'Every token looks at every other token in the sequence, asking questions (Queries) matched against identity tags (Keys) to retrieve relevant contextual meaning (Values).',
                    keyFormulas: [
                      {
                        label: 'Attention Equation',
                        latex: '\\text{Attention}(Q,K,V) = \\text{softmax}\\left(\\frac{QK^T}{\\sqrt{d_k}}\\right)V',
                        explanation: 'Computes weighted sum of values based on similarity between queries and keys.',
                      },
                    ],
                    keyObservations: ['Scaling by $\\sqrt{d_k}$ stabilizes softmax temperatures across large vector dimensions.'],
                    workedExamples: [],
                    commonPitfalls: [],
                    prerequisites: [{ id: 'concept-eigenvalues-vectors', title: 'Linear Algebra & Vectors', subjectId: 'math' }],
                    relatedConcepts: [],
                  },
                ],
              },
            ],
          },
        ],
      },
      {
        id: 'cs-ch-os-concurrency',
        subjectId: 'cs',
        examTracks: ['all', 'ai_ml_foundations'],
        title: 'Operating Systems, Concurrency & Low-Level Memory',
        sequenceOrder: 4,
        description: 'Process scheduling, virtual memory, paging, mutexes, semaphores, race conditions, and deadlocks.',
        topics: [
          {
            id: 'cs-topic-concurrency',
            chapterId: 'cs-ch-os-concurrency',
            title: 'Synchronization & Deadlock Prevention',
            description: 'Mutual exclusion, atomic primitives, critical sections, and Coffman conditions.',
            conceptCount: 1,
            estimatedHours: 4,
            subtopics: [
              {
                id: 'cs-sub-deadlocks',
                title: 'Deadlock Conditions',
                description: 'Mutual exclusion, hold and wait, no preemption, and circular wait.',
                concepts: [
                  {
                    id: 'concept-deadlock-coffman',
                    subjectId: 'cs',
                    examTracks: ['all', 'ai_ml_foundations'],
                    chapterId: 'cs-ch-os-concurrency',
                    topicId: 'cs-topic-concurrency',
                    subtopicId: 'cs-sub-deadlocks',
                    title: 'Coffman Deadlock Conditions & Resource Allocation',
                    summary: 'Identify the 4 necessary conditions for deadlock and design lock-ordering hierarchies to ensure deadlock-free systems.',
                    difficulty: 'medium_hard',
                    estimatedMinutes: 12,
                    xpReward: 25,
                    formalDefinition: 'A deadlock occurs in concurrent systems if and only if four conditions hold simultaneously: Mutual Exclusion, Hold and Wait, No Preemption, and Circular Wait.',
                    intuitiveExplanation: 'Like four cars simultaneously entering a 4-way intersection blocking each other\'s path; no car can move forward until the car in front moves.',
                    keyFormulas: [
                      {
                        label: 'Lock Ordering Invariant',
                        latex: '\\text{If } L_i < L_j \\implies \\text{Acquire } L_i \\text{ before } L_j',
                        explanation: 'Strict global total ordering on locks mathematically prevents Circular Wait.',
                      },
                    ],
                    keyObservations: ['Breaking any single Coffman condition guarantees deadlocks cannot occur.'],
                    workedExamples: [],
                    commonPitfalls: [],
                    prerequisites: [],
                    relatedConcepts: [],
                  },
                ],
              },
            ],
          },
        ],
      },
      {
        id: 'cs-ch-dist-systems',
        subjectId: 'cs',
        examTracks: ['all', 'ai_ml_foundations'],
        title: 'Distributed Systems, Databases & Cloud Scalability',
        sequenceOrder: 5,
        description: 'ACID transactions, consensus protocols (Raft/Paxos), CAP theorem, replication, sharding, and vector database indexing.',
        topics: [
          {
            id: 'cs-topic-cap-theorem',
            chapterId: 'cs-ch-dist-systems',
            title: 'CAP Theorem & Distributed Consistency',
            description: 'Consistency, Availability, and Partition Tolerance trade-offs in networked systems.',
            conceptCount: 1,
            estimatedHours: 4,
            subtopics: [
              {
                id: 'cs-sub-cap',
                title: 'Partition Tolerance Invariants',
                description: 'Evaluating CP vs AP architectures under asynchronous network splits.',
                concepts: [
                  {
                    id: 'concept-cap-theorem',
                    subjectId: 'cs',
                    examTracks: ['all', 'ai_ml_foundations'],
                    chapterId: 'cs-ch-dist-systems',
                    topicId: 'cs-topic-cap-theorem',
                    subtopicId: 'cs-sub-cap',
                    title: 'CAP Theorem & Consistency Guarantees',
                    summary: 'Understand why a distributed data store can guarantee at most two of Consistency, Availability, and Partition Tolerance.',
                    difficulty: 'medium',
                    estimatedMinutes: 12,
                    xpReward: 25,
                    formalDefinition: 'In the presence of a network partition (P), a distributed system must choose between returning an error/waiting for consensus (Consistency - CP) or returning the latest local available data (Availability - AP).',
                    intuitiveExplanation: 'When network cables between data centers are severed, you either refuse to answer until they reconnect (Consistent) or answer with potentially stale local data (Available).',
                    keyFormulas: [
                      {
                        label: 'Quorum Consensus Rule',
                        latex: 'R + W > N',
                        explanation: 'Read quorum R plus write quorum W exceeding replica count N guarantees read-after-write consistency.',
                      },
                    ],
                    keyObservations: ['Partition tolerance is non-negotiable in real-world physical networks.'],
                    workedExamples: [],
                    commonPitfalls: [],
                    prerequisites: [],
                    relatedConcepts: [],
                  },
                ],
              },
            ],
          },
        ],
      },
      {
        id: 'cs-ch-adv-algorithms',
        subjectId: 'cs',
        examTracks: ['all', 'ict_hackathon', 'stem_olympiad', 'ai_ml_foundations'],
        title: 'Advanced Graph Algorithms & Competitive Dynamic Programming',
        sequenceOrder: 6,
        description: 'Dijkstra, Bellman-Ford, Floyd-Warshall, Segment Trees, Fenwick Trees, Tarjan strongly connected components, and state-space DP.',
        topics: [
          {
            id: 'cs-topic-graph-shortest-path',
            chapterId: 'cs-ch-adv-algorithms',
            title: 'Shortest Path & Network Flow Invariants',
            description: 'Optimal substructure in weighted graphs, negative cycle detection, and min-cut max-flow.',
            conceptCount: 1,
            estimatedHours: 5,
            subtopics: [
              {
                id: 'cs-sub-dijkstra-bellman',
                title: 'Dijkstra & Relaxation Invariants',
                description: 'Greedy edge relaxation and priority queue state transitions.',
                concepts: [
                  {
                    id: 'concept-dijkstra-relaxation',
                    subjectId: 'cs',
                    examTracks: ['all', 'ict_hackathon', 'stem_olympiad'],
                    chapterId: 'cs-ch-adv-algorithms',
                    topicId: 'cs-topic-graph-shortest-path',
                    subtopicId: 'cs-sub-dijkstra-bellman',
                    title: 'Dijkstra\'s Algorithm & Edge Relaxation',
                    summary: 'Finds single-source shortest paths in non-negative weighted graphs with asymptotic complexity O((V + E) log V).',
                    difficulty: 'medium_hard',
                    estimatedMinutes: 15,
                    xpReward: 35,
                    formalDefinition: 'Greedy strategy maintaining a set of finalized vertices S. In each step, extract u in V\\S minimizing d[u], and for each neighbor v, relax: d[v] = min(d[v], d[u] + w(u, v)).',
                    intuitiveExplanation: 'Wavefront expansion where the closest unvisited node is always guaranteed to have its absolute minimal distance finalized.',
                    keyFormulas: [
                      {
                        label: 'Edge Relaxation Condition',
                        latex: 'd[v] \\leftarrow \\min(d[v], d[u] + w(u, v))',
                        explanation: 'Triangle inequality enforcement across directed edge (u, v).',
                      },
                      {
                        label: 'Time Complexity',
                        latex: 'O((|V| + |E|) \\log |V|)',
                        explanation: 'Achieved via binary min-heap / priority queue.',
                      },
                    ],
                    keyObservations: [
                      'Fails with negative edge weights; use Bellman-Ford in O(V E) if negative cycles or weights exist.',
                    ],
                    workedExamples: [],
                    commonPitfalls: [],
                    prerequisites: [],
                    relatedConcepts: [],
                  },
                ],
              },
            ],
          },
        ],
      },
      {
        id: 'cs-ch-hackathon-eng',
        subjectId: 'cs',
        examTracks: ['all', 'ict_hackathon', 'ai_ml_foundations'],
        title: 'Full-Stack Architecture & Hackathon Engineering',
        sequenceOrder: 7,
        description: 'REST & GraphQL APIs, WebSocket duplex channels, OAuth 2.0 security, Redis caching, microservices, and rapid prototype scaffolding.',
        topics: [
          {
            id: 'cs-topic-api-caching',
            chapterId: 'cs-ch-hackathon-eng',
            title: 'RESTful Protocols, WebSockets & In-Memory Caching',
            description: 'Low-latency backend pipelines, pub/sub streams, and token authorization.',
            conceptCount: 1,
            estimatedHours: 4,
            subtopics: [
              {
                id: 'cs-sub-caching-tokens',
                title: 'JWT Authentication & Cache Invalidation',
                description: 'Stateless session validation and TTL cache strategies.',
                concepts: [
                  {
                    id: 'concept-jwt-cache-invalidation',
                    subjectId: 'cs',
                    examTracks: ['all', 'ict_hackathon'],
                    chapterId: 'cs-ch-hackathon-eng',
                    topicId: 'cs-topic-api-caching',
                    subtopicId: 'cs-sub-caching-tokens',
                    title: 'Stateless JWT Auth & Cache-Aside Strategy',
                    summary: 'Architect scalable real-time hackathon apps using cryptographically signed JSON Web Tokens and Redis LRU caching.',
                    difficulty: 'medium',
                    estimatedMinutes: 14,
                    xpReward: 30,
                    formalDefinition: 'A JWT comprises Header.Payload.Signature verified via HMAC-SHA256 or RSA public keys, eliminating server-side session lookups.',
                    intuitiveExplanation: 'The user carries a tamper-evident digital passport with their identity and expiration timestamp stamped inside.',
                    keyFormulas: [
                      {
                        label: 'JWT Structure',
                        latex: '\\text{Base64Url}(H) \\, . \\, \\text{Base64Url}(P) \\, . \\, \\text{HMAC}(H.P, K)',
                        explanation: 'Cryptographic three-part authentication payload.',
                      },
                    ],
                    keyObservations: [
                      'Always pair short-lived access tokens (15m) with rotating refresh tokens for defense in depth.',
                    ],
                    workedExamples: [],
                    commonPitfalls: [],
                    prerequisites: [],
                    relatedConcepts: [],
                  },
                ],
              },
            ],
          },
        ],
      },
    ],
  },

  // ==========================================
  // PHYSICS (7 Chapters)
  // ==========================================
  {
    id: 'physics',
    name: 'Physics',
    tagline: 'Classical mechanics, thermodynamics, electromagnetism, and wave dynamics.',
    iconName: 'Atom',
    color: '#0284c7',
    chapters: [
      {
        id: 'phys-ch-mechanics',
        subjectId: 'physics',
        examTracks: ['all', 'jee_advanced', 'jee_main', 'ap_stem', 'stem_olympiad'],
        title: 'Classical Mechanics, Kinematics & Conservation Laws',
        sequenceOrder: 1,
        description: 'Newtonian dynamics, work-energy theorem, momentum conservation, rotational motion, moment of inertia, and gravitation.',
        topics: [
          {
            id: 'phys-topic-work-energy',
            chapterId: 'phys-ch-mechanics',
            title: 'Work, Kinetic Energy & Conservative Fields',
            description: 'Integrals of forces along trajectories, potential energy functions, and total mechanical energy invariants.',
            conceptCount: 1,
            estimatedHours: 4,
            subtopics: [
              {
                id: 'phys-sub-conservation',
                title: 'Mechanical Conservation Laws',
                description: 'Applying $E_k + E_p = \\text{constant}$ in closed conservative potential fields.',
                concepts: [
                  {
                    id: 'concept-energy-cons',
                    subjectId: 'physics',
                    examTracks: ['all', 'jee_advanced', 'jee_main', 'ap_stem'],
                    chapterId: 'phys-ch-mechanics',
                    topicId: 'phys-topic-work-energy',
                    subtopicId: 'phys-sub-conservation',
                    title: 'Work-Energy Theorem & Conservation Laws',
                    summary: 'Equate net work done by all forces to the change in kinetic energy: $W_{\\text{net}} = \\Delta K$.',
                    difficulty: 'medium',
                    estimatedMinutes: 12,
                    xpReward: 25,
                    formalDefinition: 'The net work done on a particle by the vector sum of all forces equals the change in kinetic energy: $W_{\\text{net}} = \\int_{\\mathbf{r}_1}^{\\mathbf{r}_2} \\mathbf{F}_{\\text{net}} \\cdot d\\mathbf{r} = \\frac{1}{2} m v_2^2 - \\frac{1}{2} m v_1^2$.',
                    intuitiveExplanation: 'Work is the mechanism of energy transfer. Pushing an object in the direction of motion converts force across distance directly into kinetic speed.',
                    keyFormulas: [
                      {
                        label: 'Work-Energy Theorem',
                        latex: 'W_{\\text{net}} = \\Delta K = K_f - K_i',
                        explanation: 'Valid for conservative and non-conservative forces alike.',
                      },
                      {
                        label: 'Conservative Force Potential Relation',
                        latex: '\\mathbf{F} = -\\nabla U(\\mathbf{r})',
                        explanation: 'Force is the negative spatial gradient of potential energy.',
                      },
                    ],
                    keyObservations: [
                      'Normal forces and static friction do zero work if there is no displacement along their line of action.',
                    ],
                    workedExamples: [],
                    commonPitfalls: [],
                    interactiveWidget: 'energy_conservation',
                    prerequisites: [],
                    relatedConcepts: [],
                  },
                ],
              },
            ],
          },
        ],
      },
      {
        id: 'phys-ch-electromagnetism',
        subjectId: 'physics',
        examTracks: ['all', 'jee_advanced', 'jee_main', 'ap_stem'],
        title: 'Electromagnetism & Maxwell\'s Equations',
        sequenceOrder: 2,
        description: 'Coulomb\'s law, Gauss\'s law, electric potential, Biot-Savart law, Ampère\'s law, Faraday induction, and Maxwell\'s equations.',
        topics: [
          {
            id: 'phys-topic-faraday',
            chapterId: 'phys-ch-electromagnetism',
            title: 'Electromagnetic Induction & Faraday\'s Law',
            description: 'Magnetic flux variation, induced EMF, Lenz\'s law, and self-inductance.',
            conceptCount: 1,
            estimatedHours: 4,
            subtopics: [
              {
                id: 'phys-sub-lenz',
                title: 'Faraday-Lenz Invariant',
                description: 'Direction of induced current opposing magnetic flux change.',
                concepts: [
                  {
                    id: 'concept-faraday-induction',
                    subjectId: 'physics',
                    examTracks: ['all', 'jee_advanced', 'jee_main', 'ap_stem'],
                    chapterId: 'phys-ch-electromagnetism',
                    topicId: 'phys-topic-faraday',
                    subtopicId: 'phys-sub-lenz',
                    title: 'Faraday\'s Law of Induction & Lenz\'s Rule',
                    summary: 'Calculate induced electromotive force $\\mathcal{E} = -\\frac{d\\Phi_B}{dt}$ resulting from changing magnetic flux.',
                    difficulty: 'medium_hard',
                    estimatedMinutes: 14,
                    xpReward: 30,
                    formalDefinition: 'The electromotive force $\\mathcal{E}$ induced in a closed circuit equals the negative time rate of change of the magnetic flux $\\Phi_B$ enclosed by the path: $\\oint \\mathbf{E} \\cdot d\\mathbf{l} = -\\frac{d}{dt} \\iint \\mathbf{B} \\cdot d\\mathbf{A}$.',
                    intuitiveExplanation: 'Nature resists changes in magnetic flux; the negative sign in Lenz\'s law ensures induced currents generate magnetic fields that counter the initial change.',
                    keyFormulas: [
                      {
                        label: 'Faraday Induction Formula',
                        latex: '\\mathcal{E} = -\\frac{d\\Phi_B}{dt} = -\\frac{d}{dt} (B A \\cos\\theta)',
                        explanation: 'EMF generated by changing field magnitude, loop area, or orientation.',
                      },
                    ],
                    keyObservations: ['A stationary charge in a time-varying magnetic field experiences force from the induced electric field.'],
                    workedExamples: [],
                    commonPitfalls: [],
                    prerequisites: [{ id: 'concept-deriv-inc-dec', title: 'Derivatives & Rates', subjectId: 'math' }],
                    relatedConcepts: [],
                  },
                ],
              },
            ],
          },
        ],
      },
      {
        id: 'phys-ch-thermo',
        subjectId: 'physics',
        examTracks: ['all', 'jee_advanced', 'jee_main', 'ap_stem'],
        title: 'Thermodynamics & Statistical Mechanics',
        sequenceOrder: 3,
        description: 'First and second laws of thermodynamics, PV diagrams, Carnot heat engines, entropy, and Maxwell-Boltzmann distribution.',
        topics: [
          {
            id: 'phys-topic-carnot',
            chapterId: 'phys-ch-thermo',
            title: 'Heat Engines & Thermodynamic Cycles',
            description: 'Isothermal, adiabatic, isobaric, and isochoric state transformations.',
            conceptCount: 1,
            estimatedHours: 4,
            subtopics: [
              {
                id: 'phys-sub-carnot-eff',
                title: 'Carnot Efficiency',
                description: 'Theoretical maximum efficiency of heat engines operating between reservoirs.',
                concepts: [
                  {
                    id: 'concept-carnot-entropy',
                    subjectId: 'physics',
                    examTracks: ['all', 'jee_advanced', 'jee_main', 'ap_stem'],
                    chapterId: 'phys-ch-thermo',
                    topicId: 'phys-topic-carnot',
                    subtopicId: 'phys-sub-carnot-eff',
                    title: 'Carnot Engine Efficiency & Second Law Entropy',
                    summary: 'Compute reversible cycle efficiency $\\eta = 1 - \\frac{T_C}{T_H}$ and entropy changes $dS = \\frac{dQ_{\\text{rev}}}{T}$.',
                    difficulty: 'medium',
                    estimatedMinutes: 12,
                    xpReward: 25,
                    formalDefinition: 'No heat engine operating between hot reservoir $T_H$ and cold reservoir $T_C$ can exceed Carnot efficiency $\\eta_{\\text{Carnot}} = 1 - \\frac{T_C}{T_H}$.',
                    intuitiveExplanation: 'Heat cannot spontaneously flow from a colder to a hotter body without external work being done on the system.',
                    keyFormulas: [
                      {
                        label: 'Carnot Efficiency',
                        latex: '\\eta = 1 - \\frac{T_C}{T_H}',
                        explanation: 'Temperatures must be expressed in absolute Kelvin.',
                      },
                    ],
                    keyObservations: ['Real irreversible engines always have strictly lower efficiency due to frictional dissipation.'],
                    workedExamples: [],
                    commonPitfalls: [],
                    prerequisites: [],
                    relatedConcepts: [],
                  },
                ],
              },
            ],
          },
        ],
      },
      {
        id: 'phys-ch-waves-optics',
        subjectId: 'physics',
        examTracks: ['all', 'jee_advanced', 'jee_main', 'ap_stem'],
        title: 'Wave Mechanics, Oscillations & Optics',
        sequenceOrder: 4,
        description: 'Simple harmonic motion, wave superposition, Young\'s double-slit interference, diffraction gratings, and Snell\'s law.',
        topics: [
          {
            id: 'phys-topic-interference',
            chapterId: 'phys-ch-waves-optics',
            title: 'Wave Superposition & Double-Slit Interference',
            description: 'Phase differences, path length variations, and constructive/destructive interference fringes.',
            conceptCount: 1,
            estimatedHours: 4,
            subtopics: [
              {
                id: 'phys-sub-ydse',
                title: 'Young\'s Double Slit',
                description: 'Fringe width and intensity distribution across viewing screens.',
                concepts: [
                  {
                    id: 'concept-wave-interference-ydse',
                    subjectId: 'physics',
                    examTracks: ['all', 'jee_advanced', 'jee_main', 'ap_stem'],
                    chapterId: 'phys-ch-waves-optics',
                    topicId: 'phys-topic-interference',
                    subtopicId: 'phys-sub-ydse',
                    title: 'Young\'s Double-Slit Interference & Path Difference',
                    summary: 'Calculate fringe spacing $\\beta = \\frac{\\lambda D}{d}$ based on optical path difference $\\Delta x = d \\sin\\theta$.',
                    difficulty: 'medium',
                    estimatedMinutes: 12,
                    xpReward: 25,
                    formalDefinition: 'Constructive interference occurs when path difference $\\Delta x = n\\lambda$ ($n \\in \\mathbb{Z}$), producing bright fringes; destructive occurs when $\\Delta x = (n + 1/2)\\lambda$.',
                    intuitiveExplanation: 'When two coherent crests arrive in phase, they reinforce each other; when a crest meets a trough, they cancel to produce darkness.',
                    keyFormulas: [
                      {
                        label: 'Fringe Width',
                        latex: '\\beta = \\frac{\\lambda D}{d}',
                        explanation: 'Distance between adjacent bright or dark interference fringes.',
                      },
                    ],
                    keyObservations: ['Submerging the apparatus in water of refractive index $\\mu$ decreases fringe width by factor $\\mu$.'],
                    workedExamples: [],
                    commonPitfalls: [],
                    prerequisites: [],
                    relatedConcepts: [],
                  },
                ],
              },
            ],
          },
        ],
      },
      {
        id: 'phys-ch-quantum-modern',
        subjectId: 'physics',
        examTracks: ['all', 'jee_advanced', 'jee_main', 'ap_stem', 'stem_olympiad'],
        title: 'Modern Physics, Quantum Mechanics & Relativity',
        sequenceOrder: 5,
        description: 'Photoelectric effect, de Broglie matter waves, Bohr atom model, binding energy, and Lorentz transformations.',
        topics: [
          {
            id: 'phys-topic-photoelectric',
            chapterId: 'phys-ch-quantum-modern',
            title: 'Photon Dynamics & Photoelectric Effect',
            description: 'Einstein\'s photon energy quantization and stopping potential measurement.',
            conceptCount: 1,
            estimatedHours: 4,
            subtopics: [
              {
                id: 'phys-sub-einstein-photo',
                title: 'Photoelectric Equation',
                description: 'Energy conservation for photoelectrons emitted from metallic surfaces.',
                concepts: [
                  {
                    id: 'concept-photoelectric-effect',
                    subjectId: 'physics',
                    examTracks: ['all', 'jee_advanced', 'jee_main', 'ap_stem'],
                    chapterId: 'phys-ch-quantum-modern',
                    topicId: 'phys-topic-photoelectric',
                    subtopicId: 'phys-sub-einstein-photo',
                    title: 'Einstein Photoelectric Equation & Stopping Potential',
                    summary: 'Determine maximum kinetic energy $K_{\\max} = h\\nu - \\Phi$ and stopping voltage $e V_0 = K_{\\max}$.',
                    difficulty: 'medium',
                    estimatedMinutes: 12,
                    xpReward: 25,
                    formalDefinition: 'Light consists of quantized packets of energy (photons) of energy $E = h\\nu$. An incident photon transfers its entire energy to a single electron, overcoming work function $\\Phi$ with residual energy becoming maximum kinetic energy $K_{\\max} = h\\nu - \\Phi$.',
                    intuitiveExplanation: 'Increasing light intensity increases the count of emitted electrons, but only increasing photon frequency (color) increases the individual velocity of emitted electrons.',
                    keyFormulas: [
                      {
                        label: 'Einstein Photoelectric Formula',
                        latex: 'e V_0 = K_{\\max} = h\\nu - \\Phi = \\frac{hc}{\\lambda} - \\Phi',
                        explanation: 'Linear relation between stopping potential and incident frequency.',
                      },
                    ],
                    keyObservations: ['Emission is instantaneous ($<10^{-9}$ s) once frequency exceeds threshold $\\nu_0$.'],
                    workedExamples: [],
                    commonPitfalls: [],
                    prerequisites: [],
                    relatedConcepts: [],
                  },
                ],
              },
            ],
          },
        ],
      },
      {
        id: 'phys-ch-nsejs-foundations',
        subjectId: 'physics',
        examTracks: ['all', 'nsejs', 'iapt_exams', 'stem_olympiad'],
        title: 'NSEJS Junior Physics Foundations & Hydrostatic Invariants',
        sequenceOrder: 6,
        description: 'Archimedes principle, Pascal law, buoyant forces, rectilinear kinematics, and Snell geometric optics for junior science Olympiads.',
        topics: [
          {
            id: 'phys-topic-buoyancy-hydro',
            chapterId: 'phys-ch-nsejs-foundations',
            title: 'Buoyancy, Archimedes Invariants & Fluid Equilibrium',
            description: 'Submerged volume equilibrium, apparent weight, and fluid pressure variations.',
            conceptCount: 1,
            estimatedHours: 4,
            subtopics: [
              {
                id: 'phys-sub-archimedes',
                title: 'Archimedes Principle & Floatation',
                description: 'Hydrostatic upward thrust equal to the weight of displaced liquid.',
                concepts: [
                  {
                    id: 'concept-buoyancy-archimedes',
                    subjectId: 'physics',
                    examTracks: ['all', 'nsejs', 'iapt_exams'],
                    chapterId: 'phys-ch-nsejs-foundations',
                    topicId: 'phys-topic-buoyancy-hydro',
                    subtopicId: 'phys-sub-archimedes',
                    title: 'Archimedes Principle & Center of Buoyancy',
                    summary: 'An object partially or wholly immersed in fluid experiences an upward buoyant force equal to displaced fluid weight.',
                    difficulty: 'medium',
                    estimatedMinutes: 14,
                    xpReward: 30,
                    formalDefinition: 'The buoyant force is given by $F_B = \\rho_f V_{\\text{sub}} g$, acting vertically through the centroid of displaced volume.',
                    intuitiveExplanation: 'Fluid pressure increases with depth; the bottom face of an object experiences greater upward pressure than the downward pressure on its top face.',
                    keyFormulas: [
                      {
                        label: 'Buoyancy Force Formula',
                        latex: 'F_B = \\rho_{\\text{fluid}} V_{\\text{submerged}} g',
                        explanation: 'Upthrust proportional to fluid density and immersed volume.',
                      },
                      {
                        label: 'Apparent Weight',
                        latex: 'W_{\\text{app}} = W_{\\text{true}} - F_B = (\\rho_s - \\rho_f) V g',
                        explanation: 'Effective net downward force in fluid medium.',
                      },
                    ],
                    keyObservations: [
                      'A floating object displaces a weight of fluid exactly equal to its own total weight.',
                    ],
                    workedExamples: [],
                    commonPitfalls: [],
                    prerequisites: [],
                    relatedConcepts: [],
                  },
                ],
              },
            ],
          },
        ],
      },
      {
        id: 'phys-ch-astrophysics',
        subjectId: 'physics',
        examTracks: ['all', 'iapt_exams', 'stem_olympiad', 'jee_advanced'],
        title: 'Celestial Mechanics, Kepler Laws & Gravitational Fields',
        sequenceOrder: 7,
        description: 'Kepler orbital laws, vis-viva equation, gravitational potential energy, escape velocities, and black hole event horizons.',
        topics: [
          {
            id: 'phys-topic-orbital-mechanics',
            chapterId: 'phys-ch-astrophysics',
            title: 'Kepler Laws & Orbital Energy Invariants',
            description: 'Elliptic planetary orbits, areal velocity conservation, and gravitational orbital transfers.',
            conceptCount: 1,
            estimatedHours: 5,
            subtopics: [
              {
                id: 'phys-sub-vis-viva',
                title: 'Vis-Viva Equation & Angular Momentum Conservation',
                description: 'Determining velocity at any orbital distance from primary mass.',
                concepts: [
                  {
                    id: 'concept-orbital-vis-viva',
                    subjectId: 'physics',
                    examTracks: ['all', 'iapt_exams', 'stem_olympiad'],
                    chapterId: 'phys-ch-astrophysics',
                    topicId: 'phys-topic-orbital-mechanics',
                    subtopicId: 'phys-sub-vis-viva',
                    title: 'Vis-Viva Equation & Keplerian Orbital Invariants',
                    summary: 'Connect orbital velocity $v$ at distance $r$ directly to semimajor axis $a$ via energy conservation.',
                    difficulty: 'medium_hard',
                    estimatedMinutes: 15,
                    xpReward: 35,
                    formalDefinition: 'Total mechanical energy of a two-body Keplerian system is $E = -\\frac{G M m}{2a}$. Equating kinetic and potential energies yields $v^2 = G M \\left(\\frac{2}{r} - \\frac{1}{a}\\right)$.',
                    intuitiveExplanation: 'As a planet approaches perihelion (closest approach), potential energy drops and kinetic energy rises while total energy and angular momentum remain strictly constant.',
                    keyFormulas: [
                      {
                        label: 'Vis-Viva Formula',
                        latex: 'v^2 = GM \\left( \\frac{2}{r} - \\frac{1}{a} \\right)',
                        explanation: 'Speed v as a function of radial distance r and semimajor axis a.',
                      },
                      {
                        label: 'Kepler\'s Third Law',
                        latex: 'T^2 = \\frac{4\\pi^2}{GM} a^3',
                        explanation: 'Orbital period T squared is proportional to semimajor axis a cubed.',
                      },
                    ],
                    keyObservations: [
                      'Areal velocity $\\frac{dA}{dt} = \\frac{L}{2m}$ is strictly constant due to zero net central torque.',
                    ],
                    workedExamples: [],
                    commonPitfalls: [],
                    prerequisites: [],
                    relatedConcepts: [],
                  },
                ],
              },
            ],
          },
        ],
      },
    ],
  },

  // ==========================================
  // CHEMISTRY (7 Chapters)
  // ==========================================
  {
    id: 'chemistry',
    name: 'Chemistry',
    tagline: 'Organic reaction mechanisms, kinetics, thermodynamics, and molecular orbitals.',
    iconName: 'FlaskConical',
    color: '#059669',
    chapters: [
      {
        id: 'chem-ch-organic',
        subjectId: 'chemistry',
        examTracks: ['all', 'jee_advanced', 'jee_main', 'ap_stem'],
        title: 'Organic Chemistry & Reaction Mechanisms',
        sequenceOrder: 1,
        description: 'Nucleophilic substitutions (SN1/SN2), eliminations (E1/E2), aromatic electrophilic substitution, and carbonyl additions.',
        topics: [
          {
            id: 'chem-topic-substitution',
            chapterId: 'chem-ch-organic',
            title: 'Nucleophilic Substitution (SN1 vs SN2)',
            description: 'Kinetics, transition states, carbocation intermediates, and stereochemical inversion vs racemization.',
            conceptCount: 1,
            estimatedHours: 4,
            subtopics: [
              {
                id: 'chem-sub-sn2',
                title: 'SN2 Inversion & Kinetics',
                description: 'Concerted backside attack and Walden inversion in primary/secondary haloalkanes.',
                concepts: [
                  {
                    id: 'concept-sn1-sn2',
                    subjectId: 'chemistry',
                    examTracks: ['all', 'jee_advanced', 'jee_main', 'ap_stem'],
                    chapterId: 'chem-ch-organic',
                    topicId: 'chem-topic-substitution',
                    subtopicId: 'chem-sub-sn2',
                    title: 'Stereochemistry of SN2 & Walden Inversion',
                    summary: 'Understand concerted bimolecular substitution resulting in stereochemical configuration inversion.',
                    difficulty: 'medium',
                    estimatedMinutes: 12,
                    xpReward: 25,
                    formalDefinition: 'The $S_N2$ mechanism is a single-step concerted process where the incoming nucleophile attacks the electrophilic carbon from the backside (180 degrees from the leaving group), passing through a pentacoordinated transition state and yielding 100% inversion of configuration (Walden inversion).',
                    intuitiveExplanation: 'Like an umbrella flipping inside out during a violent gust of wind; the nucleophile attacks from the back, pushing the three other substituents across the plane as the leaving group departs.',
                    keyFormulas: [
                      {
                        label: 'SN2 Rate Law',
                        latex: '\\text{Rate} = k [\\text{Substrate}] [\\text{Nucleophile}]',
                        explanation: 'Second-order overall rate dependence on both substrate and nucleophile concentration.',
                      },
                    ],
                    keyObservations: [
                      'Substrate reactivity order: $\\text{Methyl} > 1^\\circ > 2^\\circ \\gg 3^\\circ$ due to steric hindrance.',
                      'Polar aprotic solvents (e.g. DMSO, Acetone) accelerate $S_N2$ by leaving nucleophiles unhindered by hydrogen bonding.',
                    ],
                    workedExamples: [],
                    commonPitfalls: [],
                    interactiveWidget: 'sn2_inversion',
                    prerequisites: [],
                    relatedConcepts: [],
                  },
                ],
              },
            ],
          },
        ],
      },
      {
        id: 'chem-ch-kinetics-thermo',
        subjectId: 'chemistry',
        examTracks: ['all', 'jee_advanced', 'jee_main', 'ap_stem'],
        title: 'Physical Chemistry, Kinetics & Thermodynamics',
        sequenceOrder: 2,
        description: 'Reaction rates, rate laws, Arrhenius activation energy, Gibbs free energy $\\Delta G = \\Delta H - T\\Delta S$, and chemical equilibrium $K_{eq}$.',
        topics: [
          {
            id: 'chem-topic-arrhenius',
            chapterId: 'chem-ch-kinetics-thermo',
            title: 'Chemical Kinetics & Arrhenius Law',
            description: 'Temperature dependence of reaction rate constants and catalyst mechanics.',
            conceptCount: 1,
            estimatedHours: 4,
            subtopics: [
              {
                id: 'chem-sub-activation-energy',
                title: 'Arrhenius Equation',
                description: 'Quantifying activation energy $E_a$ and collision frequency factor.',
                concepts: [
                  {
                    id: 'concept-arrhenius-kinetics',
                    subjectId: 'chemistry',
                    examTracks: ['all', 'jee_advanced', 'jee_main', 'ap_stem'],
                    chapterId: 'chem-ch-kinetics-thermo',
                    topicId: 'chem-topic-arrhenius',
                    subtopicId: 'chem-sub-activation-energy',
                    title: 'Arrhenius Equation & Activation Energy',
                    summary: 'Calculate reaction rate constant $k = A e^{-E_a / (RT)}$ and determine activation energy from two-temperature data.',
                    difficulty: 'medium',
                    estimatedMinutes: 12,
                    xpReward: 25,
                    formalDefinition: 'The Arrhenius equation $k = A \\exp\\left(-\\frac{E_a}{RT}\\right)$ models the fraction of molecular collisions having kinetic energy greater than activation threshold $E_a$.',
                    intuitiveExplanation: 'Only molecules colliding with sufficient velocity and correct orientation possess the energy required to climb the activation barrier and form products.',
                    keyFormulas: [
                      {
                        label: 'Two-Point Arrhenius Formula',
                        latex: '\\ln\\left(\\frac{k_2}{k_1}\\right) = \\frac{E_a}{R} \\left( \\frac{1}{T_1} - \\frac{1}{T_2} \\right)',
                        explanation: 'Relates rate constant change directly to absolute temperatures.',
                      },
                    ],
                    keyObservations: ['A catalyst lowers $E_a$ without altering equilibrium constant $K_{eq}$ or $\\Delta G$.'],
                    workedExamples: [],
                    commonPitfalls: [],
                    prerequisites: [],
                    relatedConcepts: [],
                  },
                ],
              },
            ],
          },
        ],
      },
      {
        id: 'chem-ch-bonding-mo',
        subjectId: 'chemistry',
        examTracks: ['all', 'jee_advanced', 'jee_main', 'ap_stem'],
        title: 'Chemical Bonding, Molecular Orbitals & VSEPR',
        sequenceOrder: 3,
        description: 'VSEPR geometry, hybridization ($sp, sp^2, sp^3, sp^3d$), Molecular Orbital (MO) theory, bond order, and magnetic properties.',
        topics: [
          {
            id: 'chem-topic-mo-theory',
            chapterId: 'chem-ch-bonding-mo',
            title: 'Molecular Orbital Theory & Bond Order',
            description: 'LCAO principle, bonding vs antibonding orbitals, and paramagnetism of $O_2$.',
            conceptCount: 1,
            estimatedHours: 4,
            subtopics: [
              {
                id: 'chem-sub-lcao',
                title: 'MO Electronic Configurations',
                description: 'Determining bond orders and stability for homonuclear diatomic molecules.',
                concepts: [
                  {
                    id: 'concept-mo-theory-bond-order',
                    subjectId: 'chemistry',
                    examTracks: ['all', 'jee_advanced', 'jee_main', 'ap_stem'],
                    chapterId: 'chem-ch-bonding-mo',
                    topicId: 'chem-topic-mo-theory',
                    subtopicId: 'chem-sub-lcao',
                    title: 'Molecular Orbital Theory & Bond Order Invariants',
                    summary: 'Calculate bond order $\\text{BO} = \\frac{N_b - N_a}{2}$ and predict magnetic behavior from unpaired electrons.',
                    difficulty: 'medium_hard',
                    estimatedMinutes: 14,
                    xpReward: 30,
                    formalDefinition: 'Linear combination of atomic orbitals (LCAO) yields bonding (in-phase constructive) and antibonding (out-of-phase destructive) molecular orbitals. Bond Order = $(N_{\\text{bonding}} - N_{\\text{antibonding}})/2$.',
                    intuitiveExplanation: 'Constructive overlap places electron density between nuclei, shielding them and pulling them together; antibonding creates a nodal plane of repulsion.',
                    keyFormulas: [
                      {
                        label: 'Bond Order Formula',
                        latex: '\\text{Bond Order} = \\frac{1}{2} (N_b - N_a)',
                        explanation: 'Higher bond order correlates with shorter bond length and higher bond dissociation enthalpy.',
                      },
                    ],
                    keyObservations: ['$O_2$ has bond order 2 and is paramagnetic due to 2 unpaired electrons in $\\pi^* 2p$ orbitals.'],
                    workedExamples: [],
                    commonPitfalls: [],
                    prerequisites: [],
                    relatedConcepts: [],
                  },
                ],
              },
            ],
          },
        ],
      },
      {
        id: 'chem-ch-electrochemistry',
        subjectId: 'chemistry',
        examTracks: ['all', 'jee_advanced', 'jee_main', 'ap_stem'],
        title: 'Electrochemistry & Redox Dynamics',
        sequenceOrder: 4,
        description: 'Galvanic cells, standard reduction potentials, Nernst equation, electrolytic cells, Faraday\'s laws of electrolysis, and battery chemistry.',
        topics: [
          {
            id: 'chem-topic-nernst',
            chapterId: 'chem-ch-electrochemistry',
            title: 'Nernst Equation & Cell Potentials',
            description: 'Non-standard electrode potentials and concentration cell equilibrium.',
            conceptCount: 1,
            estimatedHours: 4,
            subtopics: [
              {
                id: 'chem-sub-cell-potential',
                title: 'Nernst Cell Calculation',
                description: 'Determining $E_{\\text{cell}}$ under varying ionic concentrations.',
                concepts: [
                  {
                    id: 'concept-nernst-equation',
                    subjectId: 'chemistry',
                    examTracks: ['all', 'jee_advanced', 'jee_main', 'ap_stem'],
                    chapterId: 'chem-ch-electrochemistry',
                    topicId: 'chem-topic-nernst',
                    subtopicId: 'chem-sub-cell-potential',
                    title: 'Nernst Equation & Thermodynamic Cell Potentials',
                    summary: 'Calculate cell potential $E_{\\text{cell}} = E^\\circ - \\frac{RT}{nF} \\ln Q$ and connect EMF to free energy $\\Delta G = -nFE$.',
                    difficulty: 'medium',
                    estimatedMinutes: 12,
                    xpReward: 25,
                    formalDefinition: 'The Nernst equation describes cell potential under non-standard conditions: $E = E^\\circ - \\frac{2.303 RT}{n F} \\log_{10} Q$. At $298\\text{ K}$, $E = E^\\circ - \\frac{0.0591}{n} \\log_{10} Q$.',
                    intuitiveExplanation: 'As products accumulate, the forward reaction becomes less favorable, dropping cell voltage until $E=0$ at dead equilibrium.',
                    keyFormulas: [
                      {
                        label: 'Nernst Equation at 298K',
                        latex: 'E_{\\text{cell}} = E^\\circ_{\\text{cell}} - \\frac{0.0591}{n} \\log_{10} Q',
                        explanation: 'Q is the reaction quotient of ion molarities.',
                      },
                    ],
                    keyObservations: ['At equilibrium, $E_{\\text{cell}} = 0$ and $Q = K_{eq}$.'],
                    workedExamples: [],
                    commonPitfalls: [],
                    prerequisites: [],
                    relatedConcepts: [],
                  },
                ],
              },
            ],
          },
        ],
      },
      {
        id: 'chem-ch-inorganic-coordination',
        subjectId: 'chemistry',
        examTracks: ['all', 'jee_advanced', 'jee_main'],
        title: 'Inorganic Chemistry & Coordination Compounds',
        sequenceOrder: 5,
        description: 'Werner\'s theory, IUPAC nomenclature, Crystal Field Theory (CFT), $\\Delta_o$ splitting, d-orbital electronic configurations, and isomerism.',
        topics: [
          {
            id: 'chem-topic-cft',
            chapterId: 'chem-ch-inorganic-coordination',
            title: 'Crystal Field Theory & d-Orbital Splitting',
            description: 'Octahedral and tetrahedral crystal field splitting, high-spin vs low-spin complexes, and color origin.',
            conceptCount: 1,
            estimatedHours: 4,
            subtopics: [
              {
                id: 'chem-sub-cft-octahedral',
                title: 'Octahedral Splitting',
                description: 'Splitting of degenerate d-orbitals into $t_{2g}$ and $e_g$ sets.',
                concepts: [
                  {
                    id: 'concept-crystal-field-theory',
                    subjectId: 'chemistry',
                    examTracks: ['all', 'jee_advanced', 'jee_main'],
                    chapterId: 'chem-ch-inorganic-coordination',
                    topicId: 'chem-topic-cft',
                    subtopicId: 'chem-sub-cft-octahedral',
                    title: 'Crystal Field Theory & $t_{2g}/e_g$ Splitting',
                    summary: 'Predict magnetic moments $\\mu = \\sqrt{n(n+2)}$ BM and complex color from crystal field stabilization energy.',
                    difficulty: 'medium_hard',
                    estimatedMinutes: 14,
                    xpReward: 30,
                    formalDefinition: 'Under an octahedral field of negative ligands, degenerate d-orbitals split into lower energy $t_{2g}$ ($d_{xy}, d_{yz}, d_{xz}$) and higher energy $e_g$ ($d_{z^2}, d_{x^2-y^2}$) separated by energy gap $\\Delta_o$.',
                    intuitiveExplanation: 'Ligands approaching along the coordinate axes repel the $e_g$ orbitals directly facing them, elevating their energy above the between-axis $t_{2g}$ orbitals.',
                    keyFormulas: [
                      {
                        label: 'Spin-Only Magnetic Moment',
                        latex: '\\mu = \\sqrt{n(n+2)} \\quad \\text{B.M.}',
                        explanation: 'n is the number of unpaired d-electrons.',
                      },
                    ],
                    keyObservations: ['Strong field ligands (e.g. $CN^-, CO$) cause large $\\Delta_o > P$, forcing electron pairing (low spin).'],
                    workedExamples: [],
                    commonPitfalls: [],
                    prerequisites: [],
                    relatedConcepts: [],
                  },
                ],
              },
            ],
          },
        ],
      },
      {
        id: 'chem-ch-nsejs-foundations',
        subjectId: 'chemistry',
        examTracks: ['all', 'nsejs', 'iapt_exams', 'stem_olympiad'],
        title: 'NSEJS Junior Chemistry & Stoichiometric Invariants',
        sequenceOrder: 6,
        description: 'Mole concept, limiting reagent calculations, gas laws (PV=nRT), empirical formula determination, and periodic trends.',
        topics: [
          {
            id: 'chem-topic-mole-stoich',
            chapterId: 'chem-ch-nsejs-foundations',
            title: 'Mole Concept & Limiting Reactant Analysis',
            description: 'Mass-to-mole conversions, Avogadro invariant, and theoretical yield boundaries.',
            conceptCount: 1,
            estimatedHours: 4,
            subtopics: [
              {
                id: 'chem-sub-limiting-reagent',
                title: 'Limiting Reagent Stoichiometry',
                description: 'Identifying reactant exhaustion in non-stoichiometric mixtures.',
                concepts: [
                  {
                    id: 'concept-mole-limiting-reactant',
                    subjectId: 'chemistry',
                    examTracks: ['all', 'nsejs', 'iapt_exams'],
                    chapterId: 'chem-ch-nsejs-foundations',
                    topicId: 'chem-topic-mole-stoich',
                    subtopicId: 'chem-sub-limiting-reagent',
                    title: 'Limiting Reagent & Theoretical Yield Invariant',
                    summary: 'Calculate the reactant that yields the least moles of product to govern reaction extent and excess remnants.',
                    difficulty: 'medium',
                    estimatedMinutes: 14,
                    xpReward: 30,
                    formalDefinition: 'For general reaction $aA + bB \\rightarrow cC$, reactant $A$ is limiting if $\\frac{n_A}{a} < \\frac{n_B}{b}$, bounding maximum product yield to $n_C = c \\cdot \\frac{n_A}{a}$.',
                    intuitiveExplanation: 'If you have 10 slices of bread and 3 slices of cheese, cheese limits you to 3 sandwiches despite having leftover bread.',
                    keyFormulas: [
                      {
                        label: 'Mole Ratio Comparison',
                        latex: '\\text{Extent } \\xi = \\min\\left( \\frac{n_A}{a}, \\frac{n_B}{b} \\right)',
                        explanation: 'The smaller normalized mole ratio determines reaction completion.',
                      },
                      {
                        label: 'Ideal Gas Moles',
                        latex: 'n = \\frac{PV}{RT} = \\frac{V_{\\text{STP}}}{22.4 \\text{ L}}',
                        explanation: 'Molar volume relation at standard temperature and pressure.',
                      },
                    ],
                    keyObservations: [
                      'Always normalize initial moles by balancing stoichiometric coefficients before comparing quantities.',
                    ],
                    workedExamples: [],
                    commonPitfalls: [],
                    prerequisites: [],
                    relatedConcepts: [],
                  },
                ],
              },
            ],
          },
        ],
      },
      {
        id: 'chem-ch-metallurgy-polymers',
        subjectId: 'chemistry',
        examTracks: ['all', 'jee_advanced', 'jee_main', 'iapt_exams'],
        title: 'Extractive Metallurgy, Ellingham Diagrams & Materials',
        sequenceOrder: 7,
        description: 'Thermodynamics of metal reduction, Ellingham $\\Delta G^\\circ - T$ graphs, roasting, calcination, and blast furnace reactions.',
        topics: [
          {
            id: 'chem-topic-ellingham',
            chapterId: 'chem-ch-metallurgy-polymers',
            title: 'Ellingham Diagrams & Spontaneous Metal Reduction',
            description: 'Free energy temperature curves governing metallurgical reducing agent selection.',
            conceptCount: 1,
            estimatedHours: 4,
            subtopics: [
              {
                id: 'chem-sub-ellingham-invariants',
                title: 'Ellingham Thermodynamic Invariants',
                description: 'Relative position of oxide free energy lines for carbon vs CO reduction.',
                concepts: [
                  {
                    id: 'concept-ellingham-reduction',
                    subjectId: 'chemistry',
                    examTracks: ['all', 'jee_advanced', 'iapt_exams'],
                    chapterId: 'chem-ch-metallurgy-polymers',
                    topicId: 'chem-topic-ellingham',
                    subtopicId: 'chem-sub-ellingham-invariants',
                    title: 'Ellingham Diagrams & Oxide Reduction Spontaneity',
                    summary: 'Any metal higher on the Ellingham plot can have its oxide reduced by a metal or element lying lower on the diagram.',
                    difficulty: 'medium_hard',
                    estimatedMinutes: 15,
                    xpReward: 35,
                    formalDefinition: 'Based on $\\Delta G^\\circ = \\Delta H^\\circ - T\\Delta S^\\circ$. The slope represents $-\\Delta S^\\circ$. Since $2M(s) + O_2(g) \\rightarrow 2MO(s)$ consumes gas, $\\Delta S < 0$, giving a positive upward slope.',
                    intuitiveExplanation: 'Carbon combustion to CO ($2C + O_2 \\rightarrow 2CO$) produces more gas molecules, so its slope is negative and drops downward, overtaking and reducing all metal oxides at high temperatures.',
                    keyFormulas: [
                      {
                        label: 'Gibbs-Helmholtz Ellingham Slope',
                        latex: '\\frac{d(\\Delta G^\\circ)}{dT} = -\\Delta S^\\circ',
                        explanation: 'Slope changes abruptly at phase transition temperatures (melting/boiling).',
                      },
                    ],
                    keyObservations: [
                      'Below 983 K, CO is a stronger reducing agent than C; above 983 K, C is significantly more effective.',
                    ],
                    workedExamples: [],
                    commonPitfalls: [],
                    prerequisites: [],
                    relatedConcepts: [],
                  },
                ],
              },
            ],
          },
        ],
      },
    ],
  },

  // ==========================================
  // BIOLOGY (6 Chapters)
  // ==========================================
  {
    id: 'biology',
    name: 'Biology',
    tagline: 'Cellular pathways, genetics, molecular biology, and evolutionary dynamics.',
    iconName: 'Dna',
    color: '#e11d48',
    chapters: [
      {
        id: 'bio-ch-genetics',
        subjectId: 'biology',
        examTracks: ['neet', 'nsejs', 'iapt_exams', 'stem_olympiad', 'ap_stem'],
        title: 'Molecular Genetics & Central Dogma',
        sequenceOrder: 1,
        description: 'DNA replication, transcription, RNA processing, ribosomal translation, and gene expression regulation.',
        topics: [
          {
            id: 'bio-topic-central-dogma',
            chapterId: 'bio-ch-genetics',
            title: 'Transcription & Translation Mechanics',
            description: 'Information transfer from nucleic acid sequences to functional polypeptides.',
            conceptCount: 1,
            estimatedHours: 3,
            subtopics: [
              {
                id: 'bio-sub-translation',
                title: 'Ribosomal Translation',
                description: 'Codon triplets, tRNA anticodons, and peptide elongation.',
                concepts: [
                  {
                    id: 'concept-central-dogma',
                    subjectId: 'biology',
                    examTracks: ['neet', 'nsejs', 'iapt_exams', 'stem_olympiad', 'ap_stem'],
                    chapterId: 'bio-ch-genetics',
                    topicId: 'bio-topic-central-dogma',
                    subtopicId: 'bio-sub-translation',
                    title: 'Central Dogma: Transcription & Translation',
                    summary: 'Understand the directional flow of genetic information from DNA to mRNA to peptide chains.',
                    difficulty: 'medium',
                    estimatedMinutes: 10,
                    xpReward: 25,
                    formalDefinition: 'The Central Dogma describes two primary steps: Transcription (DNA template strand copied into mRNA by RNA polymerase in the $5\' \\to 3\'$ direction) and Translation (ribosomes read mRNA codons $5\' \\to 3\'$ to assemble amino acid sequences).',
                    intuitiveExplanation: 'DNA is the master blueprint stored in the secure vault; mRNA is the working photocopy carried to the factory floor (ribosome) to build functional proteins.',
                    keyFormulas: [
                      {
                        label: 'Directionality Invariant',
                        latex: '\\text{DNA } (3\' \\to 5\') \\xrightarrow{\\text{RNA Pol}} \\text{mRNA } (5\' \\to 3\') \\xrightarrow{\\text{Ribosome}} \\text{Protein } (N \\to C)',
                        explanation: 'Nucleic acid synthesis always proceeds from 5-prime to 3-prime phosphate.',
                      },
                    ],
                    keyObservations: [
                      'The genetic code is degenerate (multiple codons encode the same amino acid) but unambiguous.',
                      'AUG is the universal start codon encoding Methionine.',
                    ],
                    workedExamples: [],
                    commonPitfalls: [],
                    interactiveWidget: 'dna_transcription',
                    prerequisites: [],
                    relatedConcepts: [],
                    miniCheckQuestion: {
                      prompt: 'If the DNA template strand reads $3\'\\text{-TAC GGC TTA- }5\'$, what is the resulting mRNA sequence?',
                      options: [
                        '$5\'\\text{-AUG CCG AAU- }3\'$',
                        '$5\'\\text{-AUG CCG UUA- }3\'$',
                        '$3\'\\text{-AUG CCG AAU- }5\'$',
                        '$5\'\\text{-UAC GGC UUA- }3\'$',
                      ],
                      correctIndex: 0,
                      explanation: 'RNA polymerase pairs complementary bases ($T\\to A, A\\to U, C\\to G, G\\to C$) antiparallel $5\' \\to 3\'$.',
                    },
                  },
                ],
              },
            ],
          },
        ],
      },
      {
        id: 'bio-ch-cell-bio',
        subjectId: 'biology',
        examTracks: ['neet', 'nsejs', 'iapt_exams', 'stem_olympiad', 'ap_stem'],
        title: 'Cell Biology & Cellular Energetics',
        sequenceOrder: 2,
        description: 'Membrane transport (osmosis/active transport), glycolysis, Krebs cycle, oxidative phosphorylation, and ATP synthase mechanics.',
        topics: [
          {
            id: 'bio-topic-respiration',
            chapterId: 'bio-ch-cell-bio',
            title: 'Cellular Respiration & Chemiosmosis',
            description: 'Mitochondrial proton gradients, electron transport chain, and oxidative ATP generation.',
            conceptCount: 1,
            estimatedHours: 4,
            subtopics: [
              {
                id: 'bio-sub-atp-synthase',
                title: 'Chemiosmotic Coupling',
                description: 'Proton-motive force driving rotational ATP synthesis.',
                concepts: [
                  {
                    id: 'concept-cellular-respiration-atp',
                    subjectId: 'biology',
                    examTracks: ['neet', 'nsejs', 'iapt_exams', 'stem_olympiad', 'ap_stem'],
                    chapterId: 'bio-ch-cell-bio',
                    topicId: 'bio-topic-respiration',
                    subtopicId: 'bio-sub-atp-synthase',
                    title: 'Chemiosmosis & Proton-Motive ATP Generation',
                    summary: 'Calculate ATP yields across aerobic respiration and understand proton accumulation in the mitochondrial intermembrane space.',
                    difficulty: 'medium',
                    estimatedMinutes: 12,
                    xpReward: 25,
                    formalDefinition: 'Electrons transferred down complexes I-IV pump $H^+$ from the matrix into the intermembrane space, creating an electrochemical proton gradient. As protons flow down this gradient through ATP synthase, ADP is phosphorylated into ATP (~30-32 ATP per glucose).',
                    intuitiveExplanation: 'Like a hydroelectric dam; electron transport pumps water (protons) into the reservoir, and releasing it through the turbine (ATP synthase) generates mechanical power to make ATP.',
                    keyFormulas: [
                      {
                        label: 'Net Aerobic Respiration Reaction',
                        latex: '\\text{C}_6\\text{H}_{12}\\text{O}_6 + 6\\text{O}_2 \\to 6\\text{CO}_2 + 6\\text{H}_2\\text{O} + \\sim 32\\text{ ATP}',
                        explanation: 'Oxygen serves as the final terminal electron acceptor.',
                      },
                    ],
                    keyObservations: ['Uncouplers (e.g. DNP) dissipate the proton gradient as heat without producing ATP.'],
                    workedExamples: [],
                    commonPitfalls: [],
                    prerequisites: [],
                    relatedConcepts: [],
                  },
                ],
              },
            ],
          },
        ],
      },
      {
        id: 'bio-ch-evolution',
        subjectId: 'biology',
        examTracks: ['neet', 'nsejs', 'iapt_exams', 'stem_olympiad', 'ap_stem'],
        title: 'Evolutionary Biology & Population Genetics',
        sequenceOrder: 3,
        description: 'Natural selection, genetic drift, founder effect, Hardy-Weinberg equilibrium $p^2 + 2pq + q^2 = 1$, and speciation mechanisms.',
        topics: [
          {
            id: 'bio-topic-hardy-weinberg',
            chapterId: 'bio-ch-evolution',
            title: 'Hardy-Weinberg Equilibrium & Allele Dynamics',
            description: 'Calculating allele and genotype frequencies under non-evolving model conditions.',
            conceptCount: 1,
            estimatedHours: 4,
            subtopics: [
              {
                id: 'bio-sub-allele-freq',
                title: 'Hardy-Weinberg Equation',
                description: 'Predicting carrier frequencies from homozygous recessive incidence.',
                concepts: [
                  {
                    id: 'concept-hardy-weinberg',
                    subjectId: 'biology',
                    examTracks: ['neet', 'nsejs', 'iapt_exams', 'stem_olympiad', 'ap_stem'],
                    chapterId: 'bio-ch-evolution',
                    topicId: 'bio-topic-hardy-weinberg',
                    subtopicId: 'bio-sub-allele-freq',
                    title: 'Hardy-Weinberg Population Equilibrium',
                    summary: 'Calculate carrier and homozygote frequencies using $p + q = 1$ and $p^2 + 2pq + q^2 = 1$.',
                    difficulty: 'medium',
                    estimatedMinutes: 12,
                    xpReward: 25,
                    formalDefinition: 'In a large, randomly mating diploid population with no mutation, migration, or natural selection, allele frequencies $p$ and $q$ remain constant from generation to generation according to $p^2 + 2pq + q^2 = 1$.',
                    intuitiveExplanation: 'Serves as a null hypothesis benchmark in genetics: if real observed frequencies deviate from HW proportions, evolutionary forces are actively at work.',
                    keyFormulas: [
                      {
                        label: 'Hardy-Weinberg Equation',
                        latex: 'p^2 + 2pq + q^2 = 1, \\quad p + q = 1',
                        explanation: 'p = dominant allele freq; q = recessive allele freq; 2pq = heterozygote carrier freq.',
                      },
                    ],
                    keyObservations: ['Always determine $q$ first by taking the square root of recessive phenotype fraction $q^2$.'],
                    workedExamples: [],
                    commonPitfalls: [],
                    prerequisites: [],
                    relatedConcepts: [],
                  },
                ],
              },
            ],
          },
        ],
      },
      {
        id: 'bio-ch-physiology',
        subjectId: 'biology',
        examTracks: ['neet', 'nsejs', 'iapt_exams', 'stem_olympiad', 'ap_stem'],
        title: 'Human Physiology & Neurobiology',
        sequenceOrder: 4,
        description: 'Action potential generation, voltage-gated ion channels, synaptic transmission, cardiac cycle, and endocrine homeostasis.',
        topics: [
          {
            id: 'bio-topic-neuro',
            chapterId: 'bio-ch-physiology',
            title: 'Action Potential & Synaptic Conduction',
            description: 'Resting membrane potential, $Na^+/K^+$ pumps, depolarization, and neurotransmitter exocytosis.',
            conceptCount: 1,
            estimatedHours: 4,
            subtopics: [
              {
                id: 'bio-sub-action-potential',
                title: 'Action Potential Dynamics',
                description: 'Voltage-gated $Na^+$ activation and $K^+$ repolarization phases.',
                concepts: [
                  {
                    id: 'concept-action-potential-neuro',
                    subjectId: 'biology',
                    examTracks: ['neet', 'nsejs', 'iapt_exams', 'stem_olympiad', 'ap_stem'],
                    chapterId: 'bio-ch-physiology',
                    topicId: 'bio-topic-neuro',
                    subtopicId: 'bio-sub-action-potential',
                    title: 'Action Potential & Ionic Propagation',
                    summary: 'Track voltage changes across $-70\\text{mV} \\to +30\\text{mV} \\to -80\\text{mV}$ through gated channel kinetics.',
                    difficulty: 'medium',
                    estimatedMinutes: 12,
                    xpReward: 25,
                    formalDefinition: 'An all-or-none electrical impulse generated when axonal membrane potential reaches threshold ($-55\\text{mV}$), opening voltage-gated $Na^+$ channels (rapid influx) followed by delayed $K^+$ channel opening (efflux and repolarization).',
                    intuitiveExplanation: 'Like pulling a toilet lever; once past the threshold point, the full flush cycle proceeds automatically to completion regardless of how hard the lever was pressed.',
                    keyFormulas: [
                      {
                        label: 'Nernst Equilibrium Potential',
                        latex: 'E_{\\text{ion}} = \\frac{RT}{zF} \\ln\\left(\\frac{[\\text{ion}]_{\\text{out}}}{[\\text{ion}]_{\\text{in}}}\\right)',
                        explanation: 'Determines reversal potential for specific ionic species.',
                      },
                    ],
                    keyObservations: ['Myelination enables rapid saltatory conduction across Nodes of Ranvier.'],
                    workedExamples: [],
                    commonPitfalls: [],
                    prerequisites: [],
                    relatedConcepts: [],
                  },
                ],
              },
            ],
          },
        ],
      },
      {
        id: 'bio-ch-ecology',
        subjectId: 'biology',
        examTracks: ['neet', 'nsejs', 'iapt_exams', 'stem_olympiad', 'ap_stem'],
        title: 'Ecology, Ecosystem Dynamics & Biodiversity',
        sequenceOrder: 5,
        description: 'Trophic energy pyramids, 10% efficiency rule, biogeochemical carbon/nitrogen cycles, carrying capacity $K$, and population dynamics.',
        topics: [
          {
            id: 'bio-topic-population-dynamics',
            chapterId: 'bio-ch-ecology',
            title: 'Logistic Growth & Carrying Capacity',
            description: 'Exponential vs logistic population models with environmental resistance.',
            conceptCount: 1,
            estimatedHours: 4,
            subtopics: [
              {
                id: 'bio-sub-logistic-growth',
                title: 'Logistic Model',
                description: 'Mathematical derivation of $\\frac{dN}{dt} = rN \\left( \\frac{K - N}{K} \\right)$.',
                concepts: [
                  {
                    id: 'concept-logistic-population-growth',
                    subjectId: 'biology',
                    examTracks: ['neet', 'nsejs', 'iapt_exams', 'stem_olympiad', 'ap_stem'],
                    chapterId: 'bio-ch-ecology',
                    topicId: 'bio-topic-population-dynamics',
                    subtopicId: 'bio-sub-logistic-growth',
                    title: 'Logistic Growth & Environmental Carrying Capacity',
                    summary: 'Model population growth rates incorporating density-dependent resistance as $N \\to K$.',
                    difficulty: 'medium',
                    estimatedMinutes: 12,
                    xpReward: 25,
                    formalDefinition: 'Logistic population growth is governed by $\\frac{dN}{dt} = rN \\left( \\frac{K - N}{K} \\right)$, where $r$ is intrinsic per-capita growth rate and $K$ is carrying capacity.',
                    intuitiveExplanation: 'When population is sparse, growth is nearly exponential; as resources become scarce and population approaches $K$, growth slows smoothly to zero.',
                    keyFormulas: [
                      {
                        label: 'Logistic Growth Differential Equation',
                        latex: '\\frac{dN}{dt} = r N \\left( 1 - \\frac{N}{K} \\right)',
                        explanation: 'Maximum absolute growth rate occurs at inflection point N = K/2.',
                      },
                    ],
                    keyObservations: ['Growth rate is maximized at $N = K/2$, not at $N = K$.'],
                    workedExamples: [],
                    commonPitfalls: [],
                    prerequisites: [{ id: 'concept-deriv-inc-dec', title: 'Calculus Rates of Change', subjectId: 'math' }],
                    relatedConcepts: [],
                  },
                ],
              },
            ],
          },
        ],
      },
      {
        id: 'bio-ch-biotech-comp',
        subjectId: 'biology',
        examTracks: ['neet', 'nsejs', 'iapt_exams', 'stem_olympiad', 'ap_stem'],
        title: 'Biotechnology, CRISPR-Cas9 & Genetic Engineering',
        sequenceOrder: 6,
        description: 'Restriction endonucleases, PCR thermal cycling, plasmid vectors, CRISPR sgRNA targeted cleavage, and DNA sequencing.',
        topics: [
          {
            id: 'bio-topic-crispr-pcr',
            chapterId: 'bio-ch-biotech-comp',
            title: 'CRISPR Gene Editing & PCR Amplification Invariants',
            description: 'Thermal DNA polymerase kinetics and RNA-guided endonuclease targeting.',
            conceptCount: 1,
            estimatedHours: 4,
            subtopics: [
              {
                id: 'bio-sub-crispr-cas9',
                title: 'CRISPR-Cas9 Mechanism',
                description: 'Single-guide RNA (sgRNA) PAM recognition and double-strand break repair.',
                concepts: [
                  {
                    id: 'concept-crispr-cas9-pcr',
                    subjectId: 'biology',
                    examTracks: ['neet', 'nsejs', 'iapt_exams', 'stem_olympiad', 'ap_stem'],
                    chapterId: 'bio-ch-biotech-comp',
                    topicId: 'bio-topic-crispr-pcr',
                    subtopicId: 'bio-sub-crispr-cas9',
                    title: 'CRISPR-Cas9 & PCR Geometric Amplification',
                    summary: 'Understand molecular mechanism of Cas9 endonuclease and $N = N_0 \\cdot 2^n$ exponential amplification in PCR.',
                    difficulty: 'medium_hard',
                    estimatedMinutes: 14,
                    xpReward: 30,
                    formalDefinition: 'CRISPR-Cas9 requires a 20-nt guide sequence complementary to target DNA adjacent to a 5\'-NGG protospacer adjacent motif (PAM) to induce double-strand DNA breaks.',
                    intuitiveExplanation: 'Cas9 is like molecular scissors with a GPS: the guide RNA guides Cas9 to the exact coordinate in 3 billion base pairs to make a precise cut.',
                    keyFormulas: [
                      {
                        label: 'PCR Amplification Yield',
                        latex: 'N_n = N_0 \\cdot (1 + E)^n \\approx N_0 \\cdot 2^n',
                        explanation: 'n is the number of thermal cycles, E is primer efficiency.',
                      },
                    ],
                    keyObservations: [
                      'Without the matching downstream PAM sequence (5\'-NGG), Cas9 cannot unwind or cleave the target DNA.',
                    ],
                    workedExamples: [],
                    commonPitfalls: [],
                    prerequisites: [],
                    relatedConcepts: [],
                  },
                ],
              },
            ],
          },
        ],
      },
      {
        id: 'bio-ch-nsejs-foundations',
        subjectId: 'biology',
        examTracks: ['neet', 'nsejs', 'iapt_exams', 'stem_olympiad', 'ap_stem'],
        title: 'NSEJS Junior Biology & Cell Physiology Invariants',
        sequenceOrder: 7,
        description: 'Mitochondrial respiration, enzyme Michaelis-Menten kinetics, osmosis/water potential, and Mendelian dihybrid ratios.',
        topics: [
          {
            id: 'bio-topic-enzyme-osmosis',
            chapterId: 'bio-ch-nsejs-foundations',
            title: 'Enzyme Catalysis & Osmotic Water Potential',
            description: 'Activation energy depression, pH/temp denaturation, and water potential gradients.',
            conceptCount: 1,
            estimatedHours: 4,
            subtopics: [
              {
                id: 'bio-sub-osmosis-water-potential',
                title: 'Water Potential & Osmotic Equilibrium',
                description: 'Net movement of water down chemical potential gradients $\\Psi = \\Psi_s + \\Psi_p$.',
                concepts: [
                  {
                    id: 'concept-osmosis-water-potential',
                    subjectId: 'biology',
                    examTracks: ['neet', 'nsejs', 'iapt_exams', 'stem_olympiad', 'ap_stem'],
                    chapterId: 'bio-ch-nsejs-foundations',
                    topicId: 'bio-topic-enzyme-osmosis',
                    subtopicId: 'bio-sub-osmosis-water-potential',
                    title: 'Water Potential & Osmotic Equilibrium',
                    summary: 'Water moves spontaneously from regions of higher water potential (less negative) to lower water potential (more negative).',
                    difficulty: 'medium',
                    estimatedMinutes: 12,
                    xpReward: 25,
                    formalDefinition: 'Total water potential $\\Psi_w = \\Psi_s + \\Psi_p$, where solute potential $\\Psi_s = -iCRT$ is always negative for solutions.',
                    intuitiveExplanation: 'Solutes trap water molecules; water flows naturally into saltier regions to equalize chemical potential.',
                    keyFormulas: [
                      {
                        label: 'Total Water Potential',
                        latex: '\\Psi_w = \\Psi_s + \\Psi_p',
                        explanation: 'Solute potential plus turgor/pressure potential in plant and animal cells.',
                      },
                      {
                        label: 'van \'t Hoff Solute Potential',
                        latex: '\\Psi_s = -i C R T',
                        explanation: 'Proportional to ionization factor i and molar concentration C.',
                      },
                    ],
                    keyObservations: [
                      'Pure water at standard temperature and pressure has $\\Psi_w = 0$ MPa by convention.',
                    ],
                    workedExamples: [],
                    commonPitfalls: [],
                    prerequisites: [],
                    relatedConcepts: [],
                  },
                ],
              },
            ],
          },
        ],
      },
    ],
  },
];

// Dynamically inject amplified high-density concepts into core subjects
for (const subject of BASE_CURRICULUM_DATA) {
  for (const chapter of subject.chapters) {
    for (const topic of chapter.topics) {
      const extra = AMPLIFIED_CONCEPTS[topic.id];
      if (extra && extra.length > 0 && topic.subtopics.length > 0) {
        for (const c of extra) {
          if (!topic.subtopics[0].concepts.some((ex) => ex.id === c.id)) {
            topic.subtopics[0].concepts.push(c);
          }
        }
        topic.conceptCount = topic.subtopics.reduce((acc, sub) => acc + sub.concepts.length, 0);
      }
    }
  }
}

export const CURRICULUM_DATA: SubjectCurriculum[] = [
  ...BASE_CURRICULUM_DATA,
  ENGLISH_CURRICULUM,
  DATA_SCIENCE_CURRICULUM,
];

// Depth pass: append the additional topics/concepts that make each chapter
// studyable end to end. Additive only — no shipped chapter, topic or concept
// is removed or reordered. Must run after the amplified-concept merge above so
// newly added topics also receive their amplified concepts.
applyCurriculumExpansion(
  CURRICULUM_DATA, [...COMPUTER_SCIENCE_COMPLETION, ...CURRICULUM_EXPANSION, ...CURRICULUM_EXPANSION_2, ...CURRICULUM_EXPANSION_3, ...CURRICULUM_EXPANSION_4, ...CURRICULUM_EXPANSION_5, ...CURRICULUM_EXPANSION_6, ...OLYMPIAD_EXPANSION_7, ...COMPREHENSIVE_EXAM_EXPANSION_8, ...PLATFORM_COURSES_EXPANSION, ...COMPETITIVE_EXAM_EXPANSION, ...COMPETITIVE_EXAM_EXPANSION_2, ...GLOBAL_EXAM_PHYSICS_EXPANSION, ...GLOBAL_EXAM_KINEMATICS_EXPANSION, ...GLOBAL_EXAM_PHYSICS_COMPLETE_CORE, ...GLOBAL_EXAM_PHYSICS_REMAINDER, ...GLOBAL_EXAM_CHEMISTRY_CORE, ...GLOBAL_EXAM_CHEMISTRY_SYLLABUS_GAPS, ...GLOBAL_EXAM_ICHO_CHEMISTRY, ...GLOBAL_EXAM_BIOLOGY_CORE, ...GLOBAL_EXAM_BIOLOGY_DEPTH, ...GLOBAL_EXAM_BIOLOGY_SYLLABUS_GAPS, ...NEET_BIOLOGY_DETAILED_COVERAGE, ...GLOBAL_EXAM_PHYSICS_FOUNDATIONS, ...GLOBAL_EXAM_PHYSICS_ADVANCED, ...MATHEMATICS_COMPLETION, ...MATHEMATICS_SYLLABUS_GAPS, ...MATHEMATICS_ADVANCED_DEPTH, ...MATHEMATICS_OLYMPIAD_PROOF_DEPTH, ...MATHEMATICS_FOUNDATION_COMPLETION, ...DATA_SCIENCE_COMPLETION, ...ENGLISH_DEPTH_ADDITIONS, ...DATA_SCIENCE_DEPTH_ADDITIONS, ...COMPUTER_SCIENCE_DEPTH_ADDITIONS, ...ENGLISH_DEPTH_ADDITIONS_10, ...DATA_SCIENCE_DEPTH_ADDITIONS_10, ...COMPUTER_SCIENCE_DEPTH_ADDITIONS_10, ...ENGLISH_DEPTH_ADDITIONS_11, ...DATA_SCIENCE_DEPTH_ADDITIONS_11, ...COMPUTER_SCIENCE_DEPTH_ADDITIONS_11, ...ENGLISH_DEPTH_ADDITIONS_12, ...DATA_SCIENCE_DEPTH_ADDITIONS_12, ...COMPUTER_SCIENCE_DEPTH_ADDITIONS_12]);

// Explicitly tag the Appendix C baseline Chemistry concepts for IChO filtering.
// Advanced fields remain separately tagged in the dedicated IChO chapter additions.
const ICHO_CORE_CONCEPT_ID_SET = new Set<string>(ICHO_CORE_CONCEPT_IDS);
for (const subject of CURRICULUM_DATA) {
  if (subject.id !== 'chemistry') continue;
  for (const chapter of subject.chapters) {
    for (const topic of chapter.topics) {
      for (const subtopic of topic.subtopics) {
        for (const concept of subtopic.concepts) {
          if (ICHO_CORE_CONCEPT_ID_SET.has(concept.id) && !concept.examTracks.includes('icho')) {
            concept.examTracks = [...concept.examTracks, 'icho'];
          }
        }
      }
    }
  }
}

// Content-completeness pass: fill the worked-example / pitfall / mini-check
// gaps on concepts that shipped summary-only. Only empty sections are filled;
// populated arrays are never overwritten.
for (const subject of CURRICULUM_DATA) {
  for (const chapter of subject.chapters) {
    for (const topic of chapter.topics) {
      for (const subtopic of topic.subtopics) {
        for (const concept of subtopic.concepts) {
          const extra =
            CONCEPT_ENRICHMENT[concept.id] ||
            CONCEPT_ENRICHMENT_2[concept.id] ||
            CONCEPT_ENRICHMENT_3[concept.id] ||
            CONCEPT_ENRICHMENT_4[concept.id];
          if (!extra) continue;
          if (!concept.workedExamples || concept.workedExamples.length === 0) {
            concept.workedExamples = extra.workedExamples;
          }
          if (!concept.commonPitfalls || concept.commonPitfalls.length === 0) {
            concept.commonPitfalls = extra.commonPitfalls;
          }
          if (!concept.miniCheckQuestion) {
            concept.miniCheckQuestion = extra.miniCheckQuestion;
          }
        }
      }
    }
  }
}

// Exam-track mapping pass: attach the dedicated Indian exam tracks
// (CBSE board, NSEP/NSEC/NSEB national qualifiers, INPhO/INChO/INBO national
// Olympiads) to the foundational and Olympiad chapters that legitimately
// belong to each track. This is additive and idempotent: existing
// examTracks arrays are never cleared, duplicate ids are skipped, and
// 'all' always remains the first entry. Chapters are matched by id, so a
// renamed or removed chapter simply contributes nothing rather than silently
// mis-tagging concepts.
const EXAM_TRACK_CHAPTER_MAP: Record<string, ExamTrackId[]> = {
  // CBSE board curriculum — core secondary-school chapters across subjects.
  'math-ch-conics-geo': ['cbse'],
  'math-ch-diff-calc': ['cbse'],
  'math-ch-integral-calc': ['cbse'],
  'math-ch-linalg': ['cbse'],
  'math-ch-number-theory': ['cbse'],
  'math-ch-prob-stats': ['cbse'],
  'math-ch-discrete-math': ['cbse'],
  'phys-ch-mechanics': ['cbse', 'nsep', 'inpho'],
  'phys-ch-electromagnetism': ['cbse', 'nsep', 'inpho'],
  'phys-ch-thermo': ['cbse', 'nsep', 'inpho'],
  'phys-ch-waves-optics': ['cbse', 'nsep', 'inpho'],
  'phys-ch-quantum-modern': ['cbse', 'nsep', 'inpho'],
  'phys-ch-circuits-ac': ['cbse', 'nsep'],
  'phys-ch-astrophysics': ['nsep', 'inpho'],
  'phys-ch-ipho-olympiad': ['nsep', 'inpho'],
  'phys-ch-ipho-relativity-nsejs': ['nsep', 'inpho'],
  'chem-ch-organic': ['cbse', 'nsec', 'incho'],
  'chem-ch-kinetics-thermo': ['cbse', 'nsec', 'incho'],
  'chem-ch-bonding-mo': ['cbse', 'nsec', 'incho'],
  'chem-ch-electrochemistry': ['cbse', 'nsec', 'incho'],
  'chem-ch-inorganic-coordination': ['cbse', 'nsec', 'incho'],
  'chem-ch-metallurgy-polymers': ['cbse', 'nsec'],
  'chem-ch-spectroscopy-quantum': ['cbse', 'nsec', 'incho'],
  'chem-ch-icho-olympiad': ['nsec', 'incho'],
  'chem-ch-icho-pericyclic-nsejs': ['nsec', 'incho'],
  'bio-ch-genetics': ['cbse', 'nseb', 'inbo'],
  'bio-ch-cell-bio': ['cbse', 'nseb', 'inbo'],
  'bio-ch-evolution': ['cbse', 'nseb', 'inbo'],
  'bio-ch-physiology': ['cbse', 'nseb', 'inbo'],
  'bio-ch-ecology': ['cbse', 'nseb', 'inbo'],
  'bio-ch-biotech-comp': ['cbse', 'nseb'],
  'bio-ch-immunology-neuro': ['cbse', 'nseb', 'inbo'],
  'bio-ch-ibho-ijso-olympiad': ['nseb', 'inbo'],
  'bio-ch-ibo-phylogenetics-plant': ['nseb', 'inbo'],
  'eng-ch-reading-rhetoric': ['cbse'],
  'eng-ch-grammar-syntax': ['cbse'],
  'eng-ch-vocab-etymology': ['cbse'],
  'eng-ch-academic-composition': ['cbse'],
  'eng-ch-literary-analysis': ['cbse'],
};

function applyExamTrackMapping(
  data: SubjectCurriculum[]
): void {
  for (const subject of data) {
    for (const chapter of subject.chapters) {
      const tracksToAdd = EXAM_TRACK_CHAPTER_MAP[chapter.id];
      if (!tracksToAdd) continue;
      for (const topic of chapter.topics) {
        for (const subtopic of topic.subtopics) {
          for (const concept of subtopic.concepts) {
            // Skip concepts that are deliberately scoped to a single, specific
            // exam track (e.g. the NEET-only detailed Biology coverage). These
            // are intentionally narrow and must not be broadened by the
            // chapter-level mapping below.
            if (concept.examTracks.length === 1 && concept.examTracks[0] !== 'all') continue;
            const existing = new Set(concept.examTracks);
            // Ensure 'all' stays first, then append any new tracks in order.
            const additions = tracksToAdd.filter((t) => !existing.has(t));
            if (additions.length > 0) {
              concept.examTracks = [...concept.examTracks, ...additions];
            }
          }
        }
      }
    }
  }
}

applyExamTrackMapping(CURRICULUM_DATA);

// Attach authored, assumption-aware derivations/proofs to their stable concept IDs.
for (const subject of CURRICULUM_DATA) {
  for (const chapter of subject.chapters) {
    for (const topic of chapter.topics) {
      for (const subtopic of topic.subtopics) {
        for (const concept of subtopic.concepts) {
          const derivations = CONCEPT_DERIVATIONS[concept.id];
          if (derivations?.length) {
            concept.derivationsOrProofs = [
              ...(concept.derivationsOrProofs || []),
              ...derivations.filter((item) =>
                !(concept.derivationsOrProofs || []).some((existing) => existing.id === item.id)
              ),
            ];
          }
        }
      }
    }
  }
}

// Recompute topic concept counts once every merge has run, so the UI never
// displays a stale count.
for (const subject of CURRICULUM_DATA) {
  for (const chapter of subject.chapters) {
    for (const topic of chapter.topics) {
      topic.conceptCount = topic.subtopics.reduce(
        (acc, sub) => acc + sub.concepts.length,
        0
      );
    }
  }
}


// Multiple additive curriculum packs may introduce chapters with overlapping
// sequence numbers. Preserve their declared relative order, then canonicalise
// the final per-subject sequence so navigation and curriculum integrity agree.
for (const subject of CURRICULUM_DATA) {
  subject.chapters.sort((left, right) => left.sequenceOrder - right.sequenceOrder);
  subject.chapters.forEach((chapter, index) => {
    chapter.sequenceOrder = index + 1;
  });
}

// Chemistry expansion is registered in the curriculum pipeline.
