import { ConceptDetail, SubjectId } from '../../types/curriculum';
import { ChapterAddition } from './curriculumExpansion';

/**
 * Competitive-exam expansion (Track D).
 *
 * Adds dedicated, exam-aligned chapters — topics and concepts — for the major
 * international, national, and standardized competitive examinations:
 *
 *   Mathematics     IMO, SAT, ACT, AMC/AIME, UKMT, RMO/INMO, GRE/GMAT
 *   Computer Science IOICT, ZIO, ZCO
 *   Physics         KVPY, NEET (plus ACT science reasoning)
 *   Chemistry       KVPY, NEET
 *   Biology         KVPY, NEET
 *   English         SAT, ACT, IELTS, TOEFL, GRE/GMAT
 *   Data Science    GRE/GMAT data insights
 *
 * The shipped curriculum already contains some olympiad chapters (IPhO, IChO,
 * ICT, INMO, AP); this module is *additive* and focuses on the exams not yet
 * given dedicated coverage, modelling each chapter on how the exam is actually
 * structured (sections, problem archetypes, and scoring logic).
 *
 * Authoring rules applied:
 *  - sequenceOrder continues the existing contiguous per-subject chains.
 *  - prerequisites only reference concept ids declared here or already shipped.
 *  - every concept carries a formal definition, an intuition, at least one
 *    worked example with a real final answer, and a genuine pitfall.
 */

// ============================================================
// MATHEMATICS
// ============================================================

