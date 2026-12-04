import type {
  AchieversBoss,
  AchieversBounty,
  AchieversFlashcard,
  AchieversGlobalState,
  AchieversGoal,
  AchieversProfileState,
  AchieversScheduleItem,
  AchieversShopItem,
  AchieversTopicCandidate,
  ChemReactionResult,
  ChemReagent,
  CodingCourseTrack,
  CodingLanguageSpec,
  NamedMentorProfile,
  RpgClassId,
} from '../types/achievers';

export const RPG_CLASSES: Record<
  RpgClassId,
  { subtitle: string; perk: string; baseInt: number; baseStr: number }
> = {
  Mage: {
    subtitle: 'STEM Scholar Specialist',
    perk: '+25% Boss Damage on Math, Physics & Chemistry tasks',
    baseInt: 14,
    baseStr: 8,
  },
  Warrior: {
    subtitle: 'Athletic Endurance Specialist',
    perk: '+25% Boss Damage on Workout & Conditioning quests',
    baseInt: 8,
    baseStr: 14,
  },
  Alchemist: {
    subtitle: 'Lab & Loot Specialist',
    perk: '2x Gold & Loot drops on Chemistry & Study Test completions',
    baseInt: 12,
    baseStr: 10,
  },
  Berserker: {
    subtitle: 'High-Intensity Strike Specialist',
    perk: 'Critical Strike quests deal 2.2x explosive damage',
    baseInt: 9,
    baseStr: 15,
  },
};

export const RPG_BOSSES: AchieversBoss[] = [
  {
    id: 'physics-automaton',
    name: 'Physics Automaton',
    title: 'Clockwork Kinematics Warden',
    weakness: 'physics',
    shieldPhase: 'stem',
    maxHp: 1200,
    speedChallenge:
      'Solve 3 Kinematics problems or hold a 90s plank within 15 minutes for 2x Loot!',
    quests: [
      {
        id: 'q-pa-1',
        title: 'Derive Projectile Range & Time of Flight Equations',
        category: 'physics',
        damage: 220,
        isCritical: true,
        chainStep: 1,
      },
      {
        id: 'q-pa-2',
        title: 'Complete 3D Trajectory Sandbox Calibration Hit',
        category: 'physics',
        damage: 160,
        chainStep: 2,
      },
      {
        id: 'q-pa-3',
        title: 'Execute 30 Explosive Pushups & Core Bracing',
        category: 'workout',
        damage: 190,
        chainStep: 3,
      },
      {
        id: 'q-pa-4',
        title: 'Review 5 Stoichiometry Molar Ratio Drills',
        category: 'chemistry',
        damage: 130,
      },
    ],
  },
  {
    id: 'cardio-titan',
    name: 'Cardio Titan',
    title: 'Iron Kettlebell Colossus',
    weakness: 'workout',
    shieldPhase: 'physical',
    maxHp: 1600,
    speedChallenge:
      'Complete 40 Jump Squats + 1 Chemistry balancing drill in 12 minutes!',
    quests: [
      {
        id: 'q-ct-1',
        title: '25-Minute High-Intensity Interval Conditioning',
        category: 'workout',
        damage: 340,
        isCritical: true,
        chainStep: 1,
      },
      {
        id: 'q-ct-2',
        title: '4 Sets of Controlled Squats with Camera Form Check',
        category: 'workout',
        damage: 240,
        chainStep: 2,
      },
      {
        id: 'q-ct-3',
        title: 'Solve 4 Integration by Parts Exercises',
        category: 'math',
        damage: 180,
        chainStep: 3,
      },
      {
        id: 'q-ct-4',
        title: 'Simulate 2H2 + O2 Equilibrium Shift in Chem Lab',
        category: 'chemistry',
        damage: 140,
      },
    ],
  },
  {
    id: 'calculus-overlord',
    name: 'Calculus Overlord',
    title: 'Polyhedral Gradient Sovereign',
    weakness: 'math',
    shieldPhase: 'hybrid',
    maxHp: 2200,
    speedChallenge:
      'Clear 5 Mistake Bank cards & 20 Burpees under 15 minutes!',
    quests: [
      {
        id: 'q-co-1',
        title: 'Compute Gradient Vector Field on Paraboloid Surface',
        category: 'math',
        damage: 380,
        isCritical: true,
        chainStep: 1,
      },
      {
        id: 'q-co-2',
        title: 'Pass a Custom Topic 5-MCQ Daily Test > 80%',
        category: 'math',
        damage: 280,
        chainStep: 2,
      },
      {
        id: 'q-co-3',
        title: '35-Minute Weighted Circuit & Mobility Cool-Down',
        category: 'workout',
        damage: 260,
        chainStep: 3,
      },
      {
        id: 'q-co-4',
        title: 'Scan & Summarize 1 Textbook Chapter with AI',
        category: 'general',
        damage: 210,
      },
    ],
  },
];

export const RPG_SHOP_ITEMS: AchieversShopItem[] = [
  {
    id: 'phoenix-feather',
    name: 'Phoenix Feather',
    type: 'consumable',
    cost: 120,
    effect: 'Protects your daily streak if you miss a day.',
  },
  {
    id: 'health-potion',
    name: 'Health Potion',
    type: 'consumable',
    cost: 60,
    effect: 'Restores +45 Avatar HP immediately.',
  },
  {
    id: 'freeze-shield',
    name: 'Freeze Shield',
    type: 'consumable',
    cost: 85,
    effect: 'Absorbs Sacrifice or Overtime Poison damage.',
  },
  {
    id: 'golden-quill',
    name: 'Golden Quill',
    type: 'gear',
    cost: 180,
    effect: '+15% Damage on all Chemistry & Note tasks.',
  },
  {
    id: 'titanium-dumbbell',
    name: 'Titanium Dumbbell',
    type: 'gear',
    cost: 200,
    effect: '+15% Damage on all Workout challenges.',
  },
  {
    id: 'vector-compass',
    name: 'Vector Compass',
    type: 'gear',
    cost: 190,
    effect: '+15% Damage on Physics & Math tasks.',
  },
  {
    id: 'quantum-astrolabe',
    name: 'Quantum Astrolabe',
    type: 'gear',
    cost: 240,
    effect: '+18% Damage on Math, Coding & Flashcard drills.',
  },
  {
    id: 'cybernetic-wristwraps',
    name: 'Cybernetic Wristwraps',
    type: 'gear',
    cost: 220,
    effect: '+18% Damage & +5% XP on Workout challenges.',
  },
  {
    id: 'scholar-owl',
    name: 'Scholar Owl Companion',
    type: 'pet',
    cost: 250,
    effect: 'Deals +25 passive Boss Damage per focus session.',
  },
];

