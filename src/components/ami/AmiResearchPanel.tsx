import React, { useState, useEffect } from 'react';
import {
  Search,
  Globe,
  ExternalLink,
  Trash2,
  Loader2,
  BookmarkPlus,
  BookOpen,
  Copy,
  Check,
  Download,
  Bot,
  Workflow,
  FilePlus2,
} from 'lucide-react';
import { AmiClient } from '../../services/amiClient';
import { AiToolsClient } from '../../services/aiToolsClient';
import { AuthClient } from '../../services/authClient';
import { AmiVoiceInputButton } from './AmiVoiceInputButton';
import { FormattedMathText } from '../common/FormattedMathText';
import type { AmiAgentMode, AmiResearchMode, AmiResearchReport } from '../../types/ami';

interface AmiResearchPanelProps {
  onMemorySaved?: () => void;
  onSendToAgent?: (prompt: string, agentMode?: AmiAgentMode) => void;
  onBuildWorkflow?: (goal: string) => void;
}

const RESEARCH_MODES: Array<{ id: AmiResearchMode; label: string; blurb: string }> = [
  { id: 'quick', label: 'Quick Brief', blurb: 'Fast summary' },
  { id: 'deep', label: 'Deep Synthesis', blurb: 'Full analysis' },
  { id: 'technical', label: 'Technical', blurb: 'Specs & code' },
  { id: 'academic', label: 'Academic', blurb: 'Papers & proofs' },
  { id: 'comparative', label: 'Comparative', blurb: 'Side-by-side' },
  { id: 'news', label: 'Latest News', blurb: 'Recent events' },
];

