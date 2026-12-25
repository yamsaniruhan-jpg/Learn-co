import React, { useState, useEffect } from 'react';
import { motion, AnimatePresence } from 'motion/react';
import {
  X,
  Plus,
  Edit2,
  Calendar,
  Clock,
  BookOpen,
  Tag,
  Flame,
  CheckCircle2,
  Trash2,
} from 'lucide-react';
import { SubjectId } from '../../types/curriculum';
import { StudyTask, StudyTaskType, StudyTaskPriority } from '../../types/planner';
import { useDialogA11y } from '../../hooks/useDialogA11y';

interface TaskModalProps {
  task: StudyTask | null;
  isOpen: boolean;
  onClose: () => void;
  onSave: (taskData: Partial<StudyTask>) => Promise<void>;
  onDelete?: (taskId: string) => Promise<void>;
}

const TASK_TYPES: { id: StudyTaskType; label: string; icon: string }[] = [
  { id: 'LEARN_CONCEPT', label: 'Concept Learning', icon: '📖' },
  { id: 'PRACTICE_QUESTIONS', label: 'Practice Questions', icon: '✍️' },
  { id: 'REVIEW_MISTAKES', label: 'Review Mistakes', icon: '🩺' },
  { id: 'REVISION', label: 'Spaced Revision', icon: '🔄' },
  { id: 'FLASHCARDS', label: 'Flashcards Review', icon: '🃏' },
  { id: 'QUIZ', label: 'Diagnostic Quiz', icon: '⚡' },
  { id: 'WORKSHEET', label: 'Derivation Worksheet', icon: '📝' },
  { id: 'MIND_MAP', label: 'Concept Mind Map', icon: '🧠' },
];

const SUBJECTS: { id: SubjectId; name: string }[] = [
  { id: 'math', name: 'Mathematics' },
  { id: 'cs', name: 'Computer Science' },
  { id: 'physics', name: 'Physics' },
  { id: 'chemistry', name: 'Chemistry' },
  { id: 'biology', name: 'Biology' },
  { id: 'english', name: 'English' },
  { id: 'data_science', name: 'Data Science' },
];

