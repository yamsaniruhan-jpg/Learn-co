import React, { useState, useEffect, useRef, useCallback } from 'react';
import {
  Users,
  Plus,
  X,
  Wifi,
  WifiOff,
  Play,
  Pause,
  RotateCcw,
  Timer,
  BarChart3,
  Send,
  Lock,
  Globe,
  KeyRound,
  Copy,
  Check,
  Trash2,
  Swords,
  UserX,
  AlertCircle,
  Loader2,
} from 'lucide-react';
import { LearningClient } from '../../services/learningClient';
import { gradeQuestionAnswer } from '../../utils/gradeAnswer';
import type { QuestionBankItem } from '../../types/curriculum';
import { Button } from '../ui/Button';
import { useAuth } from '../../context/AuthContext';
import { buildApiHeaders } from '../../utils/csrf';
import { useDialogA11y } from '../../hooks/useDialogA11y';
import {
  createFirestoreStudyRoom,
  deleteFirestoreStudyRoom,
  fetchFirestoreStudyRooms,
  generateRoomCode,
  joinFirestorePrivateRoom,
  normalizeRoomCode,
  postFirestoreRoomMessage,
  RoomVisibility,
  subscribeFirestoreRoomMessages,
} from '../../services/studyRoomFirestore';

interface StudyRoomsViewProps {
  onNavigateToTab: (tabId: string) => void;
}

type PomodoroMode = 'focus' | 'short_break' | 'long_break';

interface RoomPeer {
  peerId: string;
  displayName: string;
  color: string;
  joinedAt: string;
}

interface RoomMessage {
  id: string;
  roomId: string;
  peerId?: string;
  user: string;
  text: string;
  time: string;
  createdAt?: number;
}

interface RoomTimerState {
  mode: PomodoroMode;
  durationSec: number;
  remainingSecAtPause: number;
  startedAtMs: number | null;
  isRunning: boolean;
  updatedBy: string;
}

interface RoomPoll {
  id: string;
  question: string;
  options: string[];
  votes: Record<number, string[]>;
  createdBy: string;
  createdAt: string;
}

interface Room {
  id: string;
  title: string;
  topic: string;
  color: string;
  visibility?: RoomVisibility;
  roomCode?: string | null;
  hostName?: string;
  maxParticipants?: number;
  isFull?: boolean;
  isHost?: boolean;
  isLocked?: boolean;
  peers: RoomPeer[];
  peerCount: number;
  messages: RoomMessage[];
  timer: RoomTimerState;
  activePoll: RoomPoll | null;
}

function mergeRoomMessages(existing: RoomMessage[], incoming: RoomMessage[]): RoomMessage[] {
  const byId = new Map<string, RoomMessage>();
  for (const m of existing) {
    if (m?.id) byId.set(m.id, m);
  }
  for (const m of incoming) {
    if (m?.id) byId.set(m.id, m);
  }
  const list = Array.from(byId.values());
  list.sort((a, b) => {
    const ta = typeof a.createdAt === 'number' ? a.createdAt : 0;
    const tb = typeof b.createdAt === 'number' ? b.createdAt : 0;
    if (ta && tb && ta !== tb) return ta - tb;
    return 0;
  });
  return list.slice(-100);
}

// Identity is assigned by the server (authenticated user or a signed guest
// actor cookie). The client only caches the server-returned peer id for UI
// comparisons; it never chooses the authoritative identity.
function getInitialPeerId(userId?: string): string {
  return userId ? `user-${userId}` : '';
}

function computeDisplaySeconds(timer?: RoomTimerState, nowMs = Date.now()): number {
  if (!timer) return 25 * 60;
  if (!timer.isRunning || timer.startedAtMs === null) {
    return Math.max(0, Math.round(timer.remainingSecAtPause));
  }
  const elapsed = Math.floor((nowMs - timer.startedAtMs) / 1000);
  return Math.max(0, timer.remainingSecAtPause - elapsed);
}

