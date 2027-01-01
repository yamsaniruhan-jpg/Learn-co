import {
  LayoutDashboard, BookOpen, Library, Target, CalendarDays, Sparkles, Compass,
  ChartNoAxesCombined, Award, Trophy, ShieldCheck, User, BookMarked, Timer, HelpCircle,
  FlaskConical, Users, TrendingUp, Mic, CloudDownload, ShoppingBag, Swords, GitBranch,
  Shapes, FileText, WandSparkles, AudioLines, NotebookPen, Headphones, type LucideIcon,
} from 'lucide-react';

export interface NavFeature {
  id: string;
  label: string;
  shortLabel: string;
  category: string;
  icon: LucideIcon;
  description: string;
}

// One catalogue supplies the sidebar, mobile menu, document titles and command palette.
const catalogue: Record<string, [string, string, LucideIcon, string, string?][]> = {
  Core: [
    ['dashboard', 'Dashboard', LayoutDashboard, 'Daily goals, tasks and recent lessons', 'Home'],
    ['learn', 'My learning', BookOpen, 'Subjects, curriculum and lessons', 'Learn'],
    ['copilot', 'AI tutor', Sparkles, 'Omni Copilot chat, hints and photo doubt solver', 'Tutor'],
    ['practice', 'Practice', Target, 'Question sets, quizzes, coding and mock exams'],
    ['planner', 'Study planner', CalendarDays, 'Calendar, study plan, schedule and tasks', 'Plan'],
    ['intelligence', 'Progress', ChartNoAxesCombined, 'Analytics, revision and mistake notebook'],
  ],
  'Study tools': [
    ['create', 'Creator Studio', WandSparkles, 'Turn documents into notes, quizzes and flashcards', 'Create'],
    ['saved', 'My library', BookMarked, 'Saved notes, bookmarks and flashcards', 'Library'],
    ['focus', 'Focus timer', Timer, 'Zen focus, Pomodoro and soundscapes', 'Focus'],
    ['simulations', 'Simulations', FlaskConical, 'Interactive science and math labs', 'Labs'],
    ['knowledge-tree', 'Knowledge tree', GitBranch, 'Skill map and chapter boss battles', 'Skill tree'],
    ['concepts', 'Concept library', Library, 'Textbooks and the concept matrix', 'Concepts'],
    ['digital-archive', 'Digital archive', NotebookPen, 'Free books and research resources', 'Archive'],
  ],
  'AI & exam prep': [
    ['study-studio', 'Study studio', Headphones, 'Audio recaps, live lectures, essay grader, explainers and arcade', 'Studio'],
    ['ai-tools', 'AI tools', Shapes, 'AI teacher, notes maker, quiz generator and evaluator'],
    ['ami', 'AMI assistant', AudioLines, 'Live voice, vision, agents, memory and research', 'AMI'],
    ['voice-exam', 'Voice exam', Mic, 'Practice answering questions aloud', 'Voice'],
    ['forecaster', 'Exam forecast', TrendingUp, 'Score predictions and exam readiness', 'Forecast'],
  ],
  Community: [
    ['marketplace', 'Course marketplace', ShoppingBag, 'Discover, enrol in or publish courses', 'Courses'],
    ['mentor', 'Mentorship', Compass, 'Find a mentor or become one', 'Mentor'],
    ['study-rooms', 'Study rooms', Users, 'Study live with other learners', 'Rooms'],
    ['leaderboard', 'Leaderboard', Trophy, 'Rankings and promotion stages', 'Ranks'],
    ['gamification', 'Achievements', Award, 'XP, levels, streaks, missions and badges', 'Badges'],
    ['achievers', 'Achievers hub', Swords, 'RPG challenges, coding and mini-games', 'Achievers'],
  ],
  'Account & support': [
    ['profile', 'Profile & settings', User, 'Your account, appearance and privacy', 'Profile'],
    ['offline-sync', 'Offline access', CloudDownload, 'Offline study packs, install and sync', 'Sync'],
    ['user-guide', 'Help center', HelpCircle, 'User guide, daily limits and walkthroughs', 'Help'],
    ['docs', 'Documentation', FileText, 'Platform reference', 'Docs'],
    ['admin', 'Admin Studio', ShieldCheck, 'Platform metrics and review queues', 'Admin'],
  ],
};

export const CATEGORY_ORDER = Object.keys(catalogue);
export const ALL_APP_FEATURES: NavFeature[] = Object.entries(catalogue).flatMap(([category, rows]) =>
  rows.map(([id, label, icon, description, shortLabel = label]) => ({ id, label, icon, description, shortLabel, category }))
);
export const FEATURES_BY_ID = new Map(ALL_APP_FEATURES.map(item => [item.id, item]));

export function groupNavFeatures<T extends { category: string }>(features: T[]) {
  const groups = new Map<string, T[]>();
  for (const feature of features) {
    const category = feature.category || 'Other';
    if (!groups.has(category)) groups.set(category, []);
    groups.get(category)!.push(feature);
  }
  return [...groups.keys()].sort((a, b) => {
    const ai = CATEGORY_ORDER.indexOf(a), bi = CATEGORY_ORDER.indexOf(b);
    if (ai === -1 && bi === -1) return a.localeCompare(b);
    if (ai === -1) return 1;
    if (bi === -1) return -1;
    return ai - bi;
  }).map((category) => ({ category, features: groups.get(category)! }));
}
