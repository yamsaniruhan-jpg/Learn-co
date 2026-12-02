import React, { useState, useEffect } from 'react';
import {
  Search,
  Globe,
  ExternalLink,
  Trash2,
  Loader2,
  BookmarkPlus,
  BookOpen,
} from 'lucide-react';
import { AmiClient } from '../../services/amiClient';
import { AmiVoiceInputButton } from './AmiVoiceInputButton';
import { FormattedMathText } from '../common/FormattedMathText';
import type { AmiResearchMode, AmiResearchReport } from '../../types/ami';

interface AmiResearchPanelProps {
  onMemorySaved?: () => void;
}

const RESEARCH_MODES: Array<{ id: AmiResearchMode; label: string; blurb: string }> = [
  { id: 'quick', label: 'Quick Brief', blurb: 'Fast summary' },
  { id: 'deep', label: 'Deep Synthesis', blurb: 'Full analysis' },
  { id: 'technical', label: 'Technical', blurb: 'Specs & code' },
  { id: 'academic', label: 'Academic', blurb: 'Papers & proofs' },
  { id: 'comparative', label: 'Comparative', blurb: 'Side-by-side' },
  { id: 'news', label: 'Latest News', blurb: 'Recent events' },
];

export const AmiResearchPanel: React.FC<AmiResearchPanelProps> = ({ onMemorySaved }) => {
  const [query, setQuery] = useState('');
  const [mode, setMode] = useState<AmiResearchMode>('deep');
  const [focusUrlsText, setFocusUrlsText] = useState('');
  const [isRunning, setIsRunning] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [reports, setReports] = useState<AmiResearchReport[]>([]);
  const [activeReport, setActiveReport] = useState<AmiResearchReport | null>(null);

  useEffect(() => {
    void AmiClient.listResearch()
      .then((list) => {
        setReports(list);
        if (list.length > 0 && !activeReport) {
          setActiveReport(list[0]);
        }
      })
      .catch(() => {});
  }, []);

  const handleRun = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!query.trim() || isRunning) return;
    setErrorMsg(null);
    setNotice(null);
    setIsRunning(true);

    try {
      const focusUrls = focusUrlsText
        .split(/[\s,\n]+/)
        .map((u) => u.trim())
        .filter((u) => /^https?:\/\//i.test(u))
        .slice(0, 8);

      const report = await AmiClient.runResearch({
        query: query.trim(),
        mode,
        focusUrls,
      });
      setActiveReport(report);
      setReports((prev) => [report, ...prev.filter((r) => r.id !== report.id)]);
    } catch (err: any) {
      setErrorMsg(err?.message || 'Unable to run research query.');
    } finally {
      setIsRunning(false);
    }
  };

  const handleDelete = async (id: string) => {
    try {
      await AmiClient.deleteResearch(id);
      const next = reports.filter((r) => r.id !== id);
      setReports(next);
      if (activeReport?.id === id) {
        setActiveReport(next[0] || null);
      }
    } catch (err: any) {
      setErrorMsg(err?.message || 'Failed to delete report.');
    }
  };

  const handleSaveMemory = async (report: AmiResearchReport) => {
    try {
      await AmiClient.saveMemory({
        title: `Research: ${report.title.slice(0, 80)}`,
        content: report.summary,
        category: 'learning',
        importance: 'medium',
      });
      setNotice('Saved executive summary to Memory Vault.');
      onMemorySaved?.();
    } catch (err: any) {
      setErrorMsg(err?.message || 'Unable to save to memory.');
    }
  };

  return (
    <div className="space-y-5">
      <form
        onSubmit={handleRun}
        className="rounded-xl p-5 bg-[#FFFFFF] dark:bg-[#111114] border-2 border-[#C8BFEB] dark:border-[#2C2C38] space-y-4"
      >
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h3 className="text-base font-black text-[#191536] dark:text-[#FFFFFF] flex items-center gap-2">
              <Globe className="w-4 h-4 text-[#6C5CE7] dark:text-[#CCFF00]" />
              Smart Web Research Engine
            </h3>
            <p className="text-xs font-medium text-[#48436E] dark:text-[#B8B8C6]">
              Live Google Search grounding &amp; focus-URL synthesis separating verified facts from open debates
            </p>
          </div>
        </div>

        <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-2">
          {RESEARCH_MODES.map((rm) => (
            <button
              key={rm.id}
              type="button"
              onClick={() => setMode(rm.id)}
              className={`p-2.5 rounded-lg border-2 text-left cursor-pointer transition-colors ${
                mode === rm.id
                  ? 'bg-[#6C5CE7] dark:bg-[#CCFF00] border-[#4737C9] dark:border-[#99BF00] text-white dark:text-[#09090B]'
                  : 'bg-[#F7F5FF] dark:bg-[#18181D] border-[#C8BFEB] dark:border-[#2C2C38] hover:border-[#6C5CE7] dark:hover:border-[#CCFF00] text-[#191536] dark:text-[#FFFFFF]'
              }`}
            >
              <div className="text-xs font-black">{rm.label}</div>
              <div
                className={`text-[10px] font-semibold ${
                  mode === rm.id ? 'text-[#EDE9FE] dark:text-[#18181B]' : 'text-[#48436E] dark:text-[#B8B8C6]'
                }`}
              >
                {rm.blurb}
              </div>
            </button>
          ))}
        </div>

        <div className="grid grid-cols-1 md:grid-cols-12 gap-3">
          <div className="md:col-span-7 flex gap-2">
            <AmiVoiceInputButton
              disabled={isRunning}
              promptHint="Academic or web research query"
              onError={(err) => setErrorMsg(err)}
              onTranscript={(spoken) =>
                setQuery((prev) => (prev.trim() ? `${prev.trim()} ${spoken}` : spoken))
              }
            />
            <input
              type="text"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Speak or type research question, paper topic, or comparison..."
              className="flex-1 min-h-[44px] px-3.5 py-2.5 rounded-lg bg-[#F7F5FF] dark:bg-[#18181D] border-2 border-[#C8BFEB] dark:border-[#2C2C38] text-xs font-bold text-[#191536] dark:text-[#FFFFFF] placeholder-[#5F5A88] dark:placeholder-[#9494A3] focus:outline-none focus:border-[#6C5CE7] dark:focus:border-[#CCFF00]"
            />
          </div>
          <input
            type="text"
            value={focusUrlsText}
            onChange={(e) => setFocusUrlsText(e.target.value)}
            placeholder="Optional focus URLs (comma separated)"
            className="md:col-span-3 min-h-[44px] px-3.5 py-2.5 rounded-lg bg-[#F7F5FF] dark:bg-[#18181D] border-2 border-[#C8BFEB] dark:border-[#2C2C38] text-xs font-bold text-[#191536] dark:text-[#FFFFFF] placeholder-[#5F5A88] dark:placeholder-[#9494A3] focus:outline-none focus:border-[#6C5CE7] dark:focus:border-[#CCFF00]"
          />
          <button
            type="submit"
            disabled={isRunning || !query.trim()}
            className="md:col-span-2 min-h-[44px] px-4 py-2 rounded-lg bg-[#6C5CE7] hover:bg-[#5B4BD6] dark:bg-[#CCFF00] dark:hover:bg-[#BCEE00] border-2 border-[#4737C9] dark:border-[#99BF00] text-white dark:text-[#09090B] text-xs font-black flex items-center justify-center gap-1.5 cursor-pointer disabled:bg-[#ECE8FF] dark:disabled:bg-[#18181F] disabled:text-[#5F5A88] dark:disabled:text-[#9494A3] disabled:border-[#C8BFEB] dark:disabled:border-[#2C2C38] disabled:cursor-not-allowed transition-colors"
          >
            {isRunning ? <Loader2 className="w-4 h-4 animate-spin" /> : <Search className="w-4 h-4" />}
            Synthesize
          </button>
        </div>

        {errorMsg && (
          <div className="p-3 rounded-lg bg-[#FFE0E2] dark:bg-[#361116] border-2 border-[#E53935] text-xs font-bold text-[#9E1C24] dark:text-[#FCA5A5]">
            {errorMsg}
          </div>
        )}
        {notice && (
          <div className="p-2.5 rounded-lg bg-[#D9F7EA] dark:bg-[#113325] border-2 border-[#2FA87A] text-xs font-bold text-[#0E5E40] dark:text-[#6EE7B7]">
            {notice}
          </div>
        )}
      </form>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
        {/* Saved Reports List */}
        <div className="lg:col-span-4 rounded-xl p-4 bg-[#FFFFFF] dark:bg-[#111114] border-2 border-[#C8BFEB] dark:border-[#2C2C38] space-y-3">
          <h4 className="text-xs font-black uppercase tracking-wider text-[#48436E] dark:text-[#B8B8C6] flex items-center gap-1.5">
            <BookOpen className="w-3.5 h-3.5" /> Saved Briefs ({reports.length})
          </h4>
          {reports.length === 0 ? (
            <p className="text-xs font-medium text-[#48436E] dark:text-[#B8B8C6] py-6 text-center">
              Run a research synthesis above to generate and save grounded briefs.
            </p>
          ) : (
            <div className="space-y-2 max-h-[420px] overflow-y-auto">
              {reports.map((rep) => (
                <div
                  key={rep.id}
                  onClick={() => setActiveReport(rep)}
                  className={`p-3 rounded-lg border-2 cursor-pointer space-y-1 ${
                    activeReport?.id === rep.id
                      ? 'bg-[#ECE7FF] dark:bg-[#1A1A22] border-[#6C5CE7] dark:border-[#CCFF00]'
                      : 'bg-[#F3F0FF] dark:bg-[#18181D] border-[#C8BFEB] dark:border-[#2C2C38]'
                  }`}
                >
                  <div className="flex items-start justify-between gap-2">
                    <span className="text-xs font-black text-[#191536] dark:text-[#FFFFFF] line-clamp-2">
                      {rep.title}
                    </span>
                    <button
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation();
                        void handleDelete(rep.id);
                      }}
                      className="text-[#E53935] shrink-0 cursor-pointer"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                  <div className="flex items-center justify-between text-[10px] font-bold text-[#48436E] dark:text-[#B8B8C6]">
                    <span className="uppercase">{rep.mode}</span>
                    <span>{rep.citations.length} citations</span>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>

        {/* Active Report View */}
        <div className="lg:col-span-8 rounded-xl p-5 bg-[#FFFFFF] dark:bg-[#111114] border-2 border-[#C8BFEB] dark:border-[#2C2C38] space-y-4">
          {activeReport ? (
            <>
              <div className="flex flex-wrap items-start justify-between gap-3 pb-3 border-b-2 border-[#E6E0FA] dark:border-[#27272A]">
                <div className="space-y-1">
                  <span className="inline-block px-2 py-0.5 rounded bg-[#ECE7FF] dark:bg-[#1A1A22] border border-[#6C5CE7] dark:border-[#CCFF00] text-[10px] font-black uppercase text-[#6C5CE7] dark:text-[#CCFF00] tabular-nums">
                    {activeReport.mode} · {activeReport.modelUsed} · {activeReport.latencyMs}ms
                  </span>
                  <h4 className="text-base font-black text-[#191536] dark:text-[#FFFFFF]">
                    {activeReport.title}
                  </h4>
                </div>
                <button
                  type="button"
                  onClick={() => void handleSaveMemory(activeReport)}
                  className="px-3 py-1.5 rounded-lg bg-[#F3F0FF] dark:bg-[#18181D] border-2 border-[#C8BFEB] dark:border-[#2C2C38] text-xs font-black text-[#191536] dark:text-[#FFFFFF] flex items-center gap-1.5 cursor-pointer"
                >
                  <BookmarkPlus className="w-3.5 h-3.5" /> Save to Vault
                </button>
              </div>

              <div className="text-xs leading-relaxed text-[#191536] dark:text-[#F4F4F5] space-y-2 max-h-[380px] overflow-y-auto pr-1">
                <FormattedMathText text={activeReport.reportMarkdown} />
              </div>

              {activeReport.citations.length > 0 && (
                <div className="pt-3 border-t-2 border-[#E6E0FA] dark:border-[#27272A] space-y-2">
                  <div className="text-[11px] font-black uppercase text-[#48436E] dark:text-[#B8B8C6]">
                    Verified Grounded Sources
                  </div>
                  <div className="flex flex-wrap gap-2">
                    {activeReport.citations.map((c, idx) => (
                      <a
                        key={`${c.url}-${idx}`}
                        href={c.url}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="px-2.5 py-1.5 rounded-lg bg-[#F3F0FF] dark:bg-[#18181D] border-2 border-[#C8BFEB] dark:border-[#2C2C38] text-[11px] font-bold text-[#6C5CE7] dark:text-[#CCFF00] flex items-center gap-1.5 hover:underline"
                      >
                        <ExternalLink className="w-3 h-3 shrink-0" />
                        <span className="max-w-[220px] truncate">{c.title}</span>
                      </a>
                    ))}
                  </div>
                </div>
              )}
            </>
          ) : (
            <div className="py-16 text-center text-xs font-bold text-[#48436E] dark:text-[#B8B8C6]">
              Select or generate a research report to inspect grounded findings and citations.
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
