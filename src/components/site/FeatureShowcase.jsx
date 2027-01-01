import {
  Bot,
  CalendarDays,
  FileSearch,
  MessagesSquare,
  Gamepad2,
  Sparkles,
  Check,
  ArrowRight,
  Send,
} from "lucide-react";
import Reveal from "./Reveal";

function FeatureCopy({ icon: Icon, kicker, title, children, points, cta, onLaunch }) {
  return (
    <div className="feature-block-copy">
      <span className="soft-icon" style={{ width: 48, height: 48, borderRadius: 14 }}>
        <Icon size={24} />
      </span>
      <span className="site-kicker" style={{ marginTop: 18 }}>{kicker}</span>
      <h3 style={{ marginTop: 10 }}>{title}</h3>
      {children}
      {points && (
        <ul className="mini-list">
          {points.map((p) => (
            <li key={p}><Check size={15} />{p}</li>
          ))}
        </ul>
      )}
      {cta && (
        <div className="feature-cta">
          <button type="button" className="btn-site btn-site-primary" onClick={() => onLaunch?.("signup")}>
            {cta} <ArrowRight size={15} />
          </button>
        </div>
      )}
    </div>
  );
}

/* ── Visual mocks ───────────────────────────────────────── */
function TutorMock() {
  return (
    <div className="mock">
      <div className="mock-bar"><span className="m-dot" /><span className="m-dot" /><span className="m-dot" /><span className="mock-title">Omni Copilot · Tutor</span></div>
      <div className="tutor-mock">
        <div className="tutor-bubble user">Why does a satellite speed up near periapsis?</div>
        <div className="tutor-bubble bot">
          <span className="tutor-avatar"><Sparkles size={12} /></span>
          Angular momentum is conserved, so as <em>r</em> shrinks, <em>v</em> must rise. The vis-viva equation
          shows it directly: <strong>v = √(GM·(2/r − 1/a))</strong>. Want me to derive it step by step?
        </div>
        <div className="tutor-input">
          <span>Yes — show the derivation</span>
          <span className="btn-mock"><Send size={14} /></span>
        </div>
      </div>
    </div>
  );
}

function PlanMock() {
  return (
    <div className="mock">
      <div className="mock-bar"><span className="m-dot" /><span className="m-dot" /><span className="m-dot" /><span className="mock-title">My Study Plan · This week</span></div>
      <div className="plan-mock">
        <div className="plan-mock-milestone">
          <Sparkles size={15} />
          <span className="p-title">Milestone: Finish Circular Motion</span>
          <span className="p-meta">2 days · 80%</span>
        </div>
        <div className="plan-mock-row done">
          <span className="p-check"><Check size={11} /></span>
          <span className="p-title">Review Kepler's laws</span>
          <span className="p-meta">Today · 12 min</span>
        </div>
        <div className="plan-mock-row">
          <span className="p-check" />
          <span className="p-title">Orbital mechanics practice</span>
          <span className="p-meta">Today · 10 Qs</span>
        </div>
        <div className="plan-mock-row">
          <span className="p-check" />
          <span className="p-title">SN2 revision</span>
          <span className="p-meta">Tomorrow · 17:30</span>
        </div>
      </div>
    </div>
  );
}

function NotesMock() {
  return (
    <div className="mock">
      <div className="mock-bar"><span className="m-dot" /><span className="m-dot" /><span className="m-dot" /><span className="mock-title">Live Lecture · Auto-notes</span></div>
      <div className="notes-mock">
        <div className="note-doc">
          <div className="note-doc-bar"><span className="live-dot" /> LIVE · The Western Front, 1914</div>
          <div className="note-doc-body">
            <h5>Lecture summary</h5>
            <ul>
              <li>Defensive advantage of machine guns and artillery</li>
              <li>A continuous trench system formed as both sides dug in</li>
            </ul>
            <span className="note-tag">✓ Auto-captured · 14 key points</span>
          </div>
        </div>
      </div>
    </div>
  );
}

function RoleplayMock() {
  return (
    <div className="mock">
      <div className="mock-bar"><span className="m-dot" /><span className="m-dot" /><span className="m-dot" /><span className="mock-title">Roleplay · Patient assessment</span></div>
      <div className="roleplay-mock">
        <div className="roleplay-scene">
          <span className="rp-avatar">DR</span>
          <div>
            <div className="rp-name">Interviewer · Adult Health</div>
            <div className="rp-text">A patient reports new crackles with shortness of breath. What do you prioritise first?</div>
          </div>
        </div>
        <div className="roleplay-reply">I'd prioritise oxygenation — support their breathing and escalate before addressing the fluid overload.</div>
        <div className="roleplay-scenarios">
          <span className="roleplay-scenario">Patient intake</span>
          <span className="roleplay-scenario">Job interview</span>
          <span className="roleplay-scenario">Customer call</span>
        </div>
      </div>
    </div>
  );
}