function formatMMSS(totalSec: number): string {
  const m = Math.floor(totalSec / 60);
  const s = totalSec % 60;
  return `${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
}

export const StudyRoomsView: React.FC<StudyRoomsViewProps> = ({ onNavigateToTab }) => {
  const { profile, user } = useAuth();
  const displayName = profile?.displayName || profile?.fullName || user?.fullName || 'Scholar';
  const peerIdRef = useRef<string>(getInitialPeerId(user?.id));

  const [rooms, setRooms] = useState<Room[]>([]);
  const [isLoadingRooms, setIsLoadingRooms] = useState(true);
  const [visibilityFilter, setVisibilityFilter] = useState<'all' | 'public' | 'private'>('all');
  const [activeRoomId, setActiveRoomId] = useState<string>('room-calculus');
  const [activeRoomState, setActiveRoomState] = useState<Room | null>(null);
  const [connectionState, setConnectionState] = useState<'connecting' | 'connected' | 'reconnecting'>('connecting');
  const [accessTickets, setAccessTickets] = useState<Record<string, string>>({});

  const [isCreateModalOpen, setIsCreateModalOpen] = useState(false);
  const [isJoinPrivateModalOpen, setIsJoinPrivateModalOpen] = useState(false);
  const [isPollModalOpen, setIsPollModalOpen] = useState(false);

  // Create room form state
  const [newTitle, setNewTitle] = useState('');
  const [newTopic, setNewTopic] = useState('');
  const [newVisibility, setNewVisibility] = useState<RoomVisibility>('public');
  const [newRoomCode, setNewRoomCode] = useState(() => generateRoomCode());
  const [newPassword, setNewPassword] = useState('');
  const [newMaxParticipants, setNewMaxParticipants] = useState<number>(12);
  const [createError, setCreateError] = useState<string | null>(null);
  const [roomBannerNotice, setRoomBannerNotice] = useState<string | null>(null);

  // Join private room modal state
  const [joinCode, setJoinCode] = useState('');
  const [joinPassword, setJoinPassword] = useState('');
  const [joinTargetRoomId, setJoinTargetRoomId] = useState<string | undefined>(undefined);
  const [joinError, setJoinError] = useState<string | null>(null);
  const [joiningPrivate, setJoiningPrivate] = useState(false);
  const [copiedCode, setCopiedCode] = useState(false);

  // Delete room modal state
  const [deleteConfirmRoom, setDeleteConfirmRoom] = useState<Room | null>(null);
  const [deletingRoom, setDeletingRoom] = useState(false);
  const [deleteError, setDeleteError] = useState<string | null>(null);

  const closeCreateRoom = useCallback(() => setIsCreateModalOpen(false), []);
  const closeJoinPrivate = useCallback(() => setIsJoinPrivateModalOpen(false), []);
  const closePollModal = useCallback(() => setIsPollModalOpen(false), []);
  const closeDeleteConfirm = useCallback(() => {
    if (!deletingRoom) setDeleteConfirmRoom(null);
  }, [deletingRoom]);

  const createDialogRef = useDialogA11y(isCreateModalOpen, closeCreateRoom);
  const joinDialogRef = useDialogA11y(isJoinPrivateModalOpen, closeJoinPrivate);
  const pollDialogRef = useDialogA11y(isPollModalOpen, closePollModal);
  const deleteDialogRef = useDialogA11y(Boolean(deleteConfirmRoom), closeDeleteConfirm);
  const createTitleId = React.useId();
  const joinTitleId = React.useId();
  const pollTitleId = React.useId();
  const deleteTitleId = React.useId();

  const [inputMsg, setInputMsg] = useState('');
  const [pollQuestion, setPollQuestion] = useState('');
  const [pollOptionsText, setPollOptionsText] = useState('Option A\nOption B\nOption C');
  const [displaySec, setDisplaySec] = useState<number>(25 * 60);

  // Competitive Room Sprint State
  const [sprintOpen, setSprintOpen] = useState(false);
  const [sprintQuestions, setSprintQuestions] = useState<QuestionBankItem[]>([]);
  const [sprintAnswers, setSprintAnswers] = useState<Record<string, any>>({});
  const [sprintScore, setSprintScore] = useState<{ correct: number; total: number } | null>(null);
  const [sprintLoading, setSprintLoading] = useState(false);

  const wsRef = useRef<WebSocket | null>(null);
  const activeRoomIdRef = useRef<string>(activeRoomId);
  const accessTicketsRef = useRef<Record<string, string>>({});
  const displayNameRef = useRef<string>(displayName);
  const reconnectTimerRef = useRef<number | null>(null);
  const messagesEndRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    activeRoomIdRef.current = activeRoomId;
  }, [activeRoomId]);

  useEffect(() => {
    accessTicketsRef.current = accessTickets;
  }, [accessTickets]);

  const roomsRef = useRef<Room[]>([]);
  useEffect(() => {
    roomsRef.current = rooms;
  }, [rooms]);

  useEffect(() => {
    displayNameRef.current = displayName;
    if (wsRef.current && wsRef.current.readyState === WebSocket.OPEN) {
      wsRef.current.send(JSON.stringify({ type: 'peer:update_name', displayName }));
    }
  }, [displayName]);

  useEffect(() => {
    if (user?.id) {
      peerIdRef.current = `user-${user.id}`;
    }
  }, [user?.id]);

  // Initial HTTP + Firestore hydration. The server returns the authoritative
  // actor peer id and also sets the signed guest actor cookie when needed.
  useEffect(() => {
    let mounted = true;
    Promise.all([
      fetch('/api/study-rooms', { credentials: 'include' }).then((r) => (r.ok ? r.json() : null)),
      fetchFirestoreStudyRooms(),
    ])
      .then(([apiData, fsRooms]) => {
        if (!mounted) return;
        if (typeof apiData?.actor?.peerId === 'string' && apiData.actor.peerId) {
          peerIdRef.current = apiData.actor.peerId;
        }
        const apiRooms: Room[] = Array.isArray(apiData?.rooms) ? apiData.rooms : [];
        const merged = new Map<string, Room>();
        apiRooms.forEach((r) => merged.set(r.id, r));
        fsRooms.forEach((fr) => {
          if (!merged.has(fr.id)) {
            merged.set(fr.id, {
              id: fr.id,
              title: fr.title,
              topic: fr.topic,
              color: fr.color || 'indigo',
              visibility: fr.visibility,
              roomCode: fr.visibility === 'public' ? fr.roomCode : null,
              hostName: fr.hostName || 'Host',
              isLocked: fr.visibility === 'private',
              peers: [],
              peerCount: fr.memberCount || 0,
              messages: [],
              timer: {
                mode: 'focus',
                durationSec: 25 * 60,
                remainingSecAtPause: 25 * 60,
                startedAtMs: null,
                isRunning: false,
                updatedBy: 'Room Timer',
              },
              activePoll: null,
            });
          }
        });
        const list = Array.from(merged.values());
        setRooms(list);
        const found = list.find((r) => r.id === activeRoomIdRef.current) || list.find((r) => !r.isLocked) || list[0];
        if (found) {
          setActiveRoomId(found.id);
          setActiveRoomState((prev) => prev || found);
        }
      })
      .catch(() => {})
      .finally(() => {
        if (mounted) setIsLoadingRooms(false);
      });
    return () => {
      mounted = false;
    };
  }, []);

  // Firestore message subscription backup when authenticated & unlocked.
  // Depend on the derived boolean locked flag (not the whole rooms array) so
  // unrelated rooms:list broadcasts don't tear down/recreate the listener.
  const activeRoomIsLocked = Boolean(
    rooms.find((r) => r.id === activeRoomId)?.isLocked && !accessTickets[activeRoomId]
  );
  useEffect(() => {
    if (!activeRoomId) return;
    if (activeRoomIsLocked) return;
    const unsub = subscribeFirestoreRoomMessages(activeRoomId, (fsMsgs) => {
      if (!fsMsgs.length) return;
      setActiveRoomState((prev) => {
        if (!prev || prev.id !== activeRoomId) return prev;
        const existingIds = new Set(prev.messages.map((m) => m.id));
        const additions = fsMsgs
          .filter((m) => !existingIds.has(m.id))
          .map((m) => ({
            id: m.id,
            roomId: m.roomId,
            peerId: m.senderUid,
            user: m.user,
            text: m.text,
            time: new Date(m.createdAt).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
          }));
        if (additions.length === 0) return prev;
        return { ...prev, messages: [...prev.messages, ...additions].slice(-100) };
      });
    });
    return () => unsub();
  }, [activeRoomId, activeRoomIsLocked]);

  const sendWsEvent = useCallback((payload: unknown) => {
    const ws = wsRef.current;
    if (ws && ws.readyState === WebSocket.OPEN) {
      ws.send(JSON.stringify(payload));
      return true;
    }
    return false;
  }, []);

  // WebSocket connection + exponential backoff reconnect
  useEffect(() => {
    let unmounted = false;
    let attempt = 0;
    let actorReady: Promise<unknown> | null = null;

    const connect = () => {
      if (unmounted) return;
      const protocol = window.location.protocol === 'https:' ? 'wss:' : 'ws:';
      // Establish the signed guest actor cookie before opening the socket so
      // REST and WS share one server-derived identity. The query-string peer
      // id is never used as proof of identity.
      const openSocket = () => {
        if (unmounted) return;
        const url = `${protocol}//${window.location.host}/ws/study-rooms?name=${encodeURIComponent(displayNameRef.current)}`;
        setConnectionState(attempt === 0 ? 'connecting' : 'reconnecting');
        const ws = new WebSocket(url);
        wsRef.current = ws;
        bindSocketHandlers(ws);
      };

      if (!actorReady) {
        actorReady = fetch('/api/study-rooms/actor', {
          method: 'POST',
          credentials: 'include',
          headers: buildApiHeaders(),
        })
          .then((r) => (r.ok ? r.json() : null))
          .then((data) => {
            if (data?.actor?.peerId) peerIdRef.current = data.actor.peerId;
          })
          .catch(() => null);
      }
      void actorReady.then(openSocket);
    };

    const bindSocketHandlers = (ws: WebSocket) => {

      ws.onopen = () => {
        if (unmounted) {
          ws.close();
          return;
        }
        attempt = 0;
        setConnectionState('connected');
        ws.send(
          JSON.stringify({
            type: 'room:join',
            roomId: activeRoomIdRef.current,
            displayName: displayNameRef.current,
            accessTicket: accessTicketsRef.current[activeRoomIdRef.current],
          })
        );
      };

      ws.onmessage = (event) => {
        let msg: any;
        try {
          msg = JSON.parse(event.data);
        } catch {
          return;
        }
        if (!msg || typeof msg.type !== 'string') return;

        switch (msg.type) {
          case 'rooms:list': {
            if (typeof msg.actor?.peerId === 'string' && msg.actor.peerId) {
              peerIdRef.current = msg.actor.peerId;
            } else if (typeof msg.selfPeer?.peerId === 'string' && msg.selfPeer.peerId) {
              peerIdRef.current = msg.selfPeer.peerId;
            }
            if (Array.isArray(msg.rooms)) {
              setRooms(msg.rooms);
            }
            break;
          }
          case 'room:state': {
            if (msg.room && msg.room.id === activeRoomIdRef.current) {
              setRoomBannerNotice(null);
              setActiveRoomState((prev) => {
                if (!prev || prev.id !== msg.room.id) return msg.room;
                return {
                  ...msg.room,
                  messages: mergeRoomMessages(prev.messages || [], msg.room.messages || []),
                };
              });
            }
            break;
          }
          case 'room:error': {
            if (msg.code === 'PRIVATE_ROOM_LOCKED' && msg.roomId) {
              setJoinTargetRoomId(msg.roomId);
              setJoinError(msg.error || 'Enter room code and password to unlock.');
              setIsJoinPrivateModalOpen(true);
            } else if (msg.code === 'ROOM_FULL' || msg.code === 'ROOM_KICKED' || msg.code === 'KICK_DENIED') {
              setRoomBannerNotice(msg.error || 'Unable to access this study room.');
            }
            break;
          }
          case 'room:kicked': {
            if (msg.roomId && msg.roomId === activeRoomIdRef.current) {
              setRoomBannerNotice(msg.error || 'You have been removed from this study room by the host.');
              const fallback =
                roomsRef.current.find((r) => r.id !== msg.roomId && !r.isLocked) ||
                roomsRef.current.find((r) => r.id !== msg.roomId) ||
                null;
              if (fallback) {
                setActiveRoomId(fallback.id);
                setActiveRoomState(fallback);
              }
            }
            break;
          }
          case 'room:presence': {
            if (msg.roomId === activeRoomIdRef.current) {
              setActiveRoomState((prev) =>
                prev ? { ...prev, peers: msg.peers || [], peerCount: msg.peerCount ?? 0 } : prev
              );
            }
            break;
          }
          case 'chat:message': {
            if (msg.roomId === activeRoomIdRef.current && msg.message) {
              setActiveRoomState((prev) => {
                if (!prev) return prev;
                if (prev.messages.some((m) => m.id === msg.message.id)) return prev;
                return {
                  ...prev,
                  messages: [...prev.messages, msg.message].slice(-100),
                };
              });
            }
            break;
          }
          case 'timer:update': {
            if (msg.roomId === activeRoomIdRef.current && msg.timer) {
              setActiveRoomState((prev) => (prev ? { ...prev, timer: msg.timer } : prev));
            }
            break;
          }
          case 'poll:update': {
            if (msg.roomId === activeRoomIdRef.current) {
              setActiveRoomState((prev) => (prev ? { ...prev, activePoll: msg.activePoll || null } : prev));
            }
            break;
          }
          case 'room:deleted': {
            const deletedId = msg.roomId;
            if (typeof deletedId === 'string') {
              const next = roomsRef.current.filter((r) => r.id !== deletedId);
              setRooms(next);
              if (activeRoomIdRef.current === deletedId) {
                const fallback = next.find((r) => !r.isLocked) || next[0] || null;
                setActiveRoomId(fallback ? fallback.id : '');
                setActiveRoomState(fallback);
              }
            }
            break;
          }
        }
      };

      ws.onclose = () => {
        if (unmounted) return;
        setConnectionState('reconnecting');
        const delayMs = Math.min(10000, 1000 * Math.pow(1.6, attempt));
        attempt += 1;
        reconnectTimerRef.current = window.setTimeout(connect, delayMs);
      };

      ws.onerror = () => {};
    };

    connect();

    return () => {
      unmounted = true;
      if (reconnectTimerRef.current) window.clearTimeout(reconnectTimerRef.current);
      if (wsRef.current) {
        wsRef.current.close();
        wsRef.current = null;
      }
    };
  }, []);

  // Poll room snapshot over HTTP while WebSocket is connecting or reconnecting
  useEffect(() => {
    if (connectionState === 'connected' || !activeRoomId) return;
    const ticket = accessTickets[activeRoomId];
    const pollId = window.setInterval(() => {
      fetch(`/api/study-rooms/${encodeURIComponent(activeRoomId)}`, {
        credentials: 'include',
        headers: ticket ? { 'x-room-ticket': ticket } : {},
      })
        .then((r) => (r.ok ? r.json() : null))
        .then((d) => {
          if (d?.room && d.room.id === activeRoomIdRef.current) {
            setActiveRoomState((prev) => {
              if (!prev || prev.id !== d.room.id) return d.room;
              return {
                ...d.room,
                messages: mergeRoomMessages(prev.messages || [], d.room.messages || []),
              };
            });
          }
        })
        .catch(() => {});
    }, 3500);
    return () => window.clearInterval(pollId);
  }, [connectionState, activeRoomId, accessTickets]);

  const handleSelectRoom = (roomId: string, ticketOverride?: string) => {
    const candidate = rooms.find((r) => r.id === roomId);
    const ticket = ticketOverride || accessTickets[roomId];
    if (candidate?.visibility === 'private' && candidate.isLocked && !ticket) {
      setJoinTargetRoomId(roomId);
      setJoinCode('');
      setJoinPassword('');
      setJoinError(null);
      setIsJoinPrivateModalOpen(true);
      return;
    }

    setActiveRoomId(roomId);
    if (candidate) setActiveRoomState(candidate);

    const sent = sendWsEvent({
      type: 'room:join',
      roomId,
      displayName,
      accessTicket: ticket,
    });
    if (!sent) {
      fetch(`/api/study-rooms/${encodeURIComponent(roomId)}`, {
        credentials: 'include',
        headers: ticket ? { 'x-room-ticket': ticket } : {},
      })
        .then((r) => (r.ok ? r.json() : null))
        .then((d) => {
          if (d?.room) setActiveRoomState(d.room);
        })
        .catch(() => {});
    }
  };

  useEffect(() => {
    const updateClock = () => {
      setDisplaySec(computeDisplaySeconds(activeRoomState?.timer));
    };
    updateClock();
    if (!activeRoomState?.timer?.isRunning) return;
    const interval = window.setInterval(updateClock, 250);
    return () => window.clearInterval(interval);
  }, [activeRoomState?.timer]);

  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
  }, [activeRoomState?.messages?.length]);

  const handleSend = async (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = inputMsg.trim();
    if (!trimmed || !activeRoomId) return;
    const msgId = `msg-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;
    const vis: RoomVisibility = activeRoom?.visibility === 'private' ? 'private' : 'public';

    const sent = sendWsEvent({
      type: 'chat:send',
      roomId: activeRoomId,
      id: msgId,
      text: trimmed,
    });

    if (sent) {
      setInputMsg('');
      void postFirestoreRoomMessage({
        roomId: activeRoomId,
        messageId: msgId,
        user: displayName,
        text: trimmed,
        visibility: vis,
      });
      return;
    }

    // HTTP fallback when WebSocket is reconnecting or proxied without WS upgrade
    try {
      const ticket = accessTickets[activeRoomId];
      const res = await fetch(`/api/study-rooms/${encodeURIComponent(activeRoomId)}/messages`, {
        method: 'POST',
        credentials: 'include',
        headers: buildApiHeaders(ticket ? { 'x-room-ticket': ticket } : undefined),
        body: JSON.stringify({
          id: msgId,
          peerId: peerIdRef.current,
          displayName,
          text: trimmed,
          ticket,
        }),
      });
      const data = await res.json().catch(() => ({}));
      if (res.ok && data?.message) {
        setInputMsg('');
        setActiveRoomState((prev) => {
          if (!prev || prev.id !== activeRoomId) return prev;
          if (prev.messages.some((m) => m.id === data.message.id)) return prev;
          return { ...prev, messages: [...prev.messages, data.message].slice(-100) };
        });
        void postFirestoreRoomMessage({
          roomId: activeRoomId,
          messageId: msgId,
          user: displayName,
          text: trimmed,
          visibility: vis,
        });
      }
    } catch {
      // Preserve draft text so user can retry
    }
  };

  const handleTimerControl = async (action: 'start' | 'pause' | 'reset' | 'set_mode', mode?: PomodoroMode) => {
    if (!activeRoomId) return;
    const sent = sendWsEvent({
      type: 'timer:control',
      roomId: activeRoomId,
      action,
      mode,
    });
    if (sent) return;

    try {
      const ticket = accessTickets[activeRoomId];
      const res = await fetch(`/api/study-rooms/${encodeURIComponent(activeRoomId)}/timer`, {
        method: 'POST',
        credentials: 'include',
        headers: buildApiHeaders(ticket ? { 'x-room-ticket': ticket } : undefined),
        body: JSON.stringify({
          peerId: peerIdRef.current,
          displayName,
          action,
          mode,
          ticket,
        }),
      });
      const data = await res.json().catch(() => ({}));
      if (res.ok && data?.timer) {
        setActiveRoomState((prev) => (prev && prev.id === activeRoomId ? { ...prev, timer: data.timer } : prev));
      }
    } catch {
      // Ignore transient HTTP fallback error
    }
  };

  const handleCreateRoom = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newTitle.trim() || !newTopic.trim()) return;
    setCreateError(null);

    const codeToSend = newVisibility === 'private' ? normalizeRoomCode(newRoomCode || generateRoomCode()) : generateRoomCode();
    if (newVisibility === 'private' && newPassword.trim().length < 4) {
      setCreateError('Please choose a password of at least 4 characters for your private room.');
      return;
    }

    try {
      const res = await fetch('/api/study-rooms', {
        method: 'POST',
        credentials: 'include',
        headers: buildApiHeaders(),
        body: JSON.stringify({
          title: newTitle.trim(),
          topic: newTopic.trim(),
          color: newVisibility === 'private' ? 'purple' : 'indigo',
          visibility: newVisibility,
          roomCode: codeToSend,
          password: newVisibility === 'private' ? newPassword.trim() : undefined,
          peerId: peerIdRef.current,
          hostName: displayName,
          maxParticipants: newMaxParticipants,
        }),
      });
      const data = await res.json();
      if (!res.ok || !data?.room) {
        setCreateError(data?.error || 'Could not create room.');
        return;
      }

      if (data.accessTicket) {
        setAccessTickets((prev) => ({ ...prev, [data.room.id]: data.accessTicket }));
      }

      // Mirror cleanly to Firestore when Firebase user is authenticated
      void createFirestoreStudyRoom({
        roomId: data.room.id,
        title: newTitle.trim(),
        topic: newTopic.trim(),
        color: newVisibility === 'private' ? 'purple' : 'indigo',
        visibility: newVisibility,
        roomCode: data.room.roomCode || codeToSend,
        password: newVisibility === 'private' ? newPassword.trim() : undefined,
        hostName: displayName,
      });

      const createdRoom: Room = { ...data.room, isHost: data.room.isHost ?? true };
      setRooms((prev) => [createdRoom, ...prev.filter((r) => r.id !== createdRoom.id)]);
      setNewTitle('');
      setNewTopic('');
      setNewPassword('');
      setNewRoomCode(generateRoomCode());
      setIsCreateModalOpen(false);
      handleSelectRoom(createdRoom.id, data.accessTicket || undefined);
    } catch {
      setCreateError('Network error while creating study room.');
    }
  };

  const handleConfirmDeleteRoom = async () => {
    if (!deleteConfirmRoom) return;
    const target = deleteConfirmRoom;
    setDeletingRoom(true);
    setDeleteError(null);
    try {
      const ticket = accessTickets[target.id];
      const res = await fetch(
        `/api/study-rooms/${encodeURIComponent(target.id)}`,
        {
          method: 'DELETE',
          credentials: 'include',
          headers: buildApiHeaders(ticket ? { 'x-room-ticket': ticket } : undefined, false),
        }
      );
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        setDeleteError(data?.error || 'Could not delete study room.');
        setDeletingRoom(false);
        return;
      }

      void deleteFirestoreStudyRoom(target.id);

      const nextRooms = roomsRef.current.filter((r) => r.id !== target.id);
      setRooms(nextRooms);
      if (activeRoomIdRef.current === target.id) {
        const fallback = nextRooms.find((r) => !r.isLocked) || nextRooms[0] || null;
        setActiveRoomId(fallback ? fallback.id : '');
        setActiveRoomState(fallback);
        if (fallback) {
          sendWsEvent({
            type: 'room:join',
            roomId: fallback.id,
            displayName,
            accessTicket: accessTicketsRef.current[fallback.id],
          });
        }
      }

      setAccessTickets((prev) => {
        const copy = { ...prev };
        delete copy[target.id];
        return copy;
      });
      setDeleteConfirmRoom(null);
    } catch {
      setDeleteError('Network error while deleting study room.');
    } finally {
      setDeletingRoom(false);
    }
  };

  const handleJoinPrivateRoom = async (e: React.FormEvent) => {
    e.preventDefault();
    const cleanCode = normalizeRoomCode(joinCode);
    const cleanPassword = joinPassword.trim();
    if (!cleanCode || !cleanPassword) {
      setJoinError('Enter both the Room Code and Password.');
      return;
    }
    setJoiningPrivate(true);
    setJoinError(null);

    try {
      const res = await fetch('/api/study-rooms/join-private', {
        method: 'POST',
        credentials: 'include',
        headers: buildApiHeaders(),
        body: JSON.stringify({
          roomCode: cleanCode,
          password: cleanPassword,
          roomId: joinTargetRoomId,
          peerId: peerIdRef.current,
          displayName,
        }),
      });
      const data = await res.json();

      if (res.ok && data?.room && data?.accessTicket) {
        setAccessTickets((prev) => ({ ...prev, [data.room.id]: data.accessTicket }));
        setRooms((prev) => [data.room, ...prev.filter((r) => r.id !== data.room.id)]);
        void joinFirestorePrivateRoom(cleanCode, cleanPassword, displayName);
        setIsJoinPrivateModalOpen(false);
        setJoinCode('');
        setJoinPassword('');
        setJoinTargetRoomId(undefined);
        handleSelectRoom(data.room.id, data.accessTicket);
        return;
      }

      // Fallback verification directly against Firestore invite hash if room lives in Firestore only
      const fsRoom = await joinFirestorePrivateRoom(cleanCode, cleanPassword, displayName);
      if (fsRoom) {
        const unlockedRoom: Room = {
          id: fsRoom.id,
          title: fsRoom.title,
          topic: fsRoom.topic,
          color: fsRoom.color || 'purple',
          visibility: 'private',
          roomCode: fsRoom.roomCode,
          hostName: fsRoom.hostName || 'Host',
          isLocked: false,
          peers: [],
          peerCount: fsRoom.memberCount || 1,
          messages: [],
          timer: {
            mode: 'focus',
            durationSec: 25 * 60,
            remainingSecAtPause: 25 * 60,
            startedAtMs: null,
            isRunning: false,
            updatedBy: 'Room Timer',
          },
          activePoll: null,
        };
        setRooms((prev) => [unlockedRoom, ...prev.filter((r) => r.id !== unlockedRoom.id)]);
        setIsJoinPrivateModalOpen(false);
        setActiveRoomId(unlockedRoom.id);
        setActiveRoomState(unlockedRoom);
        return;
      }

      setJoinError(data?.error || 'Invalid room code or password.');
    } catch {
      setJoinError('Network error while verifying private room credentials.');
    } finally {
      setJoiningPrivate(false);
    }
  };

  const handleCreatePoll = async (e: React.FormEvent) => {
    e.preventDefault();
    const options = pollOptionsText
      .split('\n')
      .map((l) => l.trim())
      .filter(Boolean)
      .slice(0, 4);
    if (!pollQuestion.trim() || options.length < 2 || !activeRoomId) return;
    const pollId = `poll-${Date.now()}`;
    const question = pollQuestion.trim();
    const sent = sendWsEvent({
      type: 'poll:create',
      roomId: activeRoomId,
      id: pollId,
      question,
      options,
    });
    if (!sent) {
      try {
        const ticket = accessTickets[activeRoomId];
        const res = await fetch(`/api/study-rooms/${encodeURIComponent(activeRoomId)}/polls`, {
          method: 'POST',
          credentials: 'include',
          headers: buildApiHeaders(ticket ? { 'x-room-ticket': ticket } : undefined),
          body: JSON.stringify({
            id: pollId,
            peerId: peerIdRef.current,
            displayName,
            question,
            options,
            ticket,
          }),
        });
        const data = await res.json().catch(() => ({}));
        if (res.ok && data?.activePoll) {
          setActiveRoomState((prev) =>
            prev && prev.id === activeRoomId ? { ...prev, activePoll: data.activePoll } : prev
          );
        }
      } catch {
        // Ignore transient fallback error
      }
    }
    setPollQuestion('');
    setIsPollModalOpen(false);
  };

  const handleVotePoll = async (optionIndex: number) => {
    if (!activeRoomState?.activePoll || !activeRoomId) return;
    const pollId = activeRoomState.activePoll.id;
    const sent = sendWsEvent({
      type: 'poll:vote',
      roomId: activeRoomId,
      pollId,
      optionIndex,
    });
    if (sent) return;

    try {
      const ticket = accessTickets[activeRoomId];
      const res = await fetch(`/api/study-rooms/${encodeURIComponent(activeRoomId)}/polls/vote`, {
        method: 'POST',
        credentials: 'include',
        headers: buildApiHeaders(ticket ? { 'x-room-ticket': ticket } : undefined),
        body: JSON.stringify({
          peerId: peerIdRef.current,
          pollId,
          optionIndex,
          ticket,
        }),
      });
      const data = await res.json().catch(() => ({}));
      if (res.ok && data?.activePoll) {
        setActiveRoomState((prev) =>
          prev && prev.id === activeRoomId ? { ...prev, activePoll: data.activePoll } : prev
        );
      }
    } catch {
      // Ignore transient fallback error
    }
  };

  const handleKickPeer = async (targetPeerId: string) => {
    if (!activeRoomId || !targetPeerId) return;
    const sent = sendWsEvent({
      type: 'peer:kick',
      roomId: activeRoomId,
      targetPeerId,
    });
    if (sent) return;

    try {
      const res = await fetch(`/api/study-rooms/${encodeURIComponent(activeRoomId)}/kick`, {
        method: 'POST',
        credentials: 'include',
        headers: buildApiHeaders(),
        body: JSON.stringify({ targetPeerId }),
      });
      if (res.ok) {
        setActiveRoomState((prev) =>
          prev && prev.id === activeRoomId
            ? {
                ...prev,
                peers: prev.peers.filter((p) => p.peerId !== targetPeerId),
                peerCount: Math.max(0, prev.peerCount - 1),
              }
            : prev
        );
      }
    } catch {
      // Ignore transient HTTP fallback error
    }
  };

  const handleLaunchRoomSprint = async () => {
    setSprintLoading(true);
    setSprintScore(null);
    setSprintAnswers({});
    try {
      const session = await LearningClient.startPracticeSession(
        {
          questionCount: 3,
          timed: true,
          difficultyMode: 'medium',
          mode: 'standard',
        },
        { allowGuestFallback: true }
      );
      setSprintQuestions(session.questions || []);
      setSprintOpen(true);
    } catch {
      setSprintQuestions([]);
    } finally {
      setSprintLoading(false);
    }
  };

  const handleFinishRoomSprint = async () => {
    const correct = sprintQuestions.filter((q) =>
      gradeQuestionAnswer(q, sprintAnswers[q.id])
    ).length;
    setSprintScore({ correct, total: sprintQuestions.length });
    if (activeRoomId && sprintQuestions.length > 0) {
      const scoreText = `[Study Arena Sprint] Scored ${correct}/${sprintQuestions.length}!`;
      sendWsEvent({
        type: 'chat:send',
        roomId: activeRoomId,
        id: `msg-${Date.now()}-sprint`,
        text: scoreText,
      });
    }
  };

  const filteredRooms = rooms.filter((r) => {
    if (visibilityFilter === 'public') return (r.visibility || 'public') === 'public';
    if (visibilityFilter === 'private') return r.visibility === 'private';
    return true;
  });

  const activeRoom = activeRoomState || rooms.find((r) => r.id === activeRoomId) || rooms[0];
  const currentMessages = activeRoom?.messages || [];
  const activePeers = activeRoom?.peers || [];
  const timer = activeRoom?.timer;
  const activePoll = activeRoom?.activePoll || null;

  const totalPollVotes = activePoll
    ? Object.values(activePoll.votes || {}).reduce((acc, arr) => acc + (arr?.length || 0), 0)
    : 0;

  return (
    <div className="max-w-7xl mx-auto space-y-6 animate-in fade-in duration-200 pb-12">
      {/* Header Banner */}
      <div className="rounded-2xl bg-[#191536] dark:bg-surface text-white p-6 sm:p-8 elev-3 border border-brand dark:border-line flex flex-col lg:flex-row lg:items-center justify-between gap-6">
        <div className="space-y-2">
          <div className="flex flex-wrap items-center gap-2">
            <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-lg bg-[#2A2452] dark:bg-subtle text-xs font-bold text-brand-text border border-tint-strong dark:border-line sm:whitespace-nowrap">
              <Users className="w-3.5 h-3.5 text-[#00B8A9]" />
              <span>Public & Private Study Rooms • Firebase Synced</span>
            </div>
            <div
              className={`inline-flex items-center gap-1.5 px-3 py-1 rounded-lg text-xs font-bold border sm:whitespace-nowrap ${
                connectionState === 'connected'
                  ? 'bg-[#DDF7ED] dark:bg-[#0D2E23] text-emerald-900 dark:text-emerald-300 border-[#34B88A] dark:border-[#1E6F54]'
                  : 'bg-[#FFF0C7] dark:bg-[#2F2107] text-amber-900 dark:text-amber-300 border-[#E6B84D] dark:border-[#996B15]'
              }`}
            >
              {connectionState === 'connected' ? <Wifi className="w-3.5 h-3.5" /> : <WifiOff className="w-3.5 h-3.5" />}
              <span>
                {connectionState === 'connected'
                  ? 'Live Sync Active'
                  : connectionState === 'connecting'
                  ? 'Connecting...'
                  : 'Reconnecting...'}
              </span>
            </div>
          </div>
          <h1 className="text-2xl sm:text-3xl font-black tracking-tight text-white">Live STEM Study Rooms</h1>
          <p className="text-sm text-[#D7D0FF] dark:text-ink-soft max-w-2xl">
            Study openly in public rooms or launch password-protected private rooms with an invite code and Firebase sync.
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2 shrink-0">
          <Button
            variant="outline"
            size="md"
            onClick={() => {
              setJoinTargetRoomId(undefined);
              setJoinError(null);
              setIsJoinPrivateModalOpen(true);
            }}
            leftIcon={<KeyRound className="w-4 h-4" />}
            className="min-h-[44px] border border-tint-strong dark:border-line bg-tint dark:bg-subtle text-white hover:bg-[#362E69] dark:hover:bg-hover font-bold"
          >
            Join Private Room
          </Button>
          <Button
            variant="primary"
            size="md"
            onClick={() => {
              setCreateError(null);
              setNewRoomCode(generateRoomCode());
              setIsCreateModalOpen(true);
            }}
            leftIcon={<Plus className="w-4 h-4" />}
            className="min-h-[44px] font-bold"
          >
            Create Room
          </Button>
        </div>
      </div>

      {roomBannerNotice && (
        <div className="p-3.5 rounded-2xl bg-danger-soft border border-line flex items-center justify-between gap-3 text-xs text-danger font-semibold">
          <div className="flex items-center gap-2">
            <AlertCircle className="w-4 h-4 shrink-0" />
            <span>{roomBannerNotice}</span>
          </div>
          <button
            type="button"
            onClick={() => setRoomBannerNotice(null)}
            aria-label="Dismiss room notice"
            className="p-1 rounded-lg hover:bg-hover cursor-pointer"
          >
            <X className="w-3.5 h-3.5" />
          </button>
        </div>
      )}

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* Rooms Sidebar */}
        <div className="space-y-3">
          <div className="flex items-center justify-between gap-2 px-1">
            <div className="flex items-center gap-1 p-1 rounded-xl bg-subtle dark:bg-surface border border-line">
              {(['all', 'public', 'private'] as const).map((filter) => (
                <button
                  key={filter}
                  type="button"
                  onClick={() => setVisibilityFilter(filter)}
                  className={`px-2.5 py-1 rounded-lg text-caption font-bold capitalize cursor-pointer transition ${
                    visibilityFilter === filter
                      ? 'bg-action text-white'
                      : 'text-ink-soft hover:text-ink'
                  }`}
                >
                  {filter}
                </button>
              ))}
            </div>
            <button
              type="button"
              onClick={() => {
                setNewRoomCode(generateRoomCode());
                setIsCreateModalOpen(true);
              }}
              className="text-xs font-bold text-brand-text hover:underline flex items-center gap-1 cursor-pointer"
            >
              <Plus className="w-3.5 h-3.5" />
              <span>New</span>
            </button>
          </div>

          <div className="space-y-2.5">
            {isLoadingRooms ? (
              <div className="flex items-center justify-center gap-2 p-6 rounded-2xl border border-line bg-surface text-xs font-bold text-ink-soft" role="status">
                <Loader2 className="w-4 h-4 animate-spin shrink-0" />
                <span>Loading study rooms…</span>
              </div>
            ) : filteredRooms.length === 0 ? (
              <div className="p-6 rounded-2xl border border-dashed border-line bg-surface text-center space-y-1.5">
                <p className="text-sm font-bold text-ink">
                  {visibilityFilter === 'private' ? 'No private rooms yet' : 'No study rooms available'}
                </p>
                <p className="text-xs text-ink-soft">
                  {visibilityFilter === 'private'
                    ? 'Create a password-protected room to study privately with an invite code.'
                    : 'Create the first room to start a live study session.'}
                </p>
              </div>
            ) : null}
            {filteredRooms.map((room) => {
              const isPrivate = room.visibility === 'private';
              const isLocked = Boolean(isPrivate && room.isLocked && !accessTickets[room.id]);
              const isActive = activeRoomId === room.id;
              return (
                <div
                  key={room.id}
                  className={`w-full rounded-2xl border transition-all flex items-stretch gap-1 ${
                    isActive
                      ? 'bg-action text-white border-brand shadow-md'
                      : 'bg-surface border-line text-ink hover:border-brand'
                  }`}
                >
                  <button
                    type="button"
                    onClick={() => handleSelectRoom(room.id)}
                    className="flex-1 min-w-0 text-left p-4 cursor-pointer flex items-center justify-between"
                  >
                    <div className="space-y-1 min-w-0 pr-2">
                      <div className="flex items-center gap-2">
                        {isPrivate ? (
                          <Lock className={`w-3.5 h-3.5 shrink-0 ${isActive ? 'text-amber-200' : 'text-amber-500'}`} />
                        ) : (
                          <Globe className={`w-3.5 h-3.5 shrink-0 ${isActive ? 'text-emerald-200' : 'text-emerald-500'}`} />
                        )}
                        <h4 className="font-bold text-sm truncate">{room.title}</h4>
                      </div>
                      <p className={`text-caption truncate ${isActive ? 'text-[#EDEDF8]' : 'text-ink-soft'}`}>
                        Topic: {room.topic}
                      </p>
                    </div>
                    <div
                      className={`px-2.5 py-1 rounded-xl text-caption font-bold shrink-0 tabular-nums ${
                        isActive
                          ? 'bg-[#4737C9] text-white'
                          : 'bg-canvas dark:bg-subtle text-ink-soft'
                      }`}
                    >
                      {isLocked
                        ? 'Locked'
                        : room.maxParticipants
                        ? `${room.peerCount}/${room.maxParticipants} Online`
                        : `${room.peerCount} Online`}
                    </div>
                  </button>
                  {room.isHost && (
                    <button
                      type="button"
                      onClick={() => {
                        setDeleteError(null);
                        setDeleteConfirmRoom(room);
                      }}
                      aria-label={`Delete ${room.title}`}
                      title="Delete your study room"
                      className={`px-3 flex items-center justify-center rounded-r-2xl transition cursor-pointer shrink-0 ${
                        isActive
                          ? 'text-[#F5F5FB] hover:text-white hover:bg-rose-700'
                          : 'text-rose-600 dark:text-rose-400 hover:bg-[#FFE0E2] dark:hover:bg-[#361116]'
                      }`}
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  )}
                </div>
              );
            })}
          </div>
        </div>

        {/* Active Room Area */}
        <div className="lg:col-span-2 space-y-4">
          {/* Private Room Invite Code Banner */}
          {activeRoom?.visibility === 'private' && activeRoom.roomCode && (
            <div className="p-3.5 rounded-2xl bg-tint dark:bg-surface border border-tint-strong flex flex-wrap items-center justify-between gap-3">
              <div className="flex items-center gap-2 text-xs">
                <Lock className="w-4 h-4 text-brand-text" />
                <span className="font-bold text-ink">Private Room Invite Code:</span>
                <code className="px-2.5 py-0.5 rounded-lg bg-surface dark:bg-subtle font-mono font-black text-brand-text border border-line">
                  {activeRoom.roomCode}
                </code>
              </div>
              <button
                type="button"
                onClick={() => {
                  navigator.clipboard?.writeText(activeRoom.roomCode || '');
                  setCopiedCode(true);
                  setTimeout(() => setCopiedCode(false), 2000);
                }}
                className="min-h-[38px] px-3 py-1.5 rounded-xl bg-action hover:bg-action-hover border border-action text-white dark:border-action dark:text-white text-xs font-bold flex items-center gap-1.5 cursor-pointer"
              >
                {copiedCode ? <Check className="w-3.5 h-3.5" /> : <Copy className="w-3.5 h-3.5" />}
                <span>{copiedCode ? 'Copied Code' : 'Copy Code'}</span>
              </button>
            </div>
          )}

          {/* Synchronized Group Pomodoro Timer */}
          <div className="rounded-2xl bg-surface border border-line p-4 sm:p-5 elev-1 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <div className="flex items-center gap-3">
              <div className="w-11 h-11 rounded-2xl bg-tint dark:bg-subtle border border-line flex items-center justify-center text-brand-text shrink-0">
                <Timer className="w-5 h-5" />
              </div>
              <div>
                <div className="flex items-center gap-2">
                  <span className="text-xs font-bold uppercase tracking-wider text-ink-soft">
                    Synced Room Timer
                  </span>
                  <span className="text-caption font-bold px-2 py-0.5 rounded-lg border border-tint-strong bg-tint dark:bg-subtle text-brand-text whitespace-nowrap">
                    {timer?.mode === 'short_break'
                      ? 'Short Break'
                      : timer?.mode === 'long_break'
                      ? 'Long Break'
                      : 'Deep Focus'}
                  </span>
                </div>
                <div className="flex items-baseline gap-2.5 mt-0.5">
                  <span className="text-2xl font-black font-mono tabular-nums text-ink dark:text-white">
                    {formatMMSS(displaySec)}
                  </span>
                  <span className="text-caption text-ink-soft">
                    Updated by {timer?.updatedBy || 'Room Timer'}
                  </span>
                </div>
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-1.5">
              {(['focus', 'short_break', 'long_break'] as PomodoroMode[]).map((mode) => (
                <button
                  type="button"
                  key={mode}
                  onClick={() => handleTimerControl('set_mode', mode)}
                  className={`px-2.5 py-1.5 rounded-xl text-caption font-bold transition cursor-pointer ${
                    timer?.mode === mode
                      ? 'bg-action text-white'
                      : 'bg-canvas dark:bg-subtle text-ink-soft'
                  }`}
                >
                  {mode === 'focus' ? '25m' : mode === 'short_break' ? '5m' : '15m'}
                </button>
              ))}
              <button
                type="button"
                onClick={() => handleTimerControl(timer?.isRunning ? 'pause' : 'start')}
                className="px-3 py-1.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold flex items-center gap-1 cursor-pointer"
              >
                {timer?.isRunning ? <Pause className="w-3.5 h-3.5" /> : <Play className="w-3.5 h-3.5" />}
                <span>{timer?.isRunning ? 'Pause' : 'Start'}</span>
              </button>
              <button
                type="button"
                onClick={() => handleTimerControl('reset')}
                aria-label="Reset synchronized timer"
                className="p-1.5 rounded-xl border border-line text-ink-soft hover:text-ink dark:hover:text-white cursor-pointer"
              >
                <RotateCcw className="w-4 h-4" />
              </button>
            </div>
          </div>

          {/* Live Room Poll */}
          {activePoll && (
            <div className="rounded-2xl bg-subtle dark:bg-surface border border-line p-4 space-y-2.5">
              <div className="flex items-center justify-between gap-2">
                <div className="text-xs font-black text-ink flex items-center gap-1.5">
                  <BarChart3 className="w-4 h-4 text-brand-text" />
                  <span>Live Room Poll: {activePoll.question}</span>
                </div>
                <span className="text-caption font-bold text-brand-text tabular-nums">
                  {totalPollVotes} vote{totalPollVotes === 1 ? '' : 's'}
                </span>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                {activePoll.options.map((opt, idx) => {
                  const voters = activePoll.votes?.[idx] || [];
                  const pct = totalPollVotes > 0 ? Math.round((voters.length / totalPollVotes) * 100) : 0;
                  const votedHere = voters.includes(peerIdRef.current);
                  return (
                    <button
                      type="button"
                      key={idx}
                      onClick={() => handleVotePoll(idx)}
                      className={`relative overflow-hidden text-left p-2.5 rounded-xl border text-xs font-semibold transition-colors cursor-pointer ${
                        votedHere
                          ? 'border-brand bg-tint text-brand-text ring-1 ring-brand'
                          : 'border-line bg-surface hover:bg-hover text-ink'
                      }`}
                    >
                      <div className="relative flex items-center justify-between gap-2">
                        <span className="truncate">{opt}</span>
                        <span className="font-mono text-caption font-bold shrink-0 tabular-nums">{pct}%</span>
                      </div>
                    </button>
                  );
                })}
              </div>
            </div>
          )}

          {/* Chat Container */}
          <div className="rounded-2xl bg-surface border border-line elev-2 flex flex-col h-[460px]">
            <div className="p-4 sm:p-5 border-b border-line flex flex-wrap items-center justify-between gap-3">
              <div className="flex items-center gap-2.5 min-w-0">
                <span className="w-3 h-3 rounded-full bg-emerald-500 shrink-0" />
                <div className="min-w-0">
                  <h3 className="font-black text-ink text-sm sm:text-base truncate">
                    {activeRoom?.title || 'Study Room'}
                  </h3>
                  <div className="flex flex-wrap items-center gap-1.5 mt-1">
                    {activePeers.length === 0 ? (
                      <span className="text-caption text-ink-soft">Ready for peer collaboration</span>
                    ) : (
                      activePeers.slice(0, 6).map((p) => (
                        <span
                          key={p.peerId}
                          className="inline-flex items-center gap-1 px-2 py-0.5 rounded-lg border border-line text-caption font-bold bg-subtle text-ink whitespace-nowrap"
                        >
                          <span className="w-2 h-2 rounded-full" style={{ backgroundColor: p.color }} />
                          <span>{p.displayName}</span>
                          {activeRoom?.isHost && p.peerId !== peerIdRef.current && (
                            <button
                              type="button"
                              onClick={() => void handleKickPeer(p.peerId)}
                              title={`Remove ${p.displayName} from room`}
                              aria-label={`Remove ${p.displayName} from room`}
                              className="ml-0.5 text-ink-soft hover:text-rose-600 cursor-pointer"
                            >
                              <UserX className="w-3 h-3" />
                            </button>
                          )}
                        </span>
                      ))
                    )}
                  </div>
                </div>
              </div>

              <div className="flex items-center gap-2 shrink-0 flex-wrap">
                <button
                  type="button"
                  disabled={sprintLoading || Boolean(activeRoom?.isLocked)}
                  onClick={handleLaunchRoomSprint}
                  className="min-h-[38px] px-3 py-1.5 rounded-xl bg-amber-500/15 text-amber-800 dark:text-amber-300 text-xs font-bold flex items-center gap-1.5 border border-amber-500/35 cursor-pointer shrink-0"
                >
                  <Swords className="w-3.5 h-3.5" />
                  <span>{sprintLoading ? 'Starting...' : 'Study Arena Sprint'}</span>
                </button>
                <button
                  type="button"
                  onClick={() => setIsPollModalOpen(true)}
                  className="min-h-[38px] px-3 py-1.5 rounded-xl bg-tint dark:bg-subtle text-brand-text text-xs font-bold flex items-center gap-1.5 border border-line cursor-pointer shrink-0"
                >
                  <BarChart3 className="w-3.5 h-3.5" />
                  <span>Launch Poll</span>
                </button>
                {activeRoom?.isHost && (
                  <button
                    type="button"
                    onClick={() => {
                      setDeleteError(null);
                      setDeleteConfirmRoom(activeRoom);
                    }}
                    className="min-h-[38px] px-3 py-1.5 rounded-xl bg-[#FFE0E2] dark:bg-[#361116] text-rose-700 dark:text-rose-300 text-xs font-bold flex items-center gap-1.5 border border-[#E86D72] dark:border-[#8F2833] hover:bg-[#FFD0D4] dark:hover:bg-[#4A181F] cursor-pointer shrink-0"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                    <span>Delete Room</span>
                  </button>
                )}
              </div>
            </div>

            <div className="flex-1 p-4 overflow-y-auto space-y-3">
              {currentMessages.length === 0 ? (
                <div className="h-full flex flex-col items-center justify-center text-center text-ink-muted space-y-2">
                  <Users className="w-8 h-8" />
                  <p className="text-xs">No messages in this room yet. Say hello or share a derivation!</p>
                </div>
              ) : (
                currentMessages.map((m) => (
                  <div
                    key={m.id}
                    className={`p-3 rounded-2xl border space-y-1 ${
                      m.peerId === peerIdRef.current
                        ? 'bg-tint border-brand dark:border-tint-strong'
                        : 'bg-subtle border-line'
                    }`}
                  >
                    <div className="flex items-center justify-between">
                      <span className="text-xs font-bold text-ink">{m.user}</span>
                      <span className="text-caption text-ink-muted font-mono tabular-nums">{m.time}</span>
                    </div>
                    <p className="text-xs text-ink-soft leading-relaxed">{m.text}</p>
                  </div>
                ))
              )}
              <div ref={messagesEndRef} />
            </div>

            <form onSubmit={handleSend} className="p-4 border-t border-line flex gap-2">
              <input
                type="text"
                placeholder={`Chat in ${activeRoom?.title || 'Study Room'}...`}
                value={inputMsg}
                onChange={(e) => setInputMsg(e.target.value)}
                disabled={Boolean(activeRoom?.isLocked)}
                className="flex-1 min-h-[44px] px-4 py-2.5 rounded-xl border border-line bg-subtle text-xs text-ink focus:outline-none focus:ring-2 focus:ring-brand disabled:bg-tint dark:disabled:bg-surface disabled:text-ink-muted disabled:cursor-not-allowed"
              />
              <Button
                type="submit"
                variant="primary"
                size="sm"
                disabled={Boolean(activeRoom?.isLocked) || !inputMsg.trim()}
                leftIcon={<Send className="w-3.5 h-3.5" />}
                className="min-h-[44px]"
              >
                Send
              </Button>
            </form>
          </div>

          {sprintOpen && sprintQuestions.length > 0 && (
            <div className="rounded-2xl bg-surface border border-amber-500/40 p-5 space-y-4 elev-2">
              <div className="flex items-center justify-between gap-2 border-b border-line pb-3">
                <div>
                  <div className="text-caption font-bold uppercase tracking-wider text-amber-600 dark:text-amber-400">
                    Study Arena Live Challenge
                  </div>
                  <h4 className="text-sm font-black text-ink dark:text-white">
                    3-Question Peer Sprint
                  </h4>
                </div>
                <button
                  type="button"
                  onClick={() => setSprintOpen(false)}
                  aria-label="Close room sprint"
                  className="p-1.5 rounded-lg text-ink-muted cursor-pointer"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>

              {sprintScore ? (
                <div className="p-4 rounded-xl bg-emerald-500/10 border border-emerald-500/30 text-center space-y-2">
                  <div className="text-lg font-black text-ink dark:text-white tabular-nums">
                    Sprint Score: {sprintScore.correct} / {sprintScore.total}
                  </div>
                  <p className="text-xs text-ink-soft">
                    Shared automatically with peers in {activeRoom?.title || 'this room'}.
                  </p>
                </div>
              ) : (
                <div className="space-y-3">
                  {sprintQuestions.map((sq, idx) => (
                    <div key={sq.id} className="p-3.5 rounded-xl bg-subtle space-y-2">
                      <div className="text-xs font-bold text-ink dark:text-white">
                        Q{idx + 1}. {sq.questionText}
                      </div>
                      {sq.options && sq.options.length > 0 ? (
                        <div className="grid grid-cols-1 sm:grid-cols-2 gap-1.5">
                          {sq.options.map((opt, oIdx) => (
                            <button
                              key={oIdx}
                              type="button"
                              onClick={() => setSprintAnswers((prev) => ({ ...prev, [sq.id]: opt }))}
                              className={`min-h-[38px] px-3 py-1.5 rounded-lg border text-left text-xs cursor-pointer ${
                                sprintAnswers[sq.id] === opt
                                  ? 'border-brand bg-tint dark:bg-hover font-bold'
                                  : 'border-line bg-surface'
                              }`}
                            >
                              {opt}
                            </button>
                          ))}
                        </div>
                      ) : (
                        <input
                          type="text"
                          value={sprintAnswers[sq.id] || ''}
                          onChange={(e) => setSprintAnswers((prev) => ({ ...prev, [sq.id]: e.target.value }))}
                          placeholder="Answer..."
                          className="w-full min-h-[38px] px-3 py-1.5 rounded-lg border border-line bg-surface text-xs"
                        />
                      )}
                    </div>
                  ))}
                  <div className="flex justify-end">
                    <button
                      type="button"
                      onClick={handleFinishRoomSprint}
                      className="min-h-[40px] px-4 py-2 rounded-xl bg-action text-white text-xs font-bold cursor-pointer"
                    >
                      Finish &amp; Post Score
                    </button>
                  </div>
                </div>
              )}
            </div>
          )}
        </div>
      </div>

      {/* Create Room Modal (Public or Private with Room Code & Password) */}
      {isCreateModalOpen && (
        <div
          className="fixed inset-0 z-50 bg-scrim flex items-center justify-center p-4 animate-in fade-in"
          onClick={(e) => {
            if (e.target === e.currentTarget) setIsCreateModalOpen(false);
          }}
        >
          <div
            ref={createDialogRef}
            role="dialog"
            aria-modal="true"
            aria-labelledby={createTitleId}
            tabIndex={-1}
            className="w-full max-w-md rounded-2xl bg-surface border border-line elev-3 p-6 sm:p-8 space-y-5 max-h-[90vh] overflow-y-auto"
          >
            <div className="flex items-center justify-between border-b border-line pb-4">
              <h3 id={createTitleId} className="text-base font-black text-ink flex items-center gap-2">
                <Users className="w-5 h-5 text-brand-text" />
                <span>Create Collaborative Study Room</span>
              </h3>
              <button
                type="button"
                onClick={() => setIsCreateModalOpen(false)}
                className="min-w-[44px] min-h-[44px] flex items-center justify-center rounded-xl text-ink-soft hover:bg-canvas dark:hover:bg-subtle cursor-pointer"
                aria-label="Close create room dialog"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <form onSubmit={handleCreateRoom} className="space-y-4">
              {createError && (
                <div className="p-3 rounded-xl bg-rose-50 dark:bg-[#361116] text-xs text-rose-600 dark:text-rose-300 font-semibold">
                  {createError}
                </div>
              )}

              {/* Visibility Toggle */}
              <div className="grid grid-cols-2 gap-2">
                <button
                  type="button"
                  onClick={() => setNewVisibility('public')}
                  className={`p-3 rounded-2xl border text-left transition cursor-pointer ${
                    newVisibility === 'public'
                      ? 'bg-action border-brand text-white'
                      : 'bg-canvas dark:bg-subtle border-line text-ink'
                  }`}
                >
                  <div className="flex items-center gap-1.5 text-xs font-black">
                    <Globe className="w-4 h-4" /> Public Room
                  </div>
                  <p className={`text-caption mt-0.5 ${newVisibility === 'public' ? 'text-[#EDEDF8]' : 'text-ink-soft'}`}>
                    Open to all scholars
                  </p>
                </button>
                <button
                  type="button"
                  onClick={() => setNewVisibility('private')}
                  className={`p-3 rounded-2xl border text-left transition cursor-pointer ${
                    newVisibility === 'private'
                      ? 'bg-action border-brand text-white'
                      : 'bg-canvas dark:bg-subtle border-line text-ink'
                  }`}
                >
                  <div className="flex items-center gap-1.5 text-xs font-black">
                    <Lock className="w-4 h-4" /> Private Room
                  </div>
                  <p className={`text-caption mt-0.5 ${newVisibility === 'private' ? 'text-[#EDEDF8]' : 'text-ink-soft'}`}>
                    Code & password locked
                  </p>
                </button>
              </div>

              <div className="space-y-1.5">
                <label className="text-xs font-bold text-ink">Room Title</label>
                <input
                  type="text"
                  required
                  maxLength={80}
                  placeholder="e.g., Quantum Physics & Wave Packets"
                  value={newTitle}
                  onChange={(e) => setNewTitle(e.target.value)}
                  className="w-full px-4 py-2.5 rounded-xl border border-line bg-[#FAF9FF] dark:bg-subtle text-xs text-ink"
                />
              </div>

              <div className="space-y-1.5">
                <label className="text-xs font-bold text-ink">Subject / Focus Topic</label>
                <input
                  type="text"
                  required
                  maxLength={100}
                  placeholder="e.g., Schrodinger Equation Derivation"
                  value={newTopic}
                  onChange={(e) => setNewTopic(e.target.value)}
                  className="w-full px-4 py-2.5 rounded-xl border border-line bg-[#FAF9FF] dark:bg-subtle text-xs text-ink"
                />
              </div>

              <div className="space-y-1.5">
                <label className="text-xs font-bold text-ink">Max Participants</label>
                <select
                  value={newMaxParticipants}
                  onChange={(e) => setNewMaxParticipants(Number(e.target.value))}
                  aria-label="Max room participants"
                  className="w-full px-4 py-2.5 rounded-xl border border-line bg-[#FAF9FF] dark:bg-subtle text-xs text-ink font-medium"
                >
                  <option value={4}>4 Scholars (Focused Pod)</option>
                  <option value={8}>8 Scholars (Study Group)</option>
                  <option value={12}>12 Scholars (Standard Cohort)</option>
                  <option value={25}>25 Scholars (Seminar Room)</option>
                </select>
              </div>

              {newVisibility === 'private' && (
                <div className="p-4 rounded-2xl bg-canvas dark:bg-subtle border border-line space-y-3">
                  <div>
                    <label className="text-xs font-bold text-ink block mb-1">
                      Room Access Code
                    </label>
                    <input
                      type="text"
                      required
                      maxLength={16}
                      value={newRoomCode}
                      onChange={(e) => setNewRoomCode(normalizeRoomCode(e.target.value))}
                      className="w-full px-3 py-2 rounded-xl border border-line bg-surface font-mono text-xs font-bold text-brand-text"
                    />
                  </div>
                  <div>
                    <label className="text-xs font-bold text-ink block mb-1">
                      Private Room Password (min 4 chars)
                    </label>
                    <input
                      type="password"
                      required
                      minLength={4}
                      maxLength={64}
                      placeholder="Set secret passphrase..."
                      value={newPassword}
                      onChange={(e) => setNewPassword(e.target.value)}
                      className="w-full px-3 py-2 rounded-xl border border-line bg-surface text-xs text-ink"
                    />
                  </div>
                </div>
              )}

              <div className="pt-2 flex items-center justify-end gap-2">
                <Button type="button" variant="outline" size="sm" onClick={() => setIsCreateModalOpen(false)}>
                  Cancel
                </Button>
                <Button type="submit" variant="primary" size="sm" className="min-h-[44px] bg-action hover:bg-action-hover text-white font-bold">
                  Create &amp; Join Room
                </Button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Join Private Room Modal */}
      {isJoinPrivateModalOpen && (
        <div
          className="fixed inset-0 z-50 bg-scrim flex items-center justify-center p-4 animate-in fade-in"
          onClick={(e) => {
            if (e.target === e.currentTarget) setIsJoinPrivateModalOpen(false);
          }}
        >
          <div
            ref={joinDialogRef}
            role="dialog"
            aria-modal="true"
            aria-labelledby={joinTitleId}
            tabIndex={-1}
            className="w-full max-w-md rounded-2xl bg-surface border border-line elev-3 p-6 space-y-5"
          >
            <div className="flex items-center justify-between border-b border-line pb-3">
              <h3 id={joinTitleId} className="text-base font-black text-ink flex items-center gap-2">
                <KeyRound className="w-5 h-5 text-brand-text" />
                <span>Unlock Private Study Room</span>
              </h3>
              <button
                type="button"
                onClick={() => setIsJoinPrivateModalOpen(false)}
                className="min-w-[44px] min-h-[44px] flex items-center justify-center rounded-xl text-ink-soft hover:bg-canvas dark:hover:bg-subtle cursor-pointer"
                aria-label="Close join private room modal"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <form onSubmit={handleJoinPrivateRoom} className="space-y-4">
              {joinError && (
                <div className="p-3 rounded-xl bg-rose-50 dark:bg-[#361116] text-xs text-rose-600 dark:text-rose-300 font-semibold">
                  {joinError}
                </div>
              )}
              <div className="space-y-1.5">
                <label className="text-xs font-bold text-ink">Room Code</label>
                <input
                  type="text"
                  required
                  placeholder="e.g., LC-8F2K9P"
                  value={joinCode}
                  onChange={(e) => setJoinCode(normalizeRoomCode(e.target.value))}
                  className="w-full px-3.5 py-2.5 rounded-xl border border-line bg-[#FAF9FF] dark:bg-subtle font-mono text-xs font-bold text-ink"
                />
              </div>
              <div className="space-y-1.5">
                <label className="text-xs font-bold text-ink">Password</label>
                <input
                  type="password"
                  required
                  placeholder="Enter room password..."
                  value={joinPassword}
                  onChange={(e) => setJoinPassword(e.target.value)}
                  className="w-full px-3.5 py-2.5 rounded-xl border border-line bg-[#FAF9FF] dark:bg-subtle text-xs text-ink"
                />
              </div>
              <div className="flex justify-end gap-2">
                <Button type="button" variant="outline" size="sm" onClick={() => setIsJoinPrivateModalOpen(false)}>
                  Cancel
                </Button>
                <Button type="submit" disabled={joiningPrivate} variant="primary" size="sm" className="min-h-[44px] bg-action hover:bg-action-hover text-white font-bold">
                  {joiningPrivate ? 'Verifying...' : 'Unlock & Enter'}
                </Button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Launch Live Poll Modal */}
      {isPollModalOpen && (
        <div
          className="fixed inset-0 z-50 bg-scrim flex items-center justify-center p-4 animate-in fade-in"
          onClick={(e) => {
            if (e.target === e.currentTarget) setIsPollModalOpen(false);
          }}
        >
          <div
            ref={pollDialogRef}
            role="dialog"
            aria-modal="true"
            aria-labelledby={pollTitleId}
            tabIndex={-1}
            className="w-full max-w-md rounded-2xl bg-surface border border-line elev-3 p-6 space-y-5"
          >
            <div className="flex items-center justify-between border-b border-line pb-3">
              <h3 id={pollTitleId} className="text-base font-black text-ink flex items-center gap-2">
                <BarChart3 className="w-5 h-5 text-brand-text" />
                <span>Launch Room Poll</span>
              </h3>
              <button
                type="button"
                onClick={() => setIsPollModalOpen(false)}
                className="min-w-[44px] min-h-[44px] flex items-center justify-center rounded-xl text-ink-soft hover:bg-canvas dark:hover:bg-subtle cursor-pointer"
                aria-label="Close poll modal"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <form onSubmit={handleCreatePoll} className="space-y-4">
              <div className="space-y-1.5">
                <label className="text-xs font-bold text-ink">Question or Quick Check</label>
                <input
                  type="text"
                  required
                  maxLength={200}
                  placeholder="e.g., What is the time complexity of HeapSort?"
                  value={pollQuestion}
                  onChange={(e) => setPollQuestion(e.target.value)}
                  className="w-full px-3.5 py-2.5 rounded-xl border border-line bg-[#FAF9FF] dark:bg-subtle text-xs text-ink"
                />
              </div>
              <div className="space-y-1.5">
                <label className="text-xs font-bold text-ink">Options (one per line, up to 4)</label>
                <textarea
                  rows={4}
                  required
                  value={pollOptionsText}
                  onChange={(e) => setPollOptionsText(e.target.value)}
                  className="w-full px-3.5 py-2 rounded-xl border border-line bg-[#FAF9FF] dark:bg-subtle text-xs text-ink"
                />
              </div>
              <div className="flex justify-end gap-2">
                <Button type="button" variant="outline" size="sm" onClick={() => setIsPollModalOpen(false)}>
                  Cancel
                </Button>
                <Button type="submit" variant="primary" size="sm" className="min-h-[44px] bg-action hover:bg-action-hover text-white font-bold">
                  Broadcast Poll
                </Button>
              </div>
            </form>
          </div>
        </div>
      )}
      {/* Delete Room Confirmation Modal */}
      {deleteConfirmRoom && (
        <div
          className="fixed inset-0 z-50 bg-scrim flex items-center justify-center p-4 animate-in fade-in"
          onClick={(e) => {
            if (e.target === e.currentTarget && !deletingRoom) setDeleteConfirmRoom(null);
          }}
        >
          <div
            ref={deleteDialogRef}
            role="dialog"
            aria-modal="true"
            aria-labelledby={deleteTitleId}
            tabIndex={-1}
            className="w-full max-w-md rounded-2xl bg-surface border border-line elev-3 p-6 space-y-5"
          >
            <div className="flex items-center justify-between border-b border-line pb-3">
              <h3 id={deleteTitleId} className="text-base font-black text-ink flex items-center gap-2">
                <Trash2 className="w-5 h-5 text-rose-500" />
                <span>Delete Study Room?</span>
              </h3>
              <button
                type="button"
                onClick={() => setDeleteConfirmRoom(null)}
                disabled={deletingRoom}
                className="min-w-[44px] min-h-[44px] flex items-center justify-center rounded-xl text-ink-soft hover:bg-canvas dark:hover:bg-subtle cursor-pointer"
                aria-label="Close delete room confirmation"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <div className="space-y-3">
              {deleteError && (
                <div className="p-3 rounded-xl bg-rose-50 dark:bg-[#361116] text-xs text-rose-600 dark:text-rose-300 font-semibold">
                  {deleteError}
                </div>
              )}
              <p className="text-xs text-ink-soft leading-relaxed">
                This will permanently close{' '}
                <strong className="text-ink">{deleteConfirmRoom.title}</strong>, disconnect active participants, and remove it from the study room catalog.
              </p>
            </div>
            <div className="flex justify-end gap-2">
              <Button
                type="button"
                variant="outline"
                size="sm"
                disabled={deletingRoom}
                onClick={() => setDeleteConfirmRoom(null)}
              >
                Cancel
              </Button>
              <Button
                type="button"
                variant="primary"
                size="sm"
                disabled={deletingRoom}
                onClick={handleConfirmDeleteRoom}
                leftIcon={<Trash2 className="w-3.5 h-3.5" />}
                className="min-h-[44px] bg-rose-600 hover:bg-rose-700 text-white font-bold"
              >
                {deletingRoom ? 'Deleting...' : 'Delete Room'}
              </Button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
