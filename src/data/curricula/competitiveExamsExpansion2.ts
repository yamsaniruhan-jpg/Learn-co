import { ConceptDetail, SubjectId } from '../../types/curriculum';
import { ChapterAddition } from './curriculumExpansion';

/**
 * Competitive-exam expansion, round two (Track E).
 *
 * Adds a second wave of dedicated, exam-aligned chapters for additional
 * international, national, and standardized competitive examinations not yet
 * given dedicated coverage:
 *
 *   Mathematics      PUMaC, HMMT, BAMO, RMM, Math Kangaroo, SEAMO
 *   Physics          Physics Cup, AAPT Physics Bowl / F=ma
 *   Chemistry        USNCO, CCO
 *   Computer Science COCI, NOI, BOI, APIO
 *   English          PTE Academic, Cambridge English, Duolingo DET, SSAT, PSAT, HiSET
 *   Data Science     Statistics Olympiad & Data Science Competitions
 *
 * Additive and idempotent; follows the same authoring rules as the
 * competitiveExamsExpansion module. sequenceOrder continues the contiguous
 * per-subject chains.
 */

// ============================================================
// MATHEMATICS
// ============================================================

const MATH_EXAM2_ADDITIONS: ChapterAddition[] = [
  // ---- PUMaC ----
  {
    subjectId: 'math',
    chapterId: 'math-ch-pumac',
    examTracks: ['all', 'pumac', 'stem_olympiad'],
    newChapter: {
      id: 'math-ch-pumac',
      title: 'PUMaC: Princeton University Mathematics Competition',
      sequenceOrder: 25,
      description:
        'Princeton University Mathematics Competition: advanced algebra, geometry, combinatorics, and number theory across individual and team rounds.',
    },
    topics: [
      {
        id: 'math-topic-pumac-combinatorics',
        title: 'PUMaC Combinatorics & Probability',
        description: 'The counting, probability, and game-theory archetypes in PUMaC competition problems.',
        estimatedHours: 6,
        subtopics: [
          {
            id: 'math-sub-pumac-combinatorics',
            title: 'Counting & Games',
            description: 'Combinatorial games, recursion on games, and advanced counting techniques.',
            concepts: [
              {
                id: 'concept-pumac-game-theory',
                title: 'Combinatorial Game Winning Positions',
                summary:
                  'Combinatorial games can be analyzed by labeling each position as a win or loss for the player to move, using the recursive rule that a position is a win if any move leads to a loss for the opponent.',
                difficulty: 'medium_hard',
                estimatedMinutes: 20,
                xpReward: 45,
                formalDefinition:
                  'A position is a winning (N-)position if the player to move can force a win; a losing (P-)position if every move leads to a winning position for the opponent. A position is a win iff there exists a move to a losing position for the opponent.',
                intuitiveExplanation:
                  'Work backwards from the end of the game. The player who cannot move loses (a losing position). From any position, if you can move to a losing position for the opponent, you win; if every move hands the opponent a winning position, you lose. This recursive labeling decides the whole game without playing every line.',
                keyFormulas: [
                  {
                    label: 'Winning rule',
                    latex: '\\text{position is a win} \\iff \\exists \\text{ move to a losing position for opponent}',
                    explanation: 'A single move to an opponent-losing position guarantees your win.',
                  },
                  {
                    label: 'Losing rule',
                    latex: '\\text{position is a loss} \\iff \\forall \\text{ moves, opponent has a winning position}',
                    explanation: 'If all moves help the opponent, the position is lost.',
                  },
                ],
                keyObservations: [
                  'Base the analysis on the terminal (no-move) positions and work backwards.',
                  'P-positions (previous player win) are losing for the player to move; N-positions (next player win) are winning.',
                  'This labeling applies to impartial games like Nim and subtraction games.',
                ],
                workedExamples: [
                  {
                    id: 'we-pumac-game-01',
                    title: 'Subtraction Game Analysis',
                    problemStatement: 'In a game where a player subtracts 1 or 2 from a pile of $n$, determine whether $n = 4$ is a winning or losing position for the player to move.',
                    difficulty: 'medium',
                    stepByStepSolution: [
                      'A pile of $0$ is terminal — the player to move loses (P-position).',
                      '$n = 1$: can move to $0$ (a losing position for the opponent), so $1$ is a win (N-position).',
                      '$n = 2$: can move to $0$, so $2$ is a win. $n = 3$: can move to $1$ or $2$ (both wins for opponent) — but can also move to $1$; both $1, 2$ are N-positions, so $3$ is a loss (P-position).',
                      '$n = 4$: can move to $3$ (a loss for the opponent), so $4$ is a win.',
                    ],
                    finalAnswer: '$n = 4$ is a winning position for the player to move.',
                    keyTakeaway: 'Label positions recursively from the terminal case; a move to a P-position makes the current position an N-position.',
                  },
                ],
                commonPitfalls: [
                  {
                    id: 'cp-pumac-game-01',
                    trapTitle: 'Confusing winning and losing labels',
                    flawedReasoning: 'Label a position "winning" if any move leads to a winning position for the opponent.',
                    correctConcept:
                      'A position is winning only if a move leads to a *losing* position for the opponent; a move to a winning position for the opponent does not help.',
                    counterExample: 'In the subtraction game, moving from $4$ to $1$ (a win for the opponent) would be misread as "winning" if the labels are reversed.',
                  },
                ],
                prerequisites: [],
                relatedConcepts: [],
                miniCheckQuestion: {
                  prompt: 'A position is a winning position when:',
                  options: [
                    'There exists a move to a losing position for the opponent',
                    'All moves lead to winning positions for the opponent',
                    'No moves are possible',
                    'The opponent has already won',
                  ],
                  correctIndex: 0,
                  explanation: 'A position is winning exactly when the player can move to a losing position for the opponent.',
                },
              },
            ],
          },
        ],
      },
    ],
  },

  // ---- HMMT ----
  {
    subjectId: 'math',
    chapterId: 'math-ch-hmmt',
    examTracks: ['all', 'hmmt', 'stem_olympiad'],
    newChapter: {
      id: 'math-ch-hmmt',
      title: 'HMMT: Harvard-MIT Mathematics Tournament',
      sequenceOrder: 26,
      description:
        'Harvard-MIT Mathematics Tournament: theme rounds, team rounds, and hard algebra, combinatorics, and geometry problem solving.',
    },
    topics: [
      {
        id: 'math-topic-hmmt-algebra',
        title: 'HMMT Algebra & Theme Rounds',
        description: 'The algebraic and structural problem types in HMMT theme and team rounds.',
        estimatedHours: 6,
        subtopics: [
          {
            id: 'math-sub-hmmt-algebra',
            title: 'Algebraic Manipulation',
            description: 'Polynomial manipulation, symmetric sums, and clever algebraic substitutions.',
            concepts: [
              {
                id: 'concept-hmmt-symmetric-polynomials',
                title: 'Symmetric Polynomials & Vieta',
                summary:
                  'Symmetric polynomials can be expressed in terms of elementary symmetric sums, and Vieta\'s formulas connect a polynomial\'s roots to its coefficients.',
                difficulty: 'medium_hard',
                estimatedMinutes: 22,
                xpReward: 48,
                formalDefinition:
                  'The elementary symmetric sums of $a_1, \\dots, a_n$ are $e_1 = \\sum a_i$, $e_2 = \\sum_{i<j} a_i a_j$, etc. Vieta\'s formulas state that for $x^n + c_{n-1}x^{n-1} + \\cdots + c_0$, the elementary symmetric sums of the roots are $(-1)^k c_{n-k}$.',
                intuitiveExplanation:
                  'A symmetric polynomial is one that treats all variables alike, so its value cannot depend on which variable is which — it is built from the "symmetric building blocks" $e_1, e_2, \\dots$. Vieta\'s formulas say these building blocks are exactly the coefficients (up to sign), letting you translate between a polynomial\'s roots and its formula without ever solving for the roots directly.',
                keyFormulas: [
                  {
                    label: 'Vieta for quadratic',
                    latex: 'x^2 - (r_1 + r_2)x + r_1 r_2 = 0',
                    explanation: 'For a monic quadratic, the coefficients are the elementary symmetric sums of the roots.',
                  },
                  {
                    label: 'Elementary symmetric sums',
                    latex: 'e_1 = \\sum a_i, \\quad e_2 = \\sum_{i<j} a_i a_j',
                    explanation: 'The fundamental symmetric building blocks for any number of variables.',
                  },
                ],
                keyObservations: [
                  'Any symmetric polynomial can be rewritten purely in terms of the elementary symmetric sums.',
                  'Vieta connects root sums and products to coefficients, avoiding explicit root-finding.',
                  'This is powerful for problems asking for root sums of products or symmetric expressions.',
                ],
                workedExamples: [
                  {
                    id: 'we-hmmt-sym-01',
                    title: 'Finding a Root Sum from Coefficients',
                    problemStatement: 'The polynomial $x^3 - 6x^2 + 11x - 6$ has roots $r_1, r_2, r_3$. Find $r_1 + r_2 + r_3$.',
                    difficulty: 'medium',
                    stepByStepSolution: [
                      'By Vieta, the sum of the roots equals the negated coefficient of $x^2$ for a monic cubic.',
                      'The coefficient of $x^2$ is $-6$, so $r_1 + r_2 + r_3 = -(-6) = 6$.',
                      'Verify: the polynomial factors as $(x-1)(x-2)(x-3)$, and $1+2+3 = 6$.',
                    ],
                    finalAnswer: '$r_1 + r_2 + r_3 = 6$.',
                    keyTakeaway: 'Vieta gives root sums directly from coefficients, without factoring or solving.',
                  },
                ],
                commonPitfalls: [
                  {
                    id: 'cp-hmmt-sym-01',
                    trapTitle: 'Sign errors in Vieta',
                    flawedReasoning: 'Set the root sum equal to the coefficient of $x^{n-1}$ without the sign adjustment.',
                    correctConcept:
                      'For a monic polynomial, the root sum is the negated coefficient of the next-highest term (the sign alternates with degree).',
                    counterExample: 'For $x^3 - 6x^2 + \\cdots$, the root sum is $6$, not $-6$; dropping the sign gives the wrong value.',
                  },
                ],
                prerequisites: [],
                relatedConcepts: [],
                miniCheckQuestion: {
                  prompt: 'For a monic quadratic $x^2 + bx + c$ with roots $r_1, r_2$, Vieta gives $r_1 + r_2$ as:',
                  options: ['$-b$', '$b$', '$c$', '$-c$'],
                  correctIndex: 0,
                  explanation: 'The root sum is the negated coefficient of $x$: $r_1 + r_2 = -b$.',
                },
              },
            ],
          },
        ],
      },
    ],
  },

  // ---- BAMO ----
  {
    subjectId: 'math',
    chapterId: 'math-ch-bamo',
    examTracks: ['all', 'bamo', 'stem_olympiad'],
    newChapter: {
      id: 'math-ch-bamo',
      title: 'BAMO: Bay Area Mathematical Olympiad',
      sequenceOrder: 27,
      description:
        'Bay Area Mathematical Olympiad: proof-based olympiad geometry, number theory, and combinatorics with written-solution rigor.',
    },
    topics: [
      {
        id: 'math-topic-bamo-geometry',
        title: 'BAMO Euclidean Geometry',
        description: 'The classical geometry theorems and proof techniques BAMO problems require.',
        estimatedHours: 7,
        subtopics: [
          {
            id: 'math-sub-bamo-geometry',
            title: 'Circle & Triangle Theorems',
            description: 'Power of a point, cyclic quadrilaterals, and the geometry tools for olympiad proofs.',
            concepts: [
              {
                id: 'concept-bamo-power-of-point',
                title: 'Power of a Point',
                summary:
                  'The power of a point with respect to a circle is the constant product of the lengths of the segments from the point to the circle along any line through it.',
                difficulty: 'medium_hard',
                estimatedMinutes: 20,
                xpReward: 45,
                formalDefinition:
                  'For a point $P$ and a circle, if a line through $P$ meets the circle at $A$ and $B$, the product $PA \\cdot PB$ is constant (the power of $P$). For an external point, this equals $d^2 - r^2$ where $d$ is the distance to the center and $r$ the radius; the power also equals the square of the tangent length.',
                intuitiveExplanation:
                  'Pick any line through a fixed point and measure how far it cuts the circle on each side. The product of those two distances is always the same number, no matter which line you choose — that number is the point\'s "power." It packages a whole family of distance products into one invariant, letting you equate products across different secants.',
                keyFormulas: [
                  {
                    label: 'Secant power',
                    latex: 'PA \\cdot PB = \\text{power of } P',
                    explanation: 'The product of the two segment lengths is constant for any secant through $P$.',
                  },
                  {
                    label: 'Tangent power',
                    latex: '\\text{power} = t^2, \\quad t = \\text{tangent length}',
                    explanation: 'For an external point, the power equals the square of the tangent length.',
                  },
                ],
                keyObservations: [
                  'For two secants through $P$, $PA \cdot PB = PC \cdot PD$ — equate products directly.',
                  'The power equals $d^2 - r^2$, so it is positive outside, zero on, and negative inside the circle.',
                  'Tangents are the special secant case where the two intersection points coincide.',
                ],
                workedExamples: [
                  {
                    id: 'we-bamo-power-01',
                    title: 'Using Two Secants',
                    problemStatement: 'From external point $P$, a secant meets a circle at $A$ and $B$ with $PA = 3$, $AB = 5$; another secant meets it at $C$ and $D$ with $PC = 2$. Find $CD$.',
                    difficulty: 'medium',
                    stepByStepSolution: [
                      'The first secant gives $PB = PA + AB = 3 + 5 = 8$, so the power is $PA \cdot PB = 3 \\cdot 8 = 24$.',
                      'For the second secant, the power is $PC \cdot PD = 24$, and $PC = 2$, so $PD = 12$.',
                      'Then $CD = PD - PC = 12 - 2 = 10$.',
                    ],
                    finalAnswer: '$CD = 10$.',
                    keyTakeaway: 'Equate the power computed from one secant to the product on another to find an unknown segment.',
                  },
                ],
                commonPitfalls: [
                  {
                    id: 'cp-bamo-power-01',
                    trapTitle: 'Using the full secant as one segment',
                    flawedReasoning: 'Multiply the whole secant length by the external segment instead of the two cut segments.',
                    correctConcept:
                      'The power uses the two segments from $P$ to the circle on each side: the external segment times the full secant, equivalently $PA \cdot PB$ where $A, B$ are the intersections.',
                    counterExample: 'Using $PA \cdot (PA + AB)$ is correct only when $A$ is the near intersection and $B$ the far one; mislabeling which point is which breaks the product.',
                  },
                ],
                prerequisites: [],
                relatedConcepts: [],
                miniCheckQuestion: {
                  prompt: 'The power of an external point equals what squared?',
                  options: ['The tangent length', 'The radius', 'The diameter', 'The secant length'],
                  correctIndex: 0,
                  explanation: 'For an external point, the power equals the square of the tangent length to the circle.',
                },
              },
            ],
          },
        ],
      },
    ],
  },

  // ---- RMM ----
  {
    subjectId: 'math',
    chapterId: 'math-ch-rmm',
    examTracks: ['all', 'rmm', 'stem_olympiad'],
    newChapter: {
      id: 'math-ch-rmm',
      title: 'RMM: Romanian Master of Mathematics',
      sequenceOrder: 28,
      description:
        'Romanian Master of Mathematics: high-level proof-based olympiad problems spanning algebra, geometry, and number theory.',
    },
    topics: [
      {
        id: 'math-topic-rmm-number-theory',
        title: 'RMM Number Theory',
        description: 'The advanced number-theory techniques RMM problems demand.',
        estimatedHours: 7,
        subtopics: [
          {
            id: 'math-sub-rmm-nt',
            title: 'Divisibility & Primes',
            description: 'Euler\'s theorem, orders, and the number-theory tools for RMM proofs.',
            concepts: [
              {
                id: 'concept-rmm-euler-theorem',
                title: 'Euler\'s Theorem',
                summary:
                  'Euler\'s theorem generalizes Fermat: if $\\gcd(a, n) = 1$, then $a^{\\varphi(n)} \\equiv 1 \\pmod{n}$, where $\\varphi$ is Euler\'s totient.',
                difficulty: 'medium_hard',
                estimatedMinutes: 22,
                xpReward: 48,
                formalDefinition:
                  'For integers $a$ and $n$ with $\\gcd(a, n) = 1$, $a^{\\varphi(n)} \\equiv 1 \\pmod{n}$, where $\\varphi(n)$ counts the integers from $1$ to $n$ coprime to $n$. Fermat\'s little theorem is the special case $n = p$ prime, with $\\varphi(p) = p - 1$.',
                intuitiveExplanation:
                  'The residues coprime to $n$ form a multiplicative group of order $\\varphi(n)$. Raising any unit to the group order returns the identity — exactly Euler\'s theorem. It is Fermat\'s theorem broadened from primes to any modulus, using the totient as the "effective group size."',
                keyFormulas: [
                  {
                    label: 'Euler\'s theorem',
                    latex: 'a^{\\varphi(n)} \\equiv 1 \\pmod{n}, \\quad \\gcd(a, n) = 1',
                    explanation: 'The generalization of Fermat to composite moduli via the totient.',
                  },
                  {
                    label: 'Totient of a prime power',
                    latex: '\\varphi(p^k) = p^k - p^{k-1}',
                    explanation: 'Counts the residues below $p^k$ not divisible by $p$.',
                  },
                ],
                keyObservations: [
                  'Euler\'s theorem reduces powers modulo composite moduli, extending Fermat\'s reach.',
                  'The totient is multiplicative for coprime factors: $\\varphi(mn) = \\varphi(m)\varphi(n)$.',
                  'It underpins the RSA encryption scheme and many olympiad number-theory reductions.',
                ],
                workedExamples: [
                  {
                    id: 'we-rmm-euler-01',
                    title: 'Reducing a Power Modulo a Composite',
                    problemStatement: 'Find $3^{100} \\pmod{10}$.',
                    difficulty: 'medium',
                    stepByStepSolution: [
                      'Since $\\gcd(3, 10) = 1$ and $\\varphi(10) = \\varphi(2)\\varphi(5) = 1 \\cdot 4 = 4$, Euler\'s theorem gives $3^4 \\equiv 1 \\pmod{10}$.',
                      'Write $100 = 4 \\cdot 25$: $3^{100} = (3^4)^{25} \\equiv 1^{25} = 1 \\pmod{10}$.',
                    ],
                    finalAnswer: '$3^{100} \\equiv 1 \\pmod{10}$.',
                    keyTakeaway: 'Use Euler\'s theorem with $\\varphi(n)$ to reduce powers modulo composite moduli.',
                  },
                ],
                commonPitfalls: [
                  {
                    id: 'cp-rmm-euler-01',
                    trapTitle: 'Applying Euler\'s theorem without the coprimality check',
                    flawedReasoning: 'Use $a^{\\varphi(n)} \\equiv 1$ even when $\\gcd(a, n) > 1$.',
                    correctConcept:
                      'Euler\'s theorem requires $\\gcd(a, n) = 1$; without it, the reduction can fail.',
                    counterExample: 'With $a = 2, n = 4$, $\\gcd(2,4) = 2$, and $2^{\\varphi(4)} = 2^2 = 4 \\equiv 0 \\pmod{4}$, not $1$.',
                  },
                ],
                prerequisites: [],
                relatedConcepts: [],
                miniCheckQuestion: {
                  prompt: 'Euler\'s theorem requires which condition on $a$ and $n$?',
                  options: ['$\\gcd(a, n) = 1$', '$a > n$', '$n$ is prime', '$a = n$'],
                  correctIndex: 0,
                  explanation: 'Euler\'s theorem requires $a$ and $n$ to be coprime.',
                },
              },
            ],
          },
        ],
      },
    ],
  },

  // ---- Math Kangaroo ----
  {
    subjectId: 'math',
    chapterId: 'math-ch-kangaroo',
    examTracks: ['all', 'math_kangaroo'],
    newChapter: {
      id: 'math-ch-kangaroo',
      title: 'Math Kangaroo: Logical Reasoning & Problem Solving',
      sequenceOrder: 29,
      description:
        'International Math Kangaroo: grade-school competition emphasizing logical reasoning, spatial reasoning, and creative problem solving.',
    },
    topics: [
      {
        id: 'math-topic-kangaroo-logic',
        title: 'Kangaroo Logical & Spatial Reasoning',
        description: 'The reasoning and visualization patterns in Math Kangaroo problems.',
        estimatedHours: 5,
        subtopics: [
          {
            id: 'math-sub-kangaroo-logic',
            title: 'Puzzle Reasoning',
            description: 'Logical deduction, patterns, and visualization used in Kangaroo puzzles.',
            concepts: [
              {
                id: 'concept-kangaroo-deduction',
                title: 'Logical Deduction from Constraints',
                summary:
                  'Kangaroo problems reward deriving a unique answer by combining constraints and eliminating impossible options through logical deduction.',
                difficulty: 'easy_medium',
                estimatedMinutes: 15,
                xpReward: 32,
                formalDefinition:
                  'Logical deduction applies given constraints to eliminate inconsistent possibilities, narrowing a set of options until a single consistent answer remains, without needing exhaustive computation.',
                intuitiveExplanation:
                  'Many Kangaroo problems look like they need calculation, but they are really about what is forced. List the constraints, strike out what cannot fit, and what remains is the answer. The skill is not arithmetic — it is noticing which options the rules rule out.',
                keyFormulas: [
                  {
                    label: 'Deduction loop',
                    latex: '\\text{constraints} \\to \\text{eliminate impossible} \\to \\text{unique answer}',
                    explanation: 'Combine constraints to eliminate inconsistent options.',
                  },
                  {
                    label: 'Pigeonhole shortcut',
                    latex: '\\text{more items than slots} \\implies \\text{forced overlap}',
                    explanation: 'A common constraint that forces a guaranteed result.',
                  },
                ],
                keyObservations: [
                  'Read all constraints before computing; many rules the answer directly.',
                  'Eliminate impossible options rather than brute-forcing each candidate.',
                  'Pigeonhole and parity arguments often decide Kangaroo problems instantly.',
                ],
                workedExamples: [
                  {
                    id: 'we-kangaroo-ded-01',
                    title: 'Deducing a Sum from Constraints',
                    problemStatement: 'Three different positive integers sum to $10$, and none is $1$. What must the middle number be?',
                    difficulty: 'easy',
                    stepByStepSolution: [
                      'The three distinct positive integers (none equal to 1) summing to 10: the smallest allowed is 2.',
                      'Try sets: $\{2, 3, 5\}$ sums to 10. The other option with 2 is $\{2, 4, 4\}$ — not distinct.',
                      'The only valid set is $\{2, 3, 5\}$, so the middle number is $3$.',
                    ],
                    finalAnswer: 'The middle number is $3$.',
                    keyTakeaway: 'Enumerate the small set of candidates that satisfy the constraints and read off the forced value.',
                  },
                ],
                commonPitfalls: [
                  {
                    id: 'cp-kangaroo-ded-01',
                    trapTitle: 'Overcomplicating with arithmetic',
                    flawedReasoning: 'Set up equations and solve algebraically when simple enumeration of the few valid cases suffices.',
                    correctConcept:
                      'Kangaroo problems often have few valid candidates; enumerate and eliminate rather than solving a general equation.',
                    counterExample: 'For "three distinct positive integers sum to 10, none is 1," algebra adds no value over listing the few valid triples.',
                  },
                ],
                prerequisites: [],
                relatedConcepts: [],
                miniCheckQuestion: {
                  prompt: 'The most efficient approach to a Kangaroo constraint puzzle is usually:',
                  options: [
                    'Eliminate impossible options using the constraints',
                    'Solve a general algebraic equation',
                    'Guess and check blindly',
                    'Ignore the constraints',
                  ],
                  correctIndex: 0,
                  explanation: 'Deduction from constraints eliminates impossible options to reach the unique answer.',
                },
              },
            ],
          },
        ],
      },
    ],
  },

  // ---- SEAMO ----
  {
    subjectId: 'math',
    chapterId: 'math-ch-seamo',
    examTracks: ['all', 'seamo', 'stem_olympiad'],
    newChapter: {
      id: 'math-ch-seamo',
      title: 'SEAMO: Southeast Asian Mathematical Olympiad',
      sequenceOrder: 30,
      description:
        'Southeast Asian Mathematical Olympiad: regional olympiad problem solving across algebra, geometry, and number theory.',
    },
    topics: [
      {
        id: 'math-topic-seamo-algebra',
        title: 'SEAMO Algebra & Inequalities',
        description: 'The algebra and inequality techniques SEAMO problems test.',
        estimatedHours: 6,
        subtopics: [
          {
            id: 'math-sub-seamo-algebra',
            title: 'Algebraic Identities',
            description: 'Advanced factorization and the identities SEAMO problems rely on.',
            concepts: [
              {
                id: 'concept-seamo-factorization',
                title: 'Advanced Factorization Identities',
                summary:
                  'Beyond difference of squares, factorization identities like sum/difference of cubes and the Sophie-Germain identity simplify SEAMO algebraic expressions.',
                difficulty: 'medium',
                estimatedMinutes: 18,
                xpReward: 38,
                formalDefinition:
                  'Standard factorization identities: $a^3 \\pm b^3 = (a \\pm b)(a^2 \\mp ab + b^2)$, and the Sophie-Germain identity $a^4 + 4b^4 = (a^2 + 2b^2 + 2ab)(a^2 + 2b^2 - 2ab)$.',
                intuitiveExplanation:
                  'Factorization identities are algebraic shortcuts that rewrite a sum or difference as a product. Instead of expanding and recombining, you recognize a pattern and split it into factors immediately — turning a hard expression into a product of simpler ones that often cancel or simplify.',
                keyFormulas: [
                  {
                    label: 'Sum/difference of cubes',
                    latex: 'a^3 \\pm b^3 = (a \\pm b)(a^2 \\mp ab + b^2)',
                    explanation: 'The cubic factorization identities.',
                  },
                  {
                    label: 'Sophie-Germain',
                    latex: 'a^4 + 4b^4 = (a^2 + 2ab + 2b^2)(a^2 - 2ab + 2b^2)',
                    explanation: 'A non-obvious fourth-power factorization useful in olympiad problems.',
                  },
                ],
                keyObservations: [
                  'Cubic identities factor a sum/difference into a linear and a quadratic factor.',
                  'The Sophie-Germain identity turns $a^4 + 4b^4$ into two quadratics, a favorite olympiad trick.',
                  'Recognizing the pattern avoids tedious expansion and reveals cancelations.',
                ],
                workedExamples: [
                  {
                    id: 'we-seamo-fact-01',
                    title: 'Factoring a Sum of Cubes',
                    problemStatement: 'Factor $x^3 + 8$.',
                    difficulty: 'easy',
                    stepByStepSolution: [
                      'Recognize $x^3 + 8 = x^3 + 2^3$ — a sum of cubes.',
                      'Apply $a^3 + b^3 = (a + b)(a^2 - ab + b^2)$ with $a = x$, $b = 2$.',
                      'Factor: $(x + 2)(x^2 - 2x + 4)$.',
                    ],
                    finalAnswer: '$x^3 + 8 = (x + 2)(x^2 - 2x + 4)$.',
                    keyTakeaway: 'Match the expression to a standard identity and substitute the terms directly.',
                  },
                ],
                commonPitfalls: [
                  {
                    id: 'cp-seamo-fact-01',
                    trapTitle: 'Sign errors in the cubic factor',
                    flawedReasoning: 'Write the sum-of-cubes factor with a plus in the middle term.',
                    correctConcept:
                      'In $a^3 + b^3 = (a+b)(a^2 - ab + b^2)$, the middle term of the quadratic factor is negative for a sum; it is positive for a difference.',
                    counterExample: 'Writing $(x+2)(x^2 + 2x + 4)$ for $x^3 + 8$ expands to $x^3 + 4x^2 + 8x + 8$, which is wrong.',
                  },
                ],
                prerequisites: [],
                relatedConcepts: [],
                miniCheckQuestion: {
                  prompt: 'What is the factorization of $a^3 + b^3$?',
                  options: [
                    '$(a + b)(a^2 - ab + b^2)$',
                    '$(a + b)(a^2 + ab + b^2)$',
                    '$(a - b)(a^2 + ab + b^2)$',
                    '$(a + b)^3$',
                  ],
                  correctIndex: 0,
                  explanation: 'Sum of cubes factors as $(a+b)(a^2 - ab + b^2)$.',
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

const PHYSICS_EXAM2_ADDITIONS: ChapterAddition[] = [
  // ---- Physics Cup ----
  {
    subjectId: 'physics',
    chapterId: 'physics-ch-physics-cup',
    examTracks: ['all', 'physics_cup', 'iapt_exams', 'stem_olympiad'],
    newChapter: {
      id: 'physics-ch-physics-cup',
      title: 'Physics Cup: International Physics Competition',
      sequenceOrder: 16,
      description:
        'Physics Cup: international university-level physics problem solving across mechanics, thermodynamics, electromagnetism, and modern physics.',
    },
    topics: [
      {
        id: 'physics-topic-physics-cup-mechanics',
        title: 'Physics Cup Mechanics',
        description: 'Advanced mechanics problem solving for the Physics Cup.',
        estimatedHours: 7,
        subtopics: [
          {
            id: 'physics-sub-physics-cup-mechanics',
            title: 'Lagrangian Mechanics',
            description: 'Lagrangian methods for constrained and complex mechanical systems.',
            concepts: [
              {
                id: 'concept-physics-cup-lagrangian',
                title: 'Lagrangian Mechanics',
                summary:
                  'The Lagrangian $L = T - V$ encodes a system\'s dynamics; the Euler-Lagrange equations derive the equations of motion without needing constraint forces.',
                difficulty: 'medium_hard',
                estimatedMinutes: 22,
                xpReward: 50,
                formalDefinition:
                  'The Lagrangian is $L = T - V$, where $T$ is kinetic energy and $V$ potential energy. The Euler-Lagrange equations $\\frac{d}{dt}\\frac{\\partial L}{\\partial \\dot{q}_i} - \\frac{\\partial L}{\\partial q_i} = 0$ yield the equations of motion for generalized coordinates $q_i$.',
                intuitiveExplanation:
                  'Instead of summing forces (which gets messy with constraints), you describe the system by its energies. The Lagrangian $T - V$ packages the dynamics, and the Euler-Lagrange equations tell you how each coordinate evolves. Constraint forces never appear explicitly — you just pick the coordinates that describe the motion freely, and the equations come out automatically.',
                keyFormulas: [
                  {
                    label: 'Lagrangian',
                    latex: 'L = T - V',
                    explanation: 'The central function: kinetic minus potential energy.',
                  },
                  {
                    label: 'Euler-Lagrange equations',
                    latex: '\\frac{d}{dt}\\frac{\\partial L}{\\partial \\dot{q}_i} - \\frac{\\partial L}{\\partial q_i} = 0',
                    explanation: 'The equations of motion in generalized coordinates.',
                  },
                ],
                keyObservations: [
                  'Constraint forces are eliminated automatically by choosing appropriate generalized coordinates.',
                  'The method extends naturally to rotational, coupled, and field systems.',
                  'It reveals conserved quantities via symmetries (Noether\'s theorem).',
                ],
                workedExamples: [
                  {
                    id: 'we-physics-cup-lag-01',
                    title: 'Equation of Motion for a Falling Mass',
                    problemStatement: 'A mass $m$ falls vertically under gravity. Write the Lagrangian and derive the equation of motion.',
                    difficulty: 'medium',
                    stepByStepSolution: [
                      'Take $y$ as the downward displacement. Kinetic energy $T = \\tfrac{1}{2}m\\dot{y}^2$, potential energy $V = -mgy$ (downward positive).',
                      'The Lagrangian is $L = T - V = \\tfrac{1}{2}m\\dot{y}^2 + mgy$.',
                      'Euler-Lagrange: $\\frac{d}{dt}(m\\dot{y}) - mg = 0 \\implies m\\ddot{y} = mg$, so $\\ddot{y} = g$.',
                    ],
                    finalAnswer: 'The equation of motion is $\\ddot{y} = g$ (free fall).',
                    keyTakeaway: 'Set up $L = T - V$ in a convenient coordinate, then apply the Euler-Lagrange equation to read off the dynamics.',
                  },
                ],
                commonPitfalls: [
                  {
                    id: 'cp-physics-cup-lag-01',
                    trapTitle: 'Wrong sign in the potential energy',
                    flawedReasoning: 'Use $V = mgy$ with downward as positive, flipping the sign of the gravitational term in $L$.',
                    correctConcept:
                      'The sign of $V$ must be consistent with the coordinate direction; an inconsistent sign gives the wrong equation of motion.',
                    counterExample: 'With downward positive, $V = -mgy$; using $V = +mgy$ yields $\\ddot{y} = -g$, predicting upward acceleration.',
                  },
                ],
                prerequisites: [],
                relatedConcepts: [],
                miniCheckQuestion: {
                  prompt: 'The Lagrangian is defined as:',
                  options: ['$T - V$', '$T + V$', '$V - T$', '$T \\cdot V$'],
                  correctIndex: 0,
                  explanation: 'The Lagrangian is kinetic energy minus potential energy, $L = T - V$.',
                },
              },
            ],
          },
        ],
      },
    ],
  },

  // ---- AAPT Physics Bowl ----
  {
    subjectId: 'physics',
    chapterId: 'physics-ch-aapt',
    examTracks: ['all', 'aapt'],
    newChapter: {
      id: 'physics-ch-aapt',
      title: 'AAPT Physics Bowl & F=ma Exam',
      sequenceOrder: 17,
      description:
        'AAPT Physics Bowl and F=ma Exam: high-school physics conceptual and quantitative problem solving across mechanics, E&M, and thermodynamics.',
    },
    topics: [
      {
        id: 'physics-topic-aapt-mechanics',
        title: 'AAPT Mechanics & Concepts',
        description: 'The mechanics concepts and quantitative reasoning the AAPT exams test.',
        estimatedHours: 6,
        subtopics: [
          {
            id: 'physics-sub-aapt-mechanics',
            title: 'Kinematics & Newton\'s Laws',
            description: 'Kinematics, forces, and the conceptual physics reasoning AAPT problems require.',
            concepts: [
              {
                id: 'concept-aapt-newton-laws',
                title: 'Newton\'s Laws & Force Analysis',
                summary:
                  'Newton\'s three laws govern motion under forces; free-body diagrams and force analysis are the core of AAPT mechanics problems.',
                difficulty: 'medium',
                estimatedMinutes: 18,
                xpReward: 38,
                formalDefinition:
                  'Newton\'s laws: (1) an object remains at rest or in uniform motion unless acted on by a net force; (2) $\\vec{F}_{\\text{net}} = m\\vec{a}$; (3) every action has an equal and opposite reaction. Free-body diagrams isolate an object and sum the forces acting on it.',
                intuitiveExplanation:
                  'Newton\'s second law is the engine: the net force tells you how the velocity changes. To use it, you isolate one object, draw every force acting on it, add them as vectors, and set the sum equal to $ma$. The first and third laws frame what counts as a net force and how objects interact.',
                keyFormulas: [
                  {
                    label: 'Second law',
                    latex: '\\vec{F}_{\\text{net}} = m \\vec{a}',
                    explanation: 'The net force equals mass times acceleration.',
                  },
                  {
                    label: 'Weight',
                    latex: 'W = mg',
                    explanation: 'The gravitational force on a mass near Earth\'s surface.',
                  },
                ],
                keyObservations: [
                  'Always draw a free-body diagram before summing forces.',
                  'The net force is the vector sum of all forces; perpendicular components decouple.',
                  'Action-reaction pairs act on different objects, so they never cancel on a single free-body diagram.',
                ],
                workedExamples: [
                  {
                    id: 'we-aapt-newton-01',
                    title: 'Finding Acceleration on a Frictionless Surface',
                    problemStatement: 'A $4\\,\\text{kg}$ block is pushed with a net horizontal force of $10\\,\\text{N}$ on a frictionless surface. What is its acceleration?',
                    difficulty: 'easy',
                    stepByStepSolution: [
                      'Apply Newton\'s second law: $F_{\\text{net}} = ma$.',
                      'Substitute $10 = 4a$.',
                      'Solve: $a = 10/4 = 2.5\\,\\text{m/s}^2$.',
                    ],
                    finalAnswer: '$a = 2.5\\,\\text{m/s}^2$.',
                    keyTakeaway: 'Isolate the object, sum the forces, and set the net force equal to $ma$ to find acceleration.',
                  },
                ],
                commonPitfalls: [
                  {
                    id: 'cp-aapt-newton-01',
                    trapTitle: 'Canceling action-reaction pairs on one body',
                    flawedReasoning: 'Treat an action-reaction pair as canceling forces on a single free-body diagram.',
                    correctConcept:
                      'Action and reaction act on different objects, so they never appear together on one free-body diagram and never cancel there.',
                    counterExample: 'The Earth pulls a block down and the block pulls the Earth up — these act on different bodies and cannot cancel on the block\'s diagram.',
                  },
                ],
                prerequisites: [],
                relatedConcepts: [],
                miniCheckQuestion: {
                  prompt: 'Newton\'s second law states that:',
                  options: ['$\\vec{F}_{\\text{net}} = m\\vec{a}$', '$\\vec{F} = \\vec{v}$', '$\\vec{F} = m\\vec{v}$', '$\\vec{F} = 0$ always'],
                  correctIndex: 0,
                  explanation: 'Newton\'s second law is $\\vec{F}_{\\text{net}} = m\\vec{a}$.',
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

const CHEMISTRY_EXAM2_ADDITIONS: ChapterAddition[] = [
  // ---- USNCO ----
  {
    subjectId: 'chemistry',
    chapterId: 'chemistry-ch-usnco',
    examTracks: ['all', 'usnco', 'iapt_exams', 'stem_olympiad'],
    newChapter: {
      id: 'chemistry-ch-usnco',
      title: 'USNCO: US National Chemistry Olympiad',
      sequenceOrder: 16,
      description:
        'United States National Chemistry Olympiad: advanced physical, organic, and inorganic chemistry problem solving.',
    },
    topics: [
      {
        id: 'chemistry-topic-usnco-physical',
        title: 'USNCO Physical Chemistry',
        description: 'The physical-chemistry principles USNCO problems test.',
        estimatedHours: 6,
        subtopics: [
          {
            id: 'chemistry-sub-usnco-physical',
            title: 'Thermodynamics & Kinetics',
            description: 'Chemical thermodynamics and kinetics at the USNCO level.',
            concepts: [
              {
                id: 'concept-usnco-equilibrium-thermo',
                title: 'Equilibrium Thermodynamics',
                summary:
                  'Chemical equilibrium connects thermodynamics and kinetics: the equilibrium constant relates to the standard free-energy change via $\\Delta G^\\circ = -RT\\ln K$.',
                difficulty: 'medium_hard',
                estimatedMinutes: 20,
                xpReward: 45,
                formalDefinition:
                  'At equilibrium, $\\Delta G = 0$. The standard free-energy change relates to the equilibrium constant by $\\Delta G^\\circ = -RT\\ln K$, linking thermodynamics to the composition at equilibrium.',
                intuitiveExplanation:
                  'Equilibrium is where the forward and reverse rates balance, but thermodynamics tells you *where* that balance sits. The free-energy change $\\Delta G^\\circ$ measures how far a reaction is driven from standard conditions, and the equation $\\Delta G^\\circ = -RT\\ln K$ converts that driving force into the equilibrium constant — a single bridge between energy and composition.',
                keyFormulas: [
                  {
                    label: 'Free energy and K',
                    latex: '\\Delta G^\\circ = -RT \\ln K',
                    explanation: 'Connects the standard free-energy change to the equilibrium constant.',
                  },
                  {
                    label: 'Equilibrium condition',
                    latex: '\\Delta G = 0 \\iff \\text{reaction at equilibrium}',
                    explanation: 'At equilibrium, the free-energy change is zero.',
                  },
                ],
                keyObservations: [
                  'A negative $\\Delta G^\\circ$ gives $K > 1$ (products favored at equilibrium).',
                  'The relationship lets you compute $K$ from thermodynamic data or vice versa.',
                  'Temperature dependence of $K$ follows from how $\\Delta G^\\circ$ changes with $T$.',
                ],
                workedExamples: [
                  {
                    id: 'we-usnco-eq-01',
                    title: 'Computing K from Free Energy',
                    problemStatement: 'A reaction has $\\Delta G^\\circ = -5.7\\,\\text{kJ/mol}$ at $T = 298\\,\\text{K}$. Estimate $K$.',
                    difficulty: 'medium',
                    stepByStepSolution: [
                      'Use $\\Delta G^\\circ = -RT\\ln K$, so $\\ln K = -\\\Delta G^\\circ / (RT)$.',
                      'Convert: $\\Delta G^\\circ = -5700\\,\\text{J/mol}$; $RT = 8.314 \\times 298 \\approx 2478\\,\\text{J/mol}$.',
                      '$\\ln K = 5700 / 2478 \\approx 2.30$, so $K \\approx e^{2.30} \\approx 10$.',
                    ],
                    finalAnswer: '$K \\approx 10$ (products favored, consistent with negative $\\Delta G^\\circ$).',
                    keyTakeaway: 'Convert $\\Delta G^\\circ$ to joules, divide by $RT$, and exponentiate to get $K$.',
                  },
                ],
                commonPitfalls: [
                  {
                    id: 'cp-usnco-eq-01',
                    trapTitle: 'Mixing kJ and J in the RT term',
                    flawedReasoning: 'Use $\\Delta G^\\circ$ in kJ while $RT$ is in J, giving a wildly wrong $K$.',
                    correctConcept:
                      'Both $\\Delta G^\\circ$ and $RT$ must be in the same unit (joules) before computing the logarithm.',
                    counterExample: 'Using $-5.7$ (kJ) with $2478$ (J) gives $\\ln K = 0.0023$, implying $K \\approx 1$ — wrong by a factor of 10.',
                  },
                ],
                prerequisites: [],
                relatedConcepts: [],
                miniCheckQuestion: {
                  prompt: 'The relationship between standard free energy and the equilibrium constant is:',
                  options: ['$\\Delta G^\\circ = -RT\\ln K$', '$\\Delta G^\\circ = RT\\ln K$', '$\\Delta G^\\circ = -K/RT$', '$\\Delta G^\\circ = K$'],
                  correctIndex: 0,
                  explanation: 'The standard free-energy change equals $-RT\\ln K$.',
                },
              },
            ],
          },
        ],
      },
    ],
  },

  // ---- CCO ----
  {
    subjectId: 'chemistry',
    chapterId: 'chemistry-ch-cco',
    examTracks: ['all', 'cco', 'stem_olympiad'],
    newChapter: {
      id: 'chemistry-ch-cco',
      title: 'CCO: Canadian Chemistry Olympiad',
      sequenceOrder: 17,
      description:
        'Canadian Chemistry Olympiad: general, organic, and physical chemistry at the national competition level.',
    },
    topics: [
      {
        id: 'chemistry-topic-cco-organic',
        title: 'CCO Organic Chemistry',
        description: 'The organic mechanisms and concepts CCO problems test.',
        estimatedHours: 6,
        subtopics: [
          {
            id: 'chemistry-sub-cco-organic',
            title: 'Reaction Mechanisms',
            description: 'Organic reaction mechanisms and the electron-flow reasoning CCO requires.',
            concepts: [
              {
                id: 'concept-cco-resonance',
                title: 'Resonance & Electron Delocalization',
                summary:
                  'Resonance describes the delocalization of electrons over multiple atoms, stabilizing molecules and intermediates beyond any single Lewis structure.',
                difficulty: 'medium',
                estimatedMinutes: 18,
                xpReward: 38,
                formalDefinition:
                  'Resonance represents a molecule or intermediate whose true electronic structure is a blend of two or more valid Lewis structures (resonance contributors). The actual structure is a resonance hybrid, more stable than any single contributor, with delocalized electrons spread over multiple atoms.',
                intuitiveExplanation:
                  'Some electrons are not pinned to one bond or atom — they roam over a few connected atoms. No single drawing captures this, so we draw several "contributors" and understand the real molecule as a weighted average. The delocalization lowers the energy, which is why conjugated and aromatic systems are unusually stable.',
                keyFormulas: [
                  {
                    label: 'Resonance stabilization',
                    latex: '\\text{hybrid} = \\text{weighted blend of contributors} \\implies \\text{lower energy}',
                    explanation: 'The hybrid is more stable than any single contributor.',
                  },
                  {
                    label: 'Delocalization condition',
                    latex: '\\text{contributors differ only in electron positions, not atom positions}',
                    explanation: 'Resonance structures move only electrons, never atoms.',
                  },
                ],
                keyObservations: [
                  'Resonance contributors differ only in electron placement, not atomic positions.',
                  'More resonance contributors (and more equivalent ones) mean greater stabilization.',
                  'Resonance stabilizes carbocations, conjugated systems, and aromatic rings.',
                ],
                workedExamples: [
                  {
                    id: 'we-cco-res-01',
                    title: 'Identifying Resonance Contributors',
                    problemStatement: 'Which pair represents valid resonance contributors for a carboxylate anion ($\\text{RCOO}^-$)?',
                    difficulty: 'medium',
                    stepByStepSolution: [
                      'A carboxylate has two equivalent oxygen atoms sharing the negative charge.',
                      'One contributor puts the double bond and negative charge on the left oxygen; the other on the right oxygen.',
                      'Both have the same atom positions and differ only in which oxygen carries the double bond and the charge — so they are valid resonance contributors.',
                    ],
                    finalAnswer: 'The two structures with the double bond and negative charge on opposite oxygens are valid resonance contributors.',
                    keyTakeaway: 'Resonance contributors move only electrons; if the atoms stay in place and the octet rules are met, they are valid contributors.',
                  },
                ],
                commonPitfalls: [
                  {
                    id: 'cp-cco-res-01',
                    trapTitle: 'Moving atoms between contributors',
                    flawedReasoning: 'Draw resonance structures that move atoms or change connectivity.',
                    correctConcept:
                      'Resonance structures differ only in electron positions; moving atoms or changing bond connectivity makes them different molecules, not resonance contributors.',
                    counterExample: 'Converting a linear carboxylate into a cyclic form by moving atoms is a structural isomer, not a resonance structure.',
                  },
                ],
                prerequisites: [],
                relatedConcepts: [],
                miniCheckQuestion: {
                  prompt: 'Resonance contributors differ from each other only in:',
                  options: ['Electron positions', 'Atom positions', 'Molecular formula', 'Molecular weight'],
                  correctIndex: 0,
                  explanation: 'Resonance structures differ only in electron placement, never in atom positions.',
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

const CS_EXAM2_ADDITIONS: ChapterAddition[] = [
  // ---- COCI ----
  {
    subjectId: 'cs',
    chapterId: 'cs-ch-coci',
    examTracks: ['all', 'coci', 'ioict', 'ict_hackathon'],
    newChapter: {
      id: 'cs-ch-coci',
      title: 'COCI: Croatian Open Competition in Informatics',
      sequenceOrder: 16,
      description:
        'Croatian Open Competition in Informatics: competitive programming with strings, dynamic programming, and graph algorithms.',
    },
    topics: [
      {
        id: 'cs-topic-coci-strings',
        title: 'COCI String Algorithms',
        description: 'String processing and manipulation techniques in COCI problems.',
        estimatedHours: 6,
        subtopics: [
          {
            id: 'cs-sub-coci-strings',
            title: 'String Matching',
            description: 'String matching and substring techniques used in COCI problems.',
            concepts: [
              {
                id: 'concept-coci-string-matching',
                title: 'String Matching with Hashing',
                summary:
                  'Rolling hash (Rabin-Karp) finds all occurrences of a pattern in a text in linear time by comparing hash values of equal-length substrings.',
                difficulty: 'medium_hard',
                estimatedMinutes: 20,
                xpReward: 45,
                formalDefinition:
                  'Rabin-Karp computes a rolling hash over every length-$m$ substring of a text $T$ and compares each hash to the hash of the pattern $P$. When hashes match, a direct comparison confirms the occurrence; with a good hash, the average time is $O(n + m)$ with $O(1)$ expected substring comparisons.',
                intuitiveExplanation:
                  'Instead of comparing the pattern to every window character-by-character, you slide a hash window along the text. The hash updates in constant time as the window moves (rolling hash), and you only do a full character comparison when the hashes agree. Most windows are discarded by the hash check, so the whole scan stays near-linear.',
                keyFormulas: [
                  {
                    label: 'Rolling hash update',
                    latex: 'h_{\\text{new}} = (h_{\\text{old}} - T[i] \\cdot B^{m-1}) \\cdot B + T[i+m]',
                    explanation: 'Remove the leaving character, shift, and add the entering character — all in $O(1)$.',
                  },
                  {
                    label: 'Polynomial hash',
                    latex: 'h(s) = \\sum_{i} s_i \\cdot B^{m-1-i} \\pmod{M}',
                    explanation: 'The base-$B$ polynomial hash of a substring of length $m$.',
                  },
                ],
                keyObservations: [
                  'Rolling hash avoids recomputing each substring hash from scratch, giving near-linear matching.',
                  'Hash collisions are resolved by a direct character comparison on hash match.',
                  'The method finds all occurrences, unlike single-pattern search heuristics.',
                ],
                workedExamples: [
                  {
                    id: 'we-coci-hash-01',
                    title: 'Concept of the Rolling Hash',
                    problemStatement: 'Explain why a rolling hash lets Rabin-Karp check each text window in $O(1)$ amortized time.',
                    difficulty: 'medium',
                    stepByStepSolution: [
                      'Compute the hash of the first window of length $m$ directly.',
                      'When the window slides by one, remove the contribution of the character leaving and add the character entering, with a shift — each step $O(1)$.',
                      'Compare each window\'s hash to the pattern hash; only on a match do a full character check.',
                    ],
                    finalAnswer: 'The hash update is $O(1)$ per slide, so checking all windows is $O(n)$ plus confirmed matches.',
                    keyTakeaway: 'The rolling update removes the leaving character and adds the entering one in constant time, avoiding recomputation.',
                  },
                ],
                commonPitfalls: [
                  {
                    id: 'cp-coci-hash-01',
                    trapTitle: 'Treating a hash match as a confirmed match',
                    flawedReasoning: 'Declare an occurrence whenever the hashes agree, ignoring collisions.',
                    correctConcept:
                      'A hash match is only a candidate; a direct character comparison is needed to confirm, because different strings can share a hash (collision).',
                    counterExample: 'Two different substrings can hash to the same value modulo $M$, producing a false positive unless confirmed.',
                  },
                ],
                prerequisites: [],
                relatedConcepts: [],
                miniCheckQuestion: {
                  prompt: 'After a rolling hash match, Rabin-Karp must:',
                  options: [
                    'Compare characters directly to confirm',
                    'Stop the search immediately',
                    'Recompute the whole hash',
                    'Ignore the match',
                  ],
                  correctIndex: 0,
                  explanation: 'A hash match is confirmed by a direct character comparison to rule out collisions.',
                },
              },
            ],
          },
        ],
      },
    ],
  },

  // ---- NOI ----
  {
    subjectId: 'cs',
    chapterId: 'cs-ch-noi',
    examTracks: ['all', 'noi', 'ioict', 'ict_hackathon'],
    newChapter: {
      id: 'cs-ch-noi',
      title: 'NOI: National Olympiad in Informatics',
      sequenceOrder: 17,
      description:
        'National Olympiads in Informatics (multi-country): algorithmic problem solving, dynamic programming, and advanced data structures.',
    },
    topics: [
      {
        id: 'cs-topic-noi-dp',
        title: 'NOI Dynamic Programming',
        description: 'Advanced DP techniques for NOI-level informatics problems.',
        estimatedHours: 7,
        subtopics: [
          {
            id: 'cs-sub-noi-dp',
            title: 'DP Optimization',
            description: 'Interval DP and optimization techniques for harder NOI problems.',
            concepts: [
              {
                id: 'concept-noi-interval-dp',
                title: 'Interval Dynamic Programming',
                summary:
                  'Interval DP solves problems on contiguous segments by defining the state over a range $[l, r]$ and combining solutions to sub-intervals.',
                difficulty: 'medium_hard',
                estimatedMinutes: 22,
                xpReward: 50,
                formalDefinition:
                  'Interval DP defines $dp[l][r]$ as the optimal value for the contiguous segment from $l$ to $r$. The recurrence splits the interval at some point $k$: $dp[l][r] = \\min_{l \\le k < r} \\bigl(dp[l][k] + dp[k+1][r] + \\text{merge cost}\\bigr)$, building up from shorter to longer intervals.',
                intuitiveExplanation:
                  'For problems on a line where the cost depends on a contiguous group, the natural state is "what is the best way to handle the segment from $l$ to $r$." You build it up by choosing where to split the segment into two sub-segments, combining their optimal solutions plus the cost of merging. Filling shortest intervals first guarantees the sub-solutions are ready.',
                keyFormulas: [
                  {
                    label: 'Interval split',
                    latex: 'dp[l][r] = \\min_{l \\le k < r} \\bigl(dp[l][k] + dp[k+1][r] + \\text{cost}\\bigr)',
                    explanation: 'The core recurrence: split the interval at $k$ and combine the two halves.',
                  },
                  {
                    label: 'Fill order',
                    latex: '\\text{by increasing length } (r - l)',
                    explanation: 'Solve shorter intervals before longer ones so sub-solutions are ready.',
                  },
                ],
                keyObservations: [
                  'Order the DP by increasing interval length; each length depends only on shorter intervals.',
                  'The split point $k$ ranges over all interior positions, taking the best combination.',
                  'Interval DP handles matrix chain, optimal binary search trees, and parsing problems.',
                ],
                workedExamples: [
                  {
                    id: 'we-noi-interval-01',
                    title: 'Matrix Chain Multiplication',
                    problemStatement: 'Outline the interval DP recurrence for finding the minimum scalar multiplications to multiply a chain of matrices.',
                    difficulty: 'medium',
                    stepByStepSolution: [
                      'Let $dp[l][r]$ be the minimum cost to multiply matrices $l$ through $r$.',
                      'Split at $k$: multiply $l..k$ and $k+1..r$, then combine. The cost is $dp[l][k] + dp[k+1][r] + \\text{(rows of }l)\\cdot\\text{(cols of }k)\\cdot\\text{(cols of }r)$.',
                      'Take the minimum over all $k$: $dp[l][r] = \\min_k (dp[l][k] + dp[k+1][r] + p_l p_{k+1} p_{r+1})$, filling by increasing length.',
                    ],
                    finalAnswer: 'The recurrence splits the interval at $k$, combining the two sub-chain costs plus the final multiply cost.',
                    keyTakeaway: 'Define the state over a contiguous range and split at every interior point, filling by increasing length.',
                  },
                ],
                commonPitfalls: [
                  {
                    id: 'cp-noi-interval-01',
                    trapTitle: 'Filling intervals in arbitrary order',
                    flawedReasoning: 'Compute $dp[l][r]$ before the shorter sub-intervals $dp[l][k]$ and $dp[k+1][r]$ are ready.',
                    correctConcept:
                      'Interval DP depends on shorter intervals; fill strictly by increasing length to guarantee sub-solutions exist.',
                    counterExample: 'Computing a length-5 interval before its length-2 and length-3 sub-intervals uses undefined values, giving wrong results.',
                  },
                ],
                prerequisites: [],
                relatedConcepts: [],
                miniCheckQuestion: {
                  prompt: 'In interval DP, intervals should be filled in what order?',
                  options: [
                    'By increasing length',
                    'Random order',
                    'By decreasing length',
                    'Alphabetical order',
                  ],
                  correctIndex: 0,
                  explanation: 'Shorter intervals must be solved first so their values are ready for longer ones.',
                },
              },
            ],
          },
        ],
      },
    ],
  },

  // ---- BOI ----
  {
    subjectId: 'cs',
    chapterId: 'cs-ch-boi',
    examTracks: ['all', 'boi', 'ioict', 'ict_hackathon'],
    newChapter: {
      id: 'cs-ch-boi',
      title: 'BOI: Baltic Olympiad in Informatics',
      sequenceOrder: 18,
      description:
        'Baltic Olympiad in Informatics: competitive programming across graphs, dynamic programming, and advanced data structures.',
    },
    topics: [
      {
        id: 'cs-topic-boi-graphs',
        title: 'BOI Graph Algorithms',
        description: 'The graph algorithms and techniques BOI problems test.',
        estimatedHours: 6,
        subtopics: [
          {
            id: 'cs-sub-boi-graphs',
            title: 'Graph Traversal',
            description: 'BFS, DFS, and the graph techniques for BOI-level problems.',
            concepts: [
              {
                id: 'concept-boi-bfs-dfs',
                title: 'BFS & DFS Traversal',
                summary:
                  'BFS explores a graph layer-by-layer from a start vertex and finds shortest paths in unweighted graphs; DFS dives deep along one branch before backtracking.',
                difficulty: 'medium',
                estimatedMinutes: 18,
                xpReward: 38,
                formalDefinition:
                  'BFS explores vertices in order of their distance from the start (using a queue), guaranteeing the shortest path in unweighted graphs. DFS explores as far as possible along each branch before backtracking (using recursion or a stack), useful for connectivity, cycles, and topological order.',
                intuitiveExplanation:
                  'BFS is a level-by-level sweep — it touches all vertices at distance 1, then distance 2, and so on, so the first time it reaches a vertex is via the shortest path. DFS is depth-first — it chases one path to its end, backtracks, and tries another, which makes it natural for exploring structure like connectivity and cycles.',
                keyFormulas: [
                  {
                    label: 'BFS distance',
                    latex: '\\text{first time BFS reaches } v \\implies \\text{shortest unweighted path}',
                    explanation: 'BFS finds shortest paths in unweighted graphs.',
                  },
                  {
                    label: 'Complexity',
                    latex: 'O(V + E) \\text{ for both BFS and DFS}',
                    explanation: 'Each vertex and edge is visited once, giving linear time.',
                  },
                ],
                keyObservations: [
                  'BFS uses a queue and explores by distance; DFS uses a stack/recursion and explores depth-first.',
                  'BFS gives shortest paths in unweighted graphs; DFS is better for connectivity, cycles, and topological sort.',
                  'Both run in $O(V + E)$ — each vertex and edge is processed once.',
                ],
                workedExamples: [
                  {
                    id: 'we-boi-traversal-01',
                    title: 'Shortest Path via BFS',
                    problemStatement: 'In an unweighted graph, why does BFS from the source find the shortest path to every reachable vertex?',
                    difficulty: 'medium',
                    stepByStepSolution: [
                      'BFS processes vertices in order of their distance from the source (level by level).',
                      'When BFS first reaches a vertex, it has arrived via a path with the fewest edges, because all closer vertices were processed earlier.',
                      'No shorter path can exist, since any shorter path would have reached the vertex at an earlier level.',
                    ],
                    finalAnswer: 'BFS processes vertices by increasing distance, so its first arrival at a vertex is via a shortest path.',
                    keyTakeaway: 'The level-by-level queue order guarantees the first discovery of a vertex is via a shortest unweighted path.',
                  },
                ],
                commonPitfalls: [
                  {
                    id: 'cp-boi-traversal-01',
                    trapTitle: 'Using BFS for weighted shortest paths',
                    flawedReasoning: 'Use BFS to find shortest paths in a graph with non-uniform edge weights.',
                    correctConcept:
                      'BFS guarantees shortest paths only for unweighted graphs; weighted graphs require Dijkstra or another weighted algorithm.',
                    counterExample: 'In a graph with a long zero-weight edge and a short high-weight edge, BFS may return a path with more edges but higher total weight.',
                  },
                ],
                prerequisites: [],
                relatedConcepts: [],
                miniCheckQuestion: {
                  prompt: 'Which traversal guarantees shortest paths in an unweighted graph?',
                  options: ['BFS', 'DFS', 'Dijkstra (only)', 'Neither'],
                  correctIndex: 0,
                  explanation: 'BFS finds shortest paths in unweighted graphs by processing vertices level by level.',
                },
              },
            ],
          },
        ],
      },
    ],
  },

  // ---- APIO ----
  {
    subjectId: 'cs',
    chapterId: 'cs-ch-apio',
    examTracks: ['all', 'apio', 'ioict', 'ict_hackathon'],
    newChapter: {
      id: 'cs-ch-apio',
      title: 'APIO: Asia Pacific Informatics Olympiad',
      sequenceOrder: 19,
      description:
        'Asia Pacific Informatics Olympiad: regional informacs olympiad with algorithmic and dynamic-programming problems.',
    },
    topics: [
      {
        id: 'cs-topic-apio-algorithms',
        title: 'APIO Algorithmic Problem Solving',
        description: 'The algorithmic techniques APIO problems test.',
        estimatedHours: 6,
        subtopics: [
          {
            id: 'cs-sub-apio-algorithms',
            title: 'Divide & Conquer',
            description: 'Divide-and-conquer and merge techniques for APIO-level problems.',
            concepts: [
              {
                id: 'concept-apio-divide-conquer',
                title: 'Divide & Conquer',
                summary:
                  'Divide-and-conquer splits a problem into smaller subproblems, solves them independently, and combines the results — the basis of merge sort and many APIO algorithms.',
                difficulty: 'medium',
                estimatedMinutes: 18,
                xpReward: 38,
                formalDefinition:
                  'A divide-and-conquer algorithm recursively splits a problem of size $n$ into subproblems of size $\\approx n/2$, solves each, and merges the solutions. The recurrence is typically $T(n) = a\\,T(n/b) + f(n)$, solved by the Master Theorem.',
                intuitiveExplanation:
                  'When a problem breaks naturally into independent halves, solve each half and combine. Merge sort is the classic example: split the list, sort each half, then merge the two sorted halves. The power comes from the recursion handling the splits and the merge step combining — and the Master Theorem tells you the total cost without tracing every call.',
                keyFormulas: [
                  {
                    label: 'Master Theorem',
                    latex: 'T(n) = a \\, T(n/b) + f(n)',
                    explanation: 'The recurrence for a divide-and-conquer algorithm.',
                  },
                  {
                    label: 'Merge sort cost',
                    latex: 'T(n) = 2T(n/2) + O(n) \\implies O(n \\log n)',
                    explanation: 'The classic merge-sort recurrence and its solution.',
                  },
                ],
                keyObservations: [
                  'The merge step\'s cost determines the overall complexity via the Master Theorem.',
                  'Divide-and-conquer underlies merge sort, quickselect, and many geometric algorithms.',
                  'Each level of recursion does work summed across all subproblems at that level.',
                ],
                workedExamples: [
                  {
                    id: 'we-apio-dc-01',
                    title: 'Merge Sort Recurrence',
                    problemStatement: 'State the divide-and-conquer recurrence for merge sort and its solution.',
                    difficulty: 'medium',
                    stepByStepSolution: [
                      'Merge sort splits the array into two halves, sorts each, and merges: $T(n) = 2T(n/2) + O(n)$.',
                      'By the Master Theorem with $a = 2, b = 2, f(n) = O(n)$, we have $n^{\\log_b a} = n^1 = n$.',
                      'Since $f(n) = O(n)$ matches, $T(n) = O(n \\log n)$.',
                    ],
                    finalAnswer: '$T(n) = 2T(n/2) + O(n) = O(n \\log n)$.',
                    keyTakeaway: 'Identify the split, the recursive calls, and the merge cost, then apply the Master Theorem.',
                  },
                ],
                commonPitfalls: [
                  {
                    id: 'cp-apio-dc-01',
                    trapTitle: 'Misapplying the Master Theorem',
                    flawedReasoning: 'Apply the Master Theorem without matching $f(n)$ to the critical exponent $n^{\\log_b a}$.',
                    correctConcept:
                      'The Master Theorem\'s case depends on how $f(n)$ compares to $n^{\\log_b a}$; mismatching the case gives the wrong bound.',
                    counterExample: 'For $T(n) = 2T(n/2) + n^2$, the merge cost dominates and the solution is $O(n^2)$, not $O(n \\log n)$.',
                  },
                ],
                prerequisites: [],
                relatedConcepts: [],
                miniCheckQuestion: {
                  prompt: 'The divide-and-conquer recurrence for merge sort is:',
                  options: [
                    '$T(n) = 2T(n/2) + O(n)$',
                    '$T(n) = T(n-1) + O(n)$',
                    '$T(n) = 2T(n) + O(n)$',
                    '$T(n) = T(n/2) + O(1)$',
                  ],
                  correctIndex: 0,
                  explanation: 'Merge sort splits into two halves and merges in linear time: $T(n) = 2T(n/2) + O(n)$.',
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

const ENGLISH_EXAM2_ADDITIONS: ChapterAddition[] = [
  // ---- PTE ----
  {
    subjectId: 'english',
    chapterId: 'english-ch-pte',
    examTracks: ['all', 'pte'],
    newChapter: {
      id: 'english-ch-pte',
      title: 'PTE Academic: Speaking, Writing, Reading & Listening',
      sequenceOrder: 13,
      description:
        'Pearson Test of English Academic: computer-based, AI-scored assessment of speaking, writing, reading, and listening across integrated tasks.',
    },
    topics: [
      {
        id: 'english-topic-pte-skills',
        title: 'PTE Integrated Skills',
        description: 'The PTE task formats and strategies for speaking, writing, reading, and listening.',
        estimatedHours: 5,
        subtopics: [
          {
            id: 'english-sub-pte-skills',
            title: 'Read Aloud & Repeat',
            description: 'The PTE speaking and listening task formats and strategies.',
            concepts: [
              {
                id: 'concept-pte-read-aloud',
                title: 'PTE Read Aloud',
                summary:
                  'The Read Aloud task assesses speaking by reading a passage aloud; fluency and pronunciation are scored, and the content also feeds the reading score.',
                difficulty: 'easy_medium',
                estimatedMinutes: 14,
                xpReward: 30,
                formalDefinition:
                  'In PTE Read Aloud, the test-taker reads a displayed text aloud within a time limit. The response is scored on oral fluency and pronunciation (speaking) and on reading comprehension (reading), as the task contributes to both communicative skills.',
                intuitiveExplanation:
                  'This is a dual-scoring task: how you read (fluency, pronunciation) is judged as speaking, and the fact that you processed the text is credited as reading. The strategy is to read smoothly and naturally at a steady pace — hesitations and mispronunciations hurt the speaking score even if the words are right.',
                keyFormulas: [
                  {
                    label: 'Scoring dimensions',
                    latex: '\\text{speaking} = \\text{fluency} + \\text{pronunciation}; \\quad \\text{reading} = \\text{content accuracy}',
                    explanation: 'The task feeds both the speaking and reading communicative scores.',
                  },
                  {
                    label: 'Fluency cue',
                    latex: '\\text{steady pace, no long pauses}',
                    explanation: 'Smooth, continuous delivery maximizes the fluency score.',
                  },
                ],
                keyObservations: [
                  'Read at a natural, steady pace; long pauses reduce the fluency score.',
                  'Clear, accurate pronunciation matters as much as the words themselves.',
                  'The task contributes to both speaking and reading scores — read for both.',
                ],
                workedExamples: [
                  {
                    id: 'we-pte-ra-01',
                    title: 'Maximizing a Read Aloud Score',
                    problemStatement: 'Describe the best approach to a PTE Read Aloud task.',
                    difficulty: 'easy',
                    stepByStepSolution: [
                      'Use the preparation time to scan the passage for difficult words and meaning.',
                      'Read aloud at a steady, natural pace with clear pronunciation and minimal pauses.',
                      'Do not rush or stumble over hard words — smooth delivery is scored for fluency.',
                    ],
                    finalAnswer: 'Scan briefly, then read smoothly and steadily with clear pronunciation to maximize both fluency and content scores.',
                    keyTakeaway: 'Fluency and pronunciation drive the speaking score; a steady, natural delivery beats a fast but halting one.',
                  },
                ],
                commonPitfalls: [
                  {
                    id: 'cp-pte-ra-01',
                    trapTitle: 'Reading too fast or pausing often',
                    flawedReasoning: 'Rush through the passage to finish early, creating hesitations that hurt fluency.',
                    correctConcept:
                      'Fluency is scored on smooth, continuous delivery; rushing or pausing frequently lowers the score even if every word is pronounced.',
                    counterExample: 'A fast read with several long pauses scores lower on fluency than a slightly slower, evenly paced delivery.',
                  },
                ],
                prerequisites: [],
                relatedConcepts: [],
                miniCheckQuestion: {
                  prompt: 'In PTE Read Aloud, the speaking score primarily rewards:',
                  options: [
                    'Fluency and pronunciation',
                    'Speed alone',
                    'Memorization',
                    'Silence',
                  ],
                  correctIndex: 0,
                  explanation: 'Read Aloud scores speaking on fluency and pronunciation.',
                },
              },
            ],
          },
        ],
      },
    ],
  },

  // ---- Cambridge ----
  {
    subjectId: 'english',
    chapterId: 'english-ch-cambridge',
    examTracks: ['all', 'cambridge'],
    newChapter: {
      id: 'english-ch-cambridge',
      title: 'Cambridge English: FCE, CAE & CPE',
      sequenceOrder: 14,
      description:
        'Cambridge English Qualifications (First, Advanced, Proficiency): reading, writing, use of English, listening, and speaking.',
    },
    topics: [
      {
        id: 'english-topic-cambridge-use',
        title: 'Cambridge Use of English',
        description: 'The grammar, vocabulary, and text-completion skills Cambridge exams test.',
        estimatedHours: 5,
        subtopics: [
          {
            id: 'english-sub-cambridge-use',
            title: 'Grammar & Vocabulary',
            description: 'The language-use tasks in Cambridge English exams.',
            concepts: [
              {
                id: 'concept-cambridge-word-formation',
                title: 'Word Formation',
                summary:
                  'Cambridge Use of English tests word formation: deriving the correct form of a root word (noun, verb, adjective, adverb) to fit a blank in a text.',
                difficulty: 'medium',
                estimatedMinutes: 16,
                xpReward: 35,
                formalDefinition:
                  'In a word-formation task, a root word is given, and the test-taker must supply the correct derivative (e.g. noun, verb, adjective, or adverb form) that fits the grammar and meaning of the blank in the surrounding text.',
                intuitiveExplanation:
                  'The root tells you the meaning, and the surrounding sentence tells you the grammar — you need a noun, a verb, an adjective, or an adverb. Combining the two, you transform the root into the form that fits both the meaning and the sentence structure. The task tests whether you can flex a word to fit its context.',
                keyFormulas: [
                  {
                    label: 'Form selection',
                    latex: '\\text{root meaning} + \\text{grammatical role} \\to \\text{correct derivative}',
                    explanation: 'Match the meaning to the required part of speech.',
                  },
                  {
                    label: 'Common derivations',
                    latex: '\\text{-tion (noun)}, \\text{-ize (verb)}, \\text{-ful / -ous (adjective)}',
                    explanation: 'Typical suffixes signal the required word class.',
                  },
                ],
                keyObservations: [
                  'Determine the required word class from the blank\'s grammar before choosing a form.',
                  'Meaning must also fit — a grammatically correct form that changes the sense is wrong.',
                  'Watch for spelling changes in derivatives (e.g., drop silent e, double consonants).',
                ],
                workedExamples: [
                  {
                    id: 'we-cambridge-wf-01',
                    title: 'Deriving the Right Form',
                    problemStatement: 'Complete: "The team showed great ____ (DECIDE) in their approach." Provide the correct form of DECIDE.',
                    difficulty: 'easy',
                    stepByStepSolution: [
                      'The blank follows "great," which requires a noun (an adjective modifies a noun).',
                      'The noun form of the verb DECIDE is DECISION.',
                      '"The team showed great decision in their approach" is grammatically and semantically correct.',
                    ],
                    finalAnswer: 'DECISION.',
                    keyTakeaway: 'Read the surrounding grammar to find the required word class, then transform the root accordingly.',
                  },
                ],
                commonPitfalls: [
                  {
                    id: 'cp-cambridge-wf-01',
                    trapTitle: 'Ignoring the grammatical role',
                    flawedReasoning: 'Choose a form based only on meaning, ignoring whether the blank needs a noun, verb, or adjective.',
                    correctConcept:
                      'The form must fit the grammar of the blank as well as the meaning; a correct-meaning form in the wrong word class is incorrect.',
                    counterExample: 'Using the verb "decide" where a noun is required ("showed great decide") is grammatically wrong despite the right meaning.',
                  },
                ],
                prerequisites: [],
                relatedConcepts: [],
                miniCheckQuestion: {
                  prompt: 'In a Cambridge word-formation task, the correct derivative must fit:',
                  options: [
                    'Both the meaning and the grammatical role',
                    'Only the meaning',
                    'Only the word length',
                    'Neither',
                  ],
                  correctIndex: 0,
                  explanation: 'The derivative must match both the meaning and the required part of speech.',
                },
              },
            ],
          },
        ],
      },
    ],
  },

  // ---- Duolingo ----
  {
    subjectId: 'english',
    chapterId: 'english-ch-duolingo',
    examTracks: ['all', 'duolingo'],
    newChapter: {
      id: 'english-ch-duolingo',
      title: 'Duolingo English Test (DET)',
      sequenceOrder: 15,
      description:
        'Duolingo English Test: adaptive online English proficiency assessment of literacy, production, and comprehension, scored 10–160.',
    },
    topics: [
      {
        id: 'english-topic-duolingo-skills',
        title: 'DET Literacy & Production',
        description: 'The DET task formats for reading, writing, listening, and speaking.',
        estimatedHours: 5,
        subtopics: [
          {
            id: 'english-sub-duolingo-skills',
            title: 'Read & Write Tasks',
            description: 'The DET reading and writing task types and strategies.',
            concepts: [
              {
                id: 'concept-duolingo-written-production',
                title: 'DET Written Production',
                summary:
                  'DET written production tasks assess writing through prompts requiring a clear, well-developed response that addresses the task and uses coherent language.',
                difficulty: 'medium',
                estimatedMinutes: 17,
                xpReward: 35,
                formalDefinition:
                  'In DET written production tasks, the test-taker responds to a prompt with a multi-sentence written response. Scoring considers task fulfillment, coherence and cohesion, vocabulary range, and grammatical accuracy.',
                intuitiveExplanation:
                  'The task is to write a focused, coherent response that actually addresses the prompt — not just a string of grammatically correct sentences. A strong response opens with a clear position, develops it with supporting detail, and stays on task, using varied and accurate language. Coherence and task-fit matter as much as grammar.',
                keyFormulas: [
                  {
                    label: 'Response structure',
                    latex: '\\text{clear position} \\to \\text{supporting detail} \\to \\text{coherent conclusion}',
                    explanation: 'A well-structured response addresses the prompt in a logical sequence.',
                  },
                  {
                    label: 'Scoring dimensions',
                    latex: '\\text{task fulfillment, coherence, vocabulary, grammar}',
                    explanation: 'The response is scored across these four dimensions.',
                  },
                ],
                keyObservations: [
                  'Address the prompt directly with a clear position in the opening.',
                  'Develop the response with specific supporting detail, not vague generalities.',
                  'Maintain coherence with clear transitions between and within sentences.',
                ],
                workedExamples: [
                  {
                    id: 'we-duolingo-wp-01',
                    title: 'Structuring a Written Response',
                    problemStatement: 'Outline the best structure for a DET written-production response to "Describe a skill you would like to learn and why."',
                    difficulty: 'easy_medium',
                    stepByStepSolution: [
                      'Open with a clear statement of the chosen skill and the main reason.',
                      'Develop with one or two specific supporting reasons or examples.',
                      'Close with a brief reinforcing sentence, keeping the response coherent and on task.',
                    ],
                    finalAnswer: 'Open with a clear position, support with specific reasons, and close coherently to fulfill the task.',
                    keyTakeaway: 'A strong written-production response is structured: clear position, developed support, coherent flow.',
                  },
                ],
                commonPitfalls: [
                  {
                    id: 'cp-duolingo-wp-01',
                    trapTitle: 'Writing off-task or too short',
                    flawedReasoning: 'Produce a brief, vague response that does not address the specific prompt.',
                    correctConcept:
                      'The response must directly fulfill the prompt with developed, coherent content; an off-task or underdeveloped response scores poorly despite correct grammar.',
                    counterExample: 'Writing only "I would learn English" with no development fails the task-fulfillment and coherence dimensions.',
                  },
                ],
                prerequisites: [],
                relatedConcepts: [],
                miniCheckQuestion: {
                  prompt: 'A strong DET written-production response is best described as:',
                  options: [
                    'Clear, developed, and directly on task',
                    'As short as possible',
                    'Off-task but grammatical',
                    'A list of vocabulary',
                  ],
                  correctIndex: 0,
                  explanation: 'A strong response is clear, well-developed, and directly addresses the task.',
                },
              },
            ],
          },
        ],
      },
    ],
  },

  // ---- SSAT ----
  {
    subjectId: 'english',
    chapterId: 'english-ch-ssat',
    examTracks: ['all', 'ssat'],
    newChapter: {
      id: 'english-ch-ssat',
      title: 'SSAT: Secondary School Admission Test',
      sequenceOrder: 16,
      description:
        'Secondary School Admission Test: verbal, quantitative, and reading sections for private school admissions.',
    },
    topics: [
      {
        id: 'english-topic-ssat-verbal',
        title: 'SSAT Verbal & Reading',
        description: 'The verbal reasoning and reading comprehension skills the SSAT tests.',
        estimatedHours: 5,
        subtopics: [
          {
            id: 'english-sub-ssat-verbal',
            title: 'Synonyms & Analogies',
            description: 'The SSAT verbal reasoning question types and strategies.',
            concepts: [
              {
                id: 'concept-ssat-analogies',
                title: 'SSAT Analogies',
                summary:
                  'SSAT analogies test the relationship between a pair of words so you can apply the same relationship to a second pair — a vocabulary-and-logic task.',
                difficulty: 'medium',
                estimatedMinutes: 16,
                xpReward: 35,
                formalDefinition:
                  'An analogy has the form "A is to B as C is to D": the relationship between A and B must match the relationship between C and D. The test-taker identifies the precise relationship in the first pair and selects the option that preserves it.',
                intuitiveExplanation:
                  'An analogy is a relationship puzzle. First state the relationship between the first two words in precise, general terms — not just "they are related." Then find the option whose pair shares that exact relationship. The trick is naming the relationship accurately, because a vague description admits too many options.',
                keyFormulas: [
                  {
                    label: 'Analogy structure',
                    latex: 'A : B \\;::\\; C : D \\quad \\text{(same relationship)}',
                    explanation: 'The first pair\'s relationship must match the second pair\'s.',
                  },
                  {
                    label: 'Solution step',
                    latex: '\\text{name the A:B relationship} \\to \\text{match it in C:D}',
                    explanation: 'Define the relationship precisely, then find the matching option.',
                  },
                ],
                keyObservations: [
                  'State the first pair\'s relationship in the most specific, accurate terms possible.',
                  'Watch for relationship direction — the order of the words matters.',
                  'Eliminate options whose relationship differs in kind or direction.',
                ],
                workedExamples: [
                  {
                    id: 'we-ssat-ana-01',
                    title: 'Solving an Analogy',
                    problemStatement: 'Complete: "Doctor is to patient as lawyer is to ____."',
                    difficulty: 'easy',
                    stepByStepSolution: [
                      'The relationship: a doctor serves or advises a patient (a professional and the person they serve).',
                      'Apply the same relationship: a lawyer serves or advises a client.',
                      'The answer is "client."',
                    ],
                    finalAnswer: 'client.',
                    keyTakeaway: 'Name the professional-client relationship in the first pair and apply it to the second.',
                  },
                ],
                commonPitfalls: [
                  {
                    id: 'cp-ssat-ana-01',
                    trapTitle: 'Naming the relationship too vaguely',
                    flawedReasoning: 'Use a broad relationship like "they are related" that matches multiple options.',
                    correctConcept:
                      'The relationship must be stated precisely and specifically; a vague description admits too many candidate answers and leads to a wrong choice.',
                    counterExample: 'For "doctor : patient," a vague "both are people" would wrongly match "lawyer : book" instead of the precise "professional : client."',
                  },
                ],
                prerequisites: [],
                relatedConcepts: [],
                miniCheckQuestion: {
                  prompt: 'In an analogy "A : B :: C : D", the goal is to:',
                  options: [
                    'Match the relationship of A:B in the pair C:D',
                    'Find a word that rhymes with D',
                    'Count the letters in each word',
                    'Ignore the first pair',
                  ],
                  correctIndex: 0,
                  explanation: 'The relationship in A:B must be matched in the pair C:D.',
                },
              },
            ],
          },
        ],
      },
    ],
  },

  // ---- PSAT ----
  {
    subjectId: 'english',
    chapterId: 'english-ch-psat',
    examTracks: ['all', 'psat', 'sat'],
    newChapter: {
      id: 'english-ch-psat',
      title: 'PSAT/NMSQT: Reading, Writing & Math',
      sequenceOrder: 17,
      description:
        'PSAT/NMSQT: pre-SAT assessment of reading, writing, language, and math, qualifying students for National Merit.',
    },
    topics: [
      {
        id: 'english-topic-psat-reading',
        title: 'PSAT Reading & Writing',
        description: 'The reading and writing question types on the PSAT.',
        estimatedHours: 5,
        subtopics: [
          {
            id: 'english-sub-psat-reading',
            title: 'Information & Ideas',
            description: 'The evidence-based reading skills the PSAT tests.',
            concepts: [
              {
                id: 'concept-psat-evidence',
                title: 'Citing Textual Evidence',
                summary:
                  'PSAT reading questions often ask which part of the passage supports an answer; the correct evidence must directly and precisely support the claim.',
                difficulty: 'easy_medium',
                estimatedMinutes: 15,
                xpReward: 32,
                formalDefinition:
                  'Evidence-based reading requires identifying the specific text that directly supports a claim or answer. The supporting evidence must match the claim\'s scope and meaning exactly, without being too broad or unrelated.',
                intuitiveExplanation:
                  'The PSAT tests whether you can point to the exact words that back up an answer. The evidence must directly and precisely support the claim — a line that is merely related or broader than the claim is not the right evidence. The skill is matching the scope of the claim to the scope of the support.',
                keyFormulas: [
                  {
                    label: 'Evidence test',
                    latex: '\\text{evidence must directly and precisely support the claim}',
                    explanation: 'The supporting text must match the claim in both meaning and scope.',
                  },
                  {
                    label: 'Scope check',
                    latex: '\\text{too broad or unrelated} \\implies \\text{not the right evidence}',
                    explanation: 'Evidence broader or narrower than the claim is incorrect.',
                  },
                ],
                keyObservations: [
                  'The evidence must directly support the specific claim, not just be topically related.',
                  'Watch for evidence that is too broad (supports more than the claim) or off-topic.',
                  'Match the claim\'s exact scope to the supporting text.',
                ],
                workedExamples: [
                  {
                    id: 'we-psat-ev-01',
                    title: 'Selecting the Right Evidence',
                    problemStatement: 'A claim is "the author argues that urban trees cool cities." Which line is the best supporting evidence?',
                    difficulty: 'easy',
                    stepByStepSolution: [
                      'The claim is specific: the author argues urban trees cool cities.',
                      'The best evidence is a line stating the author\'s argument that urban trees provide cooling.',
                      'A line about tree planting in general (too broad) or about rural temperatures (off-topic) does not directly support this specific claim.',
                    ],
                    finalAnswer: 'The line where the author states that urban trees cool cities is the best evidence.',
                    keyTakeaway: 'Choose evidence that directly and precisely supports the claim, matching its exact scope.',
                  },
                ],
                commonPitfalls: [
                  {
                    id: 'cp-psat-ev-01',
                    trapTitle: 'Choosing broad or off-topic evidence',
                    flawedReasoning: 'Pick a line that is topically related but does not directly support the specific claim.',
                    correctConcept:
                      'The evidence must directly and precisely support the claim; topically related or overly broad text is incorrect evidence.',
                    counterExample: 'A general line about tree planting does not directly support the specific claim that urban trees cool cities.',
                  },
                ],
                prerequisites: [],
                relatedConcepts: [],
                miniCheckQuestion: {
                  prompt: 'The best textual evidence for a claim must be:',
                  options: [
                    'Directly and precisely supportive',
                    'The longest passage in the text',
                    'Topically related but broad',
                    'From a different section',
                  ],
                  correctIndex: 0,
                  explanation: 'The evidence must directly and precisely support the claim, matching its scope.',
                },
              },
            ],
          },
        ],
      },
    ],
  },

  // ---- HiSET ----
  {
    subjectId: 'english',
    chapterId: 'english-ch-hiset',
    examTracks: ['all', 'hiset'],
    newChapter: {
      id: 'english-ch-hiset',
      title: 'HiSET: Language Arts & Mathematics',
      sequenceOrder: 18,
      description:
        'HiSET high school equivalency: language arts (reading and writing) and mathematics, plus science and social studies.',
    },
    topics: [
      {
        id: 'english-topic-hiset-writing',
        title: 'HiSET Writing',
        description: 'The HiSET writing tasks and essay strategies.',
        estimatedHours: 5,
        subtopics: [
          {
            id: 'english-sub-hiset-writing',
            title: 'Essay Writing',
            description: 'The HiSET essay task and the structure of a strong equivalency response.',
            concepts: [
              {
                id: 'concept-hiset-essay',
                title: 'HiSET Essay Structure',
                summary:
                  'A strong HiSET essay presents a clear thesis, develops it with organized supporting paragraphs, and concludes coherently within the timed writing task.',
                difficulty: 'easy_medium',
                estimatedMinutes: 16,
                xpReward: 32,
                formalDefinition:
                  'The HiSET writing task requires a multi-paragraph essay that takes a clear position on a prompt, develops it with organized, relevant supporting ideas, and concludes effectively, demonstrating command of written English.',
                intuitiveExplanation:
                  'The HiSET essay is judged on whether you can build a coherent argument under time pressure. Start with a clear thesis that answers the prompt, develop it in organized paragraphs each focused on one supporting idea, and close with a conclusion that reinforces the thesis. Organization and a clear position matter as much as vocabulary.',
                keyFormulas: [
                  {
                    label: 'Essay structure',
                    latex: '\\text{thesis} \\to \\text{supporting paragraphs} \\to \\text{conclusion}',
                    explanation: 'A clear thesis, developed body, and reinforcing conclusion.',
                  },
                  {
                    label: 'Development rule',
                    latex: '\\text{one main idea per paragraph, tied to the thesis}',
                    explanation: 'Each body paragraph should develop a single supporting point.',
                  },
                ],
                keyObservations: [
                  'State a clear thesis in the introduction that directly addresses the prompt.',
                  'Develop each body paragraph around one supporting idea, tied back to the thesis.',
                  'Conclude by reinforcing the thesis without introducing new major points.',
                ],
                workedExamples: [
                  {
                    id: 'we-hiset-essay-01',
                    title: 'Outlining a HiSET Essay',
                    problemStatement: 'Outline the structure of a HiSET essay responding to a prompt asking whether technology improves learning.',
                    difficulty: 'easy',
                    stepByStepSolution: [
                      'Introduction: state a clear thesis answering whether technology improves learning.',
                      'Body paragraphs: each develops one supporting reason (e.g. access to resources, engagement), tied to the thesis.',
                      'Conclusion: reinforce the thesis without introducing new major arguments.',
                    ],
                    finalAnswer: 'Thesis, organized supporting paragraphs, and a reinforcing conclusion — each paragraph tied to the thesis.',
                    keyTakeaway: 'A strong HiSET essay has a clear thesis, one idea per supporting paragraph, and a concluding reinforcement.',
                  },
                ],
                commonPitfalls: [
                  {
                    id: 'cp-hiset-essay-01',
                    trapTitle: 'No clear thesis or off-topic body',
                    flawedReasoning: 'Write paragraphs without a clear thesis or with ideas that drift from the prompt.',
                    correctConcept:
                      'A strong essay states a clear thesis and keeps every supporting paragraph tied to it; an off-topic or thesis-less essay scores poorly despite correct grammar.',
                    counterExample: 'Writing several paragraphs about technology in general, none tied to the specific claim about learning, fails the development and organization criteria.',
                  },
                ],
                prerequisites: [],
                relatedConcepts: [],
                miniCheckQuestion: {
                  prompt: 'A strong HiSET essay is best organized as:',
                  options: [
                    'Thesis, supporting paragraphs, conclusion',
                    'A list of unrelated facts',
                    'A single long paragraph',
                    'No structure needed',
                  ],
                  correctIndex: 0,
                  explanation: 'A strong essay has a clear thesis, developed supporting paragraphs, and a conclusion.',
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

const DATA_SCIENCE_EXAM2_ADDITIONS: ChapterAddition[] = [
  // ---- Statistics Olympiad ----
  {
    subjectId: 'data_science',
    chapterId: 'data_science-ch-stat-olympiad',
    examTracks: ['all', 'stat_olympiad', 'ai_ml_foundations'],
    newChapter: {
      id: 'data_science-ch-stat-olympiad',
      title: 'Statistics Olympiad & Data Science Competitions',
      sequenceOrder: 9,
      description:
        'Statistics olympiads and data-science competitions: probability, regression, experimental design, and statistical inference.',
    },
    topics: [
      {
        id: 'data_science-topic-stat-olympiad-inference',
        title: 'Statistical Inference',
        description: 'The inference and probability concepts statistics olympiads test.',
        estimatedHours: 6,
        subtopics: [
          {
            id: 'data_science-sub-stat-olympiad-inference',
            title: 'Probability & Inference',
            description: 'Probability rules and statistical inference techniques.',
            concepts: [
              {
                id: 'concept-stat-olympiad-conditional',
                title: 'Conditional Probability & Independence',
                summary:
                  'Conditional probability updates the likelihood of an event given new information; independence means the event\'s probability is unchanged by that information.',
                difficulty: 'medium',
                estimatedMinutes: 18,
                xpReward: 38,
                formalDefinition:
                  'The conditional probability $P(A \\mid B) = \\dfrac{P(A \\cap B)}{P(B)}$ gives the probability of $A$ given $B$. Events $A$ and $B$ are independent if $P(A \\mid B) = P(A)$, equivalently $P(A \\cap B) = P(A)P(B)$.',
                intuitiveExplanation:
                  'Conditional probability is how you revise a belief when you learn something new: the chance of $A$ given $B$ is the overlap of $A$ and $B$ divided by the chance of $B$. Independence means learning $B$ changes nothing about $A$ — the two events carry no information about each other.',
                keyFormulas: [
                  {
                    label: 'Conditional probability',
                    latex: 'P(A \\mid B) = \\frac{P(A \\cap B)}{P(B)}',
                    explanation: 'The probability of $A$ given $B$ is the overlap over the probability of $B$.',
                  },
                  {
                    label: 'Independence test',
                    latex: 'P(A \\cap B) = P(A) \\, P(B)',
                    explanation: 'Events are independent exactly when their joint probability equals the product of their marginals.',
                  },
                ],
                keyObservations: [
                  'Conditional probability quantifies how new information updates a likelihood.',
                  'Independence is the special case where the conditioning event changes nothing.',
                  'The multiplication rule $P(A \\cap B) = P(A \\mid B)P(B)$ extends to chains of events.',
                ],
                workedExamples: [
                  {
                    id: 'we-stat-olym-cond-01',
                    title: 'Computing a Conditional Probability',
                    problemStatement: 'In a group, $P(A) = 0.4$, $P(B) = 0.5$, and $P(A \\cap B) = 0.2$. Find $P(A \\mid B)$.',
                    difficulty: 'easy',
                    stepByStepSolution: [
                      'Use $P(A \\mid B) = \\dfrac{P(A \\cap B)}{P(B)}$.',
                      'Substitute: $P(A \\mid B) = \\dfrac{0.2}{0.5} = 0.4$.',
                      'Since $P(A \\mid B) = P(A) = 0.4$, the events are independent.',
                    ],
                    finalAnswer: '$P(A \\mid B) = 0.4$ (and $A, B$ are independent).',
                    keyTakeaway: 'Divide the joint probability by the conditioning event\'s probability to find the conditional probability.',
                  },
                ],
                commonPitfalls: [
                  {
                    id: 'cp-stat-olym-cond-01',
                    trapTitle: 'Confusing P(A|B) with P(B|A)',
                    flawedReasoning: 'Assume $P(A \\mid B) = P(B \\mid A)$, reversing the conditioning.',
                    correctConcept:
                      'Conditional probability is not symmetric: $P(A \\mid B)$ and $P(B \\mid A)$ generally differ, dividing by different denominators.',
                    counterExample: 'If $P(A \cap B) = 0.2$ and $P(B) = 0.5$, then $P(A|B) = 0.4$; but if $P(A) = 0.4$, $P(B|A) = 0.5$ — the two differ.',
                  },
                ],
                prerequisites: [],
                relatedConcepts: [],
                miniCheckQuestion: {
                  prompt: 'Events $A$ and $B$ are independent when:',
                  options: [
                    '$P(A \\cap B) = P(A)P(B)$',
                    '$P(A \\mid B) = 0$',
                    '$P(A) = P(B)$',
                    '$A$ and $B$ are mutually exclusive',
                  ],
                  correctIndex: 0,
                  explanation: 'Independence means the joint probability equals the product of the marginals.',
                },
              },
            ],
          },
        ],
      },
    ],
  },
];

export const COMPETITIVE_EXAM_EXPANSION_2: ChapterAddition[] = [
  ...MATH_EXAM2_ADDITIONS,
  ...PHYSICS_EXAM2_ADDITIONS,
  ...CHEMISTRY_EXAM2_ADDITIONS,
  ...CS_EXAM2_ADDITIONS,
  ...ENGLISH_EXAM2_ADDITIONS,
  ...DATA_SCIENCE_EXAM2_ADDITIONS,
];
