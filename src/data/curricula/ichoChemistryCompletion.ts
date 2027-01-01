import type { ChapterAddition } from './curriculumExpansion';
import type { ConceptDetail, ExamTrackId } from '../../types/curriculum';
import { GLOBAL_EXAM_CHEMISTRY_CORE } from './globalExamChemistryCore';

const ICHO_TRACK: ExamTrackId[] = ['icho'];
type IchoSeed = Omit<ConceptDetail, 'subjectId' | 'chapterId' | 'topicId' | 'subtopicId' | 'examTracks'>;

function concept(
  id: string,
  title: string,
  summary: string,
  theory: string,
  intuition: string,
  example: string,
  steps: string[],
  answer: string,
  prompt: string,
  options: string[],
  correctIndex: number,
  explanation: string,
  formulas: Array<{label:string;latex:string;explanation:string}> = [],
  difficulty: ConceptDetail['difficulty'] = 'hard'
): IchoSeed {
  return {
    id, title, summary, difficulty, estimatedMinutes: 28, xpReward: 55,
    formalDefinition: theory,
    intuitiveExplanation: intuition,
    keyFormulas: formulas,
    keyObservations: [
      'State assumptions and the domain of validity before applying a model.',
      'Keep units consistent and report appropriate significant figures.',
      'Separate an observation from the chemical interpretation inferred from it.'
    ],
    workedExamples: [{
      id: 'we-' + id, title: title + ' — worked example',
      problemStatement: example, difficulty, stepByStepSolution: steps,
      finalAnswer: answer, keyTakeaway: 'Build the chemical model, show the reasoning chain and check limiting cases.'
    }],
    commonPitfalls: [{
      id: 'cp-' + id, trapTitle: 'Skipping the model or assumptions',
      flawedReasoning: 'Substitute values or name a product without justifying the model.',
      correctConcept: 'Identify the governing equilibrium, mechanism, symmetry or measurement model first.',
      counterExample: 'A numerical fit may look plausible while violating charge balance or atom conservation.'
    }],
    prerequisites: [], relatedConcepts: [],
    miniCheckQuestion: {prompt, options, correctIndex, explanation}
  };
}

function chapter(
  chapterId: string, title: string, order: number, description: string,
  topicId: string, topicTitle: string, topicDescription: string, seeds: IchoSeed[]
): ChapterAddition {
  const concepts: ConceptDetail[] = seeds.map((seed) => ({
    ...seed, subjectId: 'chemistry', examTracks: ICHO_TRACK,
    chapterId, topicId, subtopicId: topicId + '-sub'
  }));
  return {
    subjectId: 'chemistry', chapterId, examTracks: ICHO_TRACK,
    newChapter: {id:chapterId,title,sequenceOrder:order,description},
    topics: [{
      id:topicId,title:topicTitle,description:topicDescription,estimatedHours:12,
      subtopics:[{id:topicId+'-sub',title:topicTitle,description:topicDescription,concepts}]
    }]
  };
}

/**
 * IChO-specific additions based on Appendix C of the IChO Regulations
 * (valid from 1 Aug 2023). Baseline knowledge is distinguished from advanced
 * fields, which may only be assessed when explicitly introduced in the
 * relevant year's preparatory problems. Practical learning here is a safe
 * virtual-lab/data-analysis curriculum; it does not instruct students to
 * handle hazardous chemicals or conduct unsupervised wet-lab procedures.
 */