export const RPG_ACHIEVEMENTS: Array<{
  id: string;
  label: string;
  requirement: string;
}> = [
  { id: 'First Study Session', label: 'First Study Session', requirement: 'Log your first cognitive focus session' },
  { id: 'Iron Starter', label: 'Iron Starter', requirement: 'Complete your first workout challenge' },
  { id: '3-Day Streak', label: '3-Day Streak', requirement: 'Maintain a 3-day study & workout streak' },
  { id: '7-Day Streak', label: '7-Day Streak', requirement: 'Maintain a 7-day study & workout streak' },
  { id: 'Boss Slayer', label: 'Boss Slayer', requirement: 'Defeat an RPG Boss' },
  { id: 'Lab Explorer', label: 'Lab Explorer', requirement: 'Run experiments in Chemistry & Physics 3D Labs' },
  { id: 'Scanner Scholar', label: 'Scanner Scholar', requirement: 'Scan a textbook page for Insight Buff' },
  { id: '10h Scholar', label: '10h Scholar', requirement: 'Accumulate 10+ total study hours' },
  { id: 'Weekly Scholar', label: 'Weekly Scholar', requirement: 'Complete a 30-question Global Weekly Test' },
  { id: 'Weekly Voter', label: 'Weekly Voter', requirement: 'Vote in the Global Weekly Topic Ballot' },
  { id: 'Code Architect', label: 'Code Architect', requirement: 'Generate or execute code in the AI Code Studio' },
  { id: 'Polyglot Coder', label: 'Polyglot Coder', requirement: 'Complete 3+ interactive coding course lessons' },
  { id: 'Graph Explorer', label: 'Graph Explorer', requirement: 'Explore live curves in the Interactive Graphs Studio' },
  { id: 'Blitz Tactician', label: 'Blitz Tactician', requirement: 'Score 120+ points in Equation Blitz Mini Game' },
  { id: 'Memory Ace', label: 'Memory Ace', requirement: 'Clear STEM Memory Match in 14 moves or fewer' },
  { id: 'Reflex Champion', label: 'Reflex Champion', requirement: 'Score 150+ points in Precision Focus Clicker' },
  { id: 'Gold Collector', label: 'Gold Collector', requirement: 'Hold 500+ Gold in your RPG treasury' },
  { id: 'Global Raider', label: 'Global Raider', requirement: 'Contribute strikes against the Global Raid Boss' },
  { id: 'Flashcard Master', label: 'Flashcard Master', requirement: 'Review or master 5+ cards in the Flashcards Vault' },
  { id: 'Bug Squasher', label: 'Bug Squasher', requirement: 'Diagnose & fix an error with the AI Code Debugger' },
  { id: 'Daily Devotee', label: 'Daily Devotee', requirement: 'Claim your Daily Check-In Bonus Chest' },
  { id: 'Combo Legend', label: 'Combo Legend', requirement: 'Reach 5+ Streak Days or a 5x Arena Game Streak' },
];

export const NAMED_MENTORS: NamedMentorProfile[] = [
  {
    id: 'mike',
    name: 'Mike',
    role: 'Chemistry Mentor',
    subject: 'Chemistry & Stoichiometry',
    badgeStyle: 'bg-[#DDF7ED] dark:bg-[#113325] text-[#0E5E40] dark:text-[#6EE7B7] border-[#2FA87A]',
    greeting:
      'Hey! I am Mike, your Chemistry mentor. Ask me any reaction mechanism, acid-base equilibrium, or stoichiometry problem.',
    defaultTasks: [
      'Balance 3 redox equations and verify electron transfer',
      'Test temperature shift on N2 + 3H2 -> 2NH3 in 3D Chemistry Lab',
      'Review Le Chatelier pressure equilibrium rules',
    ],
  },
  {
    id: 'sarah',
    name: 'Sarah',
    role: 'Physics Mentor',
    subject: 'Mechanics, Waves & E&M',
    badgeStyle: 'bg-[#E6F2FF] dark:bg-[#102442] text-[#0E4A8A] dark:text-[#93C5FD] border-[#2B5AA6]',
    greeting:
      'Hi, I am Sarah! Tell me what physics concept or free-body diagram you are tackling and we will derive it cleanly.',
    defaultTasks: [
      'Hit the 24m target grid in the 3D Trajectory Sandbox with drag enabled',
      'Derive conservation of angular momentum for a rotating disc',
      'Solve 4 kinematics projectile problems with air resistance',
    ],
  },
  {
    id: 'tom',
    name: 'Tom',
    role: 'Mathematics Mentor',
    subject: 'Calculus, Vectors & Algebra',
    badgeStyle: 'bg-[#ECE7FF] dark:bg-[#1E193A] text-[#4737C9] dark:text-[#C4B5FD] border-[#5547B8]',
    greeting:
      'Welcome! I am Tom, your Math specialist. Let us break down derivatives, integrals, or 3D gradient vectors together.',
    defaultTasks: [
      'Inspect the gradient vector of a paraboloid in the 3D Vector Explorer',
      'Complete 5 integration by substitution practice drills',
      'Clear 2 Calculus cards from your Mistake Bank Review Vault',
    ],
  },
  {
    id: 'thomas',
    name: 'Thomas',
    role: 'Fitness Trainer AI',
    subject: 'Strength, Form & Conditioning',
    badgeStyle: 'bg-[#FFF0C7] dark:bg-[#2F2107] text-[#78350F] dark:text-[#FCD34D] border-[#D97706]',
    greeting:
      'I am Thomas, your Fitness Coach. Share how your energy feels today or run a camera form check for tailored biomechanical cues.',
    defaultTasks: [
      'Complete today’s Daily Workout Plan sets with controlled eccentric tempo',
      'Run a Camera Form Check snapshot for squat or pushup bracing feedback',
      'Log high-protein macro recovery meal after training',
    ],
  },
  {
    id: 'clara',
    name: 'Clara',
    role: 'Study Time Optimizer AI',
    subject: 'Focus Cadence & Memory Retention',
    badgeStyle: 'bg-[#D9F7F4] dark:bg-[#0B2C2A] text-[#0E5E40] dark:text-[#5EEAD4] border-[#0D9488]',
    greeting:
      'Hello! I am Clara, dedicated solely to improving your study time efficiency, active recall intervals, and exam pacing.',
    defaultTasks: [
      'Run one 25-minute uninterrupted Pomodoro focus sprint',
      'Compile a targeted Formula Cheat Sheet from weak topics',
      'Schedule tomorrow’s hardest STEM block during peak morning energy',
    ],
  },
  {
    id: 'rex',
    name: 'Rex',
    role: 'Workout Tips & Discipline AI',
    subject: 'Athletic Discipline & Recovery',
    badgeStyle: 'bg-[#FFE0E2] dark:bg-[#361116] text-[#9E1C24] dark:text-[#FCA5A5] border-[#E53935]',
    greeting:
      'I am Rex. My focus is workout execution tips, injury prevention, and building relentless daily discipline.',
    defaultTasks: [
      'Warm up shoulders and hips for 5 minutes before heavy lifts',
      'Keep breathing rhythm steady during isometric holds',
      'Hit hydration & sleep targets to protect recovery streak',
    ],
  },
];

