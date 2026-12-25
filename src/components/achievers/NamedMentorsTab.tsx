import React, { useState } from 'react';
import { Send, Plus, MessageSquare, Trash2 } from 'lucide-react';
import { NAMED_MENTORS } from '../../data/achieversData';
import { AchieversClient } from '../../services/achieversClient';
import { FormattedMathText } from '../common/FormattedMathText';
import type { NamedMentorProfile } from '../../types/achievers';

interface NamedMentorsTabProps {
  onAddGoalFromMentor: (title: string, category: 'study' | 'workout') => Promise<void>;
  onError: (msg: string) => void;
}

const MENTOR_STARTERS: Record<NamedMentorProfile['id'], string[]> = {
  mike: ['Compare SN1 vs SN2 reaction conditions', 'Balance a redox half-reaction step-by-step'],
  sarah: ['Walk me through Gauss’s Law intuitively', 'Quiz me on projectile motion with drag'],
  tom: ['Give me an epsilon-delta proof walkthrough', 'Explain gradient vectors geometrically'],
  thomas: ['Design a 25-min study-break mobility & strength circuit', 'Fix lower-back rounding in squats'],
  clara: ['Build a 7-day spaced active-recall cadence', 'How do I stop zoning out during 2-hour problem sets?'],
  rex: ['Build a high-protein exam-week meal & hydration plan', 'Give me a 15-min morning discipline protocol'],
};

