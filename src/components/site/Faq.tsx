import { useState } from "react";
import { ChevronDown } from "lucide-react";
import Reveal from "./Reveal";

const FAQS = [
  {
    q: "What is LearnCo?",
    a: "LearnCo is an AI learning workspace that turns your learning materials — PDFs, videos, slides, recorded lectures and more — into notes, flashcards, quizzes, slides and an always-available AI tutor, all in one place.",
  },
  {
    q: "What kinds of materials can I use with LearnCo?",
    a: "You can bring PDFs and lecture notes, YouTube videos, PowerPoint slides, recorded lectures, web pages and articles, or simply paste in any text. LearnCo transforms them into structured study material you can edit and learn from.",
  },
  {
    q: "Can I ask questions and chat with my materials?",
    a: "Yes. The AI tutor — Omni Copilot — lets you ask questions by text, photo or screenshot. It grounds its answers in the material you've uploaded, gives hints before full solutions, and keeps every conversation saved in your workspace.",
  },
  {
    q: "Does LearnCo make quizzes, flashcards and practice tests?",
    a: "Absolutely. From any source, LearnCo can generate summaries, flashcard decks, quizzes, slide decks and an audio podcast version. Adaptive practice and spaced repetition then reinforce exactly the topics you find hardest.",
  },
  {
    q: "How does the personalized study plan work?",
    a: "The study planner builds a schedule around your materials and deadlines, breaking everything into clear milestones. It adjusts automatically as you complete work, so you always know the next best thing to study.",
  },
  {
    q: "Is LearnCo free to use?",
    a: "LearnCo is free to start — no card required. You can explore a guest preview of the workspace immediately, and upgrade to a full account for unlimited study materials, practice and saved progress whenever you're ready.",
  },
];

export default function Faq() {
  const [open, setOpen] = useState<number | null>(0);

  return (
    <section id="faq" className="site-section">
      <div className="site-container">
        <Reveal>
          <div className="site-section-head">
            <span className="site-kicker">Frequently asked questions</span>
            <h2>Everything you might want to know.</h2>
            <p>Can't find what you're looking for? Explore the workspace directly — the guest preview needs nothing but a click.</p>
          </div>
        </Reveal>

        <div className="faq-list">
          {FAQS.map((item, i) => {
            const isOpen = open === i;
            return (
              <Reveal key={item.q} delay={(i % 3) * 0.04}>
                <div className={"faq-item" + (isOpen ? " is-open" : "")}>
                  <button
                    type="button"
                    className="faq-q"
                    aria-expanded={isOpen}
                    onClick={() => setOpen(isOpen ? null : i)}
                  >
                    <span>{item.q}</span>
                    <ChevronDown className="faq-chevron" size={18} />
                  </button>
                  <div className="faq-a">
                    <div className="faq-a-inner">{item.a}</div>
                  </div>
                </div>
              </Reveal>
            );
          })}
        </div>
      </div>
    </section>
  );
}
