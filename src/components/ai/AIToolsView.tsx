import React, { useEffect, useMemo, useState } from 'react';
import {
  BookOpen,
  Bot,
  Check,
  CheckCircle2,
  ClipboardCheck,
  Copy,
  Download,
  FileText,
  GraduationCap,
  HelpCircle,
  Layers,
  ListChecks,
  RefreshCw,
  RotateCcw,
  Save,
  Sparkles,
  Trash2,
  XCircle,
} from 'lucide-react';
import type { ExplanationDifficulty, SubjectCurriculum, SubjectId } from '../../types/curriculum';
import { useAuth } from '../../context/AuthContext';
import { AnalyticsClient } from '../../services/analyticsClient';
import { LearningClient } from '../../services/learningClient';
import {
  AiGeneratedNote,
  AiGeneratedQuizQuestion,
  AiRevisionPlan,
  AiTeacherLesson,
  AiTestEvaluation,
  AiToolsClient,
} from '../../services/aiToolsClient';
import { FormattedMathText } from '../common/FormattedMathText';
import { emitRewardToast } from '../common/LevelUpModal';
import { AIUsageIndicator, emitAiCreditsUpdated } from '../common/AIUsageIndicator';

type AiToolTab = 'teacher' | 'doubt' | 'quiz' | 'notes' | 'revision' | 'evaluator';

const VALID_AI_TOOLS: readonly AiToolTab[] = [
  'teacher',
  'doubt',
  'quiz',
  'notes',
  'revision',
  'evaluator',
];

function isAiTool(val?: string): val is AiToolTab {
  return Boolean(val && (VALID_AI_TOOLS as readonly string[]).includes(val));
}

const SUBJECT_OPTIONS: Array<{ id: SubjectId; label: string }> = [
  { id: 'math', label: 'Mathematics' },
  { id: 'cs', label: 'Computer Science & AI' },
  { id: 'physics', label: 'Physics' },
  { id: 'chemistry', label: 'Chemistry' },
  { id: 'biology', label: 'Biology' },
  { id: 'data_science', label: 'Data Science' },
  { id: 'english', label: 'English' },
];

const DIFFICULTY_OPTIONS: Array<{ id: ExplanationDifficulty; label: string; desc: string }> = [
  { id: 'beginner', label: 'Beginner', desc: 'Everyday intuition' },
  { id: 'intermediate', label: 'Intermediate', desc: 'Exam concepts' },
  { id: 'advanced', label: 'Advanced', desc: 'Rigorous proofs' },
];

const DOUBT_STARTERS = [
  'Why does Bayes Theorem invert conditional probability?',
  'Derive projectile range R = (v₀² sin 2θ)/g step-by-step',
  'Compare Dijkstra vs Bellman-Ford negative edge handling',
];

interface AIToolsViewProps {
  onOpenAuthModal?: () => void;
  initialTool?: string;
  onChangeTool?: (tool: string) => void;
  onNavigateToTab?: (tabId: string, context?: any) => void;
}

