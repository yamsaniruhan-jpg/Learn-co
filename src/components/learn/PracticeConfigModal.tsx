import React, { useState, useEffect, useId } from 'react';
import { ExamTrackId, PracticeSessionConfig, QuestionTypeId, SubjectId } from '../../types/curriculum';
import { Zap, Clock, ShieldCheck, X, CheckSquare, Sparkles } from 'lucide-react';
import { useDialogA11y } from '../../hooks/useDialogA11y';

interface PracticeConfigModalProps {
  isOpen: boolean;
  onClose: () => void;
  onStart: (config: PracticeSessionConfig) => void;
  initialSubjectId?: SubjectId;
  initialTopicId?: string;
  initialSubtopicId?: string;
  initialConceptId?: string;
  initialTitle?: string;
  dailyQuotaRemaining: number;
}

const MODAL_EXAM_TRACK_OPTIONS: Array<{ id: ExamTrackId; label: string }> = [
  { id: 'all', label: 'All Tracks' },
  { id: 'jee_advanced', label: 'JEE Advanced' },
  { id: 'jee_main', label: 'JEE Main' },
  { id: 'ap_stem', label: 'AP Calculus & AP STEM' },
  { id: 'ict_hackathon', label: 'ICT Coding & Algorithms' },
  { id: 'iapt_exams', label: 'IPhO / IChO / IBO & IAPT' },
  { id: 'nsejs', label: 'IJSO / NSEJS Junior Olympiad' },
  { id: 'stem_olympiad', label: 'STEM Olympiad Zone' },
];

