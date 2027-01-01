import type { ChapterAddition } from './curriculumExpansion';
import type { ConceptDetail, DifficultyLevel } from '../../types/curriculum';

// This additive pass closes explicit JEE Advanced syllabus gaps and strengthens
// senior-secondary chemistry coverage. IAPT/NSEC is mapped only to the stated
// senior-secondary level; no unsupported claim of complete IChO syllabus parity.
const MAIN_TRACKS: ConceptDetail['examTracks'] = ['jee_main', 'jee_advanced', 'neet'];
const SENIOR_TRACKS: ConceptDetail['examTracks'] = [...MAIN_TRACKS, 'iapt_exams'];

type Seed = Omit<ConceptDetail, 'subjectId' | 'chapterId' | 'topicId' | 'subtopicId'>;

function c(
  id: string, title: string, summary: string, theory: string, intuition: string,
  example: string, steps: string[], answer: string,
  prompt: string, options: string[], correctIndex: number, explanation: string,
  formulas: Array<{ label: string; latex: string; explanation: string }> = [],
  difficulty: DifficultyLevel = 'medium',
  examTracks: ConceptDetail['examTracks'] = SENIOR_TRACKS
): Seed {
  return {
    id, title, summary, difficulty, estimatedMinutes: 20, xpReward: 35, examTracks,
    formalDefinition: theory, intuitiveExplanation: intuition, keyFormulas: formulas,
    keyObservations: [
      'Write the governing model and its assumptions before substituting values.',
      'Track units and distinguish intensive properties from extensive properties.',
      'Check whether the stated conditions match the approximation being used.'
    ],
    workedExamples: [{
      id: 'we-' + id, title: title + ' — worked example', problemStatement: example,
      difficulty, stepByStepSolution: steps, finalAnswer: answer,
      keyTakeaway: 'State the model, substitute consistently, and verify the result physically.'
    }],
    commonPitfalls: [{
      id: 'cp-' + id, trapTitle: 'Using a shortcut outside its assumptions',
      flawedReasoning: 'Apply the familiar equation without checking the physical conditions.',
      correctConcept: 'Identify the assumptions and choose the relation that matches the system.',
      counterExample: 'A real gas at high pressure can deviate substantially from the ideal-gas model.'
    }],
    prerequisites: [], relatedConcepts: [],
    miniCheckQuestion: { prompt, options, correctIndex, explanation }
  };
}

function add(
  chapterId: string, chapterTitle: string, sequenceOrder: number, chapterDescription: string,
  topicId: string, topicTitle: string, topicDescription: string, concepts: Seed[],
  examTracks: ConceptDetail['examTracks'] = SENIOR_TRACKS
): ChapterAddition {
  return {
    subjectId: 'chemistry', chapterId, examTracks,
    newChapter: { id: chapterId, title: chapterTitle, sequenceOrder, description: chapterDescription },
    topics: [{
      id: topicId, title: topicTitle, description: topicDescription, estimatedHours: 7,
      subtopics: [{ id: topicId + '-sub', title: topicTitle, description: topicDescription, concepts }]
    }]
  };
}

