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
  Plus,
  Search,
  MessageCircle,
  ArrowUpRight,
  FlaskConical,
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
import '../../styles/copilot.css';
import { ScreenSkeleton } from '../ui/Skeleton';
import { EmptyState } from '../ui/EmptyState';
import { CopilotClient, createCopilotIdempotencyKey } from '../../services/copilotClient';
import { AuthClient } from '../../services/authClient';
import { CopilotSidebar } from './CopilotSidebar';
import { CopilotMessageItem } from './CopilotMessageItem';
import { SubjectId } from '../../types/curriculum';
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
  extractTextFromFileClient,
  generateGuestDoubtReply,
  getGuestQuotaRemaining,
  GUEST_LIMITS,
  GUEST_QUOTA_UPDATED_EVENT,
} from '../../utils/guestMode';
import {
  evaluateStudyRelevance,
  isStudyRestrictionErrorMessage,
  STUDY_ONLY_REFUSAL_MESSAGE,
} from '../../utils/studyGuardrail';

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
  const [activeSubject, setActiveSubject] = useState<SubjectId>(
    (user.subjects?.[0] as SubjectId | undefined) || 'math'
  );
  const [selectedModel, setSelectedModel] = useState<string>('gemini-4-hydrogen');
  const [hintFirst, setHintFirst] = useState<boolean>(false);

  // Loading & Error States
  const [isLoadingSession, setIsLoadingSession] = useState<boolean>(true);
  const [loadError, setLoadError] = useState<string | null>(null);

  // Interactive Context
  const [activeContextNote, setActiveContextNote] = useState<string>(initialContext);
  const [isContextDrawerOpen, setIsContextDrawerOpen] = useState<boolean>(false);
  const [isMobileSidebarOpen, setIsMobileSidebarOpen] = useState<boolean>(false);

  // Photo / Document Attachment State
  const [attachedImage, setAttachedImage] = useState<{
    attachment: CopilotImageAttachment;
    previewUrl: string;
  } | null>(null);
  const [attachedDoc, setAttachedDoc] = useState<{
    name: string;
    sizeLabel: string;
    extractedText: string;
  } | null>(null);
  const [isComposerDragOver, setIsComposerDragOver] = useState<boolean>(false);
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
  const [serverDoubtQuota, setServerDoubtQuota] = useState<{
    used: number;
    limit: number;
    remaining: number;
  } | null>(null);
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
  const selectSeqRef = useRef<number>(0);
  const streamSeqRef = useRef<number>(0);
  // Synchronous send lock (state updates lag a render; double-Enter must not
  // fire two generations/quota charges).
  const sendInFlightRef = useRef<boolean>(false);
  const searchTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const searchSeqRef = useRef<number>(0);
  const streamingContentRef = useRef<string>('');
  const guestConversationsRef = useRef<CopilotConversation[]>([]);
  const guestMessagesByConvRef = useRef<Map<string, CopilotMessage[]>>(new Map());
  const activeConversationIdRef = useRef<string | null>(activeConversationId);
  const conversationsRef = useRef<CopilotConversation[]>(conversations);

  const sortConversations = (list: CopilotConversation[]) =>
    [...list].sort((a, b) => {
      if (a.pinned && !b.pinned) return -1;
      if (!a.pinned && b.pinned) return 1;
      return new Date(b.updatedAt).getTime() - new Date(a.updatedAt).getTime();
    });

  const refreshServerQuota = async () => {
    if (!AuthClient.hasSession()) {
      setServerDoubtQuota(null);
      return;
    }
    const q = await CopilotClient.getQuota();
    if (q) setServerDoubtQuota({ used: q.used, limit: q.limit, remaining: q.remaining });
  };

  useEffect(() => {
    activeConversationIdRef.current = activeConversationId;
  }, [activeConversationId]);

  useEffect(() => {
    conversationsRef.current = conversations;
  }, [conversations]);

  // Sync guest session message cache whenever active guest conversation messages update
  useEffect(() => {
    if (activeConversationId && activeConversationId.startsWith('conv-guest-')) {
      guestMessagesByConvRef.current.set(activeConversationId, messages);
    }
  }, [activeConversationId, messages]);

  // Load conversations on mount & sync photo/guest quotas
  useEffect(() => {
    void loadConversations();
    void refreshServerQuota();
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
      selectSeqRef.current += 1;
      streamSeqRef.current += 1;
      searchSeqRef.current += 1;
      if (searchTimerRef.current) clearTimeout(searchTimerRef.current);
      if (abortControllerRef.current) {
        abortControllerRef.current.abort();
        abortControllerRef.current = null;
      }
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
      const convs = await CopilotClient.listConversations(undefined, { throwOnError: true });
      if (reqSeq !== loadSeqRef.current) return;

      const uniqueConvs = Array.from(new Map(convs.map((c) => [c.id, c])).values());
      if (uniqueConvs.length > 0) {
        conversationsRef.current = uniqueConvs;
        setConversations(uniqueConvs);
        const currentActiveId = activeConversationIdRef.current;
        if (!currentActiveId || !uniqueConvs.some((c) => c.id === currentActiveId)) {
          await selectConversation(uniqueConvs[0].id);
        } else {
          const updatedActive = uniqueConvs.find((c) => c.id === currentActiveId);
          if (updatedActive) setActiveConversation(updatedActive);
        }
      } else if (!AuthClient.hasSession() && guestConversationsRef.current.length > 0) {
        conversationsRef.current = guestConversationsRef.current;
        setConversations(guestConversationsRef.current);
      } else {
        conversationsRef.current = [];
        setConversations([]);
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
    const seq = ++selectSeqRef.current;
    try {
      if (abortControllerRef.current) {
        streamSeqRef.current += 1;
        abortControllerRef.current.abort();
        abortControllerRef.current = null;
        setIsStreaming(false);
        setIsReconnecting(false);
        setStreamingContent('');
        streamingContentRef.current = '';
      }
      activeConversationIdRef.current = convId;
      setActiveConversationId(convId);

      if (convId.startsWith('conv-guest-')) {
        const guestConv =
          guestConversationsRef.current.find((c) => c.id === convId) ||
          conversations.find((c) => c.id === convId) ||
          null;
        const guestMsgs = guestMessagesByConvRef.current.get(convId) || [];
        if (seq !== selectSeqRef.current) return;
        if (guestConv) {
          setActiveConversation(guestConv);
          setActiveMode(guestConv.mode || 'socratic_hint');
          setLearnerLevel(guestConv.learnerLevel || 'intermediate');
          if (guestConv.subjectId) setActiveSubject(guestConv.subjectId);
        }
        setMessages(guestMsgs);
        return;
      }

      const data = await CopilotClient.getConversation(convId);
      if (seq !== selectSeqRef.current) return;
      if (data) {
        setActiveConversation(data.conversation);
        setMessages(data.messages);
        setActiveMode(data.conversation.mode || 'socratic_hint');
        setLearnerLevel(data.conversation.learnerLevel || 'intermediate');
        if (data.conversation.subjectId) setActiveSubject(data.conversation.subjectId);
      }
    } catch (err) {
      if (seq !== selectSeqRef.current) return;
      console.error('Failed to select conversation:', err);
      setLoadError('Failed to open that session.');
    }
  };

  const buildWelcomeContent = (lvl: LearnerLevel) =>
    `Hello **${user.fullName.split(' ')[0]}**! Ask any doubt or upload a photo of a problem.\n\n**Answer:** Every response starts with a 1-line takeaway.\n**Step-by-step:** Then a clean numbered walkthrough tailored to **${lvl.toUpperCase()}** level.\n**Check yourself:** And a quick check question — or turn on **Hint first** above if you want a clue before the full solution.`;

  const handleNewConversation = async () => {
    // Abort any in-flight stream first (mirrors selectConversation) so a late
    // reply can never land in the fresh session.
    streamSeqRef.current += 1;
    if (abortControllerRef.current) {
      abortControllerRef.current.abort();
      abortControllerRef.current = null;
    }
    setIsStreaming(false);
    setIsReconnecting(false);
    setStreamingContent('');
    streamingContentRef.current = '';
    try {
      const newConv = await CopilotClient.createConversation({
        title: 'New Tutoring Session',
        mode: activeMode,
        learnerLevel: learnerLevel,
        subjectId: activeSubject,
      });

      const welcomeMsgs: CopilotMessage[] = [
        {
          id: nextLocalCopilotId('welcome'),
          conversationId: newConv.id,
          userId: user.id || 'guest',
          role: 'assistant',
          content: buildWelcomeContent(learnerLevel),
          mode: activeMode,
          timestamp: new Date().toISOString(),
        },
      ];

      if (newConv.id.startsWith('conv-guest-')) {
        guestConversationsRef.current = [newConv, ...guestConversationsRef.current.filter((c) => c.id !== newConv.id)];
        guestMessagesByConvRef.current.set(newConv.id, welcomeMsgs);
      }

      const nextList = sortConversations([newConv, ...conversationsRef.current.filter((c) => c.id !== newConv.id)]);
      conversationsRef.current = nextList;
      setConversations(nextList);
      activeConversationIdRef.current = newConv.id;
      setActiveConversationId(newConv.id);
      setActiveConversation(newConv);
      setMessages(welcomeMsgs);
    } catch (err) {
      console.error('Failed to create new conversation:', err);
    }
  };

  const handleDeleteConversation = async (convId: string) => {
    try {
      const success = await CopilotClient.deleteConversation(convId);
      if (success) {
        guestConversationsRef.current = guestConversationsRef.current.filter((c) => c.id !== convId);
        guestMessagesByConvRef.current.delete(convId);
        const remaining = conversationsRef.current.filter((c) => c.id !== convId);
        conversationsRef.current = remaining;
        setConversations(remaining);
        if (activeConversationIdRef.current === convId) {
          if (remaining.length > 0) {
            void selectConversation(remaining[0].id);
          } else {
            activeConversationIdRef.current = null;
            setActiveConversationId(null);
            setActiveConversation(null);
            setMessages([]);
            void handleNewConversation();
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
      guestConversationsRef.current = [];
      guestMessagesByConvRef.current.clear();
      conversationsRef.current = [];
      setConversations([]);
      activeConversationIdRef.current = null;
      setActiveConversationId(null);
      setActiveConversation(null);
      setMessages([]);
      void handleNewConversation();
      setStatusNotice({ type: 'info', message: 'All tutoring session history deleted.' });
    } else {
      setStatusNotice({ type: 'error', message: 'Failed to delete tutoring session history.' });
    }
    setPendingConfirmAction(null);
  };

  const handleExportHistory = async () => {
    let data = await CopilotClient.exportHistory();
    if (!data && !AuthClient.hasSession() && guestConversationsRef.current.length > 0) {
      data = {
        userId: user.id || 'guest',
        exportedAt: new Date().toISOString(),
        totalConversations: guestConversationsRef.current.length,
        history: guestConversationsRef.current.map((conv) => ({
          conversation: conv,
          messages: guestMessagesByConvRef.current.get(conv.id) || [],
        })),
      };
    }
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
      const trimmed = newTitle.trim();
      if (!trimmed) return;
      if (convId.startsWith('conv-guest-')) {
        const now = new Date().toISOString();
        guestConversationsRef.current = guestConversationsRef.current.map((c) =>
          c.id === convId ? { ...c, title: trimmed, updatedAt: now } : c
        );
        setConversations((prev) =>
          prev.map((c) => (c.id === convId ? { ...c, title: trimmed, updatedAt: now } : c))
        );
        if (activeConversation?.id === convId) {
          setActiveConversation((prev) => (prev ? { ...prev, title: trimmed, updatedAt: now } : prev));
        }
        return;
      }
      const updated = await CopilotClient.updateConversation(convId, { title: trimmed });
      if (updated) {
        setConversations((prev) =>
          prev.map((c) => (c.id === convId ? { ...c, title: updated.title, updatedAt: updated.updatedAt } : c))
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
      if (convId.startsWith('conv-guest-')) {
        guestConversationsRef.current = sortConversations(
          guestConversationsRef.current.map((c) => (c.id === convId ? { ...c, pinned } : c))
        );
        setConversations((prev) => sortConversations(prev.map((c) => (c.id === convId ? { ...c, pinned } : c))));
        if (activeConversation?.id === convId) {
          setActiveConversation((prev) => (prev ? { ...prev, pinned } : prev));
        }
        return;
      }
      const updated = await CopilotClient.updateConversation(convId, { pinned });
      if (updated) {
        setConversations((prev) => sortConversations(prev.map((c) => (c.id === convId ? updated : c))));
        if (activeConversation?.id === convId) {
          setActiveConversation(updated);
        }
      }
    } catch (err) {
      console.error('Failed to pin conversation:', err);
    }
  };

  const handleExportSingleSession = async (conv: CopilotConversation) => {
    try {
      const data = conv.id.startsWith('conv-guest-')
        ? {
            conversation: conv,
            messages: guestMessagesByConvRef.current.get(conv.id) || (conv.id === activeConversationId ? messages : []),
          }
        : await CopilotClient.getConversation(conv.id);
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
    if (!activeConversationId || messages.length === 0) return;
    setPendingConfirmAction('clear_chat');
  };

  const confirmClearConversation = async () => {
    if (!activeConversationId) {
      setPendingConfirmAction(null);
      return;
    }
    await CopilotClient.clearConversation(activeConversationId);
    if (activeConversationId.startsWith('conv-guest-')) {
      guestMessagesByConvRef.current.set(activeConversationId, []);
    }
    setMessages([]);
    setPendingConfirmAction(null);
    setStatusNotice({ type: 'info', message: 'Current session messages cleared.' });
  };

  const handleImageFileSelected = async (file?: File | null) => {
    if (!file) return;
    if (!file.type.startsWith('image/')) {
      try {
        if (file.size > 8 * 1024 * 1024) {
          setStatusNotice({ type: 'error', message: 'Document exceeds 8 MB size limit.' });
          return;
        }
        const extracted = (await extractTextFromFileClient(file)).trim();
        if (!extracted) {
          setStatusNotice({ type: 'error', message: `Could not read text from "${file.name}". Try a PDF, TXT, Markdown, CSV, or code file.` });
          return;
        }
        setAttachedDoc({
          name: file.name,
          sizeLabel: `${Math.max(1, Math.round(file.size / 1024))} KB`,
          extractedText: extracted.slice(0, 4000),
        });
        setStatusNotice(null);
      } catch (err: any) {
        setStatusNotice({ type: 'error', message: err?.message || 'Could not read that document.' });
      }
      return;
    }

    if (!canUploadPhotoToday()) {
      setStatusNotice({
        type: 'error',
        message: `Daily photo upload limit reached (${DAILY_COPILOT_PHOTO_LIMIT}/${DAILY_COPILOT_PHOTO_LIMIT} photos used today). You can keep asking text questions or attach study documents.`,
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

  const handleSendMessageInner = async (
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
    const pendingDoc = overrides?.skipUserEcho ? null : attachedDoc;
    if ((!rawText && !pendingImage && !pendingDoc) || isStreaming) return;

    const basePrompt =
      rawText ||
      (pendingDoc
        ? `Summarize and explain the key concepts and problems in "${pendingDoc.name}".`
        : 'Solve and explain the question shown in this photo.');

    const textToSend = pendingDoc
      ? `[Attached document: ${pendingDoc.name} (${pendingDoc.sizeLabel})]\n${pendingDoc.extractedText.slice(0, 3200)}\n\nQuestion: ${basePrompt}`
      : basePrompt;
    const displayUserText = pendingDoc ? `📎 ${pendingDoc.name} — ${basePrompt}` : basePrompt;

    const useHintFirst = overrides?.hintFirst ?? hintFirst;
    const revealFullSolution = overrides?.revealFullSolution ?? false;
    const hadImage = Boolean(pendingImage || overrides?.hadImage);

    if (!overrides?.skipUserEcho) {
      if (!customPrompt) setInputPrompt('');
      setAttachedImage(null);
      setAttachedDoc(null);
    }
    setStatusNotice(null);
    setFailedRetryPayload(null);

    // Client photo quota is burned only after a successful generation
    // (onDone / guest-preview success below) — never on 401/403/abort.
    // The server enforces the same 3/day cap for signed-in users.

    // Ensure we have an active conversation
    let currentConvId = activeConversationId;
    if (!currentConvId) {
      try {
        const newConv = await CopilotClient.createConversation({
          title: basePrompt.slice(0, 40),
          mode: activeMode,
          learnerLevel: learnerLevel,
          subjectId: activeSubject,
        });
        currentConvId = newConv.id;
        if (newConv.id.startsWith('conv-guest-')) {
          guestConversationsRef.current = [newConv, ...guestConversationsRef.current.filter((c) => c.id !== newConv.id)];
        }
        activeConversationIdRef.current = newConv.id;
        setActiveConversationId(newConv.id);
        setActiveConversation(newConv);
        const nextList = sortConversations([newConv, ...conversationsRef.current.filter((c) => c.id !== newConv.id)]);
        conversationsRef.current = nextList;
        setConversations(nextList);
      } catch {
        if (!customPrompt && !overrides?.skipUserEcho) setInputPrompt(rawText);
        if (pendingImage && !overrides?.skipUserEcho) setAttachedImage(pendingImage);
        if (pendingDoc && !overrides?.skipUserEcho) setAttachedDoc(pendingDoc);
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
        content: displayUserText,
        mode: activeMode,
        imageDataUrl: pendingImage?.previewUrl,
        timestamp: new Date().toISOString(),
      };
      setMessages((prev) => [...prev, userMsg]);
      if (currentConvId.startsWith('conv-guest-')) {
        const now = new Date().toISOString();
        guestConversationsRef.current = guestConversationsRef.current.map((c) =>
          c.id === currentConvId
            ? {
                ...c,
                title: c.title === 'New Tutoring Session' || c.title === 'New Socratic Chat' ? basePrompt.slice(0, 40) : c.title,
                lastMessageSnippet: displayUserText.slice(0, 100),
                updatedAt: now,
              }
            : c
        );
        setConversations((prev) =>
          sortConversations(
            prev.map((c) =>
              c.id === currentConvId
                ? {
                    ...c,
                    title: c.title === 'New Tutoring Session' || c.title === 'New Socratic Chat' ? basePrompt.slice(0, 40) : c.title,
                    lastMessageSnippet: displayUserText.slice(0, 100),
                    updatedAt: now,
                  }
                : c
            )
          )
        );
      }
    }

    // Retry-to-continue Guest Preview execution (up to 3 ephemeral doubts per session)
    if (overrides?.guestRetry) {
      const relevance = evaluateStudyRelevance(textToSend);
      if (!relevance.allowed) {
        const refusalMsg = relevance.message || STUDY_ONLY_REFUSAL_MESSAGE;
        setFailedRetryPayload(null);
        setStatusNotice({ type: 'error', message: refusalMsg });
        setMessages((prev) => [
          ...prev,
          {
            id: nextLocalCopilotId('guardrail'),
            conversationId: currentConvId!,
            userId: user.id || 'guest',
            role: 'assistant',
            content: refusalMsg,
            mode: activeMode,
            modelUsed: 'study-guardrail',
            timestamp: new Date().toISOString(),
          },
        ]);
        return;
      }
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
      if (pendingImage) {
        recordPhotoUploadToday();
        setPhotoRemaining(getTodayPhotoUploadsRemaining());
        try { window.dispatchEvent(new Event('learnco_photo_quota_updated')); } catch {}
      }
      return;
    }

    const myStreamSeq = ++streamSeqRef.current;
    const lastKnownAssistantMessageId = [...messages]
      .reverse()
      .find((m) => m.role === 'assistant')?.id;
    const idempotencyKey = createCopilotIdempotencyKey();

    setIsStreaming(true);
    setIsReconnecting(false);
    setStreamingContent('');
    streamingContentRef.current = '';
    setStreamingCitations([]);
    setStreamingArtifact(undefined);

    const controller = new AbortController();
    abortControllerRef.current = controller;
    let streamTimedOut = false;
    const streamTimeoutId = setTimeout(() => {
      streamTimedOut = true;
      controller.abort();
    }, 120000);

    const contextPayload: CopilotContextPayload = {
      subjectId: activeConversation?.subjectId || activeSubject,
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
          idempotencyKey,
        },
        {
          onToken: (token) => {
            if (myStreamSeq !== streamSeqRef.current) return;
            setIsReconnecting(false);
            accumulatedContent += token;
            streamingContentRef.current = accumulatedContent;
            setStreamingContent(accumulatedContent);
          },
          onCitation: (cit) => {
            if (myStreamSeq !== streamSeqRef.current) return;
            accumulatedCitations.push(cit);
            setStreamingCitations([...accumulatedCitations]);
          },
          onArtifact: (art) => {
            if (myStreamSeq !== streamSeqRef.current) return;
            accumulatedArtifact = art;
            setStreamingArtifact(art);
          },
          onReconnecting: () => {
            if (myStreamSeq !== streamSeqRef.current) return;
            setIsReconnecting(true);
          },
          onDone: (doneData) => {
            if (myStreamSeq !== streamSeqRef.current) return;
            const assistantMsg: CopilotMessage = {
              id: doneData.messageId || nextLocalCopilotId('ai'),
              conversationId: doneData.conversationId || currentConvId!,
              userId: user.id || 'guest',
              role: 'assistant',
              content: accumulatedContent,
              mode: activeMode,
              modelUsed: doneData.modelUsed || selectedModel || 'gemini-4-hydrogen',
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
            streamingContentRef.current = '';
            setStreamingCitations([]);
            setStreamingArtifact(undefined);
            clearTimeout(streamTimeoutId);
            if (abortControllerRef.current === controller) {
              abortControllerRef.current = null;
            }
            if (pendingImage) {
              recordPhotoUploadToday();
              setPhotoRemaining(getTodayPhotoUploadsRemaining());
              try { window.dispatchEvent(new Event('learnco_photo_quota_updated')); } catch {}
            }

            if (AuthClient.hasSession()) {
              void loadConversations();
              void refreshServerQuota();
            }
          },
          onError: (errMsg) => {
            if (myStreamSeq !== streamSeqRef.current) return;
            setIsReconnecting(false);
            setIsStreaming(false);
            setStreamingContent('');
            streamingContentRef.current = '';
            clearTimeout(streamTimeoutId);
            if (abortControllerRef.current === controller) {
              abortControllerRef.current = null;
            }
            const isPolicyRestricted = isStudyRestrictionErrorMessage(errMsg);
            if (isPolicyRestricted) {
              const refusalMsg = errMsg || STUDY_ONLY_REFUSAL_MESSAGE;
              setFailedRetryPayload(null);
              setStatusNotice({ type: 'error', message: refusalMsg });
              setMessages((prev) => [
                ...prev,
                {
                  id: nextLocalCopilotId('guardrail'),
                  conversationId: currentConvId!,
                  userId: user.id || 'guest',
                  role: 'assistant',
                  content: refusalMsg,
                  mode: activeMode,
                  modelUsed: 'study-guardrail',
                  timestamp: new Date().toISOString(),
                },
              ]);
              return;
            }
            const isAuthErr =
              !AuthClient.hasSession() || /\b401\b|auth.*required|please sign in/i.test(errMsg || '');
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
        { recoverOnDisconnect: true, lastKnownAssistantMessageId }
      );
    } catch (err: any) {
      clearTimeout(streamTimeoutId);
      if (myStreamSeq !== streamSeqRef.current) return;
      if (err.name === 'AbortError' && streamTimedOut) {
        setFailedRetryPayload({
          prompt: textToSend,
          hintFirst: useHintFirst,
          revealFullSolution,
          hadImage,
          isAuthError: false,
        });
        setStatusNotice({ type: 'error', message: 'The response timed out. Tap Retry to continue.' });
      }
      if (err.name !== 'AbortError') {
        const isPolicyRestricted = isStudyRestrictionErrorMessage(err?.message);
        if (isPolicyRestricted) {
          const refusalMsg = err?.message || STUDY_ONLY_REFUSAL_MESSAGE;
          setFailedRetryPayload(null);
          setStatusNotice({ type: 'error', message: refusalMsg });
          setMessages((prev) => [
            ...prev,
            {
              id: nextLocalCopilotId('guardrail'),
              conversationId: currentConvId!,
              userId: user.id || 'guest',
              role: 'assistant',
              content: refusalMsg,
              mode: activeMode,
              modelUsed: 'study-guardrail',
              timestamp: new Date().toISOString(),
            },
          ]);
        } else {
          const isAuthErr =
            !AuthClient.hasSession() || /\b401\b|auth.*required|please sign in/i.test(err?.message || '');
          setFailedRetryPayload({
            prompt: textToSend,
            hintFirst: useHintFirst,
            revealFullSolution,
            hadImage,
            isAuthError: isAuthErr,
          });
          setStatusNotice({ type: 'error', message: err?.message || 'The response could not be completed. Retry or check your connection.' });
        }
      }
      setIsStreaming(false);
      setIsReconnecting(false);
      if (abortControllerRef.current === controller) {
        abortControllerRef.current = null;
      }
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
    if (sendInFlightRef.current) return;
    sendInFlightRef.current = true;
    try {
      await handleSendMessageInner(customPrompt, overrides);
    } finally {
      sendInFlightRef.current = false;
    }
  };

  const handleRevealFullSolution = (hintMsg: CopilotMessage) => {
    if (isStreaming) return;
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
    if (isStreaming || isStudyRestrictionErrorMessage(failedMsg.content)) return;
    const idx = messages.findIndex((m) => m.id === failedMsg.id);
    const precedingUser = idx > 0
      ? messages.slice(0, idx).reverse().find((m) => m.role === 'user')
      : [...messages].reverse().find((m) => m.role === 'user');
    if (precedingUser?.content) {
      const isAuthFallback =
        !AuthClient.hasSession() || /\b401\b|auth.*required|guest/i.test(failedMsg.content);
      handleSendMessage(precedingUser.content, {
        hintFirst,
        guestRetry: isAuthFallback,
        skipUserEcho: true,
        hadImage: Boolean(precedingUser.imageDataUrl),
      });
    }
  };

  const handleRegenerateFromMessage = (targetMsg: CopilotMessage) => {
    if (isStreaming) return;
    const idx = messages.findIndex((m) => m.id === targetMsg.id);
    const precedingUser = idx > 0
      ? messages.slice(0, idx).reverse().find((m) => m.role === 'user')
      : [...messages].reverse().find((m) => m.role === 'user');
    if (!precedingUser?.content) return;
    const isGuestPreview = Boolean(targetMsg.modelUsed?.includes('guest-preview') || !AuthClient.hasSession());
    handleSendMessage(precedingUser.content, {
      hintFirst,
      guestRetry: isGuestPreview,
      skipUserEcho: true,
      hadImage: Boolean(precedingUser.imageDataUrl),
    });
  };

  const handleRetryFailedBanner = () => {
    if (!failedRetryPayload || isStreaming) return;
    handleSendMessage(failedRetryPayload.prompt, {
      hintFirst: failedRetryPayload.hintFirst,
      revealFullSolution: failedRetryPayload.revealFullSolution,
      guestRetry: failedRetryPayload.isAuthError || !AuthClient.hasSession(),
      skipUserEcho: true,
      hadImage: failedRetryPayload.hadImage,
    });
  };

  const handleStopStreaming = () => {
    streamSeqRef.current += 1;
    if (abortControllerRef.current) {
      abortControllerRef.current.abort();
      abortControllerRef.current = null;
    }
    const partial = streamingContentRef.current.trim();
    if (partial && activeConversationId) {
      setMessages((prev) => [
        ...prev,
        {
          id: nextLocalCopilotId('ai-stopped'),
          conversationId: activeConversationId,
          userId: user.id || 'guest',
          role: 'assistant',
          content: `${partial}\n\n*(Response stopped by user.)*`,
          mode: activeMode,
          modelUsed: `${selectedModel} (stopped)`,
          citations: streamingCitations.length > 0 ? streamingCitations : undefined,
          artifact: streamingArtifact,
          timestamp: new Date().toISOString(),
        },
      ]);
    }
    streamingContentRef.current = '';
    setStreamingContent('');
    setStreamingCitations([]);
    setStreamingArtifact(undefined);
    setIsStreaming(false);
    setIsReconnecting(false);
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

  const handleSearchChange = (q: string) => {
    setSearchQuery(q);
    if (searchTimerRef.current) clearTimeout(searchTimerRef.current);
    const seq = ++searchSeqRef.current;
    searchTimerRef.current = setTimeout(() => {
      if (!AuthClient.hasSession()) {
        const needle = q.trim().toLowerCase();
        const filtered = needle
          ? guestConversationsRef.current.filter(
              (c) =>
                c.title.toLowerCase().includes(needle) ||
                (c.lastMessageSnippet && c.lastMessageSnippet.toLowerCase().includes(needle))
            )
          : guestConversationsRef.current;
        if (seq === searchSeqRef.current) setConversations(sortConversations(filtered));
        return;
      }
      CopilotClient.listConversations(q)
        .then((res) => {
          if (seq === searchSeqRef.current) setConversations(res);
        })
        .catch(() => {});
    }, 250);
  };

  const activeTitle = activeConversation?.title || 'New conversation';
  const showWelcome = !isLoadingSession && !loadError && messages.length === 0 && !isStreaming;

  return (
    <div className="copilot">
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
            // Reflect immediately in local state (no stale card/banner while
            // the server round-trip completes).
            setActiveConversation((prev) => (prev ? { ...prev, learnerLevel: lvl } : prev));
            const nextConvs = conversationsRef.current.map((c) =>
              c.id === activeConversationId ? { ...c, learnerLevel: lvl } : c
            );
            conversationsRef.current = nextConvs;
            setConversations(nextConvs);
            if (activeConversationId.startsWith('conv-guest-')) {
              guestConversationsRef.current = guestConversationsRef.current.map((c) =>
                c.id === activeConversationId ? { ...c, learnerLevel: lvl } : c
              );
            } else {
              void CopilotClient.updateConversation(activeConversationId, { learnerLevel: lvl });
            }
          }
          setMessages((prev) =>
            prev.length === 1 && prev[0].id.includes('welcome')
              ? [{ ...prev[0], content: buildWelcomeContent(lvl) }]
              : prev
          );
        }}
        activeMode={activeMode}
        onChangeMode={(mode) => {
          setActiveMode(mode);
          if (activeConversationId) {
            setActiveConversation((prev) => (prev ? { ...prev, mode } : prev));
            const nextConvs = conversationsRef.current.map((c) =>
              c.id === activeConversationId ? { ...c, mode } : c
            );
            conversationsRef.current = nextConvs;
            setConversations(nextConvs);
            if (activeConversationId.startsWith('conv-guest-')) {
              guestConversationsRef.current = guestConversationsRef.current.map((c) =>
                c.id === activeConversationId ? { ...c, mode } : c
              );
            } else {
              void CopilotClient.updateConversation(activeConversationId, { mode });
            }
          }
          setMessages((prev) =>
            prev.length === 1 && prev[0].id.includes('welcome')
              ? [{ ...prev[0], mode, content: buildWelcomeContent(learnerLevel) }]
              : prev
          );
        }}
        searchQuery={searchQuery}
        onSearchChange={handleSearchChange}
        isMobileOpen={isMobileSidebarOpen}
        onCloseMobile={() => setIsMobileSidebarOpen(false)}
        onDeleteAllHistory={handleDeleteAllHistory}
        onExportHistory={handleExportHistory}
      />

      <section className="copilot-main">
        <header className="copilot-head">
          <button type="button" className="icon-button copilot-menu md:hidden" onClick={() => setIsMobileSidebarOpen(true)} aria-label="Open sessions">
            <Layers size={19} />
          </button>
          <div className="copilot-title">
            <span className="soft-icon"><Sparkles size={17} /></span>
            <div>
              <h1>AI tutor</h1>
              <p>{activeTitle}</p>
            </div>
          </div>
          <div className="copilot-head-actions">
            <div className="copilot-seg" role="tablist" aria-label="Tutor views">
              <button type="button" role="tab" aria-selected={copilotViewTab === 'chat'} onClick={() => setCopilotViewTab('chat')}>
                <Bot size={15} /> Tutor
              </button>
              <button type="button" role="tab" aria-selected={copilotViewTab === 'history'} onClick={() => setCopilotViewTab('history')}>
                <Bookmark size={15} /> History
              </button>
            </div>
            <label className="copilot-model">
              <span className="sr-only">AI model</span>
              <Cpu size={15} />
              <select value={selectedModel} onChange={(e) => setSelectedModel(e.target.value)} aria-label="Select AI model">
                <option value="gemini-4-hydrogen">Gemini 4 Hydrogen</option>
                <option value="gemini-3.1-flash-lite">Gemini Flash-Lite</option>
              </select>
            </label>
            <button type="button" className="icon-button" onClick={handleNewConversation} aria-label="New conversation" title="New conversation">
              <Plus size={19} />
            </button>
            <button type="button" className="icon-button" onClick={handleClearConversation} aria-label="Clear conversation" title="Clear messages">
              <Trash2 size={18} />
            </button>
            <button
              type="button"
              className="icon-button"
              onClick={() => setIsContextDrawerOpen((prev) => !prev)}
              aria-label="Toggle study context"
              aria-expanded={isContextDrawerOpen}
              title="Study context"
            >
              <PanelRight size={19} />
            </button>
          </div>
        </header>

        {statusNotice && (
          <div role={statusNotice.type === 'error' ? 'alert' : 'status'} className={`copilot-notice ${statusNotice.type}`}>
            <span>
              {statusNotice.type === 'error' ? <AlertTriangle size={16} /> : <CheckCircle2 size={16} />}
              {statusNotice.message}
            </span>
            <span className="copilot-notice-actions">
              {statusNotice.type === 'error' && failedRetryPayload && (
                <button type="button" onClick={handleRetryFailedBanner}>
                  <RefreshCw size={14} /> {failedRetryPayload.isAuthError ? 'Retry in guest mode' : 'Retry'}
                </button>
              )}
              <button type="button" className="icon-button" onClick={() => setStatusNotice(null)} aria-label="Dismiss notice"><X size={15} /></button>
            </span>
          </div>
        )}

        {activeContextNote && (
          <div className="copilot-context">
            <Info size={16} />
            <span><strong>Study context</strong>{activeContextNote}</span>
            <button type="button" onClick={() => setActiveContextNote('')}>Clear</button>
          </div>
        )}

        {copilotViewTab === 'history' ? (
          <div className="copilot-history">
            <div className="history-head">
              <div>
                <h2>Conversation history</h2>
                <p>Every tutoring session is saved so you can revisit an explanation later.</p>
              </div>
              <div className="history-actions">
                <Button variant="outline" size="sm" onClick={handleExportHistory} disabled={conversations.length === 0} leftIcon={<FileText size={15} />}>Export all</Button>
                <Button variant="ghost" size="sm" onClick={handleDeleteAllHistory} disabled={conversations.length === 0} leftIcon={<Trash2 size={15} />}>Delete all</Button>
              </div>
            </div>
            <label className="history-search">
              <Search size={16} />
              <input
                type="search"
                value={searchQuery}
                onChange={(e) => handleSearchChange(e.target.value)}
                placeholder="Search saved sessions"
                aria-label="Search saved sessions"
              />
            </label>
            {conversations.length === 0 ? (
              <EmptyState
                icon={<BookOpen size={22} />}
                title="No saved sessions yet"
                description="Ask your first question and it will appear here automatically."
                actionLabel="Start a conversation"
                onAction={() => { handleNewConversation(); setCopilotViewTab('chat'); }}
              />
            ) : (
              <ul className="history-list">
                {conversations.map((conv) => (
                  <li key={conv.id} className={activeConversationId === conv.id ? 'is-active' : ''}>
                    <button type="button" className="history-open" onClick={() => { selectConversation(conv.id); setCopilotViewTab('chat'); }}>
                      <span className="history-icon"><MessageCircle size={16} /></span>
                      <span>
                        <strong>{conv.title}</strong>
                        <em>{new Date(conv.updatedAt).toLocaleDateString()} · {conv.mode?.replace(/_/g, ' ') || 'Socratic'} · {conv.learnerLevel || 'intermediate'}</em>
                      </span>
                      <ChevronRight size={16} />
                    </button>
                    <div className="history-item-actions">
                      <button type="button" onClick={() => handleExportSingleSession(conv)} title="Save transcript"><FileText size={15} /> <span className="sr-only sm:not-sr-only">Save</span></button>
                      <button type="button" onClick={() => handleDeleteConversation(conv.id)} title="Delete session" aria-label={`Delete ${conv.title}`}><Trash2 size={15} /></button>
                    </div>
                  </li>
                ))}
              </ul>
            )}
          </div>
        ) : (
          <>
            <div className="copilot-thread" aria-live="polite">
              {isLoadingSession ? (
                <ScreenSkeleton rows={4} />
              ) : loadError ? (
                <EmptyState
                  icon={<AlertTriangle size={22} />}
                  variant="error"
                  title="Couldn’t load your tutor"
                  description={loadError}
                  action={<Button onClick={loadConversations} leftIcon={<RefreshCw size={16} />}>Retry</Button>}
                />
              ) : showWelcome ? (
                <div className="copilot-welcome">
                  <span className="welcome-icon"><Sparkles size={24} /></span>
                  <h2>What are you working on?</h2>
                  <p>Ask a question in words or upload a photo of a problem. You’ll get a direct answer, a step-by-step explanation, and a quick check to make it stick.</p>
                  <div className="welcome-prompts">
                    {[
                      { icon: FlaskConical, text: suggestedPrompts[0], label: 'Chemistry' },
                      { icon: Calculator, text: suggestedPrompts[1], label: 'Calculus' },
                      { icon: Code2, text: suggestedPrompts[2], label: 'Machine learning' },
                      { icon: Target, text: suggestedPrompts[3], label: 'Practice' },
                    ].map(({ icon: Icon, text, label }) => (
                      <button key={label} type="button" onClick={() => handleQuickPrompt(text)}>
                        <span className="welcome-prompt-icon"><Icon size={16} /></span>
                        <span><strong>{label}</strong><em>{text}</em></span>
                        <ArrowUpRight size={15} />
                      </button>
                    ))}
                  </div>
                  <div className="welcome-foot">
                    <button type="button" onClick={() => fileInputRef.current?.click()}><ImagePlus size={16} /> Upload a photo or study document</button>
                    <span>{photoRemaining}/{DAILY_COPILOT_PHOTO_LIMIT} photos left today · PDF, TXT, MD, CSV, code supported</span>
                  </div>
                </div>
              ) : (
                messages.map((msg) => (
                  <CopilotMessageItem
                    key={msg.id}
                    message={msg}
                    userFullName={user.fullName}
                    onQuickAction={handleQuickPrompt}
                    onRevealFullSolution={handleRevealFullSolution}
                    onRetryUnavailable={handleRetryFromMessage}
                    onRegenerate={() => handleRegenerateFromMessage(msg)}
                    onNavigateToCreator={() => onNavigateToTab?.('create')}
                  />
                ))
              )}

              {isStreaming && (
                <div className="copilot-stream">
                  <span className="copilot-avatar"><Sparkles size={15} /></span>
                  <div className="copilot-stream-body">
                    <div className="copilot-stream-head">
                      <span>
                        {isReconnecting ? 'Reconnecting…' : hintFirst ? 'Preparing a hint' : 'Working through it'}
                      </span>
                      <button type="button" onClick={handleStopStreaming}><Square size={11} fill="currentColor" /> Stop</button>
                    </div>
                    {streamingContent ? (
                      <div className="copilot-stream-text">
                        <FormattedMathText text={streamingContent} />
                      </div>
                    ) : (
                      <div className="typing-dots" role="status" aria-label="AI is typing"><i /><i /><i /></div>
                    )}
                  </div>
                </div>
              )}
              <div ref={messagesEndRef} />
            </div>

            <div className="copilot-composer-wrap">
              <div className="copilot-quick">
                <button type="button" aria-pressed={hintFirst} onClick={() => setHintFirst((prev) => !prev)} className={hintFirst ? 'is-on' : ''}>
                  <Lightbulb size={15} /> Hint first {hintFirst ? 'on' : 'off'}
                </button>
                {suggestedPrompts.slice(0, 3).map((prompt, index) => (
                  <button key={prompt} type="button" onClick={() => setInputPrompt(prompt)} className="copilot-quick-prompt">
                    {['SN2 inversion', 'Extrema test', 'Gradient descent'][index] || 'Try this'}
                  </button>
                ))}
              </div>

              <form
                className={`copilot-composer${isComposerDragOver ? ' is-drag-over' : ''}`}
                onSubmit={(e) => { e.preventDefault(); handleSendMessage(); }}
                onDragOver={(e) => { e.preventDefault(); setIsComposerDragOver(true); }}
                onDragLeave={() => setIsComposerDragOver(false)}
                onDrop={(e) => {
                  e.preventDefault();
                  setIsComposerDragOver(false);
                  const droppedFile = e.dataTransfer?.files?.[0];
                  if (droppedFile) void handleImageFileSelected(droppedFile);
                }}
              >
                {attachedImage && (
                  <div className="composer-attachment">
                    <img src={attachedImage.previewUrl} alt="Question preview" />
                    <span>
                      <strong>{attachedImage.attachment.name || 'Question photo'}</strong>
                      <em>{photoRemaining}/{DAILY_COPILOT_PHOTO_LIMIT} photos left today</em>
                    </span>
                    <button type="button" className="icon-button" onClick={() => setAttachedImage(null)} aria-label="Remove attached photo"><X size={15} /></button>
                  </div>
                )}
                {attachedDoc && (
                  <div className="composer-attachment">
                    <span className="composer-doc-icon"><FileText size={17} /></span>
                    <span>
                      <strong>{attachedDoc.name}</strong>
                      <em>{attachedDoc.sizeLabel} · {attachedDoc.extractedText.length.toLocaleString()} chars ready</em>
                    </span>
                    <button type="button" className="icon-button" onClick={() => setAttachedDoc(null)} aria-label="Remove attached document"><X size={15} /></button>
                  </div>
                )}
                <div className="composer-row">
                  <input
                    ref={fileInputRef}
                    type="file"
                    accept="image/*,.pdf,.txt,.md,.csv,.json,.py,.js,.ts,.tsx,.jsx"
                    className="hidden"
                    onChange={(e) => {
                      const file = e.target.files?.[0];
                      void handleImageFileSelected(file);
                      e.target.value = '';
                    }}
                  />
                  <button type="button" className="icon-button composer-attach" onClick={() => fileInputRef.current?.click()}
                    title={`Attach photo (${photoRemaining}/${DAILY_COPILOT_PHOTO_LIMIT} left) or document (PDF, TXT, MD, CSV, code)`} aria-label="Attach photo or document">
                    <ImagePlus size={20} />
                  </button>
                  <textarea
                    rows={1}
                    value={inputPrompt}
                    onChange={(e) => setInputPrompt(e.target.value)}
                    onPaste={(e) => {
                      const imgItem = Array.from(e.clipboardData?.items || []).find((item) => item.type.startsWith('image/'));
                      const file = imgItem?.getAsFile();
                      if (file) { e.preventDefault(); void handleImageFileSelected(file); }
                    }}
                    onKeyDown={(e) => {
                      if (e.key === 'Enter' && !e.shiftKey) { e.preventDefault(); handleSendMessage(); }
                    }}
                    placeholder={hintFirst ? 'Ask a question — hints first…' : 'Ask a question, paste a screenshot, or drop a PDF/note…'}
                    aria-label="Message the AI tutor"
                    className="composer-input"
                  />
                  {isStreaming ? (
                    <button type="button" className="composer-send is-stop" onClick={handleStopStreaming} aria-label="Stop generating">
                      <Square size={14} fill="currentColor" />
                    </button>
                  ) : (
                    <button type="submit" className="composer-send" disabled={!inputPrompt.trim() && !attachedImage && !attachedDoc} aria-label="Send message">
                      <Send size={17} />
                    </button>
                  )}
                </div>
              </form>
              <p className="composer-note">
                <span>
                  {selectedModel} · {photoRemaining}/{DAILY_COPILOT_PHOTO_LIMIT} photos left
                  {AuthClient.hasSession() && serverDoubtQuota
                    ? ` · ${serverDoubtQuota.remaining}/${serverDoubtQuota.limit} daily doubts left`
                    : !AuthClient.hasSession()
                    ? ` · ${guestDoubtsRemaining}/${GUEST_LIMITS.doubts} guest tutor questions left`
                    : ''}
                </span>
                <span>Enter to send · Shift + Enter for a new line</span>
              </p>
            </div>
          </>
        )}
      </section>

      {isContextDrawerOpen && (
        <aside className="copilot-context-panel" aria-label="Study context">
          <div className="context-panel-head">
            <span><Brain size={17} /> Study context</span>
            <button type="button" className="icon-button" onClick={() => setIsContextDrawerOpen(false)} aria-label="Close context"><X size={16} /></button>
          </div>
          <div className="context-card">
            <span className="micro">Learner</span>
            <div className="context-learner"><strong>{user.fullName}</strong><span>Level {user.level}</span></div>
            <div className="context-stats">
              <div><strong>{user.xp}</strong><span>XP</span></div>
              <div><strong>{user.currentStreak}</strong><span>day streak</span></div>
              <div><strong>{user.dailyQuestionsSolvedToday}/{user.dailyAllowanceLimit}</strong><span>today</span></div>
            </div>
          </div>
          <div className="context-card">
            <label htmlFor="copilot-subject-select" className="micro block mb-1">Subject focus</label>
            <select
              id="copilot-subject-select"
              value={activeSubject}
              onChange={(e) => {
                const nextSub = e.target.value as SubjectId;
                setActiveSubject(nextSub);
                if (activeConversationId) {
                  if (activeConversationId.startsWith('conv-guest-')) {
                    guestConversationsRef.current = guestConversationsRef.current.map((c) =>
                      c.id === activeConversationId ? { ...c, subjectId: nextSub } : c
                    );
                    setActiveConversation((prev) => (prev ? { ...prev, subjectId: nextSub } : prev));
                  } else {
                    void CopilotClient.updateConversation(activeConversationId, { subjectId: nextSub }).then((updated) => {
                      if (updated) setActiveConversation(updated);
                    });
                  }
                }
              }}
              className="w-full rounded-lg border border-line bg-surface px-2.5 py-1.5 text-xs font-semibold text-ink"
            >
              <option value="math">Mathematics</option>
              <option value="physics">Physics</option>
              <option value="chemistry">Chemistry</option>
              <option value="biology">Biology</option>
              <option value="cs">Computer Science</option>
              <option value="data_science">Data Science &amp; AI/ML</option>
              <option value="english">English</option>
            </select>
          </div>
          <div className="context-card">
            <span className="micro">Target</span>
            <p className="context-target"><Target size={15} /> {user.targetExam || 'Advanced STEM diagnostics'}</p>
          </div>
          <div className="context-card">
            <span className="micro">Creator Studio</span>
            <p className="context-note">Your notes, flashcards and summaries are retrieved automatically when they’re relevant to a question.</p>
            <Button size="sm" variant="outline" className="w-full" onClick={() => onNavigateToTab?.('create')} rightIcon={<ChevronRight size={14} />}>Open studio</Button>
          </div>
          <div className="context-card">
            <span className="micro">Mode</span>
            <p className="context-note">Switch tutoring style, learner level and hint-first behaviour from the session panel.</p>
          </div>
        </aside>
      )}

      {pendingConfirmAction && (
        <div className="overlay flex items-center justify-center p-4" role="presentation">
          <div role="dialog" aria-modal="true" aria-label="Confirm deletion" className="panel elev-3 w-full max-w-sm p-5 space-y-4">
            <div className="flex items-start gap-3">
              <span className="soft-icon" style={{ color: 'var(--color-error)', background: 'color-mix(in srgb, var(--color-error) 12%, transparent)' }}><AlertTriangle size={20} /></span>
              <div>
                <h3 className="text-base font-bold text-ink">{pendingConfirmAction === 'delete_all' ? 'Delete all history?' : 'Clear this session?'}</h3>
                <p className="text-sm text-ink-soft mt-1">
                  {pendingConfirmAction === 'delete_all'
                    ? 'Every saved tutoring conversation will be permanently removed.'
                    : 'All messages in the current session will be removed.'}
                </p>
              </div>
            </div>
            <div className="flex justify-end gap-2">
              <Button variant="outline" size="sm" onClick={() => setPendingConfirmAction(null)}>Cancel</Button>
              <Button variant="destructive" size="sm" onClick={pendingConfirmAction === 'delete_all' ? confirmDeleteAllHistory : confirmClearConversation}>
                {pendingConfirmAction === 'delete_all' ? 'Delete all' : 'Clear messages'}
              </Button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
