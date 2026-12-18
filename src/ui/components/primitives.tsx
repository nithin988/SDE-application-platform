import type { CSSProperties, ReactNode } from "react";

export const hue = (s: string) => { let h = 0; for (const c of s) h = (h * 31 + c.charCodeAt(0)) % 360; return h; };

export function Monogram({ name }: { name: string }) {
  return <span className="mono" style={{ "--h": hue(name) } as CSSProperties} aria-hidden="true">{(name.trim()[0] ?? "?").toUpperCase()}</span>;
}

export const Chevron = () => (
  <svg className="chev" viewBox="0 0 8 14" aria-hidden="true"><path d="M1 1l6 6-6 6" /></svg>
);

export function Pill({ tone, children }: { tone?: "new" | "warn" | "bad"; children: ReactNode }) {
  return <span className={`pill${tone ? " " + tone : ""}`}>{children}</span>;
}

export function Empty({ children }: { children: ReactNode }) { return <div className="empty">{children}</div>; }

export function LargeTitle({ title, children }: { title: string; children?: ReactNode }) {
  return <div className="large"><h1 data-large-title={title}>{title}</h1>{children ? <p>{children}</p> : null}</div>;
}

export const haptic = (ms = 8) => { try { navigator.vibrate?.(ms); } catch { /* unsupported */ } };
export const prefersReducedMotion = () => typeof matchMedia === "function" && matchMedia("(prefers-reduced-motion: reduce)").matches;