/** LearnCo-authored syllabus additions. These are practice concepts, not PYQs. */
export const GLOBAL_EXAM_CHEMISTRY_SYLLABUS_GAPS: ChapterAddition[] = [
  add('chem-ch-states-matter', 'States of Matter: Gases and Liquids', 42,
    'Gas laws, kinetic theory, real-gas deviations, intermolecular forces and liquid properties.',
    'chem-topic-gases-liquids', 'Gas Laws, Kinetic Theory and Liquid Properties',
    'Connect macroscopic gas behaviour with molecular motion and intermolecular interactions.', [
      c('chem-gap-ideal-gas-mixtures', 'Ideal Gas Equation, Mixtures and Partial Pressures',
        'Use the ideal-gas equation and Dalton law for gas mixtures.',
        'For an ideal gas, PV=nRT. In a mixture of non-reacting ideal gases, Dalton’s law gives P_total=Σp_i and p_i=x_iP_total, where x_i=n_i/n_total. The model assumes negligible molecular volume and negligible intermolecular forces.',
        'Each ideal-gas component contributes pressure as if it alone occupied the container at the same temperature.',
        'A 2 mol gas A and 3 mol gas B form an ideal mixture at total pressure 5 bar. Find p_A.',
        ['Find mole fraction x_A=2/(2+3)=0.4.','Use p_A=x_AP_total.','p_A=0.4×5=2 bar.'],
        '2 bar.',
        'A mixture contains 1 mol He and 3 mol Ne at total pressure 8 bar. What is the partial pressure of He?',
        ['1 bar','2 bar','4 bar','6 bar'], 1,
        'x_He=1/4, so p_He=(1/4)×8=2 bar.',
        [{label:'Ideal gas',latex:'PV=nRT',explanation:'Equation of state for an ideal gas.'},{label:'Dalton law',latex:'p_i=x_iP_{\\mathrm{total}}',explanation:'Partial pressure from mole fraction.'}]),
      c('chem-gap-real-gases-van-der-waals', 'Real Gases and van der Waals Equation',
        'Explain non-ideal behaviour and use the corrected equation of state.',
        'Real gases deviate from PV=nRT because molecules occupy finite volume and attract one another. For n moles, (P+an²/V²)(V−nb)=nRT. Parameter a corrects attractive effects and b corrects excluded volume. The compressibility factor Z=PV/(nRT) measures deviation from ideality.',
        'Attraction lowers measured pressure relative to the ideal model; finite molecular size reduces the free volume available.',
        'State what happens to Z for an ideal gas.',
        ['For an ideal gas, PV=nRT.','Substitute into Z=PV/(nRT).','Therefore Z=1.'],
        'Z=1.',
        'For an ideal gas, the compressibility factor is:',
        ['0','1','Greater than 1 always','Less than 0'], 1,
        'The ideal-gas equation gives Z=1.',
        [{label:'van der Waals equation',latex:'\\left(P+\\frac{an^2}{V^2}\\right)(V-nb)=nRT',explanation:'Corrected equation for n moles.'},{label:'Compressibility factor',latex:'Z=\\frac{PV}{nRT}',explanation:'Z=1 for an ideal gas.'}], 'medium_hard'),
      c('chem-gap-kinetic-theory-speeds', 'Kinetic Theory and Molecular Speed Distributions',
        'Relate molecular speed measures to temperature and molar mass.',
        'For an ideal gas, the mean translational kinetic energy per molecule is 3k_BT/2. The root-mean-square speed is u_rms=√(3RT/M), where M is molar mass in kg mol⁻¹. At the same temperature, lighter molecules have higher characteristic speeds.',
        'Temperature sets average translational kinetic energy; mass determines the speed needed to carry that energy.',
        'Compare u_rms of H₂ and O₂ at the same temperature.',
        ['Use u_rms∝1/√M at fixed T.','M(O₂)/M(H₂)=32/2=16.','The speed ratio H₂:O₂ is √16:1=4:1.'],
        'Hydrogen molecules have four times the rms speed.',
        'At the same temperature, the ratio u_rms(H₂):u_rms(O₂) is:',
        ['1:4','2:1','4:1','16:1'], 2,
        'The rms speed varies inversely as the square root of molar mass.',
        [{label:'Mean translational kinetic energy',latex:'\\overline{E_k}=\\frac{3}{2}k_BT',explanation:'Per molecule.'},{label:'RMS speed',latex:'u_{\\mathrm{rms}}=\\sqrt{\\frac{3RT}{M}}',explanation:'M must be in kg mol⁻¹.'}])
    ]),
  add('chem-ch-solid-state', 'Solid State and Crystal Structures', 43,
    'Crystalline lattices, unit cells, packing, density, radius relations and point defects.',
    'chem-topic-crystal-geometry', 'Unit Cells, Packing and Crystal Defects',
    'Calculate unit-cell properties and distinguish common crystal imperfections.', [
      c('chem-gap-unit-cell-density', 'Unit Cells, Coordination Number and Crystal Density',
        'Relate lattice geometry, formula units and density.',
        'A unit cell is the repeating structural unit of a crystal. For a cubic cell, density ρ=Z M/(N_A a³), where Z is the number of formula units per cell, M is molar mass and a is the edge length. Simple cubic, body-centred cubic and face-centred cubic cells have Z=1, 2 and 4 respectively.',
        'The density is mass of the contents of one unit cell divided by its geometric volume.',
        'An FCC metal has edge length a and atomic molar mass M. Write its density.',
        ['FCC has Z=4 atoms per unit cell.','Mass per cell is 4M/N_A.','Cell volume is a³, so ρ=4M/(N_Aa³).'],
        'ρ=4M/(N_Aa³).',
        'How many lattice points are effectively present in one conventional FCC unit cell?',
        ['1','2','4','8'], 2,
        'Eight corners contribute 1 atom and six face centres contribute 3, totalling 4.',
        [{label:'Crystal density',latex:'\\rho=\\frac{ZM}{N_Aa^3}',explanation:'For a cubic unit cell.'}]),
      c('chem-gap-packing-radius', 'Close Packing, Voids and Radius Relations',
        'Compare simple cubic, BCC, FCC and HCP packing arrangements.',
        'In close-packed structures, spheres occupy positions that maximise packing efficiency. FCC and HCP have coordination number 12 and packing efficiency about 74%. In BCC, atoms touch along the body diagonal, so √3a=4r. In FCC, atoms touch along the face diagonal, so √2a=4r.',
        'The contact direction differs by lattice: body diagonal for BCC and face diagonal for FCC.',
        'For a BCC cell of edge a, express atomic radius r.',
        ['Atoms touch along the body diagonal.','The body diagonal is √3a.','Four radii span this diagonal: 4r=√3a.'],
        'r=√3a/4.',
        'In an FCC unit cell, the nearest-neighbour contact occurs along the:',
        ['Cube edge','Face diagonal','Body diagonal','Any diagonal'], 1,
        'FCC atoms touch along the face diagonal.',
        [{label:'BCC radius relation',latex:'4r=\\sqrt{3}a',explanation:'Contact along the body diagonal.'},{label:'FCC radius relation',latex:'4r=\\sqrt{2}a',explanation:'Contact along the face diagonal.'}]),
      c('chem-gap-point-defects', 'Stoichiometric and Non-Stoichiometric Point Defects',
        'Distinguish vacancy, interstitial, Schottky and Frenkel defects.',
        'A vacancy defect leaves a lattice site empty; an interstitial defect places an extra particle in an interstitial site. A Schottky defect involves paired cation and anion vacancies and lowers density. A Frenkel defect involves an ion displaced from its normal site to an interstitial site and usually preserves density.',
        'Schottky removes particles from the crystal; Frenkel relocates a particle within it.',
        'Which defect is expected to preserve density more closely: Schottky or Frenkel?',
        ['Schottky','Frenkel','Both lower density equally','Neither is a point defect'],
        'Frenkel.',
        'A cation leaves its normal lattice site and occupies an interstitial site. Identify the defect.',
        ['Schottky','Frenkel','Metal excess','Metal deficiency'], 1,
        'A displaced ion in an interstitial position is a Frenkel defect.')
    ]),
  add('chem-ch-surface-chemistry', 'Surface Chemistry and Colloids', 44,
    'Adsorption, adsorption isotherms, catalysis, colloidal systems and emulsions.',
    'chem-topic-adsorption-colloids', 'Adsorption, Catalysis and Colloidal Dispersions',
    'Explain surface effects and classify colloids by dispersed phase and medium.', [
      c('chem-gap-adsorption-physisorption-chemisorption', 'Physisorption, Chemisorption and Adsorption Isotherms',
        'Compare physical and chemical adsorption and interpret qualitative isotherms.',
        'Adsorption is accumulation of a substance at a surface. Physisorption involves relatively weak intermolecular forces and is often reversible; chemisorption involves stronger chemical bonding and may be specific. Adsorption generally increases with surface area and depends on temperature, pressure or concentration.',
        'A surface offers sites where gas or solute particles can accumulate; stronger bonding changes the energy and reversibility.',
        'Which type of adsorption usually has a higher enthalpy magnitude and greater specificity?',
        ['Physisorption','Chemisorption','Both are always identical','Neither involves a surface'],
        'Chemisorption.',
        'Which process is generally more specific to the adsorbate and surface?',
        ['Physisorption','Chemisorption','Capillary condensation only','Bulk absorption'], 1,
        'Chemisorption involves chemical bond formation and is typically more specific.',
        [{label:'Freundlich isotherm (empirical)',latex:'\\frac{x}{m}=kP^{1/n}',explanation:'A limited-range empirical relation for gas adsorption.'}]),
      c('chem-gap-colloids-coagulation', 'Colloids, Tyndall Effect and Coagulation',
        'Classify colloids and explain optical and electrical properties.',
        'A colloid has dispersed particles intermediate in size between typical solutions and suspensions. Colloidal particles scatter light (Tyndall effect), exhibit Brownian motion and may carry surface charge. Coagulation is destabilisation and aggregation of colloidal particles; electrolyte ions can promote it.',
        'Small dispersed particles remain suspended because of motion and surface interactions, but charge screening can allow them to aggregate.',
        'Which phenomenon demonstrates scattering of light by colloidal particles?',
        ['Osmosis','Tyndall effect','Dialysis only','Electrolysis'],
        'Tyndall effect.',
        'The visible path of a light beam through a colloidal dispersion is due to:',
        ['Refraction only','Tyndall scattering','Radioactivity','Crystallisation'], 1,
        'Colloidal particles scatter incident light, making the path visible.')
    ]),
  add('chem-ch-hydrogen-sblock', 'Hydrogen and s-Block Elements', 45,
    'Hydrogen isotopes and hydrides; alkali and alkaline-earth trends and selected important compounds.',
    'chem-topic-hydrogen-sblock-chemistry', 'Hydrogen, Hydrides and s-Block Trends',
    'Compare hydride classes and explain periodic trends in Groups 1 and 2.', [
      c('chem-gap-hydrides-classification', 'Ionic, Covalent and Metallic Hydrides',
        'Classify hydrides by bonding and characteristic properties.',
        'Ionic hydrides are typically formed by highly electropositive metals and contain H⁻; covalent hydrides involve shared electron pairs; metallic or interstitial hydrides contain hydrogen in metal lattices. Their properties depend on the nature of the metal and bonding.',
        'Hydrogen can behave as hydride ion, covalently bonded hydrogen or interstitial hydrogen depending on its partner.',
        'Classify NaH by its dominant bonding type.',
        ['Sodium is highly electropositive.','NaH contains Na⁺ and H⁻ in an ionic lattice.','It is an ionic (saline) hydride.'],
        'Ionic (saline) hydride.',
        'Which is a typical saline hydride?',
        ['CH₄','NH₃','NaH','H₂O'], 2,
        'NaH is formed by an alkali metal and contains hydride ions.'),
      c('chem-gap-sblock-trends', 'Alkali and Alkaline-Earth Metal Trends',
        'Explain reactivity, hydration and anomalous behaviour down Groups 1 and 2.',
        'Group 1 atoms have valence configuration ns¹ and commonly form +1 ions; Group 2 atoms have ns² and commonly form +2 ions. Atomic size generally increases down a group while first ionisation enthalpy decreases. Lithium and beryllium show anomalous behaviour due to small size and high charge density.',
        'Larger atoms hold the outer electron less tightly, while small highly charged ions polarise neighbouring anions strongly.',
        'Why does lithium differ from heavier alkali metals in several compounds?',
        ['It has the largest radius','Its small size and high charge density','It has a filled valence shell','It has no s electron'],
        'Its small size and high charge density.',
        'The anomalous chemistry of Li and Be is mainly associated with:',
        ['Large atomic size','Small size and high charge density','Filled d orbitals','Radioactivity'], 1,
        'Small size and high charge density cause strong polarising power and distinctive behaviour.')
    ]),
  add('chem-ch-metallurgy-environment', 'Metallurgy, Qualitative Analysis and Environmental Chemistry', 46,
    'Thermodynamic principles of extraction, ores and refining, systematic ion analysis and environmental chemical cycles.',
    'chem-topic-extraction-analysis-environment', 'Extraction, Inorganic Analysis and Environmental Chemistry',
    'Apply thermodynamic reasoning to metal extraction and interpret selected qualitative tests.', [
      c('chem-gap-metallurgy-elligham', 'Ellingham Diagrams and Extraction Thermodynamics',
        'Use Gibbs-energy trends to reason about reduction of metal oxides.',
        'An Ellingham diagram plots standard Gibbs energy change for oxide formation against temperature. A reducing agent can reduce a metal oxide when the oxidation of the reducing agent is thermodynamically more favourable under the stated conditions. Actual extraction also depends on kinetics, phase equilibria and process constraints.',
        'A lower Gibbs-energy oxide-formation line indicates a more stable oxide at that temperature.',
        'What does a more negative standard Gibbs energy of oxide formation indicate?',
        ['Less stable oxide','Greater thermodynamic stability of the oxide','Zero reaction tendency','Higher electrical conductivity'],
        'Greater thermodynamic stability of the oxide.',
        'On an Ellingham diagram, the lower line at a given temperature generally represents:',
        ['The less stable oxide','The more stable oxide','The faster reaction only','The lower melting metal'], 1,
        'More negative ΔG° of formation corresponds to greater oxide stability.',
        [{label:'Gibbs energy',latex:'\\Delta G^\\circ=\\Delta H^\\circ-T\\Delta S^\\circ',explanation:'Temperature-dependent thermodynamic criterion.'}], 'medium_hard',
        ['jee_advanced','iapt_exams']),
      c('chem-gap-qualitative-ion-analysis', 'Qualitative Inorganic Analysis and Ionic Tests',
        'Interpret common confirmatory tests for selected anions and cations.',
        'Qualitative analysis identifies ions through characteristic reactions such as precipitation, complex formation and gas evolution. A valid inference requires suitable reagent conditions, control of interfering ions and a confirmatory observation; a single non-specific colour change is not sufficient proof.',
        'Analytical chemistry uses a sequence of selective tests to narrow down possible ions and then confirm identity.',
        'A sample releases a gas that turns limewater milky. Which gas is indicated?',
        ['O₂','CO₂','H₂','N₂'],
        'CO₂.',
        'A gas turns limewater milky due to formation of:',
        ['CaCO₃','CaCl₂','CaO','CaSO₄'], 0,
        'CO₂ reacts with limewater to form insoluble calcium carbonate.')
    ]),
  add('chem-ch-organic-aromatic-biomolecules', 'Aromatic Chemistry and Biomolecules', 47,
    'Aromaticity, electrophilic aromatic substitution, carbohydrates, amino acids, proteins and nucleic acids.',
    'chem-topic-aromatic-biomolecules', 'Aromatic Reactions and Biological Molecules',
    'Connect aromatic electron structure with representative biomolecular structure and bonding.', [
      c('chem-gap-aromaticity-huckel', 'Aromaticity and Hückel Rule',
        'Test cyclic conjugated systems for aromatic character.',
        'A planar, cyclic, fully conjugated π system is aromatic when it contains (4n+2) π electrons, where n is a non-negative integer. A comparable planar, cyclic, fully conjugated system with 4n π electrons is antiaromatic; non-planar or non-conjugated systems may be non-aromatic.',
        'Aromaticity is a delocalisation stabilisation that depends on geometry and electron count together.',
        'How many π electrons are present in benzene?',
        ['2','4','6','8'],
        '6.',
        'Benzene is aromatic because it has:',
        ['4 π electrons','6 π electrons in a planar conjugated ring','8 π electrons','No conjugation'], 1,
        'Benzene has six delocalised π electrons and satisfies 4n+2 with n=1.',
        [{label:'Hückel count',latex:'N_\\pi=4n+2',explanation:'For a planar, cyclic, fully conjugated aromatic system.'}]),
      c('chem-gap-electrophilic-aromatic-substitution', 'Electrophilic Aromatic Substitution',
        'Explain the general mechanism and directing effects in aromatic substitution.',
        'Electrophilic aromatic substitution proceeds by electrophile generation, attack of the aromatic π system to form a resonance-stabilised sigma complex, and deprotonation to restore aromaticity. Substituents influence both rate and orientation through inductive and resonance effects.',
        'The ring temporarily loses aromaticity during sigma-complex formation, then regains it when a proton is removed.',
        'What restores aromaticity in the final step of electrophilic aromatic substitution?',
        ['Addition of another electrophile','Loss of H⁺ from the sigma complex','Breaking the aromatic ring','Oxidation of the ring'],
        'Loss of H⁺ from the sigma complex.',
        'The final step of electrophilic aromatic substitution generally:',
        ['Restores aromaticity by deprotonation','Destroys all π bonds permanently','Forms a carbocation on the side chain','Removes the substituent'], 0,
        'Deprotonation reforms the aromatic π system.'),
      c('chem-gap-biomolecule-structure', 'Carbohydrates, Amino Acids and Nucleic Acids',
        'Recognise the structural building blocks and linkages in major biomolecules.',
        'Monosaccharides are polyhydroxy aldehydes or ketones that cannot be hydrolysed into simpler carbohydrates. Amino acids contain amino and carboxyl groups; peptide bonds link amino-acid residues. Nucleic acids are polymers of nucleotides, each containing a nitrogenous base, pentose sugar and phosphate group.',
        'Biological polymers are assembled from smaller units through characteristic covalent linkages.',
        'Which three components make up a nucleotide?',
        ['Amino acid, fatty acid, glycerol','Base, pentose sugar, phosphate','Glucose, fructose, sucrose','Glycerol, phosphate, peptide'],
        'Nitrogenous base, pentose sugar and phosphate.',
        'A nucleotide contains:',
        ['A nitrogenous base, pentose sugar and phosphate','Only a nitrogenous base','Two amino acids and water','A fatty acid and glycerol'], 0,
        'The three components are base, pentose sugar and phosphate.')
    ])
];

