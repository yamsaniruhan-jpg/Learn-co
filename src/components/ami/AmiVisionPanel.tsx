import React, { useState, useRef } from 'react';
import {
  Eye,
  Upload,
  Camera,
  Loader2,
  BarChart2,
  BookmarkPlus,
  X,
} from 'lucide-react';
import { AmiClient } from '../../services/amiClient';
import { AmiVoiceInputButton } from './AmiVoiceInputButton';
import type { AmiAttachment, AmiVisionAnalysisMode, AmiVisionResult } from '../../types/ami';

interface AmiVisionPanelProps {
  onMemorySaved?: () => void;
}

const VISION_MODES: Array<{ id: AmiVisionAnalysisMode; label: string; desc: string }> = [
  { id: 'general', label: 'General Vision', desc: 'Scene & visual summary' },
  { id: 'document', label: 'Document Breakdown', desc: 'PDFs, claims & notes' },
  { id: 'data', label: 'Data & Charts', desc: 'CSV, tables & series' },
  { id: 'stem', label: 'STEM Problem Solver', desc: 'Equations & circuits' },
];

export const AmiVisionPanel: React.FC<AmiVisionPanelProps> = ({ onMemorySaved }) => {
  const [mode, setMode] = useState<AmiVisionAnalysisMode>('general');
  const [prompt, setPrompt] = useState('');
  const [attachment, setAttachment] = useState<AmiAttachment | null>(null);
  const [previewDataUrl, setPreviewDataUrl] = useState<string | null>(null);
  const [isAnalyzing, setIsAnalyzing] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [result, setResult] = useState<AmiVisionResult | null>(null);
  const [webcamActive, setWebcamActive] = useState(false);

  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const streamRef = useRef<MediaStream | null>(null);

  const loadFile = (file: File) => {
    setErrorMsg(null);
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

  const stopWebcam = () => {
    if (streamRef.current) {
      streamRef.current.getTracks().forEach((t) => t.stop());
      streamRef.current = null;
    }
    if (videoRef.current) videoRef.current.srcObject = null;
    setWebcamActive(false);
  };

  const openWebcam = async () => {
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ video: { width: 640, height: 480 } });
      streamRef.current = stream;
      if (videoRef.current) videoRef.current.srcObject = stream;
      setWebcamActive(true);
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

  const maxBar = result?.chartSeries?.reduce((acc, p) => Math.max(acc, Math.abs(p.value)), 0) || 1;

  return (
    <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
      {/* Input Column */}
      <form
        onSubmit={handleAnalyze}
        className="lg:col-span-5 rounded-xl p-5 bg-[#FFFFFF] dark:bg-[#111114] border-2 border-[#C8BFEB] dark:border-[#2C2C38] space-y-4"
      >
        <div>
          <h3 className="text-base font-black text-[#191536] dark:text-[#FFFFFF] flex items-center gap-2">
            <Eye className="w-4 h-4 text-[#6C5CE7] dark:text-[#CCFF00]" />
            Multimodal Vision &amp; Files
          </h3>
          <p className="text-xs font-medium text-[#48436E] dark:text-[#B8B8C6]">
            Upload photos, PDFs, CSV/JSON tables, or capture live webcam frames
          </p>
        </div>

        <div className="grid grid-cols-2 gap-2">
          {VISION_MODES.map((m) => (
            <button
              key={m.id}
              type="button"
              onClick={() => setMode(m.id)}
              className={`p-2 rounded-lg border-2 text-left cursor-pointer transition-colors ${
                mode === m.id
                  ? 'bg-[#6C5CE7] dark:bg-[#CCFF00] border-[#4737C9] dark:border-[#99BF00] text-white dark:text-[#09090B]'
                  : 'bg-[#F7F5FF] dark:bg-[#18181D] border-[#C8BFEB] dark:border-[#2C2C38] hover:border-[#6C5CE7] dark:hover:border-[#CCFF00] text-[#191536] dark:text-[#FFFFFF]'
              }`}
            >
              <div className="text-xs font-black">{m.label}</div>
              <div
                className={`text-[10px] font-semibold ${
                  mode === m.id ? 'text-[#EDE9FE] dark:text-[#18181B]' : 'text-[#48436E] dark:text-[#B8B8C6]'
                }`}
              >
                {m.desc}
              </div>
            </button>
          ))}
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
          className="p-4 rounded-xl border-2 border-dashed border-[#6C5CE7] dark:border-[#CCFF00] bg-[#F3F0FF] dark:bg-[#18181D] text-center space-y-3"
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
              <img src={previewDataUrl} alt="Upload preview" className="max-h-44 mx-auto rounded-lg border-2 border-[#C8BFEB] dark:border-[#2C2C38]" />
              <button
                type="button"
                onClick={() => {
                  setAttachment(null);
                  setPreviewDataUrl(null);
                }}
                className="mt-2 px-2.5 py-1 rounded bg-[#FFE0E2] dark:bg-[#361116] border border-[#E53935] text-[10px] font-black text-[#9E1C24] dark:text-[#FCA5A5] cursor-pointer"
              >
                Remove File
              </button>
            </div>
          ) : attachment ? (
            <div className="flex items-center justify-between px-3 py-2 rounded-lg bg-[#FFFFFF] dark:bg-[#111114] border-2 border-[#6C5CE7] dark:border-[#CCFF00] text-xs font-black text-[#191536] dark:text-[#FFFFFF]">
              <span className="truncate">{attachment.name}</span>
              <button type="button" onClick={() => setAttachment(null)} className="cursor-pointer">
                <X className="w-4 h-4" />
              </button>
            </div>
          ) : (
            <p className="text-xs font-bold text-[#48436E] dark:text-[#B8B8C6]">
              Drag &amp; drop a file, paste a screenshot here, or pick below
            </p>
          )}

          <div className="flex flex-wrap justify-center gap-2">
            <button
              type="button"
              onClick={() => fileInputRef.current?.click()}
              className="px-3 py-1.5 rounded-lg bg-[#FFFFFF] dark:bg-[#111114] border-2 border-[#C8BFEB] dark:border-[#2C2C38] text-xs font-black text-[#191536] dark:text-[#FFFFFF] flex items-center gap-1.5 cursor-pointer"
            >
              <Upload className="w-3.5 h-3.5" /> Choose File
            </button>
            <button
              type="button"
              onClick={() => (webcamActive ? stopWebcam() : void openWebcam())}
              className="px-3 py-1.5 rounded-lg bg-[#FFFFFF] dark:bg-[#111114] border-2 border-[#C8BFEB] dark:border-[#2C2C38] text-xs font-black text-[#191536] dark:text-[#FFFFFF] flex items-center gap-1.5 cursor-pointer"
            >
              <Camera className="w-3.5 h-3.5" /> {webcamActive ? 'Close Cam' : 'Webcam Snapshot'}
            </button>
          </div>
        </div>

        {webcamActive && (
          <div className="space-y-2 rounded-xl overflow-hidden border-2 border-[#6C5CE7] dark:border-[#CCFF00] bg-[#09090B] p-2">
            <video ref={videoRef} autoPlay playsInline muted className="w-full h-40 object-cover rounded-lg" />
            <button
              type="button"
              onClick={captureSnapshot}
              className="w-full py-2 rounded-lg bg-[#CCFF00] text-[#09090B] text-xs font-black cursor-pointer"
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
            placeholder="Speak or type optional question (e.g., solve Q3)..."
            className="flex-1 min-h-[44px] px-3 py-2.5 rounded-lg bg-[#F7F5FF] dark:bg-[#18181D] border-2 border-[#C8BFEB] dark:border-[#2C2C38] text-xs font-bold text-[#191536] dark:text-[#FFFFFF] placeholder-[#5F5A88] dark:placeholder-[#9494A3] focus:outline-none focus:border-[#6C5CE7] dark:focus:border-[#CCFF00]"
          />
        </div>

        <button
          type="submit"
          disabled={!attachment || isAnalyzing}
          className="w-full min-h-[44px] py-2.5 rounded-lg bg-[#6C5CE7] hover:bg-[#5B4BD6] dark:bg-[#CCFF00] dark:hover:bg-[#BCEE00] border-2 border-[#4737C9] dark:border-[#99BF00] text-white dark:text-[#09090B] text-xs font-black flex items-center justify-center gap-2 cursor-pointer disabled:bg-[#ECE8FF] dark:disabled:bg-[#18181F] disabled:text-[#5F5A88] dark:disabled:text-[#9494A3] disabled:border-[#C8BFEB] dark:disabled:border-[#2C2C38] disabled:cursor-not-allowed transition-colors"
        >
          {isAnalyzing ? <Loader2 className="w-4 h-4 animate-spin" /> : <Eye className="w-4 h-4" />}
          Analyze Input
        </button>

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

      {/* Output Column */}
      <div className="lg:col-span-7 rounded-xl p-5 bg-[#FFFFFF] dark:bg-[#111114] border-2 border-[#C8BFEB] dark:border-[#2C2C38] space-y-4">
        {result ? (
          <>
            <div className="flex flex-wrap items-start justify-between gap-2 pb-3 border-b-2 border-[#E6E0FA] dark:border-[#27272A]">
              <div>
                <span className="inline-block px-2 py-0.5 rounded bg-[#ECE7FF] dark:bg-[#1A1A22] border border-[#6C5CE7] dark:border-[#CCFF00] text-[10px] font-black uppercase text-[#6C5CE7] dark:text-[#CCFF00] tabular-nums">
                  {result.mode} · {result.modelUsed} · {result.latencyMs}ms
                </span>
                <h4 className="text-base font-black text-[#191536] dark:text-[#FFFFFF] mt-1">{result.title}</h4>
              </div>
              <button
                type="button"
                onClick={() => void handleSaveMemory()}
                className="px-3 py-1.5 rounded-lg bg-[#F7F5FF] dark:bg-[#18181D] border-2 border-[#C8BFEB] dark:border-[#2C2C38] hover:border-[#6C5CE7] dark:hover:border-[#CCFF00] text-xs font-black text-[#191536] dark:text-[#FFFFFF] flex items-center gap-1.5 cursor-pointer transition-colors"
              >
                <BookmarkPlus className="w-3.5 h-3.5" /> Save to Vault
              </button>
            </div>

            <div className="p-3.5 rounded-lg bg-[#F7F5FF] dark:bg-[#18181D] border-2 border-[#C8BFEB] dark:border-[#2C2C38] text-xs font-medium text-[#191536] dark:text-[#F4F4F5] leading-relaxed">
              {result.summary}
            </div>

            {result.chartSeries && result.chartSeries.length > 0 && (
              <div className="p-4 rounded-xl bg-[#F7F5FF] dark:bg-[#0E0E12] border-2 border-[#C8BFEB] dark:border-[#2C2C38] space-y-2.5">
                <div className="text-xs font-black text-[#191536] dark:text-[#FFFFFF] flex items-center gap-1.5">
                  <BarChart2 className="w-4 h-4 text-[#6C5CE7] dark:text-[#CCFF00]" />
                  Extracted Quantitative Series
                </div>
                <div className="space-y-2">
                  {result.chartSeries.map((pt, i) => (
                    <div key={`${pt.label}-${i}`} className="space-y-1">
                      <div className="flex justify-between text-[11px] font-bold text-[#191536] dark:text-[#FFFFFF] tabular-nums">
                        <span>{pt.label}</span>
                        <span>{pt.value}</span>
                      </div>
                      <div className="w-full h-3 rounded bg-[#ECE7FF] dark:bg-[#18181D] border border-[#C8BFEB] dark:border-[#2C2C38] overflow-hidden">
                        <div
                          className="h-full bg-[#6C5CE7] dark:bg-[#CCFF00]"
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
                <h5 className="text-xs font-black uppercase text-[#48436E] dark:text-[#B8B8C6]">Key Findings</h5>
                <ul className="space-y-1.5">
                  {result.insights.map((ins, i) => (
                    <li
                      key={i}
                      className="p-2.5 rounded-lg bg-[#F3F0FF] dark:bg-[#18181D] border border-[#C8BFEB] dark:border-[#2C2C38] text-xs font-semibold text-[#191536] dark:text-[#FFFFFF]"
                    >
                      {ins}
                    </li>
                  ))}
                </ul>
              </div>
            )}

            {result.extractedContent && (
              <div className="space-y-1.5">
                <h5 className="text-xs font-black uppercase text-[#48436E] dark:text-[#B8B8C6]">Extracted Breakdown</h5>
                <pre className="p-3 rounded-lg bg-[#FAF8FF] dark:bg-[#09090B] border-2 border-[#C8BFEB] dark:border-[#2C2C38] text-[11px] font-mono text-[#191536] dark:text-[#E4E4E7] whitespace-pre-wrap max-h-56 overflow-y-auto">
                  {result.extractedContent}
                </pre>
              </div>
            )}
          </>
        ) : (
          <div className="py-20 text-center text-xs font-bold text-[#48436E] dark:text-[#B8B8C6]">
            Upload an image, PDF, CSV/JSON file, or webcam snapshot to extract structured intelligence.
          </div>
        )}
      </div>
    </div>
  );
};
