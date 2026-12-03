import React, { useMemo, useState } from 'react';
import { Play, Download, Sparkles, Bug, CheckCircle2, LineChart, Code2, BookOpen } from 'lucide-react';
import { CODING_COURSES, CODING_LANGUAGES } from '../../data/achieversData';
import { AchieversClient } from '../../services/achieversClient';
import type { AchieversProfileState, CodingLanguageSpec } from '../../types/achievers';

interface CodingAndGraphsTabProps {
  profile: AchieversProfileState;
  onProfileUpdate: (p: AchieversProfileState) => void;
  onError: (msg: string) => void;
}

type CurvePreset = 'sin' | 'parabola' | 'damped' | 'lissajous';

export const CodingAndGraphsTab: React.FC<CodingAndGraphsTabProps> = ({
  profile,
  onProfileUpdate,
  onError,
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

  // Courses
  const [selectedTrackId, setSelectedTrackId] = useState<string>(CODING_COURSES[0].id);
  const [checkpointPick, setCheckpointPick] = useState<Record<string, number>>({});

  // --- Interactive Graphs Studio State ---
  const [preset, setPreset] = useState<CurvePreset>('sin');
  const [freqA, setFreqA] = useState(2);
  const [freqB, setFreqB] = useState(3);
  const [phaseDelta, setPhaseDelta] = useState(1.2);
  const [probeX, setProbeX] = useState(1.5);
  const [badgeClaimed, setBadgeClaimed] = useState(profile.badges.includes('Graph Explorer'));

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
    setCodingBusy(true);
    setStderr('');
    try {
      const res = await AchieversClient.runCode({ language: lang, code, stdin });
      setStdout(res.stdout || '(No output)');
      if (res.stderr) setStderr(res.stderr);
      const refreshed = await AchieversClient.awardBadge('Code Architect');
      onProfileUpdate(refreshed);
    } catch (err: any) {
      onError(err?.message || 'Code execution failed.');
    } finally {
      setCodingBusy(false);
    }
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
    if (badgeClaimed) return;
    try {
      const updated = await AchieversClient.awardBadge('Graph Explorer');
      onProfileUpdate(updated);
      setBadgeClaimed(true);
    } catch {
      // ignore
    }
  };

  return (
    <div className="space-y-5">
      {/* Studio Toggle */}
      <div className="flex flex-wrap gap-2">
        <button
          type="button"
          onClick={() => setStudioMode('coding')}
          className={`min-h-[44px] px-4 py-2 rounded-xl border-2 text-xs font-black flex items-center gap-2 cursor-pointer ${
            studioMode === 'coding'
              ? 'bg-[#6C5CE7] text-white border-[#4737C9] dark:bg-[#CCFF00] dark:text-[#09090B] dark:border-[#99BF00]'
              : 'bg-[#FFFFFF] dark:bg-[#111114] text-[#48436E] dark:text-[#B8B8C6] border-[#C8BFEB] dark:border-[#2C2C38]'
          }`}
        >
          <Code2 className="w-4 h-4" />
          AI Coding Studio &amp; Interactive Courses
        </button>
        <button
          type="button"
          onClick={() => {
            setStudioMode('graphs');
            void claimGraphBadge();
          }}
          className={`min-h-[44px] px-4 py-2 rounded-xl border-2 text-xs font-black flex items-center gap-2 cursor-pointer ${
            studioMode === 'graphs'
              ? 'bg-[#6C5CE7] text-white border-[#4737C9] dark:bg-[#CCFF00] dark:text-[#09090B] dark:border-[#99BF00]'
              : 'bg-[#FFFFFF] dark:bg-[#111114] text-[#48436E] dark:text-[#B8B8C6] border-[#C8BFEB] dark:border-[#2C2C38]'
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
            <div className="lg:col-span-7 p-5 rounded-2xl bg-[#FFFFFF] dark:bg-[#111114] border-2 border-[#C8BFEB] dark:border-[#2C2C38] space-y-3">
              {/* Language Switcher */}
              <div className="flex flex-wrap gap-1.5">
                {(Object.keys(CODING_LANGUAGES) as CodingLanguageSpec['id'][]).map((l) => (
                  <button
                    key={l}
                    type="button"
                    onClick={() => switchLanguage(l)}
                    className={`min-h-[38px] px-3 py-1 rounded-lg border-2 text-xs font-black cursor-pointer ${
                      lang === l
                        ? 'bg-[#6C5CE7] text-white border-[#4737C9] dark:bg-[#CCFF00] dark:text-[#09090B]'
                        : 'bg-[#F7F5FF] dark:bg-[#18181F] text-[#48436E] dark:text-[#B8B8C6] border-[#C8BFEB] dark:border-[#2C2C38]'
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
                  className="flex-1 min-h-[42px] px-3 py-2 rounded-xl bg-[#F7F5FF] dark:bg-[#18181F] border-2 border-[#C8BFEB] dark:border-[#2C2C38] text-xs font-bold"
                />
                <button
                  type="button"
                  disabled={codingBusy || !aiPrompt.trim()}
                  onClick={() => void handleAiGenerate()}
                  className="min-h-[42px] px-3.5 py-2 rounded-xl bg-[#6C5CE7] dark:bg-[#CCFF00] text-white dark:text-[#09090B] text-xs font-black cursor-pointer flex items-center gap-1.5"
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
                    className="px-2.5 py-1 rounded-md bg-[#F7F5FF] dark:bg-[#18181F] border border-[#C8BFEB] dark:border-[#2C2C38] text-[10px] font-bold text-[#48436E] dark:text-[#B8B8C6] cursor-pointer"
                  >
                    {p}
                  </button>
                ))}
              </div>

              <textarea
                rows={12}
                value={code}
                onChange={(e) => setCode(e.target.value)}
                spellCheck={false}
                className="w-full p-3.5 rounded-xl bg-[#09090B] text-[#F4F4F6] border-2 border-[#2C2C38] font-mono text-xs leading-relaxed"
              />

              {lang !== 'HTML' && lang !== 'CSS' && (
                <input
                  type="text"
                  value={stdin}
                  onChange={(e) => setStdin(e.target.value)}
                  placeholder="Optional STDIN..."
                  className="w-full min-h-[40px] px-3 py-1.5 rounded-xl bg-[#F7F5FF] dark:bg-[#18181F] border-2 border-[#C8BFEB] dark:border-[#2C2C38] font-mono text-xs"
                />
              )}

              <div className="flex flex-wrap gap-2">
                <button
                  type="button"
                  disabled={codingBusy}
                  onClick={() => void handleRunCode()}
                  className="min-h-[44px] px-4 py-2 rounded-xl bg-[#00B8A9] text-white text-xs font-black cursor-pointer flex items-center gap-1.5"
                >
                  <Play className="w-4 h-4" />
                  {codingBusy ? 'Running...' : lang === 'HTML' || lang === 'CSS' ? 'Render Live Frame' : `Run ${lang}`}
                </button>
                <button
                  type="button"
                  disabled={codingBusy}
                  onClick={() => void handleAiDebug()}
                  className="min-h-[44px] px-4 py-2 rounded-xl bg-[#FFF0C7] dark:bg-[#2F2107] border-2 border-[#D97706] text-[#78350F] dark:text-[#FCD34D] text-xs font-black cursor-pointer flex items-center gap-1.5"
                >
                  <Bug className="w-4 h-4" />
                  AI Debug &amp; Fix
                </button>
                <button
                  type="button"
                  onClick={handleDownloadCode}
                  className="min-h-[44px] px-4 py-2 rounded-xl bg-[#F7F5FF] dark:bg-[#18181F] border-2 border-[#C8BFEB] dark:border-[#2C2C38] text-xs font-black cursor-pointer flex items-center gap-1.5"
                >
                  <Download className="w-4 h-4" />
                  Download
                </button>
              </div>
            </div>

            {/* Output / Sandboxed Preview */}
            <div className="lg:col-span-5 p-5 rounded-2xl bg-[#FFFFFF] dark:bg-[#111114] border-2 border-[#C8BFEB] dark:border-[#2C2C38] space-y-3">
              <h4 className="text-sm font-black text-[#191536] dark:text-[#FFFFFF]">
                {lang === 'HTML' || lang === 'CSS' ? 'Sandboxed Live Browser Preview' : 'Execution Console (AI-simulated where labelled)'}
              </h4>

              {lang === 'HTML' || lang === 'CSS' ? (
                <iframe
                  title="Live HTML CSS Preview"
                  sandbox="allow-scripts"
                  srcDoc={htmlPreviewDoc}
                  className="w-full h-[360px] rounded-xl border-2 border-[#C8BFEB] dark:border-[#2C2C38] bg-white"
                />
              ) : (
                <div className="space-y-3">
                  <pre className="p-4 rounded-xl bg-[#09090B] text-[#CCFF00] border-2 border-[#2C2C38] font-mono text-xs min-h-[220px] whitespace-pre-wrap overflow-auto">
                    {stdout || 'Run code to see output. Server-side execution may be unavailable while the isolated runtime is being deployed.'}
                  </pre>
                  {stderr && (
                    <pre className="p-3 rounded-xl bg-[#361116] text-[#FCA5A5] border-2 border-[#E53935] font-mono text-xs whitespace-pre-wrap overflow-auto">
                      {stderr}
                    </pre>
                  )}
                </div>
              )}
            </div>
          </div>

          {/* Interactive Coding Courses */}
          <div className="p-5 rounded-2xl bg-[#FFFFFF] dark:bg-[#111114] border-2 border-[#C8BFEB] dark:border-[#2C2C38] space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h4 className="text-sm font-black text-[#191536] dark:text-[#FFFFFF] flex items-center gap-2">
                <BookOpen className="w-4 h-4 text-[#6C5CE7] dark:text-[#CCFF00]" />
                Interactive Coding Courses ({profile.completedCodingLessons.length} Completed)
              </h4>
              <div className="flex gap-1.5">
                {CODING_COURSES.map((track) => (
                  <button
                    key={track.id}
                    type="button"
                    onClick={() => setSelectedTrackId(track.id)}
                    className={`min-h-[38px] px-3 py-1 rounded-lg border-2 text-xs font-black cursor-pointer ${
                      selectedTrackId === track.id
                        ? 'bg-[#6C5CE7] text-white border-[#4737C9] dark:bg-[#CCFF00] dark:text-[#09090B]'
                        : 'bg-[#F7F5FF] dark:bg-[#18181F] border-[#C8BFEB] dark:border-[#2C2C38]'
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
                    className={`p-4 rounded-xl border-2 space-y-3 ${
                      done
                        ? 'bg-[#DDF7ED] dark:bg-[#113325] border-[#2FA87A]'
                        : 'bg-[#F7F5FF] dark:bg-[#18181F] border-[#C8BFEB] dark:border-[#2C2C38]'
                    }`}
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-xs font-black text-[#191536] dark:text-[#FFFFFF]">{lesson.title}</span>
                      {done && <CheckCircle2 className="w-4 h-4 text-[#0E5E40] shrink-0" />}
                    </div>
                    <p className="text-[11px] font-medium text-[#48436E] dark:text-[#B8B8C6]">{lesson.summary}</p>
                    <button
                      type="button"
                      onClick={() => {
                        setLang(activeTrack.name as CodingLanguageSpec['id']);
                        setCode(lesson.starterCode);
                      }}
                      className="w-full min-h-[36px] px-3 py-1 rounded-lg bg-[#FFFFFF] dark:bg-[#111114] border-2 border-[#C8BFEB] dark:border-[#2C2C38] text-xs font-black cursor-pointer"
                    >
                      Load Starter Code in Studio
                    </button>

                    <div className="pt-2 border-t border-[#C8BFEB] dark:border-[#2C2C38] space-y-1.5">
                      <div className="text-[11px] font-black">{lesson.checkpointQuestion}</div>
                      {lesson.checkpointOptions.map((opt, oi) => (
                        <button
                          key={oi}
                          type="button"
                          onClick={() => setCheckpointPick((prev) => ({ ...prev, [lesson.id]: oi }))}
                          className={`w-full px-2.5 py-1.5 rounded border text-left text-[11px] font-bold cursor-pointer ${
                            pick === oi
                              ? 'bg-[#6C5CE7] text-white border-[#4737C9] dark:bg-[#CCFF00] dark:text-[#09090B]'
                              : 'bg-[#FFFFFF] dark:bg-[#111114] border-[#C8BFEB] dark:border-[#2C2C38]'
                          }`}
                        >
                          {opt}
                        </button>
                      ))}
                      <button
                        type="button"
                        disabled={pick !== lesson.correctOptionIndex}
                        onClick={async () => {
                          const updated = await AchieversClient.completeCodingLesson(lesson.id, pick);
                          onProfileUpdate(updated);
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
        <div className="p-5 rounded-2xl bg-[#FFFFFF] dark:bg-[#111114] border-2 border-[#C8BFEB] dark:border-[#2C2C38] space-y-5">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <h3 className="text-sm font-black text-[#191536] dark:text-[#FFFFFF]">
                Interactive Calculus &amp; Parametric Lissajous Plotter
              </h3>
              <p className="text-xs text-[#48436E] dark:text-[#B8B8C6]">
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
                  className={`min-h-[38px] px-3 py-1 rounded-lg border-2 text-xs font-black cursor-pointer ${
                    preset === p.id
                      ? 'bg-[#6C5CE7] text-white border-[#4737C9] dark:bg-[#CCFF00] dark:text-[#09090B]'
                      : 'bg-[#F7F5FF] dark:bg-[#18181F] border-[#C8BFEB] dark:border-[#2C2C38]'
                  }`}
                >
                  {p.label}
                </button>
              ))}
            </div>
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-center">
            <div className="lg:col-span-8 rounded-xl bg-[#09090B] border-2 border-[#2C2C38] p-3">
              <svg viewBox="0 0 560 300" className="w-full h-auto block">
                <line x1="0" y1="150" x2="560" y2="150" stroke="#3A3A4A" strokeWidth="1.5" />
                <line x1="280" y1="0" x2="280" y2="300" stroke="#3A3A4A" strokeWidth="1.5" />
                {graphData.riemannRects.map((r, i) => (
                  <rect
                    key={i}
                    x={r.x}
                    y={r.y}
                    width={r.w}
                    height={r.h}
                    fill="#00B8A9"
                    fillOpacity={0.28}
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
                    <circle cx={graphData.tangentLine.px} cy={graphData.tangentLine.py} r="6" fill="#FFFFFF" />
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
                  className="w-full accent-[#6C5CE7]"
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
                    className="w-full accent-[#6C5CE7]"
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
                  className="w-full accent-[#6C5CE7]"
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

                  <div className="p-3.5 rounded-xl bg-[#F7F5FF] dark:bg-[#18181F] border-2 border-[#C8BFEB] dark:border-[#2C2C38] font-mono tabular-nums space-y-1.5">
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
