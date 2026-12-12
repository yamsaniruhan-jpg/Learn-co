import Reveal from "./Reveal";
import { BookOpen, Flame, Target, Trophy, ArrowUpRight } from "lucide-react";

export default function BrandStatement() {
  return (
    <section className="site-section-alt site-quote-section">
      <div className="site-container">
        <Reveal>
          <figure className="site-quote">
            <span className="site-kicker">The idea</span>
            <blockquote>
              “The best learning tool is the one that keeps you in the work — not the one that
              keeps you organising it.”
            </blockquote>
            <figcaption>LearnCo product principles</figcaption>
          </figure>
        </Reveal>

        <div className="statement-grid">
          {[
            { icon: BookOpen, title: "Understand first", desc: "Concepts open with intuition, then formal depth. Every lesson links back to its prerequisites." },
            { icon: Flame, title: "Show up daily", desc: "Streaks, goals and small wins turn study into a habit you can keep on a busy week." },
            { icon: Trophy, title: "Prove it", desc: "Practice, oral exams and readiness forecasts tell you what you truly know — before the exam does." },
          ].map((item, i) => {
            const Icon = item.icon;
            return (
              <Reveal key={item.title} delay={i * 0.05}>
                <div className="statement-item">
                  <span className="soft-icon"><Icon size={18} /></span>
                  <h3>{item.title}</h3>
                  <p>{item.desc}</p>
                </div>
              </Reveal>
            );
          })}
        </div>
      </div>
    </section>
  );
}