const MATH_EXAM_ADDITIONS: ChapterAddition[] = [
  // ---- IMO ----
  {
    subjectId: 'math',
    chapterId: 'math-ch-imo-olympiad',
    examTracks: ['all', 'imo', 'stem_olympiad', 'inmo_rmo'],
    newChapter: {
      id: 'math-ch-imo-olympiad',
      title: 'IMO: International Mathematical Olympiad Proofs & Techniques',
      sequenceOrder: 18,
      description:
        'Proof-based olympiad mathematics at the international standard: inequalities, number theory, combinatorics, and Euclidean geometry.',
    },
    topics: [
      {
        id: 'math-topic-imo-inequalities',
        title: 'IMO Inequalities & Algebraic Techniques',
        description:
          'Core inequality machinery for IMO problems: AM-GM, Cauchy-Schwarz, rearrangement, and tangent-line methods.',
        estimatedHours: 8,
        subtopics: [
          {
            id: 'math-sub-imo-ineq',
            title: 'Inequality Toolkit',
            description: 'The standard inequalities and the techniques used to deploy them in olympiad proofs.',
            concepts: [
              {
                id: 'concept-imo-amgm-inequality',
                title: 'AM-GM Inequality',
                summary:
                  'The arithmetic mean of non-negative numbers is at least their geometric mean, with equality iff all terms are equal.',
                difficulty: 'medium_hard',
                estimatedMinutes: 20,
                xpReward: 45,
                formalDefinition:
                  'For non-negative reals $a_1, a_2, \\dots, a_n$, $\\dfrac{a_1 + a_2 + \\cdots + a_n}{n} \\geq \\sqrt[n]{a_1 a_2 \\cdots a_n}$, with equality if and only if $a_1 = a_2 = \\cdots = a_n$.',
                intuitiveExplanation:
                  'Spreading numbers apart increases their arithmetic average relative to their geometric average. The more unequal the terms, the larger the gap — the inequality measures exactly how much "unevenness" lifts the mean above the product-root.',
                keyFormulas: [
                  {
                    label: 'AM-GM for two terms',
                    latex: '\\frac{a + b}{2} \\geq \\sqrt{ab}',
                    explanation: 'The simplest case: the average of two numbers is at least their geometric mean.',
                  },
                  {
                    label: 'Weighted AM-GM',
                    latex: '\\frac{\\sum w_i a_i}{\\sum w_i} \\geq \\Bigl(\\prod a_i^{w_i}\\Bigr)^{1/\\sum w_i}',
                    explanation: 'Each term can be weighted by a positive coefficient, generalizing the standard form.',
                  },
                ],
                keyObservations: [
                  'Equality holds precisely when all terms are equal — a crucial condition to check in a proof.',
                  'AM-GM is the workhorse for proving product bounds from a sum constraint, and vice versa.',
                  'It often pairs with a normalization trick: scale variables so their sum is fixed, then apply AM-GM directly.',
                ],
                workedExamples: [
                  {
                    id: 'we-imo-amgm-01',
                    title: 'Minimizing a Sum with a Fixed Product',
                    problemStatement:
                      'Given positive reals $a, b, c$ with $abc = 1$, find the minimum value of $a + b + c$.',
                    difficulty: 'medium',
                    stepByStepSolution: [
                      'Apply AM-GM to the three positive terms $a, b, c$: $a + b + c \\geq 3\\sqrt[3]{abc}$.',
                      'Substitute the constraint $abc = 1$: $a + b + c \\geq 3\\sqrt[3]{1} = 3$.',
                      'Check equality: AM-GM equality holds when $a = b = c$. With $abc = 1$ this gives $a = b = c = 1$, for which $a + b + c = 3$.',
                    ],
                    finalAnswer: 'The minimum value is $3$, attained at $a = b = c = 1$.',
                    keyTakeaway:
                      'When a product is fixed, AM-GM converts it into a lower bound on the sum; equality conditions confirm the bound is tight.',
                  },
                ],
                commonPitfalls: [
                  {
                    id: 'cp-imo-amgm-01',
                    trapTitle: 'Applying AM-GM to negative terms',
                    flawedReasoning: 'Use AM-GM on $a - 1, b - 1, c - 1$ directly to bound a sum involving subtracted constants.',
                    correctConcept:
                      'AM-GM requires non-negative arguments. Substituting negative values breaks the inequality, so a sign-safe substitution or absolute value is needed first.',
                    counterExample: 'For $a = 1, b = 2, c = 3$, the term $a - 1 = 0$ is fine, but $a = 0, b = 0, c = 0$ makes every shifted term negative and the inequality reverses.',
                  },
                ],
                prerequisites: [],
                relatedConcepts: [],
                miniCheckQuestion: {
                  prompt: 'For which values does AM-GM on $a, b$ attain equality?',
                  options: [
                    'Only when $a = b$',
                    'Only when $a = 0$',
                    'Whenever $a + b = 1$',
                    'Equality never occurs',
                  ],
                  correctIndex: 0,
                  explanation: 'AM-GM equality holds if and only if every term is equal, so $a = b$.',
                },
              },
              {
                id: 'concept-imo-cauchy-schwarz',
                title: 'Cauchy-Schwarz Inequality',
                summary:
                  'The square of a dot product is bounded by the product of the squared norms — a versatile inequality for sums of products.',
                difficulty: 'medium_hard',
                estimatedMinutes: 22,
                xpReward: 50,
                formalDefinition:
                  'For real numbers $a_1, \\dots, a_n$ and $b_1, \\dots, b_n$, $\\bigl(\\sum a_i b_i\\bigr)^2 \\leq \\bigl(\\sum a_i^2\\bigr)\\bigl(\\sum b_i^2\\bigr)$, with equality iff the vectors $(a_i)$ and $(b_i)$ are proportional.',
                intuitiveExplanation:
                  'The dot product measures how aligned two vectors are. It is largest when the vectors point the same way — at which point it equals the product of their lengths. Cauchy-Schwarz says the dot product can never exceed that product of lengths, capturing the geometric idea that alignment is the best case.',
                keyFormulas: [
                  {
                    label: 'Cauchy-Schwarz',
                    latex: '\\Bigl(\\sum_{i=1}^{n} a_i b_i\\Bigr)^2 \\leq \\Bigl(\\sum_{i=1}^{n} a_i^2\\Bigr)\\Bigl(\\sum_{i=1}^{n} b_i^2\\Bigr)',
                    explanation: 'The core inequality; equality iff $(a_i)$ and $(b_i)$ are scalar multiples.',
                  },
                  {
                    label: 'Titu (Engel) form',
                    latex: '\\sum_{i=1}^{n} \\frac{a_i^2}{b_i} \\geq \\frac{\\bigl(\\sum a_i\\bigr)^2}{\\sum b_i}, \\quad b_i > 0',
                    explanation: 'A fractional repackaging derived from Cauchy-Schwarz, ideal for sum-of-fractions bounds.',
                  },
                ],
                keyObservations: [
                  'The Engel/Titu form is the most olympiad-practical variant: it turns a sum of squared-over-denominator terms into a single squared fraction.',
                  'Equality holds when the vectors are proportional, which often translates into a simple ratio condition on the variables.',
                  'Cauchy-Schwarz is the engine behind many "sum of fractions" and "sum of squares" bounds.',
                ],
                workedExamples: [
                  {
                    id: 'we-imo-cs-01',
                    title: 'Bounding a Sum of Fractions',
                    problemStatement:
                      'Prove that $\\dfrac{a}{b} + \\dfrac{b}{c} + \\dfrac{c}{a} \\geq 3$ for positive reals $a, b, c$.',
                    difficulty: 'medium',
                    stepByStepSolution: [
                      'Write each fraction as a square over a denominator to apply the Engel form: $\\frac{a}{b} = \\frac{a^2}{ab}$, etc.',
                      'Apply Titu: $\\sum \\frac{a^2}{ab} \\geq \\frac{(a + b + c)^2}{ab + bc + ca}$.',
                      'We need $\\frac{(a+b+c)^2}{ab+bc+ca} \\geq 3$, i.e. $(a+b+c)^2 \\geq 3(ab+bc+ca)$.',
                      'Expand: $(a+b+c)^2 = a^2+b^2+c^2+2(ab+bc+ca) \\geq 3(ab+bc+ca)$ reduces to $a^2+b^2+c^2 \\geq ab+bc+ca$, which is AM-GM.',
                    ],
                    finalAnswer: 'The inequality holds, with equality when $a = b = c$.',
                    keyTakeaway:
                      'Rewriting terms as squares over denominators unlocks the Engel form, then a single AM-GM finishes the proof.',
                  },
                ],
                commonPitfalls: [
                  {
                    id: 'cp-imo-cs-01',
                    trapTitle: 'Misremembering the equality condition',
                    flawedReasoning: 'Assume equality holds whenever the sums $\\sum a_i^2$ and $\\sum b_i^2$ are equal.',
                    correctConcept:
                      'Equality in Cauchy-Schwarz requires the vectors to be proportional ($a_i = \\lambda b_i$), not merely to have equal squared norms.',
                    counterExample: 'With $(a_1,a_2)=(1,2)$ and $(b_1,b_2)=(2,1)$, both have squared norm 5, but they are not proportional, so the inequality is strict.',
                  },
                ],
                prerequisites: [],
                relatedConcepts: [],
                miniCheckQuestion: {
                  prompt: 'In Cauchy-Schwarz, when does equality $\\left(\\sum a_i b_i\\right)^2 = \\left(\\sum a_i^2\\right)\\left(\\sum b_i^2\\right)$ hold?',
                  options: [
                    'When $(a_i)$ and $(b_i)$ are proportional',
                    'When all $a_i$ are equal',
                    'When all $b_i$ are zero',
                    'Equality never holds',
                  ],
                  correctIndex: 0,
                  explanation: 'Equality holds exactly when the two vectors are scalar multiples of each other.',
                },
              },
            ],
          },
        ],
      },
      {
        id: 'math-topic-imo-number-theory',
        title: 'IMO Number Theory',
        description:
          'Olympiad number theory: divisibility, modular arithmetic, Fermat and Wilson, and order-of-an-element techniques.',
        estimatedHours: 9,
        subtopics: [
          {
            id: 'math-sub-imo-nt',
            title: 'Divisibility & Modular Arithmetic',
            description: 'Core tools for olympiad number-theory proofs and the theorems that power them.',
            concepts: [
              {
                id: 'concept-imo-fermat-little',
                title: 'Fermat\'s Little Theorem',
                summary:
                  'For a prime $p$ and integer $a$ not divisible by $p$, $a^{p-1} \\equiv 1 \\pmod{p}$ — a foundational tool in olympiad number theory.',
                difficulty: 'medium_hard',
                estimatedMinutes: 22,
                xpReward: 50,
                formalDefinition:
                  'If $p$ is prime and $\\gcd(a, p) = 1$, then $a^{p-1} \\equiv 1 \\pmod{p}$. Equivalently, $a^p \\equiv a \\pmod{p}$ for every integer $a$.',
                intuitiveExplanation:
                  'Modulo a prime, the non-zero residues form a multiplicative group of order $p - 1$. Raising any element to the group order must return the identity — that is exactly what Fermat\'s little theorem says, so it is the multiplicative analog of "a group of size $n$ satisfies $x^n = 1$".',
                keyFormulas: [
                  {
                    label: 'Fermat\'s Little Theorem',
                    latex: 'a^{p-1} \\equiv 1 \\pmod{p}, \\quad \\gcd(a,p)=1',
                    explanation: 'The standard form, used to reduce large powers modulo a prime.',
                  },
                  {
                    label: 'Universal form',
                    latex: 'a^p \\equiv a \\pmod{p} \\quad \\text{for all integers } a',
                    explanation: 'The version that also covers $a$ divisible by $p$ (both sides are then $0$).',
                  },
                ],
                keyObservations: [
                  'It reduces high powers modulo a prime to a small exponent, which is essential for cyclic-pattern problems.',
                  'It generalizes to Euler\'s theorem for composite moduli via the totient function.',
                  'The theorem is often combined with the order of an element to pin down exact exponents.',
                ],
                workedExamples: [
                  {
                    id: 'we-imo-flt-01',
                    title: 'Reducing a Large Power Modulo a Prime',
                    problemStatement: 'Find the remainder when $2^{100}$ is divided by $7$.',
                    difficulty: 'medium',
                    stepByStepSolution: [
                      'Since $7$ is prime and $\gcd(2, 7) = 1$, Fermat\'s little theorem gives $2^{6} \\equiv 1 \\pmod{7}$.',
                      'Write $100 = 6 \\cdot 16 + 4$, so $2^{100} = (2^6)^{16} \\cdot 2^4$.',
                      'Modulo $7$: $(2^6)^{16} \\cdot 2^4 \\equiv 1^{16} \\cdot 16 \\equiv 16 \\pmod{7}$.',
                      'Since $16 = 14 + 2$, the remainder is $2$.',
                    ],
                    finalAnswer: 'The remainder is $2$.',
                    keyTakeaway:
                      'Decompose the exponent by the prime minus one, then reduce the leftover power directly.',
                  },
                ],
                commonPitfalls: [
                  {
                    id: 'cp-imo-flt-01',
                    trapTitle: 'Applying Fermat to a composite modulus',
                    flawedReasoning: 'Use $a^{p-1} \\equiv 1 \\pmod{p}$ with $p = 10$ to reduce powers modulo $10$.',
                    correctConcept:
                      'Fermat\'s little theorem requires a prime modulus. For composite moduli one must use Euler\'s theorem with $\\varphi(n)$, or handle the modulus by factoring.',
                    counterExample: 'Modulo $10$, $2^9 = 512 \\equiv 2$, not $1$; Fermat does not apply because $10$ is composite.',
                  },
                ],
                prerequisites: [],
                relatedConcepts: [],
                miniCheckQuestion: {
                  prompt: 'Fermat\'s little theorem guarantees $a^{p-1} \\equiv 1$ modulo what kind of number?',
                  options: [
                    'Any prime $p$',
                    'Any integer',
                    'Any even number',
                    'Only powers of 2',
                  ],
                  correctIndex: 0,
                  explanation: 'The modulus must be prime (with $\\gcd(a,p)=1$); composite moduli require Euler\'s theorem.',
                },
              },
              {
                id: 'concept-imo-modular-inverse',
                title: 'Modular Inverses',
                summary:
                  'The multiplicative inverse of $a$ modulo $m$ is a value $a^{-1}$ with $a a^{-1} \\equiv 1 \\pmod{m}$, existing exactly when $\gcd(a, m) = 1$.',
                difficulty: 'medium',
                estimatedMinutes: 18,
                xpReward: 40,
                formalDefinition:
                  'For integers $a$ and $m$ with $\gcd(a, m) = 1$, the modular inverse $a^{-1}$ is the unique residue $x \\pmod{m}$ satisfying $a x \\equiv 1 \\pmod{m}$.',
                intuitiveExplanation:
                  'A modular inverse is the "division" operation in modular arithmetic: it undoes multiplication by $a$. It exists precisely when $a$ and $m$ share no common factor, because then $a$ represents a unit in the ring of residues modulo $m$.',
                keyFormulas: [
                  {
                    label: 'Inverse condition',
                    latex: 'a \\, a^{-1} \\equiv 1 \\pmod{m} \\iff \\gcd(a, m) = 1',
                    explanation: 'The inverse exists exactly when $a$ is coprime to the modulus.',
                  },
                  {
                    label: 'Extended Euclidean relation',
                    latex: 'a x + m y = 1',
                    explanation: 'The extended Euclidean algorithm produces integers $x, y$ with $ax + my = 1$; $x$ is the modular inverse of $a$.',
                  },
                ],
                keyObservations: [
                  'The extended Euclidean algorithm computes the inverse efficiently, even for large moduli.',
                  'When $m$ is prime, every non-zero residue has an inverse, which underpins the field structure used in many proofs.',
                  'Modular inverses let you "divide" in congruences, converting $ab \\equiv c$ into $b \\equiv c a^{-1}$.',
                ],
                workedExamples: [
                  {
                    id: 'we-imo-minv-01',
                    title: 'Finding a Modular Inverse',
                    problemStatement: 'Find the inverse of $3$ modulo $7$.',
                    difficulty: 'easy',
                    stepByStepSolution: [
                      'We need $x$ such that $3x \\equiv 1 \\pmod{7}$.',
                      'Test small residues: $3 \\cdot 1 = 3$, $3 \\cdot 2 = 6$, $3 \\cdot 3 = 9 \\equiv 2$, $3 \\cdot 4 = 12 \\equiv 5$, $3 \\cdot 5 = 15 \\equiv 1$.',
                      'So $x = 5$ satisfies $3 \\cdot 5 = 15 \\equiv 1 \\pmod{7}$.',
                    ],
                    finalAnswer: 'The inverse of $3$ modulo $7$ is $5$.',
                    keyTakeaway: 'The inverse is the residue that multiplies with $a$ to give $1$; the extended Euclidean algorithm finds it systematically.',
                  },
                ],
                commonPitfalls: [
                  {
                    id: 'cp-imo-minv-01',
                    trapTitle: 'Assuming every residue has an inverse',
                    flawedReasoning: 'State that the inverse of $2$ modulo $4$ exists and solve $2x \\equiv 1 \\pmod{4}$.',
                    correctConcept:
                      'An inverse exists only when $\\gcd(a, m) = 1$. Since $\\gcd(2, 4) = 2$, $2$ has no inverse modulo $4$.',
                    counterExample: 'No integer $x$ satisfies $2x \\equiv 1 \\pmod{4}$: the left side is always even, the right side is odd.',
                  },
                ],
                prerequisites: [],
                relatedConcepts: [],
                miniCheckQuestion: {
                  prompt: 'When does the modular inverse of $a$ modulo $m$ exist?',
                  options: [
                    'When $\\gcd(a, m) = 1$',
                    'Always, for any $a$ and $m$',
                    'Only when $m$ is even',
                    'Only when $a = 1$',
                  ],
                  correctIndex: 0,
                  explanation: 'The inverse exists exactly when $a$ and $m$ are coprime.',
                },
              },
            ],
          },
        ],
      },
    ],
  },

  // ---- SAT ----
  {
    subjectId: 'math',
    chapterId: 'math-ch-sat-math',
    examTracks: ['all', 'sat'],
    newChapter: {
      id: 'math-ch-sat-math',
      title: 'SAT Mathematics: Heart of Algebra & Problem Solving',
      sequenceOrder: 19,
      description:
        'SAT Math section: heart of algebra, problem solving and data analysis, and geometry readiness with calculator and no-calculator strategies.',
    },
    topics: [
      {
        id: 'math-topic-sat-algebra',
        title: 'SAT Heart of Algebra',
        description: 'Linear equations, systems, inequalities, and the algebraic manipulation the SAT Math section centers on.',
        estimatedHours: 6,
        subtopics: [
          {
            id: 'math-sub-sat-linear',
            title: 'Linear Equations & Systems',
            description: 'Solving and interpreting linear equations and systems, the core of the SAT math no-calculator section.',
            concepts: [
              {
                id: 'concept-sat-linear-systems',
                title: 'Solving Linear Systems',
                summary:
                  'A system of two linear equations in two variables has a unique solution, no solution, or infinitely many solutions depending on the slopes.',
                difficulty: 'easy',
                estimatedMinutes: 14,
                xpReward: 25,
                formalDefinition:
                  'A system $a_1 x + b_1 y = c_1$ and $a_2 x + b_2 y = c_2$ has a unique solution when $a_1 b_2 - a_2 b_1 \\neq 0$; it has no or infinitely many solutions when the determinant is zero.',
                intuitiveExplanation:
                  'Each equation is a line. Two lines cross at one point (unique solution), run parallel forever without meeting (no solution), or lie on the same line (infinitely many solutions). The determinant tests whether the slopes differ, which decides which case you are in.',
                keyFormulas: [
                  {
                    label: 'Determinant condition',
                    latex: 'a_1 b_2 - a_2 b_1 \\neq 0 \\implies \\text{unique solution}',
                    explanation: 'A non-zero determinant means the two lines have different slopes and meet exactly once.',
                  },
                  {
                    label: 'Cramer\'s solution',
                    latex: 'x = \\frac{c_1 b_2 - c_2 b_1}{a_1 b_2 - a_2 b_1}',
                    explanation: 'The $x$-coordinate of the intersection point, computed from determinants.',
                  },
                ],
                keyObservations: [
                  'On the SAT, systems are usually solved by substitution or elimination rather than determinants, but the determinant explains why a unique solution exists.',
                  'Parallel lines (equal slopes, different intercepts) give no solution; coincident lines give infinitely many.',
                  'Word problems translate into systems by setting two expressions for the same quantity equal.',
                ],
                workedExamples: [
                  {
                    id: 'we-sat-sys-01',
                    title: 'Solving a Two-Equation System',
                    problemStatement: 'Solve the system $2x + y = 7$ and $x - y = 2$.',
                    difficulty: 'easy',
                    stepByStepSolution: [
                      'Add the two equations: $(2x + y) + (x - y) = 7 + 2 \\implies 3x = 9$.',
                      'Solve for $x$: $x = 3$.',
                      'Substitute into $x - y = 2$: $3 - y = 2 \\implies y = 1$.',
                    ],
                    finalAnswer: '$x = 3,\\ y = 1$.',
                    keyTakeaway: 'Elimination is fastest when coefficients are chosen to cancel a variable directly.',
                  },
                ],
                commonPitfalls: [
                  {
                    id: 'cp-sat-sys-01',
                    trapTitle: 'Sign errors in elimination',
                    flawedReasoning: 'Subtract the equations and forget to distribute the minus sign across both terms of the subtracted equation.',
                    correctConcept:
                      'When eliminating by subtraction, every term of the subtracted equation changes sign; distribute the minus to all terms before combining.',
                    counterExample: 'Subtracting $x - y = 2$ from $2x + y = 7$ as $2x + y - x - y = 7 - 2$ wrongly gives $x = 5$ instead of the correct $x = 3$.',
                  },
                ],
                prerequisites: [],
                relatedConcepts: [],
                miniCheckQuestion: {
                  prompt: 'A system of two distinct non-parallel lines always has how many solutions?',
                  options: ['Exactly one', 'None', 'Infinitely many', 'Exactly two'],
                  correctIndex: 0,
                  explanation: 'Two non-parallel lines intersect at exactly one point, giving a unique solution.',
                },
              },
              {
                id: 'concept-sat-linear-inequalities',
                title: 'Linear Inequalities & Graphs',
                summary:
                  'Solving and graphing linear inequalities, including interpreting solution regions on the coordinate plane.',
                difficulty: 'easy_medium',
                estimatedMinutes: 15,
                xpReward: 30,
                formalDefinition:
                  'A linear inequality in two variables $ax + by < c$ defines a half-plane; the boundary line $ax + by = c$ is included when the inequality is $\\leq$ or $\\geq$, and excluded when it is $<$ or $>$.',
                intuitiveExplanation:
                  'An inequality does not pin down a single point — it selects every point on one side of a line. The line itself is the boundary; whether it is "part of the answer" depends on strict versus non-strict inequality.',
                keyFormulas: [
                  {
                    label: 'Half-plane boundary',
                    latex: 'ax + by < c \\quad \\text{or} \\quad ax + by \\leq c',
                    explanation: 'The solution set is a half-plane; strict inequalities exclude the boundary line.',
                  },
                ],
                keyObservations: [
                  'Testing a single point (often the origin) determines which side of the line is the solution region.',
                  'A dashed boundary marks a strict inequality; a solid boundary marks a non-strict one.',
                  'The SAT frequently asks you to interpret the solution region of a real-world constraint.',
                ],
                workedExamples: [
                  {
                    id: 'we-sat-ineq-01',
                    title: 'Graphing a Linear Inequality',
                    problemStatement: 'Describe the solution set of $y < 2x + 1$.',
                    difficulty: 'easy',
                    stepByStepSolution: [
                      'Graph the boundary line $y = 2x + 1$; because the inequality is strict ($<$), draw it dashed.',
                      'Test the origin $(0, 0)$: $0 < 2(0) + 1 = 1$ is true, so the origin side is the solution.',
                      'Shade the half-plane below the dashed line (the side containing the origin).',
                    ],
                    finalAnswer: 'The open half-plane below the dashed line $y = 2x + 1$, including the origin.',
                    keyTakeaway: 'Always test a point to decide which side to shade, and match the boundary style to strict vs non-strict.',
                  },
                ],
                commonPitfalls: [
                  {
                    id: 'cp-sat-ineq-01',
                    trapTitle: 'Shading the wrong side',
                    flawedReasoning: 'Shade above the line by default without testing a point.',
                    correctConcept:
                      'The correct side depends on the inequality; test a convenient point such as the origin to determine it.',
                    counterExample: 'For $y < 2x + 1$, the origin satisfies the inequality, so the correct region is below the line, not above.',
                  },
                ],
                prerequisites: [],
                relatedConcepts: [],
                miniCheckQuestion: {
                  prompt: 'For the strict inequality $y < 2x + 1$, how is the boundary line drawn?',
                  options: ['Dashed (excluded)', 'Solid (included)', 'Dotted red', 'No line at all'],
                  correctIndex: 0,
                  explanation: 'Strict inequalities exclude the boundary, so the line is drawn dashed.',
                },
              },
            ],
          },
        ],
      },
      {
        id: 'math-topic-sat-data',
        title: 'SAT Problem Solving & Data Analysis',
        description: 'Ratios, proportions, scatter plots, and statistics — the applied math the SAT tests alongside algebra.',
        estimatedHours: 5,
        subtopics: [
          {
            id: 'math-sub-sat-data',
            title: 'Ratios, Statistics & Graphs',
            description: 'Proportion reasoning, measures of center, and interpreting scatter plots and tables.',
            concepts: [
              {
                id: 'concept-sat-ratios-proportions',
                title: 'Ratios & Proportions',
                summary:
                  'A ratio compares two quantities; a proportion states two ratios are equal, and solving proportions is central to SAT scaling problems.',
                difficulty: 'easy',
                estimatedMinutes: 12,
                xpReward: 25,
                formalDefinition:
                  'A ratio $a : b$ compares quantities $a$ and $b$. The proportion $\\dfrac{a}{b} = \\dfrac{c}{d}$ holds when the two ratios are equivalent, solvable by cross-multiplication $ad = bc$.',
                intuitiveExplanation:
                  'A ratio captures how much of one thing there is per unit of another. A proportion checks that two such comparisons agree, letting you scale a known relationship to a new size — cross-multiplication is the mechanical step that solves it.',
                keyFormulas: [
                  {
                    label: 'Cross-multiplication',
                    latex: '\\frac{a}{b} = \\frac{c}{d} \\iff ad = bc',
                    explanation: 'The core solving step for a proportion with one unknown.',
                  },
                  {
                    label: 'Unit-rate form',
                    latex: '\\text{rate} = \\frac{\\text{quantity}}{\\text{unit}}',
                    explanation: 'Normalizing to a per-unit rate makes scaling straightforward.',
                  },
                ],
                keyObservations: [
                  'Always reduce ratios to simplest form before comparing.',
                  'Scaling problems often hide a unit rate; finding it first simplifies the proportion.',
                  'On the SAT, watch for ratios given as "part to part" versus "part to whole" — they are not interchangeable.',
                ],
                workedExamples: [
                  {
                    id: 'we-sat-ratio-01',
                    title: 'Scaling a Recipe with a Proportion',
                    problemStatement: 'A recipe uses $3$ cups of flour for $2$ loaves. How many cups are needed for $5$ loaves?',
                    difficulty: 'easy',
                    stepByStepSolution: [
                      'Set up the proportion $\\dfrac{3}{2} = \\dfrac{x}{5}$.',
                      'Cross-multiply: $3 \\cdot 5 = 2x \\implies 15 = 2x$.',
                      'Solve: $x = 7.5$.',
                    ],
                    finalAnswer: '$7.5$ cups of flour.',
                    keyTakeaway: 'Form the proportion with matching quantities on the same side, then cross-multiply.',
                  },
                ],
                commonPitfalls: [
                  {
                    id: 'cp-sat-ratio-01',
                    trapTitle: 'Mixing part-to-part and part-to-whole',
                    flawedReasoning: 'Set up a proportion using a part-to-part ratio on one side and a part-to-whole ratio on the other.',
                    correctConcept:
                      'Both sides of a proportion must compare the same kind of relationship; part-to-part and part-to-whole ratios cannot be equated directly.',
                    counterExample: 'A class has 3 boys and 5 girls. Equating the boy-to-girl ratio $3:5$ with the boy-to-total ratio $3:8$ gives a false proportion.',
                  },
                ],
                prerequisites: [],
                relatedConcepts: [],
                miniCheckQuestion: {
                  prompt: 'Solving $\\dfrac{a}{b} = \\dfrac{c}{d}$ for an unknown is done by which step?',
                  options: ['Cross-multiplication', 'Adding the denominators', 'Squaring both sides', 'Ignoring the unknown'],
                  correctIndex: 0,
                  explanation: 'Cross-multiplication ($ad = bc$) is the standard method to solve a proportion.',
                },
              },
              {
                id: 'concept-sat-statistics',
                title: 'SAT Statistics: Center & Spread',
                summary:
                  'Mean, median, mode, range, and standard deviation — the measures of center and spread the SAT tests on data sets.',
                difficulty: 'easy_medium',
                estimatedMinutes: 16,
                xpReward: 30,
                formalDefinition:
                  'The mean is $\\bar{x} = \\frac{1}{n}\\sum x_i$; the median is the middle value (or average of the two middle values); the range is $\\max - \\min$. Each summarizes a different aspect of a data set.',
                intuitiveExplanation:
                  'Each measure answers a different question: the mean is the "balance point," the median is the "middle," and the range is the "spread." The SAT tests whether you can pick the right one for the context and spot when an outlier skews the mean away from the median.',
                keyFormulas: [
                  {
                    label: 'Mean',
                    latex: '\\bar{x} = \\frac{1}{n}\\sum_{i=1}^{n} x_i',
                    explanation: 'The arithmetic average; sensitive to outliers.',
                  },
                  {
                    label: 'Range',
                    latex: '\\text{range} = x_{\\max} - x_{\\min}',
                    explanation: 'The simplest spread measure; uses only the two extremes.',
                  },
                ],
                keyObservations: [
                  'The median is resistant to outliers; the mean is pulled by them — comparing the two reveals skew.',
                  'Adding or removing a symmetric pair of values leaves the mean unchanged.',
                  'The SAT often asks which measure best represents a skewed data set; the median is usually the answer.',
                ],
                workedExamples: [
                  {
                    id: 'we-sat-stats-01',
                    title: 'Comparing Mean and Median Under an Outlier',
                    problemStatement: 'Data set: $2, 4, 6, 8, 100$. Compare the mean and median.',
                    difficulty: 'easy',
                    stepByStepSolution: [
                      'Order the data is already sorted: $2, 4, 6, 8, 100$.',
                      'The median is the middle value: $6$.',
                      'The mean is $\\frac{2 + 4 + 6 + 8 + 100}{5} = \\frac{120}{5} = 24$.',
                      'The mean ($24$) is far above the median ($6$) because the outlier $100$ skews the average.',
                    ],
                    finalAnswer: 'Mean $= 24$, median $= 6$; the outlier pulls the mean well above the median.',
                    keyTakeaway: 'A large gap between mean and median signals skew caused by an outlier; the median better represents the bulk of the data.',
                  },
                ],
                commonPitfalls: [
                  {
                    id: 'cp-sat-stats-01',
                    trapTitle: 'Reporting the mean for skewed data',
                    flawedReasoning: 'Use the mean as the "typical" value for a skewed income-like data set.',
                    correctConcept:
                      'For skewed data, the median is the better representative because the mean is distorted by extreme values.',
                    counterExample: 'With incomes $30, 32, 35, 38, 200$ (thousands), the mean is $67$ while the median is $35$; the mean overstates the typical income.',
                  },
                ],
                prerequisites: [],
                relatedConcepts: [],
                miniCheckQuestion: {
                  prompt: 'Which measure of center is least affected by a single extreme outlier?',
                  options: ['Median', 'Mean', 'Mode', 'Range'],
                  correctIndex: 0,
                  explanation: 'The median depends only on the middle value(s), so outliers do not shift it.',
                },
              },
            ],
          },
        ],
      },
    ],
  },

  // ---- ACT ----
  {
    subjectId: 'math',
    chapterId: 'math-ch-act-math',
    examTracks: ['all', 'act'],
    newChapter: {
      id: 'math-ch-act-math',
      title: 'ACT Mathematics: Algebra, Geometry & Trigonometry',
      sequenceOrder: 20,
      description:
        'ACT Math test: pre-algebra through trigonometry, with emphasis on speed, accuracy, and problem-solving strategies across 60 questions in 60 minutes.',
    },
    topics: [
      {
        id: 'math-topic-act-algebra',
        title: 'ACT Algebra & Functions',
        description: 'Linear, quadratic, and exponential functions, equations, and the algebra the ACT Math section emphasizes.',
        estimatedHours: 6,
        subtopics: [
          {
            id: 'math-sub-act-functions',
            title: 'Functions & Equations',
            description: 'Function notation, quadratic behavior, and solving equations — the algebra core of the ACT.',
            concepts: [
              {
                id: 'concept-act-functions',
                title: 'Function Notation & Evaluation',
                summary:
                  'A function maps each input to exactly one output; function notation $f(x)$ names the output for input $x$, and evaluation substitutes a value.',
                difficulty: 'easy',
                estimatedMinutes: 12,
                xpReward: 25,
                formalDefinition:
                  'A function $f$ is a rule assigning to each element $x$ in its domain exactly one element $f(x)$ in its range. Evaluating $f$ at $a$ means computing $f(a)$ by substituting $a$ for $x$.',
                intuitiveExplanation:
                  'Think of a function as a machine: you drop in an input, and it produces one definite output. The notation $f(x)$ is just "the output of machine $f$ when the input is $x$"; evaluation is the act of feeding a specific value in.',
                keyFormulas: [
                  {
                    label: 'Evaluation',
                    latex: 'f(a) = \\text{substitute } a \\text{ for } x \\text{ in } f(x)',
                    explanation: 'To evaluate, replace every $x$ with the given value and simplify.',
                  },
                  {
                    label: 'Composition',
                    latex: '(f \\circ g)(x) = f(g(x))',
                    explanation: 'Compose by feeding the output of one function into the next.',
                  },
                ],
                keyObservations: [
                  'A function can have only one output per input — the vertical line test on a graph confirms this.',
                  'Composition evaluates the inner function first, then the outer.',
                  'The ACT often tests function evaluation with nested or piecewise definitions.',
                ],
                workedExamples: [
                  {
                    id: 'we-act-func-01',
                    title: 'Evaluating and Composing Functions',
                    problemStatement: 'If $f(x) = 2x + 3$ and $g(x) = x^2$, find $(f \\circ g)(4)$.',
                    difficulty: 'easy',
                    stepByStepSolution: [
                      'First compute the inner function: $g(4) = 4^2 = 16$.',
                      'Then feed the result into $f$: $f(g(4)) = f(16) = 2(16) + 3 = 32 + 3 = 35$.',
                    ],
                    finalAnswer: '$(f \\circ g)(4) = 35$.',
                    keyTakeaway: 'Evaluate the inner function first, then substitute its output into the outer function.',
                  },
                ],
                commonPitfalls: [
                  {
                    id: 'cp-act-func-01',
                    trapTitle: 'Reversing composition order',
                    flawedReasoning: 'Compute $g(f(4))$ instead of $f(g(4))$ by reading left to right.',
                    correctConcept:
                      'In $(f \\circ g)(x) = f(g(x))$, the rightmost function ($g$) is applied first, then $f$.',
                    counterExample: 'For $f(x)=2x+3, g(x)=x^2$, $(f\\circ g)(4)=35$ but $g(f(4))=g(11)=121$, a different value.',
                  },
                ],
                prerequisites: [],
                relatedConcepts: [],
                miniCheckQuestion: {
                  prompt: 'In $(f \\circ g)(x)$, which function is applied first?',
                  options: ['$g$ (the inner function)', '$f$ (the outer function)', 'Both at once', 'Neither'],
                  correctIndex: 0,
                  explanation: 'Composition applies the inner function $g$ first, then feeds its output into $f$.',
                },
              },
              {
                id: 'concept-act-quadratic',
                title: 'Quadratic Functions & Equations',
                summary:
                  'Quadratic functions model parabolas; solving quadratics via factoring, the quadratic formula, and understanding the vertex and roots.',
                difficulty: 'medium',
                estimatedMinutes: 18,
                xpReward: 35,
                formalDefinition:
                  'A quadratic function $f(x) = ax^2 + bx + c$ ($a \\neq 0$) has a parabolic graph with vertex at $x = -\\frac{b}{2a}$. Its roots satisfy $ax^2 + bx + c = 0$, solvable by factoring or the quadratic formula $x = \\frac{-b \\pm \\sqrt{b^2 - 4ac}}{2a}$.',
                intuitiveExplanation:
                  'A quadratic is the simplest curve that bends — it models anything with a single turning point, like a thrown ball. The vertex is the peak or valley, and the roots are where the curve crosses the axis. The quadratic formula always finds the crossing points, factoring just does it faster when the numbers are friendly.',
                keyFormulas: [
                  {
                    label: 'Quadratic formula',
                    latex: 'x = \\frac{-b \\pm \\sqrt{b^2 - 4ac}}{2a}',
                    explanation: 'The universal root formula; works for any quadratic.',
                  },
                  {
                    label: 'Vertex',
                    latex: 'x_{\\text{vertex}} = -\\frac{b}{2a}',
                    explanation: 'The $x$-coordinate of the parabola\'s turning point.',
                  },
                ],
                keyObservations: [
                  'The discriminant $b^2 - 4ac$ determines the number of real roots: two, one, or none.',
                  'The vertex gives the maximum or minimum value, which the ACT tests in applied contexts.',
                  'Factoring is fastest when the quadratic factors cleanly; the formula is the fallback.',
                ],
                workedExamples: [
                  {
                    id: 'we-act-quad-01',
                    title: 'Solving a Quadratic by Factoring',
                    problemStatement: 'Solve $x^2 - 5x + 6 = 0$.',
                    difficulty: 'easy',
                    stepByStepSolution: [
                      'Factor the quadratic: $x^2 - 5x + 6 = (x - 2)(x - 3)$.',
                      'Set each factor to zero: $x - 2 = 0$ or $x - 3 = 0$.',
                      'Solve: $x = 2$ or $x = 3$.',
                    ],
                    finalAnswer: '$x = 2$ and $x = 3$.',
                    keyTakeaway: 'When a quadratic factors into linear terms, the roots are the values that make each factor zero.',
                  },
                ],
                commonPitfalls: [
                  {
                    id: 'cp-act-quad-01',
                    trapTitle: 'Sign errors in the quadratic formula',
                    flawedReasoning: 'Write $x = \\frac{-b \\pm \\sqrt{b^2 - 4ac}}{2a}$ as $\\frac{b \\pm \\sqrt{b^2 - 4ac}}{2a}$, dropping the minus on $b$.',
                    correctConcept:
                      'The formula has $-b$ in the numerator; forgetting it flips the roots\' signs and gives wrong answers.',
                    counterExample: 'For $x^2 - 5x + 6 = 0$ ($a=1, b=-5, c=6$), the correct roots are $2, 3$; dropping the minus gives $\\frac{5 \\pm 1}{2} = 3, 2$ only by coincidence, but for $x^2 + 5x + 6 = 0$ it gives $2, 3$ instead of the correct $-2, -3$.',
                  },
                ],
                prerequisites: [],
                relatedConcepts: [],
                miniCheckQuestion: {
                  prompt: 'The discriminant $b^2 - 4ac$ tells you what about a quadratic\'s roots?',
                  options: [
                    'How many real roots it has',
                    'The vertex location',
                    'The leading coefficient',
                    'The $y$-intercept',
                  ],
                  correctIndex: 0,
                  explanation: 'The discriminant determines whether there are two, one, or no real roots.',
                },
              },
            ],
          },
        ],
      },
      {
        id: 'math-topic-act-geometry',
        title: 'ACT Geometry & Trigonometry',
        description: 'Plane and solid geometry, coordinate geometry, and right-triangle trigonometry for the ACT Math section.',
        estimatedHours: 5,
        subtopics: [
          {
            id: 'math-sub-act-trig',
            title: 'Triangles & Trigonometry',
            description: 'The Pythagorean theorem, special right triangles, and sine, cosine, and tangent on the ACT.',
            concepts: [
              {
                id: 'concept-act-pythagorean',
                title: 'Pythagorean Theorem & Right Triangles',
                summary:
                  'In a right triangle, the square of the hypotenuse equals the sum of the squares of the legs — the foundation of ACT geometry and trigonometry.',
                difficulty: 'easy',
                estimatedMinutes: 13,
                xpReward: 28,
                formalDefinition:
                  'For a right triangle with legs $a, b$ and hypotenuse $c$: $a^2 + b^2 = c^2$. It holds exactly for right triangles and is the basis for the distance formula and trigonometric ratios.',
                intuitiveExplanation:
                  'The theorem is a statement about areas: the two smaller squares on the legs fit together to make the square on the hypotenuse. It lets you find a missing side whenever you know the other two, and it is the bridge to all of right-triangle trigonometry.',
                keyFormulas: [
                  {
                    label: 'Pythagorean theorem',
                    latex: 'a^2 + b^2 = c^2',
                    explanation: 'The core relation for any right triangle; $c$ is always the hypotenuse.',
                  },
                  {
                    label: 'Distance formula (derived)',
                    latex: 'd = \\sqrt{(x_2 - x_1)^2 + (y_2 - y_1)^2}',
                    explanation: 'Applying the theorem to a right triangle on a coordinate grid gives the distance formula.',
                  },
                ],
                keyObservations: [
                  'The converse is also true: if $a^2 + b^2 = c^2$, the triangle is a right triangle.',
                  'Special triples like $3$-$4$-$5$ and $5$-$12$-$13$ appear often on the ACT and are worth memorizing.',
                  'The distance formula is the Pythagorean theorem applied to coordinate differences.',
                ],
                workedExamples: [
                  {
                    id: 'we-act-pyth-01',
                    title: 'Finding a Missing Leg',
                    problemStatement: 'A right triangle has hypotenuse $13$ and one leg $5$. Find the other leg.',
                    difficulty: 'easy',
                    stepByStepSolution: [
                      'Apply $a^2 + b^2 = c^2$ with $c = 13$ and $a = 5$: $5^2 + b^2 = 13^2$.',
                      'Compute: $25 + b^2 = 169 \\implies b^2 = 144$.',
                      'Take the positive root: $b = 12$.',
                    ],
                    finalAnswer: 'The other leg is $12$ (a $5$-$12$-$13$ triple).',
                    keyTakeaway: 'Identify the hypotenuse, substitute into the theorem, and solve for the unknown side.',
                  },
                ],
                commonPitfalls: [
                  {
                    id: 'cp-act-pyth-01',
                    trapTitle: 'Squaring instead of taking a root',
                    flawedReasoning: 'After $b^2 = 144$, report $b = 144$ instead of $b = 12$.',
                    correctConcept:
                      'After computing $b^2$, take the square root to find the side length; forgetting the root leaves the answer squared.',
                    counterExample: 'Reporting $b = 144$ for a triangle with hypotenuse $13$ is impossible, since a leg cannot exceed the hypotenuse.',
                  },
                ],
                prerequisites: [],
                relatedConcepts: [],
                miniCheckQuestion: {
                  prompt: 'In the Pythagorean theorem $a^2 + b^2 = c^2$, what is $c$?',
                  options: ['The hypotenuse', 'The shorter leg', 'The sum of the legs', 'The right angle'],
                  correctIndex: 0,
                  explanation: '$c$ is always the hypotenuse, the side opposite the right angle.',
                },
              },
              {
                id: 'concept-act-trig-ratios',
                title: 'Right-Triangle Trigonometric Ratios',
                summary:
                  'Sine, cosine, and tangent relate the angles of a right triangle to ratios of its sides, the heart of ACT trigonometry.',
                difficulty: 'medium',
                estimatedMinutes: 17,
                xpReward: 32,
                formalDefinition:
                  'For a right triangle with angle $\\theta$, $\\sin\\theta = \\dfrac{\\text{opposite}}{\\text{hypotenuse}}$, $\\cos\\theta = \\dfrac{\\text{adjacent}}{\\text{hypotenuse}}$, and $\\tan\\theta = \\dfrac{\\text{opposite}}{\\text{adjacent}}$.',
                intuitiveExplanation:
                  'The trig ratios are just names for three fixed side-ratios of a right triangle, once an angle is fixed. Because similar triangles have identical ratios, the value depends only on the angle, not the triangle\'s size — that is why a sine is a function of an angle.',
                keyFormulas: [
                  {
                    label: 'SOH-CAH-TOA',
                    latex: '\\sin\\theta = \\tfrac{\\text{opp}}{\\text{hyp}}, \\quad \\cos\\theta = \\tfrac{\\text{adj}}{\\text{hyp}}, \\quad \\tan\\theta = \\tfrac{\\text{opp}}{\\text{adj}}',
                    explanation: 'The three defining ratios for a right-triangle angle.',
                  },
                  {
                    label: 'Pythagorean identity',
                    latex: '\\sin^2\\theta + \\cos^2\\theta = 1',
                    explanation: 'Follows directly from the Pythagorean theorem; links the ratios.',
                  },
                ],
                keyObservations: [
                  'Label sides relative to the chosen angle: opposite, adjacent, hypotenuse.',
                  'The Pythagorean identity connects sine and cosine and is a quick ACT check.',
                  'On the ACT, trig is applied to find a missing side from a known angle and one side, or vice versa.',
                ],
                workedExamples: [
                  {
                    id: 'we-act-trig-01',
                    title: 'Finding a Side Using Tangent',
                    problemStatement: 'A right triangle has an angle of $30^\\circ$ and an opposite side of $5$. Find the adjacent side.',
                    difficulty: 'medium',
                    stepByStepSolution: [
                      'Use $\\tan 30^\\circ = \\dfrac{\\text{opposite}}{\\text{adjacent}} = \\dfrac{5}{\\text{adjacent}}$.',
                      'Since $\\tan 30^\\circ = \\dfrac{1}{\\sqrt{3}}$, we have $\\dfrac{1}{\\sqrt{3}} = \\dfrac{5}{\\text{adjacent}}$.',
                      'Cross-multiply: $\\text{adjacent} = 5\\sqrt{3}$.',
                    ],
                    finalAnswer: 'The adjacent side is $5\\sqrt{3}$.',
                    keyTakeaway: 'Choose the ratio that uses the known side and the unknown side, then solve the resulting proportion.',
                  },
                ],
                commonPitfalls: [
                  {
                    id: 'cp-act-trig-01',
                    trapTitle: 'Mixing up opposite and adjacent',
                    flawedReasoning: 'Use the side next to the angle as the "opposite," producing a wrong ratio.',
                    correctConcept:
                      'The opposite side is across from the angle; the adjacent side is next to it (not the hypotenuse). Mislabeling swaps sine and cosine.',
                    counterExample: 'For a $30^\\circ$ angle, using the adjacent side as "opposite" gives $\\sin 30^\\circ = \\text{adj/hyp}$ instead of the correct $\\text{opp/hyp}$.',
                  },
                ],
                prerequisites: [],
                relatedConcepts: [],
                miniCheckQuestion: {
                  prompt: 'Which ratio is $\\tan\\theta$ in a right triangle?',
                  options: [
                    'Opposite over adjacent',
                    'Adjacent over hypotenuse',
                    'Opposite over hypotenuse',
                    'Hypotenuse over opposite',
                  ],
                  correctIndex: 0,
                  explanation: 'Tangent is opposite over adjacent (TOA in SOH-CAH-TOA).',
                },
              },
            ],
          },
        ],
      },
    ],
  },

  // ---- AMC / AIME ----
  {
    subjectId: 'math',
    chapterId: 'math-ch-amc-aime',
    examTracks: ['all', 'amc_aime', 'stem_olympiad'],
    newChapter: {
      id: 'math-ch-amc-aime',
      title: 'AMC & AIME: American Competition Mathematics',
      sequenceOrder: 21,
      description:
        'AMC 10/12 and AIME problem solving: counting, probability, number theory, and algebra under time pressure with integer-answer formats.',
    },
    topics: [
      {
        id: 'math-topic-amc-counting',
        title: 'AMC Counting & Probability',
        description: 'The counting and probability archetypes that dominate AMC 10/12 and AIME problems.',
        estimatedHours: 6,
        subtopics: [
          {
            id: 'math-sub-amc-counting',
            title: 'Counting Principles',
            description: 'Fundamental counting, permutations, combinations, and pigeonhole applications in competition problems.',
            concepts: [
              {
                id: 'concept-amc-counting-principle',
                title: 'Fundamental Counting Principle',
                summary:
                  'If a task has stages with $n_1, n_2, \\dots$ independent choices, the total number of outcomes is the product $n_1 n_2 \\cdots$.',
                difficulty: 'easy_medium',
                estimatedMinutes: 14,
                xpReward: 30,
                formalDefinition:
                  'For a sequence of independent choices where stage $i$ offers $n_i$ options, the total number of distinct outcomes is $\\prod_{i} n_i$.',
                intuitiveExplanation:
                  'Counting is like building a meal one course at a time: if you have 3 appetizers, 4 mains, and 2 desserts, you make 3 × 4 × 2 complete meals. The multiplication principle just chains this "for each of the first choice, here are the second choices" logic across every stage.',
                keyFormulas: [
                  {
                    label: 'Multiplication principle',
                    latex: '\\text{total} = \\prod_{i=1}^{k} n_i',
                    explanation: 'Multiply the number of choices at each independent stage.',
                  },
                  {
                    label: 'Factorial (ordered arrangements)',
                    latex: 'n! = n(n-1)\\cdots 1',
                    explanation: 'The number of ways to arrange $n$ distinct items in order.',
                  },
                ],
                keyObservations: [
                  'The principle applies only when choices at each stage are independent of prior choices.',
                  'When order matters, use permutations ($n!$ or $P(n,r)$); when it does not, use combinations.',
                  'The pigeonhole principle is a complementary tool: if items exceed containers, some container holds at least two.',
                ],
                workedExamples: [
                  {
                    id: 'we-amc-count-01',
                    title: 'Counting License Plates',
                    problemStatement: 'A license plate has 3 letters followed by 2 digits. How many plates are possible if letters and digits can repeat?',
                    difficulty: 'easy',
                    stepByStepSolution: [
                      'There are 26 choices for each of the 3 letters and 10 choices for each of the 2 digits.',
                      'Apply the multiplication principle: $26 \\times 26 \\times 26 \\times 10 \\times 10$.',
                      'Compute: $26^3 = 17576$ and $10^2 = 100$, so the total is $17576 \\times 100 = 1{,}757{,}600$.',
                    ],
                    finalAnswer: '$1{,}757{,}600$ possible plates.',
                    keyTakeaway: 'Multiply the independent stage counts; repeat choices mean each stage keeps its full option set.',
                  },
                ],
                commonPitfalls: [
                  {
                    id: 'cp-amc-count-01',
                    trapTitle: 'Adding instead of multiplying',
                    flawedReasoning: 'Add the stage counts ($26 + 26 + 26 + 10 + 10$) to get the total.',
                    correctConcept:
                      'Choices at independent stages combine multiplicatively, not additively; addition applies when counting alternatives, not combinations.',
                    counterExample: 'Adding gives $98$, which is far too small; multiplying gives the correct $1{,}757{,}600$ plates.',
                  },
                ],
                prerequisites: [],
                relatedConcepts: [],
                miniCheckQuestion: {
                  prompt: 'How do you combine the number of choices at independent counting stages?',
                  options: ['Multiply them', 'Add them', 'Subtract them', 'Ignore them'],
                  correctIndex: 0,
                  explanation: 'The multiplication principle combines independent stage choices by multiplying.',
                },
              },
              {
                id: 'concept-amc-pigeonhole',
                title: 'Pigeonhole Principle',
                summary:
                  'If more objects than containers are placed into the containers, at least one container holds more than one object — a powerful AMC/AIME tool.',
                difficulty: 'medium',
                estimatedMinutes: 16,
                xpReward: 35,
                formalDefinition:
                  'If $n$ objects are placed into $m$ containers with $n > m$, then at least one container contains at least $\\lceil n/m \\rceil$ objects.',
                intuitiveExplanation:
                  'Imagine stuffing letters into mailboxes. If you have more letters than boxes, you cannot avoid putting at least two letters in some box — no matter how cleverly you distribute them. The pigeonhole principle captures this unavoidable crowding and turns it into a guaranteed conclusion.',
                keyFormulas: [
                  {
                    label: 'Basic form',
                    latex: 'n > m \\implies \\exists \\text{ a container with } \\geq 2 \\text{ objects}',
                    explanation: 'The simplest guarantee: more objects than boxes forces a double occupancy.',
                  },
                  {
                    label: 'Generalized form',
                    latex: '\\text{at least one container has } \\geq \\left\\lceil \\frac{n}{m} \\right\\rceil',
                    explanation: 'The strengthened guarantee for distributing $n$ objects into $m$ boxes.',
                  },
                ],
                keyObservations: [
                  'The strength comes from being unavoidable — it gives a guarantee, not a typical case.',
                  'Choose the "pigeons" and "holes" carefully; the conclusion follows from the count.',
                  'It often appears in AMC/AIME problems about colors, residues, or grouping.',
                ],
                workedExamples: [
                  {
                    id: 'we-amc-pigeon-01',
                    title: 'Guaranteeing a Matching Pair',
                    problemStatement: 'How many socks must you draw (from socks of several colors) to guarantee at least one matching pair?',
                    difficulty: 'medium',
                    stepByStepSolution: [
                      'Treat each color as a "pigeonhole" and each drawn sock as a "pigeon."',
                      'With $k$ colors, drawing $k$ socks could give one of each color with no pair.',
                      'The next sock — the $(k+1)$-th — must land in one of the $k$ color-holes, creating a pair.',
                    ],
                    finalAnswer: '$k + 1$ socks, where $k$ is the number of distinct colors.',
                    keyTakeaway: 'Model the worst case (one per hole), then add one to force the guaranteed overlap.',
                  },
                ],
                commonPitfalls: [
                  {
                    id: 'cp-amc-pigeon-01',
                    trapTitle: 'Confusing pigeons and holes',
                    flawedReasoning: 'Treat the containers as the objects and the objects as the containers, inverting the conclusion.',
                    correctConcept:
                      'Identify what is being distributed (pigeons) and the categories they fall into (holes); the guarantee applies to the holes receiving pigeons.',
                    counterExample: 'Saying "5 boxes and 10 socks means each box has 2" ignores that distribution is uneven; the guarantee is that some box has at least $\\lceil 10/5 \\rceil = 2$, not that all do.',
                  },
                ],
                prerequisites: [],
                relatedConcepts: [],
                miniCheckQuestion: {
                  prompt: 'If 7 objects are placed into 3 containers, what is guaranteed?',
                  options: [
                    'At least one container holds at least 3 objects',
                    'Every container holds exactly 3',
                    'No container holds more than 2',
                    'Each container is empty',
                  ],
                  correctIndex: 0,
                  explanation: '$\\lceil 7/3 \\rceil = 3$, so at least one container holds at least 3 objects.',
                },
              },
            ],
          },
        ],
      },
    ],
  },

  // ---- UKMT ----
  {
    subjectId: 'math',
    chapterId: 'math-ch-ukmt',
    examTracks: ['all', 'ukmt', 'stem_olympiad'],
    newChapter: {
      id: 'math-ch-ukmt',
      title: 'UKMT: UK Mathematics Trust Challenges',
      sequenceOrder: 22,
      description:
        'UKMT Senior and Junior Mathematical Challenges: elegant multiple-choice problem solving emphasizing insight over calculation.',
    },
    topics: [
      {
        id: 'math-topic-ukmt-logic',
        title: 'UKMT Logical & Number Reasoning',
        description: 'The logical, algebraic, and number-theoretic reasoning patterns in UKMT challenge problems.',
        estimatedHours: 5,
        subtopics: [
          {
            id: 'math-sub-ukmt-logic',
            title: 'Pattern & Reasoning',
            description: 'Recognizing patterns, algebraic reasoning, and elegant shortcuts that UKMT problems reward.',
            concepts: [
              {
                id: 'concept-ukmt-algebraic-reasoning',
                title: 'Algebraic Pattern Reasoning',
                summary:
                  'UKMT problems reward recognizing algebraic structure and using substitution or symmetry to simplify a problem without heavy computation.',
                difficulty: 'easy_medium',
                estimatedMinutes: 15,
                xpReward: 32,
                formalDefinition:
                  'Algebraic pattern reasoning identifies invariant structure or symmetry in an expression and uses substitution, factoring, or symmetry to reduce a problem to a simpler equivalent before computing.',
                intuitiveExplanation:
                  'Rather than grinding through arithmetic, look for what stays the same when variables change or how an expression is symmetric. A clever substitution often collapses a messy expression to a clean one — UKMT problems are built to reward this kind of insight.',
                keyFormulas: [
                  {
                    label: 'Symmetry shortcut',
                    latex: '(a+b)(a-b) = a^2 - b^2',
                    explanation: 'Difference of squares is a classic symmetry-driven simplification.',
                  },
                  {
                    label: 'Substitution normalization',
                    latex: '\\text{let } s = a + b, \\ p = ab',
                    explanation: 'Expressing problems in terms of sum and product reveals hidden structure.',
                  },
                ],
                keyObservations: [
                  'Look for symmetry or repeated sub-expressions before expanding everything.',
                  'Normalizing with sum/product substitutions often simplifies symmetric expressions.',
                  'UKMT questions are designed so the elegant path is faster and less error-prone than brute force.',
                ],
                workedExamples: [
                  {
                    id: 'we-ukmt-alg-01',
                    title: 'Simplifying with a Symmetry Shortcut',
                    problemStatement: 'Simplify $(x + 5)(x - 5) + 25$.',
                    difficulty: 'easy',
                    stepByStepSolution: [
                      'Recognize the difference of squares: $(x + 5)(x - 5) = x^2 - 25$.',
                      'Add the $25$: $x^2 - 25 + 25 = x^2$.',
                    ],
                    finalAnswer: '$x^2$.',
                    keyTakeaway: 'Spotting a difference of squares turns a product-plus-constant into a single term.',
                  },
                ],
                commonPitfalls: [
                  {
                    id: 'cp-ukmt-alg-01',
                    trapTitle: 'Expanding without looking for structure',
                    flawedReasoning: 'Expand every product term-by-term even when a known identity applies.',
                    correctConcept:
                      'Check for standard identities (difference of squares, perfect square, symmetric sum/product form) before expanding; they usually shorten the work.',
                    counterExample: 'Expanding $(x+5)(x-5)$ fully gives $x^2 - 5x + 5x - 25$, introducing canceling terms the identity handles in one step.',
                  },
                ],
                prerequisites: [],
                relatedConcepts: [],
                miniCheckQuestion: {
                  prompt: 'What is $(a+b)(a-b)$?',
                  options: ['$a^2 - b^2$', '$a^2 + b^2$', '$a^2 - 2ab + b^2$', '$2ab$'],
                  correctIndex: 0,
                  explanation: 'The difference of squares identity gives $(a+b)(a-b) = a^2 - b^2$.',
                },
              },
            ],
          },
        ],
      },
    ],
  },

  // ---- RMO / INMO ----
  {
    subjectId: 'math',
    chapterId: 'math-ch-rmo-inmo',
    examTracks: ['all', 'inmo_rmo', 'stem_olympiad', 'imo'],
    newChapter: {
      id: 'math-ch-rmo-inmo',
      title: 'RMO & INMO: Indian Mathematical Olympiad Proofs',
      sequenceOrder: 23,
      description:
        'Regional Mathematical Olympiad and Indian National Mathematical Olympiad: proof-based problems in algebra, geometry, and number theory.',
    },
    topics: [
      {
        id: 'math-topic-rmo-geometry',
        title: 'RMO/INMO Euclidean Geometry',
        description: 'Classical Euclidean geometry techniques: triangle centers, congruence, similarity, and circle theorems.',
        estimatedHours: 7,
        subtopics: [
          {
            id: 'math-sub-rmo-geom',
            title: 'Triangle & Circle Geometry',
            description: 'The core geometry tools and theorems used in RMO and INMO proof problems.',
            concepts: [
              {
                id: 'concept-rmo-similar-triangles',
                title: 'Similar Triangles & Proportionality',
                summary:
                  'Triangles are similar when their angles are equal, and corresponding sides are proportional — the backbone of RMO/INMO geometry.',
                difficulty: 'medium',
                estimatedMinutes: 18,
                xpReward: 38,
                formalDefinition:
                  'Two triangles are similar if their corresponding angles are equal. Then corresponding sides are proportional: $\\dfrac{a_1}{a_2} = \\dfrac{b_1}{b_2} = \\dfrac{c_1}{c_2} = k$, the scale factor.',
                intuitiveExplanation:
                  'Similar triangles are the same shape, just scaled. Because they share the same angles, every side of one is the corresponding side of the other multiplied by the same scale factor. This lets you translate a length in one triangle into a length in another — the geometric equivalent of a proportion.',
                keyFormulas: [
                  {
                    label: 'AA similarity',
                    latex: '\\angle A = \\angle A \\text{ and } \\angle B = \\angle B \\implies \\triangle ABC \\sim \\triangle A\'B\'C\'',
                    explanation: 'Two equal angles guarantee similarity; the third follows automatically.',
                  },
                  {
                    label: 'Proportional sides',
                    latex: '\\frac{AB}{A\'B\'} = \\frac{BC}{B\'C\'} = \\frac{CA}{C\'A\'}',
                    explanation: 'Once similar, all three pairs of corresponding sides share one scale factor.',
                  },
                ],
                keyObservations: [
                  'The AA criterion is the most-used similarity test in olympiad geometry.',
                  'A shared angle plus a parallel line is a classic way to establish similarity.',
                  'Similarity converts unknown lengths into proportions that can be solved.',
                ],
                workedExamples: [
                  {
                    id: 'we-rmo-sim-01',
                    title: 'Finding a Length via Similarity',
                    problemStatement: 'In $\\triangle ABC$, a line through $B$ meets $AC$ at $D$ with $AD = 2$, $DC = 6$, and $AB = 4$. If $BD \\parallel $ a line making $\\angle ABD = \\angle ACB$, find $BC$.',
                    difficulty: 'medium',
                    stepByStepSolution: [
                      'The condition $\\angle ABD = \\angle ACB$ with the shared angle at $A$ makes $\\triangle ABD \\sim \\triangle ACB$ (AA similarity).',
                      'Set up the proportion: $\\dfrac{AB}{AC} = \\dfrac{AD}{AB}$.',
                      'We have $AC = AD + DC = 2 + 6 = 8$ and $AB = 4$, so $\\dfrac{4}{8} = \\dfrac{2}{4}$, which holds — confirming similarity.',
                      'Now $\\dfrac{AB}{AC} = \\dfrac{BD}{BC} = \\dfrac{1}{2}$, and from the first proportion $BC = \\dfrac{AB^2}{AD} = \\dfrac{16}{2} = 8$.',
                    ],
                    finalAnswer: '$BC = 8$.',
                    keyTakeaway: 'Establish similarity via a shared angle and a second equal angle, then translate lengths through the scale factor.',
                  },
                ],
                commonPitfalls: [
                  {
                    id: 'cp-rmo-sim-01',
                    trapTitle: 'Matching sides to wrong angles',
                    flawedReasoning: 'Set up the proportion by matching sides arbitrarily rather than by corresponding vertices.',
                    correctConcept:
                      'Corresponding sides must be opposite equal angles; misaligning the vertex correspondence produces a wrong proportion.',
                    counterExample: 'Matching $AB/A\'B\'$ with $BC/A\'C\'$ (instead of $BC/B\'C\'$) gives a proportion that does not reflect the actual similarity.',
                  },
                ],
                prerequisites: [],
                relatedConcepts: [],
                miniCheckQuestion: {
                  prompt: 'Which criterion guarantees two triangles are similar from two equal angles?',
                  options: ['AA similarity', 'SSS congruence', 'SAS congruence', 'None'],
                  correctIndex: 0,
                  explanation: 'Two equal angles (AA) guarantee similarity; the third angle then follows.',
                },
              },
            ],
          },
        ],
      },
    ],
  },

  // ---- GRE / GMAT (Quant) ----
  {
    subjectId: 'math',
    chapterId: 'math-ch-gre-gmat-quant',
    examTracks: ['all', 'gre_gmat'],
    newChapter: {
      id: 'math-ch-gre-gmat-quant',
      title: 'GRE & GMAT Quantitative Reasoning',
      sequenceOrder: 24,
      description:
        'GRE Quantitative Reasoning and GMAT Quantitative sections: arithmetic, algebra, geometry, and data interpretation with problem-solving and data-sufficiency formats.',
    },
    topics: [
      {
        id: 'math-topic-gre-gmat-quant',
        title: 'Arithmetic, Algebra & Data Interpretation',
        description: 'The quantitative content and question formats tested on the GRE and GMAT.',
        estimatedHours: 6,
        subtopics: [
          {
            id: 'math-sub-gre-gmat-quant',
            title: 'Quantitative Reasoning',
            description: 'Arithmetic, algebra, geometry, and the data-sufficiency logic unique to the GMAT.',
            concepts: [
              {
                id: 'concept-gre-gmat-data-sufficiency',
                title: 'GMAT Data Sufficiency',
                summary:
                  'Data sufficiency asks whether given statements, alone or together, provide enough information to answer a question — testing logical reasoning, not just computation.',
                difficulty: 'medium',
                estimatedMinutes: 18,
                xpReward: 38,
                formalDefinition:
                  'For a question with two statements, the answer choices evaluate sufficiency: (A) statement 1 alone is sufficient, (B) statement 2 alone is sufficient, (C) both together are sufficient, (D) each alone is sufficient, (E) neither is sufficient.',
                intuitiveExplanation:
                  'Data sufficiency is a logic puzzle about information, not arithmetic. You are not asked to compute the answer — you are asked whether you *could* compute it from the given statements. The key skill is testing each statement in isolation, then together, and deciding if the question is decidable.',
                keyFormulas: [
                  {
                    label: 'Sufficiency test',
                    latex: '\\text{Statement alone } \\Rightarrow \\text{ one unique answer?',
                    explanation: 'A statement is sufficient if it determines exactly one answer to the question.',
                  },
                  {
                    label: 'Combined test',
                    latex: '\\text{Both statements } \\Rightarrow \\text{ one unique answer?',
                    explanation: 'If neither alone works, the pair is sufficient only if together they determine a unique answer.',
                  },
                ],
                keyObservations: [
                  'Always evaluate each statement alone first, before considering them together.',
                  'A statement that allows two different answers is not sufficient, even if it narrows the range.',
                  'Avoid solving for a specific value unless the question demands it; sufficiency, not the value, is the goal.',
                ],
                workedExamples: [
                  {
                    id: 'we-gmat-ds-01',
                    title: 'Assessing Data Sufficiency',
                    problemStatement:
                      'Is the integer $x$ even? Statement 1: $x$ is a multiple of 4. Statement 2: $x$ is a multiple of 6.',
                    difficulty: 'medium',
                    stepByStepSolution: [
                      'Test statement 1 alone: if $x$ is a multiple of 4, then $x$ is even. This alone answers "yes" uniquely — statement 1 is sufficient.',
                      'Statement 1 alone being sufficient means the answer is determined without statement 2.',
                      'In the standard choices, "statement 1 alone is sufficient" is choice (A).',
                    ],
                    finalAnswer: 'Statement 1 alone is sufficient (choice A); any multiple of 4 is even.',
                    keyTakeaway: 'Evaluate each statement in isolation; if one already forces a unique answer, you need not test the combination.',
                  },
                ],
                commonPitfalls: [
                  {
                    id: 'cp-gmat-ds-01',
                    trapTitle: 'Assuming both statements are needed',
                    flawedReasoning: 'Always test both statements together and conclude the pair is required.',
                    correctConcept:
                      'Each statement must be tested alone first; a single sufficient statement makes the pair unnecessary, and a single sufficient statement determines the answer on its own.',
                    counterExample: 'If statement 1 alone already fixes the answer, choosing "both needed" overstates what is required.',
                  },
                ],
                prerequisites: [],
                relatedConcepts: [],
                miniCheckQuestion: {
                  prompt: 'In GMAT data sufficiency, what makes a statement "sufficient"?',
                  options: [
                    'It determines exactly one answer to the question',
                    'It is the longest statement',
                    'It is always needed with the second',
                    'It contains a number',
                  ],
                  correctIndex: 0,
                  explanation: 'A statement is sufficient if it allows exactly one definite answer to the question.',
                },
              },
            ],
          },
        ],
      },
    ],
  },
];

