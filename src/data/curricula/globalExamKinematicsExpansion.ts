import type { ChapterAddition } from './curriculumExpansion';

/**
 * Kinematics content tranche. These are authored teaching concepts, not claims
 * that the full syllabus for any mapped exam has been completed.
 */
export const GLOBAL_EXAM_KINEMATICS_EXPANSION: ChapterAddition[] = [
  {
    subjectId: 'physics',
    chapterId: 'physics-ch-kinematics-core',
    examTracks: ['jee_main', 'jee_advanced', 'neet', 'nsejs', 'iapt_exams', 'ipho', 'stem_olympiad'],
    newChapter: {
      id: 'physics-ch-kinematics-core',
      title: 'Kinematics: Motion in One and Two Dimensions',
      sequenceOrder: 17,
      description: 'Position, displacement, velocity, acceleration, motion graphs and constant-acceleration models.'
    },
    topics: [
      {
        id: 'physics-topic-motion-variables',
        title: 'Position, Displacement, Velocity & Acceleration',
        description: 'Describe motion using vectors, derivatives and finite changes over time.',
        estimatedHours: 5,
        subtopics: [{
          id: 'physics-sub-motion-variables',
          title: 'Fundamental Kinematic Quantities',
          description: 'Coordinate choice, displacement, speed, velocity and acceleration.',
          concepts: [
            {
              id: 'concept-position-displacement',
              examTracks: ['jee_main', 'jee_advanced', 'neet', 'nsejs', 'iapt_exams', 'ipho', 'stem_olympiad'],
              title: 'Position, Distance & Displacement',
              summary: 'Position locates an object; distance is path length, while displacement is the directed change in position.',
              difficulty: 'easy',
              estimatedMinutes: 12,
              xpReward: 20,
              formalDefinition: 'In a chosen reference frame, position is a vector r(t). Displacement over an interval is Δr = r(t₂) − r(t₁). Distance travelled is the non-negative length of the actual path and is generally greater than or equal to the magnitude of displacement.',
              intuitiveExplanation: 'A route describes how far you travel; displacement compares only the start and finish. Returning to the starting point gives zero displacement even though the distance travelled is positive.',
              keyFormulas: [
                { label: 'Displacement', latex: '\\Delta \\vec r=\\vec r_2-\\vec r_1', explanation: 'Final position vector minus initial position vector.' },
                { label: 'One-dimensional displacement', latex: '\\Delta x=x_2-x_1', explanation: 'The sign indicates direction along the chosen axis.' },
                { label: 'Distance-displacement relation', latex: 's\\geq |\\Delta x|', explanation: 'Equality holds for motion without a reversal along a straight line.' }
              ],
              keyObservations: [
                'Distance is a scalar; displacement is a vector.',
                'Displacement depends only on endpoints, while distance depends on the path.',
                'For a closed trip, displacement is zero but distance is usually non-zero.',
                'Changing the positive axis reverses the sign of displacement but not distance.'
              ],
              workedExamples: [{
                id: 'we-position-displacement-01',
                title: 'A round trip on a straight road',
                problemStatement: 'A student walks 120 m east and then 50 m west. Find the total distance and displacement.',
                difficulty: 'easy',
                stepByStepSolution: ['Choose east as positive.', 'Distance is the sum of path lengths: 120 + 50 = 170 m.', 'Displacement is the signed change: +120 − 50 = +70 m.', 'The positive sign means the final position is east of the start.'],
                finalAnswer: 'Distance = 170 m; displacement = 70 m east.',
                keyTakeaway: 'Add path lengths for distance; use signed position changes for displacement.'
              }],
              commonPitfalls: [{
                id: 'cp-position-displacement-01',
                trapTitle: 'Treating distance and displacement as interchangeable',
                flawedReasoning: 'The student walked 170 m, so the displacement is 170 m.',
                correctConcept: 'The westward part partly cancels the earlier eastward displacement, leaving 70 m east.',
                counterExample: 'A complete lap around a track has positive distance but zero displacement.'
              }],
              prerequisites: [],
              relatedConcepts: [{ id: 'concept-average-instantaneous-velocity',
              examTracks: ['jee_main', 'jee_advanced', 'neet', 'nsejs', 'iapt_exams', 'ipho', 'stem_olympiad'], title: 'Average & Instantaneous Velocity', subjectId: 'physics' }],
              miniCheckQuestion: {
                prompt: 'A runner completes one full lap and returns to the start. Which statement is correct?',
                options: ['Distance is zero and displacement is non-zero', 'Distance is non-zero and displacement is zero', 'Both are zero', 'Both must be equal'],
                correctIndex: 1,
                explanation: 'The path has non-zero length, but the final and initial positions coincide.'
              }
            },
            {
              id: 'concept-average-instantaneous-velocity',
              title: 'Average & Instantaneous Velocity',
              summary: 'Average velocity is displacement per time; instantaneous velocity is the time derivative of position.',
              difficulty: 'medium',
              estimatedMinutes: 16,
              xpReward: 30,
              formalDefinition: 'For motion from t₁ to t₂, average velocity is v_avg = Δr/Δt. Instantaneous velocity is v(t) = dr/dt, the limit of displacement divided by elapsed time as the interval tends to zero. Average speed instead equals total distance divided by elapsed time.',
              intuitiveExplanation: 'Average velocity describes the overall directed change during a time interval. Instantaneous velocity describes the direction and rate of motion at one instant, like a speedometer reading supplemented with direction.',
              keyFormulas: [
                { label: 'Average velocity', latex: '\\vec v_{avg}=\\frac{\\Delta\\vec r}{\\Delta t}', explanation: 'Displacement divided by the positive elapsed time.' },
                { label: 'Instantaneous velocity', latex: '\\vec v=\\frac{d\\vec r}{dt}', explanation: 'Derivative of position with respect to time.' },
                { label: 'Average speed', latex: '\\text{average speed}=\\frac{\\text{total distance}}{\\Delta t}', explanation: 'A scalar and not generally equal to the magnitude of average velocity.' }
              ],
              keyObservations: [
                'The direction of instantaneous velocity is tangent to the trajectory.',
                'Average velocity can be zero even when the object moves during the interval.',
                'The magnitude of average velocity cannot exceed average speed.',
                'A position-time graph has slope equal to velocity; the tangent slope gives instantaneous velocity.'
              ],
              workedExamples: [{
                id: 'we-average-velocity-01',
                title: 'Average velocity with a reversal',
                problemStatement: 'A particle moves from x = 2 m to x = 14 m in 4 s, then to x = 8 m in the next 2 s. Find average velocity and average speed for the full 6 s.',
                difficulty: 'medium',
                stepByStepSolution: ['Net displacement is 8 − 2 = 6 m.', 'Average velocity is 6/6 = 1 m s⁻¹ in the positive x direction.', 'Total distance is |14 − 2| + |8 − 14| = 12 + 6 = 18 m.', 'Average speed is 18/6 = 3 m s⁻¹.'],
                finalAnswer: 'Average velocity = +1 m s⁻¹; average speed = 3 m s⁻¹.',
                keyTakeaway: 'Use net displacement for average velocity and total path length for average speed.'
              }],
              commonPitfalls: [{
                id: 'cp-average-velocity-01',
                trapTitle: 'Averaging the listed speeds without considering time and direction',
                flawedReasoning: 'Average velocity is the arithmetic mean of the speeds in each part.',
                correctConcept: 'Average velocity is total displacement divided by total elapsed time; directions and interval durations matter.',
                counterExample: 'Equal travel times at +10 m s⁻¹ and −10 m s⁻¹ give zero average velocity, not 10 m s⁻¹.'
              }],
              prerequisites: [{ id: 'concept-position-displacement', title: 'Position, Distance & Displacement', subjectId: 'physics' }],
              relatedConcepts: [{ id: 'concept-instantaneous-acceleration',
              examTracks: ['jee_main', 'jee_advanced', 'neet', 'nsejs', 'iapt_exams', 'ipho', 'stem_olympiad'], title: 'Instantaneous Acceleration', subjectId: 'physics' }],
              miniCheckQuestion: {
                prompt: 'Which quantity is the slope of a position-time graph?',
                options: ['Acceleration', 'Velocity', 'Displacement', 'Distance'],
                correctIndex: 1,
                explanation: 'The slope is change in position divided by change in time; its limiting value is instantaneous velocity.'
              }
            },
            {
              id: 'concept-instantaneous-acceleration',
              title: 'Average & Instantaneous Acceleration',
              summary: 'Acceleration measures the rate of change of velocity, including changes in speed or direction.',
              difficulty: 'medium',
              estimatedMinutes: 15,
              xpReward: 30,
              formalDefinition: 'Average acceleration is a_avg = Δv/Δt. Instantaneous acceleration is a(t) = dv/dt = d²r/dt². It is a vector and may be non-zero even when speed is constant if the direction of velocity changes.',
              intuitiveExplanation: 'Acceleration is not simply speeding up. Slowing down and turning both involve a change in velocity, so both can involve acceleration.',
              keyFormulas: [
                { label: 'Average acceleration', latex: '\\vec a_{avg}=\\frac{\\vec v_2-\\vec v_1}{t_2-t_1}', explanation: 'Velocity change divided by elapsed time.' },
                { label: 'Instantaneous acceleration', latex: '\\vec a=\\frac{d\\vec v}{dt}=\\frac{d^2\\vec r}{dt^2}', explanation: 'Time derivative of velocity, or second derivative of position.' },
                { label: 'Tangential acceleration', latex: 'a_t=\\frac{dv}{dt}', explanation: 'Measures the rate of change of speed along the path.' }
              ],
              keyObservations: [
                'Acceleration points in the direction of velocity change, not necessarily in the direction of velocity.',
                'Velocity and acceleration in opposite directions imply decreasing speed at that instant.',
                'Uniform circular motion has changing velocity direction and therefore non-zero acceleration.',
                'A velocity-time graph slope gives acceleration.'
              ],
              workedExamples: [{
                id: 'we-acceleration-01',
                title: 'Acceleration during reversal',
                problemStatement: 'A car’s velocity changes from +8 m s⁻¹ to −4 m s⁻¹ in 3 s. Find its average acceleration.',
                difficulty: 'easy_medium',
                stepByStepSolution: ['Take the initial positive direction as +x.', 'The velocity change is −4 − (+8) = −12 m s⁻¹.', 'Divide by the elapsed time: a_avg = −12/3 = −4 m s⁻².', 'The negative sign indicates acceleration along the negative x direction.'],
                finalAnswer: '−4 m s⁻².',
                keyTakeaway: 'Use signed velocities; reversal must be represented by a sign change.'
              }],
              commonPitfalls: [{
                id: 'cp-acceleration-01',
                trapTitle: 'Assuming acceleration always points along motion',
                flawedReasoning: 'A moving car must have acceleration in its direction of travel.',
                correctConcept: 'Acceleration can oppose velocity during slowing, or be perpendicular to velocity during ideal circular motion.',
                counterExample: 'A car braking while moving east has westward acceleration.'
              }],
              prerequisites: [{ id: 'concept-average-instantaneous-velocity', title: 'Average & Instantaneous Velocity', subjectId: 'physics' }],
              relatedConcepts: [{ id: 'concept-kinematics-constant-acceleration',
              examTracks: ['jee_main', 'jee_advanced', 'neet', 'nsejs', 'iapt_exams', 'ipho', 'stem_olympiad'], title: 'Equations of Motion with Constant Acceleration', subjectId: 'physics' }],
              miniCheckQuestion: {
                prompt: 'A particle moves at constant speed around a circle. Is its acceleration zero?',
                options: ['Yes, because speed is constant', 'No, because velocity direction changes', 'Yes, because displacement is zero', 'Only at the top of the circle'],
                correctIndex: 1,
                explanation: 'Velocity is a vector. Its direction changes continuously, so its time derivative is non-zero.'
              }
            }
          ]
        }]
      },
      {
        id: 'physics-topic-constant-acceleration',
        title: 'One-Dimensional Motion with Constant Acceleration',
        description: 'Derive and apply the standard kinematic equations and interpret motion graphs.',
        estimatedHours: 6,
        subtopics: [{
          id: 'physics-sub-constant-acceleration',
          title: 'Kinematic Equations & Graphs',
          description: 'Uniform acceleration, displacement, velocity-time and position-time representations.',
          concepts: [{
            id: 'concept-kinematics-constant-acceleration',
            title: 'Equations of Motion with Constant Acceleration',
            summary: 'For constant acceleration in one dimension, velocity and position follow quadratic time relations.',
            difficulty: 'medium',
            estimatedMinutes: 22,
            xpReward: 40,
            formalDefinition: 'For one-dimensional motion with constant acceleration a, initial velocity u at t = 0, and displacement s from the initial position, v = u + at, s = ut + ½at², and v² = u² + 2as. These equations assume acceleration remains constant over the interval.',
            intuitiveExplanation: 'Constant acceleration changes velocity by equal amounts in equal time intervals. Consequently, velocity varies linearly with time and displacement varies quadratically with time.',
            keyFormulas: [
              { label: 'Velocity-time relation', latex: 'v=u+at', explanation: 'Velocity after time t for constant acceleration.' },
              { label: 'Displacement-time relation', latex: 's=ut+\\frac12at^2', explanation: 'Displacement after time t from the initial position.' },
              { label: 'Velocity-displacement relation', latex: 'v^2=u^2+2as', explanation: 'Eliminates time for constant acceleration.' },
              { label: 'Average velocity under constant acceleration', latex: 's=\\frac{u+v}{2}t', explanation: 'The mean of initial and final velocities multiplied by time.' }
            ],
            keyObservations: [
              'Choose a positive axis and retain signs for u, v, a and s consistently.',
              'The equations are not valid for arbitrary time-varying acceleration without suitable interval treatment.',
              'At a turning point, velocity is zero momentarily; acceleration need not be zero.',
              'The area under a velocity-time graph is signed displacement; the slope is acceleration.'
            ],
            workedExamples: [{
              id: 'we-constant-acceleration-01',
              title: 'Finding stopping distance',
              problemStatement: 'A vehicle moving at 20 m s⁻¹ slows uniformly at 4 m s⁻². Find the time and distance needed to stop.',
              difficulty: 'medium',
              stepByStepSolution: ['Take the initial direction as positive: u = 20 m s⁻¹, v = 0 and a = −4 m s⁻².', 'From v = u + at, 0 = 20 − 4t, so t = 5 s.', 'Use v² = u² + 2as: 0 = 400 − 8s.', 'Therefore s = 50 m.'],
              finalAnswer: 'Stopping time = 5 s; stopping distance = 50 m.',
              keyTakeaway: 'Braking acceleration is negative when the initial direction is chosen positive.'
            }],
            commonPitfalls: [{
              id: 'cp-constant-acceleration-01',
              trapTitle: 'Using constant-acceleration equations when acceleration varies',
              flawedReasoning: 'Any motion problem can be solved with v = u + at using one average acceleration.',
              correctConcept: 'The standard equations require constant acceleration over the interval; variable acceleration generally requires calculus or piecewise analysis.',
              counterExample: 'For a(t) = 2t, acceleration changes with time and velocity is not linear in t.'
            }],
            prerequisites: [
              { id: 'concept-average-instantaneous-velocity', title: 'Average & Instantaneous Velocity', subjectId: 'physics' },
              { id: 'concept-instantaneous-acceleration', title: 'Average & Instantaneous Acceleration', subjectId: 'physics' }
            ],
            relatedConcepts: [{ id: 'concept-position-displacement', title: 'Position, Distance & Displacement', subjectId: 'physics' }],
            miniCheckQuestion: {
              prompt: 'A particle is momentarily at rest at its highest point during vertical motion. Which statement is correct (neglect air resistance)?',
              options: ['Velocity and acceleration are both zero', 'Velocity is zero but acceleration is downward', 'Acceleration is zero but velocity is upward', 'Both are upward'],
              correctIndex: 1,
              explanation: 'At the highest point velocity is momentarily zero, but gravitational acceleration remains downward.'
            }
          }]
        }]
      }
    ]
  }
];