export const CHEM_REAGENTS: ChemReagent[] = [
  { id: 'HCl', formula: 'HCl', name: 'Hydrochloric Acid', category: 'acid', color: '#e2e8f0', state: 'aq' },
  { id: 'H2SO4', formula: 'H2SO4', name: 'Sulfuric Acid', category: 'acid', color: '#f1f5f9', state: 'aq' },
  { id: 'HNO3', formula: 'HNO3', name: 'Nitric Acid', category: 'acid', color: '#fef9c3', state: 'aq' },
  { id: 'CH3COOH', formula: 'CH3COOH', name: 'Acetic Acid', category: 'acid', color: '#f8fafc', state: 'aq' },
  { id: 'NaOH', formula: 'NaOH', name: 'Sodium Hydroxide', category: 'base', color: '#e0f2fe', state: 'aq' },
  { id: 'KOH', formula: 'KOH', name: 'Potassium Hydroxide', category: 'base', color: '#e0f2fe', state: 'aq' },
  { id: 'NH3', formula: 'NH3', name: 'Ammonia Solution', category: 'base', color: '#dbeafe', state: 'aq' },
  { id: 'Ca(OH)2', formula: 'Ca(OH)2', name: 'Calcium Hydroxide', category: 'base', color: '#f1f5f9', state: 'aq' },
  { id: 'Na2CO3', formula: 'Na2CO3', name: 'Sodium Carbonate', category: 'salt', color: '#f8fafc', state: 'aq' },
  { id: 'NaHCO3', formula: 'NaHCO3', name: 'Sodium Bicarbonate', category: 'salt', color: '#ffffff', state: 's' },
  { id: 'CaCO3', formula: 'CaCO3', name: 'Calcium Carbonate', category: 'salt', color: '#f1f5f9', state: 's' },
  { id: 'CuSO4', formula: 'CuSO4', name: 'Copper(II) Sulfate', category: 'salt', color: '#0284c7', state: 'aq' },
  { id: 'AgNO3', formula: 'AgNO3', name: 'Silver Nitrate', category: 'salt', color: '#e2e8f0', state: 'aq' },
  { id: 'NaCl', formula: 'NaCl', name: 'Sodium Chloride', category: 'salt', color: '#f8fafc', state: 'aq' },
  { id: 'BaCl2', formula: 'BaCl2', name: 'Barium Chloride', category: 'salt', color: '#f1f5f9', state: 'aq' },
  { id: 'Pb(NO3)2', formula: 'Pb(NO3)2', name: 'Lead(II) Nitrate', category: 'salt', color: '#e2e8f0', state: 'aq' },
  { id: 'KI', formula: 'KI', name: 'Potassium Iodide', category: 'salt', color: '#fefce8', state: 'aq' },
  { id: 'FeCl3', formula: 'FeCl3', name: 'Iron(III) Chloride', category: 'salt', color: '#d97706', state: 'aq' },
  { id: 'KSCN', formula: 'KSCN', name: 'Potassium Thiocyanate', category: 'salt', color: '#f1f5f9', state: 'aq' },
  { id: 'KMnO4', formula: 'KMnO4', name: 'Potassium Permanganate', category: 'oxidizer', color: '#7e22ce', state: 'aq' },
  { id: 'H2O2', formula: 'H2O2', name: 'Hydrogen Peroxide', category: 'oxidizer', color: '#e0f2fe', state: 'aq' },
  { id: 'Na', formula: 'Na', name: 'Sodium Metal', category: 'metal', color: '#94a3b8', state: 's' },
  { id: 'Mg', formula: 'Mg', name: 'Magnesium Ribbon', category: 'metal', color: '#cbd5e1', state: 's' },
  { id: 'Zn', formula: 'Zn', name: 'Zinc Granules', category: 'metal', color: '#64748b', state: 's' },
  { id: 'Fe', formula: 'Fe', name: 'Iron Filings', category: 'metal', color: '#475569', state: 's' },
  { id: 'Cu', formula: 'Cu', name: 'Copper Turnings', category: 'metal', color: '#b45309', state: 's' },
  { id: 'Al', formula: 'Al', name: 'Aluminum Foil', category: 'metal', color: '#cbd5e1', state: 's' },
  { id: 'CaO', formula: 'CaO', name: 'Calcium Oxide', category: 'base', color: '#f8fafc', state: 's' },
  { id: 'O2', formula: 'O2', name: 'Oxygen Gas', category: 'gas', color: '#bae6fd', state: 'g' },
  { id: 'H2', formula: 'H2', name: 'Hydrogen Gas', category: 'gas', color: '#e0f2fe', state: 'g' },
  { id: 'CO2', formula: 'CO2', name: 'Carbon Dioxide', category: 'gas', color: '#cbd5e1', state: 'g' },
  { id: 'Cl2', formula: 'Cl2', name: 'Chlorine Gas', category: 'gas', color: '#bef264', state: 'g' },
  { id: 'C2H5OH', formula: 'C2H5OH', name: 'Ethanol', category: 'organic', color: '#f8fafc', state: 'l' },
  { id: 'C6H12O6', formula: 'C6H12O6', name: 'Glucose', category: 'organic', color: '#ffffff', state: 'aq' },
  { id: 'H2O', formula: 'H2O', name: 'Distilled Water', category: 'organic', color: '#bae6fd', state: 'l' },
];

