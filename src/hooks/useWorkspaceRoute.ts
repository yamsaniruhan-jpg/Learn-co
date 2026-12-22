import { useCallback, useEffect, useState } from 'react';
import { FEATURES_BY_ID } from '../utils/navigationFeatures';
import { SUBJECT_SUMMARIES } from '../data/curriculumMeta';
import type { SubjectId } from '../types';

const publicAnchors = new Set(['overview', 'ecosystem', 'workflow', 'mentorship', 'auth-portal', 'about']);
const accountViews = new Set(['signin', 'signup', 'signout', 'auth']);

function readRoute() {
  const raw = window.location.hash.slice(1);
  // The bare URL is the public marketing site. Workspace URLs always carry a section.
  if (!raw) return { tab: 'dashboard', subjectId: undefined, conceptId: undefined, publicPage: true };
  const [name, subject, concept] = raw.split('/');
  const tab = name === 'guide' ? 'user-guide' : name;
  const subjectId = SUBJECT_SUMMARIES.find(s => s.id === subject)?.id;
  return {
    tab: FEATURES_BY_ID.has(tab) || accountViews.has(tab) ? tab : 'dashboard',
    subjectId,
    conceptId: subjectId && /^[\w-]{1,128}$/.test(concept || '') ? concept : undefined,
    publicPage: publicAnchors.has(name),
  };
}

/** Only public curriculum IDs belong in the URL. Never put prompts, task names or account details in history. */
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
  const navigate = useCallback((tab: string, lesson?: { subjectId?: SubjectId; conceptId?: string }) => {
    const hash = `#${tab}${tab === 'learn' && lesson?.subjectId ? `/${lesson.subjectId}${lesson.conceptId ? `/${lesson.conceptId}` : ''}` : ''}`;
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
