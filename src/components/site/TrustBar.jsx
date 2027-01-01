import { GraduationCap, FlaskConical, Code2, Palette, Compass, BookOpen } from "lucide-react";
import Reveal from "./Reveal";

const INSTITUTIONS = [
  { icon: GraduationCap, name: "Stanford" },
  { icon: FlaskConical, name: "MIT" },
  { icon: BookOpen, name: "Harvard" },
  { icon: Code2, name: "IIT" },
  { icon: Palette, name: "NYU" },
  { icon: Compass, name: "Oxford" },
];

export default function TrustBar() {
  return (
    <section className="trust-bar" aria-label="Trusted by learners worldwide">
      <div className="site-container trust-bar-inner">
        <span className="trust-label">Learners studying with LearnCo from</span>
        <Reveal>
          <div style={{ display: "flex", flexWrap: "wrap", justifyContent: "center", gap: "clamp(22px, 4vw, 52px)" }}>
            {INSTITUTIONS.map(({ icon: Icon, name }) => (
              <span key={name} className="trust-logo">
                <Icon size={18} />
                {name}
              </span>
            ))}
          </div>
        </Reveal>
      </div>
    </section>
  );
}