export const GLOBAL_EXAM_ICHO_CHEMISTRY: ChapterAddition[] = [
  chapter('chem-ch-icho-physical-analytical','IChO Physical and Analytical Chemistry',70,
    'IChO Appendix C depth: coupled equilibria, thermodynamic links, electrochemical cycles, advanced kinetics and analytical calculations.',
    'chem-topic-icho-physical-analytical','IChO Physical Chemistry and Quantitative Analysis',
    'Reason across equilibrium, thermodynamics, kinetics, electrochemistry and quantitative analytical models.',[
      concept('chem-icho-equilibrium-coupled','Coupled Equilibria and Complex Solubility',
        'Solve linked acid-base, solubility and complex-formation equilibria with mass and charge balances.',
        'For a coupled system, write each equilibrium expression together with material balances, charge balance and any ligand or protonation distribution relations. Conditional formation constants depend on pH and competing equilibria; a single isolated Ksp expression is often insufficient.',
        'Equilibria are linked because the same species participates in more than one reaction. Changing pH or ligand concentration redistributes the species pool.',
        'For AgCl(s) ⇌ Ag⁺ + Cl⁻, explain qualitatively why adding a ligand that strongly complexes Ag⁺ can increase total dissolved silver.',
        ['Write the dissolution equilibrium and Ksp expression.','Write the Ag⁺ + ligand ⇌ AgL formation equilibrium.','Complexation lowers free Ag⁺, so more AgCl can dissolve while Ksp remains satisfied.'],
        'Total dissolved silver can rise because free Ag⁺ is continuously bound as AgL.',
        'A strong ligand is added to a sparingly soluble AgCl system. What happens to total dissolved silver at equilibrium?',
        ['It must decrease','It can increase','It is always unchanged','Ksp increases'],1,
        'Ksp is fixed at a given temperature, but complexation lowers free Ag⁺ and shifts dissolution forward.'),
      concept('chem-icho-thermo-equilibrium','Thermodynamics and Equilibrium Constants',
        'Connect ΔG°, ΔH°, ΔS° and equilibrium constants, including temperature dependence.',
        'For a reaction, ΔG° = −RT ln K. Also ΔG° = ΔH° − TΔS°. Combining these gives ln K = −ΔH°/(RT) + ΔS°/R. Under the constant-ΔH° approximation, the van’t Hoff relation gives the temperature dependence of K.',
        'Equilibrium favours the direction that lowers Gibbs energy; temperature changes the balance between enthalpic and entropic contributions.',
        'A reaction has ΔH° = +20 kJ mol⁻¹. Predict the qualitative change in K as temperature increases, assuming ΔH° is nearly constant.',
        ['Use the van’t Hoff relation.','For an endothermic reaction ΔH° is positive.','Increasing T increases K for the forward reaction.'],
        'K increases with temperature.',
        'For an endothermic reaction, what is the qualitative effect of increasing temperature on K?',
        ['K decreases','K increases','K is unchanged','K becomes zero'],1,
        'The van’t Hoff relation gives d(ln K)/dT = ΔH°/(RT²), positive for an endothermic reaction.',
        [{label:'Thermodynamic equilibrium',latex:'\\Delta G^\\circ=-RT\\ln K',explanation:'Links standard Gibbs energy and the equilibrium constant.'},{label:'van’t Hoff differential form',latex:'\\frac{d\\ln K}{dT}=\\frac{\\Delta H^\\circ}{RT^2}',explanation:'Assuming the reaction enthalpy is approximately constant.'}]),
      concept('chem-icho-electrochem-thermo','Electrochemical and Thermodynamic Cycles',
        'Move between cell potential, Gibbs energy, equilibrium constants and reaction stoichiometry.',
        'For a balanced cell reaction, ΔG° = −nFE°cell and ΔG° = −RT ln K. Therefore ln K = nFE°cell/(RT). The electron count n must correspond to the balanced overall redox reaction.',
        'A cell voltage is an energy-per-charge measure. Multiplying by the total transferred charge gives the maximum electrical work magnitude.',
        'A balanced cell reaction transfers n=2 electrons and has E°cell=0.30 V. State the sign of ΔG°.',
        ['Use ΔG°=−nFE°cell.','n, F and E°cell are positive for the stated galvanic direction.','Therefore ΔG° is negative.'],
        'ΔG° < 0 for the reaction as written.',
        'A galvanic cell has positive E°cell for the reaction as written. What is the sign of ΔG°?',
        ['Positive','Negative','Zero','Cannot be determined'],1,
        'ΔG°=−nFE°cell, so a positive cell potential corresponds to negative standard Gibbs energy.',
        [{label:'Cell free energy',latex:'\\Delta G^\\circ=-nFE^\\circ_{cell}',explanation:'n is the balanced electron transfer and F is Faraday’s constant.'}]),
      concept('chem-icho-advanced-kinetics','Advanced Kinetics and Mechanism Analysis',
        'Use steady-state and pre-equilibrium approximations to derive rate laws for multistep mechanisms.',
        'For an intermediate I in a mechanism, the steady-state approximation sets d[I]/dt≈0 after an initial transient. A pre-equilibrium approximation treats an early reversible step as near equilibrium. Derived rate laws must be checked against the proposed mechanism and limiting concentration behaviour.',
        'A short-lived intermediate is produced and consumed at nearly equal rates, so its concentration changes slowly even though both fluxes may be large.',
        'For A ⇌ I followed by I + B → P, outline the steady-state equation for I.',
        ['Write formation of I: k₁[A].','Write consumption: k₋₁[I] + k₂[I][B].','Set d[I]/dt≈0 and solve for [I].'],
        '[I]≈k₁[A]/(k₋₁+k₂[B]).',
        'In a steady-state treatment, which quantity is approximated as zero?',
        ['Intermediate concentration','Rate of change of intermediate concentration','Every elementary rate constant','Overall reaction rate'],1,
        'Steady state means d[I]/dt≈0, not that [I] or the reaction rate is zero.',
        [{label:'Steady-state condition',latex:'\\frac{d[I]}{dt}\\approx0',explanation:'Formation and consumption rates of the intermediate approximately balance.'}])
    ]),
  chapter('chem-ch-icho-inorganic-structure','IChO Inorganic Structure and Coordination Chemistry',71,
    'IChO depth in transition-metal electronic structure, coordination stereochemistry, crystal fields and inorganic redox diagrams.',
    'chem-topic-icho-inorganic','IChO Inorganic Chemistry',
    'Connect electron configurations, ligand fields, symmetry, redox stability and structure.',[
      concept('chem-icho-coordination-stereo','Coordination Isomerism and Stereochemistry',
        'Analyse geometrical, optical and linkage isomerism using coordination geometry and ligand connectivity.',
        'Coordination compounds can show structural isomerism (including linkage and coordination isomerism) and stereoisomerism (geometrical and optical). For common coordination numbers, geometry and ligand arrangement determine whether a mirror image is superimposable.',
        'Treat the metal centre and ligand positions as a three-dimensional arrangement; a flat formula alone may hide stereochemical alternatives.',
        'Explain why an octahedral complex [M(AA)₃] with three bidentate ligands can form enantiomeric arrangements.',
        ['Each bidentate ligand occupies two adjacent coordination sites.','The three chelate rings can twist in a right- or left-handed arrangement.','The pair are non-superimposable mirror images.'],
        'The Δ and Λ enantiomeric forms.',
        'Which feature is necessary for optical isomerism?',
        ['A centre of symmetry','A non-superimposable mirror image','A formal charge','A metal in oxidation state zero'],1,
        'Optical isomers are non-superimposable mirror images.'),
      concept('chem-icho-crystal-field','Crystal Field Splitting and Magnetic Moment',
        'Predict d-electron occupancy, spin state and spin-only magnetic moment from ligand-field splitting.',
        'In an octahedral field, d orbitals split into lower t₂g and higher e_g sets separated by Δo. Electron pairing depends on the competition between Δo and pairing energy P. For n unpaired electrons, the spin-only moment is μ=√(n(n+2)) BM.',
        'Strong-field ligands favour pairing in lower orbitals; weak-field ligands more often permit occupation of higher orbitals before pairing.',
        'A d⁵ octahedral ion is high spin. Determine its number of unpaired electrons and spin-only moment.',
        ['High-spin d⁵ places one electron in each of the five d orbitals.','There are five unpaired electrons.','μ=√(5×7)=√35 BM≈5.92 BM.'],
        'Five unpaired electrons; μ≈5.92 BM.',
        'What is the spin-only moment for four unpaired electrons?',
        ['2.83 BM','3.87 BM','4.90 BM','5.92 BM'],2,
        'μ=√(4×6)=√24≈4.90 BM.',
        [{label:'Spin-only magnetic moment',latex:'\\mu=\\sqrt{n(n+2)}\\;\\mathrm{BM}',explanation:'n is the number of unpaired electrons.'}]),
      concept('chem-icho-latimer-frost','Latimer, Frost and Pourbaix Diagram Reasoning',
        'Interpret oxidation-state stability and disproportionation from redox-potential diagrams.',
        'Latimer diagrams list standard reduction potentials between adjacent oxidation states. Frost diagrams plot oxidation state against a potential-related ordinate; slopes encode redox potentials. Pourbaix diagrams map thermodynamically stable species against potential and pH. These diagrams are thermodynamic maps, not direct rate predictions.',
        'The diagrams turn many redox couples into a visual comparison of which oxidation states are favoured under specified conditions.',
        'In a Latimer diagram, two consecutive reduction potentials are E₁ and E₂. State the criterion for an intermediate oxidation state to disproportionate under standard conditions.',
        ['Read E_left for reduction of the intermediate to the lower state.','Read E_right for reduction of the higher state to the intermediate.','Disproportionation is favoured when E_right > E_left.'],
        'E_right > E_left.',
        'A Latimer intermediate tends to disproportionate when:',
        ['E_right > E_left','E_left > E_right','Both potentials are zero','The oxidation number is even'],0,
        'A positive cell potential for the disproportionation reaction results when the right-hand reduction potential exceeds the left-hand one.'),
      concept('chem-icho-solid-state','Solid-State Structures and Bragg Diffraction',
        'Relate unit-cell geometry, packing, ionic radii and X-ray diffraction to crystal structures.',
        'For cubic cells, density is ρ=ZM/(N_Aa³). Bragg diffraction satisfies nλ=2d sinθ. Common ionic structures such as NaCl and CsCl differ in coordination number and the relation between lattice parameter and ionic radii.',
        'A crystal structure is a repeating three-dimensional arrangement; diffraction reveals plane spacings, while unit-cell geometry links those spacings to atomic positions.',
        'For a cubic crystal, state how density changes if the lattice parameter doubles while Z and M remain fixed.',
        ['Use ρ=ZM/(N_Aa³).','Doubling a multiplies a³ by 8.','Density becomes one-eighth.'],
        'The density becomes one-eighth of its original value.',
        'If a cubic lattice parameter doubles, with Z and M fixed, density becomes:',
        ['2ρ','ρ/2','ρ/4','ρ/8'],3,
        'Density is inversely proportional to a³.')
    ]),
  chapter('chem-ch-icho-organic-biomolecular','IChO Organic Mechanisms and Biomolecular Chemistry',72,
    'IChO depth in stereoselective mechanisms, pericyclic reactions, spectroscopy, protecting groups and biomolecular structure.',
    'chem-topic-icho-organic','IChO Organic and Biomolecular Chemistry',
    'Explain transformations by electron flow, stereochemical constraints and structure evidence.',[
      concept('chem-icho-stereoselective','Stereoselective Reactions and Optical Purity',
        'Distinguish enantiomeric and diastereomeric excess and predict stereochemical outcomes.',
        'Enantiomeric excess ee=|R−S|/(R+S)×100%. Diastereomeric excess compares the major and minor diastereomer amounts. Stereospecific mechanisms preserve a defined relationship between reactant stereochemistry and product stereochemistry.',
        'A racemate has equal enantiomer amounts and zero net optical rotation under identical conditions; an enantioenriched mixture has nonzero ee.',
        'A sample contains 80% R and 20% S. Calculate ee.',
        ['Subtract the minor percentage from the major percentage.','80−20=60.','The sample has 60% ee in favour of R.'],
        '60% ee (R).',
        'A 70:30 enantiomer mixture has what ee?',
        ['30%','40%','50%','70%'],1,
        'ee=(70−30)/(70+30)×100%=40%.',
        [{label:'Enantiomeric excess',latex:'ee=\\frac{|R-S|}{R+S}\\times100\\%',explanation:'Measures enantiomeric imbalance.'}]),
      concept('chem-icho-pericyclic','Pericyclic Reactions and Orbital Symmetry',
        'Classify electrocyclic reactions, cycloadditions and sigmatropic rearrangements using orbital symmetry.',
        'Pericyclic reactions proceed through a cyclic redistribution of electrons in a concerted step. Their allowed modes depend on electron count, orbital phase relationships and thermal or photochemical conditions. Regioselectivity and stereospecificity must be analysed from orbital symmetry.',
        'Instead of tracking isolated ionic intermediates, follow the continuous cyclic movement of electrons and the matching orbital phases.',
        'Name the three major families of pericyclic reactions.',
        ['Identify ring closure or opening: electrocyclic.','Identify combination of π systems: cycloaddition.','Identify migration of a σ bond across a π system: sigmatropic rearrangement.'],
        'Electrocyclic reactions, cycloadditions and sigmatropic rearrangements.',
        'Which transformation is a pericyclic reaction?',
        ['SN2 substitution','Diels–Alder cycloaddition','Simple acid-base neutralisation','Free-radical chain propagation'],1,
        'The Diels–Alder reaction is a concerted [4+2] cycloaddition.'),
      concept('chem-icho-spectroscopy','IR, NMR and Mass-Spectrometric Structure Evidence',
        'Combine molecular-ion patterns, IR functional-group evidence and simple NMR shifts, splitting and integrals.',
        'Mass spectrometry provides molecular-ion and isotope-pattern evidence. IR absorption frequencies indicate bond-vibration environments. ¹H and ¹³C NMR provide chemical environments, integration and coupling patterns. A valid structure should explain all major signals consistently.',
        'Each method supplies a different constraint: mass gives mass/composition clues, IR identifies bond types, and NMR counts chemically distinct environments.',
        'A proton NMR spectrum has a signal integrating to 3H and another to 2H. What can be inferred before assigning a structure?',
        ['There are at least two proton environments with a 3:2 population ratio.','The molecule must contain exactly five carbon atoms.','The 3H signal must be an aldehyde.','The compound must be aromatic.'],
        'At least two proton environments with a 3:2 population ratio.',
        'What does a 3H integration relative to a 2H integration directly indicate?',
        ['A 3:2 ratio of nuclei contributing to the signals','A 3:2 ratio of carbon atoms','A 3:2 ratio of molecular masses','A 3:2 ratio of IR intensities'],0,
        'NMR integration estimates the relative number of nuclei contributing to each signal.'),
      concept('chem-icho-protecting-groups','Protecting Groups and Multistep Synthesis Planning',
        'Plan short synthetic sequences using chemoselectivity, orthogonal protection and functional-group interconversion.',
        'A protecting group temporarily masks a reactive functional group so another transformation can occur selectively. A good strategy considers installation, stability during subsequent steps, and selective removal. Multistep synthesis is evaluated by atom economy, selectivity, compatibility and step count.',
        'Protecting groups act like temporary switches: they suppress one reaction pathway while another functional group is transformed.',
        'Why might an alcohol be protected before a reaction that requires a strong base and would otherwise deprotonate the alcohol?',
        ['To increase the molecular mass','To prevent the alcohol from consuming the base or interfering','To make every reaction stereospecific','To permanently remove oxygen'],
        'To prevent the alcohol from consuming the base or interfering',
        'A protecting group is primarily used to:',
        ['Increase molecular mass','Temporarily suppress unwanted reactivity','Change the element identity','Guarantee a 100% yield'],1,
        'Protection is temporary functional-group masking to improve chemoselectivity.')
    ]),
  chapter('chem-ch-icho-experimental-data','IChO Experimental Reasoning and Safe Virtual Laboratory',73,
    'IChO Appendix C laboratory competencies taught through safe simulations, measurement reasoning, uncertainty and data analysis.',
    'chem-topic-icho-experimental','IChO Experimental Skills and Data Interpretation',
    'Practise measurement, titration models, separation logic, instrument interpretation and safe laboratory decision-making in simulations.',[
      concept('chem-icho-uncertainty','Measurement, Significant Figures and Uncertainty',
        'Interpret precision, accuracy, uncertainty propagation and significant figures in experimental data.',
        'A measured value is reported with an uncertainty and appropriate units. For independent uncertainties, absolute or relative uncertainties are propagated according to the mathematical operation; repeated readings can estimate random variation. Accuracy concerns closeness to a reference value, while precision concerns repeatability.',
        'Measurements are estimates, not exact truths. The uncertainty communicates the range of values reasonably supported by the instrument and method.',
        'A length is reported as (12.4 ± 0.1) cm. State the relative uncertainty approximately.',
        ['Divide absolute uncertainty by measured value.','0.1/12.4≈0.0081.','Convert to percent: about 0.81%.'],
        'Approximately 0.81%.',
        'Which term describes closeness of repeated measurements to one another?',
        ['Accuracy','Precision','Bias','Resolution'],1,
        'Precision describes repeatability; accuracy describes closeness to the accepted value.',
        [{label:'Relative uncertainty',latex:'u_r=\\frac{u_x}{|x|}',explanation:'Absolute uncertainty divided by the magnitude of the measured value.'}]),
      concept('chem-icho-volumetric-analysis','Volumetric Analysis and Titration Curves',
        'Interpret equivalence points, stoichiometric ratios, back titration and indicator choice from simulated data.',
        'At equivalence, titrant and analyte have reacted in the stoichiometric ratio of the balanced equation. An indicator is chosen so its transition interval overlaps the steep pH change near equivalence. Back titration determines an analyte amount from excess reagent remaining after reaction.',
        'A titration is a quantitative reaction with a measured volume; the balanced equation converts volume and concentration into amount.',
        'For a 1:1 acid-base reaction, 20.0 mL of 0.100 M base reaches equivalence. Find the acid amount present.',
        ['Calculate base amount: n=CV.','n=0.100×0.0200=0.00200 mol.','At 1:1 equivalence, acid amount is the same.'],
        '2.00×10⁻³ mol acid.',
        'At equivalence in a 1:1 titration, what relation holds?',
        ['n(acid)=n(base)','C(acid)=C(base) always','V(acid)=V(base) always','pH is always 7'],0,
        'The stoichiometric mole ratio is 1:1; concentrations and volumes need not individually match.',
        [{label:'Amount from concentration',latex:'n=CV',explanation:'Use volume in litres and concentration in mol L⁻¹.'}]),
      concept('chem-icho-separation-instrumentation','Separation Science and Instrumental Analysis',
        'Interpret chromatography, extraction and spectrophotometric data at a conceptual and simulation level.',
        'Chromatography separates components by different partitioning between stationary and mobile phases. In thin-layer chromatography, Rf is the distance travelled by the compound divided by the distance travelled by the solvent front. Beer–Lambert law relates absorbance to concentration for suitable conditions.',
        'A mixture separates because components interact differently with the two phases; an instrument converts a chemical property into a measurable signal.',
        'A spot travels 3.0 cm while the solvent front travels 6.0 cm. Calculate Rf.',
        ['Use Rf = distance spot / distance solvent front.','Rf=3.0/6.0.','Rf=0.50.'],
        'Rf = 0.50.',
        'In a suitable Beer–Lambert range, if concentration doubles while path length stays fixed, absorbance:',
        ['Halves','Doubles','Becomes zero','Is unchanged'],1,
        'A=εlc, so absorbance is proportional to concentration.',
        [{label:'Beer–Lambert law',latex:'A=\\varepsilon lc',explanation:'Absorbance is proportional to molar absorptivity, path length and concentration.'},{label:'TLC retention factor',latex:'R_f=\\frac{d_{spot}}{d_{front}}',explanation:'A dimensionless ratio between 0 and 1 in ordinary TLC runs.'}]),
      concept('chem-icho-safe-data-lab','Safe Laboratory Practice and Experimental Data Analysis',
        'Recognise safety symbols, select protective measures, interpret instrument instructions and analyse experimental graphs.',
        'IChO regulations require eye protection and laboratory coats, prohibit mouth pipetting, require correct hazard-label awareness and controlled waste disposal. Students should understand balance, burette, pipette, volumetric flask, pH-meter and graph-reading principles. This LearnCo unit uses virtual scenarios and datasets; real chemical handling belongs only in an appropriately supervised, equipped laboratory.',
        'Good experimental chemistry combines safe decisions with traceable measurements. A graph or dataset can be analysed without reproducing a hazardous experiment.',
        'A simulated calibration plot is linear with slope 0.25 absorbance units per mmol L⁻¹. What concentration corresponds to absorbance 0.75 if the intercept is zero?',
        ['Use y=mx.','0.75=0.25x.','x=3.0 mmol L⁻¹.'],
        '3.0 mmol L⁻¹.',
        'Which action is explicitly prohibited by IChO laboratory safety rules?',
        ['Wearing eye protection','Using a pipette filler','Pipetting by mouth','Reading a labelled instrument'],2,
        'The IChO regulations explicitly prohibit mouth pipetting. The learning activity is a virtual safety scenario, not a practical procedure.')
    ])
];