function ArcadeMock() {
  return (
    <div className="mock">
      <div className="mock-bar"><span className="m-dot" /><span className="m-dot" /><span className="m-dot" /><span className="mock-title">Arcade · From material to game</span></div>
      <div className="arcade-mock">
        <div className="arcade-card">
          <span className="a-icon" style={{ background: "linear-gradient(140deg,#6C5CE7,#9B86F5)" }}><Gamepad2 size={16} /></span>
          <div>
            <div className="a-title">BST ordering invariant</div>
            <div className="a-meta">Quick-fire · 8 questions</div>
          </div>
          <span className="a-score">+240 XP</span>
        </div>
        <div className="arcade-card">
          <span className="a-icon" style={{ background: "linear-gradient(140deg,#059C86,#53D6AF)" }}><Sparkles size={16} /></span>
          <div>
            <div className="a-title">Kepler's laws boss battle</div>
            <div className="a-meta">Boss arena · Physics</div>
          </div>
          <span className="a-score">1,280 pts</span>
        </div>
        <div className="arcade-progress">
          <div className="ap-top"><span>Weekly streak</span><span>Day 7 · Mastery</span></div>
          <div className="arcade-bar"><i style={{ width: "72%" }} /></div>
        </div>
      </div>
    </div>
  );
}

const FEATURES = [
  {
    id: "tutor-me",
    reverse: false,
    icon: Bot,
    kicker: "Tutor Me",
    title: "A personal tutor that's available 24/7",
    desc: "From interactive explanations to casual conversations, get help understanding any material in a way that's tuned to how you think. Ask by text, photo or screenshot — and get hints before answers.",
    points: ["Socratic hints before full solutions", "Photo & document doubt solving", "Every conversation saved to your workspace"],
    cta: "Chat with the tutor",
    Mock: TutorMock,
  },
  {
    id: "study-plan",
    reverse: true,
    icon: CalendarDays,
    kicker: "Study Plan",
    title: "Know exactly what comes next",
    desc: "A personalised schedule built around your materials and deadlines. It breaks everything into clear milestones and adjusts as you complete work — so you always know the next best action.",
    points: ["Schedules tuned to your deadlines", "Milestones that track real progress", "Auto-rescheduled around your mastery"],
    cta: "Build my plan",
    Mock: PlanMock,
  },
  {
    id: "notes",
    reverse: false,
    icon: FileSearch,
    kicker: "Live notes",
    title: "Automatically take notes while you learn",
    desc: "While a lecture plays or you record your own, LearnCo instantly generates clean notes, extracts key points and lets you ask questions in real time — no more transcribing by hand.",
    points: ["Instant notes from recordings & files", "Live key-point extraction", "Ask questions about the material as it plays"],
    cta: "Generate notes",
    Mock: NotesMock,
  },
  {
    id: "roleplay",
    reverse: true,
    icon: MessagesSquare,
    kicker: "Roleplay",
    title: "Practice real conversations, out loud",
    desc: "Rehearse the moments that matter. Interview a patient, handle a tough customer call, or prep for a job interview — speak or type your replies as the AI character reacts and guides you.",
    points: ["Real-time, character-driven dialogue", "Speak or type your responses", "Scenarios across medicine, business & careers"],
    cta: "Start a roleplay",
    Mock: RoleplayMock,
  },
  {
    id: "arcade",
    reverse: false,
    icon: Gamepad2,
    kicker: "Arcade",
    title: "Study hard, play harder",
    desc: "Arcade turns your course material into game-style challenges — quick-fire ladders, boss battles and streak rewards — so the things you need to retain become genuinely fun to replay.",
    points: ["Material-driven game challenges", "Streaks, XP and leaderboards", "Reinforces exactly what you're learning"],
    cta: "Play in Arcade",
    Mock: ArcadeMock,
  },
];

export default function FeatureShowcase({ onLaunchApp }) {
  return (
    <section id="features" className="site-section">
      <div className="site-container">
        <Reveal>
          <div className="site-section-head">
            <span className="site-kicker">Personalized tutoring, redefined</span>
            <h2>Every tool adapts to the way you learn best.</h2>
            <p>
              One workspace, a full study loop. LearnCo meets you wherever the work begins — with a tutor,
              a plan, and practice that actually holds your attention.
            </p>
          </div>
        </Reveal>

        <div className="feature-stack">
          {FEATURES.map((f, i) => {
            const Mock = f.Mock;
            return (
              <Reveal key={f.id} delay={0.05}>
                <div className={"feature-block" + (f.reverse ? " reverse" : "")}>
                  <FeatureCopy
                    icon={f.icon}
                    kicker={f.kicker}
                    title={f.title}
                    points={f.points}
                    cta={f.cta}
                    onLaunch={onLaunchApp}
                  >
                    <p>{f.desc}</p>
                  </FeatureCopy>
                  <Mock />
                </div>
              </Reveal>
            );
          })}
        </div>
      </div>
    </section>
  );
}
