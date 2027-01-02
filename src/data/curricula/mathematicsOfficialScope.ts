/**
 * Official-syllabus audit index for the Mathematics learning path.
 *
 * This is a scope crosswalk, not a claim that every listed subskill already
 * has a dedicated lesson or verified past-paper question in LearnCo.
 * Re-check the issuing body's current-year document before each exam cycle.
 */
export type MathematicsExamScope = {
  id: string;
  title: string;
  authority: string;
  cycle: string;
  sourceUrl: string;
  status: 'official-current';
  units: readonly { id: string; title: string; coverageAreas: readonly string[] }[];
};

export const JEE_MAIN_2027_MATHEMATICS_SCOPE: MathematicsExamScope = {
  id: 'jee_main_2027_math',
  title: 'JEE (Main) 2027 — Paper 1 Mathematics',
  authority: 'National Testing Agency',
  cycle: '2027',
  sourceUrl: 'https://examination.nta.gov.in/uploads/20261024683680768_876c0cad4e.pdf',
  status: 'official-current',
  units: [
    { id: 'sets-relations-functions', title: 'Sets, Relations and Functions', coverageAreas: ['set operations and power sets', 'relations and equivalence relations', 'one-one, into and onto functions', 'composition of functions'] },
    { id: 'complex-quadratics', title: 'Complex Numbers and Quadratic Equations', coverageAreas: ['Argand plane, modulus and argument', 'complex-number algebra', 'quadratic equations over real and complex numbers', 'roots, coefficients and nature of roots'] },
    { id: 'matrices-determinants', title: 'Matrices and Determinants', coverageAreas: ['matrix algebra and types', 'determinants of order two and three', 'adjoint and inverse', 'consistency and linear systems', 'area using determinants'] },
    { id: 'permutations-combinations', title: 'Permutations and Combinations', coverageAreas: ['fundamental counting principle', 'permutations', 'combinations', 'basic applications'] },
    { id: 'binomial-theorem', title: 'Binomial Theorem', coverageAreas: ['positive integral index', 'general term', 'middle term', 'simple applications'] },
    { id: 'sequence-series', title: 'Sequence and Series', coverageAreas: ['arithmetic progressions', 'geometric progressions', 'insertion of means', 'AM-GM relation'] },
    { id: 'limits-continuity-differentiability', title: 'Limit, Continuity and Differentiability', coverageAreas: ['standard function families and graphs', 'limits and continuity', 'differentiability and derivative rules', 'implicit and composite differentiation', 'second derivatives'] },
    { id: 'integral-calculus', title: 'Integral Calculus', coverageAreas: ['antiderivatives and standard integrals', 'substitution, parts and partial fractions', 'definite integrals and properties', 'area under curves'] },
    { id: 'differential-equations', title: 'Differential Equations', coverageAreas: ['order and degree', 'formation of differential equations', 'general and particular solutions', 'separation of variables and first-order methods'] },
    { id: 'coordinate-geometry', title: 'Coordinate Geometry', coverageAreas: ['straight lines and pair of lines', 'circles', 'conic sections', 'parabola, ellipse and hyperbola'] },
    { id: 'three-dimensional-geometry', title: 'Three Dimensional Geometry', coverageAreas: ['coordinates and direction ratios', 'lines in space', 'angles and shortest distances'] },
    { id: 'vector-algebra', title: 'Vector Algebra', coverageAreas: ['vectors and components', 'scalar and vector products', 'projections and geometric applications'] },
    { id: 'statistics-probability', title: 'Statistics and Probability', coverageAreas: ['measures of dispersion and variance', 'random experiments and events', 'conditional probability and Bayes theorem', 'probability distributions and basic applications'] },
    { id: 'trigonometry', title: 'Trigonometry', coverageAreas: ['trigonometric identities and equations', 'inverse trigonometric functions', 'properties and transformations'] }
  ]
};

/**
 * HBCSE is the official Olympiad programme source. RMO/INMO preparation
 * extends beyond a short fixed chapter list; do not present a coaching
 * topic checklist as an official exhaustive syllabus.
 */
export const MATHEMATICS_OLYMPIAD_SCOPE_NOTE = {
  id: 'rmo_inmo_scope_note',
  title: 'RMO / INMO Mathematics',
  authority: 'Homi Bhabha Centre for Science Education (HBCSE)',
  sourceUrl: 'https://olympiads.hbcse.tifr.res.in/syllabus/',
  status: 'official-programme-reference' as const,
  learningDomains: [
    'number theory and divisibility',
    'algebra, equations and inequalities',
    'combinatorics and counting',
    'Euclidean geometry and proof',
    'sequences, invariants and mathematical induction',
    'functional equations and olympiad problem-solving'
  ],
  verificationNote: 'Domains are a LearnCo learning taxonomy, not a verbatim or exhaustive HBCSE syllabus. Confirm the current programme notice and eligibility/rules for each cycle.'
} as const;
