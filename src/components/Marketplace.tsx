import React, { useState, useEffect, useRef } from 'react';
import { apiCall } from '../client/firebase';
import { useAuth } from '../context/AuthContext';
import { AuthClient } from '../services/authClient';
import { FormattedMathText } from './common/FormattedMathText';
import { recordDailyActivity } from '../utils/streakManager';
import { useDialogA11y } from '../hooks/useDialogA11y';
import {
  MarketplaceCourseProgress,
  fetchPublishedCoursesFromFirestore,
} from '../services/marketplaceFirestore';
import {
  BookOpen,
  Users,
  Clock,
  CheckCircle,
  Search,
  Filter,
  Sparkles,
  X,
  AlertCircle,
  MessageSquare,
  ListChecks,
  Play,
  Plus,
  Award,
  ChevronRight,
  ChevronLeft,
  HelpCircle,
  Star,
} from 'lucide-react';

const SUBJECTS = [
  { value: 'math', label: 'Mathematics' },
  { value: 'physics', label: 'Physics' },
  { value: 'chemistry', label: 'Chemistry' },
  { value: 'cs', label: 'Computer Science' },
  { value: 'biology', label: 'Biology' },
  { value: 'programming', label: 'Programming' },
];

const DIFFICULTIES = ['beginner', 'intermediate', 'advanced'];

// Offline-safe course artwork. Remote thumbnails stay first choice, but the
// interface never shows a broken image when a CDN is blocked.
function courseArtwork(course: { subject?: string; thumbnailUrl?: string }) {
  const subject = (course.subject || '').toLowerCase();
  if (subject.includes('phys')) return '/illustrations/orbit.webp';
  if (subject.includes('chem')) return '/illustrations/chem.webp';
  if (subject.includes('cs') || subject.includes('program') || subject.includes('computer')) return '/illustrations/cs.webp';
  return '/illustrations/math.webp';
}

function StarRow({ rating }: { rating: number }) {
  const rounded = Math.min(5, Math.max(0, Math.round(rating)));
  return (
    <span className="market-stars" aria-label={`${rating.toFixed(1)} out of 5`}>
      {[1, 2, 3, 4, 5].map((value) => (
        <Star key={value} size={12} className={value <= rounded ? 'is-filled' : ''} />
      ))}
    </span>
  );
}

interface LessonQuiz {
  question: string;
  options: string[];
  correctIndex: number;
  explanation: string;
}

interface CourseLesson {
  id: string;
  moduleIndex: number;
  moduleTitle: string;
  title: string;
  durationMinutes: number;
  summary: string;
  contentMarkdown: string;
  keyFormulas?: string[];
  quiz?: LessonQuiz;
}

