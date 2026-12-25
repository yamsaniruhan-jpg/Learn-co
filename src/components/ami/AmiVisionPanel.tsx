import React, { useState, useRef, useEffect, useCallback } from 'react';
import {
  Eye,
  Upload,
  Camera,
  Loader2,
  BarChart2,
  BookmarkPlus,
  X,
  Copy,
  Check,
  Bot,
  FilePlus2,
} from 'lucide-react';
import { AmiClient } from '../../services/amiClient';
import { AiToolsClient } from '../../services/aiToolsClient';
import { AuthClient } from '../../services/authClient';
import { AmiVoiceInputButton } from './AmiVoiceInputButton';
import { FormattedMathText } from '../common/FormattedMathText';
import type { AmiAgentMode, AmiAttachment, AmiVisionAnalysisMode, AmiVisionResult } from '../../types/ami';

interface AmiVisionPanelProps {
  onMemorySaved?: () => void;
  onSendToAgent?: (prompt: string, agentMode?: AmiAgentMode) => void;
}

const VISION_MODES: Array<{ id: AmiVisionAnalysisMode; label: string; desc: string }> = [
  { id: 'general', label: 'General Vision', desc: 'Scene & visual summary' },
  { id: 'document', label: 'Document Breakdown', desc: 'PDFs, claims & notes' },
  { id: 'data', label: 'Data & Charts', desc: 'CSV, tables & series' },
  { id: 'stem', label: 'STEM Problem Solver', desc: 'Equations & circuits' },
];