export const CHEMISTRY_SYLLABUS_REFERENCES = [
  { exam: 'JEE Main 2027', status: 'official_current', url: 'https://examination.nta.gov.in/uploads/20261024683680768_876c0cad4e.pdf', note: 'NTA syllabus document published for the 2027 cycle.' },
  { exam: 'JEE Advanced 2027', status: '2027_syllabus_pending', url: 'https://jeeadv.ac.in/syllabus.html', note: 'The official 2027 syllabus page currently says it will be updated; use the 2026 syllabus as the interim reference, not as a claimed 2027 release.' },
  { exam: 'JEE Advanced 2026', status: 'official_previous_cycle_reference', url: 'https://jeeadv.ac.in/documents/IBEnglish_2026.pdf', note: 'Official 2026 Annexure-I chemistry syllabus.' },
  { exam: 'NEET UG 2027', status: '2027_syllabus_pending', url: 'https://neet.nta.nic.in/', note: 'Use the latest NMC-notified NEET syllabus until a separate 2027 notice is issued.' },
  { exam: 'NSEC 2026-27', status: 'official_cycle_reference', url: 'https://iapt.org.in/wp-content/uploads/NSE-2026-Booklet.pdf', note: 'IAPT states senior NSE science syllabus is up to Class XII CBSE; this is not a detailed chapter-by-chapter IChO syllabus.' }
];
