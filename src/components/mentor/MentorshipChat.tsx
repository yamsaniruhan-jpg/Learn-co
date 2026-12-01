import React, { useState, useRef, useEffect } from 'react';
import {
  Send,
  Paperclip,
  Sparkles,
  CheckCheck,
  Check,
  BookOpen,
  FileText,
  Target,
  Clock,
  ShieldCheck,
} from 'lucide-react';
import { MentorshipMessage, MentorshipRelationship } from '../../types/mentorship';
import { Button } from '../ui/Button';

interface MentorshipChatProps {
  relationship: MentorshipRelationship;
  messages: MentorshipMessage[];
  currentUserId: string;
  onSendMessage: (content: string, attachedResource?: any) => Promise<void>;
  onPrepareSessionWithCopilot: () => void;
}

export const MentorshipChat: React.FC<MentorshipChatProps> = ({
  relationship,
  messages,
  currentUserId,
  onSendMessage,
  onPrepareSessionWithCopilot,
}) => {
  const [content, setContent] = useState('');
  const [isSending, setIsSending] = useState(false);
  const [attachedResource, setAttachedResource] = useState<any>(null);
  const [showAttachMenu, setShowAttachMenu] = useState(false);
  const messagesEndRef = useRef<HTMLDivElement>(null);

  const scrollToBottom = () => {
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  };

  useEffect(() => {
    scrollToBottom();
  }, [messages]);

  const handleSend = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!content.trim() && !attachedResource) return;

    const messageText = content;
    const attachment = attachedResource;
    setContent('');
    setAttachedResource(null);
    setShowAttachMenu(false);
    setIsSending(true);

    try {
      await onSendMessage(messageText, attachment);
    } catch (err) {
      console.error(err);
      setContent(messageText);
    } finally {
      setIsSending(false);
    }
  };

  return (
    <div
      id={`mentorship-chat-${relationship.id}`}
      className="flex flex-col h-[560px] bg-[#FFFFFF] dark:bg-[#111114] border-2 border-[#C8BFEB] dark:border-[#2C2C38] rounded-2xl overflow-hidden shadow-[0_3px_0_#DDD6FE] dark:shadow-[0_3px_0_#202028]"
    >
      {/* Chat Top Banner */}
      <div className="p-3.5 px-4 border-b-2 border-[#C8BFEB] dark:border-[#2C2C38] bg-[#F7F5FF] dark:bg-[#18181F] flex items-center justify-between gap-3">
        <div className="flex items-center gap-3">
          <img
            src={relationship.mentorAvatar}
            alt={relationship.mentorName}
            className="w-10 h-10 rounded-xl object-cover border-2 border-[#34B88A] dark:border-[#1E6F54]"
          />
          <div>
            <div className="flex items-center gap-1.5">
              <h4 className="text-sm font-bold text-[#191536] dark:text-white">
                {relationship.mentorName}
              </h4>
              <span className="text-[10px] bg-[#DDF7ED] dark:bg-[#0D2E23] text-emerald-700 dark:text-emerald-300 border border-[#34B88A] dark:border-[#1E6F54] font-bold px-1.5 py-0.5 rounded-md">
                Verified Mentor
              </span>
            </div>
            <p className="text-[11px] font-medium text-[#5F5A88] dark:text-[#9494A3]">
              {relationship.subjectId.toUpperCase()} • Cadence: {relationship.agreedCadence}
            </p>
          </div>
        </div>

        {/* Action: Session Prep with Copilot */}
        <Button
          id="btn-prep-copilot-session"
          variant="outline"
          size="sm"
          className="text-xs font-bold flex items-center gap-1.5 border-2 border-[#34B88A] dark:border-[#1E6F54] bg-[#FFFFFF] dark:bg-[#111114] text-emerald-700 dark:text-emerald-300 hover:bg-[#DDF7ED] dark:hover:bg-[#0D2E23]"
          onClick={onPrepareSessionWithCopilot}
        >
          <Sparkles className="w-3.5 h-3.5 text-emerald-500" />
          <span>Prep Agenda with Copilot</span>
        </Button>
      </div>

      {/* Messages List */}
      <div className="flex-1 overflow-y-auto p-4 space-y-4 bg-[#FFFFFF] dark:bg-[#09090B]">
        {messages.length === 0 ? (
          <div className="h-full flex flex-col items-center justify-center text-center p-6 text-[#5F5A88] dark:text-[#9494A3] space-y-2">
            <BookOpen className="w-10 h-10 stroke-1 text-[#C8BFEB] dark:text-[#2C2C38]" />
            <p className="text-xs font-bold text-[#191536] dark:text-white">No messages yet</p>
            <p className="text-[11px] text-[#5F5A88] dark:text-[#9494A3] max-w-xs">
              Send an introductory message to start discussing conceptual targets with {relationship.mentorName}.
            </p>
          </div>
        ) : (
          messages.map((msg) => {
            const isMe = msg.senderRole === 'learner';
            return (
              <div
                key={msg.id}
                className={`flex items-end gap-2.5 ${isMe ? 'justify-end' : 'justify-start'}`}
              >
                {!isMe && (
                  <img
                    src={msg.senderAvatar || relationship.mentorAvatar}
                    alt={msg.senderName}
                    className="w-7 h-7 rounded-lg object-cover border border-[#C8BFEB] dark:border-[#2C2C38] shrink-0 mb-1"
                  />
                )}

                <div
                  className={`max-w-[78%] rounded-2xl p-3 text-xs leading-relaxed space-y-2 ${
                    isMe
                      ? 'bg-emerald-600 text-white border-2 border-emerald-700 rounded-br-sm'
                      : 'bg-[#F7F5FF] dark:bg-[#18181F] border-2 border-[#C8BFEB] dark:border-[#2C2C38] text-[#191536] dark:text-white rounded-bl-sm'
                  }`}
                >
                  {/* Attached Resource Embed if present */}
                  {msg.attachedResource && (
                    <div
                      className={`p-2.5 rounded-xl border-2 text-xs flex items-start gap-2 ${
                        isMe
                          ? 'bg-[#0D2E23] border-[#1E6F54] text-white'
                          : 'bg-[#DDF7ED] dark:bg-[#0D2E23] border-[#34B88A] dark:border-[#1E6F54] text-[#191536] dark:text-emerald-200'
                      }`}
                    >
                      <FileText className="w-4 h-4 shrink-0 mt-0.5" />
                      <div className="min-w-0">
                        <span className="font-bold block truncate">
                          {msg.attachedResource.title}
                        </span>
                        {msg.attachedResource.snippet && (
                          <p className={`text-[11px] line-clamp-2 mt-0.5 ${isMe ? 'text-emerald-100' : 'text-[#48436E] dark:text-emerald-300'}`}>
                            {msg.attachedResource.snippet}
                          </p>
                        )}
                      </div>
                    </div>
                  )}

                  <p className="whitespace-pre-wrap">{msg.content}</p>

                  <div
                    className={`flex items-center justify-end gap-1 text-[10px] tabular-nums ${
                      isMe ? 'text-emerald-100' : 'text-[#5F5A88] dark:text-[#9494A3]'
                    }`}
                  >
                    <span>
                      {new Date(msg.createdAt).toLocaleTimeString([], {
                        hour: '2-digit',
                        minute: '2-digit',
                      })}
                    </span>
                    {isMe && (
                      <span>
                        {msg.isRead ? (
                          <CheckCheck className="w-3.5 h-3.5 text-white" />
                        ) : (
                          <Check className="w-3.5 h-3.5 text-emerald-200" />
                        )}
                      </span>
                    )}
                  </div>
                </div>
              </div>
            );
          })
        )}
        <div ref={messagesEndRef} />
      </div>

      {/* Attachment Preview Chip */}
      {attachedResource && (
        <div className="px-4 py-2 bg-[#DDF7ED] dark:bg-[#0D2E23] border-t-2 border-[#34B88A] dark:border-[#1E6F54] flex items-center justify-between text-xs text-emerald-800 dark:text-emerald-200">
          <div className="flex items-center gap-2 truncate">
            <Paperclip className="w-3.5 h-3.5 text-emerald-600 dark:text-emerald-400 shrink-0" />
            <span className="font-bold truncate">Attached: {attachedResource.title}</span>
          </div>
          <button
            type="button"
            onClick={() => setAttachedResource(null)}
            className="text-xs font-bold text-emerald-700 dark:text-emerald-300 hover:underline ml-2"
          >
            Remove
          </button>
        </div>
      )}

      {/* Input Box Form */}
      <form onSubmit={handleSend} className="p-3 border-t-2 border-[#C8BFEB] dark:border-[#2C2C38] bg-[#FFFFFF] dark:bg-[#111114] flex items-center gap-2">
        <div className="relative">
          <button
            type="button"
            id="btn-toggle-attach"
            onClick={() => setShowAttachMenu(!showAttachMenu)}
            className="p-2.5 rounded-xl text-[#5F5A88] dark:text-[#9494A3] hover:text-[#191536] dark:hover:text-white hover:bg-[#F7F5FF] dark:hover:bg-[#18181F] border-2 border-transparent hover:border-[#C8BFEB] dark:hover:border-[#2C2C38] transition-colors"
          >
            <Paperclip className="w-4 h-4" />
          </button>

          {showAttachMenu && (
            <div className="absolute bottom-12 left-0 w-56 bg-[#FFFFFF] dark:bg-[#111114] border-2 border-[#C8BFEB] dark:border-[#2C2C38] rounded-xl shadow-[0_4px_0_#C8BFEB] dark:shadow-[0_4px_0_#202028] p-2 space-y-1 z-20 text-xs">
              <button
                type="button"
                onClick={() => {
                  setAttachedResource({
                    type: 'creator_note',
                    id: 'res-calc-note-001',
                    title: 'Differential Calculus & Extrema Theorems',
                    snippet: 'Critical review of Taylor series expansion fallbacks.',
                  });
                  setShowAttachMenu(false);
                }}
                className="w-full text-left p-2 rounded-lg hover:bg-[#F7F5FF] dark:hover:bg-[#18181F] flex items-center gap-2 font-medium text-[#191536] dark:text-white"
              >
                <FileText className="w-3.5 h-3.5 text-emerald-500" />
                <span className="truncate">Attach Calculus Notes</span>
              </button>

              <button
                type="button"
                onClick={() => {
                  setAttachedResource({
                    type: 'learning_concept',
                    id: 'chem-sn2-walden',
                    title: 'SN2 Mechanism & Walden Inversion Drill',
                    snippet: 'Backside nucleophilic substitution diagnostic gap.',
                  });
                  setShowAttachMenu(false);
                }}
                className="w-full text-left p-2 rounded-lg hover:bg-[#F7F5FF] dark:hover:bg-[#18181F] flex items-center gap-2 font-medium text-[#191536] dark:text-white"
              >
                <Target className="w-3.5 h-3.5 text-[#6C5CE7] dark:text-[#CCFF00]" />
                <span className="truncate">Attach Weak Concept Drill</span>
              </button>
            </div>
          )}
        </div>

        <input
          type="text"
          id="input-mentor-chat-message"
          value={content}
          onChange={(e) => setContent(e.target.value)}
          placeholder={`Message ${relationship.mentorName}...`}
          className="flex-1 text-xs px-3.5 py-2.5 rounded-xl bg-[#F7F5FF] dark:bg-[#09090B] border-2 border-[#C8BFEB] dark:border-[#2C2C38] text-[#191536] dark:text-white focus:outline-none focus:border-[#6C5CE7] dark:focus:border-[#CCFF00]"
        />

        <Button
          id="btn-send-mentor-message"
          type="submit"
          variant="primary"
          size="sm"
          disabled={isSending || (!content.trim() && !attachedResource)}
          className="bg-emerald-600 hover:bg-emerald-500 text-white px-3 border-2 border-emerald-700"
        >
          <Send className="w-4 h-4" />
        </Button>
      </form>
    </div>
  );
};
