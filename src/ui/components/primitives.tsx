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

/** Fitted mark: a resume page with a folded corner, stitched to fit. */
export function Logo({ size = 28 }: { size?: number }) {
  return (
    <svg viewBox="0 0 32 32" width={size} height={size} aria-hidden="true">
      <rect width="32" height="32" rx="9" fill="var(--accent)" />
      <path d="M10 6.5h8.2L24 12.3V25a1.5 1.5 0 0 1-1.5 1.5h-12A1.5 1.5 0 0 1 9 25V8a1.5 1.5 0 0 1 1-1.5z" fill="#fff" />
      <path d="M18.2 6.5v4.3a1.5 1.5 0 0 0 1.5 1.5H24z" fill="#fff" opacity=".55" />
      <path d="M12.5 15.5h7M12.5 18.5h4.5" stroke="var(--accent)" strokeOpacity=".4" strokeWidth="1.7" strokeLinecap="round" />
      <path d="M11.5 22.6h9" stroke="var(--accent)" strokeWidth="1.9" strokeLinecap="round" strokeDasharray="2.2 2.6" />
    </svg>
  );
}