export const AmiResearchPanel: React.FC<AmiResearchPanelProps> = ({
  onMemorySaved,
  onSendToAgent,
  onBuildWorkflow,
}) => {
  const [query, setQuery] = useState('');
  const [mode, setMode] = useState<AmiResearchMode>('deep');
  const [focusUrlsText, setFocusUrlsText] = useState('');
  const [filterText, setFilterText] = useState('');
  const [isRunning, setIsRunning] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [copied, setCopied] = useState(false);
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

  const filteredReports = reports.filter((r) => {
    if (!filterText.trim()) return true;
    const needle = filterText.trim().toLowerCase();
    return (
      r.title.toLowerCase().includes(needle) ||
      r.query.toLowerCase().includes(needle) ||
      r.mode.toLowerCase().includes(needle)
    );
  });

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

  const handleSaveToNotes = async (report: AmiResearchReport) => {
    if (!AuthClient.hasSession()) {
      setErrorMsg('Sign in to save full research reports to your Saved Notes library.');
      return;
    }
    try {
      const citationsBlock =
        report.citations.length > 0
          ? `\n\n### Grounded Sources\n${report.citations.map((c) => `- [${c.title}](${c.url})`).join('\n')}`
          : '';
      await AiToolsClient.saveNote({
        title: report.title,
        subjectId: 'cs',
        difficulty: 'intermediate',
        summary: report.summary,
        markdownNotes: `${report.reportMarkdown}${citationsBlock}`,
        keyTerms: [report.mode],
        sourceType: 'ai_notes_maker',
      });
      setNotice('Saved full grounded report to your Personal Saved Notes.');
    } catch (err: any) {
      setErrorMsg(err?.message || 'Unable to save report to Saved Notes.');
    }
  };

  const handleCopyReport = async (report: AmiResearchReport) => {
    const citationsBlock =
      report.citations.length > 0
        ? `\n\n## Verified Sources\n${report.citations.map((c) => `- ${c.title}: ${c.url}`).join('\n')}`
        : '';
    try {
      await navigator.clipboard.writeText(`# ${report.title}\n\n${report.reportMarkdown}${citationsBlock}`);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 1600);
    } catch {
      // ignore clipboard errors
    }
  };

  const handleDownloadReport = (report: AmiResearchReport) => {
    const citationsBlock =
      report.citations.length > 0
        ? `\n\n## Verified Sources\n${report.citations.map((c) => `- [${c.title}](${c.url})`).join('\n')}`
        : '';
    const blob = new Blob([`# ${report.title}\n\n${report.reportMarkdown}${citationsBlock}\n`], {
      type: 'text/markdown;charset=utf-8',
    });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `ami-research-${report.id}.md`;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
  };

  return (
    <div className="space-y-5">
      <form
        onSubmit={handleRun}
        className="rounded-xl p-5 bg-surface border border-line space-y-4"
      >
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h3 className="text-base font-black text-ink flex items-center gap-2">
              <Globe className="w-4 h-4 text-brand-text" />
              Smart Web Research Engine
            </h3>
            <p className="text-xs font-medium text-ink-soft">
              Live Google Search grounding &amp; focus-URL synthesis separating verified facts from open debates
            </p>
          </div>
          <div className="flex flex-wrap gap-1.5">
            {[
              'Transformer attention vs SSM Mamba scaling',
              'CRISPR prime editing off-target benchmarks',
              'Quantum error correction surface code thresholds',
            ].map((sample) => (
              <button
                key={sample}
                type="button"
                onClick={() => setQuery(sample)}
                className="px-2.5 py-1 rounded-md bg-subtle border border-line text-caption font-bold text-brand-text hover:border-brand cursor-pointer"
              >
                {sample}
              </button>
            ))}
          </div>
        </div>

        <div role="group" aria-label="Research synthesis mode" className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-2">
          {RESEARCH_MODES.map((rm) => {
            const active = mode === rm.id;
            return (
              <button
                key={rm.id}
                type="button"
                aria-pressed={active}
                onClick={() => setMode(rm.id)}
                className={`p-2.5 rounded-lg border text-left cursor-pointer transition-colors ${
                  active
                    ? 'bg-action border-action text-white'
                    : 'bg-subtle border-line hover:border-brand text-ink'
                }`}
              >
                <div className="text-xs font-black">{rm.label}</div>
                <div
                  className={`text-caption font-semibold ${
                    active ? 'text-white/90' : 'text-ink-soft'
                  }`}
                >
                  {rm.blurb}
                </div>
              </button>
            );
          })}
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
              aria-label="Research query"
              placeholder="Speak or type research question, paper topic, or comparison..."
              className="flex-1 min-h-[44px] px-3.5 py-2.5 rounded-lg bg-subtle border border-line text-xs font-bold text-ink placeholder:text-ink-muted focus:outline-none focus:border-brand"
            />
          </div>
          <input
            type="text"
            value={focusUrlsText}
            onChange={(e) => setFocusUrlsText(e.target.value)}
            aria-label="Optional focus URLs"
            placeholder="Optional focus URLs (comma separated)"
            className="md:col-span-3 min-h-[44px] px-3.5 py-2.5 rounded-lg bg-subtle border border-line text-xs font-bold text-ink placeholder:text-ink-muted focus:outline-none focus:border-brand"
          />
          <button
            type="submit"
            disabled={isRunning || !query.trim()}
            className="md:col-span-2 min-h-[44px] px-4 py-2 rounded-lg bg-action hover:bg-action-hover border border-action text-white text-xs font-black flex items-center justify-center gap-1.5 cursor-pointer disabled:bg-tint dark:disabled:bg-subtle disabled:text-ink-muted disabled:border-line disabled:cursor-not-allowed transition-colors"
          >
            {isRunning ? <Loader2 className="w-4 h-4 animate-spin" /> : <Search className="w-4 h-4" />}
            Synthesize
          </button>
        </div>

        {errorMsg && (
          <div role="alert" className="p-3 rounded-lg bg-[#FFE0E2] dark:bg-[#361116] border border-[#E53935] text-xs font-bold text-[#9E1C24] dark:text-[#FCA5A5]">
            {errorMsg}
          </div>
        )}
        {notice && (
          <div className="p-2.5 rounded-lg bg-[#D9F7EA] dark:bg-[#113325] border border-[#2FA87A] text-xs font-bold text-[#0E5E40] dark:text-[#6EE7B7]">
            {notice}
          </div>
        )}
      </form>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
        {/* Saved Reports List */}
        <div className="lg:col-span-4 rounded-xl p-4 bg-surface border border-line space-y-3">
          <div className="flex items-center justify-between gap-2">
            <h4 className="text-xs font-black uppercase tracking-wider text-ink-soft flex items-center gap-1.5">
              <BookOpen className="w-3.5 h-3.5" /> Saved Briefs ({filteredReports.length})
            </h4>
          </div>
          {reports.length > 1 && (
            <input
              type="search"
              value={filterText}
              onChange={(e) => setFilterText(e.target.value)}
              placeholder="Filter saved briefs..."
              aria-label="Filter saved research briefs"
              className="w-full min-h-[38px] px-3 py-1.5 rounded-lg bg-subtle border border-line text-xs font-semibold text-ink placeholder:text-ink-muted focus:outline-none focus:border-brand"
            />
          )}
          {filteredReports.length === 0 ? (
            <p className="text-xs font-medium text-ink-soft py-6 text-center">
              {reports.length === 0
                ? 'Run a research synthesis above to generate and save grounded briefs.'
                : 'No briefs match your filter.'}
            </p>
          ) : (
            <div className="space-y-2 max-h-[420px] overflow-y-auto">
              {filteredReports.map((rep) => (
                <div
                  key={rep.id}
                  onClick={() => setActiveReport(rep)}
                  className={`p-3 rounded-lg border cursor-pointer space-y-1 ${
                    activeReport?.id === rep.id
                      ? 'bg-tint dark:bg-[#1A1A22] border-brand'
                      : 'bg-canvas dark:bg-subtle border-line'
                  }`}
                >
                  <div className="flex items-start justify-between gap-2">
                    <span className="text-xs font-black text-ink line-clamp-2">
                      {rep.title}
                    </span>
                    <button
                      type="button"
                      aria-label={`Delete research brief ${rep.title}`}
                      onClick={(e) => {
                        e.stopPropagation();
                        void handleDelete(rep.id);
                      }}
                      className="text-[#E53935] shrink-0 cursor-pointer"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                  <div className="flex items-center justify-between text-caption font-bold text-ink-soft tabular-nums">
                    <span className="uppercase">{rep.mode}</span>
                    <span>{rep.citations.length} citations</span>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>

        {/* Active Report View */}
        <div className="lg:col-span-8 rounded-xl p-5 bg-surface border border-line space-y-4">
          {activeReport ? (
            <>
              <div className="flex flex-wrap items-start justify-between gap-3 pb-3 border-b border-line">
                <div className="space-y-1">
                  <span className="inline-block px-2 py-0.5 rounded bg-tint dark:bg-[#1A1A22] border border-brand text-caption font-black uppercase text-brand-text tabular-nums">
                    {activeReport.mode} · {activeReport.modelUsed} · {activeReport.latencyMs}ms
                  </span>
                  <h4 className="text-base font-black text-ink">
                    {activeReport.title}
                  </h4>
                </div>
                <div className="flex flex-wrap items-center gap-1.5">
                  <button
                    type="button"
                    onClick={() => void handleCopyReport(activeReport)}
                    className="min-h-[36px] px-2.5 py-1 rounded-lg bg-canvas dark:bg-subtle border border-line text-caption font-black text-ink flex items-center gap-1 cursor-pointer"
                  >
                    {copied ? <Check className="w-3.5 h-3.5 text-positive" /> : <Copy className="w-3.5 h-3.5" />}
                    {copied ? 'Copied' : 'Copy'}
                  </button>
                  <button
                    type="button"
                    onClick={() => handleDownloadReport(activeReport)}
                    className="min-h-[36px] px-2.5 py-1 rounded-lg bg-canvas dark:bg-subtle border border-line text-caption font-black text-ink flex items-center gap-1 cursor-pointer"
                  >
                    <Download className="w-3.5 h-3.5" /> .md
                  </button>
                  <button
                    type="button"
                    onClick={() => void handleSaveMemory(activeReport)}
                    className="min-h-[36px] px-2.5 py-1 rounded-lg bg-canvas dark:bg-subtle border border-line text-caption font-black text-ink flex items-center gap-1 cursor-pointer"
                  >
                    <BookmarkPlus className="w-3.5 h-3.5 text-brand-text" /> Save Vault
                  </button>
                  <button
                    type="button"
                    onClick={() => void handleSaveToNotes(activeReport)}
                    className="min-h-[36px] px-2.5 py-1 rounded-lg bg-canvas dark:bg-subtle border border-line text-caption font-black text-ink flex items-center gap-1 cursor-pointer"
                  >
                    <FilePlus2 className="w-3.5 h-3.5 text-brand-text" /> Save Note
                  </button>
                  {onSendToAgent && (
                    <button
                      type="button"
                      onClick={() =>
                        onSendToAgent(
                          `Follow up on my research report "${activeReport.title}":\n${activeReport.summary}\n\nGenerate 3 deep Socratic mastery questions and a study checklist.`,
                          'education'
                        )
                      }
                      className="min-h-[36px] px-2.5 py-1 rounded-lg bg-action text-white text-caption font-black flex items-center gap-1 cursor-pointer"
                    >
                      <Bot className="w-3.5 h-3.5" /> Deep Dive
                    </button>
                  )}
                  {onBuildWorkflow && (
                    <button
                      type="button"
                      onClick={() => onBuildWorkflow(`Master and apply research on: ${activeReport.title}`)}
                      className="min-h-[36px] px-2.5 py-1 rounded-lg bg-subtle border border-brand text-brand-text text-caption font-black flex items-center gap-1 cursor-pointer"
                    >
                      <Workflow className="w-3.5 h-3.5" /> Workflow
                    </button>
                  )}
                </div>
              </div>

              <div className="text-xs leading-relaxed text-ink space-y-2 max-h-[380px] overflow-y-auto pr-1">
                <FormattedMathText text={activeReport.reportMarkdown} />
              </div>

              {activeReport.citations.length > 0 && (
                <div className="pt-3 border-t border-line space-y-2">
                  <div className="text-caption font-black uppercase text-ink-soft">
                    Verified Grounded Sources
                  </div>
                  <div className="flex flex-wrap gap-2">
                    {activeReport.citations.map((c, idx) => (
                      <a
                        key={`${c.url}-${idx}`}
                        href={c.url}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="px-2.5 py-1.5 rounded-lg bg-canvas dark:bg-subtle border border-line text-caption font-bold text-brand-text flex items-center gap-1.5 hover:underline"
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
            <div className="py-16 text-center text-xs font-bold text-ink-soft">
              Select or generate a research report to inspect grounded findings and citations.
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
