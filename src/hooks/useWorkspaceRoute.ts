import { useCallback, useEffect, useState } from 'react';
import { FEATURES_BY_ID } from '../utils/navigationFeatures';
import { SUBJECT_SUMMARIES } from '../data/curriculumMeta';
import type { SubjectId } from '../types';

const publicAnchors = new Set(['overview', 'ecosystem', 'workflow', 'mentorship', 'auth-portal', 'about']);
const accountViews = new Set(['signin', 'signup', 'signout', 'auth']);
const savedSections = new Set(['notes', 'flashcards', 'bookmarks'] as const);
const profileTabs = new Set(['analytics', 'settings', 'mistakes', 'xp_trail', 'library'] as const);
const profileSettingsSections = new Set(['account', 'appearance', 'learning', 'notifications', 'privacy'] as const);
const amiTabs = new Set(['live', 'agents', 'research', 'vision', 'memory', 'workflows', 'simulator'] as const);
const achieversTabs = new Set([
  'arena',
  'goals',
  'workouts',
  'mentors',
  'games',
  'tests',
  'coding',
  'flashcards',
] as const);
const aiToolTabs = new Set(['teacher', 'doubt', 'quiz', 'notes', 'revision', 'evaluator'] as const);
const studyStudioTabs = new Set([
  'sets',
  'workspace',
  'mindmap',
  'podcast',
  'lecture',
  'quiz',
  'exam',
  'flashcards',
  'essay',
  'explainer',
  'arcade',
] as const);

export type AmiSubRoute = 'live' | 'agents' | 'research' | 'vision' | 'memory' | 'workflows' | 'simulator';
export type AchieversSubRoute =
  | 'arena'
  | 'goals'
  | 'workouts'
  | 'mentors'
  | 'games'
  | 'tests'
  | 'coding'
  | 'flashcards';
export type AiToolSubRoute = 'teacher' | 'doubt' | 'quiz' | 'notes' | 'revision' | 'evaluator';
export type StudyStudioSubRoute =
  | 'sets'
  | 'workspace'
  | 'mindmap'
  | 'podcast'
  | 'lecture'
  | 'quiz'
  | 'exam'
  | 'flashcards'
  | 'essay'
  | 'explainer'
  | 'arcade';

export interface WorkspaceRouteOptions {
  subjectId?: SubjectId;
  conceptId?: string;
  section?: 'notes' | 'flashcards' | 'bookmarks';
  subtab?: 'analytics' | 'settings' | 'mistakes' | 'xp_trail' | 'library';
  settingsSection?: 'account' | 'appearance' | 'learning' | 'notifications' | 'privacy';
  amiTab?: AmiSubRoute;
  achieversTab?: AchieversSubRoute;
  aiTool?: AiToolSubRoute;
  studyStudioTab?: StudyStudioSubRoute;
}

