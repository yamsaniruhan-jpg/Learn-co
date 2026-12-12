import { Clock, Zap, ArrowRight, Check } from "lucide-react";
import Reveal from "./Reveal";
import { STUDIO_FIGURES } from "../../assets/figures";

const SCHEDULE = [
  ["Monday", "Closed", false],
  ["Tuesday", "Closed", false],
  ["Wednesday", "Closed", false],
  ["Thursday", "Closed", false],
  ["Friday", "Closed", false],
  ["Saturday", "8:00 – 10:00 PM", true],
  ["Sunday", "9:00 AM – 5:00 PM", true],
];

export default function Mentorship({ onLaunchApp }) {
  const fig = STUDIO_FIGURES.pavilion;
  return (
    <section id="mentorship" className="site-section">
      <div className="site-container">
        <Reveal>
          <div className="site-section-head">
            <span className="site-kicker">Live support</span>
            <h2>Human mentorship on weekends. Help at 2 AM, every day.</h2>
            <p>Pair scheduled mentor sessions with an AI tutor that never closes. Choose the support that matches the moment.</p>
          </div>
        </Reveal>

        <div className="mentor-grid">
          <Reveal>
            <div className="site-card mentor-schedule">
              <div className="mentor-head">
                <span className="soft-icon"><Clock size={18} /></span>
                <div><h3>Mentor hours</h3><p>Live video and chat sessions</p></div>
              </div>
              <ul>
                {SCHEDULE.map(([day, hours, open]) => (
                  <li key={day}>
                    <span>{day}</span>
                    <strong className={open ? "is-open" : ""}>{open && <i />} {hours}</strong>
                  </li>
                ))}
              </ul>
              <button type="button" className="btn-site btn-site-quiet mentor-cta" onClick={() => onLaunchApp?.("signup")}>
                Browse mentors <ArrowRight size={15} />
              </button>
            </div>
          </Reveal>

          <Reveal delay={0.06}>
            <div className="mentor-always">
              <div className="site-card mentor-always-card">
                <div className="mentor-head">
                  <span className="soft-icon warm"><Zap size={18} /></span>
                  <div><h3>Always available</h3><p>Included with every account</p></div>
                </div>
                <ul className="mini-list">
                  <li><Check size={15} /> AI tutor with photo and document doubts</li>
                  <li><Check size={15} /> 3D simulations and science labs</li>
                  <li><Check size={15} /> Focus timer and live study rooms</li>
                  <li><Check size={15} /> Offline packs for the commute or exam week</li>
                </ul>
              </div>
              <figure className="mentor-figure">
                <img src={fig.src} alt={fig.alt} width="640" height="360" loading="lazy" decoding="async" />
                <figcaption>
                  <span>Deep work, by design</span>
                  <em>Focus timer · Study rooms · Labs</em>
                </figcaption>
              </figure>
            </div>
          </Reveal>
        </div>
      </div>
    </section>
  );
}