// ============================================================
// COMPUTER SCIENCE
// ============================================================

const CS_EXAM_ADDITIONS: ChapterAddition[] = [
  // ---- IOICT ----
  {
    subjectId: 'cs',
    chapterId: 'cs-ch-ioict-algorithms',
    examTracks: ['all', 'ioict', 'ict_hackathon', 'ai_ml_foundations'],
    newChapter: {
      id: 'cs-ch-ioict-algorithms',
      title: 'IOICT: Algorithms & Computational Thinking',
      sequenceOrder: 13,
      description:
        'International informatics olympiad problem solving: dynamic programming, graph algorithms, and the computational-thinking modelling that competitive programming demands.',
    },
    topics: [
      {
        id: 'cs-topic-ioict-dp',
        title: 'IOICT Dynamic Programming',
        description: 'Dynamic programming fundamentals: optimal substructure, overlapping subproblems, and the tabulation vs memoization approaches.',
        estimatedHours: 8,
        subtopics: [
          {
            id: 'cs-sub-ioict-dp',
            title: 'Dynamic Programming Foundations',
            description: 'The structure of DP problems and the two standard implementation strategies.',
            concepts: [
              {
                id: 'concept-ioict-dp-substructure',
                title: 'Optimal Substructure & Overlapping Subproblems',
                summary:
                  'Dynamic programming solves problems whose optimal solution builds from optimal sub-solutions, with those sub-solutions reused across many parts of the problem.',
                difficulty: 'medium_hard',
                estimatedMinutes: 22,
                xpReward: 50,
                formalDefinition:
                  'A problem has optimal substructure if an optimal solution contains optimal solutions to its subproblems, and overlapping subproblems if the same subproblem is solved repeatedly. DP exploits both to avoid recomputation via a recurrence and a memo table.',
                intuitiveExplanation:
                  'DP is careful bookkeeping. When the same small piece of the problem keeps coming back (overlapping subproblems) and the best answer for a big piece is built from the best answers of its small pieces (optimal substructure), you solve each small piece once and reuse it. The recurrence captures the build-up; the table prevents redoing work.',
                keyFormulas: [
                  {
                    label: 'DP recurrence',
                    latex: 'dp[i] = \\min_{j < i} \\bigl(dp[j] + \\text{cost}(j, i)\\bigr)',
                    explanation: 'The standard form: the best solution to stage $i$ is the best over all earlier stages $j$ of the sub-solution plus the cost of the step.',
                  },
                  {
                    label: 'Top-down vs bottom-up',
                    latex: '\\text{memoization (top-down)} \\quad \\text{vs} \\quad \\text{tabulation (bottom-up)}',
                    explanation: 'Two equivalent implementations: recursion with a memo cache, or iterative filling of a table.',
                  },
                ],
                keyObservations: [
                  'If a naive recursive solution recomputes the same subproblems, DP will make it efficient.',
                  'Define the state carefully — the state must capture exactly what is needed to extend the solution.',
                  'Tabulation is iterative and avoids recursion overhead; memoization is often easier to derive from a recursion.',
                ],
                workedExamples: [
                  {
                    id: 'we-ioict-dp-01',
                    title: 'Climbing Stairs with DP',
                    problemStatement: 'Count the number of ways to climb $n$ stairs, taking 1 or 2 steps at a time.',
                    difficulty: 'medium',
                    stepByStepSolution: [
                      'Let $dp[i]$ be the number of ways to reach stair $i$. The last step is either 1 or 2 stairs, so $dp[i] = dp[i-1] + dp[i-2]$.',
                      'Base cases: $dp[1] = 1$ (one way), $dp[2] = 2$ (1+1 or 2).',
                      'For $n = 4$: $dp[3] = dp[2] + dp[1] = 3$, $dp[4] = dp[3] + dp[2] = 5$.',
                    ],
                    finalAnswer: 'For $n = 4$, there are $5$ ways.',
                    keyTakeaway: 'Identify the recurrence from the possible last move, set base cases, and fill the table bottom-up.',
                  },
                ],
                commonPitfalls: [
                  {
                    id: 'cp-ioict-dp-01',
                    trapTitle: 'Wrong state definition',
                    flawedReasoning: 'Define $dp[i]$ as a value that does not capture all information needed to extend the solution, producing an incorrect recurrence.',
                    correctConcept:
                      'The DP state must include every parameter that affects future choices; an incomplete state silently drops cases and yields wrong answers.',
                    counterExample: 'For a coin-change problem, defining $dp[i]$ by amount alone (ignoring which coins are allowed) fails to model the constraint correctly.',
                  },
                ],
                prerequisites: [],
                relatedConcepts: [],
                miniCheckQuestion: {
                  prompt: 'What two properties must a problem have for dynamic programming to apply?',
                  options: [
                    'Optimal substructure and overlapping subproblems',
                    'Sorting and searching',
                    'Recursion and iteration',
                    'Hashing and indexing',
                  ],
                  correctIndex: 0,
                  explanation: 'DP requires optimal substructure and overlapping subproblems to avoid recomputation.',
                },
              },
            ],
          },
        ],
      },
      {
        id: 'cs-topic-ioict-graphs',
        title: 'IOICT Graph Algorithms',
        description: 'Shortest paths, traversal, and the graph modeling that IOICT/competitive problems rely on.',
        estimatedHours: 7,
        subtopics: [
          {
            id: 'cs-sub-ioict-graphs',
            title: 'Shortest Paths & Traversal',
            description: 'BFS, Dijkstra, and the graph techniques for path and connectivity problems.',
            concepts: [
              {
                id: 'concept-ioict-dijkstra',
                title: 'Dijkstra\'s Shortest-Path Algorithm',
                summary:
                  'Dijkstra\'s algorithm finds shortest paths from a source in a graph with non-negative edge weights using a greedy relaxation over a priority queue.',
                difficulty: 'medium_hard',
                estimatedMinutes: 22,
                xpReward: 50,
                formalDefinition:
                  'Starting from a source, Dijkstra\'s algorithm repeatedly selects the unvisited vertex with the smallest tentative distance and relaxes its outgoing edges, guaranteeing the shortest path distances once the priority queue empties, provided all edge weights are non-negative.',
                intuitiveExplanation:
                  'Imagine expanding a frontier of known distances outward from the source. At each step you settle the closest unsettled node, because with non-negative weights nothing can reach it faster via another route. The priority queue always hands you the next node to settle, and relaxing its edges updates neighbors — building shortest paths outward layer by layer.',
                keyFormulas: [
                  {
                    label: 'Relaxation step',
                    latex: '\\text{if } d[u] + w(u, v) < d[v], \\text{ set } d[v] = d[u] + w(u, v)',
                    explanation: 'The core update: a shorter path to $v$ through $u$ replaces the current distance.',
                  },
                  {
                    label: 'Time complexity',
                    latex: 'O((V + E) \\log V) \\text{ with a binary heap}',
                    explanation: 'Using a priority queue, Dijkstra runs in near-linear time for sparse graphs.',
                  },
                ],
                keyObservations: [
                  'Dijkstra requires non-negative edge weights; negative weights break the greedy choice and need Bellman-Ford.',
                  'The priority queue is what makes the algorithm efficient — it always extracts the next-closest unsettled vertex.',
                  'It computes single-source shortest paths; running it from every source gives all-pairs (for non-negative graphs).',
                ],
                workedExamples: [
                  {
                    id: 'we-ioict-dijkstra-01',
                    title: 'Shortest Path on a Weighted Graph',
                    problemStatement: 'Find the shortest path from $A$ to $C$ with edges $A\\to B$ (weight 2), $B\\to C$ (weight 3), $A\\to C$ (weight 7).',
                    difficulty: 'medium',
                    stepByStepSolution: [
                      'Start at $A$ with distance $0$. Relax its edges: $d[B] = 2$, $d[C] = 7$.',
                      'Settle $B$ (smallest unsettled distance). Relax $B\\to C$: $d[B] + 3 = 5 < 7$, so update $d[C] = 5$.',
                      'Settle $C$ with distance $5$. The shortest path is $A \\to B \\to C$ with total weight $5$.',
                    ],
                    finalAnswer: 'Shortest path $A \\to B \\to C$ with total distance $5$.',
                    keyTakeaway: 'Settle the closest unsettled node, relax its edges, and the priority queue ensures each node is finalized at its shortest distance.',
                  },
                ],
                commonPitfalls: [
                  {
                    id: 'cp-ioict-dijkstra-01',
                    trapTitle: 'Applying Dijkstra to negative weights',
                    flawedReasoning: 'Use Dijkstra on a graph with a negative edge, trusting the greedy choice still holds.',
                    correctConcept:
                      'Dijkstra\'s greedy finalization assumes no edge can reduce a settled distance; negative weights violate this, so Bellman-Ford is required.',
                    counterExample: 'With a negative edge $B\\to C = -10$, the path $A\\to B\\to C$ becomes shorter after $C$ is settled, but Dijkstra never revisits $C$, returning a wrong distance.',
                  },
                ],
                prerequisites: [],
                relatedConcepts: [],
                miniCheckQuestion: {
                  prompt: 'Dijkstra\'s algorithm requires edge weights to be what?',
                  options: ['Non-negative', 'Negative', 'Zero only', 'Integers only'],
                  correctIndex: 0,
                  explanation: 'Dijkstra assumes non-negative weights; negative weights require Bellman-Ford.',
                },
              },
            ],
          },
        ],
      },
    ],
  },

  // ---- ZIO ----
  {
    subjectId: 'cs',
    chapterId: 'cs-ch-zio',
    examTracks: ['all', 'zio', 'zco'],
    newChapter: {
      id: 'cs-ch-zio',
      title: 'ZIO: Zonal Informatics Olympiad Problem Solving',
      sequenceOrder: 14,
      description:
        'Indian Zonal Informatics Olympiad: array and string manipulation, recursion, and greedy/dynamic-programming problem solving on deterministic inputs.',
    },
    topics: [
      {
        id: 'cs-topic-zio-arrays',
        title: 'ZIO Array & String Manipulation',
        description: 'The array and string operations and transformations that ZIO problems center on.',
        estimatedHours: 6,
        subtopics: [
          {
            id: 'cs-sub-zio-arrays',
            title: 'Array Techniques',
            description: 'Prefix sums, two-pointer, and greedy techniques for ZIO array problems.',
            concepts: [
              {
                id: 'concept-zio-prefix-sum',
                title: 'Prefix Sums',
                summary:
                  'A prefix-sum array stores cumulative sums, turning range-sum queries into constant-time subtraction of two precomputed values.',
                difficulty: 'medium',
                estimatedMinutes: 16,
                xpReward: 35,
                formalDefinition:
                  'Given an array $a[1..n]$, the prefix-sum array $P$ is defined by $P[0] = 0$ and $P[i] = P[i-1] + a[i]$. The sum of $a[l..r]$ equals $P[r] - P[l-1]$.',
                intuitiveExplanation:
                  'Instead of re-adding a slice of the array every time you ask for its sum, precompute the running total from the start. Then any range sum is just "total up to the end minus total up to just before the start" — two lookups and a subtraction, no loop.',
                keyFormulas: [
                  {
                    label: 'Prefix definition',
                    latex: 'P[i] = P[i-1] + a[i], \\quad P[0] = 0',
                    explanation: 'Build the cumulative array in one pass.',
                  },
                  {
                    label: 'Range sum',
                    latex: '\\sum_{i=l}^{r} a[i] = P[r] - P[l-1]',
                    explanation: 'A range sum becomes two lookups and a subtraction.',
                  },
                ],
                keyObservations: [
                  'Prefix sums make repeated range-sum queries $O(1)$ after an $O(n)$ preprocessing pass.',
                  'The same idea extends to prefix counts, prefix minimums, and 2D prefix sums.',
                  'ZIO problems often hide a prefix-sum structure behind a "total over a range" requirement.',
                ],
                workedExamples: [
                  {
                    id: 'we-zio-prefix-01',
                    title: 'Range Sum via Prefix Sums',
                    problemStatement: 'For $a = [3, 1, 4, 1, 5]$, find the sum of $a[2..4]$ using prefix sums.',
                    difficulty: 'easy',
                    stepByStepSolution: [
                      'Build the prefix array: $P = [0, 3, 4, 8, 9, 14]$.',
                      'The range sum $a[2..4] = P[4] - P[1] = 9 - 3 = 6$.',
                      'Verify directly: $1 + 4 + 1 = 6$.',
                    ],
                    finalAnswer: 'The range sum is $6$.',
                    keyTakeaway: 'Precompute prefix sums once, then answer any range sum with a single subtraction.',
                  },
                ],
                commonPitfalls: [
                  {
                    id: 'cp-zio-prefix-01',
                    trapTitle: 'Off-by-one in the range formula',
                    flawedReasoning: 'Use $P[r] - P[l]$ instead of $P[r] - P[l-1]$, dropping the element at index $l$.',
                    correctConcept:
                      'The range $l..r$ includes $a[l]$, so subtract the prefix *before* $l$: $P[r] - P[l-1]$.',
                    counterExample: 'For $a = [3,1,4,1,5]$, $a[2..4] = P[4]-P[1] = 6$, but $P[4]-P[2] = 5$ drops the element at index 2.',
                  },
                ],
                prerequisites: [],
                relatedConcepts: [],
                miniCheckQuestion: {
                  prompt: 'The sum of $a[l..r]$ equals which prefix-sum expression?',
                  options: ['$P[r] - P[l-1]$', '$P[r] + P[l-1]$', '$P[l] - P[r]$', '$P[l] \\cdot P[r]$'],
                  correctIndex: 0,
                  explanation: 'A range sum is the prefix up to $r$ minus the prefix up to just before $l$.',
                },
              },
            ],
          },
        ],
      },
    ],
  },

  // ---- ZCO ----
  {
    subjectId: 'cs',
    chapterId: 'cs-ch-zco',
    examTracks: ['all', 'zco', 'zio'],
    newChapter: {
      id: 'cs-ch-zco',
      title: 'ZCO: Zonal Computing Olympiad Fundamentals',
      sequenceOrder: 15,
      description:
        'Indian Zonal Computing Olympiad: programming fundamentals, data structures, and algorithmic problem solving for competitive computing.',
    },
    topics: [
      {
        id: 'cs-topic-zco-ds',
        title: 'ZCO Data Structures',
        description: 'The core data structures and their applications that ZCO problems test.',
        estimatedHours: 6,
        subtopics: [
          {
            id: 'cs-sub-zco-ds',
            title: 'Core Data Structures',
            description: 'Stacks, queues, and hash-based structures and the problems they solve in ZCO.',
            concepts: [
              {
                id: 'concept-zco-stack-queue',
                title: 'Stacks & Queues',
                summary:
                  'Stacks are LIFO (last-in-first-out) and queues are FIFO (first-in-first-out); both are fundamental ZCO data structures with distinct access patterns.',
                difficulty: 'easy_medium',
                estimatedMinutes: 16,
                xpReward: 32,
                formalDefinition:
                  'A stack supports push and pop from one end (LIFO). A queue supports enqueue at one end and dequeue from the other (FIFO). Both provide $O(1)$ amortized insertion and removal with a defined access discipline.',
                intuitiveExplanation:
                  'A stack is a spring-loaded pile: you always take the top item you just put down — like a stack of plates. A queue is a line: the first one in is the first one out, like people waiting. The discipline, not the contents, defines each structure, and choosing the right one makes matching problems fall into place.',
                keyFormulas: [
                  {
                    label: 'Stack (LIFO)',
                    latex: '\\text{push}(x); \\text{pop}() \\to \\text{most recently pushed}',
                    explanation: 'Stack access is last-in-first-out.',
                  },
                  {
                    label: 'Queue (FIFO)',
                    latex: '\\text{enqueue}(x); \\text{dequeue}() \\to \\text{least recently enqueued}',
                    explanation: 'Queue access is first-in-first-out.',
                  },
                ],
                keyObservations: [
                  'Stacks naturally handle nested structures like parentheses and expression evaluation.',
                  'Queues naturally handle sequential processing and BFS traversal.',
                  'A deque (double-ended queue) extends both, allowing insertion and removal at either end.',
                ],
                workedExamples: [
                  {
                    id: 'we-zco-stack-01',
                    title: 'Balancing Parentheses with a Stack',
                    problemStatement: 'Use a stack to check whether the string "(()())" has balanced parentheses.',
                    difficulty: 'easy',
                    stepByStepSolution: [
                      'Push each "(" onto the stack; on each ")", pop and check a "(" was on top.',
                      'Process: push (, push (, pop on ) — ok, pop on ) — ok, push (, pop on ) — ok.',
                      'The stack is empty at the end and no pop ever found an empty stack, so the string is balanced.',
                    ],
                    finalAnswer: 'The string "(()())" is balanced.',
                    keyTakeaway: 'A stack matches each closing delimiter against the most recent unmatched opening one — LIFO is exactly the right discipline.',
                  },
                ],
                commonPitfalls: [
                  {
                    id: 'cp-zco-stack-01',
                    trapTitle: 'Popping an empty stack',
                    flawedReasoning: 'Pop from the stack on a ")" without checking whether it is empty first.',
                    correctConcept:
                      'A ")" with an empty stack means an unmatched closing delimiter — the structure is unbalanced and must be detected, not silently ignored.',
                    counterExample: 'For the string ")", popping an empty stack either crashes or falsely reports balance if the check is skipped.',
                  },
                ],
                prerequisites: [],
                relatedConcepts: [],
                miniCheckQuestion: {
                  prompt: 'Which structure follows last-in-first-out (LIFO)?',
                  options: ['Stack', 'Queue', 'Deque', 'Hash table'],
                  correctIndex: 0,
                  explanation: 'A stack is LIFO; a queue is FIFO.',
                },
              },
            ],
          },
        ],
      },
    ],
  },
];

