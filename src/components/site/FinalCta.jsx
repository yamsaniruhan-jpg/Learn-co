import { ArrowRight, Sparkles, Compass, Download } from "lucide-react";
import Reveal from "./Reveal";

const APP_BADGES = [
  { label: "App Store", sub: "Download on the" },
  { label: "Google Play", sub: "Get it on" },
];

export default function FinalCta({ onLaunchApp, onExploreGuest }) {
  return (
    <section className="site-final">
      <div className="site-container">
        <Reveal>
          <div className="final-panel">
            <div>
              <span className="site-kicker">Ready when you are</span>
              <h2>Your next study session can feel a lot lighter.</h2>
              <p>Bring a PDF, a problem set or a blank page. LearnCo meets you wherever the work begins.</p>
            </div>
            <div className="final-actions">
              <button type="button" className="btn-site btn-site-primary btn-site-lg" onClick={() => onLaunchApp?.("signup")}>
                <Sparkles size={17} /> Create free account
              </button>
              <button type="button" className="btn-site btn-site-quiet btn-site-lg" onClick={() => onLaunchApp?.("signin")}>
                Sign in <ArrowRight size={16} />
              </button>
              {onExploreGuest && (
                <button type="button" className="final-guest" onClick={onExploreGuest}>
                  <Compass size={15} /> or explore a guest preview first
                </button>
              )}
              <div className="final-apps">
                {APP_BADGES.map((b) => (
                  <button type="button" key={b.label} className="app-badge" onClick={() => onLaunchApp?.("signup")}>
                    <Download size={16} />
                    <span>
                      <small>{b.sub}</small>
                      <strong>{b.label}</strong>
                    </span>
                  </button>
                ))}
              </div>
            </div>
          </div>
        </Reveal>
      </div>
    </section>
  );
}
