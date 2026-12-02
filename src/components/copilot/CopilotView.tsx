import React, { useState, useEffect, useRef } from 'react';
import {
  Bot,
  Send,
  Sparkles,
  HelpCircle,
  BookOpen,
  Calculator,
  RotateCcw,
  Square,
  PanelRight,
  Info,
  ChevronRight,
  Target,
  Stethoscope,
  Code2,
  Brain,
  Sliders,
  Award,
  Layers,
  FileText,
  Bookmark,
  CheckCircle2,
  Trash2,
  Cpu,
  AlertTriangle,
  X,
  ImagePlus,
  Lightbulb,
  RefreshCw,
} from 'lucide-react';
import {
  CopilotMessage,
  CopilotConversation,
  CopilotMode,
  LearnerLevel,
  CopilotContextPayload,
  CopilotCitation,
  CopilotArtifact,
  CopilotImageAttachment,
} from '../../types/copilot';
import { UserProfile } from '../../types';
import { Button } from '../ui/Button';
import { ScreenSkeleton } from '../ui/Skeleton';
import { EmptyState } from '../ui/EmptyState';
import { CopilotClient } from '../../services/copilotClient';
import { AuthClient } from '../../services/authClient';
import { CopilotSidebar } from './CopilotSidebar';
import { CopilotMessageItem } from './CopilotMessageItem';
import { FormattedMathText } from '../common/FormattedMathText';
import {
  canUploadPhotoToday,
  DAILY_COPILOT_PHOTO_LIMIT,
  getTodayPhotoUploadsRemaining,
  prepareQuestionImage,
  recordPhotoUploadToday,
} from '../../utils/imageAttachment';
import {
  canConsumeGuestQuota,
  consumeGuestQuota,
  generateGuestDoubtReply,
  getGuestQuotaRemaining,
  GUEST_LIMITS,
  GUEST_QUOTA_UPDATED_EVENT,
} from '../../utils/guestMode';

interface CopilotViewProps {
  user: UserProfile;
  initialContext?: string;
  initialPrompt?: string;
  onNavigateToTab?: (tab: string) => void;
}

let localCopilotSeq = 0;
function nextLocalCopilotId(prefix: string): string {
  localCopilotSeq += 1;
  return `${prefix}-${Date.now()}-${localCopilotSeq}`;
}

