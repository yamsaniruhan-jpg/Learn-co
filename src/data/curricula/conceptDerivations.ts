import { DerivationOrProof } from '../../types/curriculum';

/**
 * Authored derivation/proof content for existing curriculum concepts.
 * Each item states its assumptions and is indexed by the stable concept ID.
 * This is an initial content tranche, not a claim of complete exam coverage.
 */
export const CONCEPT_DERIVATIONS: Record<string, DerivationOrProof[]> = {
  'concept-deriv-inc-dec': [
    {
      id: 'proof-monotonicity-mvt',
      title: 'Monotonicity criterion from the Mean Value Theorem',
      kind: 'proof',
      prerequisites: ['Differentiability', 'Mean Value Theorem'],
      steps: [
        'Take any x₁ and x₂ in the interval with x₁ < x₂.',
        'By the Mean Value Theorem, there is c in (x₁, x₂) such that f(x₂) − f(x₁) = f′(c)(x₂ − x₁).',
        'Since x₂ − x₁ is positive and f′(c) > 0, the product is positive.',
        'Therefore f(x₂) > f(x₁) for every ordered pair x₁ < x₂, which is exactly strict increase.',
        'If f′(x) < 0 throughout the interval, the same argument gives f(x₂) < f(x₁), hence strict decrease.'
      ],
      conclusion: 'A differentiable function with positive derivative throughout an interval is strictly increasing there; with negative derivative it is strictly decreasing.',
      validityConditions: ['The function is continuous on every closed subinterval considered.', 'The function is differentiable on the corresponding open subinterval.', 'The derivative sign holds at every interior point.'],
      examTracks: ['jee_main', 'jee_advanced', 'ap_stem', 'stem_olympiad']
    }
  ],
  'concept-ftc-leibniz': [
    {
      id: 'derivation-ftc-variable-upper-limit',
      title: 'Derivative of an accumulation function',
      kind: 'derivation',
      prerequisites: ['Definite integral', 'Continuity', 'Difference quotient'],
      steps: [
        'Define F(x) = ∫ₐˣ f(t) dt, where f is continuous near x.',
        'For a nonzero small h, write [F(x+h) − F(x)]/h = (1/h)∫ₓˣ⁺ʰ f(t) dt.',
        'The integral is the signed area over an interval of width h. By the integral mean-value theorem it equals f(cₕ)h for some cₕ between x and x+h.',
        'Thus the difference quotient equals f(cₕ).',
        'As h tends to zero, cₕ tends to x; continuity gives f(cₕ) → f(x).'
      ],
      conclusion: 'F′(x) = f(x). For differentiable limits u(x), v(x), the corresponding Leibniz rule is f(v(x))v′(x) − f(u(x))u′(x).',
      validityConditions: ['The integrand f is continuous at the point (and on the interval of integration for the stated integral).', 'For the two-variable-limit rule, u and v are differentiable and f is continuous on the traversed interval.'],
      examTracks: ['jee_advanced', 'ap_stem', 'stem_olympiad']
    }
  ],
  'concept-eigenvalues-vectors': [
    {
      id: 'proof-eigenvalue-product-determinant',
      title: 'Product of eigenvalues equals the determinant',
      kind: 'proof',
      prerequisites: ['Characteristic polynomial', 'Determinant'],
      steps: [
        'Let A be an n × n matrix and let its eigenvalues over the complex numbers, counted with algebraic multiplicity, be λ₁,…,λₙ.',
        'The characteristic polynomial is p(λ) = det(λI − A).',
        'Its roots are the eigenvalues, so p(λ) = ∏ᵢ₌₁ⁿ(λ − λᵢ), with the polynomial monic.',
        'Set λ = 0: det(−A) = ∏ᵢ₌₁ⁿ(−λᵢ).',
        'Using det(−A) = (−1)ⁿdet(A), cancel the common factor (−1)ⁿ.'
      ],
      conclusion: 'det(A) = ∏ᵢ₌₁ⁿ λᵢ, with eigenvalues counted according to algebraic multiplicity.',
      validityConditions: ['A is a square matrix over a field where its characteristic polynomial splits; over ℂ this always holds.', 'Eigenvalues are counted with algebraic multiplicity.'],
      examTracks: ['jee_advanced', 'ai_ml_foundations', 'stem_olympiad']
    }
  ],
  'concept-work-energy-theorem': [
    {
      id: 'derivation-work-energy-from-newton',
      title: 'Work–Energy Theorem from Newton’s Second Law',
      kind: 'derivation',
      prerequisites: ['Newton’s second law', 'Work by a force', 'Kinematic identity'],
      steps: [
        'For a particle of constant mass, Newton’s second law along its instantaneous direction of motion is F_net = ma.',
        'Use a = dv/dt and v = ds/dt to write a = v(dv/ds) wherever the path parameter is regular.',
        'Multiply F_net = mv(dv/ds) by ds: F_net ds = mv dv.',
        'Integrate between the initial and final states: ∫F_net ds = ∫m v dv.',
        'The left side is net work; the right side is (1/2)m(v₂² − v₁²).'
      ],
      conclusion: 'W_net = ΔK = (1/2)mv₂² − (1/2)mv₁² for constant mass in the non-relativistic regime.',
      validityConditions: ['Mass is constant.', 'Classical, non-relativistic mechanics applies.', 'Net work is evaluated along the actual path.'],
      examTracks: ['jee_main', 'jee_advanced', 'neet', 'iapt_exams', 'ipho', 'stem_olympiad']
    }
  ],
  'concept-impulse-momentum': [
    {
      id: 'derivation-impulse-momentum',
      title: 'Impulse as the change in momentum',
      kind: 'derivation',
      prerequisites: ['Newton’s second law in momentum form', 'Definite integration'],
      steps: [
        'Start from the general form of Newton’s second law: F⃗_net = d p⃗/dt.',
        'Rearrange over a short time interval: F⃗_net dt = d p⃗.',
        'Integrate both sides from t₁ to t₂.',
        'The time integral of net force is the impulse J⃗; the momentum integral is p⃗₂ − p⃗₁.',
        'Therefore the impulse equals the change in momentum, including its direction.'
      ],
      conclusion: 'J⃗ = ∫ₜ₁ᵗ₂ F⃗_net dt = Δp⃗.',
      validityConditions: ['Use the net external force on the selected system.', 'The momentum form of Newton’s second law applies in an inertial frame.'],
      examTracks: ['jee_main', 'jee_advanced', 'neet', 'iapt_exams', 'ipho', 'stem_olympiad']
    }
  ]
};
