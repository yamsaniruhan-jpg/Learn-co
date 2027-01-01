import React, { useState, useMemo } from 'react';
import {
  BookOpen,
  Compass,
  Target,
  Clock,
  Bot,
  Sparkles,
  Calendar,
  Trophy,
  Award,
  Layers,
  CheckCircle2,
  HelpCircle,
  Search,
  ArrowRight,
  Flame,
  Zap,
  Brain,
  ShieldCheck,
  FileText,
  Volume2,
  Bookmark,
  Share2,
  ChevronRight,
  Lightbulb,
  GraduationCap,
  FlaskConical,
  Gauge,
  Sliders,
  Check,
  AlertCircle,
  Infinity as InfinityIcon,
  RotateCcw,
  KeyRound,
  Database,
  ExternalLink,
  Cpu,
  Mic,
  Users,
  LineChart,
  BarChart3,
  Eye,
  CheckCheck,
  Swords,
  Shapes,
} from 'lucide-react';
import { Card } from '../ui/Card';
import { Button } from '../ui/Button';
import { Badge } from '../ui/Badge';

interface UserGuideViewProps {
  onNavigateToTab: (tabId: string, context?: any) => void;
}

type GuideTab = 'limits' | 'features' | 'ami' | 'ai-tools' | 'achievers' | 'quickstart' | 'workflows' | 'faq';
type FilterCategory = 'all' | 'ai' | 'limits' | 'practice' | 'community' | 'tools';

interface QuotaItem {
  feature: string;
  category: string;
  dailyLimit: string;
  unit: string;
  resetCycle: string;
  rationale: string;
  tabId: string;
  xpReward?: string;
  badgeColor: string;
}

const QUOTA_LIMITS: QuotaItem[] = [
  {
    feature: 'Creator Studio Artifacts',
    category: 'AI & Generation',
    dailyLimit: '3',
    unit: 'Artifacts / Day',
    resetCycle: 'Resets daily at 00:00 UTC',
    rationale: 'Generates deep, high-yield interactive flashcards, quizzes, and study guides without content overload.',
    tabId: 'create',
    xpReward: '+20 XP / Artifact',
    badgeColor: 'bg-tint text-brand-text dark:text-[#C4B5FD] border-[#B4A7F5] dark:border-tint-strong',
  },
  {
    feature: 'Gemini Socratic Copilot & Doubts',
    category: 'AI & Generation',
    dailyLimit: '25',
    unit: 'Doubts / Day',
    resetCycle: 'Resets daily at 00:00 UTC',
    rationale: 'Enforces cognitive struggle and invariant-based reasoning before consulting AI hints.',
    tabId: 'copilot',
    xpReward: '+5 XP / Clarification',
    badgeColor: 'bg-tint text-brand-text dark:text-[#C4B5FD] border-[#B4A7F5] dark:border-tint-strong',
  },
  {
    feature: 'AMI Assistant (Multimodal AI Suite)',
    category: 'AI & Generation',
    dailyLimit: 'Rate-Limited',
    unit: 'Voice, Agents, Research, Vision & Vault',
    resetCycle: 'Guest Preview + Signed-In Sync',
    rationale: 'Unified multimodal command center in Sidebar → AI & exam prep → AMI assistant (or ⌘K → AMI).',
    tabId: 'ami',
    xpReward: 'Memory Vault + Cloud Sync',
    badgeColor: 'bg-[#F0FFC2] text-[#2F3D00] dark:bg-[#232D00] dark:text-brand-text border-[#A3CC00] dark:border-[#789600]',
  },
  {
    feature: 'AI Tools Suite (6 Study Tools)',
    category: 'AI & Generation',
    dailyLimit: 'Credit-Metered',
    unit: 'Teacher, Doubt, Quiz, Notes, Revision & Grader',
    resetCycle: 'Cache & Question Bank hits cost 0 credits',
    rationale: 'Difficulty-calibrated (Beginner/Intermediate/Advanced) STEM workspace with 1-click Save to My Library and Flashcard Arena.',
    tabId: 'ai-tools',
    xpReward: 'Notes Library + Flashcards',
    badgeColor: 'bg-tint text-brand-text dark:text-[#C4B5FD] border-[#B4A7F5] dark:border-tint-strong',
  },
  {
    feature: 'Paced AI Study Plans',
    category: 'AI & Generation',
    dailyLimit: '2',
    unit: 'Custom Plans / Day',
    resetCycle: 'Resets daily at 00:00 UTC',
    rationale: 'Encourages sticking to an established paced roadmap before re-generating timelines.',
    tabId: 'planner',
    xpReward: '+30 XP / Plan',
    badgeColor: 'bg-[#E6F2FF] text-[#0E4A8A] dark:bg-[#102442] dark:text-[#93C5FD] border-[#93C5FD] dark:border-[#2B5AA6]',
  },
  {
    feature: 'Calibrated Practice Arena',
    category: 'Practice & Mastery',
    dailyLimit: '25',
    unit: 'Questions / Day',
    resetCycle: 'Resets daily at 00:00 UTC',
    rationale: 'Calibrated daily allowance to prevent binge-cramming and maximize long-term spaced retention.',
    tabId: 'practice',
    xpReward: '+10 to +25 XP / Question',
    badgeColor: 'bg-[#D9F7EA] text-[#0E5E40] dark:bg-[#113325] dark:text-[#6EE7B7] border-[#2FA87A] dark:border-[#1E6F54]',
  },
  {
    feature: 'Flash Check Streak Igniter',
    category: 'Practice & Mastery',
    dailyLimit: '1',
    unit: 'Attempt / Day (3 Qs in 60s)',
    resetCycle: 'Resets daily at 00:00 UTC',
    rationale: 'Daily 60-second rapid-fire recall drill to ignite focus and keep your consecutive streak alive.',
    tabId: 'practice',
    xpReward: '+15 XP & Streak +1',
    badgeColor: 'bg-[#FEF3C7] text-[#78350F] dark:bg-[#3A270B] dark:text-[#FCD34D] border-[#D97706] dark:border-[#996B15]',
  },
  {
    feature: 'Zen Focus Timer Sprints',
    category: 'Cognitive Stamina',
    dailyLimit: 'Unlimited',
    unit: 'Focus Blocks',
    resetCycle: 'Continuous',
    rationale: 'Binaural 40Hz Gamma & Brown Noise deep work sessions with verifiable progress tracking.',
    tabId: 'focus',
    xpReward: '+50 XP (25m), +100 XP (50m), +30 XP (Pulse)',
    badgeColor: 'bg-[#D9F7EA] text-[#0E5E40] dark:bg-[#113325] dark:text-[#6EE7B7] border-[#2FA87A] dark:border-[#1E6F54]',
  },
  {
    feature: 'Firebase Console & Leaderboard',
    category: 'Account & Persistence',
    dailyLimit: 'All Accounts',
    unit: '100% Synced Permanently',
    resetCycle: 'Permanent Storage',
    rationale: 'Every email or User ID registered is automatically written to Firebase Firestore and displayed forever on the Leaderboard.',
    tabId: 'leaderboard',
    xpReward: 'Weekly League Promotions',
    badgeColor: 'bg-[#E6F2FF] text-[#0E4A8A] dark:bg-[#102442] dark:text-[#93C5FD] border-[#93C5FD] dark:border-[#2B5AA6]',
  },
  {
    feature: 'Personal Mentorship Review',
    category: 'Community & Mentors',
    dailyLimit: 'Direct Review',
    unit: 'Instant 1-Click Acceptance',
    resetCycle: 'Real-time',
    rationale: 'Mentor applications are sent directly to the Mentorship panel for immediate review & approval.',
    tabId: 'mentor',
    xpReward: '+150 XP / Mentorship',
    badgeColor: 'bg-[#FFE0E2] text-[#9E1C24] dark:bg-[#361116] dark:text-[#FCA5A5] border-[#E53935] dark:border-[#991B1B]',
  },
  {
    feature: 'Virtual Simulations & 3D Labs',
    category: '3D Visualization',
    dailyLimit: 'Unlimited',
    unit: '13 Interactive Labs',
    resetCycle: 'Unlimited Access',
    rationale: 'Real-time 3D coordinate spaces for calculus, AI loss surfaces, 3D Chemistry Beaker Mixer & Kinetics, 3D Physics Trajectory & Vectors, SN2, and wave optics.',
    tabId: 'simulations',
    xpReward: '+20 XP / Lab Exploration',
    badgeColor: 'bg-tint text-brand-text dark:text-[#C4B5FD] border-[#B4A7F5] dark:border-tint-strong',
  },
  {
    feature: 'Achievers RPG Hub (Arena, Mentors, Coding)',
    category: 'Gamification & AI',
    dailyLimit: 'Unlimited RPG / Rate-Limited AI',
    unit: 'Solo Boss, Global Raid, 6 Mentors, 5 Games, 6-Lang Coding & SM-2 Vault',
    resetCycle: 'Guest Preview + Cloud SQL Sync',
    rationale: 'Accessed via Left Sidebar ("Achievers RPG"), Dashboard ("Achievers" tile), or Mobile Drawer — unifies study & workout quests with RPG progression.',
    tabId: 'achievers',
    xpReward: 'XP, Gold, Gear & 22 Badges',
    badgeColor: 'bg-[#F0FFC2] text-[#2F3D00] dark:bg-[#232D00] dark:text-brand-text border-[#A3CC00] dark:border-[#789600]',
  },
];

interface FeatureDetail {
  id: string;
  name: string;
  category: FilterCategory;
  icon: React.ComponentType<{ className?: string }>;
  tagline: string;
  description: string;
  dailyQuota: string;
  howToUse: string[];
  proTips: string[];
  tabId: string;
  actionText: string;
}