export function evaluateChemicalReaction(reagentA: string, reagentB: string): ChemReactionResult {
  const key = [reagentA, reagentB].sort().join('+');
  const exact: Record<string, ChemReactionResult> = {
    'KI+Pb(NO3)2': {
      equation: 'Pb(NO3)2(aq) + 2KI(aq) -> PbI2(s)↓ + 2KNO3(aq)',
      reactionType: 'Double Displacement / Precipitation',
      resultColor: '#fef08a',
      hasPrecipitate: true,
      precipitateColor: '#eab308',
      hasGasBubbles: false,
      exothermicHeat: 0.25,
      observation: 'Golden rain! Bright canary-yellow Lead(II) Iodide crystals precipitate immediately.',
    },
    'AgNO3+NaCl': {
      equation: 'AgNO3(aq) + NaCl(aq) -> AgCl(s)↓ + NaNO3(aq)',
      reactionType: 'Precipitation',
      resultColor: '#f1f5f9',
      hasPrecipitate: true,
      precipitateColor: '#ffffff',
      hasGasBubbles: false,
      exothermicHeat: 0.2,
      observation: 'Instant curdy white Silver Chloride precipitate settles to the beaker bottom.',
    },
    'BaCl2+H2SO4': {
      equation: 'BaCl2(aq) + H2SO4(aq) -> BaSO4(s)↓ + 2HCl(aq)',
      reactionType: 'Sulfate Precipitation',
      resultColor: '#f8fafc',
      hasPrecipitate: true,
      precipitateColor: '#ffffff',
      hasGasBubbles: false,
      exothermicHeat: 0.3,
      observation: 'Dense milky white Barium Sulfate suspension forms rapidly.',
    },
    'CuSO4+NaOH': {
      equation: 'CuSO4(aq) + 2NaOH(aq) -> Cu(OH)2(s)↓ + Na2SO4(aq)',
      reactionType: 'Transition Hydroxide Precipitation',
      resultColor: '#38bdf8',
      hasPrecipitate: true,
      precipitateColor: '#0284c7',
      hasGasBubbles: false,
      exothermicHeat: 0.2,
      observation: 'Gelatinous sky-blue Copper(II) Hydroxide precipitate forms in azure solution.',
    },
    'CuSO4+Fe': {
      equation: 'CuSO4(aq) + Fe(s) -> FeSO4(aq) + Cu(s)↓',
      reactionType: 'Single Displacement Redox',
      resultColor: '#86efac',
      hasPrecipitate: true,
      precipitateColor: '#b45309',
      hasGasBubbles: false,
      exothermicHeat: 0.45,
      observation: 'Blue solution shifts pale green as metallic reddish Copper plates onto Iron.',
    },
    'FeCl3+KSCN': {
      equation: '[Fe(H2O)6]3+(aq) + SCN-(aq) ⇌ [Fe(H2O)5(SCN)]2+(aq) + H2O',
      reactionType: 'Complex Ion Coordination Equilibrium',
      resultColor: '#991b1b',
      hasPrecipitate: false,
      hasGasBubbles: false,
      exothermicHeat: 0.15,
      observation: 'Solution turns deep blood-red due to hexaaquathiocyanatoiron(III) complex formation.',
    },
    'HCl+NaHCO3': {
      equation: 'NaHCO3(s) + HCl(aq) -> NaCl(aq) + H2O(l) + CO2(g)↑',
      reactionType: 'Acid-Bicarbonate Effervescence',
      resultColor: '#e0f2fe',
      hasPrecipitate: false,
      hasGasBubbles: true,
      exothermicHeat: 0.1,
      observation: 'Vigorous fizzing as Carbon Dioxide gas bubbles escape rapidly.',
    },
    'CaCO3+HCl': {
      equation: 'CaCO3(s) + 2HCl(aq) -> CaCl2(aq) + H2O(l) + CO2(g)↑',
      reactionType: 'Acid-Carbonate Reaction',
      resultColor: '#e2e8f0',
      hasPrecipitate: false,
      hasGasBubbles: true,
      exothermicHeat: 0.25,
      observation: 'Brisk CO2 effervescence dissolves solid Calcium Carbonate.',
    },
    'HCl+Mg': {
      equation: 'Mg(s) + 2HCl(aq) -> MgCl2(aq) + H2(g)↑',
      reactionType: 'Metal-Acid Redox',
      resultColor: '#e0f2fe',
      hasPrecipitate: false,
      hasGasBubbles: true,
      exothermicHeat: 0.75,
      observation: 'Rapid Hydrogen gas evolution accompanied by noticeable exothermic heat.',
    },
    'HCl+Zn': {
      equation: 'Zn(s) + 2HCl(aq) -> ZnCl2(aq) + H2(g)↑',
      reactionType: 'Metal-Acid Redox',
      resultColor: '#e2e8f0',
      hasPrecipitate: false,
      hasGasBubbles: true,
      exothermicHeat: 0.55,
      observation: 'Steady stream of Hydrogen bubbles rising from Zinc granules.',
    },
    'H2O+Na': {
      equation: '2Na(s) + 2H2O(l) -> 2NaOH(aq) + H2(g)↑',
      reactionType: 'Alkali Metal Exothermic Redox',
      resultColor: '#bae6fd',
      hasPrecipitate: false,
      hasGasBubbles: true,
      exothermicHeat: 0.98,
      observation: 'Intense exothermic reaction releasing Hydrogen gas and alkaline NaOH.',
    },
    'H2O2+KMnO4': {
      equation: '2KMnO4 + 5H2O2 + 3H2SO4 -> K2SO4 + 2MnSO4 + 5O2(g)↑ + 8H2O',
      reactionType: 'Redox Oxygen Evolution',
      resultColor: '#f5d0fe',
      hasPrecipitate: true,
      precipitateColor: '#581c87',
      hasGasBubbles: true,
      exothermicHeat: 0.85,
      observation: 'Deep purple permanganate decolorizes rapidly while releasing dense Oxygen gas.',
    },
    'HCl+NaOH': {
      equation: 'HCl(aq) + NaOH(aq) -> NaCl(aq) + H2O(l)',
      reactionType: 'Strong Acid-Base Neutralization',
      resultColor: '#bae6fd',
      hasPrecipitate: false,
      hasGasBubbles: false,
      exothermicHeat: 0.65,
      observation: 'Clean exothermic neutralization (ΔH ≈ -57.3 kJ/mol) forming aqueous salt and water.',
    },
    'C2H5OH+O2': {
      equation: 'C2H5OH(l) + 3O2(g) -> 2CO2(g) + 3H2O(g)',
      reactionType: 'Complete Combustion',
      resultColor: '#fb923c',
      hasPrecipitate: false,
      hasGasBubbles: true,
      exothermicHeat: 0.95,
      observation: 'High-energy oxidation releasing heat, CO2, and water vapor.',
    },
    'Ca(OH)2+CO2': {
      equation: 'Ca(OH)2(aq) + CO2(g) -> CaCO3(s)↓ + H2O(l)',
      reactionType: 'Limewater Carbonation',
      resultColor: '#f1f5f9',
      hasPrecipitate: true,
      precipitateColor: '#ffffff',
      hasGasBubbles: false,
      exothermicHeat: 0.2,
      observation: 'Clear limewater turns cloudy white as insoluble Calcium Carbonate forms.',
    },
  };

  if (exact[key]) return exact[key];
  const a = CHEM_REAGENTS.find((r) => r.id === reagentA) || CHEM_REAGENTS[0];
  const b = CHEM_REAGENTS.find((r) => r.id === reagentB) || CHEM_REAGENTS[1];
  if (reagentA === reagentB) {
    return {
      equation: `${a.formula}(${a.state}) — Pure Sample`,
      reactionType: 'No Reaction (Identical Species)',
      resultColor: a.color,
      hasPrecipitate: false,
      hasGasBubbles: false,
      exothermicHeat: 0,
      observation: `Two portions of ${a.name} remain in equilibrium without chemical transformation.`,
    };
  }
  const cats = [a.category, b.category].sort().join('+');
  if (cats === 'acid+base') {
    return {
      equation: `${a.formula} + ${b.formula} -> Salt + H2O(l)`,
      reactionType: 'Acid-Base Neutralization',
      resultColor: '#bae6fd',
      hasPrecipitate: false,
      hasGasBubbles: false,
      exothermicHeat: 0.6,
      observation: `Proton transfer between ${a.name} and ${b.name} releases enthalpy of neutralization.`,
    };
  }
  if (cats === 'acid+metal') {
    return {
      equation: `${a.formula} + ${b.formula} -> Metal Salt(aq) + H2(g)↑`,
      reactionType: 'Metal-Acid Displacement',
      resultColor: '#cbd5e1',
      hasPrecipitate: false,
      hasGasBubbles: true,
      exothermicHeat: 0.65,
      observation: 'Active metal reduces H+ ions from the acid, evolving Hydrogen gas bubbles.',
    };
  }
  if (cats.includes('oxidizer') && (cats.includes('metal') || cats.includes('organic'))) {
    return {
      equation: `${a.formula} + ${b.formula} -> Oxidized Products`,
      reactionType: 'Exothermic Redox Oxidation',
      resultColor: '#fde68a',
      hasPrecipitate: false,
      hasGasBubbles: true,
      exothermicHeat: 0.8,
      observation: 'Electron transfer oxidation drives rapid gas evolution and thermal release.',
    };
  }
  if (cats === 'salt+salt') {
    return {
      equation: `${a.formula}(aq) + ${b.formula}(aq) ⇌ Ion Exchange Equilibrium`,
      reactionType: 'Aqueous Ion Exchange',
      resultColor: a.color === '#f8fafc' ? b.color : a.color,
      hasPrecipitate: true,
      precipitateColor: '#e2e8f0',
      hasGasBubbles: false,
      exothermicHeat: 0.15,
      observation: `Cations and anions exchange in solution forming a suspended salt precipitate between ${a.name} and ${b.name}.`,
    };
  }
  return {
    equation: `${a.formula} + ${b.formula} -> Homogeneous Mixture`,
    reactionType: 'Physical Solution Dispersion',
    resultColor: a.color,
    hasPrecipitate: false,
    hasGasBubbles: false,
    exothermicHeat: 0.05,
    observation: `${a.name} and ${b.name} mix smoothly under ambient STP kinetic conditions.`,
  };
}

