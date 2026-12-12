import { ArrowRight, Sparkles, Compass } from "lucide-react";
import Reveal from "./Reveal";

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
            </div>
          </div>
        </Reveal>
      </div>
    </section>
  );
}