// ============================================================
// PHYSICS
// ============================================================

const PHYSICS_EXAM_ADDITIONS: ChapterAddition[] = [
  // ---- KVPY ----
  {
    subjectId: 'physics',
    chapterId: 'physics-ch-kvpy-physics',
    examTracks: ['all', 'kvpy', 'iapt_exams'],
    newChapter: {
      id: 'physics-ch-kvpy-physics',
      title: 'KVPY Physics: Mechanics, Thermodynamics & Modern Physics',
      sequenceOrder: 14,
      description:
        'Kishore Vaigyanik Protsahan Yojana physics: conceptual mechanics, thermodynamics, electromagnetism, and modern physics problem solving.',
    },
    topics: [
      {
        id: 'physics-topic-kvpy-mechanics',
        title: 'KVPY Mechanics',
        description: 'Kinematics, work-energy, and rotational dynamics as tested in KVPY physics.',
        estimatedHours: 7,
        subtopics: [
          {
            id: 'physics-sub-kvpy-mechanics',
            title: 'Work, Energy & Momentum',
            description: 'The work-energy theorem, conservation laws, and their KVPY-level applications.',
            concepts: [
              {
                id: 'concept-kvpy-work-energy',
                title: 'Work-Energy Theorem',
                summary:
                  'The net work done on an object equals its change in kinetic energy — a powerful alternative to Newton\'s laws for KVPY mechanics problems.',
                difficulty: 'medium',
                estimatedMinutes: 17,
                xpReward: 35,
                formalDefinition:
                  'The net work $W_{\\text{net}} = \\int \\vec{F}_{\\text{net}} \\cdot d\\vec{r}$ done by the net force on a particle equals the change in its kinetic energy: $W_{\\text{net}} = \\Delta K = \\tfrac{1}{2}mv_f^2 - \\tfrac{1}{2}mv_i^2$.',
                intuitiveExplanation:
                  'Instead of tracking forces and accelerations step by step, the theorem says all that matters for speed changes is the total work done. If you know the forces and the path, you get the speed change directly — often skipping the messy time-dependent dynamics entirely.',
                keyFormulas: [
                  {
                    label: 'Work-energy theorem',
                    latex: 'W_{\\text{net}} = \\Delta K = \\tfrac{1}{2}mv_f^2 - \\tfrac{1}{2}mv_i^2',
                    explanation: 'Net work equals the change in kinetic energy.',
                  },
                  {
                    label: 'Conservative work',
                    latex: 'W_{\\text{cons}} = -\\Delta U',
                    explanation: 'Work by a conservative force is the negative change in potential energy.',
                  },
                ],
                keyObservations: [
                  'It applies to the net force, so it works even when individual forces are hard to track.',
                  'Combined with conservation of energy, it handles conservative systems without dealing with constraint forces.',
                  'It is especially useful when the path is known but the time evolution is not.',
                ],
                workedExamples: [
                  {
                    id: 'we-kvpy-we-01',
                    title: 'Finding Final Speed from Work',
                    problemStatement: 'A $2\\,\\text{kg}$ block is pushed so that $12\\,\\text{J}$ of net work is done on it, starting from rest. Find its final speed.',
                    difficulty: 'easy',
                    stepByStepSolution: [
                      'Starting from rest, $\\Delta K = \\tfrac{1}{2}mv_f^2 - 0 = W_{\\text{net}}$.',
                      'Substitute: $\\tfrac{1}{2}(2) v_f^2 = 12 \\implies v_f^2 = 12$.',
                      'Solve: $v_f = \\sqrt{12} = 2\\sqrt{3} \\approx 3.46\\,\\text{m/s}$.',
                    ],
                    finalAnswer: '$v_f = 2\\sqrt{3}\\,\\text{m/s} \\approx 3.46\\,\\text{m/s}$.',
                    keyTakeaway: 'When net work and mass are known, the work-energy theorem gives the speed change without any force-time analysis.',
                  },
                ],
                commonPitfalls: [
                  {
                    id: 'cp-kvpy-we-01',
                    trapTitle: 'Using net work as one force\'s work',
                    flawedReasoning: 'Set a single applied force\'s work equal to $\\Delta K$, ignoring other forces like friction.',
                    correctConcept:
                      'The theorem uses the work of the *net* force. A single force\'s work equals $\\Delta K$ only if it is the only force doing work.',
                    counterExample: 'If friction removes $4\\,\\text{J}$ while the applied force adds $12\\,\\text{J}$, $\\Delta K = 8\\,\\text{J}$, not $12\\,\\text{J}$.',
                  },
                ],
                prerequisites: [],
                relatedConcepts: [],
                miniCheckQuestion: {
                  prompt: 'The work-energy theorem states net work equals what?',
                  options: ['Change in kinetic energy', 'Change in momentum', 'Change in potential energy', 'Change in velocity'],
                  correctIndex: 0,
                  explanation: 'Net work equals the change in kinetic energy ($\Delta K$).',
                },
              },
            ],
          },
        ],
      },
    ],
  },

  // ---- NEET ----
  {
    subjectId: 'physics',
    chapterId: 'physics-ch-neet-physics',
    examTracks: ['all', 'neet'],
    newChapter: {
      id: 'physics-ch-neet-physics',
      title: 'NEET Physics: Conceptual Mechanics & Electromagnetism',
      sequenceOrder: 15,
      description:
        'NEET-UG physics: mechanics, electromagnetism, thermodynamics, and modern physics with the conceptual and formulaic emphasis of the medical entrance exam.',
    },
    topics: [
      {
        id: 'physics-topic-neet-em',
        title: 'NEET Electromagnetism',
        description: 'Electric and magnetic fields, potential, and the NEET-level electromagnetic concepts.',
        estimatedHours: 6,
        subtopics: [
          {
            id: 'physics-sub-neet-em',
            title: 'Fields & Potential',
            description: 'Electric potential, field, and their relationship as the core of NEET electromagnetism.',
            concepts: [
              {
                id: 'concept-neet-electric-potential',
                title: 'Electric Potential & Field',
                summary:
                  'Electric potential is the work per unit charge to bring a charge to a point; the electric field is the spatial rate of change of that potential.',
                difficulty: 'medium',
                estimatedMinutes: 17,
                xpReward: 35,
                formalDefinition:
                  'The electric potential $V$ at a point is the work done per unit positive charge to bring a test charge from infinity to that point. The electric field is the negative gradient: $\\vec{E} = -\\nabla V$.',
                intuitiveExplanation:
                  'Potential is like elevation: it tells you the "height" of the electrical landscape at a point, measured in energy per charge. The field is the slope of that landscape — how steeply the potential changes — and it points downhill (toward lower potential), which is why there is a minus sign in $\\vec{E} = -\nabla V$.',
                keyFormulas: [
                  {
                    label: 'Point-charge potential',
                    latex: 'V = \\frac{1}{4\\pi\\varepsilon_0} \\frac{q}{r}',
                    explanation: 'The potential due to a point charge falls off as $1/r$.',
                  },
                  {
                    label: 'Field-potential relation',
                    latex: '\\vec{E} = -\\nabla V',
                    explanation: 'The field is the negative gradient of the potential.',
                  },
                ],
                keyObservations: [
                  'Potential is a scalar; the field is its vector derivative, so equipotentials are perpendicular to field lines.',
                  'Moving a charge $q$ through a potential difference $\\Delta V$ changes its potential energy by $q\\Delta V$.',
                  'On the NEET, the field-potential relation and the point-charge potential are the most-tested formulas.',
                ],
                workedExamples: [
                  {
                    id: 'we-neet-pot-01',
                    title: 'Potential Difference and Work',
                    problemStatement: 'A charge of $2\\,\\mu\\text{C}$ moves through a potential difference of $50\\,\\text{V}$. How much work is done?',
                    difficulty: 'easy',
                    stepByStepSolution: [
                      'Use $W = q\\Delta V$.',
                      'Substitute: $W = (2 \\times 10^{-6})(50) = 10^{-4} \\,\\text{J}$.',
                    ],
                    finalAnswer: '$W = 10^{-4}\\,\\text{J} = 0.1\\,\\text{mJ}$.',
                    keyTakeaway: 'Work done moving a charge through a potential difference is simply the charge times the potential difference.',
                  },
                ],
                commonPitfalls: [
                  {
                    id: 'cp-neet-pot-01',
                    trapTitle: 'Confusing potential and field',
                    flawedReasoning: 'Treat potential (a scalar, energy per charge) as if it were the field (a vector, force per charge) and add them directly.',
                    correctConcept:
                      'Potential is scalar energy per charge; the field is a vector force per charge given by the negative gradient of the potential. They are related but not interchangeable.',
                    counterExample: 'A region of constant potential has zero field, even though the potential is non-zero — confusing the two gives a wrong non-zero field.',
                  },
                ],
                prerequisites: [],
                relatedConcepts: [],
                miniCheckQuestion: {
                  prompt: 'The electric field is related to the potential by which relation?',
                  options: ['$\vec{E} = -\\nabla V$', '$\vec{E} = \\nabla V$', '$V = \\vec{E} \\cdot \\vec{r}$', '$V = E$'],
                  correctIndex: 0,
                  explanation: 'The field is the negative gradient of the potential: $\\vec{E} = -\nabla V$.',
                },
              },
            ],
          },
        ],
      },
    ],
  },
];

