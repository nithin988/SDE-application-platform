import { useEffect, useState } from "react";
import type { ReactNode } from "react";
import { NavLink, useLocation } from "react-router-dom";
import { useThumb } from "@/ui/components/Segmented";
import { Logo } from "@/ui/components/primitives";
import { apiKeys, settingsStore } from "@/state/stores";
import { useStore } from "@/state/createStore";

export const TABS: { to: string; label: string; icon: ReactNode }[] = [
  { to: "/openings", label: "Openings", icon: <><rect x="3" y="7" width="18" height="13" rx="3" /><path d="M9 7V5.5A1.5 1.5 0 0110.5 4h3A1.5 1.5 0 0115 5.5V7M3 12.5h18" /></> },
  { to: "/companies", label: "Companies", icon: <><path d="M4 21V5a1 1 0 011-1h8a1 1 0 011 1v16M14 10h5a1 1 0 011 1v10M2 21h20" /><path d="M8 8h2M8 12h2M8 16h2" /></> },
  { to: "/tailor", label: "Tailor", icon: <><path d="M14 3H7a2 2 0 00-2 2v14a2 2 0 002 2h10a2 2 0 002-2V8z" /><path d="M14 3v5h5M9 13h6M9 17h4" /></> },
  { to: "/profile", label: "Profile", icon: <><circle cx="12" cy="8" r="4" /><path d="M4 21c1-4 4-6 8-6s7 2 8 6" /></> },
];
const order = (p: string) => TABS.findIndex((t) => p.startsWith(t.to));

/** Tells the CSS which way the page transition should slide. */
const markDirection = (from: string, to: string) => { document.documentElement.dataset.dir = order(to) < order(from) ? "back" : "fwd"; };

export function Nav({ onSettings }: { onSettings: () => void }) {
  const { pathname } = useLocation();
  const settings = useStore(settingsStore);
  const hasKey = settings.keys.trim().length > 0 && apiKeys().length > 0;
  const [scrolled, setScrolled] = useState(false);
  const [titleOn, setTitleOn] = useState(false);
  const [title, setTitle] = useState("");
  const topRef = useThumb<HTMLDivElement>(pathname.split("/")[1]);
  const barRef = useThumb<HTMLDivElement>(pathname.split("/")[1]);

  useEffect(() => { const on = () => setScrolled(scrollY > 4); on(); addEventListener("scroll", on, { passive: true }); return () => removeEventListener("scroll", on); }, []);

  // iOS-style collapsing large title: the small title fades in once the big one scrolls under the bar.
  useEffect(() => {
    let io: IntersectionObserver | undefined;
    const raf = requestAnimationFrame(() => {
      const el = document.querySelector<HTMLElement>("[data-large-title]");
      setTitleOn(false); if (!el) { setTitle(""); return; }
      setTitle(el.dataset.largeTitle ?? "");
      io = new IntersectionObserver(([e]) => setTitleOn(!!e && !e.isIntersecting), { rootMargin: "-56px 0px 0px 0px" });
      io.observe(el);
    });
    return () => { cancelAnimationFrame(raf); io?.disconnect(); };
  }, [pathname]);

  const links = (cls: string) => TABS.map((t) => (
    <NavLink key={t.to} to={t.to} viewTransition aria-label={t.label} className={cls} onClick={() => markDirection(pathname, t.to)}
      aria-current={pathname.startsWith(t.to) ? "page" : undefined}>
      {cls === "tab" ? <><svg viewBox="0 0 24 24" aria-hidden="true">{t.icon}</svg>{t.label}</> : t.label}
    </NavLink>
  ));

  return (
    <>
      <header className={`nav${scrolled ? " scrolled" : ""}`}>
        <div className="nav-in">
          <NavLink to="/openings" className="brand" viewTransition><Logo />Fitted</NavLink>
          <div className="seg navtabs" ref={topRef} role="navigation" aria-label="Pages">{links("")}</div>
          <span className={`nav-title${titleOn ? " on" : ""}`} aria-hidden="true">{title}</span>
          <button className="keybtn" type="button" onClick={onSettings}><span className={`dot${hasKey ? " ok" : ""}`} />{hasKey ? "Gemini on" : "Add Gemini key"}</button>
        </div>
      </header>
      <nav className="tabbar" aria-label="Pages"><div className="seg" ref={barRef}>{links("tab")}</div></nav>
    </>
  );
}
