import {
  FileText,
  Youtube,
  Presentation,
  Mic,
  Globe,
  Sparkles,
  ArrowRight,
  BookMarked,
  ClipboardCheck,
  Presentation as SlidesIcon,
  Headphones,
  MessageSquare,
  ListChecks,
} from "lucide-react";
import Reveal from "./Reveal";

const SOURCES = [
  { icon: FileText, title: "PDFs & lecture notes", desc: "Drop a syllabus, slide deck export or chapter PDF" },
  { icon: Youtube, title: "YouTube videos", desc: "Paste a link and turn a talk into study material" },
  { icon: Presentation, title: "Slides & slideshows", desc: "Import PowerPoint or lecture slides directly" },
  { icon: Mic, title: "Recorded lectures", desc: "Upload audio and get notes from the spoken content" },
  { icon: Globe, title: "Web pages & articles", desc: "Paste any URL for a clean, structured summary" },
  { icon: ListChecks, title: "Pasted text", desc: "Copy in notes, problems or a concept you're stuck on" },
];

const OUTPUTS = [
  { icon: BookMarked, title: "Summary", desc: "Key takeaways distilled from any source" },
  { icon: ClipboardCheck, title: "Flashcards", desc: "Spaced-repetition cards for quick recall" },
  { icon: ListChecks, title: "Quiz", desc: "Generated practice with worked answers" },
  { icon: SlidesIcon, title: "Slide deck", desc: "Editable deck for presenting or reviewing" },
  { icon: Headphones, title: "Podcast", desc: "Listen to an AI tutor explain the material" },
  { icon: MessageSquare, title: "Chat", desc: "Ask follow-ups grounded in the source" },
];

export default function SourcesShowcase({ onLaunchApp }) {
  return (
    <section id="sources" className="site-section site-section-alt">
      <div className="site-container">
        <Reveal>
          <div className="site-section-head">
            <span className="site-kicker">Bring your own material</span>
            <h2>Turn anything you're studying into something you'll actually use.</h2>
            <p>
              Stop wrestling with raw notes. Upload or paste any source and LearnCo instantly transforms it
              into clean notes, flashcards, quizzes, slides and an audio tutor — all in one workspace.
            </p>
          </div>
        </Reveal>

        <div className="sources-grid">
          {SOURCES.map((s, i) => {
            const Icon = s.icon;
            return (
              <Reveal key={s.title} delay={(i % 3) * 0.04}>
                <div className="source-chip">
                  <span className="soft-icon"><Icon size={22} /></span>
                  <div>
                    <h4>{s.title}</h4>
                    <p>{s.desc}</p>
                  </div>
                </div>
              </Reveal>
            );
          })}
        </div>

        <Reveal delay={0.08}>
          <div className="transform-wrap">
            <div className="transform-head">
              <div>
                <h3>One source, every study format</h3>
                <p>Pick what you need from the auto-generated set — or let your AI tutor guide you.</p>
              </div>
              <button type="button" className="btn-site btn-site-quiet" onClick={() => onLaunchApp?.("signup")}>
                Try it free <ArrowRight size={15} />
              </button>
            </div>

            <div className="transform-flow">
              <div>
                <div className="transform-col-label">Your material</div>
                <div className="transform-sources">
                  <div className="transform-source"><FileText size={15} /> lecture-07.pdf</div>
                  <div className="transform-source"><Youtube size={15} /> MIT 9.13 — The Human Brain</div>
                  <div className="transform-source"><Mic size={15} /> recorded-lecture.m4a</div>
                </div>
              </div>

              <div className="transform-arrow" aria-hidden="true">
                <Sparkles size={22} />
              </div>

              <div>
                <div className="transform-col-label">LearnCo generates</div>
                <div className="transform-outputs">
                  {OUTPUTS.map((o) => {
                    const Icon = o.icon;
                    return (
                      <div key={o.title} className="transform-output">
                        <div className="out-top">
                          <span className="soft-icon"><Icon size={16} /></span>
                          <h4>{o.title}</h4>
                        </div>
                        <p>{o.desc}</p>
                      </div>
                    );
                  })}
                </div>
              </div>
            </div>
          </div>
        </Reveal>
      </div>
    </section>
  );
}