// ============================================================
// CHEMISTRY
// ============================================================

const CHEMISTRY_EXAM_ADDITIONS: ChapterAddition[] = [
  // ---- KVPY ----
  {
    subjectId: 'chemistry',
    chapterId: 'chemistry-ch-kvpy-chemistry',
    examTracks: ['all', 'kvpy', 'iapt_exams'],
    newChapter: {
      id: 'chemistry-ch-kvpy-chemistry',
      title: 'KVPY Chemistry: Physical, Organic & Inorganic',
      sequenceOrder: 14,
      description:
        'Kishore Vaigyanik Protsahan Yojana chemistry: physical chemistry principles, organic mechanisms, and inorganic concepts.',
    },
    topics: [
      {
        id: 'chemistry-topic-kvpy-physical',
        title: 'KVPY Physical Chemistry',
        description: 'Thermodynamics, equilibrium, and the physical-chemistry foundations tested in KVPY.',
        estimatedHours: 6,
        subtopics: [
          {
            id: 'chemistry-sub-kvpy-physical',
            title: 'Thermodynamics & Equilibrium',
            description: 'The thermodynamic and equilibrium principles central to KVPY chemistry.',
            concepts: [
              {
                id: 'concept-kvpy-gibbs',
                title: 'Gibbs Free Energy & Spontaneity',
                summary:
                  'Gibbs free energy determines whether a process is spontaneous at constant temperature and pressure: negative $\\Delta G$ means spontaneous.',
                difficulty: 'medium',
                estimatedMinutes: 18,
                xpReward: 38,
                formalDefinition:
                  'The Gibbs free energy is $G = H - TS$, so the change is $\\Delta G = \\Delta H - T\\Delta S$. At constant $T$ and $P$, a process is spontaneous if $\\Delta G < 0$, at equilibrium if $\\Delta G = 0$, and non-spontaneous if $\\Delta G > 0$.',
                intuitiveExplanation:
                  'A process is spontaneous when it can happen on its own, which requires a trade-off between energy and disorder. Enthalpy $\\Delta H$ captures the energy cost, entropy $\\Delta S$ the disorder gain, and temperature scales the entropy contribution. Gibbs combines them into a single "spontaneity score": negative means the process is driven forward.',
                keyFormulas: [
                  {
                    label: 'Gibbs free energy',
                    latex: '\\Delta G = \\Delta H - T\\Delta S',
                    explanation: 'Spontaneity is decided by $\\Delta H$ minus $T\\Delta S$ at constant $T$ and $P$.',
                  },
                  {
                    label: 'Equilibrium condition',
                    latex: '\\Delta G = 0 \\implies \\Delta H = T\\Delta S',
                    explanation: 'At equilibrium, the enthalpy and entropy contributions balance.',
                  },
                ],
                keyObservations: [
                  'At constant temperature, the sign of $\\Delta G$ alone decides spontaneity.',
                  'A reaction can be entropy-driven ($\\Delta H > 0$ but $T\\Delta S$ large enough to make $\\Delta G < 0$).',
                  'At the equilibrium temperature, $\\Delta G = 0$, which links to the equilibrium constant.',
                ],
                workedExamples: [
                  {
                    id: 'we-kvpy-gibbs-01',
                    title: 'Determining Spontaneity',
                    problemStatement: 'A process has $\\Delta H = +20\\,\\text{kJ/mol}$ and $\\Delta S = +80\\,\\text{J/(mol·K)}$. Is it spontaneous at $T = 400\\,\\text{K}$?',
                    difficulty: 'medium',
                    stepByStepSolution: [
                      'Convert units: $\\Delta H = 20{,}000\\,\\text{J/mol}$, $\\Delta S = 80\\,\\text{J/(mol·K)}$.',
                      'Compute $\\Delta G = 20{,}000 - (400)(80) = 20{,}000 - 32{,}000 = -12{,}000\\,\\text{J/mol}$.',
                      'Since $\\Delta G < 0$, the process is spontaneous at $400\\,\\text{K}$.',
                    ],
                    finalAnswer: 'Yes — $\\Delta G = -12\\,\\text{kJ/mol}$, so the process is spontaneous at $400\\,\\K$.',
                    keyTakeaway: 'Convert to consistent units, compute $\\Delta G = \\Delta H - T\\Delta S$, and read the sign to decide spontaneity.',
                  },
                ],
                commonPitfalls: [
                  {
                    id: 'cp-kvpy-gibbs-01',
                    trapTitle: 'Unit mismatch between enthalpy and entropy',
                    flawedReasoning: 'Subtract $T\\Delta S$ with $\\Delta S$ in J while $\\Delta H$ is in kJ, giving a wildly wrong sign.',
                    correctConcept:
                      'Convert both $\\Delta H$ and $T\\Delta S$ to the same unit (both joules or both kilojoules) before subtracting.',
                    counterExample: 'Using $\\Delta H = 20$ (kJ) and $T\\Delta S = 32{,}000$ (J) directly gives $\\Delta G = -31{,}980$, a nonsensical value.',
                  },
                ],
                prerequisites: [],
                relatedConcepts: [],
                miniCheckQuestion: {
                  prompt: 'A process is spontaneous at constant $T$ and $P$ when $\\Delta G$ is:',
                  options: ['Negative', 'Positive', 'Zero', 'Undefined'],
                  correctIndex: 0,
                  explanation: 'A negative $\\Delta G$ means the process is spontaneous forward.',
                },
              },
            ],
          },
        ],
      },
    ],
  },

  // ---- NEET ----
  {
    subjectId: 'chemistry',
    chapterId: 'chemistry-ch-neet-chemistry',
    examTracks: ['all', 'neet'],
    newChapter: {
      id: 'chemistry-ch-neet-chemistry',
      title: 'NEET Chemistry: Organic, Inorganic & Physical',
      sequenceOrder: 15,
      description:
        'NEET-UG chemistry: organic reaction mechanisms, inorganic concepts, and physical chemistry formulas with the NCERT-aligned emphasis of the medical entrance exam.',
    },
    topics: [
      {
        id: 'chemistry-topic-neet-organic',
        title: 'NEET Organic Chemistry',
        description: 'Organic reaction mechanisms and the functional-group chemistry emphasized on the NEET.',
        estimatedHours: 6,
        subtopics: [
          {
            id: 'chemistry-sub-neet-organic',
            title: 'Reaction Mechanisms',
            description: 'The organic reaction types and mechanisms most tested on the NEET.',
            concepts: [
              {
                id: 'concept-neet-nucleophilic-substitution',
                title: 'Nucleophilic Substitution Reactions',
                summary:
                  'In nucleophilic substitution, a nucleophile replaces a leaving group on an electrophilic carbon, proceeding via $S_N1$ or $S_N2$ mechanisms.',
                difficulty: 'medium',
                estimatedMinutes: 18,
                xpReward: 38,
                formalDefinition:
                  'A nucleophilic substitution replaces a leaving group ($\\text{X}$) on a carbon with a nucleophile ($\\text{Nu}^-$). The $S_N2$ mechanism is a one-step concerted attack (second-order), while the $S_N1$ mechanism proceeds through a carbocation intermediate (first-order).',
                intuitiveExplanation:
                  'Think of the carbon as holding a spot that a better partner wants to take. In $S_N2$, the new nucleophile pushes the leaving group off in one synchronized move — fast and orderly. In $S_N1$, the leaving group leaves first, creating a brief carbocation "vacancy," which the nucleophile then fills — slower and stepwise. The substrate structure decides which path dominates.',
                keyFormulas: [
                  {
                    label: '$S_N2$ (concerted)',
                    latex: '\\text{Nu}^- + \\text{R}-\\text{X} \\to \\text{R}-\\text{Nu} + \\text{X}^-',
                    explanation: 'One-step mechanism; favored by primary substrates and strong nucleophiles.',
                  },
                  {
                    label: '$S_N1$ (stepwise)',
                    latex: '\\text{R}-\\text{X} \\to \\text{R}^+ + \\text{X}^- \\to \\text{R}-\\text{Nu}',
                    explanation: 'Two-step via a carbocation; favored by tertiary substrates and weak nucleophiles.',
                  },
                ],
                keyObservations: [
                  '$S_N2$ is favored by primary (less hindered) substrates; $S_N1$ by tertiary (more stable carbocation) substrates.',
                  '$S_N2$ inverts the stereochemistry at the reacting carbon (Walden inversion).',
                  'Strong nucleophiles and polar aprotic solvents favor $S_N2$; weak nucleophiles and polar protic solvents favor $S_N1$.',
                ],
                workedExamples: [
                  {
                    id: 'we-neet-sub-01',
                    title: 'Predicting the Mechanism',
                    problemStatement: 'Predict whether reaction of methyl bromide ($\\text{CH}_3\\text{Br}$) with cyanide ($\\text{CN}^-$) proceeds via $S_N1$ or $S_N2$.',
                    difficulty: 'medium',
                    stepByStepSolution: [
                      'The substrate is primary ($\\text{CH}_3$) — methyl carbocations are highly unstable, so $S_N1$ is disfavored.',
                      'The nucleophile $\\text{CN}^-$ is a strong nucleophile, favoring the concerted $S_N2$ path.',
                      'Therefore the reaction proceeds via $S_N2$, giving $\\text{CH}_3\\text{CN}$ with inversion (irrelevant for a methyl group with no chirality).',
                    ],
                    finalAnswer: 'The reaction proceeds via the $S_N2$ mechanism.',
                    keyTakeaway: 'Primary substrates and strong nucleophiles point to $S_N2$; tertiary substrates and weak nucleophiles point to $S_N1$.',
                  },
                ],
                commonPitfalls: [
                  {
                    id: 'cp-neet-sub-01',
                    trapTitle: 'Ignoring substrate steric hindrance',
                    flawedReasoning: 'Assume $S_N2$ always, even for a bulky tertiary substrate where the nucleophile cannot reach the carbon.',
                    correctConcept:
                      'Bulky substrates block the backside attack $S_N2$ requires, so they favor $S_N1$ via a stable carbocation instead.',
                    counterExample: 'For a tertiary alkyl bromide, $S_N2$ is essentially blocked by steric hindrance; the mechanism shifts to $S_N1$.',
                  },
                ],
                prerequisites: [],
                relatedConcepts: [],
                miniCheckQuestion: {
                  prompt: 'Which substrate type strongly favors the $S_N1$ mechanism?',
                  options: ['Tertiary (stable carbocation)', 'Primary', 'Methyl', 'None'],
                  correctIndex: 0,
                  explanation: 'Tertiary substrates form stable carbocations, favoring the $S_N1$ pathway.',
                },
              },
            ],
          },
        ],
      },
    ],
  },
];

