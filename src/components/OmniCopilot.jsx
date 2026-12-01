import { useState, useRef, useEffect } from 'react';
import {
  Bot,
  BookOpen,
  PenTool,
  Target,
  X,
  ArrowUp,
  Sparkles,
  Lightbulb,
  ImagePlus,
  RefreshCw,
  Eye,
} from 'lucide-react';
import { apiCall } from '../client/firebase';
import { FormattedMathText } from './common/FormattedMathText';
import {
  canUploadPhotoToday,
  DAILY_COPILOT_PHOTO_LIMIT,
  getTodayPhotoUploadsRemaining,
  prepareQuestionImage,
  recordPhotoUploadToday,
} from '../utils/imageAttachment';
import {
  canConsumeGuestQuota,
  consumeGuestQuota,
  generateGuestDoubtReply,
  getGuestQuotaRemaining,
  GUEST_LIMITS,
  GUEST_QUOTA_UPDATED_EVENT,
} from '../utils/guestMode';

const MODES = [
  { id: 'general', Icon: Bot, label: 'General' },
  { id: 'learner', Icon: BookOpen, label: 'Tutor' },
  { id: 'creator', Icon: PenTool, label: 'Creator' },
  { id: 'mentor', Icon: Target, label: 'Mentor' },
];

const MODE_MAP = {
  general: 'socratic_hint',
  learner: 'socratic_hint',
  creator: 'conceptual_explainer',
  mentor: 'exam_solver',
};

