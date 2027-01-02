import { useState, useEffect, useRef } from "react";
import { Menu, X, Moon, Sun, ArrowRight, Sparkles } from "lucide-react";
import { BrandLogo } from "../ui/BrandLogo";
import { LanguageSwitcher } from "../layout/LanguageSwitcher";

const LINKS = [
  { label: "Product", href: "#ecosystem" },
  { label: "Sources", href: "#sources" },
  { label: "Features", href: "#features" },
  { label: "How it works", href: "#workflow" },
  { label: "FAQ", href: "#faq" },
  { label: "Sign in", href: "#auth-portal" },
];

export default function SiteHeader({ onLaunchApp, isDarkMode = false, onToggleTheme, pwaInstallSlot }) {
  const [open, setOpen] = useState(false);
  const headerRef = useRef(null);
  const toggleRef = useRef(null);

  useEffect(() => {
    if (!open) return;
    const onKeyDown = (e) => {
      if (e.key === "Escape") {
        setOpen(false);
        toggleRef.current?.focus();
      }
    };
    const onPointerDown = (e) => {
      if (headerRef.current && !headerRef.current.contains(e.target)) {
        setOpen(false);
      }
    };
    window.addEventListener("keydown", onKeyDown);
    document.addEventListener("pointerdown", onPointerDown);
    return () => {
      window.removeEventListener("keydown", onKeyDown);
      document.removeEventListener("pointerdown", onPointerDown);
    };
  }, [open]);

  const launch = (e, mode = "signin") => {
    if (typeof onLaunchApp === "function") {
      e.preventDefault();
      setOpen(false);
      onLaunchApp(mode);
    } else {
      setOpen(false);
    }
  };

  return (
    <header ref={headerRef} className="site-header">
      <div className="site-header-inner">
        <a href="#overview" className="site-brand" onClick={() => setOpen(false)} aria-label="LearnCo home">
          <BrandLogo size="md" />
        </a>

        <nav className="site-nav" aria-label="Primary">
          {LINKS.map((link) => (
            <a key={link.href} href={link.href} onClick={(e) => link.href === "#auth-portal" && launch(e, "signin")}>
              {link.label}
            </a>
          ))}
        </nav>

        <div className="site-actions">
          <LanguageSwitcher compact />
          {onToggleTheme && (
            <button type="button" className="icon-button" onClick={onToggleTheme} aria-label="Toggle color theme" title={isDarkMode ? "Light mode" : "Dark mode"}>
              {isDarkMode ? <Sun size={19} /> : <Moon size={19} />}
            </button>
          )}
          {pwaInstallSlot ? <div className="site-install">{pwaInstallSlot}</div> : null}
          <button type="button" onClick={(e) => launch(e, "signup")} className="btn-site btn-site-primary">
            <Sparkles size={16} /> Get started
          </button>
          <button
            ref={toggleRef}
            type="button"
            aria-label={open ? "Close menu" : "Open menu"}
            aria-expanded={open}
            aria-controls="site-mobile-menu"
            onClick={() => setOpen((v) => !v)}
            className="site-menu-toggle"
          >
            {open ? <X size={20} /> : <Menu size={20} />}
          </button>
        </div>
      </div>

      {open && (
        <div id="site-mobile-menu" className="site-mobile-menu">
          <nav aria-label="Mobile">
            {LINKS.map((link) => (
              <a
                key={link.href}
                href={link.href}
                onClick={(e) => {
                  if (link.href === "#auth-portal") launch(e, "signin");
                  else setOpen(false);
                }}
              >
                {link.label}
              </a>
            ))}
          </nav>
          <div className="site-mobile-actions">
            <button type="button" className="btn-site btn-site-quiet" onClick={(e) => launch(e, "signin")}>Sign in</button>
            <button type="button" className="btn-site btn-site-primary" onClick={(e) => launch(e, "signup")}>
              Create account <ArrowRight size={16} />
            </button>
          </div>
        </div>
      )}
    </header>
  );
}