/** Baseline Appendix C concepts already authored in the shared Chemistry core. */
export const ICHO_CORE_CONCEPT_IDS = [
  'chem-concept-mole-avogadro',
  'chem-concept-empirical-molecular-formula',
  'chem-concept-electronic-configuration',
  'chem-concept-periodic-trends',
  'chem-concept-ionic-covalent-bond',
  'chem-concept-vsepr-hybridisation',
  'chem-concept-dynamic-equilibrium',
  'chem-concept-kc-expression',
  'chem-concept-le-chatelier',
  'chem-concept-buffer-solubility',
  'chem-concept-gibbs-spontaneity',
  'chem-concept-rate-law-order',
  'chem-concept-arrhenius-catalyst',
  'chem-concept-galvanic-cell-nernst',
  'chem-concept-faraday-electrolysis',
  'chem-concept-transition-metal-properties',
  'chem-concept-coordination-nomenclature-isomerism',
  'chem-concept-pblock-oxoacids',
  'chem-concept-nitrogen-oxides',
  'chem-concept-organic-nomenclature',
  'chem-concept-inductive-resonance-hyperconjugation',
  'chem-concept-sn1-sn2',
  'chem-concept-elimination-e1-e2',
  'chem-concept-hydrocarbon-reactions',
  'chem-concept-grignard-reagents',
  'chem-concept-aldol-cannizzaro',
  'chem-concept-polymers-biological-materials',
  'chem-concept-molecular-orbital-bond-order',
  'chem-concept-redox-titration',
  'chem-concept-qualitative-inorganic-analysis',
  'chem-concept-beer-lambert-spectroscopy',
  'chem-concept-chromatography'
] as const;