export const CODING_LANGUAGES: Record<CodingLanguageSpec['id'], CodingLanguageSpec> = {
  Python: {
    id: 'Python',
    starter: `def fib_sequence(n: int):
    seq = [0, 1]
    while len(seq) < n:
        seq.append(seq[-1] + seq[-2])
    return seq[:n]

n = 10
print(f"First {n} Fibonacci numbers:", fib_sequence(n))`,
    sampleStdin: '10',
    prompts: [
      'Binary search with step-by-step index trace',
      'Sieve of Eratosthenes prime finder up to N',
      'Pomodoro study efficiency calculator from list input',
      'BFS shortest path on an unweighted graph',
    ],
  },
  'C++': {
    id: 'C++',
    starter: `#include <iostream>
#include <vector>
#include <numeric>
using namespace std;

int main() {
    int n = 12;
    vector<int> vals(n);
    iota(vals.begin(), vals.end(), 1);
    long long sum = 0;
    for (int v : vals) sum += 1LL * v * v;
    cout << "Sum of squares 1.." << n << " = " << sum << endl;
    return 0;
}`,
    sampleStdin: '12',
    prompts: [
      'Dijkstra shortest path using priority_queue',
      'Merge sort with inversion count',
      'Balanced parentheses checker using std::stack',
      'Matrix multiplication for 2x2 kinematics transform',
    ],
  },
  JavaScript: {
    id: 'JavaScript',
    starter: `const sessions = [
  { topic: "Calculus", mins: 50 },
  { topic: "C++ Lab", mins: 65 },
  { topic: "Physics", mins: 40 },
];
const total = sessions.reduce((acc, s) => acc + s.mins, 0);
console.log("Total Study Minutes:", total);
console.log("Top Session:", [...sessions].sort((a, b) => b.mins - a.mins)[0].topic);`,
    sampleStdin: '',
    prompts: [
      'Debounce and memoize helper with timing benchmark',
      'LRU Cache class using JavaScript Map',
      'Topological sort for prerequisite study courses',
      'Parse JSON array and compute weighted GPA',
    ],
  },
  Java: {
    id: 'Java',
    starter: `import java.util.*;
public class Main {
    public static void main(String[] args) {
        List<Integer> scores = Arrays.asList(88, 94, 79, 97, 91);
        double avg = scores.stream().mapToInt(Integer::intValue).average().orElse(0.0);
        System.out.printf("Mean Exam Score: %.2f%%%n", avg);
    }
}`,
    sampleStdin: '',
    prompts: [
      'Generic Stack<T> implementation with push/pop/peek',
      'Student Gradebook HashMap sorter using Comparator',
      'Thread-safe Singleton StudyTimer pattern',
      'Palindrome and anagram checker with clean helpers',
    ],
  },
  HTML: {
    id: 'HTML',
    starter: `<main style="font-family: system-ui, sans-serif; padding: 24px; max-width: 520px; margin: 0 auto; color: #0f172a;">
  <h1 style="margin: 0 0 6px; font-size: 22px;">STEM Focus Sprint Card</h1>
  <p style="margin: 0 0 16px; font-size: 13px; color: #475569;">Interactive HTML5 preview with live DOM events.</p>
  <button id="btn" onclick="count++; document.getElementById('out').textContent='Completed sprints: '+count;" style="background:#6C5CE7;color:#fff;border:none;padding:10px 16px;border-radius:8px;font-size:13px;font-weight:700;cursor:pointer;">
    Log 25m Sprint
  </button>
  <p id="out" style="margin-top:12px;font-size:13px;font-weight:700;color:#4737C9;">Completed sprints: 0</p>
  <script>let count = 0;</script>
</main>`,
    sampleStdin: '',
    prompts: [
      'Responsive pricing & feature comparison table',
      'Interactive Pomodoro countdown widget in HTML/JS',
      'Accessible quiz card with instant feedback highlight',
      'Clean study timetable layout with semantic HTML tags',
    ],
  },
  CSS: {
    id: 'CSS',
    starter: `.grid-shell {
  display: grid;
  grid-template-columns: repeat(auto-fit, minmax(140px, 1fr));
  gap: 14px;
  padding: 20px;
  font-family: system-ui, sans-serif;
}
.metric-card {
  background: #ffffff;
  border: 2px solid #E4E2F2;
  border-radius: 12px;
  padding: 16px;
}
.metric-card h3 { margin: 0 0 4px; font-size: 14px; color: #191536; }
.metric-card p { margin: 0; font-size: 12px; color: #48436E; }`,
    sampleStdin: '',
    prompts: [
      'Minimal Swiss bento dashboard grid with hover states',
      'Smooth pure-CSS animated progress bar & pulse dot',
      'Clean responsive navigation bar using Flexbox',
      'Glass-free crisp card deck with tabular stats layout',
    ],
  },
};