// ============================================================
// BIOLOGY
// ============================================================

const BIOLOGY_EXAM_ADDITIONS: ChapterAddition[] = [
  // ---- KVPY ----
  {
    subjectId: 'biology',
    chapterId: 'biology-ch-kvpy-biology',
    examTracks: ['all', 'kvpy', 'iapt_exams'],
    newChapter: {
      id: 'biology-ch-kvpy-biology',
      title: 'KVPY Biology: Cell, Genetics & Physiology',
      sequenceOrder: 13,
      description:
        'Kishore Vaigyanik Protsahan Yojana biology: cell biology, genetics, physiology, and biochemistry problem solving.',
    },
    topics: [
      {
        id: 'biology-topic-kvpy-cell',
        title: 'KVPY Cell Biology & Genetics',
        description: 'Cell structure, division, and the genetics principles tested in KVPY biology.',
        estimatedHours: 6,
        subtopics: [
          {
            id: 'biology-sub-kvpy-cell',
            title: 'Cell Division & Genetics',
            description: 'Mitosis, meiosis, and Mendelian genetics as the cell-and-gene core of KVPY biology.',
            concepts: [
              {
                id: 'concept-kvpy-meiosis',
                title: 'Meiosis & Genetic Variation',
                summary:
                  'Meiosis halves the chromosome number and generates genetic variation through crossing over and independent assortment — the basis of heredity.',
                difficulty: 'medium',
                estimatedMinutes: 18,
                xpReward: 38,
                formalDefinition:
                  'Meiosis is a two-division process that reduces a diploid cell to four haploid gametes. Crossing over in prophase I and independent assortment in metaphase I produce genetically unique daughter cells, halving the chromosome number from $2n$ to $n$.',
                intuitiveExplanation:
                  'Meiosis is the body\'s way of making sex cells with half the usual chromosomes, so that fertilization restores the full set. To avoid making every gamete identical, it shuffles the deck twice — swapping segments between homologs (crossing over) and randomly lining up pairs (independent assortment) — so each gamete is genetically unique.',
                keyFormulas: [
                  {
                    label: 'Chromosome halving',
                    latex: '2n \\xrightarrow{\\text{meiosis}} 4 \\times n',
                    explanation: 'One diploid cell yields four haploid cells.',
                  },
                  {
                    label: 'Independent assortment count',
                    latex: '2^n \\text{ possible gamete combinations}',
                    explanation: 'For $n$ chromosome pairs, independent assortment gives $2^n$ gamete types.',
                  },
                ],
                keyObservations: [
                  'Crossing over occurs in prophase I; independent assortment in metaphase I — both drive variation.',
                  'Meiosis I is the reductional division (homologs separate); meiosis II is equational (sister chromatids separate).',
                  'The $2^n$ independent-assortment count is a common KVPY calculation for possible gamete types.',
                ],
                workedExamples: [
                  {
                    id: 'we-kvpy-meiosis-01',
                    title: 'Counting Gamete Combinations',
                    problemStatement: 'An organism has $n = 3$ pairs of chromosomes. How many gamete types can independent assortment produce (ignoring crossing over)?',
                    difficulty: 'easy',
                    stepByStepSolution: [
                      'Use the independent-assortment formula: number of gamete types $= 2^n$.',
                      'Substitute $n = 3$: $2^3 = 8$.',
                    ],
                    finalAnswer: '$8$ possible gamete types from independent assortment alone.',
                    keyTakeaway: 'Each chromosome pair assorts independently, doubling the gamete count per pair: $2^n$.',
                  },
                ],
                commonPitfalls: [
                  {
                    id: 'cp-kvpy-meiosis-01',
                    trapTitle: 'Confusing meiosis I and II',
                    flawedReasoning: 'Treat meiosis I as the division where sister chromatids separate.',
                    correctConcept:
                      'Meiosis I separates homologous chromosomes (reductional); meiosis II separates sister chromatids (equational), like mitosis.',
                    counterExample: 'Claiming chromosome number halves in meiosis II is wrong — it halves in meiosis I; meiosis II preserves the haploid count.',
                  },
                ],
                prerequisites: [],
                relatedConcepts: [],
                miniCheckQuestion: {
                  prompt: 'Independent assortment of $n$ chromosome pairs yields how many gamete types?',
                  options: ['$2^n$', '$n^2$', '$2n$', '$n$'],
                  correctIndex: 0,
                  explanation: 'Each pair assorts independently, giving $2^n$ possible gamete combinations.',
                },
              },
            ],
          },
        ],
      },
    ],
  },

  // ---- NEET ----
  {
    subjectId: 'biology',
    chapterId: 'biology-ch-neet-biology',
    examTracks: ['all', 'neet'],
    newChapter: {
      id: 'biology-ch-neet-biology',
      title: 'NEET Biology: Physiology, Genetics & Ecology',
      sequenceOrder: 14,
      description:
        'NEET-UG biology: human physiology, genetics, reproduction, and ecology with the NCERT-aligned, fact-and-application emphasis of the medical entrance exam.',
    },
    topics: [
      {
        id: 'biology-topic-neet-physiology',
        title: 'NEET Human Physiology',
        description: 'The human physiological systems and concepts most tested on the NEET.',
        estimatedHours: 6,
        subtopics: [
          {
            id: 'biology-sub-neet-physiology',
            title: 'Nervous & Endocrine Systems',
            description: 'The nerve impulse and the endocrine regulation central to NEET physiology.',
            concepts: [
              {
                id: 'concept-neet-nerve-impulse',
                title: 'Nerve Impulse & Resting Potential',
                summary:
                  'Neurons transmit signals via action potentials — a rapid voltage change driven by sodium and potassium ion movement across the membrane.',
                difficulty: 'medium',
                estimatedMinutes: 18,
                xpReward: 38,
                formalDefinition:
                  'A resting neuron maintains a membrane potential of about $-70\\,\\text{mV}$ due to a sodium-potassium pump and selective permeability. An action potential is a rapid depolarization (Na$^+$ influx) followed by repolarization (K$^+$ efflux), propagating along the axon as an electrical signal.',
                intuitiveExplanation:
                  'A neuron is like a tiny battery, storing a charge difference across its membrane. When triggered, channels open: sodium rushes in, flipping the charge (depolarization), then potassium flows out, restoring it (repolarization). This flip-and-restore wave travels down the axon as the nerve signal — the same "charge flip" happening in each patch of membrane.',
                keyFormulas: [
                  {
                    label: 'Resting potential',
                    latex: 'V_{\\text{rest}} \\approx -70\\,\\text{mV}',
                    explanation: 'The typical voltage difference across a resting neuron\'s membrane.',
                  },
                  {
                    label: 'Action potential phases',
                    latex: '\\text{depolarization (Na}^+\\text{ in)} \\to \\text{repolarization (K}^+\\text{ out)}',
                    explanation: 'The signal consists of a sodium-driven rise followed by a potassium-driven fall.',
                  },
                ],
                keyObservations: [
                  'The sodium-potassium pump maintains the resting gradient; it is what the signal ultimately spends.',
                  'Depolarization opens voltage-gated sodium channels; repolarization is driven by potassium efflux.',
                  'The action potential is "all-or-nothing" — once threshold is reached, it fires at full strength.',
                ],
                workedExamples: [
                  {
                    id: 'we-neet-nerve-01',
                    title: 'Identifying the Ion Movement in Depolarization',
                    problemStatement: 'During the depolarization phase of an action potential, which ion movement occurs?',
                    difficulty: 'easy',
                    stepByStepSolution: [
                      'Depolarization is the rapid rise in membrane potential toward positive values.',
                      'This is caused by the influx of sodium ions (Na$^+$) through voltage-gated sodium channels.',
                      'Potassium efflux drives the subsequent repolarization, not depolarization.',
                    ],
                    finalAnswer: 'Sodium ions (Na$^+$) flow into the cell during depolarization.',
                    keyTakeaway: 'Depolarization = Na$^+$ influx; repolarization = K$^+$ efflux — remember which ion does which phase.',
                  },
                ],
                commonPitfalls: [
                  {
                    id: 'cp-neet-nerve-01',
                    trapTitle: 'Swapping sodium and potassium roles',
                    flawedReasoning: 'Say potassium influx causes depolarization and sodium efflux causes repolarization.',
                    correctConcept:
                      'Sodium influx depolarizes (raises voltage); potassium efflux repolarizes (lowers voltage). The roles are opposite.',
                    counterExample: 'Attributing depolarization to K$^+$ influx would predict a falling voltage, the opposite of the observed rise.',
                  },
                ],
                prerequisites: [],
                relatedConcepts: [],
                miniCheckQuestion: {
                  prompt: 'What ion movement causes depolarization of a neuron?',
                  options: ['Sodium (Na$^+$) influx', 'Potassium (K$^+$) efflux', 'Calcium influx only', 'Chloride influx'],
                  correctIndex: 0,
                  explanation: 'Depolarization is driven by sodium ions flowing into the cell.',
                },
              },
            ],
          },
        ],
      },
    ],
  },
];