const ALL_FEATURES: FeatureDetail[] = [
  {
    id: 'creator',
    name: 'Creator Studio & Artifact Generator',
    category: 'ai',
    icon: Sparkles,
    tagline: 'Turn raw syllabi, lecture notes, or textbooks into structured study assets.',
    description:
      'Creator Studio leverages Gemini AI to generate interactive flashcard decks, calibrated diagnostic quizzes, and structured revision summaries from your documents or pasted notes. It includes an automatic "LaTeX Free" mode for instant conversion of complex equations into readable plain English.',
    dailyQuota: '3 Artifacts / Day (Generous generation limit to ensure dense, focused study packages).',
    howToUse: [
      'Navigate to Creator Studio from the sidebar.',
      'Paste your course text or topic outline into the Source Intake box.',
      'Select your output format: Interactive Quiz, Flashcard Deck, or Study Guide.',
      'Toggle "LaTeX Free Text Mode" if you prefer readable plain text instead of dense LaTeX equations.',
      'Click "Generate Artifact with Gemini". Preview and export to Markdown or JSON.',
    ],
    proTips: [
      'Exported flashcards can be reviewed directly in the personal notebook.',
      'Combining 2–3 related concepts in one prompt produces comprehensive cross-discipline quizzes.',
    ],
    tabId: 'create',
    actionText: 'Launch Creator Studio',
  },
  {
    id: 'copilot',
    name: 'Omni Socratic AI Copilot & Doubt Solver',
    category: 'ai',
    icon: Bot,
    tagline: 'Invariant-based STEM tutor with full dialogue history archive.',
    description:
      'Omni Copilot never spoils final answers when in Socratic mode. It analyzes your misconceptions, points out physical conservation laws or boundary conditions, and guides you to the solution. The dedicated History tab allows you to download markdown records or purge your conversation data with one click.',
    dailyQuota: '25 AI Doubts / Day (Calibrated to encourage deep cognitive struggle before requesting hints).',
    howToUse: [
      'Open Omni Copilot or click "Ask Copilot" while viewing any practice question.',
      'Select your pedagogical mode: Socratic Hint, First Principles, Exam Derivation, or Code & ML.',
      'Type your question or attach a LaTeX equation.',
      'Switch to the "History" tab at any time to review past explanations, export to Markdown, or clear logs.',
    ],
    proTips: [
      'Use Socratic mode when practicing to build intuition for viva and oral exams.',
      'Click "Save All History" before clearing sessions to maintain an offline study journal.',
    ],
    tabId: 'copilot',
    actionText: 'Open Omni Copilot',
  },
  {
    id: 'ami',
    name: 'AMI Assistant — Advanced Multimodal Intelligence',
    category: 'ai',
    icon: Brain,
    tagline: 'Live Voice & Vision, 11 Specialized AI Agents, Grounded Web Research, Memory Vault, Workflows & Scenario Sim.',
    description:
      'Open from Sidebar → AI & exam prep → AMI assistant (or press ⌘K and search AMI). Houses 7 multimodal modules plus a live City Weather strip and Daily Brief / Session Prep generator.',
    dailyQuota: 'Signed-in accounts unlock full Live Voice, Web Research & Cloud Memory Sync; Guest Mode offers voice turns & local previews.',
    howToUse: [
      'Open AMI assistant from the sidebar (AI & exam prep) or via ⌘K.',
      'Check live Weather or click Daily Brief / Session Prep in the header to align priorities with your Memory Vault.',
      'In Live Voice, pick a voice persona (Zephyr, Puck, Charon, Kore, Fenrir) and press Start Live Voice (mic + optional 1 FPS webcam).',
      'Switch between 11 AI Agents (copy or pin replies), Web Research, Vision & Files, Memory Vault (search/filter), Workflows, and Scenario Sim.',
    ],
    proTips: [
      'Save exam dates, weak subjects, and formatting rules in Memory Vault so every Agent, Brief, and Research report remembers them.',
      'Attach files, drag PDFs/CSVs, or paste screenshots directly into AI Agents or Vision & Files for instant analysis.',
    ],
    tabId: 'ami',
    actionText: 'Open AMI Assistant',
  },
  {
    id: 'ai-tools',
    name: 'AI Tools Suite (6 Difficulty-Calibrated Tools)',
    category: 'ai',
    icon: Shapes,
    tagline: 'AI Teacher, Doubt Solver, Quiz Generator, Notes Maker, Revision Assistant & Written Test Evaluator.',
    description:
      'Six focused study generators controlled by a shared Beginner / Intermediate / Advanced difficulty toggle and transparent AI credit indicator. Question Bank and cache hits consume 0 credits, and outputs copy or save straight into My Library and Flashcards.',
    dailyQuota: 'Credit-metered when signed in; cached responses & Question Bank matches cost 0 credits.',
    howToUse: [
      'Open AI tools from the sidebar under AI & exam prep (or press ⌘K).',
      'Pick Beginner, Intermediate, or Advanced difficulty at the top right.',
      'Choose any tool: AI Teacher, Doubt Solver (with Subject & Guidance Style), Quiz Generator, Notes Maker, Revision Assistant, or Test Evaluator.',
      'Click Copy, Save Lesson / Solution / Cheat Sheet / Feedback, or Save Flashcard to archive results into your library.',
    ],
    proTips: [
      'In Revision Assistant, tap any detected weak-topic chip below the input to add decayed concepts into your day-by-day plan.',
      'Use Test Evaluator with an optional rubric before exams to spot missing proof steps and save the model solution.',
    ],
    tabId: 'ai-tools',
    actionText: 'Launch AI Tools Suite',
  },
  {
    id: 'practice',
    name: 'Calibrated Practice Arena',
    category: 'practice',
    icon: Target,
    tagline: '4,000 pre-seeded STEM problems with Bayesian mastery ratings.',
    description:
      'Spans Mathematics, Computer Science, Physics, and Chemistry. Every problem includes full LaTeX derivations, step-by-step hints, and an interactive Formula Inspector to inspect dimensional units and physical invariants.',
    dailyQuota: '25 Practice Questions / Day (Enforces spaced repetition and prevents cognitive burnout).',
    howToUse: [
      'Select your target subject from the Practice Arena navigation.',
      'Choose your difficulty tier or take the adaptive diagnostic test.',
      'Solve the problem on paper or with the scratchpad before submitting your answer.',
      'Click any formula to open the Formula Inspector for physical unit breakdown and dimensional checks.',
    ],
    proTips: [
      'Keep your daily streak alive by completing at least 5 questions every day.',
      'Incorrect answers are automatically routed to your Mastery Matrix for targeted spaced review.',
    ],
    tabId: 'practice',
    actionText: 'Enter Practice Arena',
  },
  {
    id: 'focus',
    name: 'Zen Focus Timer & Binaural Soundscapes',
    category: 'tools',
    icon: Clock,
    tagline: 'Deep work sprints with synthesized 40Hz Gamma and Brown Noise.',
    description:
      'Eliminate digital distractions with custom Pomodoro (25m) and Deep Work (50m) sprint clocks. Includes client-side synthesized soundscapes (Gamma 40Hz for attention stabilization, Brown Noise, and Cosmic Waves), a Distraction Dump scratchpad, and verified Focus Pulse XP awards.',
    dailyQuota: 'Unlimited Sprints (+50 XP for 25m, +100 XP for 50m, +30 XP per Focus Pulse).',
    howToUse: [
      'Open Zen Focus Timer from the sidebar or click the timer badge in the navbar.',
      'Choose your interval (25m Focus Block, 50m Deep Sprint, or custom).',
      'Toggle on Binaural Gamma 40Hz or Brown Noise (requires zero network bandwidth).',
      'Click "Log Focus Pulse" to instantly record verified study momentum and earn +30 XP.',
    ],
    proTips: [
      'Use the Distraction Dump box to jot down stray thoughts without switching browser tabs.',
      'Pair a 25-minute focus sprint with 5 practice problems for peak recall.',
    ],
    tabId: 'focus',
    actionText: 'Open Zen Focus Timer',
  },
  {
    id: 'simulations',
    name: 'Virtual Simulations & 3D Interactive Labs',
    category: 'practice',
    icon: FlaskConical,
    tagline: 'Three.js interactive laboratories for multivariable calculus, ML loss surfaces, and chemistry.',
    description:
      'Four interactive real-time 3D and physics laboratories: Calculus 3D Coordinate Lab ($z = x^2 + y^2$), AI 3D Convex Loss Optimizer with adjustable learning rate $\\alpha$, Organic Chemistry SN2 Backside Attack ($180^\\circ$ Walden Inversion), and Physics Pendulum Mechanics.',
    dailyQuota: 'Unlimited Free Exploration.',
    howToUse: [
      'Navigate to Virtual Simulations from the sidebar.',
      'Select any of the 4 interactive laboratories.',
      'Rotate, pan, and zoom 3D coordinate frames with your mouse or touch gestures.',
      'Adjust physical parameters (learning rate, surface curvature, pendulum mass) to watch real-time dynamics.',
    ],
    proTips: [
      'In the AI Loss Optimizer, set $\\alpha > 0.9$ to observe divergence and gradient explosion in real time.',
      'In the Calculus Lab, observe tangent gradient planes at saddle points.',
    ],
    tabId: 'simulations',
    actionText: 'Explore 3D Simulations',
  },
  {
    id: 'planner',
    name: 'Paced AI Study Planner',
    category: 'ai',
    icon: Calendar,
    tagline: 'Automated exam revision schedules tuned to your exam date and daily hours.',
    description:
      'Calculates the exact daily pacing required to cover all target STEM syllabus units before your exam date. Automatically spaces difficult concepts across days to prevent last-minute cramming.',
    dailyQuota: '2 Generated Study Plans / Day.',
    howToUse: [
      'Open Study Planner from the sidebar.',
      'Enter your upcoming exam date, target score, and daily study hours (e.g. 2 hours/day).',
      'Click "Generate Paced Roadmap".',
      'Review daily scheduled topics, mark tasks complete as you study, and monitor completion pacing.',
    ],
    proTips: [
      'Sync your study planner dates with your profile for cross-tab tracking.',
      'If your target exam date shifts, simply regenerate the plan to re-balance remaining topics.',
    ],
    tabId: 'planner',
    actionText: 'Open Study Planner',
  },
  {
    id: 'leaderboard',
    name: 'Global Leaderboard & Firebase Persistence',
    category: 'community',
    icon: Trophy,
    tagline: 'All registered accounts stored in Firebase Console and displayed forever.',
    description:
      'Every account signed in (via email or User ID) is automatically synchronized with Cloud Firestore (database: ai-studio-learnco-ea5511bf-17f5-45c1-a004-aa58035900a8) and displayed on the permanent leaderboard. Features 10 competitive leagues (Bronze to Immortal) with 3 divisions and weekly promotion zones.',
    dailyQuota: 'Permanent & Automatic (100% of registered accounts displayed forever).',
    howToUse: [
      'Sign in or register with your email or user ID.',
      'Your profile is immediately written to Firebase Firestore and placed on the leaderboard.',
      'Earn XP by completing practice questions, focus sprints, flash checks, and simulation labs.',
      'Check your rank and division standing across Daily, Weekly, and All-Time leaderboards.',
    ],
    proTips: [
      'Finishing in the Top 10 of your division guarantees weekly league promotion.',
      'All user achievements and XP are preserved permanently across browser sessions.',
    ],
    tabId: 'leaderboard',
    actionText: 'View Leaderboard',
  },
  {
    id: 'mentor',
    name: 'Personal Mentorship & 1-Click Acceptance',
    category: 'community',
    icon: GraduationCap,
    tagline: 'Direct 1-on-1 mentorship and instant mentor application review.',
    description:
      'Connect with experienced STEM mentors for 1-on-1 viva coaching and doubt resolution. Students wishing to mentor can submit their credentials. Submitted applications are delivered directly to the Mentorship panel, where administrators or users can review them and click "Accept Application & Make Mentor" for instant promotion.',
    dailyQuota: 'Direct Application Review & Instant Promotion Workflow.',
    howToUse: [
      'Open Personal Mentorship from the sidebar.',
      'Browse active verified mentors or click "Apply to Become a Mentor".',
      'Fill out your credentials and submit your application.',
      'Review pending applications directly on the Mentor Access card and click "Accept Application & Make Mentor" to activate mentor status immediately.',
    ],
    proTips: [
      'Verified mentors earn special profile badges and elevated permissions in peer study rooms.',
    ],
    tabId: 'mentor',
    actionText: 'Go to Mentorship',
  },
  {
    id: 'flash_check',
    name: '⚡ 60-Second Flash Check',
    category: 'practice',
    icon: Zap,
    tagline: 'Quick 3-question diagnostic to ignite your daily streak and earn +15 XP.',
    description:
      'Located directly in the top navigation bar. Test your rapid recall with 3 randomized diagnostic questions across mathematics and physics in under 60 seconds.',
    dailyQuota: '1 Attempt / Day (Instant +15 XP and daily streak preservation).',
    howToUse: [
      'Click the ⚡ Flash Check button in the top navigation bar at any time.',
      'Answer 3 rapid questions before the 60-second countdown expires.',
      'Receive instant feedback, earn +15 XP, and extend your consecutive streak.',
    ],
    proTips: [
      'Make Flash Check the very first thing you do each day to build an unbreakable study habit.',
    ],
    tabId: 'practice',
    actionText: 'Try Flash Check',
  },
  {
    id: 'matrix',
    name: 'Mastery Matrix & Knowledge Graph',
    category: 'tools',
    icon: BarChart3,
    tagline: 'Bayesian cognitive tracking across 12 STEM subdisciplines.',
    description:
      'Visualizes your real-time mastery scores, identify conceptual blind spots, and provides automated remediation paths for any equations or topics with low confidence ratings.',
    dailyQuota: 'Unlimited Real-Time Analytics.',
    howToUse: [
      'Navigate to Mastery Matrix from the sidebar.',
      'Filter by subject (Math, Physics, CS, Chemistry).',
      'Inspect sub-skills with confidence < 70% and click "Remediate" to practice matching questions.',
    ],
    proTips: [
      'Aim for 90%+ mastery in foundational calculus before advancing to multivariable physics.',
    ],
    tabId: 'intelligence',
    actionText: 'View Mastery Matrix',
  },
  {
    id: 'offline',
    name: 'PWA Offline Sync & Local Cache',
    category: 'tools',
    icon: ShieldCheck,
    tagline: 'Continue studying and solving questions even without an active internet connection.',
    description:
      'LearnCo is fully PWA compliant. It caches question sets, formulas, and local notes in IndexedDB/localStorage. All questions solved offline are automatically queued and synced to Firebase when your connection resumes.',
    dailyQuota: 'Always Available Offline.',
    howToUse: [
      'Open the PWA Offline Sync tab to check local cached assets and network status.',
      'Practice questions or take notes offline without interruption.',
      'Reconnecting automatically syncs your XP, streak, and attempts to the cloud database.',
    ],
    proTips: [
      'Install LearnCo to your home screen or desktop dock for an app-like fullscreen experience.',
    ],
    tabId: 'offline-sync',
    actionText: 'Check Offline Status',
  },
  {
    id: 'archives',
    name: 'Digital Archive & Concept Library',
    category: 'practice',
    icon: BookOpen,
    tagline: 'First-principles STEM axioms, geometric analogies, and open-access textbooks.',
    description:
      'Comprehensive textbook library containing foundational theorems, mathematical proofs, and physical analogies curated by top STEM researchers.',
    dailyQuota: 'Unlimited Free Reading.',
    howToUse: [
      'Open Concept Library or Digital Archives from the sidebar.',
      'Search for any concept (e.g. Eigenvalues, Bayes Theorem, Carnot Cycle).',
      'Read first-principles derivations and inspect embedded LaTeX formulas.',
    ],
    proTips: [
      'Bookmark key theorems to have them appear directly in your personal notebook.',
    ],
    tabId: 'concepts',
    actionText: 'Browse Concept Library',
  },
  {
    id: 'achievers',
    name: 'Achievers Hub (RPG, Mentors, Coding & Vault)',
    category: 'practice',
    icon: Swords,
    tagline: 'Boss Battles, Co-Op Raids, Goals & Schedule, Workouts + Form Vision, 6 Mentors, 5 Mini Games, Exams & 6-Lang Coding.',
    description:
      'Gamified study & conditioning workspace accessed via Sidebar → Community → Achievers hub (or ⌘K → Achievers). Unites Hero HP/XP/Gold progression across 8 sub-tabs: Boss Arena, Goals & Schedule, Workouts, Named Mentors, Mini Games, Weekly 30-Q Exam & Textbook Scanner, Coding & Calculus Graphs, and SM-2 Flashcards Vault.',
    dailyQuota: 'Full Guest Preview + Authenticated Cloud persistence across sessions.',
    howToUse: [
      'Open Achievers hub from the sidebar (Community) and claim your Daily Chest (+65g & +50 XP) in Boss Arena.',
      'Choose a Hero Class (Mage, Warrior, Alchemist, Berserker), train INT/STR stats, and strike Boss Quests, Global Raids, or 45s Timed Sieges.',
      'Use Goals & Schedule, Workouts (plus AI Camera Form Check), Named Mentors, Mini Games, Exams/Scanner, Coding Studio, and SM-2 Flashcards (keys 1–4) to earn XP, Gold, and Badges.',
    ],
    proTips: [
      'Scan notes or upload a textbook photo inside Global Tests & Scanner to activate the +20% Boss Damage Insight Buff and auto-create Flashcards.',
      'Add one-click quests from Named Mentors straight into your Daily Goals, then clear them to damage the active Boss.',
    ],
    tabId: 'achievers',
    actionText: 'Enter Achievers Hub',
  },
];