export default function Marketplace() {
  const { isAuthenticated, user } = useAuth();
  const [courses, setCourses] = useState<any[]>([]);
  const [catalogSource, setCatalogSource] = useState<string | null>(null);
  const searchRequest = useRef(0);
  const [query, setQuery] = useState('');
  const [subject, setSubject] = useState('');
  const [difficulty, setDifficulty] = useState('');
  const [sort, setSort] = useState('newest');
  const [onlyEnrolled, setOnlyEnrolled] = useState(false);
  const [loading, setLoading] = useState(false);
  const [selectedCourse, setSelectedCourse] = useState<any | null>(null);
  const [activePlayerCourse, setActivePlayerCourse] = useState<any | null>(null);
  const [activeLessonIndex, setActiveLessonIndex] = useState(0);
  const [loadingCoursePlayer, setLoadingCoursePlayer] = useState(false);
  const [selectedQuizChoice, setSelectedQuizChoice] = useState<number | null>(null);
  const [quizFeedback, setQuizFeedback] = useState<{ correct: boolean; explanation: string } | null>(null);
  const [savingProgress, setSavingProgress] = useState(false);

  const [enrolling, setEnrolling] = useState(false);
  const [enrolledCourses, setEnrolledCourses] = useState<Record<string, boolean>>({});
  const [progressByCourse, setProgressByCourse] = useState<Record<string, MarketplaceCourseProgress>>({});
  const [toast, setToast] = useState<{ text: string; type: 'success' | 'error' } | null>(null);

  // Course reviews state
  const [reviews, setReviews] = useState<any[]>([]);
  const [loadingReviews, setLoadingReviews] = useState(false);
  const [reviewRating, setReviewRating] = useState(5);
  const [reviewComment, setReviewComment] = useState('');
  const [submittingReview, setSubmittingReview] = useState(false);

  // Publish course modal state
  const [showPublishModal, setShowPublishModal] = useState(false);
  const closeSelectedCourse = React.useCallback(() => setSelectedCourse(null), []);
  const closeActivePlayer = React.useCallback(() => setActivePlayerCourse(null), []);
  const closePublishModal = React.useCallback(() => setShowPublishModal(false), []);
  const courseDialogRef = useDialogA11y(Boolean(selectedCourse), closeSelectedCourse);
  const playerDialogRef = useDialogA11y(Boolean(activePlayerCourse), closeActivePlayer);
  const publishDialogRef = useDialogA11y(showPublishModal, closePublishModal);
  const courseTitleId = React.useId();
  const playerTitleId = React.useId();
  const publishTitleId = React.useId();
  const [publishingCourse, setPublishingCourse] = useState(false);
  const [pubTitle, setPubTitle] = useState('');
  const [pubSubject, setPubSubject] = useState('math');
  const [pubDifficulty, setPubDifficulty] = useState('intermediate');
  const [pubDescription, setPubDescription] = useState('');
  const [pubLessonTitle, setPubLessonTitle] = useState('');
  const [pubLessonContent, setPubLessonContent] = useState('');
  const [pubFormula, setPubFormula] = useState('');
  const [pubQuizQuestion, setPubQuizQuestion] = useState('');
  const [pubQuizCorrect, setPubQuizCorrect] = useState('');
  const [pubQuizDistractor, setPubQuizDistractor] = useState('');

  const showToast = (text: string, type: 'success' | 'error' = 'success') => {
    setToast({ text, type });
    setTimeout(() => setToast(null), 4000);
  };

  const search = async () => {
    const requestId = ++searchRequest.current;
    setLoading(true);
    try {
      const params = new URLSearchParams({ query, subject, difficulty, sort });
      const res = await apiCall(`/marketplace/search?${params}`);
      const contentType = res.headers.get('content-type') || '';
      if (!contentType.includes('application/json')) {
        throw new Error('Server returned non-JSON response.');
      }
      const data = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(data.error || `Marketplace request failed (${res.status})`);
      if (requestId === searchRequest.current) {
        let combined: any[] = data.courses || [];
        try {
          const fsCourses = isAuthenticated ? await fetchPublishedCoursesFromFirestore() : [];
          if (fsCourses.length > 0) {
            const byId = new Map<string, any>();
            for (const c of combined) byId.set(c.id, c);
            for (const fc of fsCourses) {
              const prev = byId.get(fc.id);
              byId.set(fc.id, prev ? { ...fc, ...prev } : fc);
            }
            combined = Array.from(byId.values());
          }
        } catch {
          // Ignore optional Firestore merge failure
        }
        setCourses(combined);
        setCatalogSource(data.catalogSource || null);
      }
    } catch (error: any) {
      if (requestId === searchRequest.current) {
        console.error('Search error:', error);
        showToast(error?.message || 'Could not load marketplace courses.', 'error');
      }
    } finally {
      if (requestId === searchRequest.current) setLoading(false);
    }
  };

  useEffect(() => {
    search();
    return () => {
      searchRequest.current++;
    };
  }, [subject, difficulty, sort]);

  useEffect(() => {
    if (!isAuthenticated) {
      setEnrolledCourses({});
      setProgressByCourse({});
      return;
    }
    (async () => {
      try {
        const [enrollRes, progRes] = await Promise.all([
          apiCall('/marketplace/enrollments'),
          apiCall('/marketplace/progress'),
        ]);

        if (enrollRes.ok && (enrollRes.headers.get('content-type') || '').includes('application/json')) {
          const data = await enrollRes.json();
          const map: Record<string, boolean> = {};
          (data.enrolledCourseIds || []).forEach((id: string) => {
            map[id] = true;
          });
          setEnrolledCourses(map);
        }

        const serverProgress: Record<string, MarketplaceCourseProgress> = {};
        if (progRes.ok && (progRes.headers.get('content-type') || '').includes('application/json')) {
          const pData = await progRes.json();
          Object.entries(pData.progressByCourse || {}).forEach(([cid, val]) => {
            serverProgress[cid] = val as MarketplaceCourseProgress;
          });
        }
        setProgressByCourse(serverProgress);
      } catch {
        // Ignore silent background sync error
      }
    })();
  }, [isAuthenticated]);

  const openCourseModal = async (course: any) => {
    setSelectedCourse(course);
    setReviews([]);
    setLoadingReviews(true);
    try {
      const [revRes, detailsRes] = await Promise.all([
        apiCall(`/marketplace/reviews/${course.id}`),
        apiCall(`/marketplace/course/${course.id}`),
      ]);
      if (revRes.ok && (revRes.headers.get('content-type') || '').includes('application/json')) {
        const data = await revRes.json();
        setReviews(data.reviews || []);
      }
      if (detailsRes.ok && (detailsRes.headers.get('content-type') || '').includes('application/json')) {
        const dData = await detailsRes.json();
        if (dData.course) {
          setSelectedCourse(dData.course);
        }
        if (dData.progress) {
          setProgressByCourse((prev) => ({ ...prev, [course.id]: dData.progress }));
        }
      }
    } catch {
      setReviews([]);
    } finally {
      setLoadingReviews(false);
    }
  };

  const launchCoursePlayer = async (course: any, startLessonIndex?: number) => {
    if (!isAuthenticated) {
      showToast('Please sign in first to launch interactive course lessons and track mastery.', 'error');
      return;
    }
    setLoadingCoursePlayer(true);
    try {
      // Ensure enrollment if not yet enrolled
      if (!enrolledCourses[course.id]) {
        const eRes = await apiCall(`/marketplace/enroll/${course.id}`, { method: 'POST' });
        if (!eRes.ok) {
          const failed = await eRes.json().catch(() => ({}));
          showToast(failed.error || 'Could not enroll in this course.', 'error');
          return;
        }
        setEnrolledCourses((prev) => ({ ...prev, [course.id]: true }));
      }

      const res = await apiCall(`/marketplace/course/${course.id}`);
      const data = res.ok ? await res.json() : { course };
      const fullCourse = data.course || course;
      const prog: MarketplaceCourseProgress | undefined = data.progress || progressByCourse[course.id];
      if (data.progress) {
        setProgressByCourse((prev) => ({ ...prev, [course.id]: data.progress }));
      }

      const lessons: CourseLesson[] = Array.isArray(fullCourse.lessons) ? fullCourse.lessons : [];
      const firstIncomplete =
        typeof startLessonIndex === 'number'
          ? startLessonIndex
          : Math.max(
              0,
              lessons.findIndex((l) => !prog?.completedLessonIds?.includes(l.id))
            );

      setSelectedCourse(null);
      setActivePlayerCourse(fullCourse);
      setActiveLessonIndex(firstIncomplete >= 0 ? firstIncomplete : 0);
      setSelectedQuizChoice(null);
      setQuizFeedback(null);
    } catch {
      showToast('Could not open course classroom.', 'error');
    } finally {
      setLoadingCoursePlayer(false);
    }
  };

  const handleEnroll = async (courseId: string, openImmediately = false) => {
    if (!isAuthenticated) {
      showToast('Please sign in first to enroll in marketplace courses.', 'error');
      return;
    }
    setEnrolling(true);
    try {
      const res = await apiCall(`/marketplace/enroll/${courseId}`, { method: 'POST' });
      const contentType = res.headers.get('content-type') || '';
      const data = contentType.includes('application/json') ? await res.json() : {};
      if (res.ok && (data.success || data.alreadyEnrolled)) {
        setEnrolledCourses((prev) => ({ ...prev, [courseId]: true }));
        if (!data.alreadyEnrolled) {
          setCourses((prev) =>
            prev.map((c) => (c.id === courseId ? { ...c, enrolledCount: (c.enrolledCount || 0) + 1 } : c))
          );
          setSelectedCourse((prev: any) =>
            prev && prev.id === courseId ? { ...prev, enrolledCount: (prev.enrolledCount || 0) + 1 } : prev
          );
        }
        showToast(data.persistence === 'memory'
          ? 'Enrollment is stored only for this server session and may disappear after restart.'
          : data.alreadyEnrolled ? 'Course ready! Launching workspace.' : 'Enrolled! Opening course classroom.');
        if (openImmediately) {
          const target = courses.find((c) => c.id === courseId) || selectedCourse;
          if (target) await launchCoursePlayer(target, 0);
        }
      } else {
        showToast(data.error || 'Failed to enroll in course.', 'error');
      }
    } catch {
      showToast('Network error while enrolling. Please try again.', 'error');
    } finally {
      setEnrolling(false);
    }
  };

  const handleSaveLessonAction = async (lessonId: string, completed = true, quizChoiceIndex: number | null = null) => {
    if (!activePlayerCourse) return;
    setSavingProgress(true);
    try {
      const res = await apiCall(`/marketplace/progress/${activePlayerCourse.id}`, {
        method: 'POST',
        body: JSON.stringify({ lessonId, completed, quizChoiceIndex }),
      });
      const data = res.ok ? await res.json() : null;
      if (res.ok && data?.progress) {
        setProgressByCourse((prev) => ({ ...prev, [activePlayerCourse.id]: data.progress }));
        if (data.quizEvaluation) {
          setQuizFeedback({
            correct: Boolean(data.quizEvaluation.correct),
            explanation: String(data.quizEvaluation.explanation || ''),
          });
          if (data.quizEvaluation.correct) {
            recordDailyActivity(user?.id || 'default_user', {
              questionsSolved: 1,
              xpEarned: 20,
              minutesStudied: 10,
              sessionsCompleted: 1,
            });
            showToast(`Concept verified! Lesson marked complete (+${Number(data.xpAwarded) || 0} XP).`);
          }
        } else if (completed) {
          recordDailyActivity(user?.id || 'default_user', {
            questionsSolved: 1,
            xpEarned: 15,
            minutesStudied: 10,
            sessionsCompleted: 1,
          });
          showToast(`Lesson completed (+${Number(data.xpAwarded) || 0} XP).`);
        }
        if (data.persistence === 'memory') {
          showToast('Progress is stored only for this server session and may disappear after restart.');
        }
      } else {
        showToast(data?.error || 'Could not save lesson progress.', 'error');
      }
    } catch {
      showToast('Network error saving progress.', 'error');
    } finally {
      setSavingProgress(false);
    }
  };

  const handlePublishCourse = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!isAuthenticated) {
      showToast('Please sign in to publish a course.', 'error');
      return;
    }
    if (!pubTitle.trim() || !pubDescription.trim()) {
      showToast('Please enter a course title and description.', 'error');
      return;
    }
    setPublishingCourse(true);
    const courseId = `course-${Date.now().toString(36)}`;
    const lessonTitle = pubLessonTitle.trim() || 'Core Intuition & Foundations';
    const lessonBody =
      pubLessonContent.trim() ||
      `${pubDescription.trim()} Begin with exact definitions, units, and boundary conditions before solving practice problems.`;

    const payload = {
      title: pubTitle.trim(),
      description: pubDescription.trim(),
      subject: pubSubject,
      difficulty: pubDifficulty,
      creatorName: user?.fullName || user?.email?.split('@')[0] || 'Scholar Educator',
      tags: [pubSubject.toUpperCase(), pubDifficulty],
      modules: [lessonTitle, 'Applied Synthesis & Verification'],
      lessons: [
        {
          id: `${courseId}-l1`,
          moduleIndex: 0,
          moduleTitle: lessonTitle,
          title: lessonTitle,
          durationMinutes: 20,
          summary: pubDescription.trim().slice(0, 140),
          contentMarkdown: lessonBody,
          keyFormulas: pubFormula.trim() ? [pubFormula.trim()] : [],
          quiz: {
            question: pubQuizQuestion.trim() || `Which practice anchors mastery of ${lessonTitle}?`,
            options: [
              pubQuizCorrect.trim() || 'Verifying definitions, units, and boundary behavior systematically',
              pubQuizDistractor.trim() || 'Memorizing final numbers without checking assumptions',
            ],
            correctIndex: 0,
            explanation: 'Checking governing definitions and edge-case assumptions ensures transferable understanding.',
          },
        },
        {
          id: `${courseId}-l2`,
          moduleIndex: 1,
          moduleTitle: 'Applied Synthesis & Verification',
          title: 'Worked Problem Strategy & Edge Cases',
          durationMinutes: 25,
          summary: `Applying ${pubTitle.trim()} to multi-step diagnostic scenarios.`,
          contentMarkdown: `Work through multi-step scenarios in ${pubTitle.trim()} by isolating known invariants first, substituting parameters symbolically, and checking limiting cases.`,
          keyFormulas: pubFormula.trim() ? [pubFormula.trim()] : [],
          quiz: {
            question: 'When testing a derived result against physical or mathematical limits, what confirms robustness?',
            options: [
              'Limiting cases recover known special-case answers and dimensions match',
              'Ignoring boundary conditions speeds up guessing',
            ],
            correctIndex: 0,
            explanation: 'Dimensional and limiting-case consistency checks catch algebra and conceptual errors immediately.',
          },
        },
      ],
      price: 0,
    };

    try {
      const res = await apiCall(`/marketplace/publish/${courseId}`, {
        method: 'POST',
        body: JSON.stringify(payload),
      });
      const data = await res.json().catch(() => ({}));
      if (res.ok && data.success) {
        setShowPublishModal(false);
        setPubTitle('');
        setPubDescription('');
        setPubLessonTitle('');
        setPubLessonContent('');
        setPubFormula('');
        setPubQuizQuestion('');
        setPubQuizCorrect('');
        setPubQuizDistractor('');
        showToast('Course published live to the Marketplace!');
        await search();
      } else {
        showToast(data.error || 'Could not publish course.', 'error');
      }
    } catch {
      showToast('Network error while publishing course.', 'error');
    } finally {
      setPublishingCourse(false);
    }
  };

  const handleSubmitReview = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedCourse) return;
    if (!isAuthenticated) {
      showToast('Please sign in to post a course review.', 'error');
      return;
    }
    if (!reviewComment.trim()) {
      showToast('Please write a short comment for your review.', 'error');
      return;
    }
    setSubmittingReview(true);
    try {
      const res = await apiCall(`/marketplace/review/${selectedCourse.id}`, {
        method: 'POST',
        body: JSON.stringify({ rating: reviewRating, comment: reviewComment.trim() }),
      });
      const contentType = res.headers.get('content-type') || '';
      const data = contentType.includes('application/json') ? await res.json() : {};
      if (res.ok && data.success) {
        setReviewComment('');
        showToast(data.review?.persistence === 'memory'
          ? 'Review is stored only for this server session and may disappear after restart.'
          : 'Review submitted!');
        const revRes = await apiCall(`/marketplace/reviews/${selectedCourse.id}`);
        if (revRes.ok && (revRes.headers.get('content-type') || '').includes('application/json')) {
          const revData = await revRes.json();
          setReviews(revData.reviews || []);
        }
        search();
      } else {
        showToast(data.error || 'Could not submit review.', 'error');
      }
    } catch {
      showToast('Network error while submitting review.', 'error');
    } finally {
      setSubmittingReview(false);
    }
  };

  const displayedCourses = onlyEnrolled ? courses.filter((c) => !!enrolledCourses[c.id]) : courses;

  const activeLessons: CourseLesson[] = activePlayerCourse?.lessons || [];
  const currentLesson = activeLessons[activeLessonIndex] || null;
  const activeProgress = activePlayerCourse ? progressByCourse[activePlayerCourse.id] : undefined;
  const completedIds = new Set(activeProgress?.completedLessonIds || []);
  const courseCompletionPct =
    activeLessons.length > 0 ? Math.min(100, Math.round((completedIds.size / activeLessons.length) * 100)) : 0;

  return (
    <div className="p-4 sm:p-8 max-w-7xl mx-auto space-y-8 animate-in fade-in duration-200">
      {toast && (
        <div
          role="status"
          className={`fixed top-6 right-6 z-50 flex items-center gap-2 px-4 py-3 rounded-2xl border elev-1 text-sm font-bold animate-in slide-in-from-top ${
            toast.type === 'error'
              ? 'bg-[#FFE0E2] dark:bg-[#361116] border-[#E86D72] dark:border-[#8F2833] text-rose-900 dark:text-rose-200'
              : 'bg-[#DDF7ED] dark:bg-[#0D2E23] border-[#34B88A] dark:border-[#1E6F54] text-emerald-900 dark:text-emerald-200'
          }`}
        >
          {toast.type === 'error' ? <AlertCircle className="w-5 h-5" /> : <CheckCircle className="w-5 h-5" />}
          <span>{toast.text}</span>
        </div>
      )}

      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl sm:text-4xl font-black text-ink font-display flex items-center gap-3">
            <Sparkles className="w-8 h-8 text-brand-text" />
            Course Marketplace
          </h1>
          <p className="text-sm sm:text-base text-ink-soft mt-1">
            Interactive STEM masterclasses with structured lessons, formula breakdowns, and live concept checks.
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2.5 text-xs font-bold">
          <span className="px-3 py-2 rounded-xl bg-tint dark:bg-surface border border-line text-ink-soft tabular-nums">
            {`${courses.length} Course${courses.length === 1 ? '' : 's'}`}{catalogSource === 'sample' ? ' (sample)' : ''}
          </span>
          {isAuthenticated && (
            <button
              type="button"
              onClick={() => setShowPublishModal(true)}
              className="min-h-[44px] px-4 py-2 rounded-xl bg-action hover:bg-action-hover dark:hover:bg-action-hover text-white border border-action font-bold text-xs flex items-center gap-1.5 cursor-pointer transition-colors"
            >
              <Plus className="w-4 h-4" />
              Publish Course
            </button>
          )}
        </div>
      </div>

      {catalogSource === 'sample' && (
        <div role="status" className="rounded-2xl border border-[#E6B84D] dark:border-[#996B15] bg-[#FFF0C7] dark:bg-[#2F2107] px-4 py-3 text-sm text-amber-800 dark:text-amber-300 font-medium">
          Showing sample courses while the live catalog is unavailable. Names, ratings and enrollment counts are illustrative.
        </div>
      )}

      {/* Search Bar & Filters */}
      <div className="bg-surface p-4 sm:p-6 rounded-2xl border border-line elev-1 space-y-4">
        <div className="flex flex-col sm:flex-row gap-3">
          <div className="relative flex-1">
            <Search className="absolute left-4 top-3.5 w-5 h-5 text-ink-muted" />
            <input
              type="text"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              onKeyDown={(e) => e.key === 'Enter' && search()}
              placeholder="Search courses by title, topic, instructor, or skill..."
              className="w-full pl-12 pr-4 border border-line rounded-xl py-3 focus:border-brand focus:outline-none bg-subtle dark:bg-canvas text-ink placeholder:text-ink-muted dark:placeholder:text-ink-muted text-sm font-medium"
            />
          </div>
          <button
            type="button"
            onClick={search}
            className="min-h-[44px] bg-action hover:bg-action-hover dark:hover:bg-action-hover text-white border border-action px-6 py-3 rounded-xl transition-colors font-bold text-sm cursor-pointer flex items-center justify-center gap-2"
          >
            <Search className="w-4 h-4" />
            Search
          </button>
        </div>

        <div className="flex flex-wrap items-center gap-3 pt-3 border-t border-line">
          <div className="flex items-center gap-2 text-xs font-bold text-ink-soft">
            <Filter className="w-3.5 h-3.5" />
            <span>Filters:</span>
          </div>
          <select
            aria-label="Filter courses by subject"
            value={subject}
            onChange={(e) => setSubject(e.target.value)}
            className="min-h-[40px] border border-line rounded-xl px-3 py-2 text-xs font-semibold bg-subtle dark:bg-canvas text-ink cursor-pointer"
          >
            <option value="">All Subjects</option>
            {SUBJECTS.map((s) => (
              <option key={s.value} value={s.value}>
                {s.label}
              </option>
            ))}
          </select>
          <select
            aria-label="Filter courses by level"
            value={difficulty}
            onChange={(e) => setDifficulty(e.target.value)}
            className="min-h-[40px] border border-line rounded-xl px-3 py-2 text-xs font-semibold bg-subtle dark:bg-canvas text-ink cursor-pointer"
          >
            <option value="">All Levels</option>
            {DIFFICULTIES.map((d) => (
              <option key={d} value={d}>
                {d}
              </option>
            ))}
          </select>
          {isAuthenticated && (
            <button
              type="button"
              onClick={() => setOnlyEnrolled((v) => !v)}
              className={`min-h-[40px] px-3 py-1.5 rounded-xl text-xs font-bold border transition-colors cursor-pointer whitespace-nowrap tabular-nums ${
                onlyEnrolled
                  ? 'bg-action border-action text-white'
                  : 'bg-subtle border-line text-ink-soft'
              }`}
            >
              My Enrolled ({Object.values(enrolledCourses).filter(Boolean).length})
            </button>
          )}
          {(query || subject || difficulty || onlyEnrolled) && (
            <button
              type="button"
              onClick={() => {
                setQuery('');
                setSubject('');
                setDifficulty('');
                setOnlyEnrolled(false);
              }}
              className="text-xs font-bold text-brand-text hover:underline cursor-pointer"
            >
              Reset Filters
            </button>
          )}
          <select
            aria-label="Sort courses"
            value={sort}
            onChange={(e) => setSort(e.target.value)}
            className="min-h-[40px] border border-line rounded-xl px-3 py-2 text-xs font-semibold bg-subtle dark:bg-canvas text-ink cursor-pointer ml-auto"
          >
            <option value="newest">Newest First</option>
            <option value="popular">Most Popular</option>
            <option value="rating">Highest Rated</option>
          </select>
        </div>
      </div>

      {/* Course Grid */}
      {loading ? (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
          {[1, 2, 3].map((i) => (
            <div key={i} className="h-80 rounded-2xl bg-surface border border-line p-5 flex flex-col justify-between">
              <div className="h-36 rounded-xl bg-tint dark:bg-subtle" />
              <div className="space-y-2">
                <div className="h-4 w-2/3 rounded bg-tint dark:bg-subtle" />
                <div className="h-3 w-full rounded bg-subtle" />
              </div>
            </div>
          ))}
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
          {displayedCourses.map((course) => (
            <CourseCard
              key={course.id || course.title}
              course={course}
              isEnrolled={!!enrolledCourses[course.id]}
              progress={progressByCourse[course.id]}
              onSelect={() => openCourseModal(course)}
              onLaunch={(e) => {
                e.stopPropagation();
                void launchCoursePlayer(course);
              }}
            />
          ))}
          {displayedCourses.length === 0 && (
            <div className="col-span-full text-center py-20 rounded-2xl bg-surface border border-line elev-1 p-8 space-y-2">
              <p className="text-base font-bold text-ink">
                {onlyEnrolled ? 'You have not enrolled in any courses yet' : 'No courses found'}
              </p>
              <p className="text-xs text-ink-soft">
                {onlyEnrolled
                  ? 'Clear "My Enrolled" to browse and launch free interactive STEM masterclasses.'
                  : 'Try adjusting your search query or subject filters.'}
              </p>
            </div>
          )}
        </div>
      )}

      {/* Course Details Modal */}
      {selectedCourse && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-scrim p-4 animate-in fade-in"
          onClick={(e) => {
            if (e.target === e.currentTarget) setSelectedCourse(null);
          }}
        >
          <div
            ref={courseDialogRef}
            role="dialog"
            aria-modal="true"
            aria-labelledby={courseTitleId}
            tabIndex={-1}
            className="w-full max-w-2xl rounded-2xl bg-surface p-6 sm:p-8 elev-3 border border-line space-y-6 max-h-[90vh] overflow-y-auto"
          >
            <div className="flex items-start justify-between">
              <div>
                <div className="flex items-center gap-2 mb-2">
                  <span className="text-xs font-bold bg-tint dark:bg-hover border border-line text-brand-text px-3 py-1 rounded-lg uppercase tracking-wider whitespace-nowrap">
                    {selectedCourse.subject || 'General'}
                  </span>
                  <span className="text-xs font-semibold text-ink-soft capitalize">
                    {selectedCourse.difficulty || 'Beginner'}
                  </span>
                </div>
                <h2 id={courseTitleId} className="text-xl sm:text-2xl font-black text-ink font-display">
                  {selectedCourse.title}
                </h2>
                <p className="text-xs text-ink-soft mt-1">
                  Created by <strong className="text-ink dark:text-white">{selectedCourse.creatorName || 'Expert Faculty'}</strong>
                </p>
              </div>
              <button
                type="button"
                onClick={() => setSelectedCourse(null)}
                className="p-2 min-w-[44px] min-h-[44px] flex items-center justify-center rounded-xl text-ink-soft hover:bg-subtle dark:hover:bg-hover border border-transparent hover:border-line transition-colors cursor-pointer"
                aria-label="Close course overview"
              >
                <X className="w-6 h-6" />
              </button>
            </div>

            <div className="h-44 w-full rounded-2xl overflow-hidden border border-line bg-subtle">
              <img
                src={selectedCourse.thumbnailUrl || courseArtwork(selectedCourse)}
                alt=""
                className="w-full h-full object-cover"
                onError={(e) => { e.currentTarget.src = courseArtwork(selectedCourse); }}
              />
            </div>

            <div className="space-y-2">
              <h4 className="text-xs font-black text-ink-soft uppercase tracking-wider">About Course</h4>
              <p className="text-sm text-ink leading-relaxed">
                {selectedCourse.description}
              </p>
            </div>

            {selectedCourse.lessons && selectedCourse.lessons.length > 0 && (
              <div className="space-y-2">
                <h4 className="text-xs font-black text-ink-soft uppercase tracking-wider flex items-center gap-1.5">
                  <ListChecks className="w-4 h-4 text-brand-text" />
                  <span>Interactive Lessons ({selectedCourse.lessons.length})</span>
                </h4>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                  {selectedCourse.lessons.map((lesson: CourseLesson, idx: number) => {
                    const done = progressByCourse[selectedCourse.id]?.completedLessonIds?.includes(lesson.id);
                    return (
                      <div
                        key={lesson.id || idx}
                        className="p-3 rounded-xl bg-subtle border border-line text-xs font-semibold text-ink flex items-center justify-between gap-2"
                      >
                        <div className="flex items-center gap-2 min-w-0">
                          <span
                            className={`w-5 h-5 rounded-md text-caption font-black flex items-center justify-center shrink-0 tabular-nums ${
                              done ? 'bg-emerald-600 text-white' : 'bg-action text-white'
                            }`}
                          >
                            {done ? '✓' : idx + 1}
                          </span>
                          <span className="truncate">{lesson.title}</span>
                        </div>
                        <span className="text-caption text-ink-soft shrink-0 tabular-nums">
                          {lesson.durationMinutes || 25}m
                        </span>
                      </div>
                    );
                  })}
                </div>
              </div>
            )}

            <div className="grid grid-cols-3 gap-4 py-4 border-y-2 border-line text-center tabular-nums">
              <div>
                <p className="text-caption uppercase font-black text-ink-soft">Lessons</p>
                <p className="text-lg font-black text-ink mt-0.5">
                  {selectedCourse.lessons?.length || selectedCourse.totalLessons || 4}
                </p>
              </div>
              <div>
                <p className="text-caption uppercase font-black text-ink-soft">Est. Effort</p>
                <p className="text-lg font-black text-ink mt-0.5">{selectedCourse.estimatedHours || 10} hrs</p>
              </div>
              <div>
                <p className="text-caption uppercase font-black text-ink-soft">Enrolled</p>
                <p className="text-lg font-black text-ink mt-0.5">{selectedCourse.enrolledCount ?? 0}</p>
              </div>
            </div>

            {/* Course Reviews */}
            <div className="space-y-3">
              <h4 className="text-xs font-black text-ink-soft uppercase tracking-wider flex items-center gap-1.5">
                <MessageSquare className="w-4 h-4 text-[#00B8A9]" />
                <span>Scholar Reviews ({reviews.length})</span>
              </h4>

              {loadingReviews ? (
                <p className="text-xs text-ink-soft">Loading reviews...</p>
              ) : reviews.length > 0 ? (
                <div className="space-y-2 max-h-40 overflow-y-auto pr-1">
                  {reviews.map((rev) => (
                    <div
                      key={rev.id}
                      className="p-3 rounded-xl bg-subtle border border-line space-y-1"
                    >
                      <div className="flex items-center justify-between text-xs">
                        <span className="font-bold text-ink">{rev.userName || 'Scholar'}</span>
                        <StarRow rating={rev.rating || 5} />
                      </div>
                      <p className="text-xs text-ink-soft">{rev.comment}</p>
                    </div>
                  ))}
                </div>
              ) : (
                <p className="text-xs text-ink-soft">No reviews yet. Be the first scholar to review this course.</p>
              )}

              {isAuthenticated && (
                <form onSubmit={handleSubmitReview} className="flex flex-col sm:flex-row gap-2 pt-1">
                  <select
                    value={reviewRating}
                    onChange={(e) => setReviewRating(Number(e.target.value))}
                    className="border border-line rounded-xl px-2.5 py-2 text-xs font-bold bg-subtle dark:bg-canvas text-ink"
                  >
                    {[5, 4, 3, 2, 1].map((n) => (
                      <option key={n} value={n}>
                        {n} ★
                      </option>
                    ))}
                  </select>
                  <input
                    type="text"
                    value={reviewComment}
                    onChange={(e) => setReviewComment(e.target.value)}
                    placeholder="Share your review of this course..."
                    className="flex-1 border border-line rounded-xl px-3 py-2 text-xs bg-subtle dark:bg-canvas text-ink"
                  />
                  <button
                    type="submit"
                    disabled={submittingReview}
                    className="px-4 py-2 rounded-xl bg-[#00B8A9] hover:bg-[#009e91] disabled:bg-tint dark:disabled:bg-subtle disabled:text-ink-muted disabled:border-line disabled:cursor-not-allowed text-white border border-[#008C80] font-bold text-xs cursor-pointer transition-colors"
                  >
                    {submittingReview ? 'Posting...' : 'Post Review'}
                  </button>
                </form>
              )}
            </div>

            <div className="flex flex-wrap items-center justify-between gap-3 pt-2">
              <div>
                <span className="text-xs text-ink-soft block">Price</span>
                <span className="text-2xl font-black text-brand-text">
                  {!selectedCourse.price || selectedCourse.price === 0 ? 'Free' : `$${selectedCourse.price}`}
                </span>
              </div>
              <div className="flex items-center gap-3">
                <button
                  type="button"
                  onClick={() => setSelectedCourse(null)}
                  className="min-h-[44px] px-5 py-2.5 rounded-xl border border-line text-ink font-bold text-sm hover:bg-subtle dark:hover:bg-hover transition-colors cursor-pointer"
                >
                  Close
                </button>
                {enrolledCourses[selectedCourse.id] ? (
                  <button
                    type="button"
                    disabled={loadingCoursePlayer}
                    onClick={() => void launchCoursePlayer(selectedCourse)}
                    className="min-h-[44px] px-6 py-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white border border-[#1E6F54] font-bold text-sm transition-colors flex items-center gap-2 cursor-pointer"
                  >
                    <Play className="w-4 h-4" />
                    {loadingCoursePlayer ? 'Opening...' : 'Continue Course'}
                  </button>
                ) : (
                  <button
                    type="button"
                    disabled={enrolling}
                    onClick={() => void handleEnroll(selectedCourse.id, true)}
                    className="min-h-[44px] px-6 py-2.5 rounded-xl bg-action hover:bg-action-hover dark:hover:bg-action-hover text-white border border-action font-bold text-sm transition-colors flex items-center gap-2 cursor-pointer"
                  >
                    <Play className="w-4 h-4" />
                    {enrolling ? 'Enrolling...' : 'Enroll & Start Learning'}
                  </button>
                )}
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Interactive Course Classroom / Player Modal */}
      {activePlayerCourse && currentLesson && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-scrim p-2 sm:p-4 animate-in fade-in"
          onClick={(e) => {
            if (e.target === e.currentTarget) setActivePlayerCourse(null);
          }}
        >
          <div
            ref={playerDialogRef}
            role="dialog"
            aria-modal="true"
            aria-labelledby={playerTitleId}
            tabIndex={-1}
            className="w-full max-w-5xl h-[92vh] rounded-2xl bg-surface border border-line elev-3 flex flex-col overflow-hidden"
          >
            {/* Top Bar */}
            <div className="px-4 sm:px-6 py-4 border-b border-line bg-subtle flex items-center justify-between gap-4">
              <div className="min-w-0">
                <p className="text-caption font-black uppercase tracking-wider text-brand-text">
                  {activePlayerCourse.subject} • Course Classroom
                </p>
                <h2 id={playerTitleId} className="text-base sm:text-lg font-black text-ink font-display truncate">
                  {activePlayerCourse.title}
                </h2>
              </div>
              <div className="flex items-center gap-4 shrink-0">
                <div className="hidden sm:block text-right">
                  <p className="text-caption font-bold text-ink-soft tabular-nums">
                    {completedIds.size}/{activeLessons.length} Lessons ({courseCompletionPct}%)
                  </p>
                  <div className="w-36 h-2 rounded-full bg-tint dark:bg-canvas border border-line overflow-hidden mt-1">
                    <div
                      className="h-full bg-emerald-500 transition-all duration-300"
                      style={{ width: `${courseCompletionPct}%` }}
                    />
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => setActivePlayerCourse(null)}
                  className="p-2 min-w-[44px] min-h-[44px] flex items-center justify-center rounded-xl border border-line text-ink hover:bg-tint dark:hover:bg-hover cursor-pointer transition-colors"
                  aria-label="Exit course classroom"
                >
                  <X className="w-5 h-5" />
                </button>
              </div>
            </div>

            {/* Body: Sidebar + Lesson Content */}
            <div className="flex-1 overflow-hidden flex flex-col md:flex-row">
              {/* Curriculum Sidebar */}
              <aside className="md:w-72 border-b-2 md:border-b-0 md:border-r border-line bg-subtle p-3 sm:p-4 overflow-y-auto space-y-2 max-h-44 md:max-h-none">
                <p className="text-caption font-black uppercase tracking-wider text-ink-soft px-1">
                  Curriculum
                </p>
                {activeLessons.map((lesson, idx) => {
                  const isDone = completedIds.has(lesson.id);
                  const isCurrent = idx === activeLessonIndex;
                  return (
                    <button
                      key={lesson.id}
                      type="button"
                      onClick={() => {
                        setActiveLessonIndex(idx);
                        setSelectedQuizChoice(null);
                        setQuizFeedback(null);
                      }}
                      className={`w-full text-left p-3 rounded-xl border transition-colors cursor-pointer flex items-start gap-2.5 ${
                        isCurrent
                          ? 'bg-action border-action text-white'
                          : 'bg-surface border-line text-ink hover:border-brand'
                      }`}
                    >
                      <span
                        className={`w-5 h-5 rounded-full text-caption font-black flex items-center justify-center shrink-0 mt-0.5 tabular-nums ${
                          isDone
                            ? 'bg-emerald-500 text-white'
                            : isCurrent
                            ? 'bg-surface text-brand-text'
                            : 'bg-tint dark:bg-subtle text-brand-text'
                        }`}
                      >
                        {isDone ? '✓' : idx + 1}
                      </span>
                      <div className="min-w-0">
                        <p className={`text-caption font-bold uppercase ${isCurrent ? 'text-[#EDEDF8] dark:text-white' : 'text-ink-soft'}`}>
                          {lesson.moduleTitle}
                        </p>
                        <p className="text-xs font-bold leading-snug">{lesson.title}</p>
                      </div>
                    </button>
                  );
                })}
              </aside>

              {/* Main Lesson Area */}
              <main className="flex-1 overflow-y-auto p-5 sm:p-8 space-y-6">
                <div className="space-y-2">
                  <div className="flex flex-wrap items-center gap-2 text-xs font-bold text-ink-soft">
                    <span className="px-2.5 py-1 rounded-lg bg-tint dark:bg-hover border border-line text-brand-text tabular-nums">
                      Module {currentLesson.moduleIndex + 1}: {currentLesson.moduleTitle}
                    </span>
                    <span className="tabular-nums flex items-center gap-1">
                      <Clock className="w-3.5 h-3.5" /> {currentLesson.durationMinutes} min
                    </span>
                    {completedIds.has(currentLesson.id) && (
                      <span className="px-2.5 py-1 rounded-lg bg-[#DDF7ED] dark:bg-[#0D2E23] border border-[#34B88A] dark:border-[#1E6F54] text-emerald-800 dark:text-emerald-300 flex items-center gap-1">
                        <CheckCircle className="w-3.5 h-3.5" /> Completed
                      </span>
                    )}
                  </div>
                  <h3 className="text-xl sm:text-2xl font-black text-ink font-display">
                    {currentLesson.title}
                  </h3>
                  <div className="text-sm font-medium text-ink-soft">
                    <FormattedMathText text={currentLesson.summary} />
                  </div>
                </div>

                {/* Deep Explanation */}
                <div className="p-5 rounded-2xl bg-subtle border border-line space-y-3">
                  <h4 className="text-xs font-black uppercase tracking-wider text-brand-text">
                    First-Principles Lesson Notes
                  </h4>
                  <div className="text-sm sm:text-base leading-relaxed text-ink">
                    <FormattedMathText text={currentLesson.contentMarkdown} />
                  </div>
                </div>

                {/* Key Formulas */}
                {currentLesson.keyFormulas && currentLesson.keyFormulas.length > 0 && (
                  <div className="space-y-2">
                    <h4 className="text-xs font-black uppercase tracking-wider text-ink-soft">
                      Key Formulas &amp; Invariants
                    </h4>
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                      {currentLesson.keyFormulas.map((formula, idx) => (
                        <div
                          key={idx}
                          className="p-3.5 rounded-2xl bg-surface border border-line text-sm font-semibold text-ink"
                        >
                          <FormattedMathText text={formula} />
                        </div>
                      ))}
                    </div>
                  </div>
                )}

                {/* Interactive Concept Check */}
                {currentLesson.quiz && (
                  <div className="p-5 rounded-2xl bg-surface border border-tint-strong space-y-4">
                    <div className="flex items-center gap-2 text-xs font-black uppercase tracking-wider text-brand-text">
                      <HelpCircle className="w-4 h-4" />
                      <span>Interactive Mastery Check</span>
                    </div>
                    <div className="text-sm font-bold text-ink">
                      <FormattedMathText text={currentLesson.quiz.question} />
                    </div>
                    <div className="space-y-2">
                      {currentLesson.quiz.options.map((opt, idx) => {
                        const prevSaved = activeProgress?.quizResults?.[currentLesson.id];
                        const chosen = selectedQuizChoice !== null ? selectedQuizChoice : prevSaved?.selectedIndex ?? null;
                        const isSelected = chosen === idx;
                        return (
                          <button
                            key={idx}
                            type="button"
                            onClick={() => {
                              setSelectedQuizChoice(idx);
                              setQuizFeedback(null);
                            }}
                            className={`w-full text-left p-3.5 rounded-xl border text-xs sm:text-sm font-medium transition-colors cursor-pointer flex items-center gap-3 ${
                              isSelected
                                ? 'bg-tint dark:bg-hover border-brand text-ink'
                                : 'bg-subtle border-line text-ink hover:border-brand'
                            }`}
                          >
                            <span
                              className={`w-6 h-6 rounded-full text-xs font-black flex items-center justify-center shrink-0 ${
                                isSelected ? 'bg-action text-white' : 'bg-tint dark:bg-surface text-ink-soft'
                              }`}
                            >
                              {String.fromCharCode(65 + idx)}
                            </span>
                            <span className="flex-1">
                              <FormattedMathText text={opt} inline />
                            </span>
                          </button>
                        );
                      })}
                    </div>

                    <div className="flex flex-wrap items-center gap-3">
                      <button
                        type="button"
                        disabled={savingProgress || selectedQuizChoice === null}
                        onClick={() => void handleSaveLessonAction(currentLesson.id, true, selectedQuizChoice)}
                        className="min-h-[44px] px-5 py-2 rounded-xl bg-action hover:bg-action-hover dark:hover:bg-action-hover disabled:bg-tint dark:disabled:bg-subtle disabled:text-ink-muted disabled:border-line disabled:cursor-not-allowed text-white border border-action text-xs font-bold cursor-pointer transition-colors"
                      >
                        {savingProgress ? 'Checking...' : 'Check Answer & Verify Mastery'}
                      </button>
                    </div>

                    {quizFeedback && (
                      <div
                        className={`p-3.5 rounded-xl border text-xs leading-relaxed ${
                          quizFeedback.correct
                            ? 'bg-[#DDF7ED] dark:bg-[#0D2E23] border-[#34B88A] dark:border-[#1E6F54] text-emerald-800 dark:text-emerald-300'
                            : 'bg-[#FFE0E2] dark:bg-[#361116] border-[#E86D72] dark:border-[#8F2833] text-rose-800 dark:text-rose-300'
                        }`}
                      >
                        <p className="font-black mb-1">{quizFeedback.correct ? 'Correct!' : 'Not quite — review and retry:'}</p>
                        <FormattedMathText text={quizFeedback.explanation} />
                      </div>
                    )}
                  </div>
                )}

                {courseCompletionPct === 100 && (
                  <div className="p-4 rounded-2xl bg-[#DDF7ED] dark:bg-[#0D2E23] border border-[#34B88A] dark:border-[#1E6F54] flex items-center gap-3 text-emerald-800 dark:text-emerald-300">
                    <Award className="w-6 h-6 shrink-0 text-emerald-600 dark:text-emerald-400" />
                    <div className="text-xs">
                      <p className="font-black">Course Mastered (100% Complete)</p>
                      <p>All lessons and checks in {activePlayerCourse.title} are saved to your scholar record.</p>
                    </div>
                  </div>
                )}

                {/* Lesson Footer Navigation */}
                <div className="flex items-center justify-between pt-4 border-t border-line">
                  <button
                    type="button"
                    disabled={activeLessonIndex === 0}
                    onClick={() => {
                      setActiveLessonIndex((i) => Math.max(0, i - 1));
                      setSelectedQuizChoice(null);
                      setQuizFeedback(null);
                    }}
                    className="min-h-[44px] px-4 py-2 rounded-xl border border-line text-xs font-bold text-ink hover:bg-subtle dark:hover:bg-hover disabled:bg-tint dark:disabled:bg-subtle disabled:text-ink-muted disabled:cursor-not-allowed flex items-center gap-1.5 cursor-pointer transition-colors"
                  >
                    <ChevronLeft className="w-4 h-4" /> Previous Lesson
                  </button>
                  <button
                    type="button"
                    disabled={activeLessonIndex >= activeLessons.length - 1}
                    onClick={() => {
                      setActiveLessonIndex((i) => Math.min(activeLessons.length - 1, i + 1));
                      setSelectedQuizChoice(null);
                      setQuizFeedback(null);
                    }}
                    className="min-h-[44px] px-4 py-2 rounded-xl bg-[#00B8A9] hover:bg-[#009E91] text-white border border-[#008C80] text-xs font-bold disabled:bg-tint dark:disabled:bg-subtle disabled:text-ink-muted disabled:border-line disabled:cursor-not-allowed flex items-center gap-1.5 cursor-pointer transition-colors"
                  >
                    Next Lesson <ChevronRight className="w-4 h-4" />
                  </button>
                </div>
              </main>
            </div>
          </div>
        </div>
      )}

      {/* Publish New Course Modal */}
      {showPublishModal && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-scrim p-4 animate-in fade-in"
          onClick={(e) => {
            if (e.target === e.currentTarget) setShowPublishModal(false);
          }}
        >
          <div
            ref={publishDialogRef}
            role="dialog"
            aria-modal="true"
            aria-labelledby={publishTitleId}
            tabIndex={-1}
            className="w-full max-w-xl rounded-2xl bg-surface border border-line p-6 sm:p-7 elev-3 max-h-[90vh] overflow-y-auto"
          >
          <form
            onSubmit={handlePublishCourse}
            className="space-y-4"
          >
            <div className="flex items-center justify-between">
              <h2 id={publishTitleId} className="text-lg sm:text-xl font-black text-ink font-display">
                Publish Live Marketplace Course
              </h2>
              <button
                type="button"
                onClick={() => setShowPublishModal(false)}
                aria-label="Close publish course modal"
                className="p-2 min-w-[44px] min-h-[44px] flex items-center justify-center rounded-xl text-ink-soft hover:bg-subtle dark:hover:bg-hover cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="space-y-3 text-xs">
              <div>
                <label className="block font-bold text-ink mb-1">Course Title *</label>
                <input
                  required
                  value={pubTitle}
                  onChange={(e) => setPubTitle(e.target.value)}
                  placeholder="e.g., Electromagnetism & Maxwell Equations"
                  className="w-full border border-line rounded-xl px-3 py-2.5 bg-subtle dark:bg-canvas text-ink"
                />
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block font-bold text-ink mb-1">Subject</label>
                  <select
                    value={pubSubject}
                    onChange={(e) => setPubSubject(e.target.value)}
                    className="w-full border border-line rounded-xl px-3 py-2.5 bg-subtle dark:bg-canvas text-ink"
                  >
                    {SUBJECTS.map((s) => (
                      <option key={s.value} value={s.value}>
                        {s.label}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="block font-bold text-ink mb-1">Difficulty</label>
                  <select
                    value={pubDifficulty}
                    onChange={(e) => setPubDifficulty(e.target.value)}
                    className="w-full border border-line rounded-xl px-3 py-2.5 bg-subtle dark:bg-canvas text-ink"
                  >
                    {DIFFICULTIES.map((d) => (
                      <option key={d} value={d}>
                        {d}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              <div>
                <label className="block font-bold text-ink mb-1">Course Description *</label>
                <textarea
                  required
                  rows={2}
                  value={pubDescription}
                  onChange={(e) => setPubDescription(e.target.value)}
                  placeholder="Describe the learning objectives and core intuitions..."
                  className="w-full border border-line rounded-xl px-3 py-2 bg-subtle dark:bg-canvas text-ink"
                />
              </div>

              <div>
                <label className="block font-bold text-ink mb-1">Module 1 Lesson Title</label>
                <input
                  value={pubLessonTitle}
                  onChange={(e) => setPubLessonTitle(e.target.value)}
                  placeholder="e.g., Gauss Law & Flux Symmetry"
                  className="w-full border border-line rounded-xl px-3 py-2.5 bg-subtle dark:bg-canvas text-ink"
                />
              </div>

              <div>
                <label className="block font-bold text-ink mb-1">Lesson Content (LaTeX $...$ supported)</label>
                <textarea
                  rows={3}
                  value={pubLessonContent}
                  onChange={(e) => setPubLessonContent(e.target.value)}
                  placeholder="Explain the core mechanism, equations, and edge cases..."
                  className="w-full border border-line rounded-xl px-3 py-2 bg-subtle dark:bg-canvas text-ink"
                />
              </div>

              <div>
                <label className="block font-bold text-ink mb-1">Key Formula (optional)</label>
                <input
                  value={pubFormula}
                  onChange={(e) => setPubFormula(e.target.value)}
                  placeholder="e.g., $\\oint \\mathbf{E}\\cdot d\\mathbf{A} = Q_{enc} / \\varepsilon_0$"
                  className="w-full border border-line rounded-xl px-3 py-2 bg-subtle dark:bg-canvas text-ink"
                />
              </div>

              <div className="p-3 rounded-2xl bg-subtle border border-line space-y-2">
                <p className="font-black text-brand-text">Concept Check Question (Optional)</p>
                <input
                  value={pubQuizQuestion}
                  onChange={(e) => setPubQuizQuestion(e.target.value)}
                  placeholder="Concept check question..."
                  className="w-full border border-line rounded-xl px-3 py-2 bg-surface dark:bg-canvas text-ink"
                />
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                  <input
                    value={pubQuizCorrect}
                    onChange={(e) => setPubQuizCorrect(e.target.value)}
                    placeholder="Correct answer option"
                    className="w-full border border-[#34B88A] dark:border-[#1E6F54] rounded-xl px-3 py-2 bg-surface dark:bg-canvas text-ink"
                  />
                  <input
                    value={pubQuizDistractor}
                    onChange={(e) => setPubQuizDistractor(e.target.value)}
                    placeholder="Distractor option"
                    className="w-full border border-line rounded-xl px-3 py-2 bg-surface dark:bg-canvas text-ink"
                  />
                </div>
              </div>
            </div>

            <div className="flex justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={() => setShowPublishModal(false)}
                className="min-h-[44px] px-4 py-2 rounded-xl border border-line text-xs font-bold text-ink hover:bg-subtle dark:hover:bg-hover cursor-pointer transition-colors"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={publishingCourse}
                className="min-h-[44px] px-5 py-2 rounded-xl bg-action hover:bg-action-hover dark:hover:bg-action-hover text-white border border-action text-xs font-bold cursor-pointer disabled:bg-tint dark:disabled:bg-subtle disabled:text-ink-muted disabled:border-line disabled:cursor-not-allowed transition-colors"
              >
                {publishingCourse ? 'Publishing...' : 'Publish Free Course'}
              </button>
            </div>
          </form>
          </div>
        </div>
      )}
    </div>
  );
}

function CourseCard({
  course,
  isEnrolled,
  progress,
  onSelect,
  onLaunch,
}: {
  course: any;
  isEnrolled: boolean;
  progress?: MarketplaceCourseProgress;
  onSelect: () => void;
  onLaunch: (e: React.MouseEvent) => void;
}) {
  const ratingVal = course.rating ?? 0;
  const art = course.thumbnailUrl || courseArtwork(course);
  const lessonsCount = course.lessons?.length || course.totalLessons || 4;
  const pct =
    progress && lessonsCount > 0
      ? Math.min(100, Math.round(((progress.completedLessonIds?.length || 0) / lessonsCount) * 100))
      : 0;

  return (
    <div
      onClick={onSelect}
      className="bg-surface rounded-2xl border border-line elev-1 hover:border-brand transition-colors overflow-hidden flex flex-col cursor-pointer group"
    >
      <div className="h-40 w-full relative overflow-hidden bg-tint dark:bg-hover border-b border-line flex items-center justify-center">
        <img
          src={art}
          alt=""
          loading="lazy"
          decoding="async"
          className="w-full h-full object-cover transition-transform duration-500 group-hover:scale-[1.03]"
          onError={(e) => { e.currentTarget.src = courseArtwork(course); }}
        />
        {isEnrolled && (
          <span className="absolute top-3 right-3 bg-[#DDF7ED] dark:bg-[#0D2E23] text-emerald-800 dark:text-emerald-300 border border-[#34B88A] dark:border-[#1E6F54] text-caption font-black px-2.5 py-1 rounded-lg flex items-center gap-1 tabular-nums whitespace-nowrap">
            <CheckCircle className="w-3 h-3" /> {pct > 0 ? `${pct}% Done` : 'Enrolled'}
          </span>
        )}
      </div>
      <div className="p-5 flex-1 flex flex-col justify-between space-y-4">
        <div className="space-y-2">
          <div className="flex justify-between items-center">
            <span className="text-caption font-black bg-tint dark:bg-hover border border-line text-brand-text px-2.5 py-0.5 rounded-lg uppercase tracking-wider whitespace-nowrap">
              {course.subject || 'General'}
            </span>
            <span className="text-xs font-bold text-ink-soft capitalize">
              {course.difficulty || 'Beginner'}
            </span>
          </div>
          <h3 className="font-black text-base text-ink line-clamp-2 group-hover:text-brand-text transition-colors">
            {course.title}
          </h3>
          <p className="text-xs text-ink-soft line-clamp-2 leading-relaxed">
            {course.description}
          </p>
        </div>
        <div className="space-y-3 pt-3 border-t border-line">
          {isEnrolled && (
            <div className="w-full h-1.5 rounded-full bg-tint dark:bg-subtle overflow-hidden">
              <div className="h-full bg-emerald-500 transition-all" style={{ width: `${pct}%` }} />
            </div>
          )}
          <div className="flex items-center gap-2 text-xs tabular-nums">
            <StarRow rating={ratingVal} />
            <span className="text-ink-soft">({course.ratingCount || 42})</span>
            <span className="text-line">·</span>
            <span className="text-ink-soft flex items-center gap-1">
              <Users className="w-3 h-3" /> {course.enrolledCount ?? 0}
            </span>
          </div>
          <div className="flex justify-between items-center gap-2">
            <span className="text-xs text-ink-soft font-semibold flex items-center gap-1 tabular-nums">
              <Clock className="w-3.5 h-3.5" /> {lessonsCount} lessons · {course.estimatedHours || 10}h
            </span>
            {isEnrolled ? (
              <button
                type="button"
                onClick={onLaunch}
                className="px-3 py-1.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white border border-[#1E6F54] text-xs font-bold flex items-center gap-1 cursor-pointer transition-colors"
              >
                <Play className="w-3 h-3" /> Open
              </button>
            ) : (
              <span className="font-black text-base text-brand-text">
                {!course.price || course.price === 0 ? 'Free' : `$${course.price}`}
              </span>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
