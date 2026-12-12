import { Bot, FileText, Target, CalendarDays, Sparkles, Check } from "lucide-react";
import Reveal from "./Reveal";

function SectionHead({ kicker, title, children }) {
  return (
    <Reveal>
      <div className="site-section-head">
        <span className="site-kicker">{kicker}</span>
        <h2>{title}</h2>
        {children && <p>{children}</p>}
      </div>
    </Reveal>
  );
}

export default function Features() {
  return (
    <section id="ecosystem" className="site-section">
      <div className="site-container">
        <SectionHead kicker="The product" title="Everything you need to actually finish the syllabus.">
          A focused set of tools that connect the whole study loop — from raw lecture notes to
          confident exam answers. No tab juggling, no lost context.
        </SectionHead>

        <div className="bento">
          <Reveal className="bento-tutor">
            <article className="site-card bento-card tutor-card">
              <div className="bento-copy">
                <span className="soft-icon"><Bot size={20} /></span>
                <h3>An AI tutor that teaches, not just answers</h3>
                <p>
                  Ask by text, photo or screenshot. LearnCo gives hints first, then full worked
                  solutions — with real equations, syntax-highlighted code and saved history.
                </p>
                <ul className="mini-list">
                  <li><Check size={15} /> Streaming, step-by-step explanations</li>
                  <li><Check size={15} /> Socratic mode for exam-style thinking</li>
                  <li><Check size={15} /> Every conversation kept in one place</li>
                </ul>
              </div>
              <div className="chat-preview" aria-hidden="true">
                <div className="chat-row user"><span>Explain why the derivative test detects maxima.</span></div>
                <div className="chat-row bot">
                  <span className="chat-avatar"><Sparkles size={12} /></span>
                  <div>
                    <p>
                      The first derivative gives the slope. At a maximum the slope switches from
                      positive to negative, so its sign changes across the critical point.
                    </p>
                    <div className="chat-code"><code>f&apos;(x) = 0  →  f&apos;(x−) &gt; 0,  f&apos;(x+) &lt; 0</code></div>
                    <div className="chat-typing"><i /><i /><i /><span>Building the worked example</span></div>
                  </div>
                </div>
              </div>
            </article>
          </Reveal>

          <Reveal delay={0.04} className="bento-practice">
            <article className="site-card bento-card">
              <span className="soft-icon warm"><Target size={20} /></span>
              <h3>Practice that adapts</h3>
              <p>Question ladders tuned to your mastery, with spaced review for the topics that fade.</p>
              <div className="practice-rows" aria-hidden="true">
                {[["Orbital mechanics", 82, "Strong"], ["SN2 substitution", 61, "Review"], ["Big-O analysis", 44, "Focus"]].map(([label, value, tag]) => (
                  <div key={label}>
                    <span><strong>{label}</strong><em>{tag}</em></span>
                    <span className={"mini-meter" + (value < 50 ? " low" : value < 70 ? " mid" : "")}><i style={{ width: `${value}%` }} /></span>
                  </div>
                ))}
              </div>
            </article>
          </Reveal>

          <Reveal delay={0.08} className="bento-create">
            <article className="site-card bento-card">
              <span className="soft-icon sky"><FileText size={20} /></span>
              <h3>Turn any document into study material</h3>
              <p>Drop a PDF or paste a link. Get summaries, flashcards, quizzes and slides you can edit.</p>
              <div className="file-to-cards" aria-hidden="true">
                <div className="file-chip"><FileText size={14} /><span>lecture-07.pdf</span><em>2.4 MB</em></div>
                <div className="gen-chips"><span>Summary</span><span>24 cards</span><span>Quiz</span><span>Slides</span></div>
              </div>
            </article>
          </Reveal>

          <Reveal delay={0.02} className="bento-plan">
            <article className="site-card bento-card">
              <span className="soft-icon mint"><CalendarDays size={20} /></span>
              <h3>A plan you’ll actually follow</h3>
              <p>Tasks, deadlines and review dates adjust around your real progress.</p>
              <div className="plan-rows" aria-hidden="true">
                {[["Review Kepler’s laws", "Today · 12 min", true], ["Orbital practice", "Today · 10 questions", false], ["SN2 revision", "Tomorrow · 17:30", false]].map(([title, meta, done]) => (
                  <div key={title} className={done ? "is-done" : ""}>
                    <span className="mini-check">{done && <Check size={10} />}</span>
                    <span><strong>{title}</strong><em>{meta}</em></span>
                  </div>
                ))}
              </div>
            </article>
          </Reveal>
        </div>
      </div>
    </section>
  );
}
