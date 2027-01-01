import type { ChapterAddition } from './curriculumExpansion';

/** Exam-aligned mechanics content tranche: authored concepts, not placeholders. */
export const GLOBAL_EXAM_PHYSICS_EXPANSION: ChapterAddition[] = [
  {
    subjectId: 'physics',
    chapterId: 'physics-ch-mechanics-core',
    examTracks: ['jee_main', 'jee_advanced', 'neet', 'nsejs', 'iapt_exams', 'ipho', 'stem_olympiad'],
    newChapter: {
      id: 'physics-ch-mechanics-core',
      title: 'Mechanics: Newtonian Dynamics, Work–Energy & Momentum',
      sequenceOrder: 18,
      description: 'A structured mechanics unit covering force models, Newton’s laws, work and energy, impulse and momentum, and uniform circular motion.'
    },
    topics: [
      {
        id: 'physics-topic-newton-laws',
        title: 'Newton’s Laws & Free-Body Analysis',
        description: 'Model interactions with force vectors and apply Newton’s laws to translational motion.',
        estimatedHours: 6,
        subtopics: [
          {
            id: 'physics-sub-newton-laws',
            title: 'Force, Inertia & Equations of Motion',
            description: 'Inertial frames, net force, action–reaction pairs and systematic free-body diagrams.',
            concepts: [
              {
                id: 'concept-newtons-first-law-inertia',
                title: 'Newton’s First Law, Inertia & Inertial Frames',
                summary: 'An object maintains its state of rest or uniform straight-line motion when the net external force is zero.',
                difficulty: 'easy_medium',
                estimatedMinutes: 12,
                xpReward: 25,
                formalDefinition: 'In an inertial reference frame, if the resultant external force on a body is zero, its velocity remains constant: ΣF⃗ = 0 ⇒ a⃗ = 0. Inertia is the resistance of a body to a change in its velocity; inertial mass quantifies this resistance.',
                intuitiveExplanation: 'Motion does not need a continuing force to keep going. A net force is needed to change velocity. Friction often hides this principle in everyday observations because it produces an opposing force.',
                keyFormulas: [
                  { label: 'Zero-resultant-force condition', latex: '\\sum \\vec F = \\vec 0 \\Rightarrow \\vec a = \\vec 0', explanation: 'The velocity vector is constant when the net force vanishes in an inertial frame.' },
                  { label: 'Inertial mass relation', latex: 'm = \\frac{|\\vec F_{net}|}{|\\vec a|}', explanation: 'For a given net force, greater mass means smaller acceleration.' }
                ],
                keyObservations: [
                  'A body can have non-zero velocity while its net force is zero.',
                  'A frame accelerating relative to an inertial frame is non-inertial; pseudo-forces may be introduced to use Newtonian equations in it.',
                  'Mass is a scalar measure of inertia; weight is the gravitational force and depends on the local gravitational field.'
                ],
                workedExamples: [{
                  id: 'we-newton-first-01',
                  title: 'Constant velocity on a smooth track',
                  problemStatement: 'A 2 kg cart moves east at 4 m s⁻¹ on a frictionless horizontal track. What is its acceleration if no horizontal force acts?',
                  difficulty: 'easy',
                  stepByStepSolution: ['The only stated horizontal resultant force is zero.', 'Apply Newton’s first law in the track’s inertial frame: ΣFₓ = maₓ = 0.', 'Since m is non-zero, aₓ = 0; the cart keeps its eastward velocity.'],
                  finalAnswer: '0 m s⁻²; velocity remains 4 m s⁻¹ east.',
                  keyTakeaway: 'Zero net force means zero acceleration, not necessarily zero velocity.'
                }],
                commonPitfalls: [{
                  id: 'cp-newton-first-01',
                  trapTitle: 'Assuming motion requires a forward net force',
                  flawedReasoning: 'The cart is moving east, so there must be a net force east.',
                  correctConcept: 'A net force is required to change velocity. Constant velocity is consistent with zero resultant force.',
                  counterExample: 'An ideal spacecraft coasting far from significant external forces can keep moving without a forward thrust.'
                }],
                prerequisites: [],
                relatedConcepts: [{ id: 'concept-newtons-second-law', title: 'Newton’s Second Law', subjectId: 'physics' }],
                miniCheckQuestion: {
                  prompt: 'A particle moves with constant velocity. What is the resultant force on it in an inertial frame?',
                  options: ['Zero', 'Constant and non-zero', 'Increasing with time', 'Always equal to its weight'],
                  correctIndex: 0,
                  explanation: 'Constant velocity means zero acceleration, so Newton’s second law gives zero resultant force.'
                }
              },
              {
                id: 'concept-newtons-second-law',
                title: 'Newton’s Second Law & Net-Force Dynamics',
                summary: 'The resultant external force determines the rate of change of momentum; for constant mass, ΣF⃗ = m a⃗.',
                difficulty: 'medium',
                estimatedMinutes: 18,
                xpReward: 35,
                formalDefinition: 'Newton’s second law states that the net external force equals the time rate of change of momentum: ΣF⃗ = d p⃗/dt. For constant mass, this becomes ΣF⃗ = m a⃗. The vector equation applies component-wise.',
                intuitiveExplanation: 'Acceleration points in the direction of the resultant force. Doubling the net force doubles acceleration for the same mass; doubling mass halves acceleration for the same force.',
                keyFormulas: [
                  { label: 'Momentum form', latex: '\\sum \\vec F = \\frac{d\\vec p}{dt}', explanation: 'General form, including situations where mass or momentum changes.' },
                  { label: 'Constant-mass form', latex: '\\sum \\vec F = m\\vec a', explanation: 'Standard form for a body of constant mass.' },
                  { label: 'Component equations', latex: '\\sum F_x=ma_x,\\quad \\sum F_y=ma_y,\\quad \\sum F_z=ma_z', explanation: 'Resolve all forces along chosen perpendicular axes.' }
                ],
                keyObservations: [
                  'Use the vector sum of all external forces, not one selected force.',
                  'A free-body diagram contains forces acting on the chosen body only.',
                  'Normal reaction and tension are constraint forces; their magnitudes are determined by the equations and constraints.'
                ],
                workedExamples: [{
                  id: 'we-newton-second-01',
                  title: 'Horizontal resultant force',
                  problemStatement: 'A 3 kg block is pulled horizontally by 14 N on a horizontal surface. A 5 N friction force acts opposite the pull. Find its acceleration.',
                  difficulty: 'easy_medium',
                  stepByStepSolution: ['Choose the pull direction as positive x.', 'The horizontal resultant is 14 − 5 = 9 N.', 'Apply ΣFₓ = maₓ: 9 = 3aₓ.', 'Solve for aₓ = 3 m s⁻² in the pull direction.'],
                  finalAnswer: '3 m s⁻² in the direction of the pull.',
                  keyTakeaway: 'Draw the force diagram first, then calculate the resultant before dividing by mass.'
                }],
                commonPitfalls: [{
                  id: 'cp-newton-second-01',
                  trapTitle: 'Using a single force instead of the resultant',
                  flawedReasoning: 'Acceleration is 14/3 because the applied force is 14 N.',
                  correctConcept: 'Friction is also external and must be included; the net horizontal force is 9 N.',
                  counterExample: 'If the opposing friction equalled 14 N, the acceleration would be zero rather than 14/3.'
                }],
                prerequisites: [{ id: 'concept-newtons-first-law-inertia', title: 'Newton’s First Law, Inertia & Inertial Frames', subjectId: 'physics' }],
                relatedConcepts: [],
                miniCheckQuestion: {
                  prompt: 'A constant 12 N resultant force acts on a 4 kg body. What is its acceleration?',
                  options: ['3 m s⁻²', '16 m s⁻²', '48 m s⁻²', '0.33 m s⁻²'],
                  correctIndex: 0,
                  explanation: 'a = F/m = 12/4 = 3 m s⁻².'
                }
              }
            ]
          }
        ]
      },
      {
        id: 'physics-topic-work-energy',
        title: 'Work, Energy & Power',
        description: 'Relate work done by forces to changes in kinetic energy and track mechanical energy transfers.',
        estimatedHours: 5,
        subtopics: [{
          id: 'physics-sub-work-energy',
          title: 'Work–Energy Theorem & Conservative Forces',
          description: 'Work by constant or variable forces, kinetic energy and conservation of mechanical energy.',
          concepts: [{
            id: 'concept-work-energy-theorem',
            title: 'Work–Energy Theorem',
            summary: 'The net work done on a particle equals its change in kinetic energy.',
            difficulty: 'medium',
            estimatedMinutes: 18,
            xpReward: 35,
            formalDefinition: 'For a particle of constant mass moving from state 1 to state 2, the total work done by the resultant force is W_net = K₂ − K₁ = ΔK, where K = ½mv².',
            intuitiveExplanation: 'A force transfers energy through displacement. Positive net work raises kinetic energy; negative net work lowers it. The theorem is independent of the path details once the net work is known.',
            keyFormulas: [
              { label: 'Work by a constant force', latex: 'W=\\vec F\\cdot\\vec s=Fs\\cos\\theta', explanation: 'Only the force component parallel to displacement contributes to work.' },
              { label: 'Kinetic energy', latex: 'K=\\frac12 mv^2', explanation: 'Translational kinetic energy for a non-relativistic particle.' },
              { label: 'Work–energy theorem', latex: 'W_{net}=\\Delta K=\\frac12 m(v_2^2-v_1^2)', explanation: 'Net work equals the change in kinetic energy.' }
            ],
            keyObservations: [
              'Work is positive when the force component is along displacement and negative when opposite.',
              'A force perpendicular to instantaneous displacement does no work.',
              'For variable forces, work is the line integral W = ∫ F⃗ · dr⃗.'
            ],
            workedExamples: [{
              id: 'we-work-energy-01',
              title: 'Speed after net work',
              problemStatement: 'A 2 kg object initially at rest receives 36 J of net work. Find its final speed.',
              difficulty: 'easy_medium',
              stepByStepSolution: ['Use W_net = K_f − K_i.', 'The initial kinetic energy is zero because the object starts from rest.', 'Thus 36 = ½(2)v² = v².', 'Taking the positive speed gives v = 6 m s⁻¹.'],
              finalAnswer: '6 m s⁻¹.',
              keyTakeaway: 'Use the work–energy theorem when net work is easier to calculate than acceleration over time.'
            }],
            commonPitfalls: [{
              id: 'cp-work-energy-01',
              trapTitle: 'Equating work by one force with net work',
              flawedReasoning: 'The applied force does 36 J, so the kinetic energy rises by 36 J even if friction also acts.',
              correctConcept: 'The theorem uses the sum of work by all forces. Work by friction or other forces must be included.',
              counterExample: 'If friction does −10 J while the applied force does +36 J, net work is +26 J.'
            }],
            prerequisites: [{ id: 'concept-newtons-second-law', title: 'Newton’s Second Law & Net-Force Dynamics', subjectId: 'physics' }],
            relatedConcepts: [],
            miniCheckQuestion: {
              prompt: 'A force is always perpendicular to a particle’s displacement. What work does it do?',
              options: ['Zero', 'Positive', 'Negative', 'Cannot be determined without mass'],
              correctIndex: 0,
              explanation: 'W = Fs cos 90° = 0.'
            }
          }]
        }]
      },
      {
        id: 'physics-topic-momentum',
        title: 'Linear Momentum & Impulse',
        description: 'Use momentum change and impulse to analyse interactions and isolated systems.',
        estimatedHours: 4,
        subtopics: [{
          id: 'physics-sub-momentum',
          title: 'Impulse and Conservation of Momentum',
          description: 'Momentum, impulse, external impulse and conservation in isolated systems.',
          concepts: [{
            id: 'concept-impulse-momentum',
            title: 'Impulse–Momentum Theorem & Conservation',
            summary: 'The impulse of the resultant force equals the change in momentum; total momentum is conserved when net external impulse is zero.',
            difficulty: 'medium',
            estimatedMinutes: 16,
            xpReward: 35,
            formalDefinition: 'Linear momentum is p⃗ = mv⃗. The impulse J⃗ = ∫F⃗_net dt = Δp⃗. For a system, total momentum remains constant if the net external impulse on the system is zero.',
            intuitiveExplanation: 'A force acting briefly can cause a substantial momentum change. During an interaction, internal forces occur in equal-and-opposite pairs, so they cancel in the system total; external impulse controls the total momentum change.',
            keyFormulas: [
              { label: 'Linear momentum', latex: '\\vec p=m\\vec v', explanation: 'Momentum is a vector in the direction of velocity.' },
              { label: 'Impulse', latex: '\\vec J=\\int_{t_1}^{t_2}\\vec F_{net}\\,dt=\\Delta\\vec p', explanation: 'Area under a force–time graph equals impulse.' },
              { label: 'Conservation condition', latex: '\\vec P_{initial}=\\vec P_{final}', explanation: 'Valid when net external impulse on the chosen system is zero.' }
            ],
            keyObservations: [
              'Momentum conservation is a vector statement and must be applied separately along each axis.',
              'Choose the system boundary before deciding whether momentum is conserved.',
              'A short collision can be analysed using impulse even when the detailed force variation is unknown.'
            ],
            workedExamples: [{
              id: 'we-impulse-momentum-01',
              title: 'Average force from momentum change',
              problemStatement: 'A 0.20 kg ball changes velocity from 5 m s⁻¹ east to 3 m s⁻¹ west in 0.10 s. Find the magnitude of the average resultant force.',
              difficulty: 'medium',
              stepByStepSolution: ['Choose east as positive: u = +5 m s⁻¹ and v = −3 m s⁻¹.', 'Change in momentum is m(v−u) = 0.20(−3−5) = −1.6 kg m s⁻¹.', 'Average force is Δp/Δt = −1.6/0.10 = −16 N.', 'The negative sign indicates west; the magnitude is 16 N.'],
              finalAnswer: '16 N.',
              keyTakeaway: 'Keep direction signs consistent when a body reverses its motion.'
            }],
            commonPitfalls: [{
              id: 'cp-impulse-01',
              trapTitle: 'Adding speeds instead of signed velocities',
              flawedReasoning: 'The velocity change is 5 + 3 = 8 m s⁻¹ east.',
              correctConcept: 'After reversal, the final velocity is negative in the chosen east-positive axis; Δv = −3 − 5 = −8 m s⁻¹.',
              counterExample: 'If the ball instead slowed to 3 m s⁻¹ east, Δv would be 3 − 5 = −2 m s⁻¹.'
            }],
            prerequisites: [{ id: 'concept-newtons-second-law', title: 'Newton’s Second Law & Net-Force Dynamics', subjectId: 'physics' }],
            relatedConcepts: [],
            miniCheckQuestion: {
              prompt: 'When is total linear momentum of a system conserved?',
              options: ['When net external impulse is zero', 'Whenever internal forces are zero', 'Only when all bodies are at rest', 'Only in perfectly elastic collisions'],
              correctIndex: 0,
              explanation: 'The system momentum changes by the net external impulse; zero external impulse means constant total momentum.'
            }
          }]
        }]
      }
    ]
  }
];