export const UserGuideView: React.FC<UserGuideViewProps> = ({ onNavigateToTab }) => {
  const [activeTab, setActiveTab] = useState<GuideTab>('limits');
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedCategory, setSelectedCategory] = useState<FilterCategory>('all');
  const [expandedFeature, setExpandedFeature] = useState<string | null>('creator');

  const filteredFeatures = useMemo(() => {
    return ALL_FEATURES.filter((feature) => {
      const matchesSearch =
        searchQuery.trim() === '' ||
        feature.name.toLowerCase().includes(searchQuery.toLowerCase()) ||
        feature.tagline.toLowerCase().includes(searchQuery.toLowerCase()) ||
        feature.description.toLowerCase().includes(searchQuery.toLowerCase()) ||
        feature.dailyQuota.toLowerCase().includes(searchQuery.toLowerCase());

      const matchesCategory = selectedCategory === 'all' || feature.category === selectedCategory;

      return matchesSearch && matchesCategory;
    });
  }, [searchQuery, selectedCategory]);

  return (
    <div className="max-w-7xl mx-auto space-y-6 animate-in fade-in duration-200 pb-16">
      <header className="page-head">
        <div>
          <div className="flex items-center gap-2 text-[11px] font-semibold uppercase tracking-[.13em] text-ink-muted">
            <BookOpen size={14} className="text-brand-text" />
            <span>LearnCo guide</span>
          </div>
          <h1 className="mt-2 text-[clamp(1.65rem,3vw,2.15rem)] font-semibold tracking-[-.035em] text-ink">
            Help center
          </h1>
          <p>
            Walkthroughs for every workspace module, the daily quotas for Creator Studio, the AI
            tutor and Practice, plus quick answers to common questions.
          </p>
        </div>
        <div className="page-actions">
          <Button variant="outline" size="md" onClick={() => onNavigateToTab('dashboard')}>
            Back to dashboard
          </Button>
          <Button variant="primary" size="md" onClick={() => onNavigateToTab('practice')}>
            Practice arena
          </Button>
        </div>
      </header>

      <div className="help-toolbar">
        <div className="planner-tabs" role="tablist" aria-label="Help sections">
          {([
            { id: 'limits', label: 'Daily quotas', Icon: Gauge },
            { id: 'features', label: 'Feature catalog', Icon: Layers },
            { id: 'ami', label: 'AMI guide', Icon: Sparkles },
            { id: 'ai-tools', label: 'AI Tools', Icon: Shapes },
            { id: 'achievers', label: 'Achievers Hub', Icon: Swords },
            { id: 'quickstart', label: 'Quickstart', Icon: Zap },
            { id: 'workflows', label: 'Workflows', Icon: Lightbulb },
            { id: 'faq', label: 'FAQ', Icon: HelpCircle },
          ] as const).map(({ id, label, Icon }) => (
            <button
              key={id}
              type="button"
              role="tab"
              aria-selected={activeTab === id}
              onClick={() => setActiveTab(id)}
            >
              <Icon size={15} />
              {label}
            </button>
          ))}
        </div>
        <div className="help-search">
          <Search size={15} aria-hidden="true" />
          <input
            type="text"
            placeholder="Search features and limits"
            aria-label="Search features and limits"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
          />
        </div>
      </div>

      {/* TAB 1: DAILY QUOTAS & LIMITS TABLE */}
      {activeTab === 'limits' && (
        <div className="space-y-6 animate-in fade-in duration-150">
          <div className="p-5 sm:p-6 rounded-2xl bg-surface border border-line space-y-5">
            <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 pb-4 border-b border-line">
              <div className="space-y-1">
                <div className="flex items-center gap-2">
                  <Gauge className="w-5 h-5 text-brand-text" />
                  <h2 className="text-xl sm:text-2xl font-black font-display text-ink">
                    Platform Daily Quotas &amp; System Limits
                  </h2>
                </div>
                <p className="text-xs font-medium text-ink-soft max-w-3xl leading-relaxed">
                  LearnCo enforces predictable daily limits for AI generation and practice to maintain infrastructure stability and encourage scientifically proven <strong>cognitive spacing</strong>.
                </p>
              </div>

              <div className="flex items-center gap-2 shrink-0">
                <span className="text-xs font-bold text-ink-soft">Reset Cycle:</span>
                <span className="text-xs font-mono font-black px-2.5 py-1 rounded-md bg-subtle text-brand-text border border-line tabular-nums">
                  00:00 UTC
                </span>
              </div>
            </div>

            {/* Quotas Summary Cards */}
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
              <div className="p-4 rounded-xl bg-subtle border border-line flex flex-col justify-between gap-3">
                <div className="space-y-1.5">
                  <div className="flex items-center justify-between">
                    <span className="text-xs font-black uppercase tracking-wider text-brand-text dark:text-[#C4B5FD]">
                      Creator Studio
                    </span>
                    <Sparkles className="w-4 h-4 text-brand-text" />
                  </div>
                  <div className="text-2xl font-black text-ink tabular-nums">
                    3 Artifacts
                  </div>
                  <p className="text-caption font-medium text-ink-soft leading-relaxed">
                    Flashcard decks, quizzes &amp; structured study guides per day.
                  </p>
                </div>
                <Button size="sm" variant="outline" className="w-full text-xs" onClick={() => onNavigateToTab('create')}>
                  Create Artifact
                </Button>
              </div>

              <div className="p-4 rounded-xl bg-subtle border border-line flex flex-col justify-between gap-3">
                <div className="space-y-1.5">
                  <div className="flex items-center justify-between">
                    <span className="text-xs font-black uppercase tracking-wider text-brand-text dark:text-[#93C5FD]">
                      Gemini Copilot
                    </span>
                    <Bot className="w-4 h-4 text-brand-text dark:text-[#93C5FD]" />
                  </div>
                  <div className="text-2xl font-black text-ink tabular-nums">
                    25 AI Doubts
                  </div>
                  <p className="text-caption font-medium text-ink-soft leading-relaxed">
                    Socratic hints, first-principles explanations &amp; code tutoring per day.
                  </p>
                </div>
                <Button size="sm" variant="outline" className="w-full text-xs" onClick={() => onNavigateToTab('copilot')}>
                  Ask Copilot
                </Button>
              </div>

              <div className="p-4 rounded-xl bg-subtle border border-line flex flex-col justify-between gap-3">
                <div className="space-y-1.5">
                  <div className="flex items-center justify-between">
                    <span className="text-xs font-black uppercase tracking-wider text-[#0E5E40] dark:text-[#6EE7B7]">
                      Practice Arena
                    </span>
                    <Target className="w-4 h-4 text-[#0E5E40] dark:text-[#6EE7B7]" />
                  </div>
                  <div className="text-2xl font-black text-ink tabular-nums">
                    25 Problems
                  </div>
                  <p className="text-caption font-medium text-ink-soft leading-relaxed">
                    Daily allowance across Math, CS, Physics &amp; Chem with derivations.
                  </p>
                </div>
                <Button size="sm" variant="outline" className="w-full text-xs" onClick={() => onNavigateToTab('practice')}>
                  Solve Problems
                </Button>
              </div>

              <div className="p-4 rounded-xl bg-subtle border border-line flex flex-col justify-between gap-3">
                <div className="space-y-1.5">
                  <div className="flex items-center justify-between">
                    <span className="text-xs font-black uppercase tracking-wider text-[#78350F] dark:text-[#FCD34D]">
                      Flash Check
                    </span>
                    <Zap className="w-4 h-4 text-[#D97706] dark:text-[#FCD34D]" />
                  </div>
                  <div className="text-2xl font-black text-ink tabular-nums">
                    1 Check (60s)
                  </div>
                  <p className="text-caption font-medium text-ink-soft leading-relaxed">
                    3 diagnostic recall questions in 60s for streak ignition &amp; +15 XP.
                  </p>
                </div>
                <Button size="sm" variant="outline" className="w-full text-xs" onClick={() => onNavigateToTab('practice')}>
                  Ignite Streak
                </Button>
              </div>
            </div>

            {/* Comprehensive Quota Details Table */}
            <div className="overflow-x-auto rounded-xl border border-line">
              <table className="w-full text-left text-xs">
                <thead className="bg-subtle text-ink-soft font-black uppercase tracking-wider text-caption border-b border-line">
                  <tr>
                    <th className="p-3.5">Feature &amp; System</th>
                    <th className="p-3.5">Daily Quota Limit</th>
                    <th className="p-3.5">XP &amp; Progress Reward</th>
                    <th className="p-3.5">Design Rationale &amp; Science</th>
                    <th className="p-3.5 text-right">Quick Jump</th>
                  </tr>
                </thead>
                <tbody className="divide-y-2 divide-[#ECECF6] dark:divide-[#23232D] text-ink dark:text-[#D4D4D8]">
                  {QUOTA_LIMITS.map((q, idx) => (
                    <tr key={idx} className="hover:bg-subtle transition-colors">
                      <td className="p-3.5 font-extrabold text-ink">
                        <div className="text-sm">{q.feature}</div>
                        <div className="text-caption font-bold text-ink-muted mt-0.5">
                          {q.category}
                        </div>
                      </td>
                      <td className="p-3.5">
                        <span className={`inline-flex items-center px-2.5 py-1 rounded-md text-xs font-black border ${q.badgeColor} tabular-nums whitespace-nowrap`}>
                          {q.dailyLimit} {q.unit.includes('/') ? q.unit.split('/')[1] : ''}
                        </span>
                        <div className="text-caption font-semibold text-ink-muted mt-1">
                          {q.resetCycle}
                        </div>
                      </td>
                      <td className="p-3.5 font-bold text-brand-text tabular-nums">
                        {q.xpReward || 'N/A'}
                      </td>
                      <td className="p-3.5 text-ink-soft max-w-sm leading-relaxed font-medium">
                        {q.rationale}
                      </td>
                      <td className="p-3.5 text-right">
                        <Button size="sm" variant="ghost" className="text-xs" onClick={() => onNavigateToTab(q.tabId)}>
                          Open <ArrowRight className="w-3.5 h-3.5 ml-1 inline" />
                        </Button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>

            {/* Architecture note about Firebase and Leaderboard sync */}
            <div className="p-4 rounded-xl bg-[#E6F2FF] dark:bg-[#102442] border border-[#93C5FD] dark:border-[#2B5AA6] flex items-start gap-3">
              <Database className="w-5 h-5 text-[#0E4A8A] dark:text-[#93C5FD] shrink-0 mt-0.5" />
              <div className="space-y-1 text-xs">
                <h4 className="font-black text-[#0E4A8A] dark:text-[#93C5FD]">
                  Firebase Console Sync &amp; Permanent Leaderboard Storage Guarantee
                </h4>
                <p className="text-ink dark:text-[#E4E4E7] leading-relaxed font-medium">
                  Every user account created or signed in (email or user ID) is persisted to Cloud Firestore (database ID:{' '}
                  <code className="font-mono bg-surface px-1.5 py-0.5 rounded border border-[#93C5FD] dark:border-[#2B5AA6]">
                    ai-studio-learnco-ea5511bf-17f5-45c1-a004-aa58035900a8
                  </code>
                  ). Registered accounts remain persisted and appear on the Leaderboard with accumulated XP, streak stats, and league divisions.
                </p>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* TAB 2: ALL 12+ FEATURES CATALOG */}
      {activeTab === 'features' && (
        <div className="space-y-6 animate-in fade-in duration-150">
          {/* Category Filter Chips */}
          <div className="flex flex-wrap items-center gap-2">
            {[
              { id: 'all' as FilterCategory, label: 'All Features' },
              { id: 'ai' as FilterCategory, label: 'AI & Gemini Tools' },
              { id: 'practice' as FilterCategory, label: 'Practice & 3D Labs' },
              { id: 'community' as FilterCategory, label: 'Mentors & Leaderboards' },
              { id: 'tools' as FilterCategory, label: 'Productivity & Focus' },
            ].map((cat) => (
              <button
                key={cat.id}
                type="button"
                onClick={() => setSelectedCategory(cat.id)}
                className={`min-h-[36px] px-3.5 py-1.5 rounded-lg text-xs font-extrabold transition-colors cursor-pointer border whitespace-nowrap ${
                  selectedCategory === cat.id
                    ? 'bg-action text-white border-action'
                    : 'bg-surface text-ink-soft border-line hover:border-brand'
                }`}
              >
                {cat.label}
              </button>
            ))}
          </div>

          {/* Features Grid */}
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {filteredFeatures.map((feat) => {
              const Icon = feat.icon;
              const isExpanded = expandedFeature === feat.id;

              return (
                <div
                  key={feat.id}
                  className={`p-5 rounded-2xl bg-surface border transition-colors ${
                    isExpanded
                      ? 'border-brand'
                      : 'border-line hover:border-brand'
                  }`}
                >
                  <div className="space-y-3">
                    <div className="flex items-start justify-between gap-3">
                      <div className="flex items-center gap-3 min-w-0">
                        <div className="w-10 h-10 rounded-xl bg-subtle border border-line flex items-center justify-center text-brand-text shrink-0">
                          <Icon className="w-5 h-5" />
                        </div>
                        <div className="min-w-0">
                          <h3 className="text-base font-black text-ink truncate">
                            {feat.name}
                          </h3>
                          <p className="text-xs font-medium text-ink-soft line-clamp-1">
                            {feat.tagline}
                          </p>
                        </div>
                      </div>

                      <button
                        type="button"
                        onClick={() => setExpandedFeature(isExpanded ? null : feat.id)}
                        className="text-xs font-extrabold text-brand-text hover:underline cursor-pointer shrink-0"
                      >
                        {isExpanded ? 'Less' : 'Details'}
                      </button>
                    </div>

                    <p className="text-xs font-medium text-ink-soft leading-relaxed">
                      {feat.description}
                    </p>

                    {/* Daily Quota Tag */}
                    <div className="p-2.5 rounded-lg bg-subtle border border-line flex items-center gap-2 text-xs">
                      <Gauge className="w-3.5 h-3.5 text-[#D97706] dark:text-[#FCD34D] shrink-0" />
                      <span className="font-black text-ink shrink-0">Daily Quota:</span>
                      <span className="font-semibold text-ink-soft truncate">
                        {feat.dailyQuota}
                      </span>
                    </div>

                    {/* Expanded Step-by-Step Instructions */}
                    {isExpanded && (
                      <div className="space-y-3 pt-3 border-t border-line text-xs animate-in fade-in">
                        <div>
                          <h4 className="font-black text-ink mb-1.5 flex items-center gap-1.5">
                            <CheckCircle2 className="w-3.5 h-3.5 text-[#0E5E40] dark:text-[#6EE7B7]" />
                            <span>How to Use Step-by-Step:</span>
                          </h4>
                          <ol className="list-decimal list-inside space-y-1 text-ink-soft pl-1 font-medium">
                            {feat.howToUse.map((step, sIdx) => (
                              <li key={sIdx} className="leading-relaxed">
                                {step}
                              </li>
                            ))}
                          </ol>
                        </div>

                        <div>
                          <h4 className="font-black text-ink mb-1.5 flex items-center gap-1.5">
                            <Lightbulb className="w-3.5 h-3.5 text-[#D97706] dark:text-[#FCD34D]" />
                            <span>Pro-Scholar Tips:</span>
                          </h4>
                          <ul className="list-disc list-inside space-y-1 text-ink-soft pl-1 font-medium">
                            {feat.proTips.map((tip, tIdx) => (
                              <li key={tIdx} className="leading-relaxed">
                                {tip}
                              </li>
                            ))}
                          </ul>
                        </div>
                      </div>
                    )}

                    {/* Action Button */}
                    <div className="pt-2 flex items-center justify-between">
                      <span className="text-caption font-bold text-ink-muted font-mono">
                        Module: {feat.id}
                      </span>
                      <Button
                        size="sm"
                        variant="primary"
                        onClick={() => onNavigateToTab(feat.tabId)}
                        className="text-xs"
                      >
                        {feat.actionText}
                        <ArrowRight className="w-3 h-3 ml-1" />
                      </Button>
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      )}

      {/* TAB 2B: AMI ASSISTANT HOW-TO GUIDE */}
      {activeTab === 'ami' && (
        <div className="space-y-6 animate-in fade-in duration-150">
          <div className="p-6 sm:p-8 rounded-2xl bg-surface border border-line space-y-6">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-4 border-b border-line">
              <div className="space-y-1">
                <h2 className="text-xl sm:text-2xl font-black font-display text-ink flex items-center gap-2">
                  <Sparkles className="w-5 h-5 text-brand-text" />
                  <span>How to Use AMI Assistant (7 Multimodal Workspaces)</span>
                </h2>
                <p className="text-xs font-medium text-ink-soft">
                  AMI (Advanced Multimodal Intelligence) combines live voice, 11 specialist agents, grounded search, vision analysis, long-term memory, workflows, and scenario forecasting.
                </p>
              </div>
              <Button size="sm" variant="primary" onClick={() => onNavigateToTab('ami')}>
                Open AMI Assistant <ArrowRight className="w-3.5 h-3.5 ml-1" />
              </Button>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
              <div className="p-4 rounded-xl bg-subtle border border-line space-y-1.5">
                <div className="text-xs font-black uppercase text-brand-text">1. Where to Find AMI</div>
                <p className="text-xs font-medium text-ink">
                  Open the left sidebar under <strong>AI &amp; exam prep → AMI assistant</strong>, tap <strong>AMI</strong> in mobile navigation, or press <strong>⌘K</strong> and type <em>AMI</em>.
                </p>
              </div>
              <div className="p-4 rounded-xl bg-subtle border border-line space-y-1.5">
                <div className="text-xs font-black uppercase text-brand-text">2. Header Briefs &amp; Weather</div>
                <p className="text-xs font-medium text-ink">
                  Set your city in the top weather strip and press <strong>Enter</strong> to refresh, or click <strong>Daily Brief</strong> / <strong>Session Prep</strong> for priorities tailored to your Memory Vault.
                </p>
              </div>
              <div className="p-4 rounded-xl bg-subtle border border-line space-y-1.5">
                <div className="text-xs font-black uppercase text-brand-text">3. Personalize with Memory Vault</div>
                <p className="text-xs font-medium text-ink">
                  Store exam dates, weak areas, and study instructions once in <strong>Memory Vault</strong> — Agents, Research, and Briefs automatically read them.
                </p>
              </div>
            </div>

            <div className="space-y-3">
              <h3 className="text-sm font-black uppercase tracking-wider text-ink-soft">
                Step-by-Step Inside All 7 AMI Tabs
              </h3>
              <div className="grid grid-cols-1 md:grid-cols-2 gap-3 text-xs">
                <div className="p-3.5 rounded-xl bg-subtle border border-line space-y-1">
                  <strong className="text-ink">1. Live Voice &amp; Camera</strong>
                  <p className="text-ink-soft">Pick a voice persona (<em>Zephyr, Puck, Charon, Kore, Fenrir</em>), add an optional Session Focus, and click <strong>Start Live Voice</strong> (or <strong>Voice Turn</strong> / <strong>Start Voice Input</strong> in Guest Mode). Enable <strong>Cam</strong> for 1 FPS live vision or turn on <strong>&quot;Hey AMI&quot;</strong> hands-free wake word.</p>
                </div>
                <div className="p-3.5 rounded-xl bg-subtle border border-line space-y-1">
                  <strong className="text-ink">2. AI Agents (11 Specialists)</strong>
                  <p className="text-ink-soft">Choose <strong>Auto Orchestrator</strong> or a specialist (Research, Coding, Education, Productivity, Document, Vision, Data, Planning), pick <em>Auto / Fast / Deep</em> speed, attach files or paste screenshots, add optional Focus URLs, then <strong>Copy</strong> or <strong>Pin Memory</strong> on any reply.</p>
                </div>
                <div className="p-3.5 rounded-xl bg-subtle border border-line space-y-1">
                  <strong className="text-ink">3. Web Research Engine</strong>
                  <p className="text-ink-soft">Pick a mode (<em>Quick Brief, Deep Synthesis, Technical, Academic, Comparative, Latest News</em>), add optional focus URLs, click <strong>Synthesize</strong> to get cited sources, then <strong>Copy</strong> or <strong>Save to Vault</strong>.</p>
                </div>
                <div className="p-3.5 rounded-xl bg-subtle border border-line space-y-1">
                  <strong className="text-ink">4. Vision &amp; Files</strong>
                  <p className="text-ink-soft">Choose <em>General, Document, Data &amp; Charts, or STEM Problem Solver</em>, drop/paste an image, PDF, CSV, or capture a <strong>Webcam Snapshot</strong>, ask an optional question, and click <strong>Analyze Input</strong>.</p>
                </div>
                <div className="p-3.5 rounded-xl bg-subtle border border-line space-y-1">
                  <strong className="text-ink">5. Memory Vault</strong>
                  <p className="text-ink-soft">Add or dictate study goals/constraints with category &amp; importance tags, filter or search saved entries anytime, or run <strong>AI Memory Digest</strong> to synthesize everything stored.</p>
                </div>
                <div className="p-3.5 rounded-xl bg-subtle border border-line space-y-1">
                  <strong className="text-ink">6. Workflows &amp; 7. Scenario Sim</strong>
                  <p className="text-ink-soft">In <strong>Workflows</strong>, turn any study goal into confirmation-gated steps that jump to Focus Timer or Research. In <strong>Scenario Sim</strong>, set domain, horizon, and levers to forecast probability-weighted outcomes, risks, and actions.</p>
                </div>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* TAB 2C: AI TOOLS SUITE HOW-TO GUIDE */}
      {activeTab === 'ai-tools' && (
        <div className="space-y-6 animate-in fade-in duration-150">
          <div className="p-6 sm:p-8 rounded-2xl bg-surface border border-line space-y-6">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-4 border-b border-line">
              <div className="space-y-1">
                <h2 className="text-xl sm:text-2xl font-black font-display text-ink flex items-center gap-2">
                  <Shapes className="w-5 h-5 text-brand-text" />
                  <span>How to Use the AI Tools Suite (6 Study Generators)</span>
                </h2>
                <p className="text-xs font-medium text-ink-soft">
                  Open from Sidebar → <strong>AI &amp; exam prep → AI tools</strong> (or <strong>⌘K → AI tools</strong>). Switch Explanation Difficulty once at the top and reuse cached/Question Bank items at zero credit cost.
                </p>
              </div>
              <Button size="sm" variant="primary" onClick={() => onNavigateToTab('ai-tools')}>
                Open AI Tools Now <ArrowRight className="w-3.5 h-3.5 ml-1" />
              </Button>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
              <div className="p-4 rounded-xl bg-subtle border border-line space-y-1.5">
                <div className="text-xs font-black uppercase text-brand-text">Step 1: Set Difficulty</div>
                <p className="text-xs font-medium text-ink">
                  Toggle <strong>Beginner</strong> (intuition), <strong>Intermediate</strong> (exam concepts), or <strong>Advanced</strong> (rigorous proofs) in the header before generating.
                </p>
              </div>
              <div className="p-4 rounded-xl bg-subtle border border-line space-y-1.5">
                <div className="text-xs font-black uppercase text-brand-text">Step 2: Watch Credits &amp; Cache</div>
                <p className="text-xs font-medium text-ink">
                  The live indicator shows remaining AI credits. Hits served from the <strong>Response Cache</strong> or <strong>Question Bank</strong> cost <strong>0 credits</strong>.
                </p>
              </div>
              <div className="p-4 rounded-xl bg-subtle border border-line space-y-1.5">
                <div className="text-xs font-black uppercase text-brand-text">Step 3: Copy &amp; Save Anywhere</div>
                <p className="text-xs font-medium text-ink">
                  When signed in, use <strong>Copy</strong>, <strong>Save to My Notes</strong>, <strong>Save Feedback</strong>, or <strong>Save Flashcard</strong> to keep outputs in My Library.
                </p>
              </div>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-3 text-xs">
              <div className="p-4 rounded-xl bg-subtle border border-line space-y-1">
                <strong className="text-ink">1. AI Teacher</strong>
                <p className="text-ink-soft">Pick a Subject, type any STEM topic (or tap a sample), add an optional Focus Goal, and get an Overview, Core Intuition, Key Takeaways, Worked Example, and Quick Check (saveable as a Flashcard).</p>
              </div>
              <div className="p-4 rounded-xl bg-subtle border border-line space-y-1">
                <strong className="text-ink">2. AI Doubt Solver</strong>
                <p className="text-ink-soft">Select the Subject and Guidance Style (<em>Step-by-Step Walkthrough</em>, <em>Conceptual Deep Dive</em>, or <em>Socratic Hint</em>), paste your problem or bug, then Copy or Save the resolution to that subject.</p>
              </div>
              <div className="p-4 rounded-xl bg-subtle border border-line space-y-1">
                <strong className="text-ink">3. AI Quiz Generator</strong>
                <p className="text-ink-soft">Choose Subject, optional Chapter, format (<em>MCQ, True/False, Fill in Blank, Match, Mixed</em>), and 3–10 questions. Answer interactively, click <strong>Check Quiz Answers</strong>, inspect explanations, and turn misses into Flashcards.</p>
              </div>
              <div className="p-4 rounded-xl bg-subtle border border-line space-y-1">
                <strong className="text-ink">4. AI Notes Maker</strong>
                <p className="text-ink-soft">Select Subject, optional title, and paste lecture paragraphs or rough bullet lists to organize them into scannable summaries, extracted key terms, and saveable Markdown notes.</p>
              </div>
              <div className="p-4 rounded-xl bg-subtle border border-line space-y-1">
                <strong className="text-ink">5. AI Revision Assistant</strong>
                <p className="text-ink-soft">Set Focus Subject, Days Available (1–30), and target exam. Tap your detected weak-topic chips to include decayed concepts automatically and build a daily active-recall schedule + cheat sheet.</p>
              </div>
              <div className="p-4 rounded-xl bg-subtle border border-line space-y-1">
                <strong className="text-ink">6. AI Test Evaluator</strong>
                <p className="text-ink-soft">Paste an exam question, optional grading rubric, and your written proof or derivation to receive a score out of 100, Strengths, Areas to Improve, Constructive Feedback, Model Solution, and 1-click Save Feedback.</p>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* TAB 2D: ACHIEVERS HUB HOW-TO GUIDE */}
      {activeTab === 'achievers' && (
        <div className="space-y-6 animate-in fade-in duration-150">
          <div className="p-6 sm:p-8 rounded-2xl bg-surface border border-line space-y-6">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-4 border-b border-line">
              <div className="space-y-1">
                <h2 className="text-xl sm:text-2xl font-black font-display text-ink flex items-center gap-2">
                  <Swords className="w-5 h-5 text-brand-text" />
                  <span>How to Use the Achievers Hub (8 RPG &amp; Study Workspaces)</span>
                </h2>
                <p className="text-xs font-medium text-ink-soft">
                  Open from Sidebar → <strong>Community → Achievers hub</strong> (or <strong>⌘K → Achievers</strong>). Every completed study goal, workout, quiz, coding lesson, or mini game powers up your Hero HP, XP, Gold, and Boss damage.
                </p>
              </div>
              <Button size="sm" variant="primary" onClick={() => onNavigateToTab('achievers')}>
                Enter Achievers Hub <ArrowRight className="w-3.5 h-3.5 ml-1" />
              </Button>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
              <div className="p-4 rounded-xl bg-subtle border border-line space-y-1.5">
                <div className="text-xs font-black uppercase text-brand-text">Step 1: Pick Class &amp; Daily Chest</div>
                <p className="text-xs font-medium text-ink">
                  Start in <strong>Boss Arena</strong>: choose Mage, Warrior, Alchemist, or Berserker, train INT/STR stats, and open your <strong>Daily Chest</strong> (+65g &amp; +50 XP).
                </p>
              </div>
              <div className="p-4 rounded-xl bg-subtle border border-line space-y-1.5">
                <div className="text-xs font-black uppercase text-brand-text">Step 2: Complete Quests to Strike</div>
                <p className="text-xs font-medium text-ink">
                  Checking off Goals, logging Workouts, winning Mini Games, or grading Quizzes automatically deals damage to your active Solo Boss.
                </p>
              </div>
              <div className="p-4 rounded-xl bg-subtle border border-line space-y-1.5">
                <div className="text-xs font-black uppercase text-brand-text">Step 3: Stack +20% Insight Buff</div>
                <p className="text-xs font-medium text-ink">
                  Upload or paste textbook notes in <strong>Tests &amp; Scanner</strong> to auto-create Flashcards and activate a +20% Boss Damage buff.
                </p>
              </div>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-3 text-xs">
              <div className="p-4 rounded-xl bg-subtle border border-line space-y-1">
                <strong className="text-ink">1. Boss Arena &amp; Global Raids</strong>
                <p className="text-ink-soft">Strike active Boss Quests, run 10s Speed Challenges or 45s Timed Sieges, battle the Global Co-Op Raid Boss, post or claim Team Bounties, and buy Gear, Pets, or Freeze Shields in the Armory.</p>
              </div>
              <div className="p-4 rounded-xl bg-subtle border border-line space-y-1">
                <strong className="text-ink">2. Goals &amp; Mon–Sun Schedule</strong>
                <p className="text-ink-soft">Switch across Daily, Weekly, Monthly, and Yearly goals, press Enter to add custom goals or click <strong>AI Generate 3 Goals</strong>, use Sacrifice Skip if stuck, and organize weekly time blocks.</p>
              </div>
              <div className="p-4 rounded-xl bg-subtle border border-line space-y-1">
                <strong className="text-ink">3. Workouts &amp; AI Form Check</strong>
                <p className="text-ink-soft">Toggle Low-Energy Recovery, generate tailored daily/weekly plans, log completed exercises with meal &amp; protein intake for +55 XP, or check Squat/Pushup/Plank posture via webcam or photo upload.</p>
              </div>
              <div className="p-4 rounded-xl bg-subtle border border-line space-y-1">
                <strong className="text-ink">4. Named Mentors (6 Personas)</strong>
                <p className="text-ink-soft">Chat with specialist mentors (Mike, Sarah, Tom, Thomas, Clara, Rex) and click <strong>Add to Daily Goals</strong> on suggested quests for instant XP and boss-strike progress.</p>
              </div>
              <div className="p-4 rounded-xl bg-subtle border border-line space-y-1">
                <strong className="text-ink">5. Mini Games (5 STEM Drills)</strong>
                <p className="text-ink-soft">Play Equation Blitz, Memory Match, Logic Grid, Sequence Sprint, or Formula Scramble to sharpen mental speed and earn XP, Gold, and boss damage.</p>
              </div>
              <div className="p-4 rounded-xl bg-subtle border border-line space-y-1">
                <strong className="text-ink">6. Global Tests, Scanner &amp; Mistake Bank</strong>
                <p className="text-ink-soft">Propose &amp; vote on the Weekly Community Topic Ballot, take the 30-Q Cohort Exam or Custom 5-MCQ Topic Test, scan textbook pages, resolve misses in Mistake Bank, and open Formula Cheat Sheets.</p>
              </div>
              <div className="p-4 rounded-xl bg-subtle border border-line space-y-1">
                <strong className="text-ink">7. Coding Studio &amp; Calculus Graphs</strong>
                <p className="text-ink-soft">Write, run, AI-generate, AI-debug, and download Python, C++, JS, Java, HTML, or CSS (with live preview frame &amp; coding checkpoints), or switch to the Calculus &amp; Lissajous derivative/integral plotter.</p>
              </div>
              <div className="p-4 rounded-xl bg-subtle border border-line space-y-1">
                <strong className="text-ink">8. SM-2 Flashcards Vault</strong>
                <p className="text-ink-soft">Review cards due today (or click Practice All Cards when caught up), generate AI cards on any subject, and rate Recall faster using keyboard shortcuts: <strong>Space</strong> to flip and <strong>1–4</strong> for Again / Hard / Good / Easy.</p>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* TAB 3: 60-SECOND QUICKSTART */}
      {activeTab === 'quickstart' && (
        <div className="space-y-6 animate-in fade-in duration-150">
          <div className="p-6 sm:p-8 rounded-2xl bg-surface border border-line space-y-6">
            <div className="pb-4 border-b border-line">
              <h2 className="text-xl sm:text-2xl font-black font-display text-ink flex items-center gap-2">
                <Zap className="w-5 h-5 text-[#D97706] dark:text-brand-text" />
                <span>60-Second Rapid Onboarding Walkthrough</span>
              </h2>
              <p className="text-xs font-medium text-ink-soft mt-1">
                New to LearnCo? Follow this 3-step sprint to get fully set up in under 60 seconds.
              </p>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
              <div className="p-5 rounded-xl bg-subtle border border-line flex flex-col justify-between gap-4">
                <div className="space-y-2.5">
                  <div className="w-8 h-8 rounded-lg bg-action text-white font-black flex items-center justify-center text-sm tabular-nums">
                    1
                  </div>
                  <h3 className="text-sm font-black text-ink">
                    Authenticate Your Scholar Profile
                  </h3>
                  <p className="text-xs font-medium text-ink-soft leading-relaxed">
                    Click <strong>Sign In</strong> or enter your email. Your account syncs automatically to Cloud Firestore and registers on the permanent Leaderboard.
                  </p>
                </div>
                <Button size="sm" variant="outline" className="w-full text-xs" onClick={() => onNavigateToTab('auth')}>
                  Sign In / Register
                </Button>
              </div>

              <div className="p-5 rounded-xl bg-subtle border border-line flex flex-col justify-between gap-4">
                <div className="space-y-2.5">
                  <div className="w-8 h-8 rounded-lg bg-[#D97706] text-white font-black flex items-center justify-center text-sm tabular-nums">
                    2
                  </div>
                  <h3 className="text-sm font-black text-ink">
                    Ignite Streak with Flash Check
                  </h3>
                  <p className="text-xs font-medium text-ink-soft leading-relaxed">
                    Click <strong>⚡ Flash Check</strong> in the top navigation header. Answer 3 diagnostic questions in 60s to advance your streak and earn <strong>+15 XP</strong>.
                  </p>
                </div>
                <Button size="sm" variant="outline" className="w-full text-xs" onClick={() => onNavigateToTab('practice')}>
                  Launch Flash Check
                </Button>
              </div>

              <div className="p-5 rounded-xl bg-subtle border border-line flex flex-col justify-between gap-4">
                <div className="space-y-2.5">
                  <div className="w-8 h-8 rounded-lg bg-[#0E5E40] dark:bg-[#2FA87A] text-white dark:text-[#0B0B10] font-black flex items-center justify-center text-sm tabular-nums">
                    3
                  </div>
                  <h3 className="text-sm font-black text-ink">
                    Execute Your 25-Minute Deep Sprint
                  </h3>
                  <p className="text-xs font-medium text-ink-soft leading-relaxed">
                    Open <strong>Zen Focus Timer</strong>, activate 40Hz Gamma Audio, and solve 5 calibrated practice problems to bag <strong>+50 XP</strong>.
                  </p>
                </div>
                <Button size="sm" variant="primary" className="w-full text-xs" onClick={() => onNavigateToTab('focus')}>
                  Start 25m Sprint
                </Button>
              </div>
            </div>

            {/* Keyboard Shortcuts Matrix */}
            <div className="p-5 rounded-xl bg-subtle border border-line space-y-3">
              <h3 className="text-sm font-black text-ink flex items-center gap-2">
                <Sliders className="w-4 h-4 text-brand-text" />
                <span>Scholar Power Shortcuts</span>
              </h3>
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 text-xs">
                <div className="p-2.5 rounded-lg bg-surface border border-line">
                  <span className="font-mono text-brand-text font-black block">⌘K / Ctrl+K</span>
                  <span className="text-ink-soft text-caption font-medium">Global Search Modal</span>
                </div>
                <div className="p-2.5 rounded-lg bg-surface border border-line">
                  <span className="font-mono text-brand-text font-black block">Alt + F</span>
                  <span className="text-ink-soft text-caption font-medium">Instant Flash Check</span>
                </div>
                <div className="p-2.5 rounded-lg bg-surface border border-line">
                  <span className="font-mono text-brand-text font-black block">Click Formula</span>
                  <span className="text-ink-soft text-caption font-medium">Formula Inspector</span>
                </div>
                <div className="p-2.5 rounded-lg bg-surface border border-line">
                  <span className="font-mono text-brand-text font-black block">Zen Toggle</span>
                  <span className="text-ink-soft text-caption font-medium">Distraction-Free Canvas</span>
                </div>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* TAB 4: EFFICIENT STUDY WORKFLOWS */}
      {activeTab === 'workflows' && (
        <div className="space-y-6 animate-in fade-in duration-150">
          <div className="p-6 sm:p-8 rounded-2xl bg-surface border border-line space-y-6">
            <div className="pb-4 border-b border-line">
              <h2 className="text-xl sm:text-2xl font-black font-display text-ink flex items-center gap-2">
                <Lightbulb className="w-5 h-5 text-[#D97706] dark:text-brand-text" />
                <span>Battle-Tested Study Workflows (By Objective)</span>
              </h2>
              <p className="text-xs font-medium text-ink-soft mt-1">
                Select your current academic goal to see the exact sequence of tools and recommended daily minutes.
              </p>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              {/* Routine 1 */}
              <div className="p-5 rounded-xl bg-subtle border border-line flex flex-col justify-between gap-4">
                <div className="space-y-3">
                  <div className="flex items-center justify-between">
                    <span className="px-2.5 py-0.5 rounded-md text-caption font-black bg-tint text-brand-text dark:text-[#C4B5FD] border border-[#B4A7F5] dark:border-tint-strong uppercase">
                      Objective A
                    </span>
                    <span className="text-xs font-bold text-ink-soft tabular-nums">
                      45 Minutes / Day
                    </span>
                  </div>
                  <h3 className="text-base font-black text-ink">
                    &ldquo;I want maximum exam retention with zero burnout&rdquo;
                  </h3>
                  <ol className="list-decimal list-inside space-y-2 text-xs font-medium text-ink-soft">
                    <li><strong>Minutes 0–2</strong>: Trigger Flash Check (3 questions) to wake up retrieval mechanisms (+15 XP).</li>
                    <li><strong>Minutes 2–27</strong>: Launch a 25m Focus Sprint with 40Hz Gamma Audio. Solve 10 problems in Practice Arena.</li>
                    <li><strong>Minutes 27–35</strong>: For any problem missed, consult Omni Copilot on &ldquo;Socratic Hint&rdquo; mode.</li>
                    <li><strong>Minutes 35–45</strong>: Review the corresponding theorem in Concept Library or run a 3D simulation.</li>
                  </ol>
                </div>
                <Button size="sm" variant="primary" onClick={() => onNavigateToTab('focus')}>
                  Start 45m Daily Routine
                </Button>
              </div>

              {/* Routine 2 */}
              <div className="p-5 rounded-xl bg-subtle border border-line flex flex-col justify-between gap-4">
                <div className="space-y-3">
                  <div className="flex items-center justify-between">
                    <span className="px-2.5 py-0.5 rounded-md text-caption font-black bg-tint text-brand-text dark:text-[#C4B5FD] border border-[#B4A7F5] dark:border-tint-strong uppercase">
                      Objective B
                    </span>
                    <span className="text-xs font-bold text-ink-soft tabular-nums">
                      30 Minutes / Session
                    </span>
                  </div>
                  <h3 className="text-base font-black text-ink">
                    &ldquo;I have dense lecture notes and need flashcards&rdquo;
                  </h3>
                  <ol className="list-decimal list-inside space-y-2 text-xs font-medium text-ink-soft">
                    <li><strong>Step 1</strong>: Open <strong>Creator Studio</strong> and paste your syllabus section or textbook summary.</li>
                    <li><strong>Step 2</strong>: If formulas are dense, toggle <strong>LaTeX Free Text Mode</strong> for clean conversational explanations.</li>
                    <li><strong>Step 3</strong>: Click &ldquo;Generate Flashcards Deck&rdquo; (Quota: 3/day).</li>
                    <li><strong>Step 4</strong>: Review cards and click &ldquo;Export to Markdown&rdquo; to archive in your private notebook.</li>
                  </ol>
                </div>
                <Button size="sm" variant="primary" onClick={() => onNavigateToTab('create')}>
                  Generate Artifacts
                </Button>
              </div>

              {/* Routine 3 */}
              <div className="p-5 rounded-xl bg-subtle border border-line flex flex-col justify-between gap-4">
                <div className="space-y-3">
                  <div className="flex items-center justify-between">
                    <span className="px-2.5 py-0.5 rounded-md text-caption font-black bg-[#D9F7EA] dark:bg-[#113325] text-[#0E5E40] dark:text-[#6EE7B7] border border-[#2FA87A] dark:border-[#1E6F54] uppercase">
                      Objective C
                    </span>
                    <span className="text-xs font-bold text-ink-soft tabular-nums">
                      10 Minutes
                    </span>
                  </div>
                  <h3 className="text-base font-black text-ink">
                    &ldquo;I want to become a verified STEM Mentor&rdquo;
                  </h3>
                  <ol className="list-decimal list-inside space-y-2 text-xs font-medium text-ink-soft">
                    <li><strong>Step 1</strong>: Navigate to <strong>Personal Mentorship</strong> from the sidebar.</li>
                    <li><strong>Step 2</strong>: Click &ldquo;Apply to Become a Mentor&rdquo; and enter your academic specialties.</li>
                    <li><strong>Step 3</strong>: Your application appears immediately on the Mentor Access Card.</li>
                    <li><strong>Step 4</strong>: Click <strong>&ldquo;Accept Application &amp; Make Mentor&rdquo;</strong> to verify your account immediately.</li>
                  </ol>
                </div>
                <Button size="sm" variant="primary" onClick={() => onNavigateToTab('mentor')}>
                  Apply or Review Mentors
                </Button>
              </div>

              {/* Routine 4 */}
              <div className="p-5 rounded-xl bg-subtle border border-line flex flex-col justify-between gap-4">
                <div className="space-y-3">
                  <div className="flex items-center justify-between">
                    <span className="px-2.5 py-0.5 rounded-md text-caption font-black bg-[#FEF3C7] dark:bg-[#3A270B] text-[#78350F] dark:text-[#FCD34D] border border-[#D97706] dark:border-[#996B15] uppercase">
                      Objective D
                    </span>
                    <span className="text-xs font-bold text-ink-soft">
                      Exam Preparation
                    </span>
                  </div>
                  <h3 className="text-base font-black text-ink">
                    &ldquo;I have an exam in 2–4 weeks&rdquo;
                  </h3>
                  <ol className="list-decimal list-inside space-y-2 text-xs font-medium text-ink-soft">
                    <li><strong>Step 1</strong>: Open <strong>Paced Study Planner</strong>, input your exam date and daily available hours.</li>
                    <li><strong>Step 2</strong>: Check your Bayesian confidence ratings in <strong>Mastery Matrix</strong>.</li>
                    <li><strong>Step 3</strong>: Review predicted exam scores in <strong>Exam Forecaster</strong>.</li>
                    <li><strong>Step 4</strong>: Schedule mock oral examinations in <strong>Voice Oral Exam</strong>.</li>
                  </ol>
                </div>
                <Button size="sm" variant="primary" onClick={() => onNavigateToTab('planner')}>
                  Build Exam Plan
                </Button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* TAB 5: FAQ & TROUBLESHOOTING */}
      {activeTab === 'faq' && (
        <div className="space-y-6 animate-in fade-in duration-150">
          <div className="p-6 sm:p-8 rounded-2xl bg-surface border border-line space-y-5">
            <div className="pb-4 border-b border-line">
              <h2 className="text-xl sm:text-2xl font-black font-display text-ink flex items-center gap-2">
                <HelpCircle className="w-5 h-5 text-brand-text" />
                <span>Frequently Asked Questions &amp; Scholar Knowledge Base</span>
              </h2>
              <p className="text-xs font-medium text-ink-soft mt-1">
                Answers to common questions about quotas, Firebase accounts, leaderboard positions, and AI features.
              </p>
            </div>

            <div className="space-y-3">
              {[
                {
                  q: 'Why is there a limit of 25 practice questions and 3 Creator Studio artifacts per day?',
                  a: 'LearnCo is designed around spaced repetition and deliberate practice. Solving 20–25 calibrated problems daily over 30 days yields dramatically higher retention than cramming 150 problems in a single weekend while keeping generation reliable.',
                },
                {
                  q: 'How does my name appear on the Leaderboard?',
                  a: 'Every account signed in (email or user ID) is persisted to Cloud Firestore and added to the Leaderboard. Your display name, level, streak, and XP appear alongside your division standing across 10 progressive leagues.',
                },
                {
                  q: 'How does mentor application acceptance work?',
                  a: 'When a scholar applies to become a mentor, the application routes directly to the Personal Mentorship panel where reviewers can click "Accept Application & Make Mentor" to promote them immediately.',
                },
                {
                  q: 'What is "LaTeX Free Text Mode" in Creator Studio?',
                  a: 'When toggled on, Creator Studio instructs Gemini to output plain conversational English descriptions and clear readable formulas without dense LaTeX markup.',
                },
                {
                  q: 'How can I delete my conversation history with Omni Copilot?',
                  a: 'In the Omni Copilot view, open the History tab to download individual sessions as Markdown or clear local conversation logs.',
                },
                {
                  q: 'Can I use LearnCo when I am offline or traveling?',
                  a: 'Yes! LearnCo includes a service worker and local cache via PWA Offline Sync. Cached questions and notes work offline and sync automatically once reconnected.',
                },
                {
                  q: 'When should I use AMI Assistant, AI Tools Suite, or Achievers Hub?',
                  a: 'Use AMI Assistant for live two-way voice/camera coaching, cited web research, vision file analysis, persistent memory, and workflows. Use AI Tools Suite for quick difficulty-calibrated lessons, quizzes, notes, revision plans, and written proof grading. Use Achievers Hub when you want RPG boss battles, study/workout schedules, 6-language coding, and SM-2 flashcards.',
                },
                {
                  q: 'Which English skills does LearnCo cover?',
                  a: 'The English curriculum includes close reading, inference, authorial tone, rhetoric, grammar and syntax, vocabulary, literary analysis, academic composition, evidence evaluation, and research literacy. Open English in Learning Studio to browse its chapters and concepts.',
                },
                {
                  q: 'How should I answer reading-comprehension inference questions?',
                  a: 'Use only evidence supported by the passage. Separate what the author states from what can reasonably be inferred, avoid adding outside assumptions, and prefer the most precise answer that the text supports.',
                },
                {
                  q: 'What is the difference between tone and mood?',
                  a: 'Tone is the author’s attitude toward the subject or audience, conveyed through diction and structure. Mood is the atmosphere or feeling created for the reader.',
                },
                {
                  q: 'How can I improve my vocabulary without memorising isolated word lists?',
                  a: 'Study words in context, note roots and affixes, compare connotations and collocations, and revisit each word through spaced retrieval. Keep an example sentence that shows its meaning and register.',
                },
                {
                  q: 'What makes an effective argumentative essay?',
                  a: 'Build a focused, debatable thesis; organise claims in a logical sequence; support each claim with relevant evidence; explain how the evidence supports the reasoning; address counterarguments fairly; and cite borrowed ideas.',
                },
                {
                  q: 'How do I paraphrase a source correctly?',
                  a: 'Understand the original idea, set the source aside, restate the meaning in a genuinely new sentence structure, compare for accuracy, and cite the source. Replacing a few words with synonyms is not enough.',
                },
                {
                  q: 'How can I analyse poetry?',
                  a: 'Read the poem more than once. Examine speaker, situation, imagery, metaphor, sound, rhythm, form, line breaks, shifts, and recurring motifs. Support each interpretation with specific details from the poem.',
                },
                {
                  q: 'Does the English practice bank contain official exam questions?',
                  a: 'Questions labelled LearnCo-authored are original practice, not past-paper questions. A question should be described as an official previous-year question only when its paper and the issuing body’s final answer key are documented and verified.',
                },
              ].map((item, idx) => (
                <div
                  key={idx}
                  className="p-4 rounded-xl bg-subtle border border-line space-y-1.5"
                >
                  <h3 className="text-sm font-black text-ink flex items-center gap-2">
                    <Check className="w-4 h-4 text-[#0E5E40] dark:text-[#6EE7B7] shrink-0" />
                    <span>{item.q}</span>
                  </h3>
                  <p className="text-xs font-medium text-ink-soft leading-relaxed pl-6">
                    {item.a}
                  </p>
                </div>
              ))}
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
