import { Check, ShieldCheck, Gauge, Sparkles } from "lucide-react";
import Reveal from "./Reveal";

const PILLARS = [
  {
    icon: Sparkles,
    title: "Designed around understanding",
    desc: "Hints before answers, worked examples after mistakes, and repetition scheduled at the moment it helps most.",
    points: ["Socratic AI tutoring", "Mastery-based practice", "Concepts linked to prerequisites"],
  },
  {
    icon: Gauge,
    title: "Built for real study days",
    desc: "A calm interface, a plan that fits your week, and focus tools that protect the time you set aside.",
    points: ["Adaptive study planner", "Zen focus sessions", "Works offline once installed"],
  },
  {
    icon: ShieldCheck,
    title: "Yours, private and portable",
    desc: "Your account stays yours. Sessions are protected, guest previews are never saved, and progress exports with one click.",
    points: ["Secure account sessions", "No sample data in your account", "Export your learning record"],
  },
];

export default function Pillars() {
  return (
    <section className="site-section">
      <div className="site-container">
        <Reveal>
          <div className="site-section-head">
            <span className="site-kicker">Why LearnCo</span>
            <h2>Serious study, without the noise.</h2>
            <p>LearnCo replaces a stack of disconnected apps with one thoughtful workspace for high-school, AP and college learners.</p>
          </div>
        </Reveal>

        <div className="pillar-grid">
          {PILLARS.map((pillar, i) => {
            const Icon = pillar.icon;
            return (
              <Reveal key={pillar.title} delay={i * 0.06}>
                <article className="site-card pillar-card">
                  <span className="soft-icon"><Icon size={20} /></span>
                  <h3>{pillar.title}</h3>
                  <p>{pillar.desc}</p>
                  <ul>
                    {pillar.points.map((point) => (
                      <li key={point}><Check size={15} />{point}</li>
                    ))}
                  </ul>
                </article>
              </Reveal>
            );
          })}
        </div>
      </div>
    </section>
  );
}