export const AmiVisionPanel: React.FC<AmiVisionPanelProps> = ({
  onMemorySaved,
  onSendToAgent,
}) => {
  const [mode, setMode] = useState<AmiVisionAnalysisMode>('general');
  const [prompt, setPrompt] = useState('');
  const [attachment, setAttachment] = useState<AmiAttachment | null>(null);
  const [previewDataUrl, setPreviewDataUrl] = useState<string | null>(null);
  const [isAnalyzing, setIsAnalyzing] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [copied, setCopied] = useState(false);
  const [result, setResult] = useState<AmiVisionResult | null>(null);
  const [webcamActive, setWebcamActive] = useState(false);

  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const streamRef = useRef<MediaStream | null>(null);

  const stopWebcam = useCallback(() => {
    if (streamRef.current) {
      streamRef.current.getTracks().forEach((t) => t.stop());
      streamRef.current = null;
    }
    if (videoRef.current) videoRef.current.srcObject = null;
    setWebcamActive(false);
  }, []);

  useEffect(() => {
    return () => {
      if (streamRef.current) {
        streamRef.current.getTracks().forEach((t) => t.stop());
        streamRef.current = null;
      }
    };
  }, []);

  const loadFile = (file: File) => {
    setErrorMsg(null);
    if (file.size > 5 * 1024 * 1024) {
      setErrorMsg('File exceeds the 5 MB multimodal limit. Please compress or crop first.');
      return;
    }
    const reader = new FileReader();
    reader.onload = () => {
      const full = String(reader.result || '');
      const comma = full.indexOf(',');
      const b64 = comma >= 0 ? full.slice(comma + 1) : full;
      const mime = file.type || 'text/plain';
      setAttachment({ name: file.name, mimeType: mime, data: b64 });
      setPreviewDataUrl(mime.startsWith('image/') ? full : null);
    };
    reader.onerror = () => setErrorMsg('Unable to read selected file.');
    reader.readAsDataURL(file);
  };

  const openWebcam = async () => {
    setErrorMsg(null);
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ video: { width: 640, height: 480 } });
      streamRef.current = stream;
      setWebcamActive(true);
      requestAnimationFrame(() => {
        if (videoRef.current) {
          videoRef.current.srcObject = stream;
        }
      });
    } catch (err: any) {
      setErrorMsg(err?.message || 'Camera access denied.');
    }
  };

  const captureSnapshot = () => {
    const vid = videoRef.current;
    if (!vid) return;
    const canvas = document.createElement('canvas');
    canvas.width = vid.videoWidth || 640;
    canvas.height = vid.videoHeight || 480;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;
    ctx.drawImage(vid, 0, 0, canvas.width, canvas.height);
    const full = canvas.toDataURL('image/jpeg', 0.85);
    const b64 = full.split(',')[1] || '';
    setAttachment({ name: `snapshot-${Date.now()}.jpg`, mimeType: 'image/jpeg', data: b64 });
    setPreviewDataUrl(full);
    stopWebcam();
  };

  const handleAnalyze = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!attachment || isAnalyzing) return;
    setErrorMsg(null);
    setNotice(null);
    setIsAnalyzing(true);

    try {
      const res = await AmiClient.analyzeVisionFile({
        mode,
        prompt: prompt.trim() || undefined,
        attachment,
      });
      setResult(res);
    } catch (err: any) {
      setErrorMsg(err?.message || 'Multimodal analysis failed.');
    } finally {
      setIsAnalyzing(false);
    }
  };

  const handleSaveMemory = async () => {
    if (!result) return;
    try {
      await AmiClient.saveMemory({
        title: `Vision: ${result.title.slice(0, 80)}`,
        content: `${result.summary}\n${result.insights.slice(0, 3).join('; ')}`,
        category: 'learning',
        importance: 'medium',
      });
      setNotice('Saved analysis summary to Memory Vault.');
      onMemorySaved?.();
    } catch (err: any) {
      setErrorMsg(err?.message || 'Failed to save to vault.');
    }
  };

  const handleSaveToNotes = async () => {
    if (!result) return;
    if (!AuthClient.hasSession()) {
      setErrorMsg('Sign in to save multimodal breakdowns to your Saved Notes library.');
      return;
    }
    try {
      const markdown = `### Summary\n${result.summary}\n\n### Key Findings\n${result.insights
        .map((ins) => `- ${ins}`)
        .join('\n')}${
        result.extractedContent ? `\n\n### Extracted Breakdown\n\`\`\`\n${result.extractedContent}\n\`\`\`` : ''
      }`;
      await AiToolsClient.saveNote({
        title: result.title,
        subjectId: mode === 'stem' ? 'physics' : 'data_science',
        difficulty: 'intermediate',
        summary: result.summary,
        markdownNotes: markdown,
        keyTerms: [result.mode],
        sourceType: 'ai_notes_maker',
      });
      setNotice('Saved multimodal breakdown to your Personal Saved Notes.');
    } catch (err: any) {
      setErrorMsg(err?.message || 'Unable to save breakdown to notes.');
    }
  };

  const handleCopyResult = async () => {
    if (!result) return;
    const text = `# ${result.title}\n\n${result.summary}\n\n## Key Findings\n${result.insights
      .map((i) => `- ${i}`)
      .join('\n')}${result.extractedContent ? `\n\n## Extracted Breakdown\n${result.extractedContent}` : ''}`;
    try {
      await navigator.clipboard.writeText(text);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 1600);
    } catch {
      // ignore clipboard errors
    }
  };

  const maxBar = result?.chartSeries?.reduce((acc, p) => Math.max(acc, Math.abs(p.value)), 0) || 1;

  return (
    <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
      {/* Input Column */}
      <form
        onSubmit={handleAnalyze}
        className="lg:col-span-5 rounded-xl p-5 bg-surface border border-line space-y-4"
      >
        <div>
          <h3 className="text-base font-black text-ink flex items-center gap-2">
            <Eye className="w-4 h-4 text-brand-text" />
            Multimodal Vision &amp; Files
          </h3>
          <p className="text-xs font-medium text-ink-soft">
            Upload photos, PDFs, CSV/JSON tables, or capture live webcam frames (up to 5 MB)
          </p>
        </div>

        <div role="group" aria-label="Vision analysis mode" className="grid grid-cols-2 gap-2">
          {VISION_MODES.map((m) => {
            const active = mode === m.id;
            return (
              <button
                key={m.id}
                type="button"
                aria-pressed={active}
                onClick={() => setMode(m.id)}
                className={`p-2.5 rounded-lg border text-left cursor-pointer transition-colors ${
                  active
                    ? 'bg-action border-action text-white'
                    : 'bg-subtle border-line hover:border-brand text-ink'
                }`}
              >
                <div className="text-xs font-black">{m.label}</div>
                <div
                  className={`text-caption font-semibold ${
                    active ? 'text-white/90' : 'text-ink-soft'
                  }`}
                >
                  {m.desc}
                </div>
              </button>
            );
          })}
        </div>

        <div
          onDragOver={(e) => e.preventDefault()}
          onDrop={(e) => {
            e.preventDefault();
            const f = e.dataTransfer.files?.[0];
            if (f) loadFile(f);
          }}
          onPaste={(e) => {
            const img = Array.from(e.clipboardData.items).find((i) => i.type.startsWith('image/'));
            const f = img?.getAsFile();
            if (f) loadFile(f);
          }}
          className="p-4 rounded-xl border border-dashed border-brand bg-canvas dark:bg-subtle text-center space-y-3"
        >
          <input
            ref={fileInputRef}
            type="file"
            accept="image/*,.pdf,.csv,.json,.txt,.md"
            className="hidden"
            onChange={(e) => {
              const f = e.target.files?.[0];
              if (f) loadFile(f);
            }}
          />

          {previewDataUrl ? (
            <div className="relative">
              <img src={previewDataUrl} alt="Upload preview" className="max-h-44 mx-auto rounded-lg border border-line" />
              <button
                type="button"
                onClick={() => {
                  setAttachment(null);
                  setPreviewDataUrl(null);
                }}
                className="mt-2 px-2.5 py-1 rounded bg-[#FFE0E2] dark:bg-[#361116] border border-[#E53935] text-caption font-black text-[#9E1C24] dark:text-[#FCA5A5] cursor-pointer"
              >
                Remove File
              </button>
            </div>
          ) : attachment ? (
            <div className="flex items-center justify-between px-3 py-2 rounded-lg bg-surface border border-brand text-xs font-black text-ink">
              <span className="truncate">{attachment.name}</span>
              <button
                type="button"
                aria-label="Clear selected file"
                onClick={() => setAttachment(null)}
                className="cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
          ) : (
            <p className="text-xs font-bold text-ink-soft">
              Drag &amp; drop a file, paste a screenshot here, or pick below
            </p>
          )}

          <div className="flex flex-wrap justify-center gap-2">
            <button
              type="button"
              onClick={() => fileInputRef.current?.click()}
              className="min-h-[38px] px-3 py-1.5 rounded-lg bg-surface border border-line text-xs font-black text-ink flex items-center gap-1.5 cursor-pointer"
            >
              <Upload className="w-3.5 h-3.5" /> Choose File
            </button>
            <button
              type="button"
              onClick={() => (webcamActive ? stopWebcam() : void openWebcam())}
              className="min-h-[38px] px-3 py-1.5 rounded-lg bg-surface border border-line text-xs font-black text-ink flex items-center gap-1.5 cursor-pointer"
            >
              <Camera className="w-3.5 h-3.5" /> {webcamActive ? 'Close Cam' : 'Webcam Snapshot'}
            </button>
          </div>
        </div>

        {webcamActive && (
          <div className="space-y-2 rounded-xl overflow-hidden border border-brand bg-canvas p-2">
            <video ref={videoRef} autoPlay playsInline muted className="w-full h-40 object-cover rounded-lg" />
            <button
              type="button"
              onClick={captureSnapshot}
              className="w-full min-h-[40px] py-2 rounded-lg bg-action text-white text-xs font-black cursor-pointer"
            >
              Capture Snapshot Frame
            </button>
          </div>
        )}

        <div className="flex gap-2">
          <AmiVoiceInputButton
            disabled={isAnalyzing}
            promptHint="Question about uploaded image or document"
            onError={(err) => setErrorMsg(err)}
            onTranscript={(spoken) =>
              setPrompt((prev) => (prev.trim() ? `${prev.trim()} ${spoken}` : spoken))
            }
          />
          <input
            type="text"
            value={prompt}
            onChange={(e) => setPrompt(e.target.value)}
            aria-label="Vision prompt instructions"
            placeholder="Speak or type optional question (e.g., solve Q3)..."
            className="flex-1 min-h-[44px] px-3 py-2.5 rounded-lg bg-subtle border border-line text-xs font-bold text-ink placeholder:text-ink-muted focus:outline-none focus:border-brand"
          />
        </div>

        <button
          type="submit"
          disabled={!attachment || isAnalyzing}
          className="w-full min-h-[44px] py-2.5 rounded-lg bg-action hover:bg-action-hover border border-action text-white text-xs font-black flex items-center justify-center gap-2 cursor-pointer disabled:bg-tint dark:disabled:bg-subtle disabled:text-ink-muted disabled:border-line disabled:cursor-not-allowed transition-colors"
        >
          {isAnalyzing ? <Loader2 className="w-4 h-4 animate-spin" /> : <Eye className="w-4 h-4" />}
          Analyze Input
        </button>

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

      {/* Output Column */}
      <div className="lg:col-span-7 rounded-xl p-5 bg-surface border border-line space-y-4">
        {result ? (
          <>
            <div className="flex flex-wrap items-start justify-between gap-2 pb-3 border-b border-line">
              <div>
                <span className="inline-block px-2 py-0.5 rounded bg-tint dark:bg-[#1A1A22] border border-brand text-caption font-black uppercase text-brand-text tabular-nums">
                  {result.mode} · {result.modelUsed} · {result.latencyMs}ms
                </span>
                <h4 className="text-base font-black text-ink mt-1">{result.title}</h4>
              </div>
              <div className="flex flex-wrap items-center gap-1.5">
                <button
                  type="button"
                  onClick={() => void handleCopyResult()}
                  className="min-h-[36px] px-2.5 py-1 rounded-lg bg-subtle border border-line text-caption font-black text-ink flex items-center gap-1 cursor-pointer"
                >
                  {copied ? <Check className="w-3.5 h-3.5 text-positive" /> : <Copy className="w-3.5 h-3.5" />}
                  {copied ? 'Copied' : 'Copy'}
                </button>
                <button
                  type="button"
                  onClick={() => void handleSaveMemory()}
                  className="min-h-[36px] px-2.5 py-1 rounded-lg bg-subtle border border-line hover:border-brand text-caption font-black text-ink flex items-center gap-1 cursor-pointer transition-colors"
                >
                  <BookmarkPlus className="w-3.5 h-3.5 text-brand-text" /> Vault
                </button>
                <button
                  type="button"
                  onClick={() => void handleSaveToNotes()}
                  className="min-h-[36px] px-2.5 py-1 rounded-lg bg-subtle border border-line hover:border-brand text-caption font-black text-ink flex items-center gap-1 cursor-pointer transition-colors"
                >
                  <FilePlus2 className="w-3.5 h-3.5 text-brand-text" /> Save Note
                </button>
                {onSendToAgent && (
                  <button
                    type="button"
                    onClick={() =>
                      onSendToAgent(
                        `Based on my ${result.mode.toUpperCase()} file analysis "${result.title}":\n${result.summary}\n${result.insights.slice(0, 3).join('\n')}\n\nWalk me through a practice problem or verification check.`,
                        result.mode === 'stem' ? 'education' : 'document'
                      )
                    }
                    className="min-h-[36px] px-2.5 py-1 rounded-lg bg-action text-white text-caption font-black flex items-center gap-1 cursor-pointer"
                  >
                    <Bot className="w-3.5 h-3.5" /> Ask Agent
                  </button>
                )}
              </div>
            </div>

            <div className="p-3.5 rounded-lg bg-subtle border border-line text-xs font-medium text-ink leading-relaxed">
              <FormattedMathText text={result.summary} />
            </div>

            {result.chartSeries && result.chartSeries.length > 0 && (
              <div className="p-4 rounded-xl bg-subtle dark:bg-canvas border border-line space-y-2.5">
                <div className="text-xs font-black text-ink flex items-center gap-1.5">
                  <BarChart2 className="w-4 h-4 text-brand-text" />
                  Extracted Quantitative Series
                </div>
                <div className="space-y-2">
                  {result.chartSeries.map((pt, i) => (
                    <div key={`${pt.label}-${i}`} className="space-y-1">
                      <div className="flex justify-between text-caption font-bold text-ink tabular-nums">
                        <span>{pt.label}</span>
                        <span>{pt.value}</span>
                      </div>
                      <div className="w-full h-3 rounded bg-tint dark:bg-subtle border border-line overflow-hidden">
                        <div
                          className="h-full bg-action"
                          style={{ width: `${Math.min(100, Math.round((Math.abs(pt.value) / maxBar) * 100))}%` }}
                        />
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            )}

            {result.insights.length > 0 && (
              <div className="space-y-2">
                <h5 className="text-xs font-black uppercase text-ink-soft">Key Findings</h5>
                <ul className="space-y-1.5">
                  {result.insights.map((ins, i) => (
                    <li
                      key={i}
                      className="p-2.5 rounded-lg bg-canvas dark:bg-subtle border border-line text-xs font-semibold text-ink"
                    >
                      <FormattedMathText text={ins} inline />
                    </li>
                  ))}
                </ul>
              </div>
            )}

            {result.extractedContent && (
              <div className="space-y-1.5">
                <h5 className="text-xs font-black uppercase text-ink-soft">Extracted Breakdown</h5>
                <div className="p-3 rounded-lg bg-[#FAF8FF] dark:bg-canvas border border-line text-xs text-ink whitespace-pre-wrap max-h-56 overflow-y-auto">
                  <FormattedMathText text={result.extractedContent} />
                </div>
              </div>
            )}
          </>
        ) : (
          <div className="py-20 text-center text-xs font-bold text-ink-soft">
            Upload an image, PDF, CSV/JSON file, or webcam snapshot to extract structured intelligence.
          </div>
        )}
      </div>
    </div>
  );
};
