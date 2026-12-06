import React, { useState, useEffect } from 'react';
import { ExamTrackId, PracticeSessionConfig, QuestionTypeId, SubjectId } from '../../types/curriculum';
import { Zap, Clock, ShieldCheck, X, CheckSquare, Sparkles } from 'lucide-react';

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
  const [difficultyMode, setDifficultyMode] = useState<'calibrated_ladder' | 'easy' | 'medium' | 'hard'>('calibrated_ladder');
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
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-[#16132A] dark:bg-[#050507] p-4 animate-in fade-in duration-150">
      <div className="bg-[#FFFFFF] dark:bg-[#141419] border border-[#E4E2F2] dark:border-[#2A2A36] rounded-2xl max-w-lg w-full p-6 elev-3 space-y-5">
        {/* Header */}
        <div className="flex items-center justify-between border-b-2 border-[#EDEDF8] dark:border-[#2A2A36] pb-3">
          <div className="flex items-center gap-2">
            <div className="p-2 rounded-xl bg-[#EDEDF8] dark:bg-[#22222B] border border-[#E4E2F2] dark:border-[#2A2A36] text-[#6C5CE7] dark:text-[#CCFF00]">
              <Zap className="w-5 h-5 fill-current text-amber-500" />
            </div>
            <div>
              <h3 className="text-base font-bold text-[#191536] dark:text-white font-display">Configure Practice Session</h3>
              <p className="text-xs text-[#48436E] dark:text-[#B8B8C6]">Tailor your problem ladder &amp; constraints</p>
            </div>
          </div>
          <button
            onClick={onClose}
            className="p-1.5 text-[#5F5A88] dark:text-[#9494A3] hover:text-[#191536] dark:hover:text-white rounded-lg hover:bg-[#EDEDF8] dark:hover:bg-[#2A2A36] cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Daily Quota Notice */}
        <div className="p-3 rounded-xl bg-[#F0F0F9] dark:bg-[#1B1B22] border border-[#E4E2F2] dark:border-[#2A2A36] flex items-center justify-between text-xs">
          <div className="flex items-center gap-2">
            <ShieldCheck className="w-4 h-4 text-emerald-600 dark:text-emerald-400" />
            <span className="text-[#191536] dark:text-white font-semibold">Daily Limit Quota:</span>
          </div>
          <span className="font-mono font-bold text-[#6C5CE7] dark:text-[#CCFF00] tabular-nums">
            {dailyQuotaRemaining} / 25 remaining today
          </span>
        </div>

        {/* Exam / Olympiad Track Filter */}
        <div className="space-y-1.5">
          <label className="text-xs font-bold text-[#191536] dark:text-white">
            Target Exam / Olympiad Track
          </label>
          <select
            value={examTrack}
            onChange={(e) => setExamTrack(e.target.value as ExamTrackId)}
            className="w-full min-h-[44px] px-3 py-2 rounded-xl border border-[#E4E2F2] dark:border-[#2A2A36] bg-[#F0F0F9] dark:bg-[#1B1B22] text-xs font-semibold text-[#191536] dark:text-white focus:border-[#6C5CE7] dark:focus:border-[#CCFF00] outline-none cursor-pointer"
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
          <label className="text-xs font-bold text-[#191536] dark:text-white">Difficulty Archetype</label>
          <div className="grid grid-cols-2 gap-2">
            <button
              onClick={() => setDifficultyMode('calibrated_ladder')}
              className={`p-3 rounded-xl border text-left transition-colors cursor-pointer ${
                difficultyMode === 'calibrated_ladder'
                  ? 'border-[#6C5CE7] dark:border-[#CCFF00] bg-[#EDEDF8] dark:bg-[#22222B] text-[#191536] dark:text-white'
                  : 'border-[#E4E2F2] dark:border-[#2A2A36] bg-[#FFFFFF] dark:bg-[#141419] hover:border-[#A99DF5] text-[#48436E] dark:text-[#B8B8C6]'
              }`}
            >
              <div className="flex items-center gap-1.5 font-bold text-xs mb-1 text-[#6C5CE7] dark:text-[#CCFF00]">
                <Sparkles className="w-3.5 h-3.5" />
                <span>Calibrated Ladder</span>
              </div>
              <p className="text-[11px] text-[#48436E] dark:text-[#B8B8C6]">
                Ascending questions (Easy → Easy/Med → Med → Med/Hard → Hard).
              </p>
            </button>

            <button
              onClick={() => setDifficultyMode('medium')}
              className={`p-3 rounded-xl border text-left transition-colors cursor-pointer ${
                difficultyMode === 'medium'
                  ? 'border-[#6C5CE7] dark:border-[#CCFF00] bg-[#EDEDF8] dark:bg-[#22222B] text-[#191536] dark:text-white'
                  : 'border-[#E4E2F2] dark:border-[#2A2A36] bg-[#FFFFFF] dark:bg-[#141419] hover:border-[#A99DF5] text-[#48436E] dark:text-[#B8B8C6]'
              }`}
            >
              <div className="font-bold text-xs mb-1 text-[#191536] dark:text-white">Standard Medium</div>
              <p className="text-[11px] text-[#48436E] dark:text-[#B8B8C6]">
                Balanced core exam-level questions.
              </p>
            </button>
          </div>
        </div>

        {/* Question Count Selection */}
        <div className="space-y-2">
          <label className="text-xs font-bold text-[#191536] dark:text-white">Session Length</label>
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
            {[5, 10, 15, 20].map((cnt) => (
              <button
                key={cnt}
                onClick={() => setQuestionCount(cnt)}
                className={`py-2 px-2 rounded-xl border text-center text-xs font-bold transition-colors cursor-pointer whitespace-nowrap tabular-nums ${
                  questionCount === cnt
                    ? 'bg-[#6C5CE7] dark:bg-[#CCFF00] text-white dark:text-[#0B0B10] border-[#4737C9] dark:border-[#99BF00]'
                    : 'bg-[#F0F0F9] dark:bg-[#1B1B22] border-[#E4E2F2] dark:border-[#2A2A36] text-[#48436E] dark:text-[#B8B8C6] hover:border-[#A99DF5]'
                }`}
              >
                {cnt} Questions
              </button>
            ))}
          </div>
        </div>

        {/* Timed Drill Mode */}
        <div className="p-3.5 rounded-xl border border-[#E4E2F2] dark:border-[#2A2A36] bg-[#F0F0F9] dark:bg-[#1B1B22] flex items-center justify-between">
          <div className="flex items-center gap-2.5">
            <Clock className="w-4 h-4 text-[#6C5CE7] dark:text-[#CCFF00]" />
            <div>
              <div className="text-xs font-bold text-[#191536] dark:text-white">Timed Exam Simulation</div>
              <div className="text-[11px] text-[#5F5A88] dark:text-[#9494A3]">Live countdown with pace pacing indicators</div>
            </div>
          </div>
          <button
            onClick={() => setIsTimed(!isTimed)}
            className={`w-10 h-6 rounded-full transition-colors relative cursor-pointer ${
              isTimed ? 'bg-[#6C5CE7] dark:bg-[#CCFF00]' : 'bg-[#E4E2F2] dark:bg-[#2A2A36]'
            }`}
          >
            <div
              className={`w-4 h-4 rounded-full bg-white dark:bg-[#0B0B10] absolute top-1 transition-transform ${
                isTimed ? 'left-5' : 'left-1'
              }`}
            />
          </button>
        </div>

        {/* Question Types Included */}
        <div className="space-y-2">
          <label className="text-xs font-bold text-[#191536] dark:text-white">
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
                  className={`p-2 rounded-lg border text-left flex items-center justify-between text-[11px] font-semibold transition-colors cursor-pointer ${
                    isChecked
                      ? 'border-[#6C5CE7] dark:border-[#CCFF00] bg-[#EDEDF8] dark:bg-[#22222B] text-[#191536] dark:text-white'
                      : 'border-[#E4E2F2] dark:border-[#2A2A36] bg-[#FFFFFF] dark:bg-[#141419] text-[#5F5A88] dark:text-[#9494A3]'
                  }`}
                >
                  <span>{type.label}</span>
                  {isChecked && <CheckSquare className="w-3.5 h-3.5 text-[#6C5CE7] dark:text-[#CCFF00]" />}
                </button>
              );
            })}
          </div>
        </div>

        {/* Action Button */}
        <div className="pt-2 flex items-center gap-3">
          <button
            onClick={onClose}
            className="flex-1 py-2.5 bg-[#F0F0F9] dark:bg-[#1B1B22] hover:bg-[#EDEDF8] dark:hover:bg-[#2A2A36] text-[#191536] dark:text-white border border-[#E4E2F2] dark:border-[#2A2A36] rounded-xl text-xs font-bold transition-colors cursor-pointer"
          >
            Cancel
          </button>
          <button
            onClick={handleLaunch}
            disabled={dailyQuotaRemaining <= 0}
            className="flex-2 py-2.5 bg-[#6C5CE7] hover:bg-[#5B4BC4] dark:bg-[#CCFF00] dark:hover:bg-[#B8E600] disabled:bg-[#EDEDF8] dark:disabled:bg-[#1B1B22] disabled:text-[#5F5A88] disabled:border-[#E4E2F2] disabled:cursor-not-allowed text-white dark:text-[#0B0B10] border border-[#4737C9] dark:border-[#99BF00] rounded-xl text-xs font-bold flex items-center justify-center gap-2 transition-colors cursor-pointer tabular-nums"
          >
            <Zap className="w-4 h-4 fill-current text-amber-300 dark:text-[#0B0B10]" />
            <span>Launch {questionCount}-Question Session</span>
          </button>
        </div>
      </div>
    </div>
  );
};
