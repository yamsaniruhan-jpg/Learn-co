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
} from 'lucide-react';
import { Card } from '../ui/Card';
import { Button } from '../ui/Button';
import { Badge } from '../ui/Badge';

interface UserGuideViewProps {
  onNavigateToTab: (tabId: string, context?: any) => void;
}

type GuideTab = 'limits' | 'quickstart' | 'workflows' | 'features' | 'ami' | 'faq';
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
    badgeColor: 'bg-[#ECE7FF] text-[#4737C9] dark:bg-[#1E193A] dark:text-[#C4B5FD] border-[#B4A7F5] dark:border-[#5547B8]',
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
    badgeColor: 'bg-[#ECE7FF] text-[#4737C9] dark:bg-[#1E193A] dark:text-[#C4B5FD] border-[#B4A7F5] dark:border-[#5547B8]',
  },
  {
    feature: 'AMI AI Intelligence Suite',
    category: 'AI & Generation',
    dailyLimit: 'Rate-Limited',
    unit: 'Voice, Agents, Research, Vision & Vault',
    resetCycle: 'Guest Preview + Signed-In Sync',
    rationale: 'Unified multimodal command center located in the Left Sidebar ("AMI AI"), Top Navbar ("AMI AI"), and Dashboard quick tiles.',
    tabId: 'ami',
    xpReward: 'Memory Vault + Cloud Sync',
    badgeColor: 'bg-[#F0FFC2] text-[#2F3D00] dark:bg-[#232D00] dark:text-[#CCFF00] border-[#A3CC00] dark:border-[#789600]',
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
    xpReward: '+50 XP (25m), +100 XP (50m), +25 XP (Pulse)',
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
    badgeColor: 'bg-[#ECE7FF] text-[#4737C9] dark:bg-[#1E193A] dark:text-[#C4B5FD] border-[#B4A7F5] dark:border-[#5547B8]',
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
    badgeColor: 'bg-[#F0FFC2] text-[#2F3D00] dark:bg-[#232D00] dark:text-[#CCFF00] border-[#A3CC00] dark:border-[#789600]',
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
    name: 'AMI AI — Advanced Multimodal Intelligence',
    category: 'ai',
    icon: Brain,
    tagline: 'Live Voice & Vision, 11 Specialized AI Agents, Grounded Web Research, Memory Vault, Workflows & Scenario Sim.',
    description:
      'Located directly in the Left Sidebar ("AMI AI" with LIVE badge), Top Header Bar ("AMI AI" button), Dashboard AI Quick Access tiles, Mobile Bottom Bar, and Global Search (⌘K). Houses 7 unified multimodal tools powered by Gemini 4 & Gemini Live 3.8.',
    dailyQuota: 'Signed-in sessions unlock full Live Voice, Web Search & Cloud Memory Sync; Guest Mode offers local previews.',
    howToUse: [
      'Click "AMI AI" in the Left Sidebar, Top Header Bar, Mobile Bottom Tab Bar, or press ⌘K and search "AMI".',
      'Pick any of the 7 sub-tabs: Live Voice, AI Agents, Web Research, Vision & Files, Memory Vault, Workflows, or Scenario Sim.',
      'In Live Voice, choose a voice persona (Zephyr, Puck, Charon, Kore, Fenrir) and press "Start Live Voice" (microphone + optional webcam).',
      'Save key goals and constraints in Memory Vault so Agents, Research, and Daily Briefs personalize automatically.',
    ],
    proTips: [
      'Use "Daily Brief" or "Session Prep" in the AMI header alongside the live city Weather widget for instant study focus.',
      'Pin strong Agent responses or Research summaries directly into your Memory Vault with one click.',
    ],
    tabId: 'ami',
    actionText: 'Open AMI Intelligence Suite',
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
    dailyQuota: 'Unlimited Sprints (+50 XP for 25m, +100 XP for 50m, +25 XP per Focus Pulse).',
    howToUse: [
      'Open Zen Focus Timer from the sidebar or click the timer badge in the navbar.',
      'Choose your interval (25m Focus Block, 50m Deep Sprint, or custom).',
      'Toggle on Binaural Gamma 40Hz or Brown Noise (requires zero network bandwidth).',
      'Click "Log Focus Pulse" to instantly record verified study momentum and earn +25 XP.',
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
      'Learn.co is fully PWA compliant. It caches question sets, formulas, and local notes in IndexedDB/localStorage. All questions solved offline are automatically queued and synced to Firebase when your connection resumes.',
    dailyQuota: 'Always Available Offline.',
    howToUse: [
      'Open the PWA Offline Sync tab to check local cached assets and network status.',
      'Practice questions or take notes offline without interruption.',
      'Reconnecting automatically syncs your XP, streak, and attempts to the cloud database.',
    ],
    proTips: [
      'Install Learn.co to your home screen or desktop dock for an app-like fullscreen experience.',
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
    name: 'Achievers Study & Fitness RPG Hub',
    category: 'practice',
    icon: Swords,
    tagline: 'RPG Boss Battles, Co-Op Raids, 6 Named AI Mentors, Workouts & Form Vision, 5 Mini Games & 6-Language Coding.',
    description:
      'Complete gamified workspace uniting solo Boss battles, Global Co-Op Raid sieges, Team Bounties, Armory Gear/Pets, Daily/Weekly/Monthly/Yearly Goals, 6 Named Mentors (Mike, Sarah, Tom, Thomas, Clara, Rex), Camera Form Checks, 5 STEM Mini Games, Textbook Scanner (+20% Insight Buff), Weekly 30-Q Ballot Exam, Coding Studio (Python, C++, JS, Java, HTML, CSS), Interactive Calculus/Lissajous Graphs, and SM-2 Flashcards.',
    dailyQuota: 'Full offline-friendly Guest Preview + Authenticated Cloud SQL & JSON persistence.',
    howToUse: [
      'Click "Achievers RPG" in the Left Sidebar or tap the "Achievers" tile on the Dashboard.',
      'Choose an RPG Hero Class (Mage, Warrior, Alchemist, Berserker) and claim your Daily Chest.',
      'Complete boss quests, log workouts or camera form checks, or clear any of the 5 STEM Mini Games to strike the boss and earn Gold.',
      'Use Weekly Ballot & Scanner to vote on community exam topics or scan notes for the +20% Insight Buff.',
    ],
    proTips: [
      'Jump directly from the Achievers HUD into Virtual Simulations for the 3D Chemistry Beaker Mixer and 3D Physics Trajectory Sandbox.',
      'Pair Clara or Thomas mentor quests with Daily Goals for instant one-click XP and boss damage rewards.',
    ],
    tabId: 'achievers',
    actionText: 'Enter Achievers RPG Hub',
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
      {/* Hero Welcome Banner */}
      <div className="relative overflow-hidden rounded-2xl bg-[#191536] dark:bg-[#111114] text-white border-2 border-[#4737C9] dark:border-[#2C2C38] p-6 sm:p-8 shadow-[0_4px_0_#100D24] dark:shadow-[0_4px_0_#1D1D24]">
        <div className="relative z-10 flex flex-col lg:flex-row lg:items-center lg:justify-between gap-6">
          <div className="space-y-3 max-w-2xl">
            <div className="inline-flex items-center gap-2 px-3 py-1 rounded-md bg-[#6C5CE7] dark:bg-[#CCFF00] text-xs font-black text-white dark:text-[#09090B]">
              <BookOpen className="w-3.5 h-3.5" />
              <span>Official Complete User Guide &amp; Quota Limits Manual</span>
            </div>
            <h1 className="text-2xl sm:text-3xl lg:text-4xl font-black font-display tracking-tight text-white">
              Learn.co Mastery Guide &amp; Feature Manual
            </h1>
            <p className="text-sm sm:text-base text-[#E2DCF8] dark:text-[#D4D4D8] leading-relaxed font-medium">
              Detailed walkthroughs for every workspace module, calibrated daily quotas for Creator Studio, Socratic Copilot, Practice Arena, and AMI AI.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-3 shrink-0">
            <button
              type="button"
              onClick={() => onNavigateToTab('dashboard')}
              className="min-h-[42px] px-4 py-2 rounded-lg bg-[#FFFFFF] text-[#191536] border-2 border-[#C8BFEB] text-xs sm:text-sm font-black hover:bg-[#F3F0FF] transition-colors cursor-pointer flex items-center gap-1.5 whitespace-nowrap"
            >
              <span>Back to Dashboard</span>
              <ChevronRight className="w-4 h-4" />
            </button>
            <button
              type="button"
              onClick={() => onNavigateToTab('practice')}
              className="min-h-[42px] px-4 py-2 rounded-lg bg-[#6C5CE7] hover:bg-[#5B4BD6] dark:bg-[#CCFF00] dark:hover:bg-[#BCEE00] border-2 border-[#4737C9] dark:border-[#99BF00] text-white dark:text-[#09090B] text-xs sm:text-sm font-black transition-colors cursor-pointer flex items-center gap-1.5 whitespace-nowrap"
            >
              <Target className="w-4 h-4" />
              <span>Practice Arena (25/Day)</span>
            </button>
          </div>
        </div>

        {/* Navigation Tabs & Search Inside Hero Header */}
        <div className="relative z-10 mt-6 pt-5 border-t-2 border-[#312A60] dark:border-[#24242E] flex flex-col lg:flex-row lg:items-center justify-between gap-4">
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => setActiveTab('limits')}
              className={`min-h-[38px] px-3.5 py-1.5 rounded-lg text-xs font-extrabold transition-colors cursor-pointer flex items-center gap-2 border-2 whitespace-nowrap ${
                activeTab === 'limits'
                  ? 'bg-[#6C5CE7] dark:bg-[#CCFF00] text-white dark:text-[#09090B] border-[#8C7DF2] dark:border-[#99BF00]'
                  : 'bg-[#25204D] dark:bg-[#18181F] hover:bg-[#312A60] dark:hover:bg-[#22222C] text-[#E2DCF8] dark:text-[#D4D4D8] border-[#3D3670] dark:border-[#2C2C38]'
              }`}
            >
              <Gauge className="w-4 h-4" />
              <span>Daily Quota &amp; Limits</span>
              <span className="text-[10px] font-black bg-[#CCFF00] text-[#09090B] px-1.5 py-0.5 rounded border border-[#99BF00]">
                Essential
              </span>
            </button>

            <button
              type="button"
              onClick={() => setActiveTab('features')}
              className={`min-h-[38px] px-3.5 py-1.5 rounded-lg text-xs font-extrabold transition-colors cursor-pointer flex items-center gap-2 border-2 whitespace-nowrap ${
                activeTab === 'features'
                  ? 'bg-[#6C5CE7] dark:bg-[#CCFF00] text-white dark:text-[#09090B] border-[#8C7DF2] dark:border-[#99BF00]'
                  : 'bg-[#25204D] dark:bg-[#18181F] hover:bg-[#312A60] dark:hover:bg-[#22222C] text-[#E2DCF8] dark:text-[#D4D4D8] border-[#3D3670] dark:border-[#2C2C38]'
              }`}
            >
              <Layers className="w-4 h-4" />
              <span>All Features Catalog</span>
            </button>

            <button
              type="button"
              onClick={() => setActiveTab('ami')}
              className={`min-h-[38px] px-3.5 py-1.5 rounded-lg text-xs font-extrabold transition-colors cursor-pointer flex items-center gap-2 border-2 whitespace-nowrap ${
                activeTab === 'ami'
                  ? 'bg-[#CCFF00] text-[#09090B] border-[#99BF00]'
                  : 'bg-[#25204D] dark:bg-[#18181F] hover:bg-[#312A60] dark:hover:bg-[#22222C] text-[#CCFF00] border-[#3D3670] dark:border-[#2C2C38]'
              }`}
            >
              <Sparkles className="w-4 h-4" />
              <span>AMI AI Access Guide</span>
            </button>

            <button
              type="button"
              onClick={() => setActiveTab('quickstart')}
              className={`min-h-[38px] px-3.5 py-1.5 rounded-lg text-xs font-extrabold transition-colors cursor-pointer flex items-center gap-2 border-2 whitespace-nowrap ${
                activeTab === 'quickstart'
                  ? 'bg-[#6C5CE7] dark:bg-[#CCFF00] text-white dark:text-[#09090B] border-[#8C7DF2] dark:border-[#99BF00]'
                  : 'bg-[#25204D] dark:bg-[#18181F] hover:bg-[#312A60] dark:hover:bg-[#22222C] text-[#E2DCF8] dark:text-[#D4D4D8] border-[#3D3670] dark:border-[#2C2C38]'
              }`}
            >
              <Zap className="w-4 h-4" />
              <span>60-Second Quickstart</span>
            </button>

            <button
              type="button"
              onClick={() => setActiveTab('workflows')}
              className={`min-h-[38px] px-3.5 py-1.5 rounded-lg text-xs font-extrabold transition-colors cursor-pointer flex items-center gap-2 border-2 whitespace-nowrap ${
                activeTab === 'workflows'
                  ? 'bg-[#6C5CE7] dark:bg-[#CCFF00] text-white dark:text-[#09090B] border-[#8C7DF2] dark:border-[#99BF00]'
                  : 'bg-[#25204D] dark:bg-[#18181F] hover:bg-[#312A60] dark:hover:bg-[#22222C] text-[#E2DCF8] dark:text-[#D4D4D8] border-[#3D3670] dark:border-[#2C2C38]'
              }`}
            >
              <Lightbulb className="w-4 h-4" />
              <span>Study Workflows</span>
            </button>

            <button
              type="button"
              onClick={() => setActiveTab('faq')}
              className={`min-h-[38px] px-3.5 py-1.5 rounded-lg text-xs font-extrabold transition-colors cursor-pointer flex items-center gap-2 border-2 whitespace-nowrap ${
                activeTab === 'faq'
                  ? 'bg-[#6C5CE7] dark:bg-[#CCFF00] text-white dark:text-[#09090B] border-[#8C7DF2] dark:border-[#99BF00]'
                  : 'bg-[#25204D] dark:bg-[#18181F] hover:bg-[#312A60] dark:hover:bg-[#22222C] text-[#E2DCF8] dark:text-[#D4D4D8] border-[#3D3670] dark:border-[#2C2C38]'
              }`}
            >
              <HelpCircle className="w-4 h-4" />
              <span>FAQ</span>
            </button>
          </div>

          <div className="relative min-w-[240px] sm:min-w-[260px]">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-[#B9B0FA] dark:text-[#9494A3]" />
            <input
              type="text"
              placeholder="Search features, limits..."
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              className="w-full min-h-[38px] pl-9 pr-12 py-2 rounded-lg bg-[#25204D] dark:bg-[#18181F] border-2 border-[#463E80] dark:border-[#2C2C38] text-xs font-bold text-white placeholder-[#B9B0FA] dark:placeholder-[#9494A3] focus:outline-none focus:border-[#CCFF00] transition-colors"
            />
            {searchQuery && (
              <button
                type="button"
                onClick={() => setSearchQuery('')}
                className="absolute right-3 top-1/2 -translate-y-1/2 text-[10px] font-bold text-[#CCFF00] hover:underline cursor-pointer"
              >
                Clear
              </button>
            )}
          </div>
        </div>
      </div>

      {/* TAB 1: DAILY QUOTAS & LIMITS TABLE */}
      {activeTab === 'limits' && (
        <div className="space-y-6 animate-in fade-in duration-150">
          <div className="p-5 sm:p-6 rounded-2xl bg-[#FFFFFF] dark:bg-[#111114] border-2 border-[#C8BFEB] dark:border-[#2C2C38] space-y-5">
            <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 pb-4 border-b-2 border-[#EAE5FC] dark:border-[#24242E]">
              <div className="space-y-1">
                <div className="flex items-center gap-2">
                  <Gauge className="w-5 h-5 text-[#6C5CE7] dark:text-[#CCFF00]" />
                  <h2 className="text-xl sm:text-2xl font-black font-display text-[#191536] dark:text-[#FFFFFF]">
                    Platform Daily Quotas &amp; System Limits
                  </h2>
                </div>
                <p className="text-xs font-medium text-[#48436E] dark:text-[#B8B8C6] max-w-3xl leading-relaxed">
                  Learn.co enforces predictable daily limits for AI generation and practice to maintain infrastructure stability and encourage scientifically proven <strong>cognitive spacing</strong>.
                </p>
              </div>

              <div className="flex items-center gap-2 shrink-0">
                <span className="text-xs font-bold text-[#48436E] dark:text-[#B8B8C6]">Reset Cycle:</span>
                <span className="text-xs font-mono font-black px-2.5 py-1 rounded-md bg-[#F7F5FF] dark:bg-[#18181F] text-[#6C5CE7] dark:text-[#CCFF00] border-2 border-[#C8BFEB] dark:border-[#2C2C38] tabular-nums">
                  00:00 UTC
                </span>
              </div>
            </div>

            {/* Quotas Summary Cards */}
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
              <div className="p-4 rounded-xl bg-[#F7F5FF] dark:bg-[#18181F] border-2 border-[#C8BFEB] dark:border-[#2C2C38] flex flex-col justify-between gap-3">
                <div className="space-y-1.5">
                  <div className="flex items-center justify-between">
                    <span className="text-xs font-black uppercase tracking-wider text-[#6C5CE7] dark:text-[#C4B5FD]">
                      Creator Studio
                    </span>
                    <Sparkles className="w-4 h-4 text-[#6C5CE7] dark:text-[#CCFF00]" />
                  </div>
                  <div className="text-2xl font-black text-[#191536] dark:text-[#FFFFFF] tabular-nums">
                    3 Artifacts
                  </div>
                  <p className="text-[11px] font-medium text-[#48436E] dark:text-[#B8B8C6] leading-relaxed">
                    Flashcard decks, quizzes &amp; structured study guides per day.
                  </p>
                </div>
                <Button size="sm" variant="outline" className="w-full text-xs" onClick={() => onNavigateToTab('create')}>
                  Create Artifact
                </Button>
              </div>

              <div className="p-4 rounded-xl bg-[#F7F5FF] dark:bg-[#18181F] border-2 border-[#C8BFEB] dark:border-[#2C2C38] flex flex-col justify-between gap-3">
                <div className="space-y-1.5">
                  <div className="flex items-center justify-between">
                    <span className="text-xs font-black uppercase tracking-wider text-[#4737C9] dark:text-[#93C5FD]">
                      Gemini Copilot
                    </span>
                    <Bot className="w-4 h-4 text-[#4737C9] dark:text-[#93C5FD]" />
                  </div>
                  <div className="text-2xl font-black text-[#191536] dark:text-[#FFFFFF] tabular-nums">
                    25 AI Doubts
                  </div>
                  <p className="text-[11px] font-medium text-[#48436E] dark:text-[#B8B8C6] leading-relaxed">
                    Socratic hints, first-principles explanations &amp; code tutoring per day.
                  </p>
                </div>
                <Button size="sm" variant="outline" className="w-full text-xs" onClick={() => onNavigateToTab('copilot')}>
                  Ask Copilot
                </Button>
              </div>

              <div className="p-4 rounded-xl bg-[#F7F5FF] dark:bg-[#18181F] border-2 border-[#C8BFEB] dark:border-[#2C2C38] flex flex-col justify-between gap-3">
                <div className="space-y-1.5">
                  <div className="flex items-center justify-between">
                    <span className="text-xs font-black uppercase tracking-wider text-[#0E5E40] dark:text-[#6EE7B7]">
                      Practice Arena
                    </span>
                    <Target className="w-4 h-4 text-[#0E5E40] dark:text-[#6EE7B7]" />
                  </div>
                  <div className="text-2xl font-black text-[#191536] dark:text-[#FFFFFF] tabular-nums">
                    25 Problems
                  </div>
                  <p className="text-[11px] font-medium text-[#48436E] dark:text-[#B8B8C6] leading-relaxed">
                    Daily allowance across Math, CS, Physics &amp; Chem with derivations.
                  </p>
                </div>
                <Button size="sm" variant="outline" className="w-full text-xs" onClick={() => onNavigateToTab('practice')}>
                  Solve Problems
                </Button>
              </div>

              <div className="p-4 rounded-xl bg-[#F7F5FF] dark:bg-[#18181F] border-2 border-[#C8BFEB] dark:border-[#2C2C38] flex flex-col justify-between gap-3">
                <div className="space-y-1.5">
                  <div className="flex items-center justify-between">
                    <span className="text-xs font-black uppercase tracking-wider text-[#78350F] dark:text-[#FCD34D]">
                      Flash Check
                    </span>
                    <Zap className="w-4 h-4 text-[#D97706] dark:text-[#FCD34D]" />
                  </div>
                  <div className="text-2xl font-black text-[#191536] dark:text-[#FFFFFF] tabular-nums">
                    1 Check (60s)
                  </div>
                  <p className="text-[11px] font-medium text-[#48436E] dark:text-[#B8B8C6] leading-relaxed">
                    3 diagnostic recall questions in 60s for streak ignition &amp; +15 XP.
                  </p>
                </div>
                <Button size="sm" variant="outline" className="w-full text-xs" onClick={() => onNavigateToTab('practice')}>
                  Ignite Streak
                </Button>
              </div>
            </div>

            {/* Comprehensive Quota Details Table */}
            <div className="overflow-x-auto rounded-xl border-2 border-[#C8BFEB] dark:border-[#2C2C38]">
              <table className="w-full text-left text-xs">
                <thead className="bg-[#F7F5FF] dark:bg-[#18181F] text-[#48436E] dark:text-[#B8B8C6] font-black uppercase tracking-wider text-[11px] border-b-2 border-[#C8BFEB] dark:border-[#2C2C38]">
                  <tr>
                    <th className="p-3.5">Feature &amp; System</th>
                    <th className="p-3.5">Daily Quota Limit</th>
                    <th className="p-3.5">XP &amp; Progress Reward</th>
                    <th className="p-3.5">Design Rationale &amp; Science</th>
                    <th className="p-3.5 text-right">Quick Jump</th>
                  </tr>
                </thead>
                <tbody className="divide-y-2 divide-[#EAE5FC] dark:divide-[#24242E] text-[#191536] dark:text-[#D4D4D8]">
                  {QUOTA_LIMITS.map((q, idx) => (
                    <tr key={idx} className="hover:bg-[#F7F5FF] dark:hover:bg-[#18181F] transition-colors">
                      <td className="p-3.5 font-extrabold text-[#191536] dark:text-[#FFFFFF]">
                        <div className="text-sm">{q.feature}</div>
                        <div className="text-[10px] font-bold text-[#5F5A88] dark:text-[#9494A3] mt-0.5">
                          {q.category}
                        </div>
                      </td>
                      <td className="p-3.5">
                        <span className={`inline-flex items-center px-2.5 py-1 rounded-md text-xs font-black border ${q.badgeColor} tabular-nums whitespace-nowrap`}>
                          {q.dailyLimit} {q.unit.includes('/') ? q.unit.split('/')[1] : ''}
                        </span>
                        <div className="text-[10px] font-semibold text-[#5F5A88] dark:text-[#9494A3] mt-1">
                          {q.resetCycle}
                        </div>
                      </td>
                      <td className="p-3.5 font-bold text-[#6C5CE7] dark:text-[#CCFF00] tabular-nums">
                        {q.xpReward || 'N/A'}
                      </td>
                      <td className="p-3.5 text-[#48436E] dark:text-[#B8B8C6] max-w-sm leading-relaxed font-medium">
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
            <div className="p-4 rounded-xl bg-[#E6F2FF] dark:bg-[#102442] border-2 border-[#93C5FD] dark:border-[#2B5AA6] flex items-start gap-3">
              <Database className="w-5 h-5 text-[#0E4A8A] dark:text-[#93C5FD] shrink-0 mt-0.5" />
              <div className="space-y-1 text-xs">
                <h4 className="font-black text-[#0E4A8A] dark:text-[#93C5FD]">
                  Firebase Console Sync &amp; Permanent Leaderboard Storage Guarantee
                </h4>
                <p className="text-[#191536] dark:text-[#E4E4E7] leading-relaxed font-medium">
                  Every user account created or signed in (email or user ID) is persisted to Cloud Firestore (database ID:{' '}
                  <code className="font-mono bg-[#FFFFFF] dark:bg-[#111114] px-1.5 py-0.5 rounded border border-[#93C5FD] dark:border-[#2B5AA6]">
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
                className={`min-h-[36px] px-3.5 py-1.5 rounded-lg text-xs font-extrabold transition-colors cursor-pointer border-2 whitespace-nowrap ${
                  selectedCategory === cat.id
                    ? 'bg-[#6C5CE7] dark:bg-[#CCFF00] text-white dark:text-[#09090B] border-[#4737C9] dark:border-[#99BF00]'
                    : 'bg-[#FFFFFF] dark:bg-[#111114] text-[#48436E] dark:text-[#B8B8C6] border-[#C8BFEB] dark:border-[#2C2C38] hover:border-[#6C5CE7] dark:hover:border-[#CCFF00]'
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
                  className={`p-5 rounded-2xl bg-[#FFFFFF] dark:bg-[#111114] border-2 transition-colors ${
                    isExpanded
                      ? 'border-[#6C5CE7] dark:border-[#CCFF00]'
                      : 'border-[#C8BFEB] dark:border-[#2C2C38] hover:border-[#6C5CE7] dark:hover:border-[#CCFF00]'
                  }`}
                >
                  <div className="space-y-3">
                    <div className="flex items-start justify-between gap-3">
                      <div className="flex items-center gap-3 min-w-0">
                        <div className="w-10 h-10 rounded-xl bg-[#F7F5FF] dark:bg-[#18181F] border-2 border-[#C8BFEB] dark:border-[#2C2C38] flex items-center justify-center text-[#6C5CE7] dark:text-[#CCFF00] shrink-0">
                          <Icon className="w-5 h-5" />
                        </div>
                        <div className="min-w-0">
                          <h3 className="text-base font-black text-[#191536] dark:text-[#FFFFFF] truncate">
                            {feat.name}
                          </h3>
                          <p className="text-xs font-medium text-[#48436E] dark:text-[#B8B8C6] line-clamp-1">
                            {feat.tagline}
                          </p>
                        </div>
                      </div>

                      <button
                        type="button"
                        onClick={() => setExpandedFeature(isExpanded ? null : feat.id)}
                        className="text-xs font-extrabold text-[#6C5CE7] dark:text-[#CCFF00] hover:underline cursor-pointer shrink-0"
                      >
                        {isExpanded ? 'Less' : 'Details'}
                      </button>
                    </div>

                    <p className="text-xs font-medium text-[#48436E] dark:text-[#B8B8C6] leading-relaxed">
                      {feat.description}
                    </p>

                    {/* Daily Quota Tag */}
                    <div className="p-2.5 rounded-lg bg-[#F7F5FF] dark:bg-[#18181F] border-2 border-[#C8BFEB] dark:border-[#2C2C38] flex items-center gap-2 text-xs">
                      <Gauge className="w-3.5 h-3.5 text-[#D97706] dark:text-[#FCD34D] shrink-0" />
                      <span className="font-black text-[#191536] dark:text-[#FFFFFF] shrink-0">Daily Quota:</span>
                      <span className="font-semibold text-[#48436E] dark:text-[#B8B8C6] truncate">
                        {feat.dailyQuota}
                      </span>
                    </div>

                    {/* Expanded Step-by-Step Instructions */}
                    {isExpanded && (
                      <div className="space-y-3 pt-3 border-t-2 border-[#EAE5FC] dark:border-[#24242E] text-xs animate-in fade-in">
                        <div>
                          <h4 className="font-black text-[#191536] dark:text-[#FFFFFF] mb-1.5 flex items-center gap-1.5">
                            <CheckCircle2 className="w-3.5 h-3.5 text-[#0E5E40] dark:text-[#6EE7B7]" />
                            <span>How to Use Step-by-Step:</span>
                          </h4>
                          <ol className="list-decimal list-inside space-y-1 text-[#48436E] dark:text-[#B8B8C6] pl-1 font-medium">
                            {feat.howToUse.map((step, sIdx) => (
                              <li key={sIdx} className="leading-relaxed">
                                {step}
                              </li>
                            ))}
                          </ol>
                        </div>

                        <div>
                          <h4 className="font-black text-[#191536] dark:text-[#FFFFFF] mb-1.5 flex items-center gap-1.5">
                            <Lightbulb className="w-3.5 h-3.5 text-[#D97706] dark:text-[#FCD34D]" />
                            <span>Pro-Scholar Tips:</span>
                          </h4>
                          <ul className="list-disc list-inside space-y-1 text-[#48436E] dark:text-[#B8B8C6] pl-1 font-medium">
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
                      <span className="text-[11px] font-bold text-[#5F5A88] dark:text-[#9494A3] font-mono">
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

      {/* TAB 2B: AMI AI LOCATION & ACCESS GUIDE */}
      {activeTab === 'ami' && (
        <div className="space-y-6 animate-in fade-in duration-150">
          <div className="p-6 sm:p-8 rounded-2xl bg-[#FFFFFF] dark:bg-[#111114] border-2 border-[#C8BFEB] dark:border-[#2C2C38] space-y-6">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-4 border-b-2 border-[#EAE5FC] dark:border-[#24242E]">
              <div className="space-y-1">
                <h2 className="text-xl sm:text-2xl font-black font-display text-[#191536] dark:text-[#FFFFFF] flex items-center gap-2">
                  <Sparkles className="w-5 h-5 text-[#6C5CE7] dark:text-[#CCFF00]" />
                  <span>Where AMI AI Is Located &amp; How to Access It</span>
                </h2>
                <p className="text-xs font-medium text-[#48436E] dark:text-[#B8B8C6]">
                  AMI (Advanced Multimodal Intelligence) is built directly into Learn.co with instant entry points across desktop and mobile.
                </p>
              </div>
              <Button size="sm" variant="primary" onClick={() => onNavigateToTab('ami')}>
                Open AMI AI Now <ArrowRight className="w-3.5 h-3.5 ml-1" />
              </Button>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
              <div className="p-4 rounded-xl bg-[#F7F5FF] dark:bg-[#18181F] border-2 border-[#C8BFEB] dark:border-[#2C2C38] space-y-1.5">
                <div className="text-xs font-black uppercase text-[#6C5CE7] dark:text-[#CCFF00]">1. Top Header Bar</div>
                <p className="text-xs font-medium text-[#191536] dark:text-[#FFFFFF]">
                  Click the <strong>AMI AI</strong> tab button next to the search bar at the top of the screen.
                </p>
              </div>
              <div className="p-4 rounded-xl bg-[#F7F5FF] dark:bg-[#18181F] border-2 border-[#C8BFEB] dark:border-[#2C2C38] space-y-1.5">
                <div className="text-xs font-black uppercase text-[#6C5CE7] dark:text-[#CCFF00]">2. Left Sidebar</div>
                <p className="text-xs font-medium text-[#191536] dark:text-[#FFFFFF]">
                  Select <strong>AMI AI (LIVE)</strong> directly under <strong>Doubts</strong> in the left navigation rail.
                </p>
              </div>
              <div className="p-4 rounded-xl bg-[#F7F5FF] dark:bg-[#18181F] border-2 border-[#C8BFEB] dark:border-[#2C2C38] space-y-1.5">
                <div className="text-xs font-black uppercase text-[#6C5CE7] dark:text-[#CCFF00]">3. Home &amp; Mobile Tab</div>
                <p className="text-xs font-medium text-[#191536] dark:text-[#FFFFFF]">
                  Tap the <strong>AMI AI</strong> tile on the Home Dashboard, in the mobile bottom bar, or press <strong>⌘K</strong> and type <em>AMI</em>.
                </p>
              </div>
            </div>

            <div className="space-y-3">
              <h3 className="text-sm font-black uppercase tracking-wider text-[#48436E] dark:text-[#B8B8C6]">
                Inside the AMI Suite (7 Workspaces)
              </h3>
              <div className="grid grid-cols-1 md:grid-cols-2 gap-3 text-xs">
                <div className="p-3.5 rounded-xl bg-[#F7F5FF] dark:bg-[#18181F] border-2 border-[#C8BFEB] dark:border-[#2C2C38]">
                  <strong className="text-[#191536] dark:text-[#FFFFFF]">Live Voice &amp; Voice Input:</strong>{' '}
                  <span className="text-[#48436E] dark:text-[#B8B8C6]">Two-way Gemini Live mic + optional 1 FPS webcam stream, Guest Voice Turn capture, &quot;Hey AMI&quot; wake word, and Speak mic buttons across all AMI agents &amp; panels.</span>
                </div>
                <div className="p-3.5 rounded-xl bg-[#F7F5FF] dark:bg-[#18181F] border-2 border-[#C8BFEB] dark:border-[#2C2C38]">
                  <strong className="text-[#191536] dark:text-[#FFFFFF]">AI Agents (11 Modes):</strong>{' '}
                  <span className="text-[#48436E] dark:text-[#B8B8C6]">Auto Orchestrator, Research, Coding, Education, Productivity, Assistant, Document, Vision, Data, Planning, and Concise Voice.</span>
                </div>
                <div className="p-3.5 rounded-xl bg-[#F7F5FF] dark:bg-[#18181F] border-2 border-[#C8BFEB] dark:border-[#2C2C38]">
                  <strong className="text-[#191536] dark:text-[#FFFFFF]">Web Research Engine:</strong>{' '}
                  <span className="text-[#48436E] dark:text-[#B8B8C6]">6 research modes (Quick, Deep, Technical, Academic, Comparative, News) with Google Search grounding &amp; focus URLs.</span>
                </div>
                <div className="p-3.5 rounded-xl bg-[#F7F5FF] dark:bg-[#18181F] border-2 border-[#C8BFEB] dark:border-[#2C2C38]">
                  <strong className="text-[#191536] dark:text-[#FFFFFF]">Vision &amp; Files:</strong>{' '}
                  <span className="text-[#48436E] dark:text-[#B8B8C6]">Drop, paste, or snap webcam frames of diagrams, PDFs, or CSV/JSON files to extract findings &amp; charts.</span>
                </div>
                <div className="p-3.5 rounded-xl bg-[#F7F5FF] dark:bg-[#18181F] border-2 border-[#C8BFEB] dark:border-[#2C2C38]">
                  <strong className="text-[#191536] dark:text-[#FFFFFF]">Personal Memory Vault:</strong>{' '}
                  <span className="text-[#48436E] dark:text-[#B8B8C6]">Store categorized study preferences and goals so every AMI Agent, Brief, and Research query remembers them.</span>
                </div>
                <div className="p-3.5 rounded-xl bg-[#F7F5FF] dark:bg-[#18181F] border-2 border-[#C8BFEB] dark:border-[#2C2C38]">
                  <strong className="text-[#191536] dark:text-[#FFFFFF]">Workflows, Simulator, Weather &amp; Briefs:</strong>{' '}
                  <span className="text-[#48436E] dark:text-[#B8B8C6]">Build step-by-step plans linked to Learn.co tabs, simulate multi-variable outcomes, and pull live city weather &amp; daily prep briefs.</span>
                </div>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* TAB 3: 60-SECOND QUICKSTART */}
      {activeTab === 'quickstart' && (
        <div className="space-y-6 animate-in fade-in duration-150">
          <div className="p-6 sm:p-8 rounded-2xl bg-[#FFFFFF] dark:bg-[#111114] border-2 border-[#C8BFEB] dark:border-[#2C2C38] space-y-6">
            <div className="pb-4 border-b-2 border-[#EAE5FC] dark:border-[#24242E]">
              <h2 className="text-xl sm:text-2xl font-black font-display text-[#191536] dark:text-[#FFFFFF] flex items-center gap-2">
                <Zap className="w-5 h-5 text-[#D97706] dark:text-[#CCFF00]" />
                <span>60-Second Rapid Onboarding Walkthrough</span>
              </h2>
              <p className="text-xs font-medium text-[#48436E] dark:text-[#B8B8C6] mt-1">
                New to Learn.co? Follow this 3-step sprint to get fully set up in under 60 seconds.
              </p>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
              <div className="p-5 rounded-xl bg-[#F7F5FF] dark:bg-[#18181F] border-2 border-[#C8BFEB] dark:border-[#2C2C38] flex flex-col justify-between gap-4">
                <div className="space-y-2.5">
                  <div className="w-8 h-8 rounded-lg bg-[#6C5CE7] dark:bg-[#CCFF00] text-white dark:text-[#09090B] font-black flex items-center justify-center text-sm tabular-nums">
                    1
                  </div>
                  <h3 className="text-sm font-black text-[#191536] dark:text-[#FFFFFF]">
                    Authenticate Your Scholar Profile
                  </h3>
                  <p className="text-xs font-medium text-[#48436E] dark:text-[#B8B8C6] leading-relaxed">
                    Click <strong>Sign In</strong> or enter your email. Your account syncs automatically to Cloud Firestore and registers on the permanent Leaderboard.
                  </p>
                </div>
                <Button size="sm" variant="outline" className="w-full text-xs" onClick={() => onNavigateToTab('auth')}>
                  Sign In / Register
                </Button>
              </div>

              <div className="p-5 rounded-xl bg-[#F7F5FF] dark:bg-[#18181F] border-2 border-[#C8BFEB] dark:border-[#2C2C38] flex flex-col justify-between gap-4">
                <div className="space-y-2.5">
                  <div className="w-8 h-8 rounded-lg bg-[#D97706] text-white font-black flex items-center justify-center text-sm tabular-nums">
                    2
                  </div>
                  <h3 className="text-sm font-black text-[#191536] dark:text-[#FFFFFF]">
                    Ignite Streak with Flash Check
                  </h3>
                  <p className="text-xs font-medium text-[#48436E] dark:text-[#B8B8C6] leading-relaxed">
                    Click <strong>⚡ Flash Check</strong> in the top navigation header. Answer 3 diagnostic questions in 60s to advance your streak and earn <strong>+15 XP</strong>.
                  </p>
                </div>
                <Button size="sm" variant="outline" className="w-full text-xs" onClick={() => onNavigateToTab('practice')}>
                  Launch Flash Check
                </Button>
              </div>

              <div className="p-5 rounded-xl bg-[#F7F5FF] dark:bg-[#18181F] border-2 border-[#C8BFEB] dark:border-[#2C2C38] flex flex-col justify-between gap-4">
                <div className="space-y-2.5">
                  <div className="w-8 h-8 rounded-lg bg-[#0E5E40] dark:bg-[#2FA87A] text-white dark:text-[#09090B] font-black flex items-center justify-center text-sm tabular-nums">
                    3
                  </div>
                  <h3 className="text-sm font-black text-[#191536] dark:text-[#FFFFFF]">
                    Execute Your 25-Minute Deep Sprint
                  </h3>
                  <p className="text-xs font-medium text-[#48436E] dark:text-[#B8B8C6] leading-relaxed">
                    Open <strong>Zen Focus Timer</strong>, activate 40Hz Gamma Audio, and solve 5 calibrated practice problems to bag <strong>+50 XP</strong>.
                  </p>
                </div>
                <Button size="sm" variant="primary" className="w-full text-xs" onClick={() => onNavigateToTab('focus')}>
                  Start 25m Sprint
                </Button>
              </div>
            </div>

            {/* Keyboard Shortcuts Matrix */}
            <div className="p-5 rounded-xl bg-[#F7F5FF] dark:bg-[#18181F] border-2 border-[#C8BFEB] dark:border-[#2C2C38] space-y-3">
              <h3 className="text-sm font-black text-[#191536] dark:text-[#FFFFFF] flex items-center gap-2">
                <Sliders className="w-4 h-4 text-[#6C5CE7] dark:text-[#CCFF00]" />
                <span>Scholar Power Shortcuts</span>
              </h3>
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 text-xs">
                <div className="p-2.5 rounded-lg bg-[#FFFFFF] dark:bg-[#111114] border-2 border-[#C8BFEB] dark:border-[#2C2C38]">
                  <span className="font-mono text-[#6C5CE7] dark:text-[#CCFF00] font-black block">⌘K / Ctrl+K</span>
                  <span className="text-[#48436E] dark:text-[#B8B8C6] text-[11px] font-medium">Global Search Modal</span>
                </div>
                <div className="p-2.5 rounded-lg bg-[#FFFFFF] dark:bg-[#111114] border-2 border-[#C8BFEB] dark:border-[#2C2C38]">
                  <span className="font-mono text-[#6C5CE7] dark:text-[#CCFF00] font-black block">Alt + F</span>
                  <span className="text-[#48436E] dark:text-[#B8B8C6] text-[11px] font-medium">Instant Flash Check</span>
                </div>
                <div className="p-2.5 rounded-lg bg-[#FFFFFF] dark:bg-[#111114] border-2 border-[#C8BFEB] dark:border-[#2C2C38]">
                  <span className="font-mono text-[#6C5CE7] dark:text-[#CCFF00] font-black block">Click Formula</span>
                  <span className="text-[#48436E] dark:text-[#B8B8C6] text-[11px] font-medium">Formula Inspector</span>
                </div>
                <div className="p-2.5 rounded-lg bg-[#FFFFFF] dark:bg-[#111114] border-2 border-[#C8BFEB] dark:border-[#2C2C38]">
                  <span className="font-mono text-[#6C5CE7] dark:text-[#CCFF00] font-black block">Zen Toggle</span>
                  <span className="text-[#48436E] dark:text-[#B8B8C6] text-[11px] font-medium">Distraction-Free Canvas</span>
                </div>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* TAB 4: EFFICIENT STUDY WORKFLOWS */}
      {activeTab === 'workflows' && (
        <div className="space-y-6 animate-in fade-in duration-150">
          <div className="p-6 sm:p-8 rounded-2xl bg-[#FFFFFF] dark:bg-[#111114] border-2 border-[#C8BFEB] dark:border-[#2C2C38] space-y-6">
            <div className="pb-4 border-b-2 border-[#EAE5FC] dark:border-[#24242E]">
              <h2 className="text-xl sm:text-2xl font-black font-display text-[#191536] dark:text-[#FFFFFF] flex items-center gap-2">
                <Lightbulb className="w-5 h-5 text-[#D97706] dark:text-[#CCFF00]" />
                <span>Battle-Tested Study Workflows (By Objective)</span>
              </h2>
              <p className="text-xs font-medium text-[#48436E] dark:text-[#B8B8C6] mt-1">
                Select your current academic goal to see the exact sequence of tools and recommended daily minutes.
              </p>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              {/* Routine 1 */}
              <div className="p-5 rounded-xl bg-[#F7F5FF] dark:bg-[#18181F] border-2 border-[#C8BFEB] dark:border-[#2C2C38] flex flex-col justify-between gap-4">
                <div className="space-y-3">
                  <div className="flex items-center justify-between">
                    <span className="px-2.5 py-0.5 rounded-md text-[10px] font-black bg-[#ECE7FF] dark:bg-[#1E193A] text-[#4737C9] dark:text-[#C4B5FD] border border-[#B4A7F5] dark:border-[#5547B8] uppercase">
                      Objective A
                    </span>
                    <span className="text-xs font-bold text-[#48436E] dark:text-[#B8B8C6] tabular-nums">
                      45 Minutes / Day
                    </span>
                  </div>
                  <h3 className="text-base font-black text-[#191536] dark:text-[#FFFFFF]">
                    &ldquo;I want maximum exam retention with zero burnout&rdquo;
                  </h3>
                  <ol className="list-decimal list-inside space-y-2 text-xs font-medium text-[#48436E] dark:text-[#B8B8C6]">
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
              <div className="p-5 rounded-xl bg-[#F7F5FF] dark:bg-[#18181F] border-2 border-[#C8BFEB] dark:border-[#2C2C38] flex flex-col justify-between gap-4">
                <div className="space-y-3">
                  <div className="flex items-center justify-between">
                    <span className="px-2.5 py-0.5 rounded-md text-[10px] font-black bg-[#ECE7FF] dark:bg-[#1E193A] text-[#4737C9] dark:text-[#C4B5FD] border border-[#B4A7F5] dark:border-[#5547B8] uppercase">
                      Objective B
                    </span>
                    <span className="text-xs font-bold text-[#48436E] dark:text-[#B8B8C6] tabular-nums">
                      30 Minutes / Session
                    </span>
                  </div>
                  <h3 className="text-base font-black text-[#191536] dark:text-[#FFFFFF]">
                    &ldquo;I have dense lecture notes and need flashcards&rdquo;
                  </h3>
                  <ol className="list-decimal list-inside space-y-2 text-xs font-medium text-[#48436E] dark:text-[#B8B8C6]">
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
              <div className="p-5 rounded-xl bg-[#F7F5FF] dark:bg-[#18181F] border-2 border-[#C8BFEB] dark:border-[#2C2C38] flex flex-col justify-between gap-4">
                <div className="space-y-3">
                  <div className="flex items-center justify-between">
                    <span className="px-2.5 py-0.5 rounded-md text-[10px] font-black bg-[#D9F7EA] dark:bg-[#113325] text-[#0E5E40] dark:text-[#6EE7B7] border border-[#2FA87A] dark:border-[#1E6F54] uppercase">
                      Objective C
                    </span>
                    <span className="text-xs font-bold text-[#48436E] dark:text-[#B8B8C6] tabular-nums">
                      10 Minutes
                    </span>
                  </div>
                  <h3 className="text-base font-black text-[#191536] dark:text-[#FFFFFF]">
                    &ldquo;I want to become a verified STEM Mentor&rdquo;
                  </h3>
                  <ol className="list-decimal list-inside space-y-2 text-xs font-medium text-[#48436E] dark:text-[#B8B8C6]">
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
              <div className="p-5 rounded-xl bg-[#F7F5FF] dark:bg-[#18181F] border-2 border-[#C8BFEB] dark:border-[#2C2C38] flex flex-col justify-between gap-4">
                <div className="space-y-3">
                  <div className="flex items-center justify-between">
                    <span className="px-2.5 py-0.5 rounded-md text-[10px] font-black bg-[#FEF3C7] dark:bg-[#3A270B] text-[#78350F] dark:text-[#FCD34D] border border-[#D97706] dark:border-[#996B15] uppercase">
                      Objective D
                    </span>
                    <span className="text-xs font-bold text-[#48436E] dark:text-[#B8B8C6]">
                      Exam Preparation
                    </span>
                  </div>
                  <h3 className="text-base font-black text-[#191536] dark:text-[#FFFFFF]">
                    &ldquo;I have an exam in 2–4 weeks&rdquo;
                  </h3>
                  <ol className="list-decimal list-inside space-y-2 text-xs font-medium text-[#48436E] dark:text-[#B8B8C6]">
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
          <div className="p-6 sm:p-8 rounded-2xl bg-[#FFFFFF] dark:bg-[#111114] border-2 border-[#C8BFEB] dark:border-[#2C2C38] space-y-5">
            <div className="pb-4 border-b-2 border-[#EAE5FC] dark:border-[#24242E]">
              <h2 className="text-xl sm:text-2xl font-black font-display text-[#191536] dark:text-[#FFFFFF] flex items-center gap-2">
                <HelpCircle className="w-5 h-5 text-[#6C5CE7] dark:text-[#CCFF00]" />
                <span>Frequently Asked Questions &amp; Scholar Knowledge Base</span>
              </h2>
              <p className="text-xs font-medium text-[#48436E] dark:text-[#B8B8C6] mt-1">
                Answers to common questions about quotas, Firebase accounts, leaderboard positions, and AI features.
              </p>
            </div>

            <div className="space-y-3">
              {[
                {
                  q: 'Why is there a limit of 25 practice questions and 3 Creator Studio artifacts per day?',
                  a: 'Learn.co is designed around spaced repetition and deliberate practice. Solving 20–25 calibrated problems daily over 30 days yields dramatically higher retention than cramming 150 problems in a single weekend while keeping generation reliable.',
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
                  q: 'Can I use Learn.co when I am offline or traveling?',
                  a: 'Yes! Learn.co includes a service worker and local cache via PWA Offline Sync. Cached questions and notes work offline and sync automatically once reconnected.',
                },
              ].map((item, idx) => (
                <div
                  key={idx}
                  className="p-4 rounded-xl bg-[#F7F5FF] dark:bg-[#18181F] border-2 border-[#C8BFEB] dark:border-[#2C2C38] space-y-1.5"
                >
                  <h3 className="text-sm font-black text-[#191536] dark:text-[#FFFFFF] flex items-center gap-2">
                    <Check className="w-4 h-4 text-[#0E5E40] dark:text-[#6EE7B7] shrink-0" />
                    <span>{item.q}</span>
                  </h3>
                  <p className="text-xs font-medium text-[#48436E] dark:text-[#B8B8C6] leading-relaxed pl-6">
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
