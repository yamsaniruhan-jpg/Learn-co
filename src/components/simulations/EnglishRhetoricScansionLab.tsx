import React, { useMemo, useState } from 'react';
import { BookOpen, RotateCcw } from 'lucide-react';

interface PresetLine {
  label: string;
  meterHint: string;
  text: string;
  rhetoricalNote: string;
}

const PRESETS: PresetLine[] = [
  {
    label: 'Iambic Pentameter (Shakespeare)',
    meterHint: '5 iambs (da-DUM × 5 = 10 syllables)',
    text: 'Shall I compare thee to a summer day',
    rhetoricalNote: 'Regular rising iambic cadence balancing an interrogative opening.',
  },
  {
    label: 'Trochaic Tetrameter (Blake)',
    meterHint: '4 trochees (DUM-da × 4)',
    text: 'Tiger tiger burning bright in the forest night',
    rhetoricalNote: 'Catalectic falling meter drives urgent trochaic percussion.',
  },
  {
    label: 'Periodic Parallelism (Rhetoric)',
    meterHint: 'Anaphora + balanced clauses',
    text: 'We shall fight on the beaches, we shall fight on the landing grounds.',
    rhetoricalNote: 'Anaphora ("we shall fight") amplifies resolve while syntactic parallelism equalizes clauses.',
  },
  {
    label: 'Antithesis & Chiasmus',
    meterHint: 'Inverted AB:BA parallel balance',
    text: 'Ask not what your country can do for you; ask what you can do for your country.',
    rhetoricalNote: 'Chiasmus reverses subject-object symmetry around the semicolon.',
  },
];

function countSyllables(word: string): number {
  const clean = word.toLowerCase().replace(/[^a-z]/g, '');
  if (!clean) return 0;
  if (clean.length <= 3) return 1;
  const trimmed = clean.replace(/(?:[^laeiouy]es|ed|[^laeiouy]e)$/, '').replace(/^y/, '');
  const matches = trimmed.match(/[aeiouy]{1,2}/g);
  return Math.max(1, matches ? matches.length : 1);
}