export const CODING_COURSES: CodingCourseTrack[] = [
  {
    id: 'cpp',
    name: 'C++',
    subtitle: 'Systems, STL Vectors, Memory & Object-Oriented Programming',
    lessons: [
      {
        id: 'cpp-1',
        title: '1. Variables, I/O & Fast Loops',
        durationMin: 15,
        summary: 'Learn typed variables (int, double, string), std::cout output streams, and deterministic for-loops in C++.',
        keyPoints: [
          'Include <iostream> for std::cout and std::endl.',
          'Prefer range-based for loops or typed index loops.',
          'Always initialize numeric accumulators (e.g., int sum = 0;) before accumulating.',
        ],
        starterCode: `#include <iostream>
using namespace std;
int main() {
    int total = 0;
    for (int i = 1; i <= 5; i++) {
        total += i * i;
        cout << "Step " << i << " -> total = " << total << endl;
    }
    return 0;
}`,
        goal: 'Compute and print the sum of squares from 1 to 5.',
        checkpointQuestion: 'Which header provides std::cout and std::endl in standard C++?',
        checkpointOptions: ['<stdio.h>', '<iostream>', '<vector>', '<string>'],
        correctOptionIndex: 1,
      },
      {
        id: 'cpp-2',
        title: '2. Functions & std::vector',
        durationMin: 20,
        summary: 'Pass dynamic arrays safely using const references (const vector<int>&) to avoid unnecessary copying.',
        keyPoints: [
          'const vector<int>& prevents copying while protecting input data.',
          'Use .push_back(val) and .size() to grow and inspect vectors.',
        ],
        starterCode: `#include <iostream>
#include <vector>
using namespace std;
int maxScore(const vector<int>& scores) {
    int best = scores[0];
    for (int s : scores) if (s > best) best = s;
    return best;
}
int main() {
    vector<int> scores = {78, 92, 85, 97, 88};
    cout << "Highest Score: " << maxScore(scores) << endl;
    return 0;
}`,
        goal: 'Return the highest element in a vector using a const reference parameter.',
        checkpointQuestion: 'Why pass a std::vector as const vector<int>& to a read-only function?',
        checkpointOptions: [
          'It deletes the vector after return',
          'It avoids copying the vector and prevents accidental mutation',
          'It converts integers to floats automatically',
          'It is required only in C++98',
        ],
        correctOptionIndex: 1,
      },
      {
        id: 'cpp-3',
        title: '3. Classes, Constructors & Encapsulation',
        durationMin: 25,
        summary: 'Model domain entities with private fields, member initializer lists, and clean public methods.',
        keyPoints: [
          'Member initializer lists initialize fields directly before the constructor body.',
          'Mark read-only getters as const methods.',
        ],
        starterCode: `#include <iostream>
#include <string>
using namespace std;
class Hero {
private:
    string name;
    int hp;
public:
    Hero(string n, int h) : name(n), hp(h) {}
    void takeDamage(int dmg) { hp = (hp - dmg < 0) ? 0 : hp - dmg; }
    void status() const { cout << name << " HP: " << hp << endl; }
};
int main() {
    Hero mage("Aria", 100);
    mage.takeDamage(35);
    mage.status();
    return 0;
}`,
        goal: 'Create a Hero class with encapsulated HP and safe damage clamping.',
        checkpointQuestion: 'What does placing const after a member method signature (void status() const) guarantee?',
        checkpointOptions: [
          'The method runs twice as fast',
          'The method cannot modify non-mutable member variables of the object',
          'The object becomes global',
          'The method cannot print output',
        ],
        correctOptionIndex: 1,
      },
    ],
  },
  {
    id: 'javascript',
    name: 'JavaScript',
    subtitle: 'ES6+, Array Pipelines, Closures & Live Console Runner',
    lessons: [
      {
        id: 'js-1',
        title: '1. Array map, filter & reduce Pipelines',
        durationMin: 20,
        summary: 'Transform arrays immutably with .filter(), .map(), and .reduce() directly in the sandboxed JS runner.',
        keyPoints: [
          'map transforms each item; filter keeps items matching a predicate; reduce aggregates into a single value.',
          'Avoid mutating original arrays inside functional pipelines.',
        ],
        starterCode: `const sessions = [
  { subject: 'C++', minutes: 45 },
  { subject: 'HTML', minutes: 20 },
  { subject: 'Java', minutes: 60 },
];
const totalFocused = sessions
  .filter(s => s.minutes >= 30)
  .map(s => s.minutes)
  .reduce((acc, m) => acc + m, 0);
console.log('Deep sessions >=30m total:', totalFocused, 'mins');`,
        goal: 'Run the JavaScript live, then change the filter threshold or add another session object.',
        checkpointQuestion: 'What does Array.prototype.filter() return?',
        checkpointOptions: [
          'A single boolean',
          'A new array containing only elements where the callback returned truthy',
          'The index of the last item',
          'It mutates the original array in place',
        ],
        correctOptionIndex: 1,
      },
    ],
  },
  {
    id: 'python',
    name: 'Python',
    subtitle: 'Clean Syntax, List Comprehensions, Dictionaries & Algorithms',
    lessons: [
      {
        id: 'py-1',
        title: '1. Dictionaries & List Comprehensions',
        durationMin: 15,
        summary: 'Express concise data transformations in Pythonic style and verify outputs cleanly.',
        keyPoints: [
          'List comprehensions [expr for x in iterable if cond] replace verbose append loops.',
          'Dictionaries provide O(1) average lookup by key.',
        ],
        starterCode: `study_hours = {"Math": 4.5, "C++": 3.0, "Physics": 2.0, "HTML": 1.5}
high_focus = [subj for subj, hrs in study_hours.items() if hrs >= 2.5]
print("High focus subjects:", high_focus)
print("Total hours:", sum(study_hours.values()))`,
        goal: 'Filter high-focus subjects and compute total hours using Python built-ins.',
        checkpointQuestion: 'What does sum(study_hours.values()) return for a Python dict with numeric values?',
        checkpointOptions: [
          'The number of keys',
          'The arithmetic sum of all dictionary values',
          'A sorted list of keys',
          'A TypeError always',
        ],
        correctOptionIndex: 1,
      },
    ],
  },
];

