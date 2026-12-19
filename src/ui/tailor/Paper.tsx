import { forwardRef, memo, useEffect, useImperativeHandle, useLayoutEffect, useRef } from "react";
import type { Resume } from "@/domain/schemas";

const url = (u: string) => (/^https?:/.test(u) ? u : `https://${u}`);
const clean = (u: string) => u.replace(/^https?:\/\//, "").replace(/\/$/, "");
const PAGE_PX = (297 * 96) / 25.4;

export interface FitInfo { ok: boolean; fontSize: number }
export interface PaperHandle { element: HTMLElement | null }

/** Shrinks the sheet's font until it fits one A4 page. Returns the result for display. */
export function fitToPage(p: HTMLElement): FitInfo {
  p.style.zoom = "1"; let fs = 10.5; p.style.setProperty("--fs", `${fs}pt`);
  while (p.scrollHeight > PAGE_PX + 1 && fs > 8.75) { fs -= 0.25; p.style.setProperty("--fs", `${fs}pt`); }
  return { ok: p.scrollHeight <= PAGE_PX + 1, fontSize: fs };
}
function scaleToBox(p: HTMLElement) {
  const box = p.parentElement; if (!box) return;
  p.style.zoom = "1"; p.style.zoom = String(Math.min(1, (box.clientWidth - 28) / p.offsetWidth));
}

interface PaperProps { resume: Resume; editable: boolean; onFit: (f: FitInfo) => void }

/** The resume as plain, single-column, ATS-friendly HTML. Always light, regardless of app theme. */
export const Paper = memo(forwardRef<PaperHandle, PaperProps>(function Paper({ resume: r, editable, onFit }, ref) {
  const el = useRef<HTMLDivElement>(null);
  useImperativeHandle(ref, () => ({ get element() { return el.current; } }), []);

  useLayoutEffect(() => { if (el.current) { onFit(fitToPage(el.current)); scaleToBox(el.current); } }, [r, onFit]);
  useEffect(() => { const on = () => el.current && scaleToBox(el.current); addEventListener("resize", on); return () => removeEventListener("resize", on); }, []);

  const c = r.contact;
  const link = (v: string) => <a href={url(v)} style={{ color: "#111", textDecoration: "none" }}>{clean(v)}</a>;
  const contact = [c.phone, c.email, c.linkedin && link(c.linkedin), c.github && link(c.github), c.portfolio && link(c.portfolio), c.location].filter(Boolean);
  let last = "";

  return (
    <div className="paper" ref={el} contentEditable={editable} suppressContentEditableWarning spellCheck={editable}>
      <h1>{c.name}</h1>
      <div className="contact">{contact.map((x, i) => <span key={i}>{i ? " | " : ""}{x}</span>)}</div>
      {r.summary && <><h2>Summary</h2><p>{r.summary}</p></>}
      <h2>Technical Skills</h2>
      {r.skills.map((s, i) => <div className="sk" key={i}><b>{s.label}:</b><span>{s.items}</span></div>)}
      <h2>Experience</h2>
      {r.experience.map((x, i) => {
        const head = x.company !== last; last = x.company;
        return (
          <div key={i}>
            {head && <div className="ln"><b>{x.company}</b><i>{x.location}</i></div>}
            <div className="sub"><span>{x.title}</span><span>{x.dates}</span></div>
            <ul>{x.bullets.map((b, j) => <li key={j}>{b}</li>)}</ul>
          </div>
        );
      })}
      {r.projects.length > 0 && <><h2>Projects</h2>{r.projects.map((p, i) => (
        <div key={i}><div className="ln"><b>{p.name}</b><i>{p.tech}</i></div><ul>{p.bullets.map((b, j) => <li key={j}>{b}</li>)}</ul></div>
      ))}</>}
      {(r.certifications ?? []).length > 0 && <><h2>Certifications</h2><ul className="certs">{r.certifications.map((c, i) => <li key={i}>{c}</li>)}</ul></>}
      <h2>Education</h2>
      {r.education.map((e, i) => <div key={i}><div className="ln"><b>{e.school}</b><i>{e.dates}</i></div><p>{e.degree}</p></div>)}
      {r.achievements.length > 0 && <><h2>Achievements</h2><ul>{r.achievements.map((a, i) => <li key={i}>{a}</li>)}</ul></>}
    </div>
  );
}));