// ============================================================
// ENGLISH
// ============================================================

const ENGLISH_EXAM_ADDITIONS: ChapterAddition[] = [
  // ---- SAT Reading & Writing ----
  {
    subjectId: 'english',
    chapterId: 'english-ch-sat-english',
    examTracks: ['all', 'sat'],
    newChapter: {
      id: 'english-ch-sat-english',
      title: 'SAT Evidence-Based Reading & Writing',
      sequenceOrder: 8,
      description:
        'SAT Reading and Writing sections: main ideas, evidence, rhetorical analysis, standard English conventions, and vocabulary in context.',
    },
    topics: [
      {
        id: 'english-topic-sat-reading',
        title: 'SAT Reading Comprehension',
        description: 'The reading skills and passage-analysis strategies the SAT tests.',
        estimatedHours: 5,
        subtopics: [
          {
            id: 'english-sub-sat-reading',
            title: 'Main Idea & Evidence',
            description: 'Identifying central claims and the textual evidence that supports them.',
            concepts: [
              {
                id: 'concept-sat-main-idea',
                title: 'Main Idea & Central Claim',
                summary:
                  'The main idea is the overarching point a passage makes; SAT questions test whether you can distinguish it from supporting details and asides.',
                difficulty: 'easy_medium',
                estimatedMinutes: 15,
                xpReward: 32,
                formalDefinition:
                  'The main idea (or central claim) is the single dominant point a passage argues or conveys, supported by subsidiary details. It is the statement the entire passage exists to establish, distinct from the examples and evidence used to back it.',
                intuitiveExplanation:
                  'Think of a passage as an argument with one headline. The main idea is that headline — the one sentence that, if you had to summarize the whole passage in a single line, you would write. Supporting details are the proof and examples; mistaking one of them for the headline is the trap the SAT sets.',
                keyFormulas: [
                  {
                    label: 'Main-idea test',
                    latex: '\\text{main idea} = \\text{the point the whole passage serves}',
                    explanation: 'Ask what single claim the entire passage is built to support.',
                  },
                  {
                    label: 'Evidence pairing',
                    latex: '\\text{claim} \\leftrightarrow \\text{supporting textual evidence}',
                    explanation: 'SAT questions often ask for the evidence backing a stated claim.',
                  },
                ],
                keyObservations: [
                  'The main idea is rarely a detail; it is the claim the details serve.',
                  'In argumentative passages, the main idea is the author\'s thesis, not the topic.',
                  'Watch for answer choices that are true but too narrow (a detail) or too broad (a topic, not a claim).',
                ],
                workedExamples: [
                  {
                    id: 'we-sat-main-01',
                    title: 'Distinguishing Main Idea from Topic',
                    problemStatement: 'A passage discusses honeybee navigation and then argues that spatial memory, not just instinct, drives foraging. Which is the main idea?',
                    difficulty: 'easy',
                    stepByStepSolution: [
                      'The topic is "honeybee navigation" — what the passage is about.',
                      'The main idea is the specific claim the passage argues: spatial memory, not mere instinct, drives foraging.',
                      'A choice stating only "honeybee navigation" is the topic, not the main idea; the claim about spatial memory is the main idea.',
                    ],
                    finalAnswer: 'Main idea: spatial memory, not instinct, drives honeybee foraging.',
                    keyTakeaway: 'Separate the topic (what is discussed) from the claim (what is argued about it).',
                  },
                ],
                commonPitfalls: [
                  {
                    id: 'cp-sat-main-01',
                    trapTitle: 'Choosing the topic instead of the claim',
                    flawedReasoning: 'Select an answer that names the subject of the passage rather than the point it makes.',
                    correctConcept:
                      'The main idea is the claim, not the topic; a topic-only choice is too broad and does not state what the passage argues.',
                    counterExample: 'Choosing "honeybee navigation" as the main idea names the subject but ignores the passage\'s actual argument about spatial memory.',
                  },
                ],
                prerequisites: [],
                relatedConcepts: [],
                miniCheckQuestion: {
                  prompt: 'The main idea of a passage is best described as:',
                  options: [
                    'The central claim the passage argues',
                    'The topic it discusses',
                    'A single supporting detail',
                    'The author\'s biography',
                  ],
                  correctIndex: 0,
                  explanation: 'The main idea is the central claim, distinct from the topic and from supporting details.',
                },
              },
            ],
          },
        ],
      },
    ],
  },

  // ---- ACT English ----
  {
    subjectId: 'english',
    chapterId: 'english-ch-act-english',
    examTracks: ['all', 'act'],
    newChapter: {
      id: 'english-ch-act-english',
      title: 'ACT English: Usage, Mechanics & Rhetorical Skills',
      sequenceOrder: 9,
      description:
        'ACT English section: production of writing, conventions of standard English, and rhetorical skills across usage, mechanics, and revision questions.',
    },
    topics: [
      {
        id: 'english-topic-act-english',
        title: 'ACT English Conventions',
        description: 'The grammar, mechanics, and rhetorical skills the ACT English section tests.',
        estimatedHours: 5,
        subtopics: [
          {
            id: 'english-sub-act-english',
            title: 'Grammar & Mechanics',
            description: 'Punctuation, sentence structure, and usage rules central to the ACT English section.',
            concepts: [
              {
                id: 'concept-act-punctuation',
                title: 'Punctuation & Sentence Boundaries',
                summary:
                  'Commas, semicolons, and sentence-ending marks define boundaries; the ACT tests whether punctuation correctly separates and connects clauses.',
                difficulty: 'easy_medium',
                estimatedMinutes: 15,
                xpReward: 30,
                formalDefinition:
                  'Commas separate items and clauses, semicolons join two independent clauses without a conjunction, and periods end a sentence. Correct usage depends on clause structure: an independent clause can stand alone, while a dependent clause cannot.',
                intuitiveExplanation:
                  'Punctuation is the traffic signal of writing. A period is a full stop, a comma a soft pause, a semicolon a firm join between two complete thoughts. The ACT tests whether you know which signal fits a given boundary — using a comma where a period is needed, or joining clauses with only a comma, are the classic errors.',
                keyFormulas: [
                  {
                    label: 'Comma-splice fix',
                    latex: '\\text{clause}, \\text{clause} \\xrightarrow{\\text{fix}} \\text{clause}; \\text{clause} \\text{ or } \\text{clause}. \\text{ and } \\text{clause}.',
                    explanation: 'A comma cannot join two independent clauses; use a semicolon, a conjunction, or a period.',
                  },
                  {
                    label: 'Independent vs dependent',
                    latex: '\\text{independent} = \\text{stands alone}; \\quad \\text{dependent} = \\text{needs a clause}',
                    explanation: 'Only independent clauses can end a sentence or join with a semicolon.',
                  },
                ],
                keyObservations: [
                  'A comma before a coordinating conjunction (FANBOYS) joins two independent clauses; without it, a comma splice.',
                  'Semicolons join two independent clauses or separate list items containing commas.',
                  'Introductory phrases are typically followed by a comma.',
                ],
                workedExamples: [
                  {
                    id: 'we-act-punct-01',
                    title: 'Fixing a Comma Splice',
                    problemStatement: 'Rewrite to fix the comma splice: "The sun rose, the birds began to sing."',
                    difficulty: 'easy',
                    stepByStepSolution: [
                      'Both "The sun rose" and "the birds began to sing" are independent clauses.',
                      'A comma cannot join them. Join with a semicolon: "The sun rose; the birds began to sing."',
                      'Alternatively, use a conjunction: "The sun rose, and the birds began to sing."',
                    ],
                    finalAnswer: '"The sun rose; the birds began to sing." (or "...rose, and the birds...")',
                    keyTakeaway: 'Two independent clauses need a semicolon, a conjunction, or a period — never just a comma.',
                  },
                ],
                commonPitfalls: [
                  {
                    id: 'cp-act-punct-01',
                    trapTitle: 'Using a comma to join independent clauses',
                    flawedReasoning: 'Separate two complete sentences with a single comma.',
                    correctConcept:
                      'A comma alone cannot join two independent clauses; this is a comma splice, fixed with a semicolon, conjunction, or period.',
                    counterExample: '"I went to the store, I bought milk" is a comma splice; the clauses need a stronger boundary.',
                  },
                ],
                prerequisites: [],
                relatedConcepts: [],
                miniCheckQuestion: {
                  prompt: 'Two independent clauses joined only by a comma create which error?',
                  options: ['A comma splice', 'A sentence fragment', 'A run-on with no punctuation', 'Correct usage'],
                  correctIndex: 0,
                  explanation: 'A comma alone cannot join two independent clauses — this is a comma splice.',
                },
              },
            ],
          },
        ],
      },
    ],
  },

  // ---- IELTS ----
  {
    subjectId: 'english',
    chapterId: 'english-ch-ielts',
    examTracks: ['all', 'ielts'],
    newChapter: {
      id: 'english-ch-ielts',
      title: 'IELTS: Listening, Reading, Writing & Speaking',
      sequenceOrder: 10,
      description:
        'International English Language Testing System: the four modules (listening, reading, writing, speaking) and the 9-band proficiency scale.',
    },
    topics: [
      {
        id: 'english-topic-ielts-skills',
        title: 'IELTS Module Strategies',
        description: 'The skills and strategies for the IELTS listening, reading, and writing modules.',
        estimatedHours: 6,
        subtopics: [
          {
            id: 'english-sub-ielts-skills',
            title: 'Reading & Writing',
            description: 'IELTS reading comprehension and academic writing task strategies.',
            concepts: [
              {
                id: 'concept-ielts-skimming-scanning',
                title: 'Skimming & Scanning',
                summary:
                  'Skimming grasps the overall meaning of a passage quickly; scanning locates specific details — the two core IELTS reading strategies.',
                difficulty: 'easy_medium',
                estimatedMinutes: 14,
                xpReward: 30,
                formalDefinition:
                  'Skimming is rapid reading to capture the gist and structure of a text. Scanning is rapid reading to find specific information (a name, date, or term) without reading every word.',
                intuitiveExplanation:
                  'Skimming is like glancing at a whole map to see the layout before zooming in; scanning is like searching the map for one street. The IELTS gives you dense texts in limited time, so you do not read every word — you skim for the shape of the argument and scan for the specific detail each question asks for.',
                keyFormulas: [
                  {
                    label: 'Skimming goal',
                    latex: '\\text{skimming} \\to \\text{gist, structure, main idea}',
                    explanation: 'Skim to understand what the passage is about and how it is organized.',
                  },
                  {
                    label: 'Scanning goal',
                    latex: '\\text{scanning} \\to \\text{a specific detail or term}',
                    explanation: 'Scan to locate the exact piece of information a question demands.',
                  },
                ],
                keyObservations: [
                  'Read the questions first to know what to skim for and what to scan for.',
                  'Skimming saves time; scanning finds the precise line that answers a detail question.',
                  'Do not read every word at equal depth — match your reading mode to the question type.',
                ],
                workedExamples: [
                  {
                    id: 'we-ielts-ss-01',
                    title: 'Choosing the Right Reading Strategy',
                    problemStatement: 'An IELTS question asks for the year a study was conducted. Should you skim or scan?',
                    difficulty: 'easy',
                    stepByStepSolution: [
                      'The question asks for a specific piece of information (a year).',
                      'Scanning locates specific details like dates without reading the whole passage.',
                      'Therefore scan for the year rather than skimming for the gist.',
                    ],
                    finalAnswer: 'Scan the passage to locate the specific year.',
                    keyTakeaway: 'Detail questions (dates, names, figures) call for scanning; overall-meaning questions call for skimming.',
                  },
                ],
                commonPitfalls: [
                  {
                    id: 'cp-ielts-ss-01',
                    trapTitle: 'Reading every word in detail',
                    flawedReasoning: 'Read the entire passage at full depth before tackling any question.',
                    correctConcept:
                      'Under time pressure, read at the depth the task requires: skim for structure, scan for details, and read closely only the lines that answer a question.',
                    counterExample: 'Reading every word of a long academic passage wastes the time needed to answer all the questions.',
                  },
                ],
                prerequisites: [],
                relatedConcepts: [],
                miniCheckQuestion: {
                  prompt: 'To find a specific date in an IELTS passage, the best strategy is:',
                  options: ['Scanning', 'Skimming', 'Reading every word', 'Ignoring the passage'],
                  correctIndex: 0,
                  explanation: 'Scanning locates specific details like dates efficiently.',
                },
              },
            ],
          },
        ],
      },
    ],
  },

  // ---- TOEFL ----
  {
    subjectId: 'english',
    chapterId: 'english-ch-toefl',
    examTracks: ['all', 'toefl'],
    newChapter: {
      id: 'english-ch-toefl',
      title: 'TOEFL: Reading, Listening, Speaking & Writing',
      sequenceOrder: 11,
      description:
        'TOEFL iBT: the four integrated-skills sections (reading, listening, speaking, writing) scored on the 0–120 scale.',
    },
    topics: [
      {
        id: 'english-topic-toefl-skills',
        title: 'TOEFL Integrated Skills',
        description: 'The integrated task formats and strategies for the TOEFL iBT.',
        estimatedHours: 6,
        subtopics: [
          {
            id: 'english-sub-toefl-skills',
            title: 'Integrated Tasks',
            description: 'The TOEFL integrated writing and speaking task structures.',
            concepts: [
              {
                id: 'concept-toefl-integrated-writing',
                title: 'TOEFL Integrated Writing',
                summary:
                  'The TOEFL integrated writing task requires summarizing a lecture that challenges a reading passage, testing the ability to synthesize two sources.',
                difficulty: 'medium',
                estimatedMinutes: 18,
                xpReward: 38,
                formalDefinition:
                  'In the TOEFL integrated writing task, a reading passage and a lecture (audio) address the same topic, typically with the lecture challenging the reading. The response must summarize how the lecture casts doubt on the reading\'s points.',
                intuitiveExplanation:
                  'This task is a synthesis challenge: you must capture the lecture\'s rebuttal of the reading, not just repeat either source. The lecture is the dynamic part — it pushes back on the reading — and your summary should show that relationship, mapping each lecture point back to the reading claim it undermines.',
                keyFormulas: [
                  {
                    label: 'Task structure',
                    latex: '\\text{reading claim} \\xrightarrow{\\text{lecture rebuttal}} \\text{summarize the challenge}',
                    explanation: 'Summarize how the lecture responds to each reading point.',
                  },
                  {
                    label: 'Response focus',
                    latex: '\\text{focus on the lecture\'s relationship to the reading}',
                    explanation: 'The lecture is the primary source to summarize, in relation to the reading.',
                  },
                ],
                keyObservations: [
                  'The lecture typically disputes the reading; capture the points of disagreement.',
                  'Do not state your own opinion — the task is to summarize the lecture\'s challenge.',
                  'Organize the response point-by-point, matching lecture rebuttals to reading claims.',
                ],
                workedExamples: [
                  {
                    id: 'we-toefl-write-01',
                    title: 'Structuring an Integrated Response',
                    problemStatement: 'The reading claims the coastline is eroding due to wave action; the lecture says the erosion is from groundwater seepage. How should the response be organized?',
                    difficulty: 'medium',
                    stepByStepSolution: [
                      'Identify the reading\'s claim: wave action drives erosion.',
                      'Identify the lecture\'s rebuttal: groundwater seepage, not wave action, drives erosion.',
                      'Organize the response around this disagreement: summarize the reading point, then explain the lecture\'s challenge to it.',
                    ],
                    finalAnswer: 'Summarize the lecture\'s rebuttal of the reading\'s wave-action claim, explaining the groundwater alternative.',
                    keyTakeaway: 'Map each lecture point to the reading claim it challenges; the relationship, not the raw content, is what is tested.',
                  },
                ],
                commonPitfalls: [
                  {
                    id: 'cp-toefl-write-01',
                    trapTitle: 'Restating the reading instead of the lecture',
                    flawedReasoning: 'Summarize the reading passage at length, barely covering the lecture.',
                    correctConcept:
                      'The response should focus on the lecture and how it challenges the reading; the reading is only the context, not the main summary target.',
                    counterExample: 'A response that recaps the reading\'s erosion theory in detail but never explains the lecture\'s groundwater counter-argument misses the task.',
                  },
                ],
                prerequisites: [],
                relatedConcepts: [],
                miniCheckQuestion: {
                  prompt: 'The TOEFL integrated writing response should primarily summarize:',
                  options: [
                    'The lecture and how it challenges the reading',
                    'The reading passage in detail',
                    'The writer\'s own opinion',
                    'Neither source',
                  ],
                  correctIndex: 0,
                  explanation: 'The response summarizes the lecture and its relationship (challenge) to the reading.',
                },
              },
            ],
          },
        ],
      },
    ],
  },

  // ---- GRE / GMAT Verbal ----
  {
    subjectId: 'english',
    chapterId: 'english-ch-gre-gmat-verbal',
    examTracks: ['all', 'gre_gmat'],
    newChapter: {
      id: 'english-ch-gre-gmat-verbal',
      title: 'GRE & GMAT Verbal Reasoning',
      sequenceOrder: 12,
      description:
        'GRE Verbal Reasoning and GMAT Verbal sections: text completion, reading comprehension, critical reasoning, and sentence equivalence.',
    },
    topics: [
      {
        id: 'english-topic-gre-gmat-verbal',
        title: 'GRE/GMAT Verbal Skills',
        description: 'The verbal reasoning question types and strategies for the GRE and GMAT.',
        estimatedHours: 6,
        subtopics: [
          {
            id: 'english-sub-gre-gmat-verbal',
            title: 'Completion & Reasoning',
            description: 'Text completion, sentence equivalence, and critical reasoning question formats.',
            concepts: [
              {
                id: 'concept-gre-text-completion',
                title: 'GRE Text Completion',
                summary:
                  'Text completion questions test vocabulary and the ability to infer a logically fitting word (or words) in a blanked passage from context clues.',
                difficulty: 'medium',
                estimatedMinutes: 17,
                xpReward: 36,
                formalDefinition:
                  'A GRE text completion item presents a passage with one or more blanks and a set of answer choices. The correct choice(s) must make the passage coherent and logically consistent with the contextual clues, testing vocabulary and inference.',
                intuitiveExplanation:
                  'The passage is a sentence or short paragraph with a missing piece, and the surrounding words are the clues. Your job is to read the logic — is the blank describing a contrast, a cause, a continuation — and choose the word that fits both the meaning and the sentence\'s internal logic. Vocabulary is the tool, but the clue structure decides the answer.',
                keyFormulas: [
                  {
                    label: 'Clue structure',
                    latex: '\\text{blank} = \\text{meaning from clues} \\cap \\text{grammatical fit}',
                    explanation: 'The answer must match both the contextual meaning and the grammatical role.',
                  },
                  {
                    label: 'Transition words',
                    latex: '\\text{however, although, because, thus}',
                    explanation: 'Transition signals reveal the logical relationship the blank must satisfy.',
                  },
                ],
                keyObservations: [
                  'Identify the logical relationship (contrast, support, continuation) before choosing a word.',
                  'A word can be semantically plausible but grammatically wrong; both must fit.',
                  'For two/three-blank items, each blank must fit together with the others coherently.',
                ],
                workedExamples: [
                  {
                    id: 'we-gre-tc-01',
                    title: 'Inferring a Contrast Blank',
                    problemStatement: '"Though the novel was ____ in its plotting, its character development was remarkably ____." Which pair fits?',
                    difficulty: 'medium',
                    stepByStepSolution: [
                      '"Though" signals a contrast between the two clauses.',
                      'The first blank describes the plotting, the second the character development, and they must contrast.',
                      'A fitting pair: "predictable" for plotting and "original" for character development — the novel is conventional in plot but fresh in character.',
                    ],
                    finalAnswer: '"predictable" and "original" — the "though" requires the two qualities to contrast.',
                    keyTakeaway: 'Read the transition word first; it dictates whether the blanks must contrast, support, or continue the sentence\'s logic.',
                  },
                ],
                commonPitfalls: [
                  {
                    id: 'cp-gre-tc-01',
                    trapTitle: 'Ignoring the logical transition',
                    flawedReasoning: 'Choose a word that sounds good without checking whether the sentence\'s transition (contrast vs support) is satisfied.',
                    correctConcept:
                      'The transition word fixes the required relationship; a word that ignores it is wrong even if it fits the topic.',
                    counterExample: 'For "though the novel was predictable, its character development was predictable," the two blanks do not contrast, violating "though."',
                  },
                ],
                prerequisites: [],
                relatedConcepts: [],
                miniCheckQuestion: {
                  prompt: 'In a GRE text completion, what does the word "however" signal about the blank?',
                  options: [
                    'A contrast with what came before',
                    'A cause of what came before',
                    'No relationship',
                    'A definition',
                  ],
                  correctIndex: 0,
                  explanation: '"However" signals a contrast, so the blank must oppose the preceding idea.',
                },
              },
            ],
          },
        ],
      },
    ],
  },
];

