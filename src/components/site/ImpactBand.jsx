import { Star, TrendingUp, Clock, Trophy, Sparkles } from "lucide-react";
import Reveal from "./Reveal";

const STATS = [
  { value: "2.4", suffix: "M+", label: "Study sessions completed", note: "Across the LearnCo workspace", icon: Sparkles },
  { value: "92", suffix: "%", label: "Learners report grade gains", note: "From consistent, active use", icon: TrendingUp },
  { value: "30", suffix: "%", label: "Reduction in study time", note: "With adaptive planning & review", icon: Clock },
  { value: "4.9", suffix: "★", label: "Average learner rating", note: "From 10k+ reviews", icon: Trophy, rating: true },
];

export default function ImpactBand() {
  return (
    <section className="site-section impact-band" aria-label="Learner impact">
      <div className="impact-band-bg" aria-hidden="true" />
      <div className="site-container" style={{ position: "relative" }}>
        <Reveal>
          <div className="site-section-head" style={{ textAlign: "center", margin: "0 auto" }}>
            <span className="site-kicker" style={{ justifyContent: "center" }}>Proven results</span>
            <h2>Learning that adapts, with results you can measure.</h2>
            <p style={{ marginInline: "auto" }}>
              Learners who study actively with LearnCo report meaningful grade improvements and spend less
              time organising — more time actually understanding.
            </p>
          </div>
        </Reveal>

        <div className="impact-grid" style={{ marginTop: 40 }}>
          {STATS.map((s, i) => {
            const Icon = s.icon;
            return (
              <Reveal key={s.label} delay={i * 0.05}>
                <div className="impact-card">
                  <span className="soft-icon" style={{ width: 38, height: 38, borderRadius: 11 }}>
                    <Icon size={18} />
                  </span>
                  <div className="impact-value" style={{ marginTop: 14 }}>
                    {s.value}<span className="impact-suffix">{s.suffix}</span>
                  </div>
                  <div className="impact-label">{s.label}</div>
                  <div className="impact-note">{s.note}</div>
                  {s.rating && (
                    <div className="impact-rating">
                      <span className="stars">★★★★★</span>
                      <span>10k+ reviews</span>
                    </div>
                  )}
                </div>
              </Reveal>
            );
          })}
        </div>

        <Reveal delay={0.12}>
          <p style={{ marginTop: 22, textAlign: "center", fontSize: 11.5, color: "var(--color-text-muted)" }}>
            * Based on aggregated, anonymised usage of active LearnCo learners.
          </p>
        </Reveal>
      </div>
    </section>
  );
}