export const FORMULA_SNIPER_QUESTIONS = [
  { clue: 'Chemical symbol for Potassium', answer: 'K', options: ['K', 'P', 'Pt', 'Po'] },
  { clue: 'SI unit of Electrical Resistance', answer: 'Ohm (Ω)', options: ['Ohm (Ω)', 'Volt (V)', 'Tesla (T)', 'Watt (W)'] },
  { clue: 'Kinetic Energy Formula', answer: '½ m v²', options: ['½ m v²', 'm g h', 'm a', 'F · d / t'] },
  { clue: 'Ideal Gas Law Equation', answer: 'PV = nRT', options: ['PV = nRT', 'P₁T₁ = P₂T₂', 'ΔG = ΔH + T', 'q = m·c'] },
  { clue: 'Derivative of sin(x)', answer: 'cos(x)', options: ['cos(x)', '-cos(x)', 'tan(x)', 'sec²(x)'] },
  { clue: 'Element with atomic number 79', answer: 'Gold (Au)', options: ['Gold (Au)', 'Silver (Ag)', 'Mercury (Hg)', 'Lead (Pb)'] },
  { clue: 'Integral of 1/x dx', answer: 'ln|x| + C', options: ['ln|x| + C', 'x²/2 + C', '-1/x² + C', 'e^x + C'] },
  { clue: 'Speed of light in vacuum (approx)', answer: '3.0 × 10⁸ m/s', options: ['3.0 × 10⁸ m/s', '9.81 m/s²', '6.02 × 10²³', '1.6 × 10⁻¹⁹'] },
  { clue: 'pH of a neutral 25°C aqueous solution', answer: '7.0', options: ['7.0', '0.0', '14.0', '5.5'] },
  { clue: 'Momentum formula (p)', answer: 'm · v', options: ['m · v', 'F · v', '½ k x²', 'I · R'] },
];

export const CODE_OUTPUT_PUZZLES = [
  {
    lang: 'Python',
    code: 'nums = [2, 4, 6, 8]\nprint(sum(x for x in nums if x > 4))',
    options: ['14', '20', '12', '[6, 8]'],
    answer: '14',
  },
  {
    lang: 'C++',
    code: 'int a = 5, b = 2;\ncout << (a / b) << " " << (a % b);',
    options: ['2 1', '2.5 1', '2 2', '3 1'],
    answer: '2 1',
  },
  {
    lang: 'JavaScript',
    code: 'const arr = [1, 2, 3];\nconsole.log(arr.map(x => x * 2).filter(x => x > 3).length);',
    options: ['2', '3', '1', '6'],
    answer: '2',
  },
  {
    lang: 'Python',
    code: 's = "STEMRPG"\nprint(s[1:4])',
    options: ['TEM', 'STE', 'EMR', 'TEMR'],
    answer: 'TEM',
  },
  {
    lang: 'C++',
    code: 'int x = 3;\nfor (int i = 0; i < 3; i++) x += i;\ncout << x;',
    options: ['6', '9', '3', '7'],
    answer: '6',
  },
  {
    lang: 'Java',
    code: 'String a = "Hi";\nString b = a + 3 + 4;\nSystem.out.println(b);',
    options: ['Hi34', 'Hi7', '7Hi', 'Compile Error'],
    answer: 'Hi34',
  },
];

export const STEM_MEMORY_PAIRS = [
  { id: 'au', a: 'Au', b: 'Gold' },
  { id: 'na', a: 'Na', b: 'Sodium' },
  { id: 'f', a: 'F = m·a', b: 'Newton II' },
  { id: 'v', a: 'V = I·R', b: "Ohm's Law" },
  { id: 'pv', a: 'PV = nRT', b: 'Ideal Gas' },
  { id: 'e', a: 'E = mc²', b: 'Relativity' },
  { id: 'fe', a: 'Fe', b: 'Iron' },
  { id: 'w', a: 'v = f·λ', b: 'Wave Speed' },
];

export function generateEquationBlitzQuestion(round: number): {
  prompt: string;
  options: number[];
  answer: number;
} {
  const mode = Math.floor(Math.random() * 4);
  let prompt = '';
  let answer = 0;
  if (mode === 0) {
    const a = 6 + Math.floor(Math.random() * (12 + round * 2));
    const b = 4 + Math.floor(Math.random() * (10 + round));
    answer = a * b;
    prompt = `${a} × ${b} = ?`;
  } else if (mode === 1) {
    const x = 3 + Math.floor(Math.random() * 14);
    const m = 2 + Math.floor(Math.random() * 5);
    const c = 4 + Math.floor(Math.random() * 11);
    const rhs = m * x + c;
    answer = x;
    prompt = `Solve x: ${m}x + ${c} = ${rhs}`;
  } else if (mode === 2) {
    const m = 2 + Math.floor(Math.random() * 9);
    const a = 3 + Math.floor(Math.random() * 8);
    answer = m * a;
    prompt = `Physics F = m·a (m=${m}kg, a=${a}m/s²)`;
  } else {
    const v = 4 + Math.floor(Math.random() * 12);
    const t = 2 + Math.floor(Math.random() * 7);
    answer = v * t;
    prompt = `Distance d = v·t (v=${v}m/s, t=${t}s)`;
  }

  const opts = new Set<number>([answer]);
  while (opts.size < 4) {
    const delta = (Math.floor(Math.random() * 7) - 3) * (answer > 20 ? 3 : 1);
    opts.add(Math.max(1, answer + (delta === 0 ? 4 : delta)));
  }
  return {
    prompt,
    options: Array.from(opts).sort(() => Math.random() - 0.5),
    answer,
  };
}