export const AIToolsView: React.FC<AIToolsViewProps> = ({
  onOpenAuthModal,
  initialTool,
  onChangeTool,
  onNavigateToTab,
}) => {
  const { settings, isAuthenticated } = useAuth();
  const [activeTool, setActiveTool] = useState<AiToolTab>(() =>
    isAiTool(initialTool) ? initialTool : 'teacher'
  );
  const [difficulty, setDifficulty] = useState<ExplanationDifficulty>(
    settings?.learningPreferences?.preferredDifficulty || 'intermediate'
  );
  const [subjects, setSubjects] = useState<SubjectCurriculum[]>([]);
  const [weakTopicSuggestions, setWeakTopicSuggestions] = useState<string[]>([]);
  const [copiedKey, setCopiedKey] = useState<string | null>(null);

  useEffect(() => {
    if (isAiTool(initialTool) && initialTool !== activeTool) {
      setActiveTool(initialTool);
    }
  }, [initialTool]);

  const selectTool = (tool: AiToolTab) => {
    setActiveTool(tool);
    onChangeTool?.(tool);
  };

  useEffect(() => {
    if (settings?.learningPreferences?.preferredDifficulty) {
      setDifficulty(settings.learningPreferences.preferredDifficulty);
    }
  }, [settings?.learningPreferences?.preferredDifficulty]);

  useEffect(() => {
    let active = true;
    LearningClient.getCurriculum('all')
      .then((res) => {
        if (active && Array.isArray(res)) setSubjects(res);
      })
      .catch(() => {});

    if (isAuthenticated) {
      AnalyticsClient.getDashboard()
        .then((dash) => {
          if (!active || !dash?.masteryList) return;
          const weak = dash.masteryList
            .filter((m) => m.isWeakArea || m.revisionStatus === 'CRITICAL_DECAY' || m.revisionStatus === 'OVERDUE')
            .slice(0, 6)
            .map((m) => m.conceptTitle);
          setWeakTopicSuggestions(weak);
        })
        .catch(() => {});
    }
    return () => {
      active = false;
    };
  }, [isAuthenticated]);

  // 1. AI Teacher State
  const [teacherSubject, setTeacherSubject] = useState<SubjectId>('math');
  const [teacherTopic, setTeacherTopic] = useState('');
  const [teacherGoal, setTeacherGoal] = useState('');
  const [teacherLoading, setTeacherLoading] = useState(false);
  const [teacherError, setTeacherError] = useState<string | null>(null);
  const [teacherLesson, setTeacherLesson] = useState<AiTeacherLesson | null>(null);
  const [showCheckAnswer, setShowCheckAnswer] = useState(false);

  // 2. AI Doubt Solver State
  const [doubtSubject, setDoubtSubject] = useState<SubjectId>('math');
  const [doubtPrompt, setDoubtPrompt] = useState('');
  const [doubtMode, setDoubtMode] = useState<'conceptual_explainer' | 'step_by_step' | 'socratic_hint'>('step_by_step');
  const [doubtLoading, setDoubtLoading] = useState(false);
  const [doubtError, setDoubtError] = useState<string | null>(null);
  const [doubtReply, setDoubtReply] = useState<string | null>(null);

  // 3. AI Quiz Generator State
  const [quizSubject, setQuizSubject] = useState<SubjectId>('cs');
  const [quizChapter, setQuizChapter] = useState('');
  const [quizTopic, setQuizTopic] = useState('');
  const [quizType, setQuizType] = useState<'multiple_choice' | 'true_false' | 'fill_in_blank' | 'match' | 'mixed'>('multiple_choice');
  const [quizCount, setQuizCount] = useState(5);
  const [quizLoading, setQuizLoading] = useState(false);
  const [quizError, setQuizError] = useState<string | null>(null);
  const [quizQuestions, setQuizQuestions] = useState<AiGeneratedQuizQuestion[]>([]);
  const [quizAnswers, setQuizAnswers] = useState<Record<string, string>>({});
  const [quizSubmitted, setQuizSubmitted] = useState(false);
  const [lastCostSummary, setLastCostSummary] = useState<string | null>(null);

  // 4. AI Notes Maker State
  const [notesSubject, setNotesSubject] = useState<SubjectId>('physics');
  const [notesTitle, setNotesTitle] = useState('');
  const [notesMaterial, setNotesMaterial] = useState('');
  const [notesLoading, setNotesLoading] = useState(false);
  const [notesError, setNotesError] = useState<string | null>(null);
  const [generatedNote, setGeneratedNote] = useState<AiGeneratedNote | null>(null);

  // 5. AI Revision Assistant State
  const [revSubject, setRevSubject] = useState<SubjectId>('math');
  const [revExamTarget, setRevExamTarget] = useState('');
  const [revDays, setRevDays] = useState(7);
  const [revTopicsText, setRevTopicsText] = useState('');
  const [revLoading, setRevLoading] = useState(false);
  const [revError, setRevError] = useState<string | null>(null);
  const [revPlan, setRevPlan] = useState<AiRevisionPlan | null>(null);

  // 6. AI Test Evaluator State
  const [evalSubject, setEvalSubject] = useState<SubjectId>('physics');
  const [evalPrompt, setEvalPrompt] = useState('');
  const [evalRubric, setEvalRubric] = useState('');
  const [evalAnswer, setEvalAnswer] = useState('');
  const [evalLoading, setEvalLoading] = useState(false);
  const [evalError, setEvalError] = useState<string | null>(null);
  const [evalResult, setEvalResult] = useState<AiTestEvaluation | null>(null);

  const [savingAction, setSavingAction] = useState(false);

  const selectedQuizChapters = useMemo(() => {
    return subjects.find((s) => s.id === quizSubject)?.chapters || [];
  }, [subjects, quizSubject]);

  const copyMarkdown = async (key: string, text: string) => {
    try {
      await navigator.clipboard.writeText(text);
      setCopiedKey(key);
      window.setTimeout(() => setCopiedKey((prev) => (prev === key ? null : prev)), 1600);
    } catch {
      // ignore clipboard errors
    }
  };

  const downloadMarkdown = (filename: string, text: string) => {
    const blob = new Blob([text], { type: 'text/markdown;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = filename;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
  };

  const handleSaveNoteToLibrary = async (payload: {
    title: string;
    subjectId: SubjectId;
    summary: string;
    markdownNotes: string;
    keyTerms?: string[];
    sourceType: 'ai_notes_maker' | 'ai_teacher' | 'ai_doubt_solver';
  }) => {
    if (!isAuthenticated) {
      emitRewardToast({ title: 'Sign in required to save notes to your personal library' });
      return;
    }
    setSavingAction(true);
    try {
      await AiToolsClient.saveNote({
        ...payload,
        difficulty,
      });
      emitRewardToast({
        title: 'Saved to Personal Library',
        subtitle: `"${payload.title}" is now in your Saved Notes.`,
      });
    } catch (err: any) {
      emitRewardToast({ title: err?.message || 'Could not save note' });
    } finally {
      setSavingAction(false);
    }
  };

  const handleSaveFlashcard = async (front: string, back: string, subjectId: SubjectId, topicTitle?: string) => {
    if (!isAuthenticated) {
      emitRewardToast({ title: 'Sign in required to save flashcards' });
      return;
    }
    try {
      await AiToolsClient.saveFlashcard({
        front,
        back,
        subjectId,
        topicTitle,
        difficulty,
      });
      emitRewardToast({ title: 'Added to Flashcard Arena', subtitle: 'Ready for spaced repetition review.' });
    } catch (err: any) {
      emitRewardToast({ title: err?.message || 'Could not save flashcard' });
    }
  };

  const updateCostSummary = (meta: {
    cacheHit?: boolean;
    bankReused?: boolean;
    creditsCharged?: number;
    creditsRemaining?: number;
    modelUsed?: string;
  }) => {
    emitAiCreditsUpdated();
    if (meta.bankReused) {
      setLastCostSummary(`Served from Question Bank (0 credits deducted · ${meta.creditsRemaining ?? '--'} left)`);
    } else if (meta.cacheHit) {
      setLastCostSummary(`Served from Response Cache (0 credits deducted · ${meta.creditsRemaining ?? '--'} left)`);
    } else if (typeof meta.creditsCharged === 'number') {
      setLastCostSummary(
        `${meta.modelUsed || 'AI'} · ${meta.creditsCharged} credit(s) used · ${meta.creditsRemaining ?? '--'} left`
      );
    }
  };

  // Handlers
  const runTeacher = async (e: React.FormEvent) => {
    e.preventDefault();
    if (teacherLoading || !teacherTopic.trim()) return;
    setTeacherLoading(true);
    setTeacherError(null);
    setShowCheckAnswer(false);
    try {
      const res = await AiToolsClient.teachConcept({
        topic: teacherTopic.trim(),
        subject: teacherSubject,
        difficulty,
        goal: teacherGoal.trim() || undefined,
      });
      setTeacherLesson(res.lesson);
      updateCostSummary(res);
    } catch (err: any) {
      setTeacherError(err?.message || 'AI Teacher unavailable.');
    } finally {
      setTeacherLoading(false);
    }
  };

  const runDoubtSolver = async (e: React.FormEvent) => {
    e.preventDefault();
    if (doubtLoading || !doubtPrompt.trim()) return;
    setDoubtLoading(true);
    setDoubtError(null);
    const subjLabel = SUBJECT_OPTIONS.find((s) => s.id === doubtSubject)?.label || doubtSubject;
    try {
      const res = await AiToolsClient.solveDoubt({
        prompt: doubtPrompt.trim(),
        mode: doubtMode,
        difficulty,
        context: `Subject: ${subjLabel}`,
      });
      setDoubtReply(res.reply);
      updateCostSummary(res);
    } catch (err: any) {
      setDoubtError(err?.message || 'Doubt solver unavailable.');
    } finally {
      setDoubtLoading(false);
    }
  };

  const runQuizGen = async (e: React.FormEvent) => {
    e.preventDefault();
    const effectiveTopic = quizTopic.trim() || quizChapter.trim();
    if (quizLoading || !effectiveTopic) return;
    setQuizLoading(true);
    setQuizError(null);
    setQuizSubmitted(false);
    setQuizAnswers({});
    try {
      const res = await AiToolsClient.generateQuiz({
        subject: quizSubject,
        chapter: quizChapter || undefined,
        topic: effectiveTopic,
        difficulty,
        questionType: quizType,
        count: quizCount,
      });
      setQuizQuestions(res.questions || []);
      updateCostSummary(res);
    } catch (err: any) {
      setQuizError(err?.message || 'Quiz generator unavailable.');
    } finally {
      setQuizLoading(false);
    }
  };

  const runNotesMaker = async (e: React.FormEvent) => {
    e.preventDefault();
    if (notesLoading || !notesMaterial.trim()) return;
    setNotesLoading(true);
    setNotesError(null);
    try {
      const res = await AiToolsClient.makeNotes({
        title: notesTitle.trim() || undefined,
        subject: notesSubject,
        material: notesMaterial.trim(),
        difficulty,
      });
      setGeneratedNote(res.note);
      updateCostSummary(res);
    } catch (err: any) {
      setNotesError(err?.message || 'Notes maker unavailable.');
    } finally {
      setNotesLoading(false);
    }
  };

  const runRevisionAssistant = async (e: React.FormEvent) => {
    e.preventDefault();
    if (revLoading) return;
    setRevLoading(true);
    setRevError(null);
    const manualList = revTopicsText
      .split(',')
      .map((s) => s.trim())
      .filter(Boolean);
    const topics = manualList.length > 0 ? manualList : weakTopicSuggestions;
    try {
      const res = await AiToolsClient.buildRevisionPlan({
        focusSubject: revSubject,
        examTarget: revExamTarget.trim() || undefined,
        daysAvailable: revDays,
        difficulty,
        weakTopics: topics.length > 0 ? topics : ['Core Problem Solving'],
      });
      setRevPlan(res.plan);
      updateCostSummary(res);
    } catch (err: any) {
      setRevError(err?.message || 'Revision assistant unavailable.');
    } finally {
      setRevLoading(false);
    }
  };

  const runEvaluator = async (e: React.FormEvent) => {
    e.preventDefault();
    if (evalLoading || !evalPrompt.trim() || !evalAnswer.trim()) return;
    setEvalLoading(true);
    setEvalError(null);
    try {
      const res = await AiToolsClient.evaluateTestAnswer({
        subject: evalSubject,
        questionPrompt: evalPrompt.trim(),
        studentAnswer: evalAnswer.trim(),
        rubric: evalRubric.trim() || undefined,
        difficulty,
      });
      setEvalResult(res.evaluation);
      updateCostSummary(res);
    } catch (err: any) {
      setEvalError(err?.message || 'AI Test Evaluator unavailable.');
    } finally {
      setEvalLoading(false);
    }
  };

  const quizScore = useMemo(() => {
    if (!quizSubmitted || quizQuestions.length === 0) return 0;
    return quizQuestions.filter(
      (q) =>
        String(quizAnswers[q.id] || '').trim().toLowerCase() ===
        String(q.correctAnswer || '').trim().toLowerCase()
    ).length;
  }, [quizSubmitted, quizQuestions, quizAnswers]);

  const missedQuizQuestions = useMemo(() => {
    if (!quizSubmitted) return [];
    return quizQuestions.filter(
      (q) =>
        String(quizAnswers[q.id] || '').trim().toLowerCase() !==
        String(q.correctAnswer || '').trim().toLowerCase()
    );
  }, [quizSubmitted, quizQuestions, quizAnswers]);

  const answeredQuizCount = useMemo(
    () => quizQuestions.filter((q) => Boolean(String(quizAnswers[q.id] || '').trim())).length,
    [quizQuestions, quizAnswers]
  );

  const toolTabs = [
    { id: 'teacher' as const, label: 'AI Teacher', icon: GraduationCap },
    { id: 'doubt' as const, label: 'AI Doubt Solver', icon: HelpCircle },
    { id: 'quiz' as const, label: 'AI Quiz Generator', icon: ListChecks },
    { id: 'notes' as const, label: 'AI Notes Maker', icon: FileText },
    { id: 'revision' as const, label: 'AI Revision Assistant', icon: RefreshCw },
    { id: 'evaluator' as const, label: 'AI Test Evaluator', icon: ClipboardCheck },
  ];

  return (
    <div className="max-w-7xl mx-auto space-y-6 pb-10">
      {/* Studio Header + Shared Difficulty Selector */}
      <div className="rounded-2xl bg-[var(--color-bg-surface)] border border-[var(--color-border)] p-5 sm:p-6 elev-1 flex flex-col lg:flex-row lg:items-center justify-between gap-4">
        <div className="space-y-1.5">
          <div className="inline-flex items-center gap-1.5 text-xs font-bold uppercase tracking-wider text-brand-text">
            <Bot className="w-4 h-4" />
            <span>Learn-Co AI Learning Studio · Server-Protected</span>
          </div>
          <h1 className="text-2xl sm:text-3xl font-black font-display tracking-tight text-[var(--color-text-primary)]">
            AI Tools Suite
          </h1>
          <p className="text-xs sm:text-sm text-[var(--color-text-secondary)] max-w-2xl">
            Teach any STEM concept, resolve doubts step-by-step, synthesize playable quizzes, organize study notes, generate adaptive revision plans, and grade written responses.
          </p>
          {onNavigateToTab && (
            <div className="flex flex-wrap gap-2 pt-1">
              <button
                type="button"
                onClick={() => onNavigateToTab('saved-notes')}
                className="min-h-[34px] px-3 py-1 rounded-lg bg-[var(--color-bg-subtle)] border border-[var(--color-border)] text-caption font-bold text-[var(--color-text-primary)] cursor-pointer"
              >
                Saved Notes Library
              </button>
              <button
                type="button"
                onClick={() => onNavigateToTab('ami')}
                className="min-h-[34px] px-3 py-1 rounded-lg bg-[var(--color-bg-subtle)] border border-[var(--color-border)] text-caption font-bold text-brand-text cursor-pointer"
              >
                AMI Multimodal Suite
              </button>
            </div>
          )}
        </div>

        {/* Explanation Difficulty + Live Credits */}
        <div className="space-y-2 shrink-0">
          <div className="flex items-center justify-between gap-2">
            <div className="text-caption font-bold uppercase tracking-wider text-[var(--color-text-muted)]">
              Explanation Difficulty
            </div>
            <AIUsageIndicator />
          </div>
          <div
            role="group"
            aria-label="Explanation difficulty"
            className="inline-flex flex-wrap gap-1 p-1 rounded-xl bg-[var(--color-bg-subtle)] border border-[var(--color-border)]"
          >
            {DIFFICULTY_OPTIONS.map((opt) => {
              const active = difficulty === opt.id;
              return (
                <button
                  key={opt.id}
                  type="button"
                  aria-pressed={active}
                  onClick={() => setDifficulty(opt.id)}
                  className={`min-h-[40px] px-3 py-1.5 rounded-lg text-xs font-bold transition-all cursor-pointer ${
                    active
                      ? 'bg-action hover:bg-action-hover text-white shadow-sm'
                      : 'text-[var(--color-text-secondary)] hover:text-[var(--color-text-primary)]'
                  }`}
                >
                  {opt.label}
                </button>
              );
            })}
          </div>
          {lastCostSummary && (
            <div aria-live="polite" className="text-caption font-semibold text-emerald-700 dark:text-emerald-300 tabular-nums">
              {lastCostSummary}
            </div>
          )}
        </div>
      </div>

      {!isAuthenticated && (
        <div
          role="status"
          className="rounded-2xl border border-amber-300 dark:border-amber-700 bg-amber-50 dark:bg-amber-950/40 px-4 py-3 flex flex-wrap items-center justify-between gap-3 text-xs text-amber-900 dark:text-amber-200"
        >
          <span className="font-semibold">
            Sign in to run server-protected AI Tools, track AI credits, and save generated notes or flashcards.
          </span>
          {onOpenAuthModal && (
            <button
              type="button"
              onClick={onOpenAuthModal}
              className="min-h-[38px] px-4 py-1.5 rounded-xl bg-action hover:bg-action-hover text-white font-bold text-xs cursor-pointer shrink-0"
            >
              Sign in / Create Account
            </button>
          )}
        </div>
      )}

      {/* 6 Tool Tabs */}
      <div
        role="tablist"
        aria-label="AI Learning Tools"
        className="flex gap-1.5 overflow-x-auto pb-1 border-b border-[var(--color-border)]"
        onKeyDown={(e) => {
          const idx = toolTabs.findIndex((t) => t.id === activeTool);
          if (idx < 0) return;
          if (e.key === 'ArrowRight') {
            e.preventDefault();
            selectTool(toolTabs[(idx + 1) % toolTabs.length].id);
          } else if (e.key === 'ArrowLeft') {
            e.preventDefault();
            selectTool(toolTabs[(idx - 1 + toolTabs.length) % toolTabs.length].id);
          }
        }}
      >
        {toolTabs.map((tab) => {
          const Icon = tab.icon;
          const isActive = activeTool === tab.id;
          return (
            <button
              key={tab.id}
              type="button"
              role="tab"
              aria-selected={isActive}
              onClick={() => selectTool(tab.id)}
              className={`min-h-[44px] px-4 py-2 rounded-xl text-xs font-bold flex items-center gap-2 whitespace-nowrap cursor-pointer transition-colors ${
                isActive
                  ? 'bg-action hover:bg-action-hover text-white'
                  : 'text-[var(--color-text-secondary)] hover:bg-[var(--color-bg-subtle)]'
              }`}
            >
              <Icon className="w-4 h-4 shrink-0" />
              <span>{tab.label}</span>
            </button>
          );
        })}
      </div>

      {/* 1. AI TEACHER */}
      {activeTool === 'teacher' && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
          <form
            onSubmit={runTeacher}
            className="lg:col-span-5 rounded-2xl bg-[var(--color-bg-surface)] border border-[var(--color-border)] p-5 space-y-4"
          >
            <h2 className="text-base font-bold text-[var(--color-text-primary)] flex items-center gap-2">
              <GraduationCap className="w-5 h-5 text-brand-text" />
              <span>Lesson Parameters</span>
            </h2>

            <div className="space-y-1.5">
              <label htmlFor="ai-teacher-subject" className="text-xs font-bold text-[var(--color-text-secondary)]">Subject</label>
              <select
                id="ai-teacher-subject"
                value={teacherSubject}
                onChange={(e) => setTeacherSubject(e.target.value as SubjectId)}
                className="w-full min-h-[44px] px-3 py-2 rounded-xl border border-[var(--color-border)] bg-[var(--color-bg-subtle)] text-sm text-[var(--color-text-primary)]"
              >
                {SUBJECT_OPTIONS.map((s) => (
                  <option key={s.id} value={s.id}>
                    {s.label}
                  </option>
                ))}
              </select>
            </div>

            <div className="space-y-1.5">
              <label htmlFor="ai-teacher-topic" className="text-xs font-bold text-[var(--color-text-secondary)]">Concept or Topic</label>
              <input
                id="ai-teacher-topic"
                type="text"
                required
                value={teacherTopic}
                onChange={(e) => setTeacherTopic(e.target.value)}
                placeholder="e.g. Integration by Parts, Dijkstra's Algorithm, SN2 Inversion"
                className="w-full min-h-[44px] px-3.5 py-2.5 rounded-xl border border-[var(--color-border)] bg-[var(--color-bg-subtle)] text-sm text-[var(--color-text-primary)]"
              />
              <div className="flex flex-wrap gap-1.5 pt-1">
                {['Eigenvalues & Eigenvectors', 'Bayes Theorem', 'Dynamic Programming'].map((sample) => (
                  <button
                    key={sample}
                    type="button"
                    onClick={() => setTeacherTopic(sample)}
                    className="text-caption font-semibold text-brand-text hover:underline cursor-pointer"
                  >
                    Try: {sample}
                  </button>
                ))}
              </div>
            </div>

            <div className="space-y-1.5">
              <label htmlFor="ai-teacher-goal" className="text-xs font-bold text-[var(--color-text-secondary)]">Focus Goal (optional)</label>
              <input
                id="ai-teacher-goal"
                type="text"
                value={teacherGoal}
                onChange={(e) => setTeacherGoal(e.target.value)}
                placeholder="e.g. Understand intuition before solving JEE problems"
                className="w-full min-h-[44px] px-3.5 py-2.5 rounded-xl border border-[var(--color-border)] bg-[var(--color-bg-subtle)] text-sm text-[var(--color-text-primary)]"
              />
            </div>

            {teacherError && (
              <div role="alert" className="p-3 rounded-xl bg-rose-500/10 border border-rose-500/30 text-xs font-semibold text-rose-600 dark:text-rose-300">
                {teacherError}
              </div>
            )}

            <button
              type="submit"
              disabled={teacherLoading || !teacherTopic.trim()}
              className="w-full min-h-[44px] px-4 py-2.5 rounded-xl bg-action hover:bg-action-hover disabled:opacity-50 text-white text-sm font-bold flex items-center justify-center gap-2 cursor-pointer"
            >
              <Sparkles className="w-4 h-4" />
              <span>{teacherLoading ? 'Teaching Concept...' : `Teach at ${difficulty} Level`}</span>
            </button>
          </form>

          <div className="lg:col-span-7 rounded-2xl bg-[var(--color-bg-surface)] border border-[var(--color-border)] p-5 sm:p-6 min-h-[340px]">
            {!teacherLesson ? (
              <div className="h-full flex flex-col items-center justify-center text-center py-12 space-y-2">
                <BookOpen className="w-10 h-10 text-[var(--color-text-muted)]" />
                <p className="text-sm font-bold text-[var(--color-text-primary)]">Interactive AI Teacher Ready</p>
                <p className="text-xs text-[var(--color-text-secondary)] max-w-md">
                  Enter any topic and get a clear explanation, key takeaways, a worked example, and a quick understanding check tailored to your chosen difficulty.
                </p>
              </div>
            ) : (
              <div className="space-y-5">
                <div className="flex flex-wrap items-start justify-between gap-3 border-b border-[var(--color-border)] pb-4">
                  <div>
                    <div className="text-xs font-bold uppercase tracking-wider text-brand-text">
                      {difficulty} Lesson
                    </div>
                    <h3 className="text-xl font-black text-[var(--color-text-primary)] font-display">
                      {teacherLesson.title}
                    </h3>
                  </div>
                  <div className="flex flex-wrap items-center gap-2">
                    <button
                      type="button"
                      onClick={() =>
                        void copyMarkdown(
                          'teacher',
                          `# ${teacherLesson.title}\n\n## Overview\n${teacherLesson.overview}\n\n## Explanation\n${teacherLesson.simpleExplanation}\n\n## Key Takeaways\n${teacherLesson.keyTakeaways.map((k) => `- ${k}`).join('\n')}\n\n## Worked Example\n**Problem:** ${teacherLesson.workedExample.problem}\n\n**Solution:** ${teacherLesson.workedExample.solution}`
                        )
                      }
                      className="min-h-[40px] px-3 py-2 rounded-xl border border-[var(--color-border)] hover:bg-[var(--color-bg-subtle)] text-xs font-bold flex items-center gap-1.5 cursor-pointer"
                    >
                      {copiedKey === 'teacher' ? <Check className="w-3.5 h-3.5 text-emerald-500" /> : <Copy className="w-3.5 h-3.5" />}
                      <span>{copiedKey === 'teacher' ? 'Copied' : 'Copy'}</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        setQuizSubject(teacherSubject);
                        setQuizTopic(teacherLesson.title);
                        selectTool('quiz');
                      }}
                      className="min-h-[40px] px-3 py-2 rounded-xl bg-action hover:bg-action-hover text-white text-xs font-bold flex items-center gap-1.5 cursor-pointer"
                    >
                      <ListChecks className="w-3.5 h-3.5" />
                      <span>Quiz Me</span>
                    </button>
                    <button
                      type="button"
                      disabled={savingAction}
                      onClick={() =>
                        handleSaveNoteToLibrary({
                          title: teacherLesson.title,
                          subjectId: teacherSubject,
                          summary: teacherLesson.overview,
                          markdownNotes: `## Overview\n${teacherLesson.overview}\n\n## Explanation\n${teacherLesson.simpleExplanation}\n\n## Key Takeaways\n${teacherLesson.keyTakeaways.map((k) => `- ${k}`).join('\n')}\n\n## Worked Example\n**Problem:** ${teacherLesson.workedExample.problem}\n\n**Solution:** ${teacherLesson.workedExample.solution}`,
                          keyTerms: teacherLesson.keyTakeaways.slice(0, 5),
                          sourceType: 'ai_teacher',
                        })
                      }
                      className="min-h-[40px] px-3.5 py-2 rounded-xl border border-[var(--color-border)] hover:bg-[var(--color-bg-subtle)] text-xs font-bold flex items-center gap-1.5 cursor-pointer"
                    >
                      <Save className="w-3.5 h-3.5 text-brand-text" />
                      <span>Save Lesson</span>
                    </button>
                  </div>
                </div>

                <div className="space-y-2">
                  <div className="text-xs font-bold uppercase tracking-wider text-[var(--color-text-muted)]">Overview</div>
                  <div className="text-sm text-[var(--color-text-primary)] leading-relaxed">
                    <FormattedMathText text={teacherLesson.overview} />
                  </div>
                </div>

                <div className="p-4 rounded-xl bg-[var(--color-bg-subtle)] border border-[var(--color-border)] space-y-2">
                  <div className="text-xs font-bold uppercase tracking-wider text-brand-text">Core Intuition</div>
                  <div className="text-sm text-[var(--color-text-primary)] leading-relaxed">
                    <FormattedMathText text={teacherLesson.simpleExplanation} />
                  </div>
                </div>

                <div className="space-y-2">
                  <div className="text-xs font-bold uppercase tracking-wider text-[var(--color-text-muted)]">Key Takeaways</div>
                  <ul className="space-y-1.5">
                    {teacherLesson.keyTakeaways.map((pt, i) => (
                      <li key={i} className="text-sm text-[var(--color-text-primary)] flex items-start gap-2">
                        <CheckCircle2 className="w-4 h-4 text-emerald-500 shrink-0 mt-0.5" />
                        <span><FormattedMathText text={pt} inline /></span>
                      </li>
                    ))}
                  </ul>
                </div>

                <div className="p-4 rounded-xl bg-tint border border-tint-strong space-y-2">
                  <div className="text-xs font-bold uppercase tracking-wider text-[var(--color-text-muted)]">Worked Example</div>
                  <div className="text-sm font-semibold text-[var(--color-text-primary)]">
                    <FormattedMathText text={teacherLesson.workedExample.problem} />
                  </div>
                  <div className="text-sm text-[var(--color-text-secondary)]">
                    <FormattedMathText text={teacherLesson.workedExample.solution} />
                  </div>
                </div>

                <div className="p-4 rounded-xl border border-[var(--color-border)] space-y-2">
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-xs font-bold uppercase tracking-wider text-amber-600 dark:text-amber-400">
                      Quick Check
                    </span>
                    <button
                      type="button"
                      onClick={() =>
                        handleSaveFlashcard(
                          teacherLesson.quickCheck.question,
                          teacherLesson.quickCheck.answer,
                          teacherSubject,
                          teacherLesson.title
                        )
                      }
                      className="text-xs font-bold text-brand-text hover:underline cursor-pointer"
                    >
                      Save as Flashcard
                    </button>
                  </div>
                  <div className="text-sm text-[var(--color-text-primary)]">
                    <FormattedMathText text={teacherLesson.quickCheck.question} />
                  </div>
                  <button
                    type="button"
                    onClick={() => setShowCheckAnswer((v) => !v)}
                    className="min-h-[38px] px-3 py-1.5 rounded-lg bg-[var(--color-bg-subtle)] text-xs font-bold text-[var(--color-text-primary)] cursor-pointer"
                  >
                    {showCheckAnswer ? 'Hide Answer' : 'Reveal Check Answer'}
                  </button>
                  {showCheckAnswer && (
                    <div className="text-sm text-emerald-700 dark:text-emerald-400 font-medium pt-1">
                      <FormattedMathText text={teacherLesson.quickCheck.answer} />
                    </div>
                  )}
                </div>
              </div>
            )}
          </div>
        </div>
      )}

      {/* 2. AI DOUBT SOLVER */}
      {activeTool === 'doubt' && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
          <form
            onSubmit={runDoubtSolver}
            className="lg:col-span-5 rounded-2xl bg-[var(--color-bg-surface)] border border-[var(--color-border)] p-5 space-y-4"
          >
            <h2 className="text-base font-bold text-[var(--color-text-primary)] flex items-center gap-2">
              <HelpCircle className="w-5 h-5 text-brand-text" />
              <span>Ask Any STEM Question</span>
            </h2>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div className="space-y-1.5">
                <label htmlFor="ai-doubt-subject" className="text-xs font-bold text-[var(--color-text-secondary)]">Subject</label>
                <select
                  id="ai-doubt-subject"
                  value={doubtSubject}
                  onChange={(e) => setDoubtSubject(e.target.value as SubjectId)}
                  className="w-full min-h-[44px] px-3 py-2 rounded-xl border border-[var(--color-border)] bg-[var(--color-bg-subtle)] text-sm text-[var(--color-text-primary)]"
                >
                  {SUBJECT_OPTIONS.map((s) => (
                    <option key={s.id} value={s.id}>{s.label}</option>
                  ))}
                </select>
              </div>

              <div className="space-y-1.5">
                <label htmlFor="ai-doubt-mode" className="text-xs font-bold text-[var(--color-text-secondary)]">Guidance Style</label>
                <select
                  id="ai-doubt-mode"
                  value={doubtMode}
                  onChange={(e) => setDoubtMode(e.target.value as any)}
                  className="w-full min-h-[44px] px-3 py-2 rounded-xl border border-[var(--color-border)] bg-[var(--color-bg-subtle)] text-sm text-[var(--color-text-primary)]"
                >
                  <option value="step_by_step">Full Step-by-Step</option>
                  <option value="conceptual_explainer">Conceptual Deep Dive</option>
                  <option value="socratic_hint">Socratic Hint</option>
                </select>
              </div>
            </div>

            <div className="space-y-1.5">
              <label htmlFor="ai-doubt-prompt" className="text-xs font-bold text-[var(--color-text-secondary)]">Your Question or Problem</label>
              <textarea
                id="ai-doubt-prompt"
                rows={5}
                required
                value={doubtPrompt}
                onChange={(e) => setDoubtPrompt(e.target.value)}
                placeholder="Paste a problem, formula derivation question, or coding bug..."
                className="w-full p-3.5 rounded-xl border border-[var(--color-border)] bg-[var(--color-bg-subtle)] text-sm text-[var(--color-text-primary)]"
              />
              <div className="flex flex-wrap gap-1.5 pt-1">
                {DOUBT_STARTERS.map((st) => (
                  <button
                    key={st}
                    type="button"
                    onClick={() => setDoubtPrompt(st)}
                    className="text-caption font-semibold text-brand-text hover:underline text-left cursor-pointer"
                  >
                    Try: {st}
                  </button>
                ))}
              </div>
            </div>

            {doubtError && (
              <div role="alert" className="p-3 rounded-xl bg-rose-500/10 border border-rose-500/30 text-xs font-semibold text-rose-600 dark:text-rose-300">
                {doubtError}
              </div>
            )}

            <button
              type="submit"
              disabled={doubtLoading || !doubtPrompt.trim()}
              className="w-full min-h-[44px] px-4 py-2.5 rounded-xl bg-action hover:bg-action-hover text-white text-sm font-bold disabled:opacity-50 cursor-pointer"
            >
              {doubtLoading ? 'Analyzing...' : 'Solve Doubt'}
            </button>
          </form>

          <div className="lg:col-span-7 rounded-2xl bg-[var(--color-bg-surface)] border border-[var(--color-border)] p-5 sm:p-6 min-h-[300px] space-y-4">
            {!doubtReply ? (
              <div className="py-12 text-center text-sm text-[var(--color-text-secondary)]">
                Ask any math, physics, chemistry, biology, data science, or coding question to get an explanation calibrated to <strong>{difficulty}</strong> depth.
              </div>
            ) : (
              <>
                <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[var(--color-border)] pb-3">
                  <span className="text-xs font-bold uppercase tracking-wider text-brand-text">
                    Doubt Resolution · {doubtMode.replace(/_/g, ' ')}
                  </span>
                  <div className="flex flex-wrap items-center gap-1.5">
                    <button
                      type="button"
                      onClick={() => void copyMarkdown('doubt', `**Question:**\n${doubtPrompt}\n\n**Solution:**\n${doubtReply}`)}
                      className="min-h-[36px] px-3 py-1.5 rounded-xl border border-[var(--color-border)] text-xs font-bold flex items-center gap-1.5 cursor-pointer"
                    >
                      {copiedKey === 'doubt' ? <Check className="w-3.5 h-3.5 text-emerald-500" /> : <Copy className="w-3.5 h-3.5" />}
                      <span>{copiedKey === 'doubt' ? 'Copied' : 'Copy'}</span>
                    </button>
                    <button
                      type="button"
                      onClick={() =>
                        handleSaveNoteToLibrary({
                          title: doubtPrompt.slice(0, 64),
                          subjectId: doubtSubject,
                          summary: `Solved in ${doubtMode.replace(/_/g, ' ')} mode`,
                          markdownNotes: `**Question:**\n${doubtPrompt}\n\n**Solution:**\n${doubtReply}`,
                          keyTerms: [],
                          sourceType: 'ai_doubt_solver',
                        })
                      }
                      className="min-h-[36px] px-3 py-1.5 rounded-xl border border-[var(--color-border)] text-xs font-bold flex items-center gap-1.5 cursor-pointer"
                    >
                      <Save className="w-3.5 h-3.5" />
                      <span>Save Solution</span>
                    </button>
                    <button
                      type="button"
                      aria-label="Clear doubt solution"
                      onClick={() => {
                        setDoubtReply(null);
                        setDoubtPrompt('');
                      }}
                      className="min-h-[36px] px-2.5 py-1.5 rounded-xl border border-[var(--color-border)] text-xs font-bold text-[var(--color-text-muted)] hover:text-rose-600 cursor-pointer"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </div>
                <div className="text-sm text-[var(--color-text-primary)] leading-relaxed">
                  <FormattedMathText text={doubtReply} />
                </div>
              </>
            )}
          </div>
        </div>
      )}

      {/* 3. AI QUIZ GENERATOR */}
      {activeTool === 'quiz' && (
        <div className="space-y-6">
          <form
            onSubmit={runQuizGen}
            className="rounded-2xl bg-[var(--color-bg-surface)] border border-[var(--color-border)] p-5 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-6 gap-3 items-end"
          >
            <div className="space-y-1">
              <label htmlFor="ai-quiz-subject" className="text-xs font-bold text-[var(--color-text-secondary)]">Subject</label>
              <select
                id="ai-quiz-subject"
                value={quizSubject}
                onChange={(e) => {
                  setQuizSubject(e.target.value as SubjectId);
                  setQuizChapter('');
                }}
                className="w-full min-h-[44px] px-3 py-2 rounded-xl border border-[var(--color-border)] bg-[var(--color-bg-subtle)] text-xs font-bold"
              >
                {SUBJECT_OPTIONS.map((s) => (
                  <option key={s.id} value={s.id}>
                    {s.label}
                  </option>
                ))}
              </select>
            </div>

            <div className="space-y-1">
              <label htmlFor="ai-quiz-chapter" className="text-xs font-bold text-[var(--color-text-secondary)]">Chapter (optional)</label>
              <select
                id="ai-quiz-chapter"
                value={quizChapter}
                onChange={(e) => setQuizChapter(e.target.value)}
                className="w-full min-h-[44px] px-3 py-2 rounded-xl border border-[var(--color-border)] bg-[var(--color-bg-subtle)] text-xs font-bold"
              >
                <option value="">Any Chapter</option>
                {selectedQuizChapters.map((c) => (
                  <option key={c.id} value={c.title}>
                    {c.title}
                  </option>
                ))}
              </select>
            </div>

            <div className="space-y-1">
              <label htmlFor="ai-quiz-type" className="text-xs font-bold text-[var(--color-text-secondary)]">Question Type</label>
              <select
                id="ai-quiz-type"
                aria-label="Question Type"
                value={quizType}
                onChange={(e) => setQuizType(e.target.value as any)}
                className="w-full min-h-[44px] px-3 py-2 rounded-xl border border-[var(--color-border)] bg-[var(--color-bg-subtle)] text-xs font-bold"
              >
                <option value="multiple_choice">Multiple Choice</option>
                <option value="true_false">True / False</option>
                <option value="fill_in_blank">Fill in the Blank</option>
                <option value="match">Match the Following</option>
                <option value="mixed">Mixed Formats</option>
              </select>
            </div>

            <div className="space-y-1 lg:col-span-2">
              <label htmlFor="ai-quiz-topic" className="text-xs font-bold text-[var(--color-text-secondary)]">Specific Topic</label>
              <input
                id="ai-quiz-topic"
                type="text"
                value={quizTopic}
                onChange={(e) => setQuizTopic(e.target.value)}
                placeholder="e.g. Graph Traversals, Thermodynamics, Linear Maps"
                className="w-full min-h-[44px] px-3 py-2 rounded-xl border border-[var(--color-border)] bg-[var(--color-bg-subtle)] text-xs"
              />
            </div>

            <div className="flex gap-2">
              <select
                aria-label="Number of questions"
                value={quizCount}
                onChange={(e) => setQuizCount(Number(e.target.value))}
                className="min-h-[44px] px-2.5 py-2 rounded-xl border border-[var(--color-border)] bg-[var(--color-bg-subtle)] text-xs font-bold tabular-nums"
              >
                {[3, 5, 8, 10].map((n) => (
                  <option key={n} value={n}>
                    {n} Qs
                  </option>
                ))}
              </select>
              <button
                type="submit"
                disabled={quizLoading || (!quizTopic.trim() && !quizChapter.trim())}
                className="flex-1 min-h-[44px] px-4 py-2 rounded-xl bg-action hover:bg-action-hover text-white text-xs font-bold disabled:opacity-50 cursor-pointer"
              >
                {quizLoading ? 'Building...' : 'Generate'}
              </button>
            </div>
          </form>

          {quizError && (
            <div role="alert" className="p-3 rounded-xl bg-rose-500/10 border border-rose-500/30 text-xs font-semibold text-rose-600 dark:text-rose-300">
              {quizError}
            </div>
          )}

          {quizQuestions.length > 0 && (
            <div className="space-y-4">
              {!quizSubmitted && (
                <div className="flex items-center justify-between text-xs font-bold text-[var(--color-text-secondary)] px-1 tabular-nums">
                  <span>Progress: {answeredQuizCount} / {quizQuestions.length} answered</span>
                  <span>{Math.round((answeredQuizCount / quizQuestions.length) * 100)}% complete</span>
                </div>
              )}

              {quizSubmitted && (
                <div className="rounded-2xl bg-[var(--color-bg-surface)] border border-brand p-4 flex flex-wrap items-center justify-between gap-3">
                  <div>
                    <div className="text-xs font-bold uppercase text-brand-text">Quiz Score</div>
                    <div className="text-xl font-black tabular-nums text-[var(--color-text-primary)]">
                      {quizScore} / {quizQuestions.length} Correct ({Math.round((quizScore / quizQuestions.length) * 100)}%)
                    </div>
                  </div>
                  <div className="flex flex-wrap gap-2">
                    {missedQuizQuestions.length > 0 && (
                      <>
                        <button
                          type="button"
                          onClick={() => {
                            setQuizQuestions(missedQuizQuestions);
                            setQuizSubmitted(false);
                            setQuizAnswers({});
                          }}
                          className="min-h-[40px] px-3.5 py-2 rounded-xl bg-action hover:bg-action-hover text-white text-xs font-bold flex items-center gap-1.5 cursor-pointer"
                        >
                          <RotateCcw className="w-3.5 h-3.5" />
                          Retry Missed ({missedQuizQuestions.length})
                        </button>
                        {isAuthenticated && (
                          <button
                            type="button"
                            onClick={async () => {
                              for (const mq of missedQuizQuestions) {
                                await handleSaveFlashcard(
                                  mq.questionText,
                                  `${mq.correctAnswer} — ${mq.explanation}`,
                                  quizSubject,
                                  quizTopic || quizChapter
                                );
                              }
                            }}
                            className="min-h-[40px] px-3.5 py-2 rounded-xl border border-[var(--color-border)] text-xs font-bold cursor-pointer"
                          >
                            Save Missed as Flashcards
                          </button>
                        )}
                      </>
                    )}
                    <button
                      type="button"
                      onClick={() => {
                        setQuizSubmitted(false);
                        setQuizAnswers({});
                      }}
                      className="min-h-[40px] px-4 py-2 rounded-xl border border-[var(--color-border)] text-xs font-bold cursor-pointer"
                    >
                      Retake Quiz
                    </button>
                  </div>
                </div>
              )}

              {quizQuestions.map((q, idx) => {
                const picked = quizAnswers[q.id] || '';
                const hasOptions = Array.isArray(q.options) && q.options.length > 0;
                const isBlank = q.questionType === 'fill_in_blank' || !hasOptions;
                const isExactRight =
                  picked.trim().toLowerCase() === String(q.correctAnswer || '').trim().toLowerCase();
                return (
                  <div
                    key={q.id || idx}
                    className="rounded-2xl bg-[var(--color-bg-surface)] border border-[var(--color-border)] p-5 space-y-3"
                  >
                    <div className="flex items-start justify-between gap-2">
                      <div className="text-sm font-bold text-[var(--color-text-primary)]">
                        Q{idx + 1}. <FormattedMathText text={q.questionText} inline />
                      </div>
                      {q.questionType && (
                        <span className="text-caption font-bold uppercase tracking-wider px-2 py-0.5 rounded border border-[var(--color-border)] text-[var(--color-text-muted)] shrink-0">
                          {q.questionType.replace(/_/g, ' ')}
                        </span>
                      )}
                    </div>

                    {Array.isArray(q.matchPairs) && q.matchPairs.length > 0 && (
                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 p-3 rounded-xl bg-[var(--color-bg-subtle)] border border-[var(--color-border)] text-xs">
                        {q.matchPairs.map((pair, pIdx) => (
                          <div key={pIdx} className="flex items-center justify-between gap-2">
                            <span className="font-bold text-[var(--color-text-primary)]">{pair.left}</span>
                            <span className="text-[var(--color-text-muted)]">→ {pair.right}</span>
                          </div>
                        ))}
                      </div>
                    )}

                    {isBlank ? (
                      <div className="space-y-2">
                        <input
                          type="text"
                          disabled={quizSubmitted}
                          value={picked}
                          onChange={(e) => setQuizAnswers((prev) => ({ ...prev, [q.id]: e.target.value }))}
                          placeholder="Type your exact answer..."
                          className={`w-full min-h-[44px] px-3.5 py-2 rounded-xl border text-xs font-semibold ${
                            quizSubmitted
                              ? isExactRight
                                ? 'border-emerald-500 bg-emerald-500/10 text-emerald-700 dark:text-emerald-300'
                                : 'border-rose-500 bg-rose-500/10 text-rose-700 dark:text-rose-300'
                              : 'border-[var(--color-border)] bg-[var(--color-bg-subtle)] text-[var(--color-text-primary)]'
                          }`}
                        />
                        {quizSubmitted && !isExactRight && (
                          <div className="text-xs font-bold text-emerald-600 dark:text-emerald-400">
                            Correct answer: {q.correctAnswer}
                          </div>
                        )}
                      </div>
                    ) : (
                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                        {(q.options || []).map((opt, oIdx) => {
                          const isPicked = picked === opt;
                          const isRight = quizSubmitted && opt === q.correctAnswer;
                          const isWrong = quizSubmitted && isPicked && opt !== q.correctAnswer;
                          const badgeLetter = String.fromCharCode(65 + oIdx);
                          return (
                            <button
                              key={oIdx}
                              type="button"
                              disabled={quizSubmitted}
                              onClick={() => setQuizAnswers((prev) => ({ ...prev, [q.id]: opt }))}
                              className={`min-h-[44px] p-3 rounded-xl border text-left text-xs font-medium flex items-center justify-between gap-2 cursor-pointer ${
                                isRight
                                  ? 'border-emerald-500 bg-emerald-500/10 text-emerald-700 dark:text-emerald-300 font-bold'
                                  : isWrong
                                  ? 'border-rose-500 bg-rose-500/10 text-rose-700 dark:text-rose-300'
                                  : isPicked
                                  ? 'border-brand bg-tint text-[var(--color-text-primary)] font-bold'
                                  : 'border-[var(--color-border)] bg-[var(--color-bg-subtle)] text-[var(--color-text-secondary)]'
                              }`}
                            >
                              <span className="flex items-center gap-2">
                                <span className="inline-flex items-center justify-center w-5 h-5 rounded bg-[var(--color-bg-surface)] border border-[var(--color-border)] text-caption font-black shrink-0">
                                  {badgeLetter}
                                </span>
                                <span><FormattedMathText text={opt} inline /></span>
                              </span>
                              {isRight && <CheckCircle2 className="w-4 h-4 text-emerald-500 shrink-0" />}
                              {isWrong && <XCircle className="w-4 h-4 text-rose-500 shrink-0" />}
                            </button>
                          );
                        })}
                      </div>
                    )}

                    {quizSubmitted && (
                      <div className="p-3 rounded-xl bg-[var(--color-bg-subtle)] text-xs text-[var(--color-text-secondary)] flex flex-wrap items-center justify-between gap-2">
                        <div>
                          <strong className="text-[var(--color-text-primary)]">Explanation: </strong>
                          <FormattedMathText text={q.explanation} inline />
                        </div>
                        <button
                          type="button"
                          onClick={() =>
                            handleSaveFlashcard(q.questionText, `${q.correctAnswer} — ${q.explanation}`, quizSubject, quizTopic)
                          }
                          className="text-brand-text font-bold hover:underline cursor-pointer shrink-0"
                        >
                          Save Flashcard
                        </button>
                      </div>
                    )}
                  </div>
                );
              })}

              {!quizSubmitted && (
                <button
                  type="button"
                  onClick={() => setQuizSubmitted(true)}
                  disabled={Object.keys(quizAnswers).length === 0}
                  className="min-h-[44px] px-6 py-2.5 rounded-xl bg-action hover:bg-action-hover text-white text-sm font-bold disabled:opacity-50 cursor-pointer"
                >
                  Check Quiz Answers
                </button>
              )}
            </div>
          )}
        </div>
      )}

      {/* 4. AI NOTES MAKER */}
      {activeTool === 'notes' && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
          <form
            onSubmit={runNotesMaker}
            className="lg:col-span-5 rounded-2xl bg-[var(--color-bg-surface)] border border-[var(--color-border)] p-5 space-y-4"
          >
            <h2 className="text-base font-bold text-[var(--color-text-primary)] flex items-center gap-2">
              <FileText className="w-5 h-5 text-brand-text" />
              <span>Organize Study Material into Notes</span>
            </h2>

            <div className="space-y-1.5">
              <label htmlFor="ai-notes-subject" className="text-xs font-bold text-[var(--color-text-secondary)]">Subject</label>
              <select
                id="ai-notes-subject"
                value={notesSubject}
                onChange={(e) => setNotesSubject(e.target.value as SubjectId)}
                className="w-full min-h-[44px] px-3 py-2 rounded-xl border border-[var(--color-border)] bg-[var(--color-bg-subtle)] text-sm"
              >
                {SUBJECT_OPTIONS.map((s) => (
                  <option key={s.id} value={s.id}>{s.label}</option>
                ))}
              </select>
            </div>

            <div className="space-y-1.5">
              <label htmlFor="ai-notes-title" className="text-xs font-bold text-[var(--color-text-secondary)]">Note Title (optional)</label>
              <input
                id="ai-notes-title"
                type="text"
                value={notesTitle}
                onChange={(e) => setNotesTitle(e.target.value)}
                placeholder="e.g. Maxwell Equations & Wave Optics Summary"
                className="w-full min-h-[44px] px-3 py-2 rounded-xl border border-[var(--color-border)] bg-[var(--color-bg-subtle)] text-sm"
              />
            </div>

            <div className="space-y-1.5">
              <label htmlFor="ai-notes-material" className="text-xs font-bold text-[var(--color-text-secondary)]">Lecture Notes, Paragraph, or Topic List</label>
              <textarea
                id="ai-notes-material"
                rows={6}
                required
                value={notesMaterial}
                onChange={(e) => setNotesMaterial(e.target.value)}
                placeholder="Paste raw lecture text, textbook excerpt, or key points you want organized..."
                className="w-full p-3.5 rounded-xl border border-[var(--color-border)] bg-[var(--color-bg-subtle)] text-sm"
              />
            </div>

            {notesError && (
              <div role="alert" className="p-3 rounded-xl bg-rose-500/10 border border-rose-500/30 text-xs font-semibold text-rose-600 dark:text-rose-300">
                {notesError}
              </div>
            )}

            <button
              type="submit"
              disabled={notesLoading || !notesMaterial.trim()}
              className="w-full min-h-[44px] px-4 py-2.5 rounded-xl bg-action hover:bg-action-hover text-white text-sm font-bold disabled:opacity-50 cursor-pointer"
            >
              {notesLoading ? 'Structuring Notes...' : 'Generate Structured Notes'}
            </button>
          </form>

          <div className="lg:col-span-7 rounded-2xl bg-[var(--color-bg-surface)] border border-[var(--color-border)] p-5 sm:p-6 min-h-[320px] space-y-4">
            {!generatedNote ? (
              <div className="py-12 text-center text-sm text-[var(--color-text-secondary)]">
                Convert raw study text into scannable bullet summaries, extracted key terms, and saveable markdown notes.
              </div>
            ) : (
              <>
                <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[var(--color-border)] pb-3">
                  <div>
                    <h3 className="text-lg font-black text-[var(--color-text-primary)]">{generatedNote.title}</h3>
                    <p className="text-xs text-[var(--color-text-secondary)]">{generatedNote.summary}</p>
                  </div>
                  <div className="flex flex-wrap gap-2">
                    <button
                      type="button"
                      onClick={() => void copyMarkdown('notes', `# ${generatedNote.title}\n\n${generatedNote.markdownNotes}`)}
                      className="min-h-[40px] px-3 py-2 rounded-xl border border-[var(--color-border)] text-xs font-bold flex items-center gap-1.5 cursor-pointer"
                    >
                      {copiedKey === 'notes' ? <Check className="w-3.5 h-3.5 text-emerald-500" /> : <Copy className="w-3.5 h-3.5" />}
                      <span>{copiedKey === 'notes' ? 'Copied' : 'Copy'}</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => downloadMarkdown(`learnco-notes-${Date.now()}.md`, `# ${generatedNote.title}\n\n${generatedNote.markdownNotes}\n`)}
                      className="min-h-[40px] px-3 py-2 rounded-xl border border-[var(--color-border)] text-xs font-bold flex items-center gap-1.5 cursor-pointer"
                    >
                      <Download className="w-3.5 h-3.5" />
                      <span>.md</span>
                    </button>
                    <button
                      type="button"
                      disabled={savingAction}
                      onClick={() =>
                        handleSaveNoteToLibrary({
                          title: generatedNote.title,
                          subjectId: notesSubject,
                          summary: generatedNote.summary,
                          markdownNotes: generatedNote.markdownNotes,
                          keyTerms: generatedNote.keyTerms,
                          sourceType: 'ai_notes_maker',
                        })
                      }
                      className="min-h-[40px] px-3.5 py-2 rounded-xl bg-action hover:bg-action-hover text-white text-xs font-bold flex items-center gap-1.5 cursor-pointer"
                    >
                      <Save className="w-3.5 h-3.5" />
                      <span>Save to My Notes</span>
                    </button>
                  </div>
                </div>

                {generatedNote.keyTerms.length > 0 && (
                  <div className="text-xs text-[var(--color-text-secondary)]">
                    <span className="font-bold text-[var(--color-text-primary)]">Key Terms: </span>
                    {generatedNote.keyTerms.join(' · ')}
                  </div>
                )}

                <div className="text-sm text-[var(--color-text-primary)] leading-relaxed">
                  <FormattedMathText text={generatedNote.markdownNotes} />
                </div>
              </>
            )}
          </div>
        </div>
      )}

      {/* 5. AI REVISION ASSISTANT */}
      {activeTool === 'revision' && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
          <form
            onSubmit={runRevisionAssistant}
            className="lg:col-span-5 rounded-2xl bg-[var(--color-bg-surface)] border border-[var(--color-border)] p-5 space-y-4"
          >
            <h2 className="text-base font-bold text-[var(--color-text-primary)] flex items-center gap-2">
              <Layers className="w-5 h-5 text-brand-text" />
              <span>Revision Plan Builder</span>
            </h2>

            <div className="grid grid-cols-2 gap-3">
              <div className="space-y-1">
                <label htmlFor="ai-rev-subject" className="text-xs font-bold text-[var(--color-text-secondary)]">Focus Subject</label>
                <select
                  id="ai-rev-subject"
                  value={revSubject}
                  onChange={(e) => setRevSubject(e.target.value as SubjectId)}
                  className="w-full min-h-[44px] px-3 py-2 rounded-xl border border-[var(--color-border)] bg-[var(--color-bg-subtle)] text-xs font-bold"
                >
                  {SUBJECT_OPTIONS.map((s) => (
                    <option key={s.id} value={s.id}>{s.label}</option>
                  ))}
                </select>
              </div>
              <div className="space-y-1">
                <label htmlFor="ai-rev-days" className="text-xs font-bold text-[var(--color-text-secondary)]">Days Available</label>
                <input
                  id="ai-rev-days"
                  type="number"
                  min={1}
                  max={30}
                  value={revDays}
                  onChange={(e) => setRevDays(Math.max(1, Math.min(30, Number(e.target.value) || 7)))}
                  className="w-full min-h-[44px] px-3 py-2 rounded-xl border border-[var(--color-border)] bg-[var(--color-bg-subtle)] text-xs font-mono tabular-nums"
                />
              </div>
            </div>

            <div className="space-y-1">
              <label htmlFor="ai-rev-exam" className="text-xs font-bold text-[var(--color-text-secondary)]">Target Exam (optional)</label>
              <input
                id="ai-rev-exam"
                type="text"
                value={revExamTarget}
                onChange={(e) => setRevExamTarget(e.target.value)}
                placeholder="e.g. Midterm, JEE Main, AP Calculus BC"
                className="w-full min-h-[44px] px-3 py-2 rounded-xl border border-[var(--color-border)] bg-[var(--color-bg-subtle)] text-sm"
              />
            </div>

            <div className="space-y-1">
              <label htmlFor="ai-rev-topics" className="text-xs font-bold text-[var(--color-text-secondary)]">
                Topics to Prioritize (comma-separated, auto-fills weak topics if empty)
              </label>
              <input
                id="ai-rev-topics"
                type="text"
                value={revTopicsText}
                onChange={(e) => setRevTopicsText(e.target.value)}
                placeholder={weakTopicSuggestions.length > 0 ? weakTopicSuggestions.join(', ') : 'e.g. Limits, Recursion, Chemical Equilibrium'}
                className="w-full min-h-[44px] px-3 py-2 rounded-xl border border-[var(--color-border)] bg-[var(--color-bg-subtle)] text-sm"
              />
              {weakTopicSuggestions.length > 0 && (
                <p className="text-caption text-[var(--color-text-muted)]">
                  Detected weak/decayed topics: {weakTopicSuggestions.join(' · ')}
                </p>
              )}
            </div>

            {revError && (
              <div role="alert" className="p-3 rounded-xl bg-rose-500/10 border border-rose-500/30 text-xs font-semibold text-rose-600 dark:text-rose-300">
                {revError}
              </div>
            )}

            <button
              type="submit"
              disabled={revLoading}
              className="w-full min-h-[44px] px-4 py-2.5 rounded-xl bg-action hover:bg-action-hover text-white text-sm font-bold disabled:opacity-50 cursor-pointer"
            >
              {revLoading ? 'Building Plan...' : 'Generate Adaptive Revision Plan'}
            </button>
          </form>

          <div className="lg:col-span-7 rounded-2xl bg-[var(--color-bg-surface)] border border-[var(--color-border)] p-5 sm:p-6 min-h-[320px] space-y-4">
            {!revPlan ? (
              <div className="py-12 text-center text-sm text-[var(--color-text-secondary)]">
                Generates a day-by-day active recall plan plus a high-yield cheat sheet built from your weak topics.
              </div>
            ) : (
              <>
                <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[var(--color-border)] pb-3">
                  <div>
                    <h3 className="text-lg font-black text-[var(--color-text-primary)]">{revPlan.headline}</h3>
                    <p className="text-xs text-[var(--color-text-muted)]">
                      Priority: {revPlan.priorityTopics.join(' · ')}
                    </p>
                  </div>
                  <div className="flex flex-wrap gap-2">
                    <button
                      type="button"
                      onClick={() =>
                        void copyMarkdown(
                          'rev',
                          `# ${revPlan.headline}\n\n${revPlan.dailySchedule
                            .map((d) => `## ${d.day} — ${d.focus} (${d.minutes}m)\n${d.tasks.map((t) => `- ${t}`).join('\n')}`)
                            .join('\n\n')}\n\n## Cheat Sheet\n${revPlan.cheatSheetMarkdown}`
                        )
                      }
                      className="min-h-[40px] px-3 py-2 rounded-xl border border-[var(--color-border)] text-xs font-bold flex items-center gap-1.5 cursor-pointer"
                    >
                      {copiedKey === 'rev' ? <Check className="w-3.5 h-3.5 text-emerald-500" /> : <Copy className="w-3.5 h-3.5" />}
                      <span>{copiedKey === 'rev' ? 'Copied' : 'Copy'}</span>
                    </button>
                    <button
                      type="button"
                      onClick={() =>
                        handleSaveNoteToLibrary({
                          title: `Revision Plan: ${revPlan.headline}`,
                          subjectId: revSubject,
                          summary: revPlan.priorityTopics.join(', '),
                          markdownNotes: revPlan.cheatSheetMarkdown,
                          keyTerms: revPlan.priorityTopics,
                          sourceType: 'ai_notes_maker',
                        })
                      }
                      className="min-h-[40px] px-3.5 py-2 rounded-xl border border-[var(--color-border)] text-xs font-bold flex items-center gap-1.5 cursor-pointer"
                    >
                      <Save className="w-3.5 h-3.5" />
                      <span>Save Cheat Sheet</span>
                    </button>
                  </div>
                </div>

                <div className="space-y-2.5">
                  {revPlan.dailySchedule.map((d, idx) => (
                    <div
                      key={idx}
                      className="p-3.5 rounded-xl bg-[var(--color-bg-subtle)] border border-[var(--color-border)] space-y-1.5"
                    >
                      <div className="flex items-center justify-between text-xs font-bold">
                        <span className="text-brand-text">{d.day} · {d.focus}</span>
                        <span className="font-mono tabular-nums text-[var(--color-text-muted)]">{d.minutes} min</span>
                      </div>
                      <ul className="space-y-1 text-xs text-[var(--color-text-primary)]">
                        {d.tasks.map((t, ti) => (
                          <li key={ti}>• {t}</li>
                        ))}
                      </ul>
                    </div>
                  ))}
                </div>

                <div className="p-4 rounded-xl border border-[var(--color-border)] text-sm">
                  <div className="text-xs font-bold uppercase tracking-wider text-[var(--color-text-muted)] mb-2">
                    High-Yield Revision Cheat Sheet
                  </div>
                  <FormattedMathText text={revPlan.cheatSheetMarkdown} />
                </div>
              </>
            )}
          </div>
        </div>
      )}

      {/* 6. AI TEST EVALUATOR */}
      {activeTool === 'evaluator' && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
          <form
            onSubmit={runEvaluator}
            className="lg:col-span-5 rounded-2xl bg-[var(--color-bg-surface)] border border-[var(--color-border)] p-5 space-y-4"
          >
            <h2 className="text-base font-bold text-[var(--color-text-primary)] flex items-center gap-2">
              <ClipboardCheck className="w-5 h-5 text-brand-text" />
              <span>Written Response Grader</span>
            </h2>

            <div className="space-y-1">
              <label htmlFor="ai-eval-subject" className="text-xs font-bold text-[var(--color-text-secondary)]">Subject</label>
              <select
                id="ai-eval-subject"
                value={evalSubject}
                onChange={(e) => setEvalSubject(e.target.value as SubjectId)}
                className="w-full min-h-[44px] px-3 py-2 rounded-xl border border-[var(--color-border)] bg-[var(--color-bg-subtle)] text-sm"
              >
                {SUBJECT_OPTIONS.map((s) => (
                  <option key={s.id} value={s.id}>{s.label}</option>
                ))}
              </select>
            </div>

            <div className="space-y-1">
              <label htmlFor="ai-eval-prompt" className="text-xs font-bold text-[var(--color-text-secondary)]">Question Prompt</label>
              <textarea
                id="ai-eval-prompt"
                rows={3}
                required
                value={evalPrompt}
                onChange={(e) => setEvalPrompt(e.target.value)}
                placeholder="Enter the exam question or proof prompt..."
                className="w-full p-3 rounded-xl border border-[var(--color-border)] bg-[var(--color-bg-subtle)] text-sm"
              />
            </div>

            <div className="space-y-1">
              <label htmlFor="ai-eval-rubric" className="text-xs font-bold text-[var(--color-text-secondary)]">Expected Key / Rubric (optional)</label>
              <input
                id="ai-eval-rubric"
                type="text"
                value={evalRubric}
                onChange={(e) => setEvalRubric(e.target.value)}
                placeholder="e.g. Must state base case, inductive step, and boundary condition"
                className="w-full min-h-[44px] px-3 py-2 rounded-xl border border-[var(--color-border)] bg-[var(--color-bg-subtle)] text-sm"
              />
            </div>

            <div className="space-y-1">
              <label htmlFor="ai-eval-answer" className="text-xs font-bold text-[var(--color-text-secondary)]">Student Answer</label>
              <textarea
                id="ai-eval-answer"
                rows={5}
                required
                value={evalAnswer}
                onChange={(e) => setEvalAnswer(e.target.value)}
                placeholder="Write or paste your full answer for constructive grading..."
                className="w-full p-3 rounded-xl border border-[var(--color-border)] bg-[var(--color-bg-subtle)] text-sm"
              />
            </div>

            {evalError && (
              <div role="alert" className="p-3 rounded-xl bg-rose-500/10 border border-rose-500/30 text-xs font-semibold text-rose-600 dark:text-rose-300">
                {evalError}
              </div>
            )}

            <button
              type="submit"
              disabled={evalLoading || !evalPrompt.trim() || !evalAnswer.trim()}
              className="w-full min-h-[44px] px-4 py-2.5 rounded-xl bg-action hover:bg-action-hover text-white text-sm font-bold disabled:opacity-50 cursor-pointer"
            >
              {evalLoading ? 'Evaluating Submission...' : 'Evaluate Answer'}
            </button>
          </form>

          <div className="lg:col-span-7 rounded-2xl bg-[var(--color-bg-surface)] border border-[var(--color-border)] p-5 sm:p-6 min-h-[340px] space-y-5">
            {!evalResult ? (
              <div className="py-12 text-center text-sm text-[var(--color-text-secondary)]">
                Submit a written proof, derivation, or essay response to receive rubric scoring, detected strengths, conceptual gaps, and a model solution.
              </div>
            ) : (
              <>
                <div className="flex flex-wrap items-center justify-between gap-4 border-b border-[var(--color-border)] pb-4">
                  <div>
                    <div className="text-xs font-bold uppercase tracking-wider text-brand-text">
                      Evaluation Result
                    </div>
                    <div className="text-2xl font-black text-[var(--color-text-primary)] tabular-nums">
                      {evalResult.score} / 100 · {evalResult.gradeBand}
                    </div>
                  </div>
                  <div className="flex flex-wrap gap-2">
                    <button
                      type="button"
                      onClick={() =>
                        void copyMarkdown(
                          'eval',
                          `# Score: ${evalResult.score}/100 (${evalResult.gradeBand})\n\n## Feedback\n${evalResult.constructiveFeedback}\n\n## Model Solution\n${evalResult.modelSolution}`
                        )
                      }
                      className="min-h-[38px] px-3 py-1.5 rounded-xl border border-[var(--color-border)] text-xs font-bold flex items-center gap-1.5 cursor-pointer"
                    >
                      {copiedKey === 'eval' ? <Check className="w-3.5 h-3.5 text-emerald-500" /> : <Copy className="w-3.5 h-3.5" />}
                      <span>{copiedKey === 'eval' ? 'Copied' : 'Copy'}</span>
                    </button>
                    <button
                      type="button"
                      onClick={() =>
                        handleSaveNoteToLibrary({
                          title: `Evaluation (${evalResult.score}/100): ${evalPrompt.slice(0, 48)}`,
                          subjectId: evalSubject,
                          summary: `${evalResult.gradeBand} — ${evalResult.constructiveFeedback.slice(0, 100)}`,
                          markdownNotes: `## Prompt\n${evalPrompt}\n\n## Feedback\n${evalResult.constructiveFeedback}\n\n## Model Solution\n${evalResult.modelSolution}`,
                          keyTerms: evalResult.gaps.slice(0, 4),
                          sourceType: 'ai_notes_maker',
                        })
                      }
                      className="min-h-[38px] px-3 py-1.5 rounded-xl border border-[var(--color-border)] text-xs font-bold flex items-center gap-1.5 cursor-pointer"
                    >
                      <Save className="w-3.5 h-3.5" />
                      <span>Save Model Solution</span>
                    </button>
                  </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div className="p-4 rounded-xl bg-emerald-500/5 border border-emerald-500/30 space-y-2">
                    <div className="text-xs font-bold uppercase tracking-wider text-emerald-600 dark:text-emerald-400">
                      Strengths
                    </div>
                    <ul className="space-y-1 text-xs text-[var(--color-text-primary)]">
                      {evalResult.strengths.map((s, i) => (
                        <li key={i}>• {s}</li>
                      ))}
                    </ul>
                  </div>

                  <div className="p-4 rounded-xl bg-amber-500/5 border border-amber-500/30 space-y-2">
                    <div className="text-xs font-bold uppercase tracking-wider text-amber-600 dark:text-amber-400">
                      Areas to Improve
                    </div>
                    <ul className="space-y-1 text-xs text-[var(--color-text-primary)]">
                      {evalResult.gaps.map((g, i) => (
                        <li key={i}>• {g}</li>
                      ))}
                    </ul>
                  </div>
                </div>

                <div className="space-y-1.5">
                  <div className="text-xs font-bold uppercase tracking-wider text-[var(--color-text-muted)]">
                    Constructive Feedback
                  </div>
                  <div className="text-sm text-[var(--color-text-primary)] leading-relaxed">
                    <FormattedMathText text={evalResult.constructiveFeedback} />
                  </div>
                </div>

                <div className="p-4 rounded-xl bg-[var(--color-bg-subtle)] border border-[var(--color-border)] space-y-1.5">
                  <div className="text-xs font-bold uppercase tracking-wider text-brand-text">
                    Model Solution
                  </div>
                  <div className="text-sm text-[var(--color-text-primary)] leading-relaxed">
                    <FormattedMathText text={evalResult.modelSolution} />
                  </div>
                </div>
              </>
            )}
          </div>
        </div>
      )}
    </div>
  );
};