// ============================================================
// DATA SCIENCE
// ============================================================

const DATA_SCIENCE_EXAM_ADDITIONS: ChapterAddition[] = [
  // ---- GRE / GMAT Data Insights ----
  {
    subjectId: 'data_science',
    chapterId: 'data_science-ch-gre-gmat-data',
    examTracks: ['all', 'gre_gmat'],
    newChapter: {
      id: 'data_science-ch-gre-gmat-data',
      title: 'GRE & GMAT Data Interpretation',
      sequenceOrder: 8,
      description:
        'GRE Quantitative Comparison and data interpretation, and the GMAT Data Insights section: interpreting tables, graphs, and statistics.',
    },
    topics: [
      {
        id: 'data_science-topic-gre-gmat-data',
        title: 'Data Interpretation & Comparison',
        description: 'The data-interpretation and quantitative-comparison formats on the GRE and GMAT.',
        estimatedHours: 5,
        subtopics: [
          {
            id: 'data_science-sub-gre-gmat-data',
            title: 'Quantitative Comparison',
            description: 'Quantitative comparison and data-interpretation logic for the GRE and GMAT.',
            concepts: [
              {
                id: 'concept-gre-gmat-quant-comparison',
                title: 'Quantitative Comparison',
                summary:
                  'Quantitative comparison asks you to determine the relationship between two quantities — whether one is greater, they are equal, or the relationship cannot be determined.',
                difficulty: 'medium',
                estimatedMinutes: 16,
                xpReward: 35,
                formalDefinition:
                  'Given two quantities $A$ and $B$, the answer is (A) if $A > B$, (B) if $A < B$, (C) if $A = B$, or (D) if the relationship cannot be determined from the given information. The correct choice depends on whether the quantities are uniquely fixed.',
                intuitiveExplanation:
                  'This is a logic question about information, not arithmetic. You compare two quantities, but the twist is that they may not be fully determined — if a variable could make either one larger, the relationship is undetermined. The skill is testing whether the quantities are pinned down enough to compare, and only then deciding which is bigger.',
                keyFormulas: [
                  {
                    label: 'Comparison outcomes',
                    latex: 'A > B \\to (A); \\quad A < B \\to (B); \\quad A = B \\to (C); \\quad \\text{undetermined} \\to (D)',
                    explanation: 'The four possible answers for a quantitative-comparison item.',
                  },
                  {
                    label: 'Undetermined test',
                    latex: '\\text{if a free parameter can flip the inequality, answer (D)}',
                    explanation: 'If a variable can make either quantity larger, the relationship is undetermined.',
                  },
                ],
                keyObservations: [
                  'Check whether the quantities are fully determined before comparing; a free variable can force (D).',
                  'Testing values that include positive, negative, and fractional cases often reveals undetermined relationships.',
                  'Simplify both quantities to comparable forms before deciding.',
                ],
                workedExamples: [
                  {
                    id: 'we-gre-gmat-qc-01',
                    title: 'Determining a Comparison',
                    problemStatement: 'Quantity A: $x + 1$; Quantity B: $2x$. Compare $A$ and $B$ for real $x$.',
                    difficulty: 'medium',
                    stepByStepSolution: [
                      'Compare $x + 1$ and $2x$: the difference is $(x + 1) - 2x = 1 - x$.',
                      'If $x < 1$, then $1 - x > 0$, so $A > B$.',
                      'If $x > 1$, then $1 - x < 0$, so $A < B$.',
                      'Since the relationship flips depending on $x$, it cannot be determined.',
                    ],
                    finalAnswer: 'Answer (D) — the relationship cannot be determined.',
                    keyTakeaway: 'When a variable can flip which quantity is larger, the comparison is undetermined (D), not a fixed ordering.',
                  },
                ],
                commonPitfalls: [
                  {
                    id: 'cp-gre-gmat-qc-01',
                    trapTitle: 'Assuming a positive variable',
                    flawedReasoning: 'Assume $x > 0$ and compare, ignoring that $x$ could be negative or fractional.',
                    correctConcept:
                      'Unless the problem states restrictions, the variable can take any allowed value; a value that flips the inequality makes the answer (D).',
                    counterExample: 'For $x + 1$ vs $2x$, assuming $x = 2$ gives $A < B$, but $x = 0$ gives $A > B$ — the assumption hides the undetermined answer.',
                  },
                ],
                prerequisites: [],
                relatedConcepts: [],
                miniCheckQuestion: {
                  prompt: 'If a free variable can make either quantity larger, the correct answer is:',
                  options: ['(D) cannot be determined', '(A) quantity A is greater', '(B) quantity B is greater', '(C) they are equal'],
                  correctIndex: 0,
                  explanation: 'When a parameter can flip the inequality, the relationship is undetermined, answer (D).',
                },
              },
            ],
          },
        ],
      },
    ],
  },
];

export const COMPETITIVE_EXAM_EXPANSION: ChapterAddition[] = [
  ...MATH_EXAM_ADDITIONS,
  ...CS_EXAM_ADDITIONS,
  ...PHYSICS_EXAM_ADDITIONS,
  ...CHEMISTRY_EXAM_ADDITIONS,
  ...BIOLOGY_EXAM_ADDITIONS,
  ...ENGLISH_EXAM_ADDITIONS,
  ...DATA_SCIENCE_EXAM_ADDITIONS,
];