export function createInitialAchieversProfile(userId: string, displayName: string): AchieversProfileState {
  const now = new Date().toISOString();
  const boss = RPG_BOSSES[0];
  const defaultGoals: AchieversGoal[] = [
    {
      id: 'goal-init-1',
      title: 'Solve 5 Kinematics or Calculus active-recall problems',
      timeframe: 'daily',
      category: 'study',
      completed: false,
      xpReward: 40,
      goldReward: 25,
      bossDamage: 95,
      createdAt: now,
    },
    {
      id: 'goal-init-2',
      title: 'Complete 25-minute Bodyweight Conditioning or Mobility Circuit',
      timeframe: 'daily',
      category: 'workout',
      completed: false,
      xpReward: 45,
      goldReward: 30,
      bossDamage: 110,
      createdAt: now,
    },
    {
      id: 'goal-init-3',
      title: 'Run 2 reactions in the 3D Chemistry Beaker Lab & log observations',
      timeframe: 'weekly',
      category: 'study',
      completed: false,
      xpReward: 80,
      goldReward: 50,
      bossDamage: 180,
      createdAt: now,
    },
    {
      id: 'goal-init-4',
      title: 'Maintain 85%+ accuracy on Weekly Cohort Test',
      timeframe: 'monthly',
      category: 'study',
      completed: false,
      xpReward: 160,
      goldReward: 95,
      bossDamage: 320,
      createdAt: now,
    },
    {
      id: 'goal-init-5',
      title: 'Master full Calculus, Physics & Conditioning annual benchmark',
      timeframe: 'yearly',
      category: 'general',
      completed: false,
      xpReward: 400,
      goldReward: 250,
      bossDamage: 650,
      createdAt: now,
    },
  ];

  const defaultSchedule: AchieversScheduleItem[] = [
    { id: 'sch-1', day: 'Mon', time: '08:00', title: 'Multivariable Calculus Deep Block', category: 'study', durationMin: 50 },
    { id: 'sch-2', day: 'Mon', time: '17:30', title: 'Upper Body Strength & Core', category: 'workout', durationMin: 40 },
    { id: 'sch-3', day: 'Tue', time: '09:00', title: '3D Chemistry Kinetics & Stoichiometry', category: 'lab', durationMin: 45 },
    { id: 'sch-4', day: 'Wed', time: '16:00', title: 'Mistake Bank & Flashcards Review', category: 'review', durationMin: 35 },
    { id: 'sch-5', day: 'Thu', time: '08:30', title: 'Physics Projectile & Vector Lab', category: 'lab', durationMin: 45 },
    { id: 'sch-6', day: 'Fri', time: '17:00', title: 'HIIT Conditioning & Python Sandbox', category: 'workout', durationMin: 40 },
  ];

  const defaultFlashcards: AchieversFlashcard[] = [
    {
      id: 'fc-1',
      front: 'Newton’s Second Law (Constant & Variable Mass)',
      back: 'F_net = dp/dt = m·a (when mass m is constant)',
      subject: 'Physics',
      intervalDays: 1,
      easeFactor: 2.5,
      reps: 0,
      nextReviewAt: now,
      source: 'manual',
    },
    {
      id: 'fc-2',
      front: 'Le Chatelier’s Principle under Increasing Pressure',
      back: 'Gas-phase equilibrium shifts toward the side with fewer total moles of gas.',
      subject: 'Chemistry',
      intervalDays: 1,
      easeFactor: 2.5,
      reps: 0,
      nextReviewAt: now,
      source: 'manual',
    },
    {
      id: 'fc-3',
      front: 'Chain Rule for Composite Functions d/dx [f(g(x))]',
      back: "f'(g(x)) · g'(x)",
      subject: 'Mathematics',
      intervalDays: 1,
      easeFactor: 2.5,
      reps: 0,
      nextReviewAt: now,
      source: 'manual',
    },
  ];

  return {
    userId,
    displayName,
    rpgClass: 'Mage',
    level: 1,
    xp: 120,
    gold: 180,
    hp: 100,
    maxHp: 100,
    intelligence: RPG_CLASSES.Mage.baseInt,
    strength: RPG_CLASSES.Mage.baseStr,
    streakDays: 1,
    arenaStreak: 0,
    totalStudyHours: 1.5,
    bossDamageDealt: 0,
    currentBossId: boss.id,
    currentBossHp: boss.maxHp,
    currentBossMaxHp: boss.maxHp,
    phoenixFeathers: 1,
    healthPotions: 1,
    freezeShields: 1,
    equippedGear: [],
    activePet: null,
    insightBuffActive: false,
    insightBuffSummary: null,
    isLowEnergy: false,
    dailyChestClaimedDate: null,
    badges: [],
    completedQuestIds: [],
    completedCodingLessons: [],
    lastQuestChainStep: 0,
    miniGamePbs: { blitz: 0, memory: 0, reflex: 0, sniper: 0, code: 0 },
    goals: defaultGoals,
    schedule: defaultSchedule,
    flashcards: defaultFlashcards,
    mistakes: [],
    workoutLogs: [],
    updatedAt: now,
  };
}

export function createInitialAchieversGlobalState(): AchieversGlobalState {
  const now = Date.now();
  const bounties: AchieversBounty[] = [
    {
      id: 'bounty-1',
      title: 'Clear 3D Kinematics Trajectory Calibration Siege',
      subject: 'physics',
      targetDamage: 1200,
      currentDamage: 480,
      goldReward: 90,
      xpReward: 140,
      claimedByUserIds: [],
      completedByUserIds: [],
      createdBy: 'Cohort Command',
      createdAt: new Date(now).toISOString(),
    },
    {
      id: 'bounty-2',
      title: 'Team Equilibrium Lab: Log 3 Exothermic Reactions',
      subject: 'chemistry',
      targetDamage: 900,
      currentDamage: 300,
      goldReward: 75,
      xpReward: 120,
      claimedByUserIds: [],
      completedByUserIds: [],
      createdBy: 'Cohort Command',
      createdAt: new Date(now).toISOString(),
    },
    {
      id: 'bounty-3',
      title: 'Iron Conditioning Circuit: 25m High-Intensity Push',
      subject: 'workout',
      targetDamage: 1000,
      currentDamage: 420,
      goldReward: 85,
      xpReward: 130,
      claimedByUserIds: [],
      completedByUserIds: [],
      createdBy: 'Cohort Command',
      createdAt: new Date(now).toISOString(),
    },
  ];

  const weeklyTopics: AchieversTopicCandidate[] = [
    { id: 'topic-kinematics', title: 'Projectile Kinematics & Vector Dynamics', votes: 14, voterIds: [], proposedBy: 'Cohort' },
    { id: 'topic-thermo', title: 'Chemical Equilibrium & Thermodynamics', votes: 11, voterIds: [], proposedBy: 'Cohort' },
    { id: 'topic-calc', title: 'Multivariable Gradient Vectors & Integrals', votes: 16, voterIds: [], proposedBy: 'Cohort' },
    { id: 'topic-ds', title: 'Algorithms, C++ STL & Complexity', votes: 9, voterIds: [], proposedBy: 'Cohort' },
  ];

  return {
    seasonId: 'season1',
    raid: {
      bossName: 'Chronos Leviathan',
      bossTitle: 'Apex Global Cohort Raid Guardian',
      roundNumber: 1,
      currentHp: 12500,
      maxHp: 15000,
      deadlineAtMs: now + 7 * 24 * 60 * 60 * 1000,
      lastOutcome: 'active',
      totalContributors: 8,
      recentStrikes: [
        { userId: 'seed-1', displayName: 'Elena Vance', damage: 420, at: new Date(now - 3600_000).toISOString() },
        { userId: 'seed-2', displayName: 'Marcus Chen', damage: 380, at: new Date(now - 7200_000).toISOString() },
      ],
    },
    bounties,
    weeklyTopics,
    activeWeeklyExam: null,
    updatedAt: new Date(now).toISOString(),
  };
}
