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
  'concept-average-instantaneous-velocity': [
    {
      id: 'derivation-average-velocity-from-position',
      title: 'Instantaneous velocity as the derivative of position',
      kind: 'derivation',
      prerequisites: ['Position function', 'Limit of a difference quotient'],
      steps: [
        'Let the particle have position x(t) at time t.',
        'Over a small time interval Δt, its average velocity is [x(t+Δt)−x(t)]/Δt.',
        'Take the limit as Δt approaches zero, provided the limit exists.',
        'By the definition of the derivative, the limiting ratio is dx/dt.',
      ],
      conclusion: 'The instantaneous velocity is v(t)=dx/dt; in vector form, v⃗(t)=dr⃗/dt.',
      validityConditions: ['The position function is differentiable at the time considered.', 'The reference frame and coordinate convention are fixed.'],
      examTracks: ['jee_main', 'jee_advanced', 'neet', 'nsejs', 'iapt_exams', 'ipho', 'stem_olympiad']
    }
  ],
  'concept-instantaneous-acceleration': [
    {
      id: 'derivation-acceleration-second-derivative',
      title: 'Acceleration as the second derivative of position',
      kind: 'derivation',
      prerequisites: ['Position function', 'Instantaneous velocity', 'Differentiation'],
      steps: [
        'Instantaneous velocity is v⃗(t)=d r⃗/dt.',
        'Acceleration is defined as the time derivative of instantaneous velocity.',
        'Differentiate the velocity relation with respect to time.',
        'Obtain a⃗(t)=d v⃗/dt=d²r⃗/dt².',
      ],
      conclusion: 'Acceleration is the second time derivative of position, when the required derivatives exist.',
      validityConditions: ['The position function is twice differentiable at the time considered.', 'The relation is stated in a fixed inertial reference frame for Newtonian mechanics.'],
      examTracks: ['jee_main', 'jee_advanced', 'neet', 'nsejs', 'iapt_exams', 'ipho', 'stem_olympiad']
    }
  ],
  'concept-kinematics-constant-acceleration': [
    {
      id: 'derivation-velocity-time-uniform-acceleration',
      title: 'Velocity-time equation for constant acceleration',
      kind: 'derivation',
      prerequisites: ['Definition of acceleration', 'Definite integration'],
      steps: [
        'For constant acceleration a, write dv/dt=a.',
        'Separate variables: dv=a dt.',
        'Integrate from initial velocity u at t=0 to velocity v at time t.',
        'This gives v−u=at.',
      ],
      conclusion: 'For constant acceleration, v=u+at.',
      validityConditions: ['Acceleration is constant throughout the time interval.', 'The motion is described along one fixed axis, or component-wise in vector form.'],
      examTracks: ['jee_main', 'jee_advanced', 'neet', 'nsejs', 'iapt_exams', 'ipho', 'stem_olympiad']
    },
    {
      id: 'derivation-displacement-time-uniform-acceleration',
      title: 'Displacement-time equation for constant acceleration',
      kind: 'derivation',
      prerequisites: ['Velocity-time equation', 'Integration'],
      steps: [
        'Use v=dx/dt=u+at for constant acceleration.',
        'Rearrange to dx=(u+at)dt.',
        'Integrate from x(0)=x₀ to x(t), and from time 0 to t.',
        'The displacement s=x(t)−x₀ is ut+(1/2)at².',
      ],
      conclusion: 'For constant acceleration, s=ut+(1/2)at².',
      validityConditions: ['Acceleration is constant over the interval.', 'Initial velocity u is measured at t=0.'],
      examTracks: ['jee_main', 'jee_advanced', 'neet', 'nsejs', 'iapt_exams', 'ipho', 'stem_olympiad']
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