export const EnglishRhetoricScansionLab: React.FC = () => {
  const [text, setText] = useState<string>(PRESETS[0].text);
  const [meterStyle, setMeterStyle] = useState<'iambic' | 'trochaic'>('iambic');

  const analysis = useMemo(() => {
    const words = text.trim().split(/\s+/).filter(Boolean);
    const wordBreakdown = words.map((w) => ({
      word: w,
      syllables: countSyllables(w),
    }));
    const totalSyllables = wordBreakdown.reduce((acc, w) => acc + w.syllables, 0);

    // Build alternating stress contour based on chosen scansion frame
    const symbols: string[] = [];
    for (let i = 0; i < totalSyllables; i++) {
      if (meterStyle === 'iambic') symbols.push(i % 2 === 0 ? '˘' : '´');
      else symbols.push(i % 2 === 0 ? '´' : '˘');
    }

    const clauses = text.split(/[.;!?]+/).filter((s) => s.trim().length > 0);
    const hasSemicolon = text.includes(';');
    const commaCount = (text.match(/,/g) || []).length;
    const lowerWords = words.map((w) => w.toLowerCase().replace(/[^a-z']/g, ''));
    const freqMap = new Map<string, number>();
    lowerWords.forEach((w) => {
      if (w.length > 2) freqMap.set(w, (freqMap.get(w) || 0) + 1);
    });
    const repeatedTerms = Array.from(freqMap.entries())
      .filter(([, count]) => count >= 2)
      .map(([w, count]) => `${w} (${count}×)`);

    const feetLabel =
      totalSyllables === 10
        ? 'Pentameter (5 feet)'
        : totalSyllables === 8
        ? 'Tetrameter (4 feet)'
        : totalSyllables === 12
        ? 'Hexameter / Alexandrine (6 feet)'
        : `${Math.round(totalSyllables / 2)}-Foot Cadence`;

    return {
      words,
      wordBreakdown,
      totalSyllables,
      symbols,
      clausesCount: clauses.length,
      hasSemicolon,
      commaCount,
      repeatedTerms,
      feetLabel,
    };
  }, [text, meterStyle]);

  return (
    <div className="bg-surface rounded-2xl border border-line p-5 sm:p-6 elev-1 space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 border-b border-line pb-4">
        <div>
          <span className="text-caption font-extrabold uppercase tracking-wider text-brand-text">
            English Prosody &amp; Rhetoric Virtual Lab
          </span>
          <h2 className="text-lg sm:text-xl font-extrabold text-ink">
            Interactive Metrical Scansion &amp; Syntactic Parallelism Analyzer
          </h2>
          <p className="text-xs font-medium text-ink-soft mt-1">
            Load classical verse or prose rhetoric, edit any line, and inspect syllable counts, metrical feet, repetition tropes, and clause structure.
          </p>
        </div>

        <button
          type="button"
          onClick={() => { setText(PRESETS[0].text); setMeterStyle('iambic'); }}
          className="min-h-[44px] px-3.5 py-2 rounded-xl bg-subtle border border-line text-xs font-extrabold text-ink hover:border-brand flex items-center gap-1.5 self-start sm:self-auto cursor-pointer transition-colors"
        >
          <RotateCcw className="w-3.5 h-3.5" />
          Reset Passage
        </button>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        <div className="space-y-4">
          <div className="p-4 rounded-2xl bg-subtle border border-line space-y-3">
            <div className="text-xs font-extrabold text-ink flex items-center gap-1.5">
              <BookOpen className="w-3.5 h-3.5 text-brand-text" />
              Canonical Presets
            </div>
            <div className="space-y-1.5">
              {PRESETS.map((p) => (
                <button
                  key={p.label}
                  type="button"
                  onClick={() => {
                    setText(p.text);
                    setMeterStyle(p.label.toLowerCase().includes('trochaic') ? 'trochaic' : 'iambic');
                  }}
                  className={`w-full text-left p-2.5 rounded-xl border text-xs transition-colors cursor-pointer ${
                    text === p.text
                      ? 'bg-action text-white border-action'
                      : 'bg-surface border-line text-ink hover:border-brand'
                  }`}
                >
                  <div className="font-extrabold">{p.label}</div>
                  <div className={`text-caption font-medium mt-0.5 ${text === p.text ? 'text-[#EDEDF8] dark:text-[#18181B]' : 'text-ink-soft'}`}>
                    {p.meterHint}
                  </div>
                </button>
              ))}
            </div>

            <div className="pt-1 flex gap-2">
              <button
                type="button"
                onClick={() => setMeterStyle('iambic')}
                className={`min-h-[40px] flex-1 py-1.5 rounded-lg text-xs font-extrabold border cursor-pointer transition-colors ${
                  meterStyle === 'iambic'
                    ? 'bg-action text-white border-action'
                    : 'bg-surface border-line text-ink'
                }`}
              >
                Iambic (˘ ´)
              </button>
              <button
                type="button"
                onClick={() => setMeterStyle('trochaic')}
                className={`min-h-[40px] flex-1 py-1.5 rounded-lg text-xs font-extrabold border cursor-pointer transition-colors ${
                  meterStyle === 'trochaic'
                    ? 'bg-action text-white border-action'
                    : 'bg-surface border-line text-ink'
                }`}
              >
                Trochaic (´ ˘)
              </button>
            </div>
          </div>
        </div>

        <div className="lg:col-span-2 space-y-4">
          <div className="p-4 rounded-2xl bg-subtle border border-line space-y-2">
            <label htmlFor="scansion-input" className="text-xs font-extrabold text-ink block">
              Line / Rhetorical Excerpt
            </label>
            <textarea
              id="scansion-input"
              rows={2}
              value={text}
              onChange={(e) => setText(e.target.value)}
              className="w-full p-3 rounded-xl bg-surface border border-line text-sm font-serif text-ink focus:outline-none focus:border-brand"
            />
          </div>

          {/* Scansion Strip */}
          <div className="rounded-2xl bg-canvas border border-line p-5 text-white space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-2 text-xs font-mono">
              <span className="text-violet-300">Metrical Grid ({analysis.feetLabel})</span>
              <span className="text-[#E4E4EA] tabular-nums">{analysis.totalSyllables} {analysis.totalSyllables === 1 ? 'Syllable' : 'Syllables'} · {analysis.words.length} {analysis.words.length === 1 ? 'Word' : 'Words'}</span>
            </div>

            <div className="flex flex-wrap gap-3 py-2">
              {analysis.wordBreakdown.map((item, idx) => (
                <div key={`${item.word}-${idx}`} className="px-3 py-2 rounded-xl bg-surface border border-line text-center">
                  <div className="text-sm font-serif text-[#FFFFFF]">{item.word}</div>
                  <div className="text-caption text-brand-text tabular-nums mt-1">
                    {item.syllables} syl
                  </div>
                </div>
              ))}
            </div>

            <div className="p-3 rounded-xl bg-subtle border border-line font-mono text-sm tracking-widest text-amber-300 overflow-x-auto">
              {analysis.symbols.join(' ')}
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 text-xs pt-2 border-t border-line">
              <div>
                <span className="text-ink-muted block">Clause Boundaries</span>
                <span className="font-bold text-[#FFFFFF] tabular-nums">
                  {analysis.clausesCount} sentence(s) · {analysis.commaCount} comma(s)
                </span>
              </div>
              <div>
                <span className="text-ink-muted block">Balanced Semicolon</span>
                <span className="font-bold text-[#FFFFFF]">
                  {analysis.hasSemicolon ? 'Detected (Antithesis / Coordination)' : 'None'}
                </span>
              </div>
              <div>
                <span className="text-ink-muted block">Lexical Repetition</span>
                <span className="font-bold text-violet-300">
                  {analysis.repeatedTerms.length > 0 ? analysis.repeatedTerms.join(', ') : 'Distinct diction'}
                </span>
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