export default function OmniCopilot() {
  const [messages, setMessages] = useState([]);
  const [input, setInput] = useState('');
  const [hintFirst, setHintFirst] = useState(false);
  const [attachedImage, setAttachedImage] = useState(null);
  const [isLoading, setIsLoading] = useState(false);
  const [mode, setMode] = useState('general');
  const [isOpen, setIsOpen] = useState(false);
  const [photoRemaining, setPhotoRemaining] = useState(() => getTodayPhotoUploadsRemaining());
  const [guestDoubtsRemaining, setGuestDoubtsRemaining] = useState(
    () => getGuestQuotaRemaining().doubtsRemaining
  );
  const messagesEndRef = useRef(null);
  const fileInputRef = useRef(null);

  const scrollToBottom = () => {
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  };

  useEffect(scrollToBottom, [messages]);

  useEffect(() => {
    const syncQuotas = () => {
      setPhotoRemaining(getTodayPhotoUploadsRemaining());
      setGuestDoubtsRemaining(getGuestQuotaRemaining().doubtsRemaining);
    };
    syncQuotas();
    window.addEventListener(GUEST_QUOTA_UPDATED_EVENT, syncQuotas);
    window.addEventListener('learnco_photo_quota_updated', syncQuotas);
    window.addEventListener('focus', syncQuotas);
    return () => {
      window.removeEventListener(GUEST_QUOTA_UPDATED_EVENT, syncQuotas);
      window.removeEventListener('learnco_photo_quota_updated', syncQuotas);
      window.removeEventListener('focus', syncQuotas);
    };
  }, []);

  useEffect(() => {
    const handleOpen = (event) => {
      setIsOpen(true);
      const prefill = event?.detail?.prompt;
      if (typeof prefill === 'string' && prefill.trim()) {
        setInput(prefill);
      }
    };
    window.addEventListener('learnco:open-copilot', handleOpen);
    return () => window.removeEventListener('learnco:open-copilot', handleOpen);
  }, []);

  const handleImagePick = async (file) => {
    if (!file) return;
    if (!canUploadPhotoToday()) {
      setMessages((prev) => [
        ...prev,
        {
          role: 'error',
          content: `Daily photo upload limit reached (${DAILY_COPILOT_PHOTO_LIMIT}/${DAILY_COPILOT_PHOTO_LIMIT} photos used today). You can continue asking questions with text.`,
          timestamp: Date.now(),
        },
      ]);
      return;
    }
    try {
      const prepared = await prepareQuestionImage(file);
      setAttachedImage(prepared);
    } catch (err) {
      setMessages((prev) => [
        ...prev,
        { role: 'error', content: err?.message || 'Could not attach image.', timestamp: Date.now() },
      ]);
    }
  };

  const sendMessage = async (overridePrompt, overrides = {}) => {
    const rawText = (overridePrompt ?? input).trim();
    const pendingImg = overrides.skipUserEcho ? null : attachedImage;
    if ((!rawText && !pendingImg) || isLoading) return;

    const textToSend = rawText || 'Solve and explain the question shown in this photo.';
    const useHintFirst = overrides.hintFirst ?? hintFirst;
    const revealFullSolution = overrides.revealFullSolution ?? false;
    const mappedMode = MODE_MAP[mode] || 'socratic_hint';

    if (!overrides.skipUserEcho) {
      const userMessage = {
        role: 'user',
        content: textToSend,
        imageDataUrl: pendingImg?.previewUrl,
        timestamp: Date.now(),
      };
      setMessages((prev) => [...prev, userMessage]);
      if (!overridePrompt) setInput('');
      setAttachedImage(null);
    }

    if (pendingImg) {
      recordPhotoUploadToday();
      setPhotoRemaining(getTodayPhotoUploadsRemaining());
      try {
        window.dispatchEvent(new Event('learnco_photo_quota_updated'));
      } catch {}
    }

    if (overrides.guestRetry) {
      if (!canConsumeGuestQuota('doubts', 1)) {
        setMessages((prev) => [
          ...prev,
          {
            role: 'error',
            content: `Guest doubt limit reached (${GUEST_LIMITS.doubts}/${GUEST_LIMITS.doubts} free doubts used). Sign in to unlock unlimited cloud AI tutoring & saved chat history.`,
            timestamp: Date.now(),
          },
        ]);
        return;
      }
      consumeGuestQuota('doubts', 1);
      setGuestDoubtsRemaining(getGuestQuotaRemaining().doubtsRemaining);
      const replyText = generateGuestDoubtReply(textToSend, {
        mode: mappedMode,
        hintFirst: useHintFirst,
        revealFullSolution,
        hasImage: Boolean(pendingImg || overrides.hadImage),
      });
      setMessages((prev) => [
        ...prev,
        {
          role: 'assistant',
          content: replyText,
          model: 'guest-preview (not saved)',
          hintOnly: useHintFirst && !revealFullSolution,
          originalQuestion: textToSend,
          timestamp: Date.now(),
        },
      ]);
      return;
    }

    setIsLoading(true);

    try {
      const res = await apiCall('/copilot/chat', {
        method: 'POST',
        body: JSON.stringify({
          prompt: textToSend,
          mode: mappedMode,
          hintFirst: useHintFirst,
          revealFullSolution,
          imageAttachment: pendingImg?.attachment,
        }),
      });

      const data = await res.json().catch(() => ({}));

      if (res.ok) {
        const replyText =
          data.message?.content ?? data.response ?? data.reply ?? 'No response received.';
        const modelUsed = data.message?.modelUsed || data.modelUsed || data.model;
        setMessages((prev) => [
          ...prev,
          {
            role: modelUsed === 'unavailable' ? 'unavailable' : 'assistant',
            content: replyText,
            model: modelUsed,
            hintOnly: data.hintOnly || data.message?.hintOnly,
            fallbackPracticeQuestions:
              data.fallbackPracticeQuestions || data.message?.fallbackPracticeQuestions || [],
            originalQuestion: textToSend,
            timestamp: Date.now(),
          },
        ]);
      } else {
        const isAuthError = res.status === 401;
        const left = getGuestQuotaRemaining().doubtsRemaining;
        setMessages((prev) => [
          ...prev,
          {
            role: 'error',
            isAuthError,
            hadImage: Boolean(pendingImg),
            content: isAuthError
              ? `Authentication required for cloud history and full AI models. Press Retry to answer in Guest Mode (${left}/${GUEST_LIMITS.doubts} free doubts left, nothing saved).`
              : data.error || 'Something went wrong. Please try again.',
            originalQuestion: textToSend,
            timestamp: Date.now(),
          },
        ]);
      }
    } catch {
      setMessages((prev) => [
        ...prev,
        {
          role: 'error',
          isAuthError: true,
          hadImage: Boolean(pendingImg),
          content: 'Connection or authentication issue. Tap Retry to continue with Guest Preview or try again.',
          originalQuestion: textToSend,
          timestamp: Date.now(),
        },
      ]);
    } finally {
      setIsLoading(false);
    }
  };

  const handleKeyDown = (e) => {
    if (e.key === 'Enter' && !e.shiftKey) {
      e.preventDefault();
      sendMessage();
    }
  };

  if (!isOpen) {
    return (
      <button
        type="button"
        onClick={() => setIsOpen(true)}
        className="fixed bottom-20 md:bottom-6 right-4 md:right-6 min-w-[56px] min-h-[56px] w-14 h-14 bg-[#6C5CE7] hover:bg-[#5B4BC4] dark:bg-[#CCFF00] dark:hover:bg-[#B8E600] text-white dark:text-[#09090B] border-2 border-[#4737C9] dark:border-[#99BF00] rounded-2xl shadow-[0_3px_0_#DDD6FE] dark:shadow-[0_3px_0_#202028] flex items-center justify-center z-40 transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-offset-2 focus-visible:ring-[#6C5CE7] dark:focus-visible:ring-[#CCFF00]"
        aria-label="Open Omni Copilot"
        title="Ask a doubt"
      >
        <Sparkles className="w-6 h-6" />
      </button>
    );
  }

  return (
    <div className="fixed bottom-20 md:bottom-6 right-4 md:right-6 w-[calc(100vw-2rem)] sm:w-[26rem] h-[540px] sm:h-[620px] bg-[#FFFFFF] dark:bg-[#111114] rounded-2xl shadow-[0_6px_0_#C4B9EE] dark:shadow-[0_6px_0_#252530] flex flex-col z-50 border-2 border-[#C8BFEB] dark:border-[#2C2C38] overflow-hidden">
      {/* Header */}
      <div className="bg-[#6C5CE7] dark:bg-[#18181F] text-white border-b-2 border-[#4737C9] dark:border-[#2C2C38] p-3.5 flex justify-between items-center">
        <div className="flex items-center gap-2.5">
          <div className="w-9 h-9 rounded-xl bg-[#312A60] dark:bg-[#1E1E26] border-2 border-[#4737C9] dark:border-[#2C2C38] text-white dark:text-[#CCFF00] flex items-center justify-center">
            <Sparkles className="w-5 h-5" />
          </div>
          <div>
            <h3 className="font-extrabold text-sm leading-tight text-white">Omni Copilot</h3>
            <p className="text-[11px] font-semibold text-[#ECE8FF] dark:text-[#B8B8C6] tabular-nums">
              1-line answer · steps · {photoRemaining}/{DAILY_COPILOT_PHOTO_LIMIT} photos today
            </p>
          </div>
        </div>
        <button
          type="button"
          onClick={() => setIsOpen(false)}
          className="min-w-[44px] min-h-[44px] rounded-xl bg-[#312A60] dark:bg-[#111114] hover:bg-[#5645D4] dark:hover:bg-[#1E1E26] border-2 border-[#4737C9] dark:border-[#2C2C38] flex items-center justify-center transition-colors cursor-pointer"
          aria-label="Close AI Copilot"
        >
          <X className="w-4 h-4" />
        </button>
      </div>

      {/* Mode & Hint-First Row */}
      <div className="flex items-center justify-between gap-2 px-2.5 py-2 bg-[#F7F5FF] dark:bg-[#18181F] border-b-2 border-[#C8BFEB] dark:border-[#2C2C38]">
        <div className="flex gap-1 overflow-x-auto">
          {MODES.map((m) => {
            const ModeIcon = m.Icon;
            return (
              <button
                key={m.id}
                type="button"
                onClick={() => setMode(m.id)}
                className={`min-h-[36px] px-2.5 py-1 rounded-lg text-xs whitespace-nowrap flex items-center gap-1 transition-colors cursor-pointer border-2 ${
                  mode === m.id
                    ? 'bg-[#6C5CE7] dark:bg-[#CCFF00] text-white dark:text-[#09090B] border-[#4737C9] dark:border-[#99BF00] font-extrabold'
                    : 'bg-transparent border-transparent text-[#48436E] dark:text-[#B8B8C6] hover:bg-[#FFFFFF] dark:hover:bg-[#1E1E26] hover:border-[#C8BFEB] dark:hover:border-[#2C2C38] font-bold'
                }`}
              >
                <ModeIcon className="w-3.5 h-3.5" />
                <span>{m.label}</span>
              </button>
            );
          })}
        </div>
        <button
          type="button"
          aria-pressed={hintFirst}
          onClick={() => setHintFirst((prev) => !prev)}
          className={`min-h-[36px] px-2.5 py-1 rounded-lg text-[11px] font-extrabold flex items-center gap-1 shrink-0 cursor-pointer border-2 transition-colors ${
            hintFirst
              ? 'bg-[#FFF0C7] dark:bg-[#2F2107] border-[#E6B84D] dark:border-[#996B15] text-amber-800 dark:text-amber-300'
              : 'bg-[#FFFFFF] dark:bg-[#111114] border-[#C8BFEB] dark:border-[#2C2C38] text-[#48436E] dark:text-[#B8B8C6] hover:border-[#6C5CE7] dark:hover:border-[#CCFF00]'
          }`}
        >
          <Lightbulb className="w-3.5 h-3.5" />
          <span>Hint</span>
        </button>
      </div>

      {/* Messages */}
      <div className="flex-1 overflow-y-auto p-3.5 space-y-3 bg-[#FFFFFF] dark:bg-[#09090B]">
        {messages.length === 0 && (
          <div className="text-center text-[#48436E] dark:text-[#B8B8C6] mt-12 space-y-3 px-4">
            <div className="w-12 h-12 rounded-2xl bg-[#ECE8FF] dark:bg-[#18181F] text-[#6C5CE7] dark:text-[#CCFF00] flex items-center justify-center mx-auto border-2 border-[#C8BFEB] dark:border-[#2C2C38]">
              <Bot className="w-6 h-6" />
            </div>
            <p className="text-sm font-extrabold text-[#191536] dark:text-[#FFFFFF] tabular-nums">
              Ask a doubt or upload a photo ({photoRemaining}/{DAILY_COPILOT_PHOTO_LIMIT} left today)
            </p>
            <p className="text-xs font-medium leading-relaxed tabular-nums">
              Toggle <strong>Hint</strong> above if you want a clue first. Guest doubts left this session: <strong>{guestDoubtsRemaining}/{GUEST_LIMITS.doubts}</strong>.
            </p>
          </div>
        )}
        {messages.map((msg, i) => (
          <div key={i} className={`flex ${msg.role === 'user' ? 'justify-end' : 'justify-start'}`}>
            <div
              className={`max-w-[90%] rounded-2xl px-3.5 py-2.5 text-xs sm:text-sm space-y-2 border-2 ${
                msg.role === 'user'
                  ? 'bg-[#6C5CE7] text-white border-[#4737C9]'
                  : msg.role === 'error' || msg.role === 'unavailable'
                  ? 'bg-[#FFF0C7] dark:bg-[#2F2107] text-[#191536] dark:text-[#FFFFFF] border-[#E6B84D] dark:border-[#996B15]'
                  : 'bg-[#F7F5FF] dark:bg-[#18181F] text-[#191536] dark:text-[#FFFFFF] border-[#C8BFEB] dark:border-[#2C2C38]'
              }`}
            >
              {msg.imageDataUrl && (
                <img
                  src={msg.imageDataUrl}
                  alt="Uploaded question"
                  className="max-h-36 rounded-lg object-contain bg-[#18181F] border-2 border-[#C8BFEB] dark:border-[#2C2C38]"
                />
              )}

              {msg.role === 'assistant' ? (
                <div className="whitespace-pre-wrap leading-relaxed">
                  <FormattedMathText text={String(msg.content || '')} preferNormalText />
                </div>
              ) : (
                <div className="whitespace-pre-wrap">{msg.content}</div>
              )}

              {msg.hintOnly && (
                <button
                  type="button"
                  onClick={() =>
                    sendMessage(`Reveal full solution for: ${msg.originalQuestion || 'previous question'}`, {
                      hintFirst: false,
                      revealFullSolution: true,
                      guestRetry: msg.model?.includes('guest-preview'),
                    })
                  }
                  className="min-h-[40px] inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-[#6C5CE7] hover:bg-[#5B4BC4] dark:bg-[#CCFF00] dark:hover:bg-[#B8E600] text-white dark:text-[#09090B] border-2 border-[#4737C9] dark:border-[#99BF00] text-xs font-extrabold cursor-pointer transition-colors"
                >
                  <Eye className="w-3.5 h-3.5" />
                  <span>Reveal full solution</span>
                </button>
              )}

              {(msg.role === 'error' || msg.role === 'unavailable') && msg.originalQuestion && (
                <button
                  type="button"
                  onClick={() =>
                    sendMessage(msg.originalQuestion, {
                      guestRetry: Boolean(msg.isAuthError),
                      skipUserEcho: true,
                      hadImage: Boolean(msg.hadImage),
                    })
                  }
                  className="min-h-[40px] inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-[#6C5CE7] hover:bg-[#5B4BC4] dark:bg-[#CCFF00] dark:hover:bg-[#B8E600] text-white dark:text-[#09090B] border-2 border-[#4737C9] dark:border-[#99BF00] text-xs font-extrabold cursor-pointer transition-colors"
                >
                  <RefreshCw className="w-3.5 h-3.5" />
                  <span>{msg.isAuthError ? 'Retry in Guest Mode' : 'Retry'}</span>
                </button>
              )}

              {msg.fallbackPracticeQuestions?.length > 0 && (
                <div className="pt-2 border-t-2 border-[#E6B84D] dark:border-[#996B15] space-y-1.5">
                  <p className="text-[11px] font-extrabold text-amber-800 dark:text-amber-300">
                    Practice on this topic:
                  </p>
                  {msg.fallbackPracticeQuestions.slice(0, 2).map((q) => (
                    <div
                      key={q.id}
                      className="p-2 rounded-lg bg-[#FFFFFF] dark:bg-[#111114] border-2 border-[#C8BFEB] dark:border-[#2C2C38] text-[11px]"
                    >
                      <FormattedMathText text={q.questionText} preferNormalText />
                    </div>
                  ))}
                </div>
              )}

              {msg.model && msg.role === 'assistant' && (
                <p className="text-[10px] font-semibold text-[#48436E] dark:text-[#B8B8C6] pt-1.5 border-t-2 border-[#ECE8FF] dark:border-[#2C2C38]">
                  Model: {msg.model} · AI can be wrong
                </p>
              )}
            </div>
          </div>
        ))}
        {isLoading && (
          <div className="flex justify-start">
            <div className="bg-[#F7F5FF] dark:bg-[#18181F] border-2 border-[#C8BFEB] dark:border-[#2C2C38] rounded-2xl px-3.5 py-2.5 text-xs font-bold text-[#48436E] dark:text-[#B8B8C6]">
              Solving...
            </div>
          </div>
        )}
        <div ref={messagesEndRef} />
      </div>

      {/* Input */}
      <div className="p-3 border-t-2 border-[#C8BFEB] dark:border-[#2C2C38] bg-[#FFFFFF] dark:bg-[#111114] space-y-2">
        {attachedImage && (
          <div className="flex items-center justify-between gap-2 px-2 py-1 rounded-xl bg-[#F7F5FF] dark:bg-[#18181F] border-2 border-[#C8BFEB] dark:border-[#2C2C38]">
            <div className="flex items-center gap-2 min-w-0">
              <img src={attachedImage.previewUrl} alt="Question preview" className="w-8 h-8 rounded object-cover border-2 border-[#C8BFEB] dark:border-[#2C2C38]" />
              <span className="text-[11px] font-bold truncate text-[#191536] dark:text-[#FFFFFF]">{attachedImage.attachment.name || 'Question image'}</span>
            </div>
            <button
              type="button"
              onClick={() => setAttachedImage(null)}
              aria-label="Remove attached photo"
              className="p-1.5 text-rose-700 dark:text-rose-300 hover:bg-[#FFE0E2] dark:hover:bg-[#361116] rounded-lg cursor-pointer"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          </div>
        )}

        <div className="flex items-center gap-1.5">
          <input
            ref={fileInputRef}
            type="file"
            accept="image/*"
            className="hidden"
            onChange={(e) => {
              handleImagePick(e.target.files?.[0]);
              e.target.value = '';
            }}
          />
          <button
            type="button"
            onClick={() => fileInputRef.current?.click()}
            title={`Upload photo (${photoRemaining} remaining today, limit ${DAILY_COPILOT_PHOTO_LIMIT}/day)`}
            className="min-w-[44px] min-h-[44px] rounded-xl border-2 border-[#C8BFEB] dark:border-[#2C2C38] bg-[#F7F5FF] dark:bg-[#18181F] text-[#48436E] dark:text-[#B8B8C6] hover:text-[#6C5CE7] dark:hover:text-[#CCFF00] hover:border-[#6C5CE7] dark:hover:border-[#CCFF00] flex items-center justify-center shrink-0 cursor-pointer relative transition-colors"
            aria-label="Upload photo of a question"
          >
            <ImagePlus className="w-4 h-4" />
            <span className="absolute -top-1.5 -right-1.5 bg-[#6C5CE7] dark:bg-[#CCFF00] text-white dark:text-[#09090B] border-2 border-[#FFFFFF] dark:border-[#111114] text-[9px] font-extrabold px-1.5 rounded-lg tabular-nums">
              {photoRemaining}
            </span>
          </button>
          <textarea
            value={input}
            onChange={(e) => setInput(e.target.value)}
            onKeyDown={handleKeyDown}
            placeholder={hintFirst ? 'Ask for a hint...' : 'Ask anything...'}
            rows={1}
            className="flex-1 min-h-[44px] resize-none border-2 border-[#C8BFEB] dark:border-[#2C2C38] rounded-xl px-3 py-2.5 text-xs sm:text-sm font-medium bg-[#F7F5FF] dark:bg-[#18181F] text-[#191536] dark:text-[#FFFFFF] placeholder:text-[#5F5A88] dark:placeholder:text-[#9494A3] focus:outline-none focus:border-[#6C5CE7] dark:focus:border-[#CCFF00]"
            maxLength={4000}
          />
          <button
            type="button"
            onClick={() => sendMessage()}
            disabled={(!input.trim() && !attachedImage) || isLoading}
            className="min-w-[44px] min-h-[44px] rounded-xl bg-[#6C5CE7] hover:bg-[#5B4BC4] dark:bg-[#CCFF00] dark:hover:bg-[#B8E600] text-white dark:text-[#09090B] border-2 border-[#4737C9] dark:border-[#99BF00] flex items-center justify-center disabled:bg-[#ECE8FF] dark:disabled:bg-[#18181F] disabled:text-[#5F5A88] dark:disabled:text-[#9494A3] disabled:border-[#C8BFEB] dark:disabled:border-[#2C2C38] disabled:cursor-not-allowed shrink-0 cursor-pointer transition-colors"
            aria-label="Send message"
          >
            <ArrowUp className="w-4 h-4" />
          </button>
        </div>
      </div>
    </div>
  );
}
