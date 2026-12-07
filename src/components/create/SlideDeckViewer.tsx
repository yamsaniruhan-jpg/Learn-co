import React, { useEffect, useState } from 'react';
import { SlideItem } from '../../types/creator';
import {
  ChevronLeft,
  ChevronRight,
  Volume2,
  Copy,
  CheckCircle2,
  Download,
  Printer,
} from 'lucide-react';
import { Button } from '../ui/Button';
import { Badge } from '../ui/Badge';
import { latexToPlainText, toCleanDocumentText } from '../../utils/textSanitizer';
import { printCleanSlidesPdf } from '../../utils/pdfExport';

interface SlideDeckViewerProps {
  slides: SlideItem[];
  title?: string;
}

export const SlideDeckViewer: React.FC<SlideDeckViewerProps> = ({ slides, title }) => {
  const [currentSlide, setCurrentSlide] = useState<number>(0);
  const [showNotes, setShowNotes] = useState<boolean>(true);
  const [copied, setCopied] = useState<boolean>(false);

  useEffect(() => {
    setCurrentSlide(0);
  }, [slides, title]);

  if (!slides || slides.length === 0) {
    return (
      <div className="p-8 text-center text-slate-400 text-sm">
        No presentation slides generated.
      </div>
    );
  }

  const safeSlideIndex = Math.min(Math.max(0, currentSlide), slides.length - 1);
  const slide = slides[safeSlideIndex];

  const handleNext = () => {
    setCurrentSlide((prev) => Math.min(prev + 1, slides.length - 1));
  };

  const handlePrev = () => {
    setCurrentSlide((prev) => Math.max(prev - 1, 0));
  };

  const buildPlainSlidesText = () => {
    let text = `LECTURE SLIDES: ${toCleanDocumentText(title || 'STEM Presentation')}\n`;
    text += `==================================================\n\n`;

    slides.forEach((s, idx) => {
      text += `SLIDE ${idx + 1}: ${toCleanDocumentText(s.title)}\n`;
      if (s.subtitle) text += `Subtitle: ${toCleanDocumentText(s.subtitle)}\n`;
      text += `--------------------------------------------------\n`;
      if (s.bullets && s.bullets.length > 0) {
        text += `Key Takeaways:\n`;
        s.bullets.forEach((b) => {
          text += `  • ${toCleanDocumentText(b)}\n`;
        });
      }
      if (s.calloutFormula) {
        text += `Equation / Principle: ${toCleanDocumentText(s.calloutFormula)}\n`;
      }
      if (s.speakerNotes) {
        text += `Presenter Script: ${toCleanDocumentText(s.speakerNotes)}\n`;
      }
      text += `\n\n`;
    });
    return text;
  };

  const handleCopyAllSlides = () => {
    navigator.clipboard.writeText(buildPlainSlidesText());
    setCopied(true);
    setTimeout(() => setCopied(false), 2200);
  };

  const handleSaveNormally = () => {
    const text = buildPlainSlidesText();
    const blob = new Blob([text], { type: 'text/plain;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `${(title || 'slides').toLowerCase().replace(/[^a-z0-9]/g, '_')}_notes.txt`;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
  };

  const handleExportPdf = () => {
    printCleanSlidesPdf(slides, title || 'LearnCo Presenter Slides');
  };

  return (
    <div className="space-y-6">
      {/* Header bar with Clean PDF, Copy & Save symbol actions */}
      <div className="flex flex-wrap items-center justify-between gap-3 border-b-2 border-[#EDEDF8] dark:border-[#2A2A36] pb-3">
        <div className="flex items-center gap-2">
          <Badge variant="primary" size="sm">
            {slides.length} LECTURE SLIDES
          </Badge>
          <span className="text-xs text-[#48436E] dark:text-[#B8B8C6] font-semibold tabular-nums">
            Slide {safeSlideIndex + 1} of {slides.length}
          </span>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <Button
            variant="primary"
            size="sm"
            onClick={handleExportPdf}
            leftIcon={<Printer className="w-3.5 h-3.5" />}
            className="text-xs font-bold rounded-xl"
            title="Print or Save Clean PDF without raw LaTeX"
          >
            Save / Print PDF
          </Button>

          <Button
            variant="outline"
            size="sm"
            onClick={handleCopyAllSlides}
            leftIcon={copied ? <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600 dark:text-emerald-400" /> : <Copy className="w-3.5 h-3.5" />}
            className="text-xs font-bold rounded-xl"
          >
            {copied ? 'Copied!' : 'Copy Text'}
          </Button>

          <Button
            variant="outline"
            size="sm"
            onClick={handleSaveNormally}
            leftIcon={<Download className="w-3.5 h-3.5" />}
            className="text-xs font-bold rounded-xl"
          >
            Text (.txt)
          </Button>

          <Button
            variant={showNotes ? 'secondary' : 'outline'}
            size="sm"
            onClick={() => setShowNotes(!showNotes)}
            leftIcon={<Volume2 className="w-3.5 h-3.5" />}
            className="text-xs rounded-xl"
          >
            {showNotes ? 'Notes On' : 'Notes Off'}
          </Button>
        </div>
      </div>

      {/* Main 16:9 Presentation Canvas */}
      <div className="relative aspect-[16/9] w-full rounded-2xl bg-[#191536] dark:bg-[#141419] border border-[#4737C9] dark:border-[#2A2A36] text-white p-6 sm:p-10 flex flex-col justify-between elev-2 overflow-hidden select-none">
        {/* Slide Top Metadata */}
        <div className="flex items-center justify-between z-10 text-xs font-semibold">
          <span className="inline-flex items-center gap-2 uppercase tracking-widest text-[10px] font-bold bg-[#26204E] dark:bg-[#1B1B22] text-[#CCFF00] px-3 py-1 rounded-lg border border-[#6C5CE7] dark:border-[#2A2A36]">
            <img src="/logo-mark.png" alt="LearnCo" className="w-4 h-4 rounded-md object-cover" />
            <span>LearnCo Lecture Series</span>
          </span>
          <span className="font-mono text-[#B8B8C6] tabular-nums">
            {safeSlideIndex + 1} / {slides.length}
          </span>
        </div>

        {/* Slide Main Content with Clean Normal Text */}
        <div className="space-y-4 my-auto z-10 max-w-2xl">
          <h2 className="text-xl sm:text-2xl md:text-3xl font-black text-white tracking-tight font-display">
            {latexToPlainText(slide.title)}
          </h2>
          {slide.subtitle && (
            <p className="text-xs sm:text-sm text-[#D6D0FF] dark:text-[#B8B8C6] font-medium">
              {latexToPlainText(slide.subtitle)}
            </p>
          )}

          {/* Bullets with Clean Text */}
          <ul className="space-y-2.5 pt-2">
            {(Array.isArray(slide.bullets) ? slide.bullets : []).map((bullet, idx) => (
              <li
                key={idx}
                className="flex items-start gap-2.5 text-xs sm:text-sm text-[#E2E0F0] leading-relaxed font-medium"
              >
                <span className="w-1.5 h-1.5 rounded-sm bg-[#CCFF00] mt-2 shrink-0" />
                <span>{latexToPlainText(bullet)}</span>
              </li>
            ))}
          </ul>

          {/* Clean Normal Formula Callout */}
          {slide.calloutFormula && (
            <div className="mt-3 p-3.5 rounded-xl bg-[#26204E] dark:bg-[#1B1B22] border border-[#6C5CE7] dark:border-[#2A2A36] text-white text-xs font-semibold inline-flex items-center gap-2.5">
              <span className="px-2.5 py-0.5 rounded-md bg-[#CCFF00] text-[#0B0B10] text-[10px] uppercase font-black">
                Formula
              </span>
              <span>{latexToPlainText(slide.calloutFormula)}</span>
            </div>
          )}
        </div>

        {/* Slide Bottom Bar */}
        <div className="flex items-center justify-between z-10 text-[10px] text-[#B8B8C6] border-t border-[#3D3670] dark:border-[#2A2A36] pt-3">
          <span>{title ? latexToPlainText(title) : 'First-Principles Pedagogical Masterclass'}</span>
          <span>Press Next or arrows to advance</span>
        </div>
      </div>

      {/* Navigation Buttons */}
      <div className="flex items-center justify-between">
        <Button
          variant="outline"
          size="md"
          onClick={handlePrev}
          disabled={safeSlideIndex === 0}
          leftIcon={<ChevronLeft className="w-4 h-4" />}
          className="rounded-xl"
        >
          Previous
        </Button>

        {/* Slide dots */}
        <div className="flex items-center gap-1.5">
          {slides.map((_, idx) => (
            <button
              key={idx}
              onClick={() => setCurrentSlide(idx)}
              aria-label={`Go to slide ${idx + 1}`}
              className={`h-2.5 rounded-md transition-all cursor-pointer min-h-[10px] ${
                idx === safeSlideIndex
                  ? 'w-7 bg-[#6C5CE7] dark:bg-[#CCFF00]'
                  : 'w-2.5 bg-[#E4E2F2] dark:bg-[#2A2A36] hover:bg-[#A99DF5]'
              }`}
            />
          ))}
        </div>

        <Button
          variant="primary"
          size="md"
          onClick={handleNext}
          disabled={safeSlideIndex === slides.length - 1}
          rightIcon={<ChevronRight className="w-4 h-4" />}
          className="rounded-xl"
        >
          Next
        </Button>
      </div>

      {/* Presenter Lecture Notes Box with Clean Text */}
      {showNotes && slide.speakerNotes && (
        <div className="p-4 rounded-2xl bg-[#FFF0C7] dark:bg-[#2F2107] border border-[#E6B84D] dark:border-[#996B15] space-y-1.5 text-xs text-amber-900 dark:text-amber-200 animate-in fade-in duration-150">
          <div className="flex items-center gap-1.5 font-bold text-amber-800 dark:text-amber-300">
            <Volume2 className="w-3.5 h-3.5" />
            <span>Speaker Script &amp; Pedagogical Talking Points:</span>
          </div>
          <p className="leading-relaxed whitespace-pre-line">{latexToPlainText(slide.speakerNotes)}</p>
        </div>
      )}
    </div>
  );
};
