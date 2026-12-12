import { Upload, MessagesSquare, Repeat2, ArrowRight } from "lucide-react";
import Reveal from "./Reveal";

const STEPS = [
  {
    icon: Upload,
    title: "Bring your material",
    desc: "Upload lecture notes, PDFs or a link. LearnCo turns them into structured lessons, summaries and practice sets in seconds.",
    meta: "Creator Studio · 7 MB limit · PDF, TXT, MD, CSV",
  },
  {
    icon: MessagesSquare,
    title: "Learn with guidance",
    desc: "Read the concept, then ask your tutor anything. It starts with a hint, checks your reasoning, and shows a full solution only when you need it.",
    meta: "Omni Copilot · Socratic hints · photo doubts",
  },
  {
    icon: Repeat2,
    title: "Practice until it sticks",
    desc: "Adaptive question sets and spaced review bring back exactly the topics you’re about to forget. Your plan updates around real progress.",
    meta: "Practice arena · spaced repetition · planner",
  },
];

export default function Workflow({ onLaunchApp }) {
  return (
    <section id="workflow" className="site-section site-section-alt">
      <div className="site-container">
        <Reveal>
          <div className="site-section-head">
            <span className="site-kicker">How it works</span>
            <h2>One continuous loop, from notes to mastery.</h2>
            <p>Instead of jumping between notes, search results and video tabs, LearnCo links every step of studying into one feedback loop.</p>
          </div>
        </Reveal>

        <ol className="workflow-grid">
          {STEPS.map((step, i) => {
            const Icon = step.icon;
            return (
              <Reveal key={step.title} delay={i * 0.07}>
                <li className="workflow-step">
                  <div className="workflow-top">
                    <span className="workflow-icon"><Icon size={20} /></span>
                    <span className="workflow-num">0{i + 1}</span>
                  </div>
                  <h3>{step.title}</h3>
                  <p>{step.desc}</p>
                  <span className="workflow-meta">{step.meta}</span>
                </li>
              </Reveal>
            );
          })}
        </ol>

        <Reveal delay={0.1}>
          <div className="workflow-cta">
            <p>Start with a single lesson. Your dashboard, planner and tutor follow along.</p>
            <button type="button" className="btn-site btn-site-primary" onClick={() => onLaunchApp?.("signup")}>
              Create your workspace <ArrowRight size={16} />
            </button>
          </div>
        </Reveal>
      </div>
    </section>
  );
}
