import { JEE_MAIN_2027_MATHEMATICS_SCOPE } from './mathematicsOfficialScope';

/**
 * Traceability audit from NTA unit bullets to LearnCo concept IDs.
 * "partial" is deliberately conservative: a linked concept does not prove
 * every subskill in that official bullet has a separate lesson or bank.
 */
export type MathematicsCoverageLink = {
  unitId: string;
  mappedConceptIds: readonly string[];
  knownGaps: readonly string[];
  status: 'partial';
};

export const JEE_MAIN_2027_MATHEMATICS_COVERAGE_AUDIT: readonly MathematicsCoverageLink[] = [
  { unitId: 'sets-relations-functions', mappedConceptIds: ['math-foundation-sets-relations','math-foundation-functions-inverse'], knownGaps: ['power-set exercises','into-versus-onto counterexample bank','function composition edge cases'], status: 'partial' },
  { unitId: 'complex-quadratics', mappedConceptIds: ['math-completion-complex','math-foundation-quadratic-roots'], knownGaps: ['Argand-plane geometric locus bank','polar form operations and De Moivre applications'], status: 'partial' },
  { unitId: 'matrices-determinants', mappedConceptIds: ['math-completion-matrices','math-advanced-determinant-properties'], knownGaps: ['worked consistency cases for linear systems','determinant-area applications and complete adjoint/inverse practice'], status: 'partial' },
  { unitId: 'permutations-combinations', mappedConceptIds: ['math-completion-permutations','math-advanced-combinatorial-identities'], knownGaps: ['restricted arrangements','circular permutations','distribution and selection variants'], status: 'partial' },
  { unitId: 'binomial-theorem', mappedConceptIds: ['math-completion-binomial','math-advanced-combinatorial-identities'], knownGaps: ['middle-term parity cases','coefficient extraction and parameterised applications'], status: 'partial' },
  { unitId: 'sequence-series', mappedConceptIds: ['math-completion-sequences-series','math-foundation-ap-gp','math-olymp-am-gm-cauchy'], knownGaps: ['insertion of means problem bank','telescoping and mixed-series convergence drills'], status: 'partial' },
  { unitId: 'limits-continuity-differentiability', mappedConceptIds: ['math-advanced-derivative-extrema','math-advanced-mean-value-theorem'], knownGaps: ['standard limits catalogue','continuity and differentiability at piecewise junctions','implicit differentiation and second-derivative applications'], status: 'partial' },
  { unitId: 'integral-calculus', mappedConceptIds: ['math-foundation-integration-by-parts','math-advanced-partial-fractions','math-advanced-improper-integrals'], knownGaps: ['standard integral families','definite-integral properties','area-between-curves question bank'], status: 'partial' },
  { unitId: 'differential-equations', mappedConceptIds: ['math-completion-differential-equations'], knownGaps: ['formation from families of curves','initial-value problems and complete separable-equation practice'], status: 'partial' },
  { unitId: 'coordinate-geometry', mappedConceptIds: ['math-foundation-straight-lines','math-foundation-circle-geometry','math-completion-conics'], knownGaps: ['pair of straight lines','tangent/normal problem banks for all conics'], status: 'partial' },
  { unitId: 'three-dimensional-geometry', mappedConceptIds: ['math-completion-3d-geometry','math-foundation-3d-distance'], knownGaps: ['direction cosines and ratios drill set','line-plane intersection and angle cases'], status: 'partial' },
  { unitId: 'vector-algebra', mappedConceptIds: ['math-completion-vectors','math-foundation-vector-cross-product'], knownGaps: ['projection and component decomposition bank','geometric vector identities and mixed applications'], status: 'partial' },
  { unitId: 'statistics-probability', mappedConceptIds: ['math-completion-statistics','math-completion-probability','math-advanced-expectation-variance','math-advanced-binomial-distribution'], knownGaps: ['complete grouped-data variance practice','conditional probability and Bayes theorem mixed sets','random-variable distribution applications'], status: 'partial' },
  { unitId: 'trigonometry', mappedConceptIds: ['math-completion-trig-equations','math-foundation-inverse-trigonometry'], knownGaps: ['trigonometric transformations and identities practice','equation general-solution and interval-solution bank'], status: 'partial' }
] as const;

export const JEE_MAIN_2027_MATHEMATICS_COVERAGE_NOTE =
  'All 14 official units have traceability links, but every unit remains marked partial until each official coverage bullet has a dedicated, reviewed lesson and practice bank.';