export const CopilotView: React.FC<CopilotViewProps> = ({
  user,
  initialContext = '',
  initialPrompt = '',
  onNavigateToTab,
}) => {
  // Conversation List State
  const [conversations, setConversations] = useState<CopilotConversation[]>([]);
  const [activeConversationId, setActiveConversationId] = useState<string | null>(null);
  const [activeConversation, setActiveConversation] = useState<CopilotConversation | null>(null);
  const [messages, setMessages] = useState<CopilotMessage[]>([]);
  const [searchQuery, setSearchQuery] = useState<string>('');

  // Tab switcher state: 'chat' | 'history'
  const [copilotViewTab, setCopilotViewTab] = useState<'chat' | 'history'>('chat');

  // Mode, Model & Learner Configuration
  const [activeMode, setActiveMode] = useState<CopilotMode>('socratic_hint');
  const [learnerLevel, setLearnerLevel] = useState<LearnerLevel>('intermediate');
  const [selectedModel, setSelectedModel] = useState<string>('gemini-2.5-flash');
  const [hintFirst, setHintFirst] = useState<boolean>(false);

  // Loading & Error States
  const [isLoadingSession, setIsLoadingSession] = useState<boolean>(true);
  const [loadError, setLoadError] = useState<string | null>(null);

  // Interactive Context
  const [activeContextNote, setActiveContextNote] = useState<string>(initialContext);
  const [isContextDrawerOpen, setIsContextDrawerOpen] = useState<boolean>(false);
  const [isMobileSidebarOpen, setIsMobileSidebarOpen] = useState<boolean>(false);

  // Photo / Screenshot Attachment State
  const [attachedImage, setAttachedImage] = useState<{
    attachment: CopilotImageAttachment;
    previewUrl: string;
  } | null>(null);
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  // Input & Streaming States
  const [inputPrompt, setInputPrompt] = useState<string>(initialPrompt);
  const [isStreaming, setIsStreaming] = useState<boolean>(false);
  const [isReconnecting, setIsReconnecting] = useState<boolean>(false);
  const [streamingContent, setStreamingContent] = useState<string>('');
  const [streamingCitations, setStreamingCitations] = useState<CopilotCitation[]>([]);
  const [streamingArtifact, setStreamingArtifact] = useState<CopilotArtifact | undefined>();
  const [pendingConfirmAction, setPendingConfirmAction] = useState<'delete_all' | 'clear_chat' | null>(null);
  const [statusNotice, setStatusNotice] = useState<{ type: 'error' | 'info'; message: string } | null>(null);
  const [photoRemaining, setPhotoRemaining] = useState<number>(() => getTodayPhotoUploadsRemaining());
  const [guestDoubtsRemaining, setGuestDoubtsRemaining] = useState<number>(
    () => getGuestQuotaRemaining().doubtsRemaining
  );
  const [failedRetryPayload, setFailedRetryPayload] = useState<{
    prompt: string;
    hintFirst: boolean;
    revealFullSolution: boolean;
    hadImage: boolean;
    isAuthError: boolean;
  } | null>(null);

  const abortControllerRef = useRef<AbortController | null>(null);
  const messagesEndRef = useRef<HTMLDivElement | null>(null);
  const loadSeqRef = useRef<number>(0);

  // Load conversations on mount & sync photo/guest quotas
  useEffect(() => {
    void loadConversations();
    const syncQuotas = () => {
      setPhotoRemaining(getTodayPhotoUploadsRemaining());
      setGuestDoubtsRemaining(getGuestQuotaRemaining().doubtsRemaining);
    };
    syncQuotas();
    window.addEventListener(GUEST_QUOTA_UPDATED_EVENT, syncQuotas);
    window.addEventListener('learnco_photo_quota_updated', syncQuotas);
    window.addEventListener('focus', syncQuotas);
    return () => {
      loadSeqRef.current += 1;
      window.removeEventListener(GUEST_QUOTA_UPDATED_EVENT, syncQuotas);
      window.removeEventListener('learnco_photo_quota_updated', syncQuotas);
      window.removeEventListener('focus', syncQuotas);
    };
  }, []);

  // Update initialContext when prop changes
  useEffect(() => {
    if (initialContext) {
      setActiveContextNote(initialContext);
    }
  }, [initialContext]);

  // Update initialPrompt when prop changes
  useEffect(() => {
    if (initialPrompt) {
      setInputPrompt(initialPrompt);
    }
  }, [initialPrompt]);

  // Scroll to bottom on new messages or streaming
  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages, streamingContent, isStreaming]);

  const loadConversations = async () => {
    const reqSeq = ++loadSeqRef.current;
    setLoadError(null);
    try {
      const convs = await CopilotClient.listConversations();
      if (reqSeq !== loadSeqRef.current) return;

      const uniqueConvs = Array.from(new Map(convs.map((c) => [c.id, c])).values());
      setConversations(uniqueConvs);

      if (uniqueConvs.length > 0 && !activeConversationId) {
        await selectConversation(uniqueConvs[0].id);
      } else if (uniqueConvs.length === 0) {
        await handleNewConversation();
      }
    } catch (err) {
      if (reqSeq !== loadSeqRef.current) return;
      console.error('Failed to load conversations:', err);
      setLoadError('Could not load your doubt sessions. Please retry.');
    } finally {
      if (reqSeq === loadSeqRef.current) {
        setIsLoadingSession(false);
      }
    }
  };

  const selectConversation = async (convId: string) => {
    try {
      setActiveConversationId(convId);
      const data = await CopilotClient.getConversation(convId);
      if (data) {
        setActiveConversation(data.conversation);
        setMessages(data.messages);
        setActiveMode(data.conversation.mode || 'socratic_hint');
        setLearnerLevel(data.conversation.learnerLevel || 'intermediate');
      }
    } catch (err) {
      console.error('Failed to select conversation:', err);
      setLoadError('Failed to open that session.');
    }
  };

  const handleNewConversation = async () => {
    try {
      const newConv = await CopilotClient.createConversation({
        title: 'New Tutoring Session',
        mode: activeMode,
        learnerLevel: learnerLevel,
      });

      setConversations((prev) => [newConv, ...prev.filter((c) => c.id !== newConv.id)]);
      setActiveConversationId(newConv.id);
      setActiveConversation(newConv);

      // Seed initial welcome message for this fresh session
      setMessages([
        {
          id: nextLocalCopilotId('welcome'),
          conversationId: newConv.id,
          userId: user.id || 'guest',
          role: 'assistant',
          content: `Hello **${user.fullName.split(' ')[0]}**! Ask any doubt or upload a photo of a problem.\n\n**Answer:** Every response starts with a 1-line takeaway.\n**Step-by-step:** Then a clean numbered walkthrough tailored to **${learnerLevel.toUpperCase()}** level.\n**Check yourself:** And a quick check question — or turn on **Hint first** above if you want a clue before the full solution.`,
          mode: activeMode,
          timestamp: new Date().toISOString(),
        },
      ]);
    } catch (err) {
      console.error('Failed to create new conversation:', err);
    }
  };

  const handleDeleteConversation = async (convId: string) => {
    try {
      const success = await CopilotClient.deleteConversation(convId);
      if (success) {
        const remaining = conversations.filter((c) => c.id !== convId);
        setConversations(remaining);
        if (activeConversationId === convId) {
          if (remaining.length > 0) {
            selectConversation(remaining[0].id);
          } else {
            handleNewConversation();
          }
        }
      }
    } catch (err) {
      console.error('Failed to delete conversation:', err);
    }
  };

  const handleDeleteAllHistory = () => {
    setPendingConfirmAction('delete_all');
  };

  const confirmDeleteAllHistory = async () => {
    const success = await CopilotClient.deleteAllConversations();
    if (success) {
      setConversations([]);
      setActiveConversationId(null);
      setActiveConversation(null);
      setMessages([]);
      handleNewConversation();
      setStatusNotice({ type: 'info', message: 'All tutoring session history deleted.' });
    } else {
      setStatusNotice({ type: 'error', message: 'Failed to delete tutoring session history.' });
    }
    setPendingConfirmAction(null);
  };

  const handleExportHistory = async () => {
    const data = await CopilotClient.exportHistory();
    if (data) {
      const blob = new Blob([JSON.stringify(data, null, 2)], { type: 'application/json' });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `omni-copilot-history-${new Date().toISOString().split('T')[0]}.json`;
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);
      URL.revokeObjectURL(url);
      setStatusNotice({ type: 'info', message: 'Tutoring history exported as JSON.' });
    } else {
      setStatusNotice({ type: 'error', message: 'Failed to export history. Please sign in and try again.' });
    }
  };

  const handleRenameConversation = async (convId: string, newTitle: string) => {
    try {
      const updated = await CopilotClient.updateConversation(convId, { title: newTitle });
      if (updated) {
        setConversations((prev) =>
          prev.map((c) => (c.id === convId ? { ...c, title: newTitle } : c))
        );
        if (activeConversation?.id === convId) {
          setActiveConversation(updated);
        }
      }
    } catch (err) {
      console.error('Failed to rename conversation:', err);
    }
  };

  const handleTogglePin = async (convId: string, pinned: boolean) => {
    try {
      const updated = await CopilotClient.updateConversation(convId, { pinned });
      if (updated) {
        loadConversations();
      }
    } catch (err) {
      console.error('Failed to pin conversation:', err);
    }
  };

  const handleExportSingleSession = async (conv: CopilotConversation) => {
    try {
      const data = await CopilotClient.getConversation(conv.id);
      if (!data) return;
      let md = `# Omni Copilot Tutoring Session: ${data.conversation.title}\n\n`;
      md += `* **Date**: ${new Date(data.conversation.updatedAt).toLocaleDateString()}\n`;
      md += `* **Mode**: ${data.conversation.mode || 'socratic_hint'}\n`;
      md += `* **Learner Level**: ${data.conversation.learnerLevel || 'intermediate'}\n\n`;
      md += `---\n\n`;
      for (const m of data.messages) {
        md += `### ${m.role === 'user' ? user.fullName : 'Omni Copilot'} (${new Date(m.timestamp).toLocaleTimeString()})\n\n`;
        md += `${m.content}\n\n`;
        if (m.citations && m.citations.length > 0) {
          md += `*Citations*: ${m.citations.map((c) => c.title).join(', ')}\n\n`;
        }
        md += `---\n\n`;
      }
      const blob = new Blob([md], { type: 'text/markdown' });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `omni-session-${conv.title.toLowerCase().replace(/[^a-z0-9]/g, '_').slice(0, 30)}-${new Date().toISOString().split('T')[0]}.md`;
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);
      URL.revokeObjectURL(url);
    } catch (err) {
      console.error('Failed to export single session:', err);
    }
  };

  const handleClearConversation = () => {
    if (!activeConversationId) return;
    setPendingConfirmAction('clear_chat');
  };

  const confirmClearConversation = async () => {
    if (!activeConversationId) {
      setPendingConfirmAction(null);
      return;
    }
    await CopilotClient.clearConversation(activeConversationId);
    setMessages([]);
    setPendingConfirmAction(null);
    setStatusNotice({ type: 'info', message: 'Current session messages cleared.' });
  };

  const handleImageFileSelected = async (file?: File | null) => {
    if (!file) return;
    if (!canUploadPhotoToday()) {
      setStatusNotice({
        type: 'error',
        message: `Daily photo upload limit reached (${DAILY_COPILOT_PHOTO_LIMIT}/${DAILY_COPILOT_PHOTO_LIMIT} photos used today). You can keep asking text questions.`,
      });
      return;
    }
    try {
      const prepared = await prepareQuestionImage(file);
      setAttachedImage(prepared);
      setStatusNotice(null);
    } catch (err: any) {
      setStatusNotice({ type: 'error', message: err?.message || 'Could not attach that image.' });
    }
  };

  const handleSendMessage = async (
    customPrompt?: string,
    overrides?: {
      hintFirst?: boolean;
      revealFullSolution?: boolean;
      guestRetry?: boolean;
      skipUserEcho?: boolean;
      hadImage?: boolean;
    }
  ) => {
    const rawText = (customPrompt ?? inputPrompt).trim();
    const pendingImage = overrides?.skipUserEcho ? null : attachedImage;
    if ((!rawText && !pendingImage) || isStreaming) return;

    const textToSend = rawText || 'Solve and explain the question shown in this photo.';
    const useHintFirst = overrides?.hintFirst ?? hintFirst;
    const revealFullSolution = overrides?.revealFullSolution ?? false;
    const hadImage = Boolean(pendingImage || overrides?.hadImage);

    if (!overrides?.skipUserEcho) {
      if (!customPrompt) setInputPrompt('');
      setAttachedImage(null);
    }
    setStatusNotice(null);
    setFailedRetryPayload(null);

    if (pendingImage) {
      recordPhotoUploadToday();
      setPhotoRemaining(getTodayPhotoUploadsRemaining());
      try {
        window.dispatchEvent(new Event('learnco_photo_quota_updated'));
      } catch {}
    }

    // Ensure we have an active conversation
    let currentConvId = activeConversationId;
    if (!currentConvId) {
      try {
        const newConv = await CopilotClient.createConversation({
          title: textToSend.slice(0, 40),
          mode: activeMode,
          learnerLevel: learnerLevel,
        });
        currentConvId = newConv.id;
        setActiveConversationId(newConv.id);
        setActiveConversation(newConv);
        setConversations((prev) => [newConv, ...prev.filter((c) => c.id !== newConv.id)]);
      } catch {
        if (!customPrompt && !overrides?.skipUserEcho) setInputPrompt(rawText);
        if (pendingImage && !overrides?.skipUserEcho) setAttachedImage(pendingImage);
        setStatusNotice({ type: 'error', message: 'Could not start a conversation. Check your connection and try again.' });
        return;
      }
    }

    if (!overrides?.skipUserEcho) {
      const userMsg: CopilotMessage = {
        id: nextLocalCopilotId('usr'),
        conversationId: currentConvId,
        userId: user.id || 'guest',
        role: 'user',
        content: textToSend,
        mode: activeMode,
        imageDataUrl: pendingImage?.previewUrl,
        timestamp: new Date().toISOString(),
      };
      setMessages((prev) => [...prev, userMsg]);
    }

    // Retry-to-continue Guest Preview execution (up to 3 ephemeral doubts per session)
    if (overrides?.guestRetry) {
      if (!canConsumeGuestQuota('doubts', 1)) {
        setStatusNotice({
          type: 'error',
          message: `Guest doubt limit reached (${GUEST_LIMITS.doubts}/${GUEST_LIMITS.doubts} free doubts used). Sign in to unlock unlimited cloud AI & saved history.`,
        });
        return;
      }
      consumeGuestQuota('doubts', 1);
      setGuestDoubtsRemaining(getGuestQuotaRemaining().doubtsRemaining);
      const replyContent = generateGuestDoubtReply(textToSend, {
        mode: activeMode,
        hintFirst: useHintFirst,
        revealFullSolution,
        hasImage: hadImage,
      });
      const assistantMsg: CopilotMessage = {
        id: nextLocalCopilotId('ai-guest'),
        conversationId: currentConvId,
        userId: user.id || 'guest',
        role: 'assistant',
        content: replyContent,
        mode: activeMode,
        modelUsed: 'guest-preview (not saved)',
        hintOnly: useHintFirst && !revealFullSolution,
        timestamp: new Date().toISOString(),
      };
      setMessages((prev) => [...prev, assistantMsg]);
      return;
    }

    setIsStreaming(true);
    setIsReconnecting(false);
    setStreamingContent('');
    setStreamingCitations([]);
    setStreamingArtifact(undefined);

    const controller = new AbortController();
    abortControllerRef.current = controller;

    const contextPayload: CopilotContextPayload = {
      learnerLevel,
      studyContextNote: activeContextNote || undefined,
    };

    let accumulatedContent = '';
    const accumulatedCitations: CopilotCitation[] = [];
    let accumulatedArtifact: CopilotArtifact | undefined;

    try {
      await CopilotClient.streamMessage(
        {
          conversationId: currentConvId,
          prompt: textToSend,
          mode: activeMode,
          learnerLevel,
          context: contextPayload,
          selectedModel: selectedModel || undefined,
          hintFirst: useHintFirst,
          revealFullSolution,
          imageAttachment: pendingImage?.attachment,
        },
        {
          onToken: (token) => {
            setIsReconnecting(false);
            accumulatedContent += token;
            setStreamingContent(accumulatedContent);
          },
          onCitation: (cit) => {
            accumulatedCitations.push(cit);
            setStreamingCitations([...accumulatedCitations]);
          },
          onArtifact: (art) => {
            accumulatedArtifact = art;
            setStreamingArtifact(art);
          },
          onReconnecting: () => {
            setIsReconnecting(true);
          },
          onDone: (doneData) => {
            const assistantMsg: CopilotMessage = {
              id: doneData.messageId || nextLocalCopilotId('ai'),
              conversationId: doneData.conversationId || currentConvId!,
              userId: user.id || 'guest',
              role: 'assistant',
              content: accumulatedContent,
              mode: activeMode,
              modelUsed: doneData.modelUsed || selectedModel || 'gemini-2.5-flash',
              hintOnly: doneData.hintOnly,
              unavailableReason: doneData.unavailableReason,
              fallbackPracticeQuestions: doneData.fallbackPracticeQuestions,
              citations: accumulatedCitations,
              artifact: accumulatedArtifact,
              timestamp: new Date().toISOString(),
            };

            setMessages((prev) => [...prev, assistantMsg]);
            setIsStreaming(false);
            setIsReconnecting(false);
            setStreamingContent('');
            setStreamingCitations([]);
            setStreamingArtifact(undefined);

            if (AuthClient.hasSession()) {
              loadConversations();
            }
          },
          onError: (errMsg) => {
            setIsReconnecting(false);
            setIsStreaming(false);
            const isAuthErr = /401|auth|sign in/i.test(errMsg || '') || !AuthClient.hasSession();
            const left = getGuestQuotaRemaining().doubtsRemaining;
            const retryMsg = isAuthErr
              ? `Authentication required for cloud history and full Gemini AI. Press Retry to generate a Guest Preview answer (${left}/${GUEST_LIMITS.doubts} doubts left, nothing saved).`
              : errMsg || 'The response was interrupted. Tap Retry below to continue.';

            setFailedRetryPayload({
              prompt: textToSend,
              hintFirst: useHintFirst,
              revealFullSolution,
              hadImage,
              isAuthError: isAuthErr,
            });
            setStatusNotice({
              type: 'error',
              message: retryMsg,
            });
            setMessages((prev) => [
              ...prev,
              {
                id: nextLocalCopilotId('unavail'),
                conversationId: currentConvId!,
                userId: user.id || 'guest',
                role: 'assistant',
                content: retryMsg,
                mode: activeMode,
                modelUsed: 'unavailable',
                unavailableReason: 'MODEL_UNAVAILABLE',
                timestamp: new Date().toISOString(),
              },
            ]);
          },
        },
        controller.signal,
        { recoverOnDisconnect: true }
      );
    } catch (err: any) {
      if (err.name !== 'AbortError') {
        const isAuthErr = !AuthClient.hasSession();
        setFailedRetryPayload({
          prompt: textToSend,
          hintFirst: useHintFirst,
          revealFullSolution,
          hadImage,
          isAuthError: isAuthErr,
        });
        setStatusNotice({ type: 'error', message: 'The response could not be completed. Retry or check your connection.' });
      }
      setIsStreaming(false);
      setIsReconnecting(false);
    }
  };

  const handleRevealFullSolution = (hintMsg: CopilotMessage) => {
    const idx = messages.findIndex((m) => m.id === hintMsg.id);
    const precedingUser = idx > 0
      ? messages.slice(0, idx).reverse().find((m) => m.role === 'user')
      : [...messages].reverse().find((m) => m.role === 'user');
    const questionText = precedingUser?.content || 'the previous question';
    const isGuestPreview = Boolean(hintMsg.modelUsed?.includes('guest-preview') || !AuthClient.hasSession());
    handleSendMessage(
      `Provide the full Answer, Step-by-step explanation, and Check yourself for: ${questionText}`,
      { hintFirst: false, revealFullSolution: true, guestRetry: isGuestPreview }
    );
  };

  const handleRetryFromMessage = (failedMsg: CopilotMessage) => {
    const idx = messages.findIndex((m) => m.id === failedMsg.id);
    const precedingUser = idx > 0
      ? messages.slice(0, idx).reverse().find((m) => m.role === 'user')
      : [...messages].reverse().find((m) => m.role === 'user');
    if (precedingUser?.content) {
      const isAuthFallback = !AuthClient.hasSession() || /auth|401|guest/i.test(failedMsg.content);
      handleSendMessage(precedingUser.content, {
        hintFirst,
        guestRetry: isAuthFallback,
        skipUserEcho: true,
        hadImage: Boolean(precedingUser.imageDataUrl),
      });
    }
  };

  const handleRetryFailedBanner = () => {
    if (!failedRetryPayload) return;
    handleSendMessage(failedRetryPayload.prompt, {
      hintFirst: failedRetryPayload.hintFirst,
      revealFullSolution: failedRetryPayload.revealFullSolution,
      guestRetry: failedRetryPayload.isAuthError || !AuthClient.hasSession(),
      skipUserEcho: true,
      hadImage: failedRetryPayload.hadImage,
    });
  };

  const handleStopStreaming = () => {
    if (abortControllerRef.current) {
      abortControllerRef.current.abort();
      abortControllerRef.current = null;
      setIsStreaming(false);
      setIsReconnecting(false);
    }
  };

  const handleQuickPrompt = (prompt: string) => {
    handleSendMessage(prompt);
  };

  const suggestedPrompts = [
    'Why does SN2 inversion require backside nucleophilic attack?',
    'How do I test extrema when f\'(c) = 0 and f\'\'(c) = 0?',
    'Derive the learning rate stability threshold in gradient descent.',
    'Formulate a 5-question practice quiz on Multivariable Calculus.',
    'Analyze my past mistakes and diagnose root misconceptions.',
  ];

  return (
    <div className="max-w-7xl mx-auto h-[calc(100vh-7.5rem)] sm:h-[calc(100vh-6.5rem)] flex bg-[#FFFFFF] dark:bg-[#111114] rounded-2xl border-2 border-[#C8BFEB] dark:border-[#2C2C38] shadow-[0_3px_0_#DDD6FE] dark:shadow-[0_3px_0_#202028] overflow-hidden animate-in fade-in duration-200">
      {/* 1. Left Session Sidebar */}
      <CopilotSidebar
        conversations={conversations}
        activeConversationId={activeConversationId}
        onSelectConversation={selectConversation}
        onNewConversation={handleNewConversation}
        onDeleteConversation={handleDeleteConversation}
        onRenameConversation={handleRenameConversation}
        onTogglePin={handleTogglePin}
        learnerLevel={learnerLevel}
        onChangeLearnerLevel={(lvl) => {
          setLearnerLevel(lvl);
          if (activeConversationId) {
            CopilotClient.updateConversation(activeConversationId, { learnerLevel: lvl });
          }
        }}
        activeMode={activeMode}
        onChangeMode={(mode) => {
          setActiveMode(mode);
          if (activeConversationId) {
            CopilotClient.updateConversation(activeConversationId, { mode });
          }
        }}
        searchQuery={searchQuery}
        onSearchChange={(q) => {
          setSearchQuery(q);
          CopilotClient.listConversations(q).then(setConversations);
        }}
        isMobileOpen={isMobileSidebarOpen}
        onCloseMobile={() => setIsMobileSidebarOpen(false)}
        onDeleteAllHistory={handleDeleteAllHistory}
        onExportHistory={handleExportHistory}
      />

      {/* 2. Center Main Chat Canvas */}
      <div className="flex-1 flex flex-col h-full overflow-hidden bg-[#F7F5FF] dark:bg-[#09090B]">
        {/* Top Control Header */}
        <div className="min-h-[56px] px-3 sm:px-4 py-1.5 border-b-2 border-[#C8BFEB] dark:border-[#2C2C38] bg-[#FFFFFF] dark:bg-[#111114] flex items-center justify-between gap-2 sm:gap-3 shrink-0">
          <div className="flex items-center gap-2 sm:gap-3 min-w-0">
            {/* Mobile Sessions Toggle Button */}
            <button
              type="button"
              onClick={() => setIsMobileSidebarOpen(true)}
              className="md:hidden min-h-[44px] min-w-[44px] flex items-center justify-center rounded-xl bg-[#F7F5FF] dark:bg-[#18181F] text-[#6C5CE7] dark:text-[#CCFF00] border-2 border-[#C8BFEB] dark:border-[#2C2C38] shrink-0 cursor-pointer"
              title="Open Chat Sessions & Modes"
              aria-label="Open sessions"
            >
              <Layers className="w-4 h-4" />
            </button>

            {/* Sub-Tab Switcher: Live Tutoring Chat vs Session History */}
            <div className="flex items-center bg-[#F7F5FF] dark:bg-[#18181F] p-1 rounded-xl border-2 border-[#C8BFEB] dark:border-[#2C2C38]">
              <button
                type="button"
                onClick={() => setCopilotViewTab('chat')}
                className={`min-h-[38px] px-3 py-1.5 rounded-lg text-xs font-bold transition-colors flex items-center gap-1.5 cursor-pointer whitespace-nowrap ${
                  copilotViewTab === 'chat'
                    ? 'bg-[#6C5CE7] dark:bg-[#CCFF00] text-white dark:text-[#09090B]'
                    : 'text-[#48436E] dark:text-[#B8B8C6] hover:text-[#191536] dark:hover:text-[#FFFFFF]'
                }`}
              >
                <Bot className="w-3.5 h-3.5" />
                <span>Doubts</span>
              </button>
              <button
                type="button"
                onClick={() => setCopilotViewTab('history')}
                className={`min-h-[38px] px-3 py-1.5 rounded-lg text-xs font-bold transition-colors flex items-center gap-1.5 cursor-pointer whitespace-nowrap tabular-nums ${
                  copilotViewTab === 'history'
                    ? 'bg-[#6C5CE7] dark:bg-[#CCFF00] text-white dark:text-[#09090B]'
                    : 'text-[#48436E] dark:text-[#B8B8C6] hover:text-[#191536] dark:hover:text-[#FFFFFF]'
                }`}
              >
                <Bookmark className="w-3.5 h-3.5" />
                <span>History ({conversations.length})</span>
              </button>
            </div>

            <div className="hidden sm:flex items-center gap-1.5 min-w-0">
              <h2 className="text-xs sm:text-sm font-bold text-[#191536] dark:text-[#FFFFFF] truncate">
                {activeConversation?.title || 'Ask a Doubt'}
              </h2>
            </div>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            {/* Model Selector Dropdown */}
            <div className="flex items-center gap-1 bg-[#F7F5FF] dark:bg-[#18181F] px-2 py-1 rounded-xl border-2 border-[#C8BFEB] dark:border-[#2C2C38] min-h-[44px]">
              <Cpu className="w-3.5 h-3.5 text-[#48436E] dark:text-[#B8B8C6] ml-1 shrink-0" />
              <select
                value={selectedModel}
                onChange={(e) => setSelectedModel(e.target.value)}
                aria-label="Select AI model"
                className="bg-transparent text-xs font-semibold text-[#191536] dark:text-[#FFFFFF] outline-hidden pr-2 cursor-pointer"
              >
                <option value="gemini-2.5-flash" className="dark:bg-[#18181F]">Gemini 2.5 Flash (Recommended)</option>
                <option value="gemini-2.5-pro" className="dark:bg-[#18181F]">Gemini 2.5 Pro (Deep Reasoning)</option>
                <option value="gemini-flash-latest" className="dark:bg-[#18181F]">Gemini Flash Latest</option>
                <option value="gemini-2.5-flash-lite" className="dark:bg-[#18181F]">Gemini 2.5 Flash-Lite</option>
              </select>
            </div>

            {/* Clear Messages */}
            <button
              type="button"
              onClick={handleClearConversation}
              title="Clear message history in active session"
              aria-label="Clear conversation"
              className="min-h-[44px] min-w-[44px] flex items-center justify-center rounded-xl text-[#48436E] dark:text-[#B8B8C6] hover:text-rose-600 dark:hover:text-rose-400 hover:bg-[#FFE0E2] dark:hover:bg-[#361116] transition-colors cursor-pointer"
            >
              <Trash2 className="w-4 h-4" />
            </button>

            {/* Context Drawer Toggle */}
            <button
              type="button"
              onClick={() => setIsContextDrawerOpen((prev) => !prev)}
              aria-label="Toggle study context"
              className={`min-h-[44px] min-w-[44px] flex items-center justify-center rounded-xl border-2 transition-colors cursor-pointer ${
                isContextDrawerOpen
                  ? 'bg-[#ECE8FF] dark:bg-[#1E1E26] border-[#6C5CE7] dark:border-[#CCFF00] text-[#6C5CE7] dark:text-[#CCFF00]'
                  : 'border-transparent text-[#48436E] dark:text-[#B8B8C6] hover:bg-[#F7F5FF] dark:hover:bg-[#18181F]'
              }`}
              title="Toggle Study Context & Knowledge Matrix"
            >
              <PanelRight className="w-4 h-4" />
            </button>
          </div>
        </div>

        {/* Inline Status Notice Banner */}
        {statusNotice && (
          <div
            role={statusNotice.type === 'error' ? 'alert' : 'status'}
            className={`px-4 py-2.5 border-b-2 flex flex-wrap items-center justify-between gap-2 text-xs shrink-0 ${
              statusNotice.type === 'error'
                ? 'bg-[#FFE0E2] dark:bg-[#361116] border-[#E86D72] dark:border-[#8F2833] text-rose-800 dark:text-rose-300'
                : 'bg-[#DDF7ED] dark:bg-[#0D2E23] border-[#34B88A] dark:border-[#1E6F54] text-emerald-800 dark:text-emerald-300'
            }`}
          >
            <div className="flex items-center gap-2 min-w-0 flex-1">
              {statusNotice.type === 'error' ? (
                <AlertTriangle className="w-4 h-4 shrink-0" />
              ) : (
                <CheckCircle2 className="w-4 h-4 shrink-0" />
              )}
              <span className="font-medium">{statusNotice.message}</span>
            </div>
            <div className="flex items-center gap-2 shrink-0">
              {statusNotice.type === 'error' && failedRetryPayload && (
                <button
                  type="button"
                  onClick={handleRetryFailedBanner}
                  className="px-3 py-1.5 rounded-lg bg-[#6C5CE7] dark:bg-[#CCFF00] text-white dark:text-[#09090B] font-bold text-[11px] flex items-center gap-1 cursor-pointer"
                >
                  <RefreshCw className="w-3 h-3" />
                  <span>{failedRetryPayload.isAuthError ? 'Retry in Guest Mode' : 'Retry'}</span>
                </button>
              )}
              <button
                onClick={() => setStatusNotice(null)}
                className="p-1 rounded-lg hover:bg-[#ECE8FF] dark:hover:bg-[#2C2C38] shrink-0 cursor-pointer"
                aria-label="Dismiss notice"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            </div>
          </div>
        )}

        {/* Active Study Context Banner if present */}
        {activeContextNote && (
          <div className="px-4 py-2 bg-[#ECE8FF] dark:bg-[#1E1E26] border-b-2 border-[#C8BFEB] dark:border-[#2C2C38] flex items-center justify-between text-xs text-[#191536] dark:text-[#FFFFFF] shrink-0">
            <div className="flex items-center gap-2 truncate">
              <Info className="w-4 h-4 text-[#6C5CE7] dark:text-[#CCFF00] shrink-0" />
              <span className="font-semibold">Active Context:</span>
              <span className="truncate text-[#48436E] dark:text-[#B8B8C6]">{activeContextNote}</span>
            </div>
            <button
              onClick={() => setActiveContextNote('')}
              className="text-[11px] text-[#6C5CE7] dark:text-[#CCFF00] hover:underline shrink-0 ml-2 font-bold cursor-pointer"
            >
              Clear Context
            </button>
          </div>
        )}

        {/* Content Canvas: Chat Tab vs History Tab */}
        {copilotViewTab === 'history' ? (
          <div className="flex-1 overflow-y-auto p-4 sm:p-6 space-y-6">
            {/* History Control Card */}
            <div className="p-4 sm:p-6 rounded-2xl bg-[#FFFFFF] dark:bg-[#111114] border-2 border-[#C8BFEB] dark:border-[#2C2C38] shadow-[0_3px_0_#DDD6FE] dark:shadow-[0_3px_0_#202028] space-y-4">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                <div>
                  <h3 className="text-base sm:text-lg font-extrabold text-[#191536] dark:text-[#FFFFFF] flex items-center gap-2">
                    <Bookmark className="w-5 h-5 text-[#6C5CE7] dark:text-[#CCFF00]" />
                    <span>Tutoring Session History & Saved Archives</span>
                  </h3>
                  <p className="text-xs font-medium text-[#48436E] dark:text-[#B8B8C6] mt-1">
                    Review past Socratic dialogues, save and export complete transcripts, or purge history.
                  </p>
                </div>
                <div className="flex flex-wrap items-center gap-2">
                  <button
                    onClick={handleExportHistory}
                    disabled={conversations.length === 0}
                    className="min-h-[44px] px-3.5 py-2 rounded-xl bg-[#F7F5FF] dark:bg-[#18181F] hover:bg-[#ECE8FF] dark:hover:bg-[#1E1E26] border-2 border-[#C8BFEB] dark:border-[#2C2C38] text-[#6C5CE7] dark:text-[#C5BAFF] text-xs font-extrabold flex items-center gap-1.5 transition-colors cursor-pointer disabled:bg-[#ECE8FF] dark:disabled:bg-[#18181F] disabled:text-[#5F5A88] dark:disabled:text-[#9494A3] disabled:border-[#C8BFEB] dark:disabled:border-[#2C2C38] disabled:cursor-not-allowed"
                    title="Save & Download All History as JSON"
                  >
                    <FileText className="w-4 h-4" />
                    <span>Save All History</span>
                  </button>
                  <button
                    onClick={handleDeleteAllHistory}
                    disabled={conversations.length === 0}
                    className="min-h-[44px] px-3.5 py-2 rounded-xl bg-[#FFE0E2] dark:bg-[#361116] hover:bg-[#FECDD3] dark:hover:bg-[#4A171E] border-2 border-[#E86D72] dark:border-[#8F2833] text-rose-800 dark:text-rose-300 text-xs font-extrabold flex items-center gap-1.5 transition-colors cursor-pointer disabled:bg-[#ECE8FF] dark:disabled:bg-[#18181F] disabled:text-[#5F5A88] dark:disabled:text-[#9494A3] disabled:border-[#C8BFEB] dark:disabled:border-[#2C2C38] disabled:cursor-not-allowed"
                    title="Permanently Delete All History"
                  >
                    <Trash2 className="w-4 h-4" />
                    <span>Delete All History</span>
                  </button>
                </div>
              </div>

              {/* Search History Filter */}
              <div className="relative">
                <input
                  type="text"
                  value={searchQuery}
                  onChange={(e) => {
                    setSearchQuery(e.target.value);
                    CopilotClient.listConversations(e.target.value).then(setConversations);
                  }}
                  placeholder="Filter saved sessions by title or keyword..."
                  className="w-full min-h-[44px] px-3.5 py-2.5 rounded-xl bg-[#F7F5FF] dark:bg-[#18181F] border-2 border-[#C8BFEB] dark:border-[#2C2C38] text-xs font-bold text-[#191536] dark:text-[#FFFFFF] placeholder:text-[#5F5A88] dark:placeholder:text-[#9494A3] focus:outline-none focus:border-[#6C5CE7] dark:focus:border-[#CCFF00]"
                />
              </div>
            </div>

            {/* Conversations Grid List */}
            {conversations.length === 0 ? (
              <EmptyState
                icon={<BookOpen className="w-6 h-6" />}
                title="No tutoring sessions yet"
                description="Ask your first STEM doubt to build a saved revision log."
                actionLabel="Start new doubt session"
                onAction={() => {
                  handleNewConversation();
                  setCopilotViewTab('chat');
                }}
              />
            ) : (
              <div className="grid grid-cols-1 md:grid-cols-2 gap-3.5">
                {conversations.map((conv) => (
                  <div
                    key={conv.id}
                    className={`p-4 rounded-2xl border-2 transition-colors space-y-3 ${
                      activeConversationId === conv.id
                        ? 'bg-[#ECE8FF] dark:bg-[#1E1E26] border-[#6C5CE7] dark:border-[#CCFF00] shadow-[0_3px_0_#DDD6FE] dark:shadow-[0_3px_0_#202028]'
                        : 'bg-[#FFFFFF] dark:bg-[#111114] border-[#C8BFEB] dark:border-[#2C2C38] hover:border-[#6C5CE7] dark:hover:border-[#CCFF00] shadow-[0_3px_0_#DDD6FE] dark:shadow-[0_3px_0_#202028]'
                    }`}
                  >
                    <div className="flex items-start justify-between gap-2">
                      <div className="space-y-1 min-w-0">
                        <h4 className="text-xs sm:text-sm font-extrabold text-[#191536] dark:text-[#FFFFFF] truncate">
                          {conv.title}
                        </h4>
                        <div className="flex flex-wrap items-center gap-2 text-[10px] font-semibold text-[#48436E] dark:text-[#B8B8C6] tabular-nums">
                          <span>{new Date(conv.updatedAt).toLocaleDateString()}</span>
                          <span>•</span>
                          <span className="capitalize text-[#6C5CE7] dark:text-[#A594FF] font-bold">
                            {conv.mode ? conv.mode.replace('_', ' ') : 'Socratic'}
                          </span>
                          <span>•</span>
                          <span className="uppercase text-[#6C5CE7] dark:text-[#CCFF00] font-bold">
                            {conv.learnerLevel || 'Intermediate'}
                          </span>
                        </div>
                      </div>
                    </div>

                    <div className="flex items-center justify-between pt-2.5 border-t-2 border-[#ECE8FF] dark:border-[#2C2C38] text-xs gap-2">
                      <button
                        onClick={() => {
                          selectConversation(conv.id);
                          setCopilotViewTab('chat');
                        }}
                        className="min-h-[40px] px-3 py-1.5 rounded-lg bg-[#6C5CE7] hover:bg-[#5B4BC4] dark:bg-[#CCFF00] dark:hover:bg-[#B8E600] text-white dark:text-[#09090B] border-2 border-[#4737C9] dark:border-[#99BF00] font-extrabold text-xs cursor-pointer flex items-center gap-1 transition-colors"
                      >
                        <span>Open in Chat</span>
                        <ChevronRight className="w-3.5 h-3.5" />
                      </button>

                      <div className="flex items-center gap-1">
                        <button
                          onClick={() => handleExportSingleSession(conv)}
                          className="min-h-[40px] px-2.5 py-1 rounded-lg border-2 border-transparent hover:border-[#C8BFEB] dark:hover:border-[#2C2C38] text-[#48436E] dark:text-[#D4D2E8] hover:text-[#6C5CE7] dark:hover:text-[#CCFF00] hover:bg-[#F7F5FF] dark:hover:bg-[#18181F] text-[11px] font-bold flex items-center gap-1 transition-colors cursor-pointer"
                          title="Save this session transcript as Markdown"
                        >
                          <FileText className="w-3.5 h-3.5" />
                          <span>Save Markdown</span>
                        </button>
                        <button
                          onClick={() => handleDeleteConversation(conv.id)}
                          className="min-h-[40px] min-w-[40px] flex items-center justify-center rounded-lg border-2 border-transparent hover:border-[#E86D72] dark:hover:border-[#8F2833] text-[#48436E] dark:text-[#B8B8C6] hover:text-rose-700 dark:hover:text-rose-300 hover:bg-[#FFE0E2] dark:hover:bg-[#361116] transition-colors cursor-pointer"
                          title="Delete this session"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        ) : (
          /* Live Chat Canvas */
          <>
            {/* Conversation Message Stream */}
            <div className="flex-1 overflow-y-auto p-4 sm:p-6 space-y-4">
              {isLoadingSession ? (
                <ScreenSkeleton rows={4} />
              ) : loadError ? (
                <EmptyState
                  icon={<AlertTriangle className="w-6 h-6" />}
                  title="Could not load doubts"
                  description={loadError}
                  action={
                    <Button variant="primary" onClick={loadConversations} leftIcon={<RefreshCw className="w-4 h-4" />}>
                      Retry
                    </Button>
                  }
                />
              ) : messages.length === 0 ? (
                <EmptyState
                  icon={<Bot className="w-6 h-6" />}
                  title="Ask your first doubt"
                  description="Type a question or upload a photo of a problem. You'll get a 1-line answer, step-by-step reasoning, and a quick check."
                />
              ) : (
                messages.map((msg) => (
                  <CopilotMessageItem
                    key={msg.id}
                    message={msg}
                    userFullName={user.fullName}
                    onQuickAction={handleQuickPrompt}
                    onRevealFullSolution={handleRevealFullSolution}
                    onRetryUnavailable={handleRetryFromMessage}
                    onRegenerate={() => {
                      const lastUserMsg = [...messages].reverse().find((m) => m.role === 'user');
                      if (lastUserMsg) {
                        handleSendMessage(lastUserMsg.content);
                      }
                    }}
                    onNavigateToCreator={() => {
                      if (onNavigateToTab) {
                        onNavigateToTab('create');
                      }
                    }}
                  />
                ))
              )}

              {/* Active Live Streaming Item */}
              {isStreaming && (
                <div className="flex gap-3 max-w-4xl mr-auto animate-in fade-in">
                  <div className="w-8 h-8 rounded-xl bg-[#6C5CE7] border-2 border-[#4737C9] text-white flex items-center justify-center font-extrabold text-xs shrink-0 mt-0.5">
                    <Sparkles className="w-4 h-4 animate-spin" />
                  </div>
                  <div className="space-y-2 flex-1 max-w-[92%]">
                    <div className="flex items-center justify-between text-[11px] text-[#6C5CE7] dark:text-[#CCFF00] font-bold px-1">
                      <span>
                        {isReconnecting
                          ? 'Connection dropped — recovering response...'
                          : hintFirst
                          ? 'Preparing targeted hint...'
                          : 'Solving step-by-step...'}
                      </span>
                      <button
                        type="button"
                        onClick={handleStopStreaming}
                        className="min-h-[36px] flex items-center gap-1 px-2.5 py-1 rounded-lg bg-[#FFE0E2] dark:bg-[#361116] border-2 border-[#E86D72] dark:border-[#8F2833] text-rose-800 dark:text-rose-300 text-[11px] font-extrabold hover:bg-[#FECDD3] dark:hover:bg-[#4A171E] cursor-pointer transition-colors"
                      >
                        <Square className="w-3 h-3 fill-current" />
                        <span>Stop</span>
                      </button>
                    </div>

                    <div className="p-4 rounded-2xl bg-[#FFFFFF] dark:bg-[#18181F] text-[#191536] dark:text-[#FFFFFF] rounded-tl-xs border-2 border-[#C8BFEB] dark:border-[#2C2C38]">
                      {streamingContent ? (
                        <div className="prose prose-sm dark:prose-invert max-w-none text-xs sm:text-sm space-y-2 whitespace-pre-wrap leading-relaxed">
                          <FormattedMathText text={streamingContent} preferNormalText />
                        </div>
                      ) : (
                        <ScreenSkeleton rows={2} />
                      )}
                    </div>
                  </div>
                </div>
              )}

              <div ref={messagesEndRef} />
            </div>

            {/* Study Controls Bar: Hint-first toggle + Quick Prompts */}
            <div className="px-4 pb-2 flex items-center gap-2 overflow-x-auto shrink-0 scrollbar-none">
              <button
                type="button"
                aria-pressed={hintFirst}
                onClick={() => setHintFirst((prev) => !prev)}
                className={`min-h-[44px] px-3 py-1.5 rounded-xl border-2 text-xs font-extrabold whitespace-nowrap transition-colors shrink-0 cursor-pointer flex items-center gap-1.5 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#6C5CE7] dark:focus-visible:ring-[#CCFF00] ${
                  hintFirst
                    ? 'bg-[#FFF0C7] dark:bg-[#2F2107] border-[#E6B84D] dark:border-[#996B15] text-amber-800 dark:text-amber-300'
                    : 'bg-[#FFFFFF] dark:bg-[#18181F] border-[#C8BFEB] dark:border-[#2C2C38] text-[#191536] dark:text-[#FFFFFF] hover:border-[#6C5CE7] dark:hover:border-[#CCFF00]'
                }`}
              >
                <Lightbulb className="w-3.5 h-3.5" />
                <span>Hint first: {hintFirst ? 'ON' : 'OFF'}</span>
              </button>
              <button
                type="button"
                onClick={() => setInputPrompt('Why does SN2 inversion require backside nucleophilic attack?')}
                className="min-h-[44px] px-3 py-1.5 rounded-xl bg-[#ECE8FF] dark:bg-[#18181F] hover:bg-[#DDD6FE] dark:hover:bg-[#1E1E26] border-2 border-[#C8BFEB] dark:border-[#2C2C38] text-[#5B4BC4] dark:text-[#C2BAFF] text-xs font-bold whitespace-nowrap transition-colors shrink-0 cursor-pointer"
              >
                SN2 inversion
              </button>
              <button
                type="button"
                onClick={() => setInputPrompt('Check extrema when f\'(c) = 0 and f\'\'(c) = 0.')}
                className="min-h-[44px] px-3 py-1.5 rounded-xl bg-[#ECE8FF] dark:bg-[#18181F] hover:bg-[#DDD6FE] dark:hover:bg-[#1E1E26] border-2 border-[#C8BFEB] dark:border-[#2C2C38] text-[#5B4BC4] dark:text-[#C2BAFF] text-xs font-bold whitespace-nowrap transition-colors shrink-0 cursor-pointer"
              >
                Extrema test
              </button>
              <button
                type="button"
                onClick={() => setInputPrompt('Derive the gradient descent step-size limit.')}
                className="min-h-[44px] px-3 py-1.5 rounded-xl bg-[#ECE8FF] dark:bg-[#18181F] hover:bg-[#DDD6FE] dark:hover:bg-[#1E1E26] border-2 border-[#C8BFEB] dark:border-[#2C2C38] text-[#5B4BC4] dark:text-[#C2BAFF] text-xs font-bold whitespace-nowrap transition-colors shrink-0 cursor-pointer"
              >
                Gradient descent
              </button>
            </div>

            {/* Bottom Input Prompt Bar */}
            <div className="p-3 sm:p-4 bg-[#FFFFFF] dark:bg-[#111114] border-t-2 border-[#C8BFEB] dark:border-[#2C2C38] shrink-0 space-y-2">
              {attachedImage && (
                <div className="flex items-center gap-3 p-2 rounded-xl bg-[#F7F5FF] dark:bg-[#18181F] border-2 border-[#C8BFEB] dark:border-[#2C2C38]">
                  <img
                    src={attachedImage.previewUrl}
                    alt="Question preview"
                    className="w-12 h-12 rounded-lg object-cover border-2 border-[#C8BFEB] dark:border-[#2C2C38]"
                  />
                  <div className="flex-1 min-w-0">
                    <p className="text-xs font-bold text-[#191536] dark:text-[#FFFFFF] truncate">
                      {attachedImage.attachment.name || 'Question photo attached'}
                    </p>
                    <p className="text-[11px] font-medium text-[#48436E] dark:text-[#B8B8C6] tabular-nums">
                      Ready to analyze ({photoRemaining}/{DAILY_COPILOT_PHOTO_LIMIT} photos remaining today)
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => setAttachedImage(null)}
                    aria-label="Remove attached photo"
                    className="min-h-[44px] min-w-[44px] flex items-center justify-center rounded-xl text-rose-700 dark:text-rose-300 hover:bg-[#FFE0E2] dark:hover:bg-[#361116] cursor-pointer"
                  >
                    <X className="w-4 h-4" />
                  </button>
                </div>
              )}

              <form
                onSubmit={(e) => {
                  e.preventDefault();
                  handleSendMessage();
                }}
                className="relative flex items-center gap-1.5 bg-[#F7F5FF] dark:bg-[#18181F] rounded-2xl border-2 border-[#C8BFEB] dark:border-[#2C2C38] focus-within:border-[#6C5CE7] dark:focus-within:border-[#CCFF00] transition-colors p-1.5"
              >
                <input
                  ref={fileInputRef}
                  type="file"
                  accept="image/*"
                  className="hidden"
                  onChange={(e) => {
                    const file = e.target.files?.[0];
                    handleImageFileSelected(file);
                    e.target.value = '';
                  }}
                />
                <button
                  type="button"
                  onClick={() => fileInputRef.current?.click()}
                  title={`Attach photo or screenshot (${photoRemaining}/${DAILY_COPILOT_PHOTO_LIMIT} left today)`}
                  aria-label="Upload photo of a question"
                  className="min-h-[44px] min-w-[44px] relative flex items-center justify-center rounded-xl text-[#48436E] dark:text-[#B8B8C6] hover:text-[#6C5CE7] dark:hover:text-[#CCFF00] hover:bg-[#FFFFFF] dark:hover:bg-[#111114] border-2 border-transparent hover:border-[#C8BFEB] dark:hover:border-[#2C2C38] transition-colors shrink-0 cursor-pointer"
                >
                  <ImagePlus className="w-5 h-5" />
                  <span className="absolute -top-1 -right-1 bg-[#6C5CE7] dark:bg-[#CCFF00] text-white dark:text-[#09090B] border-2 border-[#FFFFFF] dark:border-[#111114] text-[9px] font-extrabold px-1.5 rounded-lg tabular-nums">
                    {photoRemaining}
                  </span>
                </button>

                <textarea
                  rows={1}
                  value={inputPrompt}
                  onChange={(e) => setInputPrompt(e.target.value)}
                  onPaste={(e) => {
                    const items = Array.from(e.clipboardData?.items || []);
                    const imgItem = items.find((item) => item.type.startsWith('image/'));
                    if (imgItem) {
                      const file = imgItem.getAsFile();
                      if (file) {
                        e.preventDefault();
                        handleImageFileSelected(file);
                      }
                    }
                  }}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter' && !e.shiftKey) {
                      e.preventDefault();
                      handleSendMessage();
                    }
                  }}
                  placeholder={
                    hintFirst
                      ? 'Ask a doubt or paste a screenshot (Hint-First ON)...'
                      : 'Ask a doubt, type an equation, or paste a screenshot...'
                  }
                  className="flex-1 bg-transparent px-2 py-2.5 text-xs sm:text-sm font-medium text-[#191536] dark:text-[#FFFFFF] placeholder:text-[#5F5A88] dark:placeholder:text-[#9494A3] focus:outline-none resize-none max-h-32"
                />

                <div className="flex items-center gap-1.5 pr-1 shrink-0">
                  {isStreaming ? (
                    <button
                      type="button"
                      onClick={handleStopStreaming}
                      className="min-h-[44px] px-3 rounded-xl bg-rose-600 hover:bg-rose-700 border-2 border-rose-800 text-white text-xs font-extrabold flex items-center gap-1 cursor-pointer transition-colors"
                    >
                      <Square className="w-3.5 h-3.5 fill-white" />
                      <span className="hidden sm:inline">Stop</span>
                    </button>
                  ) : (
                    <Button
                      type="submit"
                      variant="primary"
                      size="sm"
                      className="min-h-[44px]"
                      disabled={!inputPrompt.trim() && !attachedImage}
                      leftIcon={<Send className="w-3.5 h-3.5" />}
                    >
                      Ask
                    </Button>
                  )}
                </div>
              </form>

              <div className="flex items-center justify-between text-[11px] font-medium text-[#48436E] dark:text-[#B8B8C6] px-1 tabular-nums">
                <span>
                  Model: {selectedModel} · Photos left today: {photoRemaining}/{DAILY_COPILOT_PHOTO_LIMIT}
                  {!AuthClient.hasSession() ? ` · Guest doubts left: ${guestDoubtsRemaining}/${GUEST_LIMITS.doubts}` : ''}
                </span>
                <span className="hidden sm:inline font-mono text-[10px]">Paste screenshot or Shift+Enter</span>
              </div>
            </div>
          </>
        )}
      </div>

      {/* 3. Right Context Drawer */}
      {isContextDrawerOpen && (
        <aside className="w-80 border-l-2 border-[#C8BFEB] dark:border-[#2C2C38] bg-[#FFFFFF] dark:bg-[#111114] p-4 overflow-y-auto space-y-4 shrink-0 animate-in slide-in-from-right-4 duration-200">
          <div className="flex items-center justify-between pb-2.5 border-b-2 border-[#ECE8FF] dark:border-[#2C2C38]">
            <div className="flex items-center gap-1.5 text-xs font-extrabold text-[#191536] dark:text-[#FFFFFF] uppercase tracking-wider">
              <Brain className="w-4 h-4 text-[#6C5CE7] dark:text-[#CCFF00]" />
              <span>Learner Matrix & Context</span>
            </div>
            <button
              onClick={() => setIsContextDrawerOpen(false)}
              className="text-xs font-bold text-[#48436E] dark:text-[#B8B8C6] hover:text-[#191536] dark:hover:text-[#FFFFFF] cursor-pointer"
            >
              Close
            </button>
          </div>

          {/* User Gamification Card */}
          <div className="p-3 rounded-xl bg-[#F7F5FF] dark:bg-[#18181F] border-2 border-[#C8BFEB] dark:border-[#2C2C38] space-y-2">
            <span className="text-[10px] font-extrabold text-[#48436E] dark:text-[#B8B8C6] uppercase tracking-wider block">
              Active Scholar Profile
            </span>
            <div className="flex items-center justify-between gap-2 text-xs font-bold text-[#191536] dark:text-[#FFFFFF]">
              <span className="truncate">{user.fullName}</span>
              <span className="px-2 py-0.5 rounded-lg bg-[#ECE8FF] dark:bg-[#111114] text-[#6C5CE7] dark:text-[#CCFF00] font-extrabold border-2 border-[#C8BFEB] dark:border-[#2C2C38] tabular-nums whitespace-nowrap">
                Level {user.level} ({user.xp} XP)
              </span>
            </div>
            <div className="flex items-center justify-between text-[11px] font-semibold text-[#48436E] dark:text-[#B8B8C6] tabular-nums">
              <span>Streak: {user.currentStreak} Days</span>
              <span>Quota: {user.dailyQuestionsSolvedToday}/{user.dailyAllowanceLimit}</span>
            </div>
          </div>

          {/* Active Target Exam */}
          <div className="p-3 rounded-xl bg-[#ECE8FF] dark:bg-[#18181F] border-2 border-[#C8BFEB] dark:border-[#2C2C38] space-y-1 text-xs">
            <div className="flex items-center gap-1.5 font-extrabold text-[#191536] dark:text-[#FFFFFF] text-[11px]">
              <Target className="w-3.5 h-3.5 text-[#6C5CE7] dark:text-[#CCFF00]" />
              <span>Target Benchmark</span>
            </div>
            <p className="text-[#48436E] dark:text-[#B8B8C6] text-[11px] font-medium">
              {user.targetExam || 'Advanced STEM Olympiad'}
            </p>
          </div>

          {/* Quick RAG Search Tool */}
          <div className="space-y-2">
            <span className="text-[10px] font-extrabold text-[#48436E] dark:text-[#B8B8C6] uppercase tracking-wider block">
              Creator Studio Notebook
            </span>
            <div className="p-3 rounded-xl bg-[#F7F5FF] dark:bg-[#18181F] border-2 border-[#C8BFEB] dark:border-[#2C2C38] text-xs space-y-2.5">
              <p className="text-[11px] font-medium text-[#48436E] dark:text-[#B8B8C6]">
                Copilot automatically retrieves relevant notes, flashcards, and derivations from your Creator Studio during conversations.
              </p>
              <button
                onClick={() => onNavigateToTab && onNavigateToTab('create')}
                className="w-full min-h-[40px] flex items-center justify-center gap-1 py-1.5 rounded-lg bg-[#6C5CE7] hover:bg-[#5B4BC4] dark:bg-[#CCFF00] dark:hover:bg-[#B8E600] text-white dark:text-[#09090B] border-2 border-[#4737C9] dark:border-[#99BF00] text-[11px] font-extrabold cursor-pointer transition-colors"
              >
                <span>Open Creator Studio</span>
                <ChevronRight className="w-3 h-3" />
              </button>
            </div>
          </div>
        </aside>
      )}
      {/* In-App Confirmation Modal */}
      {pendingConfirmAction && (
        <div className="fixed inset-0 z-50 bg-[#16132A] dark:bg-[#050507] flex items-center justify-center p-4 animate-in fade-in duration-150">
          <div className="w-full max-w-sm rounded-2xl bg-[#FFFFFF] dark:bg-[#111114] border-2 border-[#C8BFEB] dark:border-[#2C2C38] shadow-[0_6px_0_#C4B9EE] dark:shadow-[0_6px_0_#252530] p-6 space-y-4">
            <div className="flex items-start gap-3">
              <div className="p-2 rounded-xl bg-[#FFE0E2] dark:bg-[#361116] border-2 border-[#E86D72] dark:border-[#8F2833] text-rose-700 dark:text-rose-300 shrink-0">
                <AlertTriangle className="w-5 h-5" />
              </div>
              <div className="space-y-1">
                <h3 className="text-sm font-extrabold text-[#191536] dark:text-[#FFFFFF]">
                  {pendingConfirmAction === 'delete_all'
                    ? 'Delete All Tutoring History?'
                    : 'Clear Session Messages?'}
                </h3>
                <p className="text-xs font-medium text-[#48436E] dark:text-[#B8B8C6] leading-relaxed">
                  {pendingConfirmAction === 'delete_all'
                    ? 'This will permanently delete all saved Omni Copilot conversations and cannot be undone.'
                    : 'This will remove all messages in the current tutoring session.'}
                </p>
              </div>
            </div>
            <div className="flex items-center justify-end gap-2 pt-2">
              <Button
                variant="outline"
                size="sm"
                onClick={() => setPendingConfirmAction(null)}
              >
                Cancel
              </Button>
              <Button
                variant="destructive"
                size="sm"
                onClick={
                  pendingConfirmAction === 'delete_all'
                    ? confirmDeleteAllHistory
                    : confirmClearConversation
                }
              >
                {pendingConfirmAction === 'delete_all' ? 'Delete All' : 'Clear Messages'}
              </Button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
