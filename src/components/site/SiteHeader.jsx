import { useState } from "react";
import { ArrowUpRight, Menu, X } from "lucide-react";

const LINKS = [
  { label: "Overview", href: "#overview" },
  { label: "Ecosystem", href: "#ecosystem" },
  { label: "Workflow", href: "#workflow" },
  { label: "Mentorship", href: "#mentorship" },
];

export default function SiteHeader({ onLaunchApp }) {
  const [open, setOpen] = useState(false);

  const handleLaunchClick = (e, mode = "signin") => {
    if (typeof onLaunchApp === "function") {
      e.preventDefault();
      setOpen(false);
      onLaunchApp(mode);
    } else {
      setOpen(false);
    }
  };

  return (
    <header className="fixed inset-x-0 top-0 z-50 border-b border-border bg-background/85 backdrop-blur-md">
      <div className="mx-auto flex h-16 max-w-7xl items-center justify-between px-5 sm:px-6 lg:h-20 lg:px-10">
        <a href="#overview" className="group flex items-center gap-3" onClick={() => setOpen(false)}>
          <span className="relative grid h-8 w-8 place-items-center border border-primary bg-[#16180B] transition-colors group-hover:bg-primary">
            <span className="h-2.5 w-2.5 bg-primary transition-colors group-hover:bg-primary-foreground" />
          </span>
          <span className="font-display text-[13px] font-bold uppercase tracking-[0.3em]">LearnCo</span>
        </a>

        <nav className="hidden items-center gap-9 md:flex">
          {LINKS.map((link) => (
            <a key={link.href} href={link.href} className="micro font-bold text-muted-foreground transition-colors hover:text-foreground">
              {link.label}
            </a>
          ))}
        </nav>

        <div className="flex items-center gap-2.5">
          <button
            type="button"
            onClick={(e) => handleLaunchClick(e, "signup")}
            className="hidden items-center border border-border bg-card px-4 py-2.5 micro font-bold text-foreground transition-colors hover:border-primary hover:text-primary sm:inline-flex cursor-pointer"
          >
            Create account
          </button>
          <a
            href="#auth-portal"
            onClick={(e) => handleLaunchClick(e, "signin")}
            className="group hidden items-center gap-2 border border-primary bg-primary px-5 py-2.5 micro font-bold text-primary-foreground elev-1 transition-transform hover:-translate-y-0.5 sm:inline-flex cursor-pointer"
          >
            Sign in / Launch
            <ArrowUpRight className="h-3.5 w-3.5 transition-transform group-hover:translate-x-0.5 group-hover:-translate-y-0.5" />
          </a>
          <button
            type="button"
            aria-label={open ? "Close menu" : "Open menu"}
            aria-expanded={open}
            onClick={() => setOpen((v) => !v)}
            className="grid h-10 w-10 place-items-center rounded-xl border border-border bg-card text-foreground md:hidden cursor-pointer"
          >
            {open ? <X className="h-4 w-4" /> : <Menu className="h-4 w-4" />}
          </button>
        </div>
      </div>

      {open ? (
        <div className="border-t-2 border-border bg-background px-5 pb-6 pt-2 md:hidden">
          <nav className="flex flex-col">
            {LINKS.map((link) => (
              <a key={link.href} href={link.href} onClick={() => setOpen(false)} className="border-b-2 border-border py-4 micro font-bold text-muted-foreground">
                {link.label}
              </a>
            ))}
          </nav>
          <div className="mt-5 grid grid-cols-2 gap-3">
            <button
              type="button"
              onClick={(e) => handleLaunchClick(e, "signup")}
              className="flex items-center justify-center rounded-xl border border-border bg-card px-4 py-3 micro font-bold text-foreground cursor-pointer"
            >
              Create account
            </button>
            <a
              href="#auth-portal"
              onClick={(e) => handleLaunchClick(e, "signin")}
              className="flex items-center justify-center gap-2 border border-primary bg-primary px-4 py-3 micro font-bold text-primary-foreground cursor-pointer"
            >
              Sign in <ArrowUpRight className="h-3.5 w-3.5" />
            </a>
          </div>
        </div>
      ) : null}
    </header>
  );
}
