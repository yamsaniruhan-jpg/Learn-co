import { Star } from "lucide-react";
import Reveal from "./Reveal";

const AVATAR_COLORS = [
  "linear-gradient(140deg,#6C5CE7,#9B86F5)",
  "linear-gradient(140deg,#059C86,#53D6AF)",
  "linear-gradient(140deg,#D97706,#FBBF24)",
  "linear-gradient(140deg,#0284C7,#7DD3FC)",
  "linear-gradient(140deg,#E11D48,#FB7185)",
  "linear-gradient(140deg,#7C3AED,#C4B5FD)",
];

const TESTIMONIALS = [
  {
    quote:
      "I used it to turn a YouTube lecture into flashcards and a quiz in under a minute. It made a dense quantum-mechanics topic feel approachable.",
    name: "Mihir Wadekar",
    role: "Product Engineer",
    initials: "MW",
  },
  {
    quote:
      "The AI tutor gives hints before answers, which is exactly how I'd want a tutor to behave. My students are far more engaged with the material now.",
    name: "Dr. G. Shaw Jr.",
    role: "Assistant Professor",
    initials: "GS",
  },
  {
    quote:
      "I wish I had this when I was in school. The study plan keeps me honest about what's next, and the arcade mode makes revision something I actually look forward to.",
    name: "Nasim Uddin",
    role: "Independent learner",
    initials: "NU",
  },
  {
    quote:
      "Uploading my class slides and getting clean notes plus a podcast version saved me hours every week. It's now part of my daily study routine.",
    name: "Rohan Robinson",
    role: "Software Engineer",
    initials: "RR",
  },
  {
    quote:
      "The roleplay feature let me rehearse patient assessments out loud before clinicals. I felt calm and prepared instead of nervous.",
    name: "Jason Patel",
    role: "Nursing student",
    initials: "JP",
  },
  {
    quote:
      "From messy PDFs to structured notes, quizzes and a tutor I can ask anything — this is the first tool that covered my whole study loop in one place.",
    name: "Kate Doe",
    role: "Content researcher",
    initials: "KD",
  },
];

export default function Testimonials() {
  return (
    <section className="site-section site-section-alt">
      <div className="site-container">
        <Reveal>
          <div className="site-section-head">
            <span className="site-kicker">Loved by learners</span>
            <h2>Learners study smarter with LearnCo.</h2>
            <p>
              From high-school students to university learners and working professionals — here's what people
              say about studying with LearnCo.
            </p>
          </div>
        </Reveal>

        <div className="testimonial-grid">
          {TESTIMONIALS.map((t, i) => (
            <Reveal key={t.name} delay={(i % 3) * 0.05}>
              <article className="site-card testimonial-card">
                <span className="testimonial-stars" aria-label="5 out of 5 stars">
                  {Array.from({ length: 5 }).map((_, j) => (
                    <Star key={j} size={14} fill="currentColor" strokeWidth={0} />
                  ))}
                </span>
                <p className="testimonial-quote">{t.quote}</p>
                <div className="testimonial-person">
                  <span
                    className="testimonial-avatar"
                    style={{ background: AVATAR_COLORS[i % AVATAR_COLORS.length] }}
                  >
                    {t.initials}
                  </span>
                  <div>
                    <div className="testimonial-name">{t.name}</div>
                    <div className="testimonial-role">{t.role}</div>
                  </div>
                </div>
              </article>
            </Reveal>
          ))}
        </div>
      </div>
    </section>
  );
}
