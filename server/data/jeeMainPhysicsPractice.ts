import type { QuestionBankItem } from '../../src/types/curriculum';
import { JEE_MAIN_PHYSICS_GAPS } from '../../src/data/curricula/jeeMainPhysicsGaps';

/** LearnCo authored practice for the JEE Main gap lessons. Not previous-year questions. */
const seeds: [conceptId: string, n: number, question: string, options: string[], answer: string, explanation: string][] = [
  ["jm-least-count", 1, "A screw gauge has pitch 1 mm and 100 circular divisions. Its least count is:", ["0.01 mm", "0.1 mm", "0.001 mm", "1 mm"], "0.01 mm", "LC = pitch/divisions = 1/100 mm."],
  ["jm-least-count", 2, "Vernier calipers with LC 0.01 cm show main scale 3.2 cm and vernier coincidence 4, with zero error −0.02 cm. The length is:", ["3.22 cm", "3.26 cm", "3.24 cm", "3.20 cm"], "3.26 cm", "Observed 3.24 cm; subtracting −0.02 gives 3.26 cm."],
  ["jm-lab-mechanics-heat", 1, "A 256 Hz fork gives resonances at 32 cm and 99 cm in a closed tube. The speed of sound is about:", ["328 m/s", "320 m/s", "343 m/s", "507 m/s"], "343 m/s", "v = 2×256×(0.99−0.32) = 343 m/s."],
  ["jm-lab-mechanics-heat", 2, "100 g of water at 80 °C is mixed with 100 g of water at 20 °C, with no losses. The final temperature is:", ["40 °C", "60 °C", "100 °C", "50 °C"], "50 °C", "Equal masses and heat capacities give the mean."],
  ["jm-lab-electric-optic", 1, "In a metre bridge the balance is at 25 cm from X, and the other gap has 12 Ω. X equals:", ["4 Ω", "36 Ω", "3 Ω", "9 Ω"], "4 Ω", "X/12 = 25/75."],
  ["jm-lab-electric-optic", 2, "The parallax method locates an image when the pin and the image:", ["have the same height", "show no relative shift as the eye moves", "are both at the focus", "move in opposite directions"], "show no relative shift as the eye moves", "No parallax means they are at the same position."],
  ["jm-relative-velocity", 1, "Rain falls vertically at 4 m/s. A man walks at 3 m/s. The rain speed relative to him is:", ["7 m/s", "1 m/s", "5 m/s", "4 m/s"], "5 m/s", "Perpendicular components give √(16+9)."],
  ["jm-relative-velocity", 2, "Two trains approach each other at 30 m/s and 20 m/s. Their relative speed is:", ["10 m/s", "25 m/s", "600 m/s", "50 m/s"], "50 m/s", "Opposite velocities add in magnitude."],
  ["jm-equilibrium-banking", 1, "On a frictionless banked road with tan θ = 0.4, r = 100 m and g = 10 m/s², the ideal speed is:", ["20 m/s", "40 m/s", "10 m/s", "4 m/s"], "20 m/s", "v² = rg tanθ = 400."],
  ["jm-equilibrium-banking", 2, "Three concurrent forces keep a particle in equilibrium. Two are 3 N and 4 N at right angles. The third is:", ["7 N", "5 N", "1 N", "12 N"], "5 N", "It balances their resultant of 5 N."],
  ["jm-vertical-circle-collisions", 1, "For a string of length 0.4 m and g = 10 m/s², the minimum speed at the top is:", ["4 m/s", "√20 m/s", "2 m/s", "0"], "2 m/s", "v = √(gR) = 2 m/s."],
  ["jm-vertical-circle-collisions", 2, "A ball hits an identical resting ball elastically and obliquely. The angle between their final velocities is:", ["45°", "180°", "0°", "90°"], "90°", "Momentum and energy conservation give perpendicular velocities."],
  ["jm-rigid-equilibrium", 1, "A uniform metre rule pivoted at 50 cm has 2 N at 20 cm. A 3 N weight balances it at:", ["70 cm", "80 cm", "60 cm", "30 cm"], "70 cm", "2×30 = 3×20, so 20 cm beyond the pivot."],
  ["jm-rigid-equilibrium", 2, "For a rigid body in static equilibrium, which must hold?", ["Only net force is zero", "Net force and net torque are both zero", "Only net torque is zero", "All forces are concurrent and equal"], "Net force and net torque are both zero", "Both translation and rotation must be unaccelerated."],
  ["jm-elasticity", 1, "Stress of 2×10⁸ Pa produces strain 10⁻³. Young's modulus is:", ["2×10⁵ Pa", "5×10⁻¹² Pa", "2×10¹¹ Pa", "2×10⁸ Pa"], "2×10¹¹ Pa", "Y = stress/strain."],
  ["jm-elasticity", 2, "Elastic energy per unit volume for stress 4×10⁷ Pa and strain 2×10⁻⁴ is:", ["8000 J/m³", "2000 J/m³", "2×10¹¹ J/m³", "4000 J/m³"], "4000 J/m³", "u = ½ × stress × strain."],
  ["jm-viscosity", 1, "The Stokes drag on a sphere is proportional to:", ["radius and speed", "radius squared and speed", "radius and speed squared", "volume only"], "radius and speed", "F = 6πηrv."],
  ["jm-viscosity", 2, "As a liquid is heated, its viscosity usually:", ["increases", "decreases", "stays constant", "becomes infinite"], "decreases", "Thermal motion weakens intermolecular resistance to flow."],
  ["jm-surface-tension", 1, "The excess pressure in a soap bubble of radius 2 cm with T = 0.03 N/m is:", ["3 Pa", "1.5 Pa", "6 Pa", "12 Pa"], "6 Pa", "ΔP = 4T/R = 0.12/0.02."],
  ["jm-surface-tension", 2, "Water rises 4 cm in a capillary. In a tube of half the radius it rises:", ["2 cm", "4 cm", "16 cm", "8 cm"], "8 cm", "h is inversely proportional to r."],
  ["jm-zeroth-law", 1, "A is in thermal equilibrium with C, and so is B. Then A and B:", ["have the same temperature", "have the same internal energy", "contain equal heat", "have the same mass"], "have the same temperature", "This is the zeroth law."],
  ["jm-zeroth-law", 2, "27 °C on the Kelvin scale is approximately:", ["246 K", "300 K", "327 K", "273 K"], "300 K", "T = 27 + 273.15."],
  ["jm-equipartition", 1, "The value of γ for an ideal monatomic gas is:", ["7/5", "4/3", "5/3", "3/2"], "5/3", "f = 3, so γ = 1 + 2/3."],
  ["jm-equipartition", 2, "The internal energy of 2 mol of a rigid diatomic gas at temperature T is:", ["3RT", "(5/2)RT", "7RT", "5RT"], "5RT", "U = (f/2)nRT = (5/2)(2)RT."],
  ["jm-pipes-beats", 1, "An open pipe of length 0.5 m with v = 340 m/s has fundamental frequency:", ["340 Hz", "170 Hz", "680 Hz", "85 Hz"], "340 Hz", "f = v/2L."],
  ["jm-pipes-beats", 2, "A closed pipe has fundamental 120 Hz. Its first overtone is:", ["240 Hz", "360 Hz", "180 Hz", "480 Hz"], "360 Hz", "Only odd harmonics occur."],
  ["jm-gauss-applications", 1, "The electric field inside a uniformly charged thin spherical shell is:", ["σ/ε₀", "σ/2ε₀", "zero", "proportional to distance from centre"], "zero", "A Gaussian surface inside encloses no charge."],
  ["jm-gauss-applications", 2, "The field just outside a charged conductor with surface density σ is:", ["σ/2ε₀", "2σ/ε₀", "zero", "σ/ε₀"], "σ/ε₀", "All flux leaves through the outer face."],
  ["jm-mobility-temperature", 1, "With rising temperature, the resistance of a pure semiconductor:", ["decreases", "increases", "is unchanged", "becomes negative"], "decreases", "Carrier density rises."],
  ["jm-mobility-temperature", 2, "A metal wire has 20 Ω at 0 °C and 24 Ω at 50 °C. Its temperature coefficient is:", ["0.08 K⁻¹", "0.004 K⁻¹", "0.2 K⁻¹", "0.0033 K⁻¹"], "0.004 K⁻¹", "α = 4/(20×50)."],
  ["jm-cells-bridges", 1, "Three identical cells of 2 V and 0.6 Ω are in parallel. The combination has:", ["emf 6 V, resistance 1.8 Ω", "emf 2 V, resistance 1.8 Ω", "emf 2 V, resistance 0.2 Ω", "emf 6 V, resistance 0.2 Ω"], "emf 2 V, resistance 0.2 Ω", "Parallel identical cells keep emf and divide resistance."],
  ["jm-cells-bridges", 2, "A Wheatstone bridge with P = 10 Ω, Q = 20 Ω, R = 15 Ω is balanced. S equals:", ["7.5 Ω", "25 Ω", "45 Ω", "30 Ω"], "30 Ω", "P/Q = R/S."],
  ["jm-galvanometer", 1, "A galvanometer of 99 Ω reads 1 mA full scale. The shunt for a 100 mA ammeter is:", ["1 Ω", "99 Ω", "0.99 Ω", "9801 Ω"], "1 Ω", "S = IgG/(I − Ig) = 99/99."],
  ["jm-galvanometer", 2, "An ideal voltmeter has resistance that is:", ["zero", "infinite", "equal to the circuit resistance", "1 Ω"], "infinite", "It should draw no current."],
  ["jm-magnetic-materials", 1, "The susceptibility of a paramagnet at 300 K is χ. At 600 K it is about:", ["2χ", "χ", "χ/2", "χ/4"], "χ/2", "Curie's law: χ ∝ 1/T."],
  ["jm-magnetic-materials", 2, "A dipole of moment 2 A m² is perpendicular to a 0.5 T field. The torque is:", ["0", "4 N m", "0.25 N m", "1 N m"], "1 N m", "τ = mB sin90°."],
  ["jm-mutual-wattless", 1, "The average power drawn by a pure capacitor on AC is:", ["zero", "Vrms Irms", "half of Vrms Irms", "Irms squared times reactance"], "zero", "Voltage and current differ in phase by 90°."],
  ["jm-mutual-wattless", 2, "An emf of 10 V is induced when the primary current changes at 50 A/s. M is:", ["5 H", "0.2 H", "500 H", "2 H"], "0.2 H", "M = 10/50."],
  ["jm-mirrors-instruments", 1, "A telescope has fo = 100 cm and fe = 5 cm. In normal adjustment its magnification and length are:", ["20 and 95 cm", "500 and 105 cm", "20 and 105 cm", "1/20 and 100 cm"], "20 and 105 cm", "M = fo/fe and L = fo + fe."],
  ["jm-mirrors-instruments", 2, "The power of a lens of focal length −50 cm is:", ["+2 D", "−0.02 D", "−50 D", "−2 D"], "−2 D", "P = 1/(−0.5 m)."],
  ["jm-huygens-brewster", 1, "At Brewster's angle the reflected and refracted rays are at:", ["90°", "60°", "180°", "45°"], "90°", "This follows from tan ip = n."],
  ["jm-huygens-brewster", 2, "Which wave cannot be polarised?", ["Light", "Sound in air", "Radio waves", "X-rays"], "Sound in air", "Sound in air is longitudinal."],
  ["jm-hertz-lenard-rutherford", 1, "Increasing light intensity above threshold frequency increases:", ["the maximum kinetic energy", "the threshold frequency", "the photocurrent", "the work function"], "the photocurrent", "More photons eject more electrons."],
  ["jm-hertz-lenard-rutherford", 2, "Large-angle alpha scattering is caused by:", ["atomic electrons", "neutral atoms", "gravity", "the small positive nucleus"], "the small positive nucleus", "Only a concentrated charge gives a strong enough force."],
  ["jm-optoelectronic-diodes", 1, "A photodiode is normally operated in:", ["reverse bias", "forward bias", "no circuit", "breakdown only"], "reverse bias", "Light then changes the small reverse current noticeably."],
  ["jm-optoelectronic-diodes", 2, "An LED with band gap 3.1 eV emits at about (hc = 1240 eV nm):", ["620 nm", "400 nm", "310 nm", "3844 nm"], "400 nm", "λ = 1240/3.1."],
];

const locations = new Map(
  JEE_MAIN_PHYSICS_GAPS.flatMap((addition) =>
    addition.topics!.flatMap((topic) =>
      topic.subtopics.flatMap((subtopic) =>
        subtopic.concepts.map((concept) => [
          concept.id,
          { chapterId: addition.chapterId, topicId: topic.id, subtopicId: subtopic.id },
        ] as const),
      ),
    ),
  ),
);

export const JEE_MAIN_PHYSICS_PRACTICE: QuestionBankItem[] = seeds.map(
  ([conceptId, n, questionText, options, correctAnswer, explanation]) => ({
    id: `${conceptId}-practice-${n}`,
    ...locations.get(conceptId)!,
    conceptId,
    subjectId: 'physics',
    examTracks: ['jee_main'],
    difficulty: 'medium',
    questionType: 'single_choice',
    questionText,
    options,
    correctAnswer,
    explanation,
    stepByStepSolution: [explanation],
    hints: [],
    tags: ['physics', 'practice'],
    source: 'LearnCo authored practice; not a previous-year question',
    sourceType: 'learnco_authored',
    verificationStatus: 'ai_synthesized',
    version: 1,
  }),
);
