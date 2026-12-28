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
import { AuthClient } from '../services/authClient';
import { createCopilotIdempotencyKey } from '../services/copilotClient';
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
import {
  evaluateStudyRelevance,
  isStudyRestrictionErrorMessage,
  STUDY_ONLY_REFUSAL_MESSAGE,
} from '../utils/studyGuardrail';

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
  const [conversationId, setConversationId] = useState(null);
  const [photoRemaining, setPhotoRemaining] = useState(() => getTodayPhotoUploadsRemaining());
  const [guestDoubtsRemaining, setGuestDoubtsRemaining] = useState(
    () => getGuestQuotaRemaining().doubtsRemaining
  );
  const messagesEndRef = useRef(null);
  const fileInputRef = useRef(null);
  const abortControllerRef = useRef(null);
  // Synchronous send lock: React state (isLoading) lags a render, so a fast
  // double-click/Enter could otherwise fire two requests concurrently.
  const sendInFlightRef = useRef(false);
  // Per-persona conversation buckets so switching Tutor/Creator/Mentor never
  // leaks one persona's history (or conversationId) into another.
  const modeDataRef = useRef({});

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
    return () => {
      window.removeEventListener('learnco:open-copilot', handleOpen);
      if (abortControllerRef.current) {
        abortControllerRef.current.abort();
        abortControllerRef.current = null;
      }
    };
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

  const sendMessageInner = async (overridePrompt, overrides = {}) => {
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

    // NOTE: the client photo quota is burned only after a successful
    // response below — never here, where guardrail/auth/network failures
    // would unfairly consume it. The server enforces the same 3/day cap.

    if (overrides.guestRetry) {
      const relevance = evaluateStudyRelevance(textToSend);
      if (!relevance.allowed) {
        setMessages((prev) => [
          ...prev,
          {
            role: 'error',
            isPolicyRestricted: true,
            content: relevance.message || STUDY_ONLY_REFUSAL_MESSAGE,
            timestamp: Date.now(),
          },
        ]);
        return;
      }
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
      if (pendingImg) {
        recordPhotoUploadToday();
        setPhotoRemaining(getTodayPhotoUploadsRemaining());
        try { window.dispatchEvent(new Event('learnco_photo_quota_updated')); } catch {}
      }
      return;
    }

    setIsLoading(true);
    const controller = new AbortController();
    abortControllerRef.current = controller;
    let timedOut = false;
    const timeoutId = setTimeout(() => {
      timedOut = true;
      controller.abort();
    }, 30000);
    const idempotencyKey = createCopilotIdempotencyKey('drawer');

    try {
      const res = await apiCall('/copilot/chat', {
        method: 'POST',
        signal: controller.signal,
        body: JSON.stringify({
          conversationId: conversationId || undefined,
          prompt: textToSend,
          mode: mappedMode,
          hintFirst: useHintFirst,
          revealFullSolution,
          imageAttachment: pendingImg?.attachment,
          idempotencyKey,
        }),
      });

      const data = await res.json().catch(() => ({}));

      if (res.ok) {
        if (data.conversationId) {
          setConversationId(data.conversationId);
        }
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
        if (pendingImg) {
          recordPhotoUploadToday();
          setPhotoRemaining(getTodayPhotoUploadsRemaining());
          try { window.dispatchEvent(new Event('learnco_photo_quota_updated')); } catch {}
        }
      } else {
        if (res.status === 404 && conversationId) {
          setConversationId(null);
        }
        const isPolicyRestricted = res.status === 403 || isStudyRestrictionErrorMessage(data.error);
        const isAuthError = !isPolicyRestricted && (res.status === 401 || !AuthClient.hasSession());
        const left = getGuestQuotaRemaining().doubtsRemaining;
        setMessages((prev) => [
          ...prev,
          {
            role: 'error',
            isAuthError,
            isPolicyRestricted,
            hadImage: Boolean(pendingImg),
            content: isPolicyRestricted
              ? data.error || STUDY_ONLY_REFUSAL_MESSAGE
              : isAuthError
              ? `Authentication required for cloud history and full AI models. Press Retry to answer in Guest Mode (${left}/${GUEST_LIMITS.doubts} free doubts left, nothing saved).`
              : data.error || 'Something went wrong. Please try again.',
            originalQuestion: isPolicyRestricted ? undefined : textToSend,
            timestamp: Date.now(),
          },
        ]);
      }
    } catch (err) {
      if (err?.name === 'AbortError') {
        if (timedOut) {
          setMessages((prev) => [
            ...prev,
            {
              role: 'error',
              hadImage: Boolean(pendingImg),
              content: 'Request timed out after 30 seconds. Tap Retry to try sending again.',
              originalQuestion: textToSend,
              timestamp: Date.now(),
            },
          ]);
        }
        return;
      }
      const isPolicyRestricted = isStudyRestrictionErrorMessage(err?.message);
      const isAuthErr = !isPolicyRestricted && !AuthClient.hasSession();
      setMessages((prev) => [
        ...prev,
        {
          role: 'error',
          isAuthError: isAuthErr,
          isPolicyRestricted,
          hadImage: Boolean(pendingImg),
          content: isPolicyRestricted
            ? err?.message || STUDY_ONLY_REFUSAL_MESSAGE
            : isAuthErr
            ? 'Connection or authentication issue. Tap Retry to continue with Guest Preview or try again.'
            : 'Network interruption. Tap Retry to try sending again.',
          originalQuestion: isPolicyRestricted ? undefined : textToSend,
          timestamp: Date.now(),
        },
      ]);
    } finally {
      clearTimeout(timeoutId);
      // Only clear our own controller; a newer request may already own the ref.
      if (abortControllerRef.current === controller) {
        abortControllerRef.current = null;
      }
      setIsLoading(false);
    }
  };

  const sendMessage = async (overridePrompt, overrides = {}) => {
    if (sendInFlightRef.current) return;
    sendInFlightRef.current = true;
    try {
      await sendMessageInner(overridePrompt, overrides);
    } finally {
      sendInFlightRef.current = false;
    }
  };

  const handleModeChange = (nextMode) => {
    if (nextMode === mode) return;
    if (abortControllerRef.current) {
      abortControllerRef.current.abort();
      abortControllerRef.current = null;
    }
    modeDataRef.current[mode] = { messages, conversationId };
    const saved = modeDataRef.current[nextMode];
    setMode(nextMode);
    setMessages(saved?.messages || []);
    setConversationId(saved?.conversationId || null);
  };

  const handleKeyDown = (e) => {
    if (e.key === 'Enter' && !e.shiftKey) {
      e.preventDefault();
      sendMessage();
    }
  };

  useEffect(() => {
    if (!isOpen) return;
    const handleEscape = (event) => {
      if (event.key === 'Escape') {
        event.stopPropagation();
        setIsOpen(false);
      }
    };
    window.addEventListener('keydown', handleEscape);
    return () => window.removeEventListener('keydown', handleEscape);
  }, [isOpen]);

  if (!isOpen) return null;

  return (
    <div
      role="dialog"
      aria-label="Omni Copilot assistant"
      className="fixed bottom-[calc(4.75rem+env(safe-area-inset-bottom))] md:bottom-6 right-4 md:right-6 w-[calc(100vw-2rem)] sm:w-[26rem] h-[min(540px,76dvh)] sm:h-[min(620px,82dvh)] bg-surface rounded-2xl elev-3 flex flex-col z-50 border border-line overflow-hidden"
    >
      {/* Header */}
      <div className="bg-action dark:bg-subtle text-white border-b-2 border-action dark:border-line p-3.5 flex justify-between items-center">
        <div className="flex items-center gap-2.5">
          <div className="w-9 h-9 rounded-xl bg-[#312A60] dark:bg-hover border border-[#4737C9] dark:border-line text-white dark:text-brand-text flex items-center justify-center">
            <Sparkles className="w-5 h-5" />
          </div>
          <div>
            <h3 className="font-extrabold text-sm leading-tight text-white">Omni Copilot</h3>
            <p className="text-caption font-semibold text-[#EDEDF8] dark:text-ink-soft tabular-nums">
              1-line answer · steps · {photoRemaining}/{DAILY_COPILOT_PHOTO_LIMIT} photos today
            </p>
          </div>
        </div>
        <button
          type="button"
          onClick={() => {
            if (abortControllerRef.current) {
              abortControllerRef.current.abort();
              abortControllerRef.current = null;
            }
            setIsOpen(false);
          }}
          className="min-w-[44px] min-h-[44px] rounded-xl bg-[#312A60] dark:bg-surface hover:bg-action-hover dark:hover:bg-hover border border-[#4737C9] dark:border-line flex items-center justify-center transition-colors cursor-pointer"
          aria-label="Close AI Copilot"
        >
          <X className="w-4 h-4" />
        </button>
      </div>

      {/* Mode & Hint-First Row */}
      <div className="flex items-center justify-between gap-2 px-2.5 py-2 bg-subtle border-b border-line">
        <div className="flex gap-1 overflow-x-auto">
          {MODES.map((m) => {
            const ModeIcon = m.Icon;
            return (
              <button
                key={m.id}
                type="button"
                onClick={() => handleModeChange(m.id)}
                className={`min-h-[36px] px-2.5 py-1 rounded-lg text-xs whitespace-nowrap flex items-center gap-1 transition-colors cursor-pointer border ${
                  mode === m.id
                    ? 'bg-action text-white border-action font-extrabold'
                    : 'bg-transparent border-transparent text-ink-soft hover:bg-surface dark:hover:bg-hover hover:border-line font-bold'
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
          className={`min-h-[36px] px-2.5 py-1 rounded-lg text-caption font-extrabold flex items-center gap-1 shrink-0 cursor-pointer border transition-colors ${
            hintFirst
              ? 'bg-[#FFF0C7] dark:bg-[#2F2107] border-[#E6B84D] dark:border-[#996B15] text-amber-800 dark:text-amber-300'
              : 'bg-surface border-line text-ink-soft hover:border-brand'
          }`}
        >
          <Lightbulb className="w-3.5 h-3.5" />
          <span>Hint</span>
        </button>
      </div>

      {/* Messages */}
      <div className="flex-1 overflow-y-auto p-3.5 space-y-3 bg-surface dark:bg-canvas">
        {messages.length === 0 && (
          <div className="text-center text-ink-soft mt-12 space-y-3 px-4">
            <div className="w-12 h-12 rounded-2xl bg-tint dark:bg-subtle text-brand-text flex items-center justify-center mx-auto border border-line">
              <Bot className="w-6 h-6" />
            </div>
            <p className="text-sm font-extrabold text-ink tabular-nums">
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
              className={`max-w-[90%] rounded-2xl px-3.5 py-2.5 text-xs sm:text-sm space-y-2 border ${
                msg.role === 'user'
                  ? 'bg-action text-white border-action'
                  : msg.role === 'error' || msg.role === 'unavailable'
                  ? 'bg-[#FFF0C7] dark:bg-[#2F2107] text-ink border-[#E6B84D] dark:border-[#996B15]'
                  : 'bg-subtle text-ink border-line'
              }`}
            >
              {msg.imageDataUrl && (
                <img
                  src={msg.imageDataUrl}
                  alt="Uploaded question"
                  className="max-h-36 rounded-lg object-contain bg-subtle border border-line"
                />
              )}

              {msg.role === 'assistant' ? (
                <div className="leading-relaxed">
                  <FormattedMathText text={String(msg.content || '')} />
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
                  className="min-h-[40px] inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-action hover:bg-action-hover dark:hover:bg-action-hover text-white border border-action text-xs font-extrabold cursor-pointer transition-colors"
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
                  className="min-h-[40px] inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-action hover:bg-action-hover dark:hover:bg-action-hover text-white border border-action text-xs font-extrabold cursor-pointer transition-colors"
                >
                  <RefreshCw className="w-3.5 h-3.5" />
                  <span>{msg.isAuthError ? 'Retry in Guest Mode' : 'Retry'}</span>
                </button>
              )}

              {msg.fallbackPracticeQuestions?.length > 0 && (
                <div className="pt-2 border-t-2 border-[#E6B84D] dark:border-[#996B15] space-y-1.5">
                  <p className="text-caption font-extrabold text-amber-800 dark:text-amber-300">
                    Practice on this topic:
                  </p>
                  {msg.fallbackPracticeQuestions.slice(0, 2).map((q) => (
                    <div
                      key={q.id}
                      className="p-2 rounded-lg bg-surface border border-line text-caption"
                    >
                      <FormattedMathText text={q.questionText} inline />
                    </div>
                  ))}
                </div>
              )}

              {msg.model && msg.role === 'assistant' && (
                <p className="text-caption font-semibold text-ink-soft pt-1.5 border-t border-line">
                  Model: {msg.model} · AI can be wrong
                </p>
              )}
            </div>
          </div>
        ))}
        {isLoading && (
          <div className="flex justify-start">
            <div className="bg-subtle border border-line rounded-2xl px-3.5 py-2.5 text-xs font-bold text-ink-soft">
              Solving...
            </div>
          </div>
        )}
        <div ref={messagesEndRef} />
      </div>

      {/* Input */}
      <div className="p-3 border-t border-line bg-surface space-y-2">
        {attachedImage && (
          <div className="flex items-center justify-between gap-2 px-2 py-1 rounded-xl bg-subtle border border-line">
            <div className="flex items-center gap-2 min-w-0">
              <img src={attachedImage.previewUrl} alt="Question preview" className="w-8 h-8 rounded object-cover border border-line" />
              <span className="text-caption font-bold truncate text-ink">{attachedImage.attachment.name || 'Question image'}</span>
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
            accept="image/png,image/jpeg,image/webp"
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
            className="min-w-[44px] min-h-[44px] rounded-xl border border-line bg-subtle text-ink-soft hover:text-brand-text hover:border-brand flex items-center justify-center shrink-0 cursor-pointer relative transition-colors"
            aria-label="Upload photo of a question"
          >
            <ImagePlus className="w-4 h-4" />
            <span className="absolute -top-1.5 -right-1.5 bg-action text-white border border-surface text-caption font-extrabold px-1.5 rounded-lg tabular-nums">
              {photoRemaining}
            </span>
          </button>
          <textarea
            aria-label="Ask Omni Copilot a question"
            value={input}
            onChange={(e) => setInput(e.target.value)}
            onKeyDown={handleKeyDown}
            placeholder={hintFirst ? 'Ask for a hint...' : 'Ask anything...'}
            rows={1}
            className="flex-1 min-h-[44px] resize-none border border-line rounded-xl px-3 py-2.5 text-xs sm:text-sm font-medium bg-subtle text-ink placeholder:text-ink-muted dark:placeholder:text-ink-muted focus:outline-none focus:border-brand"
            maxLength={4000}
          />
          <button
            type="button"
            onClick={() => sendMessage()}
            disabled={(!input.trim() && !attachedImage) || isLoading}
            className="min-w-[44px] min-h-[44px] rounded-xl bg-action hover:bg-action-hover dark:hover:bg-action-hover text-white border border-action flex items-center justify-center disabled:bg-tint dark:disabled:bg-subtle disabled:text-ink-muted disabled:border-line disabled:cursor-not-allowed shrink-0 cursor-pointer transition-colors"
            aria-label="Send message"
          >
            <ArrowUp className="w-4 h-4" />
          </button>
        </div>
      </div>
    </div>
  );
}
