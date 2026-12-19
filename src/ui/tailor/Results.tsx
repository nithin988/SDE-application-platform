import { atsReport } from "@/domain/ats";
import { useEffect, useRef, useState } from "react";
import type { TailorResult } from "@/domain/schemas";
import { prefersReducedMotion } from "@/ui/components/primitives";

const R = 2 * Math.PI * 32;

function useCountUp(to: number, ms = 900) {
  const [v, setV] = useState(prefersReducedMotion() ? to : 0);
  useEffect(() => {
    if (prefersReducedMotion()) { setV(to); return; }
    let raf = 0; const t0 = performance.now();
    const f = (t: number) => { const p = Math.min(1, (t - t0) / ms); setV(Math.round(to * (1 - Math.pow(1 - p, 3)))); if (p < 1) raf = requestAnimationFrame(f); };
    raf = requestAnimationFrame(f); return () => cancelAnimationFrame(raf);
  }, [to, ms]);
  return v;
}

/** Animated score ring: the arc eases in via a CSS transition, the number counts up. */
export function ScoreRing({ score }: { score: number }) {
  const shown = useCountUp(score);
  const [armed, setArmed] = useState(false);
  useEffect(() => { const id = requestAnimationFrame(() => requestAnimationFrame(() => setArmed(true))); return () => cancelAnimationFrame(id); }, []);
  return (
    <div className="ring" role="img" aria-label={`Keyword match ${score} percent`}>
      <svg viewBox="0 0 76 76"><circle className="bg" cx="38" cy="38" r="32" /><circle className="fg" cx="38" cy="38" r="32" strokeDasharray={R} strokeDashoffset={armed ? R * (1 - score / 100) : R} /></svg>
      <b>{shown}</b>
    </div>
  );
}

const Tags = ({ items, tone }: { items: string[]; tone: "hit" | "miss" | "gap" }) => <div className="tags">{items.map((x) => <span key={x} className={`tag ${tone}`}>{x}</span>)}</div>;
const Bullets = ({ items }: { items: string[] }) => <ul className="list">{items.map((x, i) => <li key={i}>{x}</li>)}</ul>;

export function Insights({ result }: { result: TailorResult }) {
  const { resume: r, coverage: c, analysis: a } = result;
  const ref = useRef<HTMLElement>(null);
  return (
    <section className="panel" ref={ref}>
      <h2>ATS check</h2>
      <ul className="ats">{atsReport(r, c, a).map((x) => <li key={x.label} className={x.ok ? "ok" : "warn"}><span aria-hidden>{x.ok ? "\u2713" : "!"}</span><div><b>{x.label}</b>{x.detail && <small>{x.detail}</small>}</div></li>)}</ul>
      <h2 style={{ marginTop: 22 }}>What to know before you apply</h2>
      {r.flags.length > 0 && <div className="note" style={{ margin: "10px 0" }}>{r.flags.map((f, i) => <div key={i}>{f}</div>)}</div>}
      {c.hit.length > 0 && <><div className="lbl">On the resume</div><Tags items={c.hit} tone="hit" /></>}
      {c.omitted.length > 0 && <><div className="lbl">In your profile, left off this resume</div><Tags items={c.omitted} tone="miss" /></>}
      {c.gaps.length > 0 && <><div className="lbl">Not in your profile: be ready to be asked</div><Tags items={c.gaps} tone="gap" /></>}
      {r.prep.length > 0 && <><div className="lbl">Study before the interview</div><Bullets items={r.prep} /></>}
      {r.talkingPoints.length > 0 && <><div className="lbl">Talking points</div><Bullets items={r.talkingPoints} /></>}
      {a.must_have.length > 0 && <><div className="lbl">What the posting requires</div><Bullets items={a.must_have.slice(0, 8)} /></>}
    </section>
  );
}

const STEP_LABELS = { read: "Reading the posting", analyze: "Working out what they want", write: "Rewriting your experience", check: "Checking every fact" } as const;
export type RunStep = keyof typeof STEP_LABELS | "done";

export function Progress({ step, usesLink }: { step: RunStep; usesLink: boolean }) {
  const ids = (usesLink ? ["read", "analyze", "write", "check"] : ["analyze", "write", "check"]) as (keyof typeof STEP_LABELS)[];
  const at = step === "done" ? ids.length : ids.indexOf(step as keyof typeof STEP_LABELS);
  return (
    <section className="panel" aria-live="polite">
      <h2>Tailoring</h2>
      <div className="steps">{ids.map((id, i) => <div key={id} className={`step ${i < at ? "ok" : i === at ? "on" : ""}`}><span className="ic" />{STEP_LABELS[id]}</div>)}</div>
      <div className="shimmer" style={{ marginTop: 6 }} />
    </section>
  );
}
