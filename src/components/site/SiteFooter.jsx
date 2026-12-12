import { BrandLogo } from "../ui/BrandLogo";

const COLUMNS = [
  { heading: "Product", links: ["Product", "How it works", "Mentorship", "Sign in"], hrefs: ["#ecosystem", "#workflow", "#mentorship", "#auth-portal"] },
  { heading: "Study tools", links: ["AI tutor", "Practice", "Planner", "Focus timer"], hrefs: ["#ecosystem", "#workflow", "#workflow", "#ecosystem"] },
  { heading: "Subjects", links: ["Mathematics", "Physics", "Chemistry", "Computer science", "Data science"], hrefs: ["#ecosystem", "#ecosystem", "#ecosystem", "#ecosystem", "#ecosystem"] },
];

export default function SiteFooter({ onLaunchApp }) {
  const open = (e) => {
    if (typeof onLaunchApp === "function") {
      e.preventDefault();
      onLaunchApp("signin");
    }
  };

  return (
    <footer className="site-footer">
      <div className="site-container">
        <div className="footer-grid">
          <div className="footer-brand">
            <BrandLogo size="md" />
            <p>An AI-powered learning workspace for high-school, AP and college STEM students.</p>
            <a href="#auth-portal" onClick={open}>Sign in / open workspace</a>
          </div>
          <div className="footer-links">
            {COLUMNS.map((column) => (
              <div key={column.heading}>
                <h3>{column.heading}</h3>
                <ul>
                  {column.links.map((label, i) => (
                    <li key={label}><a href={column.hrefs[i]}>{label}</a></li>
                  ))}
                </ul>
              </div>
            ))}
          </div>
        </div>
        <div className="footer-base">
          <span>© {new Date().getFullYear()} LearnCo. All rights reserved.</span>
          <span>Built for curious minds.</span>
        </div>
      </div>
    </footer>
  );
}
