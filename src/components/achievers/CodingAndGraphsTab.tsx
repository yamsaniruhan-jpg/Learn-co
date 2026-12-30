import React, { useMemo, useState } from 'react';
import {
  Play,
  Download,
  Sparkles,
  Bug,
  CheckCircle2,
  LineChart,
  Code2,
  BookOpen,
  Copy,
  Check,
  RotateCcw,
} from 'lucide-react';
import { CODING_COURSES, CODING_LANGUAGES } from '../../data/achieversData';
import { AchieversClient } from '../../services/achieversClient';
import { runSafeJsScript } from '../../utils/safeJsRunner';
import type { AchieversProfileState, CodingLanguageSpec } from '../../types/achievers';

interface CodingAndGraphsTabProps {
  profile: AchieversProfileState;
  onProfileUpdate: (p: AchieversProfileState) => void;
  onError: (msg: string) => void;
  onStatus?: (msg: string) => void;
}

type CurvePreset = 'sin' | 'parabola' | 'damped' | 'lissajous';

export const CodingAndGraphsTab: React.FC<CodingAndGraphsTabProps> = ({
  profile,
  onProfileUpdate,
  onError,
  onStatus,
}) => {
  const [studioMode, setStudioMode] = useState<'coding' | 'graphs'>('coding');

  // --- Coding Studio State ---
  const [lang, setLang] = useState<CodingLanguageSpec['id']>('Python');
  const [code, setCode] = useState<string>(CODING_LANGUAGES.Python.starter);
  const [stdin, setStdin] = useState<string>(CODING_LANGUAGES.Python.sampleStdin);
  const [aiPrompt, setAiPrompt] = useState('');
  const [stdout, setStdout] = useState<string>('');
  const [stderr, setStderr] = useState<string>('');
  const [codingBusy, setCodingBusy] = useState(false);
  const [copiedCode, setCopiedCode] = useState(false);

  // Courses
  const [selectedTrackId, setSelectedTrackId] = useState<string>(CODING_COURSES[0].id);
  const [checkpointPick, setCheckpointPick] = useState<Record<string, number>>({});

  // --- Interactive Graphs Studio State ---
  const [preset, setPreset] = useState<CurvePreset>('sin');
  const [freqA, setFreqA] = useState(2);
  const [freqB, setFreqB] = useState(3);
  const [phaseDelta, setPhaseDelta] = useState(1.2);
  const [probeX, setProbeX] = useState(1.5);

  const switchLanguage = (nextLang: CodingLanguageSpec['id']) => {
    setLang(nextLang);
    setCode(CODING_LANGUAGES[nextLang].starter);
    setStdin(CODING_LANGUAGES[nextLang].sampleStdin);
    setStdout('');
    setStderr('');
  };

  const handleRunCode = async () => {
    if (lang === 'HTML' || lang === 'CSS') {
      setStdout('Rendered live HTML/CSS inside the sandboxed preview frame.');
      setStderr('');
      return;
    }
    if (lang === 'JavaScript') {
      const localRes = runSafeJsScript(code, stdin);
      setStdout(localRes.stdout || '(No console output)');
      setStderr(localRes.stderr || '');
      try {
        const refreshed = await AchieversClient.awardBadge('Code Architect');
        onProfileUpdate(refreshed);
      } catch {
        // ignore badge error in guest mode
      }
      return;
    }
    setCodingBusy(true);
    setStderr('');
    try {
      const res = await AchieversClient.runCode({ language: lang, code, stdin });
      setStdout(res.stdout || '(No output)');
      if (res.stderr) setStderr(res.stderr);
      if (!profile.badges.includes('Code Architect')) {
        const refreshed = await AchieversClient.awardBadge('Code Architect');
        onProfileUpdate(refreshed);
        onStatus?.('Badge unlocked: Code Architect!');
      }
    } catch (err: any) {
      onError(err?.message || 'Code execution failed.');
    } finally {
      setCodingBusy(false);
    }
  };

  const handleCopyCode = async () => {
    try {
      await navigator.clipboard.writeText(code);
      setCopiedCode(true);
      window.setTimeout(() => setCopiedCode(false), 1600);
    } catch {
      // ignore
    }
  };

  const handleResetStarter = () => {
    setCode(CODING_LANGUAGES[lang].starter);
    setStdin(CODING_LANGUAGES[lang].sampleStdin);
    setStdout('');
    setStderr('');
  };

  const handleDownloadCode = () => {
    const extMap: Record<CodingLanguageSpec['id'], string> = {
      Python: 'py',
      'C++': 'cpp',
      JavaScript: 'js',
      Java: 'java',
      HTML: 'html',
      CSS: 'css',
    };
    const blob = new Blob([code], { type: 'text/plain;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `achievers_solution.${extMap[lang]}`;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
  };

  const handleAiGenerate = async () => {
    if (!aiPrompt.trim()) return;
    setCodingBusy(true);
    try {
      const res = await AchieversClient.generateCode({ language: lang, prompt: aiPrompt.trim() });
      setCode(res.generated.code || code);
      setStdin(res.generated.sampleStdin || '');
      setStdout(res.generated.explanation || 'Code generated.');
      setStderr('');
      onStatus?.(`${lang} code generated.`);
    } catch (err: any) {
      onError(err?.message || 'AI Code Generator failed.');
    } finally {
      setCodingBusy(false);
    }
  };

  const handleAiDebug = async () => {
    setCodingBusy(true);
    try {
      const res = await AchieversClient.debugCode({ language: lang, code, stderr });
      if (res.fix.fixedCode) setCode(res.fix.fixedCode);
      setStdout(`${res.fix.rootCause}\n\n${res.fix.explanation}`);
      setStderr('');
      onStatus?.('AI Debug fix applied.');
    } catch (err: any) {
      onError(err?.message || 'AI Debugger failed.');
    } finally {
      setCodingBusy(false);
    }
  };

  const activeTrack = CODING_COURSES.find((t) => t.id === selectedTrackId) || CODING_COURSES[0];

  const htmlPreviewDoc = useMemo(() => {
    if (lang === 'CSS') {
      return `<!doctype html><html><head><style>${code}</style></head><body><div class="grid-shell"><div class="metric-card"><h3>Card One</h3><p>Live CSS Grid Preview</p></div><div class="metric-card"><h3>Card Two</h3><p>Styled Border &amp; Padding</p></div><div class="metric-card"><h3>Card Three</h3><p>Responsive Viewport</p></div></div></body></html>`;
    }
    return `<!doctype html><html><body style="margin:0;background:#f8fafc;">${code}</body></html>`;
  }, [lang, code]);

  // --- SVG Function / Lissajous Computation ---
  const graphData = useMemo(() => {
    const W = 560;
    const H = 300;
    const cx = W / 2;
    const cy = H / 2;

    if (preset === 'lissajous') {
      const pts: string[] = [];
      for (let i = 0; i <= 240; i += 1) {
        const t = (i / 240) * Math.PI * 2;
        const x = cx + 190 * Math.sin(freqA * t + phaseDelta);
        const y = cy - 115 * Math.sin(freqB * t);
        pts.push(`${x.toFixed(1)},${y.toFixed(1)}`);
      }
      return {
        isLissajous: true,
        polyline: pts.join(' '),
        tangentLine: null,
        riemannRects: [] as Array<{ x: number; y: number; w: number; h: number }>,
        fx: 0,
        dfx: 0,
        integral: 0,
      };
    }

    const fn = (x: number) => {
      if (preset === 'parabola') return 0.25 * freqA * x * x - 1.5;
      if (preset === 'damped') return 2.2 * Math.exp(-0.22 * Math.abs(x)) * Math.sin(freqA * x + phaseDelta);
      return 2.0 * Math.sin(freqA * 0.6 * x + phaseDelta);
    };

    const mapX = (x: number) => cx + x * 46; // range [-5.5, 5.5]
    const mapY = (y: number) => cy - y * 34;

    const pts: string[] = [];
    for (let x = -5.5; x <= 5.5; x += 0.1) {
      pts.push(`${mapX(x).toFixed(1)},${mapY(fn(x)).toFixed(1)}`);
    }

    const fx = fn(probeX);
    const hStep = 0.001;
    const dfx = (fn(probeX + hStep) - fn(probeX - hStep)) / (2 * hStep);
    const x1 = probeX - 1.2;
    const x2 = probeX + 1.2;
    const y1 = fx + dfx * (x1 - probeX);
    const y2 = fx + dfx * (x2 - probeX);

    // Riemann integral from 0 to probeX
    const steps = 16;
    const a0 = Math.min(0, probeX);
    const b0 = Math.max(0, probeX);
    const dx = (b0 - a0) / steps;
    let integral = 0;
    const riemannRects: Array<{ x: number; y: number; w: number; h: number }> = [];
    if (dx > 0.001) {
      for (let i = 0; i < steps; i += 1) {
        const mx = a0 + (i + 0.5) * dx;
        const val = fn(mx);
        integral += val * dx * (probeX < 0 ? -1 : 1);
        const sx = mapX(a0 + i * dx);
        const syVal = mapY(val);
        riemannRects.push({
          x: sx,
          y: Math.min(cy, syVal),
          w: Math.max(2, dx * 46),
          h: Math.abs(cy - syVal),
        });
      }
    }

    return {
      isLissajous: false,
      polyline: pts.join(' '),
      tangentLine: {
        x1: mapX(x1),
        y1: mapY(y1),
        x2: mapX(x2),
        y2: mapY(y2),
        px: mapX(probeX),
        py: mapY(fx),
      },
      riemannRects,
      fx,
      dfx,
      integral,
    };
  }, [preset, freqA, freqB, phaseDelta, probeX]);

  const claimGraphBadge = async () => {
    if (profile.badges.includes('Graph Explorer')) return;
    try {
      const updated = await AchieversClient.awardBadge('Graph Explorer');
      onProfileUpdate(updated);
      onStatus?.('Badge unlocked: Graph Explorer!');
    } catch {
      // ignore non-critical badge award failure
    }
  };

  return (
    <div className="space-y-5">
      {/* Studio Toggle */}
      <div role="tablist" aria-label="Coding and Graphs studio mode" className="flex flex-wrap gap-2">
        <button
          type="button"
          role="tab"
          aria-selected={studioMode === 'coding'}
          onClick={() => setStudioMode('coding')}
          className={`min-h-[44px] px-4 py-2 rounded-xl border text-xs font-black flex items-center gap-2 cursor-pointer ${
            studioMode === 'coding'
              ? 'bg-action text-white border-action dark:text-white dark:border-action'
              : 'bg-surface text-ink-soft border-line'
          }`}
        >
          <Code2 className="w-4 h-4" />
          AI Coding Studio &amp; Interactive Courses
        </button>
        <button
          type="button"
          role="tab"
          aria-selected={studioMode === 'graphs'}
          onClick={() => {
            setStudioMode('graphs');
            void claimGraphBadge();
          }}
          className={`min-h-[44px] px-4 py-2 rounded-xl border text-xs font-black flex items-center gap-2 cursor-pointer ${
            studioMode === 'graphs'
              ? 'bg-action text-white border-action dark:text-white dark:border-action'
              : 'bg-surface text-ink-soft border-line'
          }`}
        >
          <LineChart className="w-4 h-4" />
          Interactive Calculus &amp; Lissajous Graphs
        </button>
      </div>

      {/* CODING STUDIO */}
      {studioMode === 'coding' && (
        <div className="space-y-6">
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
            <div className="lg:col-span-7 p-5 rounded-2xl bg-surface border border-line space-y-3">
              {/* Language Switcher */}
              <div className="flex flex-wrap gap-1.5">
                {(Object.keys(CODING_LANGUAGES) as CodingLanguageSpec['id'][]).map((l) => (
                  <button
                    key={l}
                    type="button"
                    onClick={() => switchLanguage(l)}
                    className={`min-h-[38px] px-3 py-1 rounded-lg border text-xs font-black cursor-pointer ${
                      lang === l
                        ? 'bg-action text-white border-action dark:text-white'
                        : 'bg-subtle text-ink-soft border-line'
                    }`}
                  >
                    {l}
                  </button>
                ))}
              </div>

              {/* AI Code Generator Strip */}
              <div className="flex flex-col sm:flex-row gap-2">
                <input
                  type="text"
                  value={aiPrompt}
                  onChange={(e) => setAiPrompt(e.target.value)}
                  placeholder={`Ask AI to write ${lang} code (or pick a prompt below)...`}
                  className="flex-1 min-h-[42px] px-3 py-2 rounded-xl bg-subtle border border-line text-xs font-bold"
                />
                <button
                  type="button"
                  disabled={codingBusy || !aiPrompt.trim()}
                  onClick={() => void handleAiGenerate()}
                  className="min-h-[42px] px-3.5 py-2 rounded-xl bg-action text-white text-xs font-black cursor-pointer flex items-center gap-1.5"
                >
                  <Sparkles className="w-3.5 h-3.5" />
                  Generate
                </button>
              </div>

              <div className="flex flex-wrap gap-1.5">
                {CODING_LANGUAGES[lang].prompts.map((p) => (
                  <button
                    key={p}
                    type="button"
                    onClick={() => setAiPrompt(p)}
                    className="px-2.5 py-1 rounded-md bg-subtle border border-line text-caption font-bold text-ink-soft cursor-pointer"
                  >
                    {p}
                  </button>
                ))}
              </div>

              <textarea
                rows={12}
                aria-label={`${lang} code editor`}
                value={code}
                onChange={(e) => setCode(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === 'Tab') {
                    e.preventDefault();
                    const el = e.currentTarget;
                    const start = el.selectionStart;
                    const end = el.selectionEnd;
                    const nextVal = `${code.slice(0, start)}  ${code.slice(end)}`;
                    setCode(nextVal);
                    requestAnimationFrame(() => {
                      el.selectionStart = start + 2;
                      el.selectionEnd = start + 2;
                    });
                  }
                }}
                spellCheck={false}
                className="w-full p-3.5 rounded-xl bg-canvas text-ink border border-line font-mono text-xs leading-relaxed"
              />

              {lang !== 'HTML' && lang !== 'CSS' && (
                <input
                  type="text"
                  value={stdin}
                  onChange={(e) => setStdin(e.target.value)}
                  aria-label="Standard input (STDIN)"
                  placeholder="Optional STDIN..."
                  className="w-full min-h-[40px] px-3 py-1.5 rounded-xl bg-subtle border border-line font-mono text-xs text-ink"
                />
              )}

              <div className="flex flex-wrap gap-2">
                <button
                  type="button"
                  disabled={codingBusy}
                  onClick={() => void handleRunCode()}
                  className="min-h-[44px] px-4 py-2 rounded-xl bg-[#00B8A9] hover:bg-[#00998C] text-white text-xs font-black cursor-pointer flex items-center gap-1.5"
                >
                  <Play className="w-4 h-4" />
                  {codingBusy
                    ? 'Running...'
                    : lang === 'HTML' || lang === 'CSS'
                    ? 'Render Live Frame'
                    : lang === 'JavaScript'
                    ? 'Run JS (Safe Local)'
                    : `Run ${lang}`}
                </button>
                <button
                  type="button"
                  disabled={codingBusy}
                  onClick={() => void handleAiDebug()}
                  className="min-h-[44px] px-4 py-2 rounded-xl bg-[#FFF0C7] dark:bg-[#2F2107] border border-[#D97706] text-[#78350F] dark:text-[#FCD34D] text-xs font-black cursor-pointer flex items-center gap-1.5"
                >
                  <Bug className="w-4 h-4" />
                  AI Debug &amp; Fix
                </button>
                <button
                  type="button"
                  onClick={() => void handleCopyCode()}
                  className="min-h-[44px] px-3.5 py-2 rounded-xl bg-subtle border border-line text-xs font-black text-ink cursor-pointer flex items-center gap-1.5"
                >
                  {copiedCode ? <Check className="w-4 h-4 text-positive" /> : <Copy className="w-4 h-4" />}
                  {copiedCode ? 'Copied' : 'Copy'}
                </button>
                <button
                  type="button"
                  onClick={handleResetStarter}
                  className="min-h-[44px] px-3.5 py-2 rounded-xl bg-subtle border border-line text-xs font-black text-ink cursor-pointer flex items-center gap-1.5"
                >
                  <RotateCcw className="w-4 h-4" />
                  Reset
                </button>
                <button
                  type="button"
                  onClick={handleDownloadCode}
                  className="min-h-[44px] px-3.5 py-2 rounded-xl bg-subtle border border-line text-xs font-black text-ink cursor-pointer flex items-center gap-1.5"
                >
                  <Download className="w-4 h-4" />
                  Download
                </button>
              </div>
            </div>

            {/* Output / Sandboxed Preview */}
            <div className="lg:col-span-5 p-5 rounded-2xl bg-surface border border-line space-y-3">
              <h4 className="text-sm font-black text-ink">
                {lang === 'HTML' || lang === 'CSS' ? 'Sandboxed Live Browser Preview' : 'Execution Console (AI-simulated where labelled)'}
              </h4>

              {lang === 'HTML' || lang === 'CSS' ? (
                <iframe
                  title="Live HTML CSS Preview"
                  sandbox="allow-scripts"
                  srcDoc={htmlPreviewDoc}
                  className="w-full h-[360px] rounded-xl border border-line bg-white"
                />
              ) : (
                <div className="space-y-3">
                  <pre className="p-4 rounded-xl bg-canvas text-brand-text border border-line font-mono text-xs min-h-[220px] whitespace-pre-wrap overflow-auto">
                    {stdout || 'Run code to see output. Server-side execution may be unavailable while the isolated runtime is being deployed.'}
                  </pre>
                  {stderr && (
                    <pre className="p-3 rounded-xl bg-[#361116] text-[#FCA5A5] border border-[#E53935] font-mono text-xs whitespace-pre-wrap overflow-auto">
                      {stderr}
                    </pre>
                  )}
                </div>
              )}
            </div>
          </div>

          {/* Interactive Coding Courses */}
          <div className="p-5 rounded-2xl bg-surface border border-line space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h4 className="text-sm font-black text-ink flex items-center gap-2">
                <BookOpen className="w-4 h-4 text-brand-text" />
                Interactive Coding Courses ({profile.completedCodingLessons.length} Completed)
              </h4>
              <div className="flex gap-1.5">
                {CODING_COURSES.map((track) => (
                  <button
                    key={track.id}
                    type="button"
                    onClick={() => setSelectedTrackId(track.id)}
                    className={`min-h-[38px] px-3 py-1 rounded-lg border text-xs font-black cursor-pointer ${
                      selectedTrackId === track.id
                        ? 'bg-action text-white border-action dark:text-white'
                        : 'bg-subtle border-line'
                    }`}
                  >
                    {track.name}
                  </button>
                ))}
              </div>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
              {activeTrack.lessons.map((lesson) => {
                const done = profile.completedCodingLessons.includes(lesson.id);
                const pick = checkpointPick[lesson.id];
                return (
                  <div
                    key={lesson.id}
                    className={`p-4 rounded-xl border space-y-3 ${
                      done
                        ? 'bg-[#DDF7ED] dark:bg-[#113325] border-[#2FA87A]'
                        : 'bg-subtle border-line'
                    }`}
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-xs font-black text-ink">{lesson.title}</span>
                      {done && <CheckCircle2 className="w-4 h-4 text-[#0E5E40] shrink-0" />}
                    </div>
                    <p className="text-caption font-medium text-ink-soft">{lesson.summary}</p>
                    <button
                      type="button"
                      onClick={() => {
                        setLang(activeTrack.name as CodingLanguageSpec['id']);
                        setCode(lesson.starterCode);
                        setStdout('');
                        setStderr('');
                        onStatus?.(`Loaded "${lesson.title}" starter code.`);
                      }}
                      className="w-full min-h-[36px] px-3 py-1 rounded-lg bg-surface border border-line text-xs font-black cursor-pointer"
                    >
                      Load Starter Code in Studio
                    </button>

                    <div className="pt-2 border-t border-line space-y-1.5">
                      <div className="text-caption font-black">{lesson.checkpointQuestion}</div>
                      {lesson.checkpointOptions.map((opt, oi) => (
                        <button
                          key={oi}
                          type="button"
                          onClick={() => setCheckpointPick((prev) => ({ ...prev, [lesson.id]: oi }))}
                          className={`w-full px-2.5 py-1.5 rounded border text-left text-caption font-bold cursor-pointer ${
                            pick === oi
                              ? 'bg-action text-white border-action dark:text-white'
                              : 'bg-surface border-line'
                          }`}
                        >
                          {opt}
                        </button>
                      ))}
                      <button
                        type="button"
                        disabled={pick !== lesson.correctOptionIndex || done}
                        onClick={async () => {
                          try {
                            const updated = await AchieversClient.completeCodingLesson(lesson.id, pick);
                            onProfileUpdate(updated);
                            onStatus?.(`Lesson "${lesson.title}" completed (+45 XP)!`);
                          } catch (err: any) {
                            onError(err?.message || 'Failed to save lesson completion.');
                          }
                        }}
                        className="w-full min-h-[36px] mt-1 px-3 py-1 rounded-lg bg-[#00B8A9] text-white text-xs font-black cursor-pointer disabled:opacity-50"
                      >
                        {done ? 'Completed (+45 XP)' : pick === lesson.correctOptionIndex ? 'Verify & Complete (+45 XP)' : 'Select Correct Answer'}
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        </div>
      )}

      {/* INTERACTIVE GRAPHS STUDIO */}
      {studioMode === 'graphs' && (
        <div className="p-5 rounded-2xl bg-surface border border-line space-y-5">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <h3 className="text-sm font-black text-ink">
                Interactive Calculus &amp; Parametric Lissajous Plotter
              </h3>
              <p className="text-xs text-ink-soft">
                Inspect instantaneous derivative tangents f′(x₀), shaded Riemann integral ∑ f(x)Δx, and harmonic Lissajous ratios.
              </p>
            </div>
            <div className="flex flex-wrap gap-1.5">
              {[
                { id: 'sin' as const, label: 'Sine Wave' },
                { id: 'parabola' as const, label: 'Parabola x²' },
                { id: 'damped' as const, label: 'Damped Oscillation' },
                { id: 'lissajous' as const, label: 'Parametric Lissajous' },
              ].map((p) => (
                <button
                  key={p.id}
                  type="button"
                  onClick={() => setPreset(p.id)}
                  className={`min-h-[38px] px-3 py-1 rounded-lg border text-xs font-black cursor-pointer ${
                    preset === p.id
                      ? 'bg-action text-white border-action dark:text-white'
                      : 'bg-subtle border-line'
                  }`}
                >
                  {p.label}
                </button>
              ))}
            </div>
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-center">
            <div className="lg:col-span-8 rounded-xl bg-[#191536] border border-line p-3">
              <svg viewBox="0 0 560 300" className="w-full h-auto block" role="img" aria-label="Interactive Calculus and Lissajous Plot">
                <line x1="0" y1="150" x2="560" y2="150" stroke="#5A5388" strokeWidth="1.5" />
                <line x1="280" y1="0" x2="280" y2="300" stroke="#5A5388" strokeWidth="1.5" />
                {graphData.riemannRects.map((r, i) => (
                  <rect
                    key={i}
                    x={r.x}
                    y={r.y}
                    width={r.w}
                    height={r.h}
                    fill="#00B8A9"
                    fillOpacity={0.35}
                  />
                ))}
                <polyline fill="none" stroke="#CCFF00" strokeWidth="3" points={graphData.polyline} />
                {graphData.tangentLine && (
                  <>
                    <line
                      x1={graphData.tangentLine.x1}
                      y1={graphData.tangentLine.y1}
                      x2={graphData.tangentLine.x2}
                      y2={graphData.tangentLine.y2}
                      stroke="#F25F5C"
                      strokeWidth="2.5"
                      strokeDasharray="6 4"
                    />
                    <circle cx={graphData.tangentLine.px} cy={graphData.tangentLine.py} r="6" fill="#FFFFFF" stroke="#191536" strokeWidth="1.5" />
                  </>
                )}
              </svg>
            </div>

            <div className="lg:col-span-4 space-y-3 text-xs">
              <label className="block font-bold">
                Frequency / Scale A: {freqA}
                <input
                  type="range"
                  min={1}
                  max={6}
                  step={0.5}
                  value={freqA}
                  onChange={(e) => setFreqA(Number(e.target.value))}
                  className="w-full accent-brand"
                />
              </label>

              {preset === 'lissajous' && (
                <label className="block font-bold">
                  Frequency B: {freqB}
                  <input
                    type="range"
                    min={1}
                    max={6}
                    step={0.5}
                    value={freqB}
                    onChange={(e) => setFreqB(Number(e.target.value))}
                    className="w-full accent-brand"
                  />
                </label>
              )}

              <label className="block font-bold">
                Phase Shift δ: {phaseDelta.toFixed(1)} rad
                <input
                  type="range"
                  min={0}
                  max={6.2}
                  step={0.2}
                  value={phaseDelta}
                  onChange={(e) => setPhaseDelta(Number(e.target.value))}
                  className="w-full accent-brand"
                />
              </label>

              {!graphData.isLissajous && (
                <>
                  <label className="block font-bold">
                    Derivative / Integral Probe x₀: {probeX.toFixed(1)}
                    <input
                      type="range"
                      min={-4.5}
                      max={4.5}
                      step={0.2}
                      value={probeX}
                      onChange={(e) => setProbeX(Number(e.target.value))}
                      className="w-full accent-[#00B8A9]"
                    />
                  </label>

                  <div className="p-3.5 rounded-xl bg-subtle border border-line font-mono tabular-nums space-y-1.5">
                    <div>f({probeX.toFixed(1)}) = {graphData.fx.toFixed(3)}</div>
                    <div className="text-[#F25F5C]">Tangent Slope f′(x₀) = {graphData.dfx.toFixed(3)}</div>
                    <div className="text-[#00B8A9]">Integral ∫₀^x₀ f(t)dt ≈ {graphData.integral.toFixed(3)}</div>
                  </div>
                </>
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