export const NamedMentorsTab: React.FC<NamedMentorsTabProps> = ({ onAddGoalFromMentor, onError }) => {
  const [selectedId, setSelectedId] = useState<NamedMentorProfile['id']>('mike');
  const [input, setInput] = useState('');
  const [sending, setSending] = useState(false);
  const [chats, setChats] = useState<
    Record<string, Array<{ role: 'user' | 'assistant'; content: string; suggestedTask?: string }>>
  >({});

  const mentor = NAMED_MENTORS.find((m) => m.id === selectedId) || NAMED_MENTORS[0];
  const messages = chats[mentor.id] || [{ role: 'assistant' as const, content: mentor.greeting }];

  const sendMessage = async (overridePrompt?: string) => {
    const prompt = (overridePrompt ?? input).trim();
    if (!prompt || sending) return;
    if (!overridePrompt) setInput('');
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

  const clearMentorChat = () => {
    setChats((prev) => {
      const next = { ...prev };
      delete next[mentor.id];
      return next;
    });
  };

  const isWorkoutMentor = mentor.id === 'thomas' || mentor.id === 'rex';
  const starters = MENTOR_STARTERS[mentor.id] || [];

  return (
    <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
      {/* Mentor Roster */}
      <div role="tablist" aria-label="Specialist AI mentors" className="lg:col-span-4 space-y-2.5">
        {NAMED_MENTORS.map((m) => {
          const active = m.id === selectedId;
          return (
            <button
              key={m.id}
              type="button"
              role="tab"
              aria-selected={active}
              onClick={() => setSelectedId(m.id)}
              className={`w-full p-3.5 rounded-xl border text-left cursor-pointer transition-colors ${
                active
                  ? 'bg-action text-white border-action dark:text-white dark:border-action'
                  : 'bg-surface text-ink border-line hover:border-brand'
              }`}
            >
              <div className="flex items-center justify-between gap-2">
                <span className="text-sm font-black">{m.name}</span>
                <span
                  className={`text-caption font-bold px-2 py-0.5 rounded border ${
                    active ? 'bg-[#191536] text-white border-[#191536]' : m.badgeStyle
                  }`}
                >
                  {m.role}
                </span>
              </div>
              <p className={`text-caption mt-1 ${active ? 'opacity-90' : 'text-ink-soft'}`}>
                {m.subject}
              </p>
            </button>
          );
        })}
      </div>

      {/* Chat & One-Click Daily Tasks */}
      <div className="lg:col-span-8 flex flex-col gap-4">
        <div className="p-5 rounded-2xl bg-surface border border-line space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2 pb-3 border-b border-line">
            <div>
              <h3 className="text-base font-black text-ink flex items-center gap-2">
                <MessageSquare className="w-4 h-4 text-brand-text" />
                {mentor.name} — {mentor.role}
              </h3>
              <p className="text-xs text-ink-soft">{mentor.subject}</p>
            </div>
            {messages.length > 1 && (
              <button
                type="button"
                onClick={clearMentorChat}
                className="min-h-[34px] px-2.5 py-1 rounded-lg bg-subtle border border-line text-caption font-black text-ink-soft hover:text-rose-600 flex items-center gap-1 cursor-pointer"
              >
                <Trash2 className="w-3.5 h-3.5" /> Reset Chat
              </button>
            )}
          </div>

          {messages.length <= 1 && starters.length > 0 && (
            <div className="flex flex-wrap gap-1.5">
              {starters.map((st) => (
                <button
                  key={st}
                  type="button"
                  disabled={sending}
                  onClick={() => void sendMessage(st)}
                  className="px-3 py-1.5 rounded-lg bg-subtle border border-line hover:border-brand text-xs font-bold text-brand-text cursor-pointer"
                >
                  {st}
                </button>
              ))}
            </div>
          )}

          <div className="space-y-3 max-h-[340px] overflow-y-auto pr-1">
            {messages.map((msg, idx) => (
              <div
                key={idx}
                className={`p-3.5 rounded-xl border text-xs leading-relaxed ${
                  msg.role === 'user'
                    ? 'bg-action text-white border-action ml-8'
                    : 'bg-subtle text-ink border-line mr-8'
                }`}
              >
                {msg.role === 'assistant' ? (
                  <FormattedMathText text={msg.content} />
                ) : (
                  <div className="whitespace-pre-wrap">{msg.content}</div>
                )}
                {msg.suggestedTask && (
                  <button
                    type="button"
                    onClick={() => void onAddGoalFromMentor(msg.suggestedTask!, isWorkoutMentor ? 'workout' : 'study')}
                    className="mt-2.5 min-h-[36px] px-3 py-1 rounded-lg bg-surface border border-brand text-brand-text text-caption font-black cursor-pointer inline-flex items-center gap-1.5"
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
              aria-label={`Ask ${mentor.name} a question`}
              placeholder={`Ask ${mentor.name} a question...`}
              value={input}
              onChange={(e) => setInput(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === 'Enter') void sendMessage();
              }}
              className="flex-1 min-h-[44px] px-3.5 py-2 rounded-xl bg-subtle border border-line text-xs font-bold text-ink"
            />
            <button
              type="button"
              disabled={sending || !input.trim()}
              onClick={() => void sendMessage()}
              className="min-h-[44px] px-4 py-2 rounded-xl bg-action text-white text-xs font-black cursor-pointer flex items-center gap-1.5 disabled:opacity-50"
            >
              <Send className="w-4 h-4" />
              {sending ? 'Sending...' : 'Ask'}
            </button>
          </div>
        </div>

        {/* Recommended Quick Tasks */}
        <div className="p-4 rounded-2xl bg-surface border border-line space-y-2.5">
          <h4 className="text-xs font-black uppercase tracking-wider text-ink-soft dark:text-ink-muted">
            {mentor.name}’s Recommended Quests (1-Click Add to Daily Goals)
          </h4>
          <div className="grid grid-cols-1 gap-2">
            {mentor.defaultTasks.map((t) => (
              <div
                key={t}
                className="p-2.5 rounded-xl bg-subtle border border-line flex items-center justify-between gap-3"
              >
                <span className="text-xs font-bold text-ink">{t}</span>
                <button
                  type="button"
                  onClick={() => void onAddGoalFromMentor(t, isWorkoutMentor ? 'workout' : 'study')}
                  className="min-h-[36px] px-3 py-1 rounded-lg bg-action text-white text-caption font-black cursor-pointer shrink-0 flex items-center gap-1"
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
