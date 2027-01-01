import { ArrowRight, Check, Play, Sparkles, Flame, Target, BookOpen, Bot, CalendarDays, Search, LayoutDashboard, Star } from "lucide-react";
import Reveal from "./Reveal";

const SUBJECTS = ["Mathematics", "Physics", "Chemistry", "Biology", "Computer science", "Data science", "English"];

function WorkspacePreview() {
  return (
    <div className="shot-wrap" aria-hidden="true">
      <div className="shot-glow" />
      <div className="app-shot">
        <div className="shot-bar">
          <span className="shot-dot" /><span className="shot-dot" /><span className="shot-dot" />
          <span className="shot-url">learnco.app / dashboard</span>
        </div>
        <div className="shot-body">
          <div className="shot-rail">
            <span className="shot-rail-logo" />
            {[LayoutDashboard, BookOpen, Bot, Target, CalendarDays].map((Icon, i) => (
              <span key={i} className={i === 0 ? "shot-rail-item is-active" : "shot-rail-item"}><Icon size={15} /></span>
            ))}
            <span className="shot-rail-spacer" />
            <span className="shot-rail-avatar" />
          </div>
          <div className="shot-main">
            <div className="shot-greeting">
              <div>
                <span className="shot-kicker">Thursday, 12 December</span>
                <strong>Good morning, Alex</strong>
              </div>
              <span className="shot-chip"><Flame size={12} /> 12 days</span>
            </div>
            <div className="shot-continue">
              <div>
                <span className="shot-kicker light">Continue learning</span>
                <strong>Circular motion &amp; orbits</strong>
                <span className="shot-meta">Physics · Lesson 7 of 12 · 6 min left</span>
              </div>
              <span className="shot-play"><Play size={13} fill="currentColor" /></span>
            </div>
            <div className="shot-tiles">
              <div className="shot-tile">
                <span className="shot-kicker">Today</span>
                <strong>7 / 10</strong>
                <span className="shot-meter"><i style={{ width: "70%" }} /></span>
                <span className="shot-meta">questions solved</span>
              </div>
              <div className="shot-tile">
                <span className="shot-kicker">Mastery</span>
                <strong>68%</strong>
                <span className="shot-meter warm"><i style={{ width: "68%" }} /></span>
                <span className="shot-meta">across 4 subjects</span>
              </div>
              <div className="shot-tile">
                <span className="shot-kicker">Next up</span>
                <strong>17:30</strong>
                <span className="shot-meta">SN2 revision</span>
              </div>
            </div>
            <div className="shot-tasklist">
              <span className="shot-kicker">Today’s plan</span>
              {[
                ["Review Kepler’s laws", "12 min", true],
                ["Practice: orbital mechanics", "10 questions", false],
              ].map(([title, meta, done]) => (
                <span key={title} className="shot-task">
                  <span className={done ? "shot-check is-done" : "shot-check"}>{done && <Check size={9} />}</span>
                  <span><strong>{title}</strong><em>{meta}</em></span>
                </span>
              ))}
            </div>
          </div>
        </div>
      </div>

      <div className="shot-ai">
        <div className="shot-ai-head"><Sparkles size={14} /><strong>AI tutor</strong><span>Now</span></div>
        <p className="shot-ai-q">Why does a satellite speed up near periapsis?</p>
        <p className="shot-ai-a">Angular momentum is conserved, so as <em>r</em> shrinks, <em>v</em> must rise. The vis-viva equation shows it directly:</p>
        <div className="shot-ai-eq">v = √( GM · (2/r − 1/a) )</div>
        <div className="shot-ai-chips"><span>Show me a derivation</span><span>Try a question</span></div>
      </div>

      <div className="shot-side">
        <Search size={13} /><span>Search everything</span><kbd>⌘K</kbd>
      </div>
    </div>
  );
}

export default function Hero({ onLaunchApp, onExploreGuest }) {
  const launch = (e, mode = "signup") => {
    if (typeof onLaunchApp === "function") {
      e.preventDefault();
      onLaunchApp(mode);
    }
  };

  return (
    <section id="overview" className="site-hero">
      <div className="site-hero-bg" aria-hidden="true" />
      <div className="site-container site-hero-grid">
        <div className="site-hero-copy">
          <Reveal>
            <span className="site-eyebrow"><Sparkles size={14} /> The AI learning workspace</span>
          </Reveal>
          <Reveal delay={0.05}>
            <h1>
              Turn any material into notes, quizzes,<br className="hero-break" /> and a tutor that <span>thinks with you.</span>
            </h1>
          </Reveal>
          <Reveal delay={0.1}>
            <p className="site-lede">
              Drop a PDF, a video or a lecture. LearnCo transforms it into clean notes, flashcards, quizzes
              and slides — then guides you with an always-available AI tutor, a plan that fits your week, and
              practice that adapts to what you find hard.
            </p>
          </Reveal>
          <Reveal delay={0.15}>
            <div className="site-hero-ctas">
              <button type="button" onClick={(e) => launch(e, "signup")} className="btn-site btn-site-primary btn-site-lg">
                Start learning free <ArrowRight size={17} />
              </button>
              {onExploreGuest && (
                <button type="button" onClick={onExploreGuest} className="btn-site btn-site-quiet btn-site-lg">
                  Explore as a guest
                </button>
              )}
            </div>
            <p className="site-fineprint"><Check size={14} /> Free to start <span /> No card required <span /> Guest preview included</p>
            <div className="site-trust-inline">
              <span className="site-stars"><Star size={14} fill="currentColor" strokeWidth={0} /><Star size={14} fill="currentColor" strokeWidth={0} /><Star size={14} fill="currentColor" strokeWidth={0} /><Star size={14} fill="currentColor" strokeWidth={0} /><Star size={14} fill="currentColor" strokeWidth={0} /></span>
              <span><strong>4.9</strong> from 10k+ learners · trusted worldwide</span>
            </div>
          </Reveal>
          <Reveal delay={0.2}>
            <div className="site-subjects">
              <span className="micro">Built for</span>
              <div>{SUBJECTS.map((s) => <span key={s}>{s}</span>)}</div>
            </div>
          </Reveal>
        </div>
        <Reveal delay={0.12} y={28}>
          <WorkspacePreview />
        </Reveal>
      </div>
      <div className="site-statbar">
        <div className="site-container">
          {[
            ["228", "curated concepts", "Across seven subjects"],
            ["7", "study tools", "Notes, practice, labs & more"],
            ["24/7", "AI tutoring", "Hints before answers"],
            ["1", "workspace", "Your whole study loop"],
          ].map(([value, label, note]) => (
            <div key={label}>
              <strong>{value}</strong>
              <span>{label}</span>
              <em>{note}</em>
            </div>
          ))}
        </div>
      </div>
    </section>
  );
}