export const ICHO_CHEMISTRY_SOURCE = {
  title: 'IChO Regulations, valid from 1 August 2023, Appendix C and Safety Appendices A/B',
  url: 'https://www.icho2026.uz/regulations.pdf',
  organizerProblemsUrl: 'https://icho2026.uz/problems',
  scope: 'Appendix C knowledge and laboratory skills expected of all participants; advanced fields are conditional on explicit inclusion and demonstration in that year’s preparatory problems.',
  safetyNote: 'Practical content is delivered as virtual-lab simulations and data analysis. It is not a substitute for supervised laboratory training.'
};

import type { QuestionBankItem } from '../../types/curriculum';

type PracticeSeed = {
  id: string; title: string; difficulty: ConceptDetail['difficulty'];
  miniCheckQuestion?: ConceptDetail['miniCheckQuestion'];
  workedExamples: ConceptDetail['workedExamples'];
};

function toIchoPractice(
  chapterId: string, topicId: string, subtopicId: string, item: PracticeSeed
): QuestionBankItem | null {
  const check = item.miniCheckQuestion;
  if (!check) return null;
  return {
    id: 'icho-practice-' + item.id,
    subjectId: 'chemistry',
    examTracks: ['icho'],
    chapterId, topicId, subtopicId, conceptId: item.id,
    difficulty: item.difficulty,
    questionType: 'single_choice',
    questionText: check.prompt,
    options: check.options,
    correctAnswer: check.options[check.correctIndex],
    explanation: check.explanation,
    stepByStepSolution: item.workedExamples[0]?.stepByStepSolution || [check.explanation],
    hints: ['Identify the governing model or principle before selecting an answer.'],
    tags: ['IChO', 'LearnCo authored', item.title],
    source: 'LearnCo authored IChO-aligned practice; not a previous-year question.',
    sourceType: 'learnco_authored',
    verificationStatus: 'ai_synthesized',
    version: 1
  };
}

const dedicatedIchoPractice = GLOBAL_EXAM_ICHO_CHEMISTRY.flatMap((addition) =>
  (addition.topics || []).flatMap((topic) =>
    topic.subtopics.flatMap((subtopic) =>
      subtopic.concepts
        .map((item) => toIchoPractice(addition.chapterId, topic.id, subtopic.id, item))
        .filter((item): item is QuestionBankItem => item !== null)
    )
  )
);

const baselineIchoPractice = GLOBAL_EXAM_CHEMISTRY_CORE.flatMap((addition) =>
  (addition.topics || []).flatMap((topic) =>
    topic.subtopics.flatMap((subtopic) =>
      subtopic.concepts
        .filter((item) => (ICHO_CORE_CONCEPT_IDS as readonly string[]).includes(item.id))
        .map((item) => toIchoPractice(addition.chapterId, topic.id, subtopic.id, item))
        .filter((item): item is QuestionBankItem => item !== null)
    )
  )
);

/** Authored practice linked to dedicated IChO concepts and Appendix C core concepts. */
export const ICHO_CHEMISTRY_PRACTICE: QuestionBankItem[] = [
  ...dedicatedIchoPractice,
  ...baselineIchoPractice
];
