import React, { useState } from 'react';
import { Send, Plus, Sparkles, MessageSquare } from 'lucide-react';
import { NAMED_MENTORS } from '../../data/achieversData';
import { AchieversClient } from '../../services/achieversClient';
import type { NamedMentorProfile } from '../../types/achievers';

interface NamedMentorsTabProps {
  onAddGoalFromMentor: (title: string, category: 'study' | 'workout') => Promise<void>;
  onError: (msg: string) => void;
}

export const NamedMentorsTab: React.FC<NamedMentorsTabProps> = ({ onAddGoalFromMentor, onError }) => {
  const [selectedId, setSelectedId] = useState<NamedMentorProfile['id']>('mike');
  const [input, setInput] = useState('');
  const [sending, setSending] = useState(false);
  const [chats, setChats] = useState<
    Record<string, Array<{ role: 'user' | 'assistant'; content: string; suggestedTask?: string }>>
  >({});

  const mentor = NAMED_MENTORS.find((m) => m.id === selectedId) || NAMED_MENTORS[0];
  const messages = chats[mentor.id] || [{ role: 'assistant' as const, content: mentor.greeting }];

  const sendMessage = async () => {
    const prompt = input.trim();
    if (!prompt || sending) return;
    setInput('');
    const nextHistory = [...messages, { role: 'user' as const, content: prompt }];
    setChats((prev) => ({ ...prev, [mentor.id]: nextHistory }));
    setSending(true);
    try {
      const res = await AchieversClient.mentorChat({
        mentorId: mentor.id,
        message: prompt,
        history: nextHistory.map((m) => ({ role: m.role, content: m.content })),
      });
      setChats((prev) => ({
        ...prev,
        [mentor.id]: [
          ...nextHistory,
          { role: 'assistant', content: res.reply, suggestedTask: res.suggestedTask },
        ],
      }));
    } catch (err: any) {
      onError(err?.message || 'Mentor AI response failed.');
    } finally {
      setSending(false);
    }
  };

  const isWorkoutMentor = mentor.id === 'thomas' || mentor.id === 'rex';

  return (
    <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
      {/* Mentor Roster */}
      <div className="lg:col-span-4 space-y-2.5">
        {NAMED_MENTORS.map((m) => {
          const active = m.id === selectedId;
          return (
            <button
              key={m.id}
              type="button"
              onClick={() => setSelectedId(m.id)}
              className={`w-full p-3.5 rounded-xl border-2 text-left cursor-pointer transition-colors ${
                active
                  ? 'bg-[#6C5CE7] text-white border-[#4737C9] dark:bg-[#CCFF00] dark:text-[#09090B] dark:border-[#99BF00]'
                  : 'bg-[#FFFFFF] dark:bg-[#111114] text-[#191536] dark:text-[#FFFFFF] border-[#C8BFEB] dark:border-[#2C2C38]'
              }`}
            >
              <div className="flex items-center justify-between gap-2">
                <span className="text-sm font-black">{m.name}</span>
                <span
                  className={`text-[10px] font-bold px-2 py-0.5 rounded border ${
                    active ? 'bg-[#191536] text-white border-[#191536]' : m.badgeStyle
                  }`}
                >
                  {m.role}
                </span>
              </div>
              <p className={`text-[11px] mt-1 ${active ? 'opacity-90' : 'text-[#48436E] dark:text-[#B8B8C6]'}`}>
                {m.subject}
              </p>
            </button>
          );
        })}
      </div>

      {/* Chat & One-Click Daily Tasks */}
      <div className="lg:col-span-8 flex flex-col gap-4">
        <div className="p-5 rounded-2xl bg-[#FFFFFF] dark:bg-[#111114] border-2 border-[#C8BFEB] dark:border-[#2C2C38] space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2 pb-3 border-b-2 border-[#EAE5FC] dark:border-[#24242E]">
            <div>
              <h3 className="text-base font-black text-[#191536] dark:text-[#FFFFFF] flex items-center gap-2">
                <MessageSquare className="w-4 h-4 text-[#6C5CE7] dark:text-[#CCFF00]" />
                {mentor.name} — {mentor.role}
              </h3>
              <p className="text-xs text-[#48436E] dark:text-[#B8B8C6]">{mentor.subject}</p>
            </div>
          </div>

          <div className="space-y-3 max-h-[340px] overflow-y-auto pr-1">
            {messages.map((msg, idx) => (
              <div
                key={idx}
                className={`p-3.5 rounded-xl border-2 text-xs leading-relaxed ${
                  msg.role === 'user'
                    ? 'bg-[#6C5CE7] text-white border-[#4737C9] ml-8'
                    : 'bg-[#F7F5FF] dark:bg-[#18181F] text-[#191536] dark:text-[#FFFFFF] border-[#C8BFEB] dark:border-[#2C2C38] mr-8'
                }`}
              >
                <div className="whitespace-pre-wrap">{msg.content}</div>
                {msg.suggestedTask && (
                  <button
                    type="button"
                    onClick={() => void onAddGoalFromMentor(msg.suggestedTask!, isWorkoutMentor ? 'workout' : 'study')}
                    className="mt-2.5 min-h-[36px] px-3 py-1 rounded-lg bg-[#FFFFFF] dark:bg-[#111114] border-2 border-[#6C5CE7] dark:border-[#CCFF00] text-[#6C5CE7] dark:text-[#CCFF00] text-[11px] font-black cursor-pointer inline-flex items-center gap-1.5"
                  >
                    <Plus className="w-3.5 h-3.5" />
                    Add to Daily Goals: {msg.suggestedTask}
                  </button>
                )}
              </div>
            ))}
          </div>

          <div className="flex gap-2">
            <input
              type="text"
              placeholder={`Ask ${mentor.name} a question...`}
              value={input}
              onChange={(e) => setInput(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === 'Enter') void sendMessage();
              }}
              className="flex-1 min-h-[44px] px-3.5 py-2 rounded-xl bg-[#F7F5FF] dark:bg-[#18181F] border-2 border-[#C8BFEB] dark:border-[#2C2C38] text-xs font-bold text-[#191536] dark:text-[#FFFFFF]"
            />
            <button
              type="button"
              disabled={sending || !input.trim()}
              onClick={() => void sendMessage()}
              className="min-h-[44px] px-4 py-2 rounded-xl bg-[#6C5CE7] dark:bg-[#CCFF00] text-white dark:text-[#09090B] text-xs font-black cursor-pointer flex items-center gap-1.5 disabled:opacity-50"
            >
              <Send className="w-4 h-4" />
              {sending ? 'Sending...' : 'Ask'}
            </button>
          </div>
        </div>

        {/* Recommended Quick Tasks */}
        <div className="p-4 rounded-2xl bg-[#FFFFFF] dark:bg-[#111114] border-2 border-[#C8BFEB] dark:border-[#2C2C38] space-y-2.5">
          <h4 className="text-xs font-black uppercase tracking-wider text-[#48436E] dark:text-[#9494A3]">
            {mentor.name}’s Recommended Quests (1-Click Add to Daily Goals)
          </h4>
          <div className="grid grid-cols-1 gap-2">
            {mentor.defaultTasks.map((t) => (
              <div
                key={t}
                className="p-2.5 rounded-xl bg-[#F7F5FF] dark:bg-[#18181F] border border-[#C8BFEB] dark:border-[#2C2C38] flex items-center justify-between gap-3"
              >
                <span className="text-xs font-bold text-[#191536] dark:text-[#FFFFFF]">{t}</span>
                <button
                  type="button"
                  onClick={() => void onAddGoalFromMentor(t, isWorkoutMentor ? 'workout' : 'study')}
                  className="min-h-[36px] px-3 py-1 rounded-lg bg-[#6C5CE7] dark:bg-[#CCFF00] text-white dark:text-[#09090B] text-[11px] font-black cursor-pointer shrink-0 flex items-center gap-1"
                >
                  <Plus className="w-3.5 h-3.5" />
                  Add
                </button>
              </div>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
};
