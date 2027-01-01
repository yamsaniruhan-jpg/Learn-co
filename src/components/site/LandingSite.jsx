import { useState } from "react";
import { ArrowRight, Check, ShieldCheck, Sparkles } from "lucide-react";
import SiteHeader from "./SiteHeader";
import Hero from "./Hero";
import TrustBar from "./TrustBar";
import Features from "./Features";
import SourcesShowcase from "./SourcesShowcase";
import FeatureShowcase from "./FeatureShowcase";
import ImpactBand from "./ImpactBand";
import Workflow from "./Workflow";
import Pillars from "./Pillars";
import Testimonials from "./Testimonials";
import Faq from "./Faq";
import BrandStatement from "./BrandStatement";
import Mentorship from "./Mentorship";
import FinalCta from "./FinalCta";
import SiteFooter from "./SiteFooter";
import "../../styles/landing.css";
import "../../styles/landing-extras.css";

export default function LandingSite({ authSlot, pwaInstallSlot, onOpenAuth, onExploreGuest, isDarkMode, onToggleTheme }) {
  const [authOpen, setAuthOpen] = useState(false);

  const handleLaunchApp = (mode = "signin") => {
    setAuthOpen(true);
    if (typeof onOpenAuth === "function") {
      onOpenAuth(mode);
      return;
    }
    requestAnimationFrame(() => document.getElementById("auth-portal")?.scrollIntoView({ behavior: "smooth", block: "start" }));
  };

  return (
    <div className="landing-page">
      <a
        href="#landing-main"
        className="sr-only focus:not-sr-only focus:fixed focus:top-3 focus:left-3 focus:z-[100] focus:px-4 focus:py-3 focus:rounded-xl focus:bg-action focus:text-white"
      >
        Skip to main content
      </a>
      <SiteHeader
        onLaunchApp={handleLaunchApp}
        isDarkMode={isDarkMode}
        onToggleTheme={onToggleTheme}
        pwaInstallSlot={pwaInstallSlot}
      />
      <main id="landing-main" tabIndex={-1}>
        <Hero onLaunchApp={handleLaunchApp} onExploreGuest={onExploreGuest} />
        <TrustBar />
        <Features />
        <SourcesShowcase onLaunchApp={handleLaunchApp} />
        <FeatureShowcase onLaunchApp={handleLaunchApp} />
        <ImpactBand />
        <Workflow onLaunchApp={handleLaunchApp} />
        <Pillars />
        <Testimonials />
        <Faq />
        <BrandStatement />
        <Mentorship onLaunchApp={handleLaunchApp} />
        <FinalCta onLaunchApp={handleLaunchApp} onExploreGuest={onExploreGuest} />

        {authSlot ? (
          <section id="auth-portal" className={authOpen ? "site-auth is-open" : "site-auth"}>
            <div className="site-container auth-grid">
              <div className="auth-copy">
                <span className="site-kicker">Workspace access</span>
                <h2>Pick up exactly where you left off.</h2>
                <p>
                  Your courses, practice history, plan and tutor conversations are waiting. Sign in
                  to continue, or create an account in under a minute.
                </p>
                <ul className="auth-benefits">
                  <li><Check size={16} /> Personal dashboard with daily goals</li>
                  <li><Check size={16} /> AI tutor with saved conversations</li>
                  <li><Check size={16} /> Progress synced across your devices</li>
                  <li><ShieldCheck size={16} /> Guest previews are never saved to an account</li>
                </ul>
                {onExploreGuest ? (
                  <button type="button" className="btn-site btn-site-quiet" onClick={onExploreGuest}>
                    <Sparkles size={16} /> Just looking? Explore as a guest <ArrowRight size={15} />
                  </button>
                ) : null}
              </div>
              <div className="site-card auth-card">{authSlot}</div>
            </div>
          </section>
        ) : null}
      </main>
      <SiteFooter onLaunchApp={handleLaunchApp} />
    </div>
  );
}
