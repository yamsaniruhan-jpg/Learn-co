import Reveal from "./Reveal";

const NOTES = [
  { title: "Stop reading. Start interacting.", desc: "Creator Studio and Interactive Simulations replace passive reading with instant quiz generation and visual 3D concepts." },
  { title: "A 24/7 AI study copilot.", desc: "Omni Copilot and Mentorship mean you never stay stuck on a problem ladder late at night." },
  { title: "Master STEM in the flow zone.", desc: "Concept-based practice, collaborative Study Rooms and Zen Focus Timer combine into deep, distraction-free sessions." },
];

export default function BrandStatement() {
  return (
    <section className="relative overflow-hidden border-b-2 border-border bg-[#0D0D12] py-20 lg:py-28">
      <div className="pointer-events-none absolute inset-0 grid-field" />
      <div className="relative mx-auto max-w-5xl px-5 text-center sm:px-6 lg:px-10">
        <Reveal>
          <span className="micro font-bold text-muted-foreground">Brand identity</span>
          <blockquote className="mt-8 font-display text-[1.9rem] font-extrabold leading-[1.15] tracking-[-0.03em] sm:text-5xl">
            “Your AI-powered
            <br />
            <span className="text-primary">learning ecosystem.</span>”
          </blockquote>
          <p className="mx-auto mt-8 max-w-xl text-[14.5px] leading-relaxed text-muted-foreground font-medium">
            A comprehensive, modern platform rather than another single-purpose study app — AI content
            creation, interactive labs and collaborative rooms in one authoritative statement.
          </p>
        </Reveal>

        <div className="mt-14 grid gap-px overflow-hidden border-2 border-border bg-border text-left sm:grid-cols-3 shadow-[0_6px_0_#1D1D26]">
          {NOTES.map((note, i) => (
            <Reveal key={note.title} delay={i * 0.07} className="bg-card">
              <div className="h-full p-6">
                <h3 className="font-display text-[15px] font-bold tracking-tight text-foreground">{note.title}</h3>
                <p className="mt-3 text-[13px] leading-relaxed text-muted-foreground">{note.desc}</p>
              </div>
            </Reveal>
          ))}
        </div>
      </div>
    </section>
  );
}
