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

/** Fitted mark: two lines of text and one accent bar being fitted in. */
export function Logo({ size = 26 }: { size?: number }) {
  return (
    <svg viewBox="0 0 32 32" width={size} height={size} aria-hidden="true">
      <rect width="32" height="32" rx="9" fill="var(--ink)" />
      <rect x="8" y="8" width="16" height="3" rx="1.5" fill="var(--bg)" />
      <rect x="8" y="14" width="16" height="3" rx="1.5" fill="var(--bg)" />
      <rect x="8" y="21" width="9" height="4" rx="1.5" fill="var(--accent)" />
    </svg>
  );
}