export const PracticeConfigModal: React.FC<PracticeConfigModalProps> = ({
  isOpen,
  onClose,
  onStart,
  initialSubjectId = 'math',
  initialTopicId,
  initialSubtopicId,
  initialConceptId,
  initialTitle,
  dailyQuotaRemaining,
}) => {
  const [sessionTitle, setSessionTitle] = useState(initialTitle || 'Calibrated 5-Question Ladder');
  useEffect(() => {
    if (isOpen && initialTitle) {
      setSessionTitle(initialTitle);
    }
  }, [isOpen, initialTitle]);
  const [examTrack, setExamTrack] = useState<ExamTrackId>('all');
  const [difficultyMode, setDifficultyMode] = useState<'calibrated_ladder' | 'adaptive' | 'easy' | 'medium' | 'hard'>('calibrated_ladder');
  const [questionCount, setQuestionCount] = useState<number>(5);
  const [isTimed, setIsTimed] = useState<boolean>(false);
  const [timePerQuestion, setTimePerQuestion] = useState<number>(90);
  const [selectedTypes, setSelectedTypes] = useState<QuestionTypeId[]>([
    'single_choice',
    'multiple_choice',
    'numerical',
    'true_false',
    'assertion_reason',
    'code_output',
    'fill_in_blank',
    'match_following',
    'drag_drop',
  ]);

  const titleId = useId();
  const dialogRef = useDialogA11y(isOpen, onClose);

  if (!isOpen) return null;

  const toggleType = (t: QuestionTypeId) => {
    if (selectedTypes.includes(t)) {
      if (selectedTypes.length > 1) {
        setSelectedTypes(selectedTypes.filter((x) => x !== t));
      }
    } else {
      setSelectedTypes([...selectedTypes, t]);
    }
  };

  const handleLaunch = () => {
    onStart({
      sessionTitle,
      subjectId: initialSubjectId,
      examTrack: examTrack !== 'all' ? examTrack : undefined,
      topicId: initialTopicId,
      subtopicId: initialSubtopicId,
      conceptId: initialConceptId,
      difficultyMode,
      questionCount,
      timed: isTimed,
      timeLimitSeconds: isTimed ? timePerQuestion * questionCount : undefined,
      questionTypes: selectedTypes,
      mode: 'standard',
    });
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-scrim p-4 animate-in fade-in duration-150"
      onClick={(e) => { if (e.target === e.currentTarget) onClose(); }}
    >
      <div
        ref={dialogRef}
        role="dialog"
        aria-modal="true"
        aria-labelledby={titleId}
        tabIndex={-1}
        className="bg-surface border border-line rounded-2xl max-w-lg w-full max-h-[90dvh] overflow-y-auto p-6 elev-3 space-y-5"
      >
        {/* Header */}
        <div className="flex items-center justify-between border-b border-line pb-3">
          <div className="flex items-center gap-2">
            <div className="p-2 rounded-xl bg-tint dark:bg-hover border border-line text-brand-text">
              <Zap className="w-5 h-5 fill-current text-amber-500" />
            </div>
            <div>
              <h3 id={titleId} className="text-base font-bold text-ink dark:text-white font-display">Configure Practice Session</h3>
              <p className="text-xs text-ink-soft">Tailor your problem ladder &amp; constraints</p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close practice session configuration"
            className="min-h-[44px] min-w-[44px] flex items-center justify-center p-1.5 text-ink-muted hover:text-ink dark:hover:text-white rounded-lg hover:bg-tint dark:hover:bg-[#2A2A36] cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Daily Quota Notice */}
        <div className="p-3 rounded-xl bg-subtle border border-line flex items-center justify-between text-xs">
          <div className="flex items-center gap-2">
            <ShieldCheck className="w-4 h-4 text-emerald-600 dark:text-emerald-400" />
            <span className="text-ink dark:text-white font-semibold">Daily Limit Quota:</span>
          </div>
          <span className="font-mono font-bold text-brand-text tabular-nums">
            {dailyQuotaRemaining} / 25 remaining today
          </span>
        </div>

        {/* Exam / Olympiad Track Filter */}
        <div className="space-y-1.5">
          <label className="text-xs font-bold text-ink dark:text-white">
            Target Exam / Olympiad Track
          </label>
          <select
            value={examTrack}
            onChange={(e) => setExamTrack(e.target.value as ExamTrackId)}
            className="w-full min-h-[44px] px-3 py-2 rounded-xl border border-line bg-subtle text-xs font-semibold text-ink dark:text-white focus:border-brand outline-none cursor-pointer"
          >
            {MODAL_EXAM_TRACK_OPTIONS.map((opt) => (
              <option key={opt.id} value={opt.id}>
                {opt.label}
              </option>
            ))}
          </select>
        </div>

        {/* Difficulty Progression Mode */}
        <div className="space-y-2">
          <label className="text-xs font-bold text-ink dark:text-white">Difficulty Archetype</label>
          <div className="grid grid-cols-2 gap-2">
            <button
              type="button"
              onClick={() => setDifficultyMode('calibrated_ladder')}
              className={`p-3 rounded-xl border text-left transition-colors cursor-pointer ${
                difficultyMode === 'calibrated_ladder'
                  ? 'border-brand bg-tint dark:bg-hover text-ink dark:text-white'
                  : 'border-line bg-surface hover:border-tint-strong text-ink-soft'
              }`}
            >
              <div className="flex items-center gap-1.5 font-bold text-xs mb-1 text-brand-text">
                <Sparkles className="w-3.5 h-3.5" />
                <span>Calibrated Ladder</span>
              </div>
              <p className="text-caption text-ink-soft">
                Ascending difficulty: easy through hard.
              </p>
            </button>

            <button
              type="button"
              onClick={() => setDifficultyMode('adaptive')}
              className={`p-3 rounded-xl border text-left transition-colors cursor-pointer ${
                difficultyMode === 'adaptive'
                  ? 'border-brand bg-tint dark:bg-hover text-ink dark:text-white'
                  : 'border-line bg-surface hover:border-tint-strong text-ink-soft'
              }`}
            >
              <div className="flex items-center gap-1.5 font-bold text-xs mb-1 text-emerald-600 dark:text-emerald-400">
                <Zap className="w-3.5 h-3.5" />
                <span>Adaptive Mastery</span>
              </div>
              <p className="text-caption text-ink-soft">
                Dynamically scales to your recent accuracy &amp; mastery.
              </p>
            </button>
          </div>
          <div className="grid grid-cols-3 gap-2">
            {([
              { id: 'easy', label: 'Foundation (Easy)' },
              { id: 'medium', label: 'Core (Medium)' },
              { id: 'hard', label: 'Advanced (Hard)' },
            ] as const).map((tier) => (
              <button
                key={tier.id}
                type="button"
                onClick={() => setDifficultyMode(tier.id)}
                className={`py-2 px-2.5 rounded-xl border text-center text-xs font-bold transition-colors cursor-pointer ${
                  difficultyMode === tier.id
                    ? 'border-brand bg-tint dark:bg-hover text-ink dark:text-white'
                    : 'border-line bg-surface hover:border-tint-strong text-ink-soft'
                }`}
              >
                {tier.label}
              </button>
            ))}
          </div>
        </div>

        {/* Question Count Selection */}
        <div className="space-y-2">
          <label className="text-xs font-bold text-ink dark:text-white">Session Length</label>
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
            {[5, 10, 15, 20].map((cnt) => (
              <button
                key={cnt}
                onClick={() => setQuestionCount(cnt)}
                className={`py-2 px-2 rounded-xl border text-center text-xs font-bold transition-colors cursor-pointer whitespace-nowrap tabular-nums ${
                  questionCount === cnt
                    ? 'bg-action text-white border-action'
                    : 'bg-subtle border-line text-ink-soft hover:border-tint-strong'
                }`}
              >
                {cnt} Questions
              </button>
            ))}
          </div>
        </div>

        {/* Timed Drill Mode */}
        <div className="p-3.5 rounded-xl border border-line bg-subtle space-y-2.5">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2.5">
              <Clock className="w-4 h-4 text-brand-text" />
              <div>
                <div className="text-xs font-bold text-ink dark:text-white">Timed Exam Simulation</div>
                <div className="text-caption text-ink-muted">Live countdown with pace indicators &amp; auto-finish</div>
              </div>
            </div>
            <button
              type="button"
              aria-label="Toggle Timed Exam Simulation"
              onClick={() => setIsTimed(!isTimed)}
              className={`w-10 h-6 rounded-full transition-colors relative cursor-pointer ${
                isTimed ? 'bg-action' : 'bg-[#E4E2F2] dark:bg-[#2A2A36]'
              }`}
            >
              <div
                className={`w-4 h-4 rounded-full bg-white dark:bg-canvas absolute top-1 transition-transform ${
                  isTimed ? 'left-5' : 'left-1'
                }`}
              />
            </button>
          </div>
          {isTimed && (
            <div className="grid grid-cols-3 gap-2 pt-1">
              {([
                { sec: 60, label: '60s / Q (Blitz)' },
                { sec: 90, label: '90s / Q (Exam)' },
                { sec: 120, label: '120s / Q (Deep)' },
              ] as const).map((pace) => (
                <button
                  key={pace.sec}
                  type="button"
                  onClick={() => setTimePerQuestion(pace.sec)}
                  className={`py-1.5 px-2 rounded-lg border text-caption font-semibold transition-colors cursor-pointer tabular-nums ${
                    timePerQuestion === pace.sec
                      ? 'border-brand bg-tint dark:bg-hover text-ink dark:text-white'
                      : 'border-line bg-surface text-ink-soft hover:border-tint-strong'
                  }`}
                >
                  {pace.label}
                </button>
              ))}
            </div>
          )}
        </div>

        {/* Question Types Included */}
        <div className="space-y-2">
          <label className="text-xs font-bold text-ink dark:text-white">
            Allowed Question Formats
          </label>
          <div className="grid grid-cols-2 gap-1.5 text-xs">
            {[
              { id: 'single_choice', label: 'Single Choice MCQ' },
              { id: 'multiple_choice', label: 'Multi-Correct MCQ' },
              { id: 'numerical', label: 'Numerical Value Input' },
              { id: 'assertion_reason', label: 'Assertion & Reasoning' },
              { id: 'true_false', label: 'Conceptual True/False' },
              { id: 'code_output', label: 'Python / Code Output' },
              { id: 'fill_in_blank', label: 'Fill in the Blanks' },
              { id: 'match_following', label: 'Match the Following' },
              { id: 'drag_drop', label: 'Sequence / Drag & Drop' },
            ].map((type) => {
              const isChecked = selectedTypes.includes(type.id as QuestionTypeId);
              return (
                <button
                  key={type.id}
                  onClick={() => toggleType(type.id as QuestionTypeId)}
                  className={`p-2 rounded-lg border text-left flex items-center justify-between text-caption font-semibold transition-colors cursor-pointer ${
                    isChecked
                      ? 'border-brand bg-tint dark:bg-hover text-ink dark:text-white'
                      : 'border-line bg-surface text-ink-muted'
                  }`}
                >
                  <span>{type.label}</span>
                  {isChecked && <CheckSquare className="w-3.5 h-3.5 text-brand-text" />}
                </button>
              );
            })}
          </div>
        </div>

        {/* Action Button */}
        <div className="pt-2 flex items-center gap-3">
          <button
            onClick={onClose}
            className="flex-1 py-2.5 bg-subtle hover:bg-tint dark:hover:bg-[#2A2A36] text-ink dark:text-white border border-line rounded-xl text-xs font-bold transition-colors cursor-pointer"
          >
            Cancel
          </button>
          <button
            onClick={handleLaunch}
            disabled={dailyQuotaRemaining <= 0}
            className="flex-2 py-2.5 bg-action hover:bg-action-hover dark:hover:bg-action-hover disabled:bg-tint dark:disabled:bg-subtle disabled:text-ink-muted disabled:border-line disabled:cursor-not-allowed text-white border border-action rounded-xl text-xs font-bold flex items-center justify-center gap-2 transition-colors cursor-pointer tabular-nums"
          >
            <Zap className="w-4 h-4 fill-current text-amber-300 dark:text-white" />
            <span>Launch {questionCount}-Question Session</span>
          </button>
        </div>
      </div>
    </div>
  );
};
