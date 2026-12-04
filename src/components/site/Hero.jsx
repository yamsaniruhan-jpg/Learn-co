import { ArrowUpRight, Sparkles } from "lucide-react";
import Reveal from "./Reveal";
import { STUDIO_FIGURES } from "../../assets/figures";

const SUBJECTS = ["Mathematics", "Physics", "Chemistry", "Biology", "Computer Science"];

const SPECS = [
  { value: "Omni Copilot", label: "AI academic support" },
  { value: "Study Rooms", label: "Collaborative hub" },
  { value: "Zen Focus", label: "Productivity engine" },
  { value: "8 Core", label: "Platform highlights" },
];

export default function Hero({ onLaunchApp, onExploreGuest }) {
  const fig = STUDIO_FIGURES.ecosystem;

  const triggerLaunch = (e, mode = "signin") => {
    if (typeof onLaunchApp === "function") {
      e.preventDefault();
      onLaunchApp(mode);
    }
  };

  return (
    <section id="overview" className="relative overflow-hidden border-b-2 border-border bg-background">
      <div className="pointer-events-none absolute inset-0 grid-field" />
      <div
        className="pointer-events-none absolute inset-0"
        style={{
          background:
            "radial-gradient(55% 50% at 18% 18%, rgba(178, 255, 0, 0.12), transparent 70%), radial-gradient(45% 45% at 85% 22%, rgba(178, 255, 0, 0.06), transparent 70%)",
        }}
      />
      <div className="relative mx-auto max-w-7xl px-5 pb-16 pt-28 sm:px-6 lg:px-10 lg:pb-24 lg:pt-36">
        <div className="grid items-center gap-14 lg:grid-cols-[1.05fr_0.95fr] lg:gap-20">
          <div>
            <Reveal>
              <div className="inline-flex items-center gap-2.5 rounded-full border border-border bg-card px-3.5 py-1.5">
                <Sparkles className="h-3.5 w-3.5 text-primary" />
                <span className="micro font-bold text-foreground">AI-powered educational ecosystem</span>
              </div>
            </Reveal>

            <Reveal delay={0.06}>
              <h1 className="mt-8 text-[2.75rem] font-extrabold leading-[0.98] tracking-[-0.035em] sm:text-6xl lg:text-[4.25rem]">
                Learn smarter.
                <br />
                Think deeper.
                <br />
                <span className="text-gradient-lime">Master everything.</span>
              </h1>
            </Reveal>

            <Reveal delay={0.12}>
              <p className="mt-8 max-w-xl text-[15px] leading-relaxed text-muted-foreground sm:text-base font-medium">
                LearnCo turns dense PDFs into instant quizzes, abstract concepts into interactive 3D
                simulations, and solitary revision into collaborative Study Rooms — one continuous
                workspace from raw material to real mastery.
              </p>
            </Reveal>

            <Reveal delay={0.18}>
              <div className="mt-8 flex flex-wrap gap-2">
                {SUBJECTS.map((subject) => (
                  <span
                    key={subject}
                    className="rounded-full border border-border bg-card px-3 py-1.5 text-[11px] font-bold tracking-wide text-foreground transition-colors hover:border-primary hover:text-primary"
                  >
                    {subject}
                  </span>
                ))}
              </div>
            </Reveal>

            <Reveal delay={0.24}>
              <div className="mt-10 flex flex-wrap items-center gap-4">
                <a
                  href="#auth-portal"
                  onClick={(e) => triggerLaunch(e, "signin")}
                  className="group inline-flex items-center gap-2.5 rounded-xl border border-primary bg-primary px-6 py-3.5 text-sm font-extrabold text-primary-foreground elev-brand transition-transform hover:-translate-y-0.5 cursor-pointer"
                >
                  Start first session
                  <ArrowUpRight className="h-4 w-4 transition-transform group-hover:translate-x-0.5 group-hover:-translate-y-0.5" />
                </a>
                <a
                  href="#auth-portal"
                  onClick={(e) => triggerLaunch(e, "signup")}
                  className="inline-flex items-center gap-2 rounded-xl border border-border bg-card px-5 py-3.5 text-sm font-bold text-foreground transition-colors hover:border-primary hover:text-primary cursor-pointer"
                >
                  Create LearnCo account
                </a>
                {onExploreGuest && (
                  <button
                    type="button"
                    onClick={onExploreGuest}
                    className="inline-flex items-center gap-2 rounded-xl border border-[#6C5CE7] bg-[#1E193A] px-5 py-3.5 text-sm font-bold text-white transition-colors hover:bg-[#6C5CE7] cursor-pointer"
                  >
                    Explore as guest
                  </button>
                )}
                <a href="#ecosystem" className="micro font-bold text-foreground underline decoration-primary underline-offset-8 transition-colors hover:text-primary">
                  See what&apos;s inside
                </a>
              </div>
            </Reveal>

            <Reveal delay={0.2}>
              <dl className="mt-10 grid grid-cols-2 gap-px overflow-hidden border border-border bg-border sm:grid-cols-4">
                {SPECS.map((spec) => (
                  <div key={spec.value} className="bg-card px-4 py-4">
                    <dt className="font-display text-sm font-bold tracking-tight text-foreground">{spec.value}</dt>
                    <dd className="mt-1 text-[11px] leading-snug text-muted-foreground">{spec.label}</dd>
                  </div>
                ))}
              </dl>
            </Reveal>
          </div>

          <Reveal delay={0.15} y={30}>
            <div className="relative">
              <div className="border border-border bg-card elev-3">
                <div className="flex items-center justify-between border-b-2 border-border bg-background px-4 py-2.5">
                  <span className="micro font-bold text-foreground">
                    {fig.code} — {fig.title}
                  </span>
                  <span className="micro font-bold text-primary">{fig.badge}</span>
                </div>
                <div className="aspect-[4/4] overflow-hidden bg-[#101017]">
                  <img
                    src={fig.src}
                    alt={fig.alt}
                    referrerPolicy="no-referrer"
                    className="h-full w-full object-cover"
                  />
                </div>
                <div className="flex items-center justify-between gap-4 border-t-2 border-border bg-card px-4 py-3.5">
                  <div>
                    <div className="font-display text-sm font-bold text-foreground">All-in-one learning ecosystem</div>
                    <div className="mt-0.5 text-[11px] text-muted-foreground">{fig.subtitle}</div>
                  </div>
                  <span className="border border-primary bg-[#16180B] px-2.5 py-1 micro font-bold text-primary shrink-0">
                    Active
                  </span>
                </div>
              </div>
            </div>
          </Reveal>
        </div>
      </div>
    </section>
  );
}