function readRoute() {
  const raw = window.location.hash.slice(1);
  // The bare URL is the public marketing site. Workspace URLs always carry a section.
  if (!raw) {
    return {
      tab: 'dashboard',
      subjectId: undefined,
      conceptId: undefined,
      savedSection: undefined,
      profileTab: undefined,
      profileSection: undefined,
      amiTab: undefined,
      achieversTab: undefined,
      aiTool: undefined,
      studyStudioTab: undefined,
      publicPage: true,
    };
  }
  const [name, second, third] = raw.split('/');
  const tab = name === 'guide' ? 'user-guide' : name === 'exam-forecast' ? 'forecaster' : name;
  const subjectId = tab === 'learn' ? SUBJECT_SUMMARIES.find((s) => s.id === second)?.id : undefined;
  const savedSection =
    tab === 'saved' && savedSections.has(second as any)
      ? (second as 'notes' | 'flashcards' | 'bookmarks')
      : undefined;
  const profileTab =
    tab === 'profile' && profileTabs.has(second as any)
      ? (second as 'analytics' | 'settings' | 'mistakes' | 'xp_trail' | 'library')
      : undefined;
  const profileSection =
    profileTab === 'settings' && profileSettingsSections.has(third as any)
      ? (third as 'account' | 'appearance' | 'learning' | 'notifications' | 'privacy')
      : undefined;
  const amiTab =
    tab === 'ami' && amiTabs.has(second as any) ? (second as AmiSubRoute) : undefined;
  const achieversTab =
    tab === 'achievers' && achieversTabs.has(second as any)
      ? (second as AchieversSubRoute)
      : undefined;
  const aiTool =
    tab === 'ai-tools' && aiToolTabs.has(second as any) ? (second as AiToolSubRoute) : undefined;
  const studyStudioTab =
    tab === 'study-studio' && studyStudioTabs.has(second as any)
      ? (second as StudyStudioSubRoute)
      : undefined;

  return {
    tab: FEATURES_BY_ID.has(tab) || accountViews.has(tab) ? tab : 'dashboard',
    subjectId,
    conceptId: subjectId && /^[\w-]{1,128}$/.test(third || '') ? third : undefined,
    savedSection,
    profileTab,
    profileSection,
    amiTab,
    achieversTab,
    aiTool,
    studyStudioTab,
    publicPage: publicAnchors.has(name),
  };
}

function buildRouteHash(tab: string, options?: WorkspaceRouteOptions): string {
  if (tab === 'learn' && options?.subjectId) {
    return `#learn/${options.subjectId}${options.conceptId ? `/${options.conceptId}` : ''}`;
  }
  if (tab === 'saved' && options?.section && savedSections.has(options.section)) {
    return `#saved/${options.section}`;
  }
  if (tab === 'profile' && options?.subtab && profileTabs.has(options.subtab)) {
    return `#profile/${options.subtab}${
      options.subtab === 'settings' && options.settingsSection && profileSettingsSections.has(options.settingsSection)
        ? `/${options.settingsSection}`
        : ''
    }`;
  }
  if (tab === 'ami' && options?.amiTab && amiTabs.has(options.amiTab)) {
    return `#ami/${options.amiTab}`;
  }
  if (tab === 'achievers' && options?.achieversTab && achieversTabs.has(options.achieversTab)) {
    return `#achievers/${options.achieversTab}`;
  }
  if (tab === 'ai-tools' && options?.aiTool && aiToolTabs.has(options.aiTool)) {
    return `#ai-tools/${options.aiTool}`;
  }
  if (tab === 'study-studio' && options?.studyStudioTab && studyStudioTabs.has(options.studyStudioTab)) {
    return `#study-studio/${options.studyStudioTab}`;
  }
  return `#${tab}`;
}

/** Only public curriculum IDs and non-sensitive sub-tabs belong in the URL. Never put prompts, task names or account details in history. */
export function useWorkspaceRoute() {
  const [route, setRoute] = useState(readRoute);
  useEffect(() => {
    const sync = () => {
      if (location.hash === '#main-content') return;
      setRoute(readRoute());
    };
    // navigate() uses pushState, which emits popstate (not hashchange).
    // Listen to both so browser Back/Forward and external hash changes stay in sync.
    window.addEventListener('hashchange', sync);
    window.addEventListener('popstate', sync);
    return () => {
      window.removeEventListener('hashchange', sync);
      window.removeEventListener('popstate', sync);
    };
  }, []);
  const navigate = useCallback((tab: string, options?: WorkspaceRouteOptions) => {
    const hash = buildRouteHash(tab, options);
    if (window.location.hash !== hash) window.history.pushState(null, '', hash);
    setRoute(readRoute());
  }, []);
  useEffect(() => {
    const title = FEATURES_BY_ID.get(route.tab)?.label || 'Account';
    document.title = route.publicPage ? 'LearnCo — Your AI learning workspace' : `${title} · LearnCo`;
    if (!route.publicPage) window.scrollTo({ top: 0, behavior: 'instant' });
  }, [route]);
  return { route, navigate };
}
