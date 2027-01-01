/**
 * JEE Advanced Mathematics syllabus reference.
 * The 2027 site is live, but its 2027 detailed syllabus document was not
 * published in the official documents area at the time this registry was
 * prepared. Therefore the 2026 official syllabus is explicitly marked as
 * the latest available reference, not misrepresented as a 2027 syllabus.
 */
export const JEE_ADVANCED_MATHEMATICS_SCOPE = {
  id: 'jee_advanced_latest_math',
  title: 'JEE (Advanced) Mathematics — latest official syllabus reference',
  authority: 'Joint Admission Board / organising institute',
  cycle: '2026 (latest published detailed syllabus reference for 2027 preparation)',
  sourceUrl: 'https://jeeadv.ac.in/documents/jee-advanced-2026-syllabus.pdf',
  status: 'latest-available-not-2027-confirmed' as const,
  units: [
    { id: 'sets-relations-functions', title: 'Sets, Relations and Functions', areas: ['set algebra and De Morgan laws', 'Cartesian products and relations', 'equivalence relations', 'domain, codomain, range and invertibility', 'even/odd and special functions', 'composition and transformations'] },
    { id: 'algebra', title: 'Algebra', areas: ['complex numbers, conjugation and polar form', 'modulus and argument inequalities', 'roots of unity', 'quadratic equations and symmetric functions', 'AP, GP and infinite geometric series', 'logarithms and inequalities'] },
    { id: 'matrices', title: 'Matrices', areas: ['matrix operations and transpose', 'elementary row and column transformations', 'determinants up to order three', 'adjoint and inverse', 'linear systems', 'diagonal, symmetric and skew-symmetric matrices'] },
    { id: 'probability-statistics', title: 'Probability and Statistics', areas: ['sample spaces and events', 'addition and multiplication rules', 'conditional probability and independence', 'total probability and Bayes theorem', 'permutation-combination applications', 'mean, median, mode, variance and standard deviation', 'random variables and expectation'] },
    { id: 'trigonometry', title: 'Trigonometry', areas: ['graphs and periodicity', 'compound and multiple-angle formulae', 'trigonometric equations', 'inverse trigonometric functions and principal values'] },
    { id: 'analytical-geometry', title: 'Analytical Geometry', areas: ['Cartesian coordinates and section formula', 'straight lines, angle bisectors and concurrency', 'triangle centres', 'circles, tangents, normals and chords', 'parabola, ellipse and hyperbola', 'locus problems', '3D lines, planes, angles and shortest distances'] },
    { id: 'differential-calculus', title: 'Differential Calculus', areas: ['limits and continuity', 'L’Hospital rule', 'composite functions and intermediate value property', 'differentiability and derivative applications', 'Rolle and Lagrange mean value theorems', 'monotonicity, extrema and tangents/normals'] },
    { id: 'integral-calculus', title: 'Integral Calculus', areas: ['indefinite integration methods', 'definite integrals and properties', 'area bounded by curves', 'first-order differential equations'] }
  ],
  note: 'This is a structured summary of the latest published official reference. Reconcile against the JEE Advanced 2027 detailed syllabus when the organising institute publishes it.'
} as const;

export const MATHEMATICS_OFFICIAL_PAPER_ARCHIVE = {
  authority: 'JEE (Advanced) official website',
  archiveUrl: 'https://jeeadv.ac.in/archive.html',
  yearsAvailableAtAudit: [2007, 2008, 2009, 2010, 2011, 2012, 2013, 2014, 2015, 2016, 2017, 2018, 2019, 2020, 2021, 2022, 2023, 2024, 2025, 2026],
  note: 'The official archive lists Paper 1 and Paper 2 for 2007–2026. Archive availability is not equivalent to question-level transcription or verification. LearnCo currently registers only the individually checked 2025 Paper 1 Q1 and 2026 Paper 1 Q1, Q3 and Q11 in its verified bank.'
} as const;

/**
 * Source-discovery register for the official JEE Advanced archive.
 * These rows are intentionally NOT question records: no question text or
 * answer is considered verified until a paper and its final key are checked.
 */
export const JEE_ADVANCED_OFFICIAL_PAPER_REGISTER = {
  archiveUrl: 'https://jeeadv.ac.in/archive.html',
  answerKeyPolicy: 'Use the organising institute final answer key; never promote provisional or memory-based answers to verified status.',
  papers: MATHEMATICS_OFFICIAL_PAPER_ARCHIVE.yearsAvailableAtAudit.flatMap((year) =>
    ([1, 2] as const).map((paper) => ({
      id: `jee-advanced-${year}-paper-${paper}`,
      year,
      paper,
      officialArchiveUrl: 'https://jeeadv.ac.in/archive.html',
      paperStatus: 'listed-in-official-archive' as const,
      questionLevelIngestion: 'not-yet-audited' as const,
      finalKeyStatus: 'not-yet-audited' as const,
      verifiedQuestionCount: 0,
    }))
  ),
} as const;