export const TaskModal: React.FC<TaskModalProps> = ({
  task,
  isOpen,
  onClose,
  onSave,
  onDelete,
}) => {
  const dialogRef = useDialogA11y(isOpen, onClose);
  const titleId = React.useId();
  const [title, setTitle] = useState('');
  const [description, setDescription] = useState('');
  const [taskType, setTaskType] = useState<StudyTaskType>('LEARN_CONCEPT');
  const [subjectId, setSubjectId] = useState<SubjectId>('math');
  const [scheduledDate, setScheduledDate] = useState('');
  const [scheduledStartTime, setScheduledStartTime] = useState('17:30');
  const [estimatedDurationMinutes, setEstimatedDurationMinutes] = useState(45);
  const [priority, setPriority] = useState<StudyTaskPriority>('NORMAL');
  const [practiceQuestionCount, setPracticeQuestionCount] = useState<number>(0);
  const [conceptTitle, setConceptTitle] = useState('');
  const [isSubmitting, setIsSubmitting] = useState(false);

  useEffect(() => {
    if (task) {
      setTitle(task.title);
      setDescription(task.description || '');
      setTaskType(task.taskType);
      setSubjectId(task.subjectId);
      setScheduledDate(task.scheduledDate);
      setScheduledStartTime(task.scheduledStartTime || '17:30');
      setEstimatedDurationMinutes(task.estimatedDurationMinutes || 45);
      setPriority(task.priority);
      setPracticeQuestionCount(task.practiceQuestionCount || 0);
      setConceptTitle(task.conceptTitle || '');
    } else {
      setTitle('');
      setDescription('');
      setTaskType('LEARN_CONCEPT');
      setSubjectId('math');
      setScheduledDate(new Date().toISOString().split('T')[0]);
      setScheduledStartTime('17:30');
      setEstimatedDurationMinutes(45);
      setPriority('NORMAL');
      setPracticeQuestionCount(0);
      setConceptTitle('');
    }
  }, [task, isOpen]);

  if (!isOpen) return null;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!title.trim()) return;

    setIsSubmitting(true);
    try {
      const [h, m] = scheduledStartTime.split(':').map(Number);
      const startMinutes = Math.min(23 * 60 + 58, Math.max(0, (Number.isFinite(h) ? h : 17) * 60 + (Number.isFinite(m) ? m : 30)));
      const normalizedStartTime = `${String(Math.floor(startMinutes / 60)).padStart(2, '0')}:${String(startMinutes % 60).padStart(2, '0')}`;
      const totalM = Math.min(23 * 60 + 59, Math.max(startMinutes + 1, startMinutes + estimatedDurationMinutes));
      const scheduledEndTime = `${String(Math.floor(totalM / 60)).padStart(2, '0')}:${String(totalM % 60).padStart(2, '0')}`;

      await onSave({
        title: title.trim(),
        description: description.trim() || undefined,
        taskType,
        subjectId,
        scheduledDate,
        scheduledStartTime: normalizedStartTime,
        scheduledEndTime,
        estimatedDurationMinutes,
        priority,
        practiceQuestionCount: practiceQuestionCount > 0 ? practiceQuestionCount : undefined,
        conceptTitle: conceptTitle.trim() || undefined,
      });
      onClose();
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <AnimatePresence>
      <div
        className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-scrim"
        onClick={(e) => {
          if (e.target === e.currentTarget) onClose();
        }}
      >
        <motion.div
          ref={dialogRef}
          role="dialog"
          aria-modal="true"
          aria-labelledby={titleId}
          tabIndex={-1}
          initial={{ opacity: 0, scale: 0.95 }}
          animate={{ opacity: 1, scale: 1 }}
          exit={{ opacity: 0, scale: 0.95 }}
          className="relative w-full max-w-lg bg-surface border border-line rounded-2xl elev-3 p-6 text-ink overflow-hidden max-h-[90vh] flex flex-col"
        >
          {/* Header */}
          <div className="flex items-center justify-between pb-4 border-b border-line shrink-0">
            <h3 id={titleId} className="font-black text-ink text-base font-display">
              {task ? 'Edit Study Task' : 'Create New Study Task'}
            </h3>
            <button
              type="button"
              onClick={onClose}
              aria-label="Close task modal"
              className="min-w-[44px] min-h-[44px] flex items-center justify-center rounded-xl border border-transparent hover:border-line text-ink-soft hover:text-ink dark:hover:text-white hover:bg-subtle transition-colors cursor-pointer"
            >
              <X className="w-5 h-5" />
            </button>
          </div>

          {/* Form */}
          <form onSubmit={handleSubmit} className="flex-1 overflow-y-auto pr-1 py-4 space-y-4">
            <div>
              <label className="block text-xs font-bold text-ink mb-1.5">
                Task Title *
              </label>
              <input
                id="input-task-title"
                type="text"
                required
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                placeholder="e.g. Master Chain Rule Proof & Derivations"
                className="w-full min-h-[44px] px-3 py-2 bg-subtle border border-line rounded-xl text-ink placeholder-[#5F5A88] dark:placeholder-[#9494A3] text-xs font-medium focus:outline-none focus:ring-2 focus:ring-brand"
              />
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-bold text-ink mb-1.5">
                  Subject
                </label>
                <select
                  id="select-task-subject"
                  value={subjectId}
                  onChange={(e) => setSubjectId(e.target.value as SubjectId)}
                  className="w-full min-h-[44px] px-3 py-2 bg-subtle border border-line rounded-xl text-ink text-xs font-medium focus:outline-none focus:ring-2 focus:ring-brand"
                >
                  {SUBJECTS.map((s) => (
                    <option key={s.id} value={s.id}>
                      {s.name}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="block text-xs font-bold text-ink mb-1.5">
                  Task Category
                </label>
                <select
                  id="select-task-type"
                  value={taskType}
                  onChange={(e) => setTaskType(e.target.value as StudyTaskType)}
                  className="w-full min-h-[44px] px-3 py-2 bg-subtle border border-line rounded-xl text-ink text-xs font-medium focus:outline-none focus:ring-2 focus:ring-brand"
                >
                  {TASK_TYPES.map((t) => (
                    <option key={t.id} value={t.id}>
                      {t.icon} {t.label}
                    </option>
                  ))}
                </select>
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              <div>
                <label className="block text-xs font-bold text-ink mb-1.5">
                  Scheduled Date
                </label>
                <input
                  id="input-task-date"
                  type="date"
                  required
                  value={scheduledDate}
                  onChange={(e) => setScheduledDate(e.target.value)}
                  className="w-full min-h-[44px] px-3 py-2 bg-subtle border border-line rounded-xl text-ink text-xs font-medium tabular-nums focus:outline-none focus:ring-2 focus:ring-brand"
                />
              </div>

              <div>
                <label className="block text-xs font-bold text-ink mb-1.5">
                  Start Time
                </label>
                <input
                  id="input-task-time"
                  type="time"
                  value={scheduledStartTime}
                  onChange={(e) => setScheduledStartTime(e.target.value)}
                  className="w-full min-h-[44px] px-3 py-2 bg-subtle border border-line rounded-xl text-ink text-xs font-medium tabular-nums focus:outline-none focus:ring-2 focus:ring-brand"
                />
              </div>

              <div>
                <label className="block text-xs font-bold text-ink mb-1.5">
                  Duration (mins)
                </label>
                <select
                  id="select-task-duration"
                  value={estimatedDurationMinutes}
                  onChange={(e) => setEstimatedDurationMinutes(Number(e.target.value))}
                  className="w-full min-h-[44px] px-3 py-2 bg-subtle border border-line rounded-xl text-ink text-xs font-medium tabular-nums focus:outline-none focus:ring-2 focus:ring-brand"
                >
                  <option value={20}>20 mins</option>
                  <option value={30}>30 mins</option>
                  <option value={45}>45 mins</option>
                  <option value={60}>60 mins</option>
                  <option value={90}>90 mins</option>
                </select>
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-bold text-ink mb-1.5">
                  Priority
                </label>
                <div className="flex gap-1.5">
                  {(['LOW', 'NORMAL', 'HIGH', 'CRITICAL'] as StudyTaskPriority[]).map((p) => (
                    <button
                      key={p}
                      type="button"
                      onClick={() => setPriority(p)}
                      className={`flex-1 min-h-[44px] py-1.5 rounded-xl border text-caption font-bold transition-all cursor-pointer ${
                        priority === p
                          ? p === 'CRITICAL'
                            ? 'bg-rose-600 border-rose-700 text-white'
                            : p === 'HIGH'
                              ? 'bg-amber-600 border-amber-700 text-white'
                              : 'bg-action border-action text-white dark:border-action dark:text-white'
                          : 'bg-subtle border-line text-ink-soft'
                      }`}
                    >
                      {p}
                    </button>
                  ))}
                </div>
              </div>

              <div>
                <label className="block text-xs font-bold text-ink mb-1.5">
                  Practice Questions (Optional)
                </label>
                <input
                  id="input-task-practice-count"
                  type="number"
                  min="0"
                  max="10"
                  value={practiceQuestionCount}
                  onChange={(e) => setPracticeQuestionCount(Number(e.target.value))}
                  placeholder="0 (max 10 questions/task)"
                  className="w-full min-h-[44px] px-3 py-2 bg-subtle border border-line rounded-xl text-ink text-xs font-medium tabular-nums focus:outline-none focus:ring-2 focus:ring-brand"
                />
              </div>
            </div>

            <div>
              <label className="block text-xs font-bold text-ink mb-1.5">
                Description &amp; Invariant Checknotes
              </label>
              <textarea
                id="input-task-description"
                value={description}
                onChange={(e) => setDescription(e.target.value)}
                placeholder="Key concepts to review, derivation goals, or textbook problems..."
                rows={2}
                className="w-full px-3 py-2 bg-subtle border border-line rounded-xl text-ink placeholder-[#5F5A88] dark:placeholder-[#9494A3] text-xs font-medium focus:outline-none focus:ring-2 focus:ring-brand resize-none"
              />
            </div>

            <div className="flex items-center justify-between pt-4 border-t border-line">
              {task && onDelete ? (
                <button
                  type="button"
                  onClick={() => onDelete(task.id)}
                  className="min-h-[44px] flex items-center gap-1.5 px-3 py-1.5 text-xs font-bold text-rose-700 dark:text-rose-300 border border-rose-300 dark:border-rose-800 hover:bg-[#FFE0E2] dark:hover:bg-[#361116] rounded-xl transition-colors cursor-pointer"
                >
                  <Trash2 className="w-4 h-4" /> Delete Task
                </button>
              ) : (
                <div />
              )}

              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={onClose}
                  className="min-h-[44px] px-4 py-2 text-xs font-bold text-ink-soft hover:text-ink dark:hover:text-white bg-subtle border border-line rounded-xl transition-colors cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  id="btn-save-study-task"
                  type="submit"
                  disabled={isSubmitting}
                  className="min-h-[44px] flex items-center gap-1.5 px-5 py-2 text-xs font-bold rounded-xl bg-action hover:bg-action-hover border border-action text-white dark:hover:bg-action-hover dark:border-action dark:text-white elev-1 transition-all disabled:bg-tint dark:disabled:bg-subtle disabled:text-ink-muted disabled:border-line disabled:shadow-none disabled:cursor-not-allowed cursor-pointer"
                >
                  <CheckCircle2 className="w-4 h-4" /> {task ? 'Save Changes' : 'Create Task'}
                </button>
              </div>
            </div>
          </form>
        </motion.div>
      </div>
    </AnimatePresence>
  );
};
