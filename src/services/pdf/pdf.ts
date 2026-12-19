import type { jsPDF } from "jspdf";
import type { Resume } from "@/domain/schemas";

/**
 * Text-based PDF (selectable text, standard fonts) so applicant-tracking systems parse it cleanly.
 * The layout runs twice: a dry run that measures, then a real run at the largest font size that
 * still fits one A4 page. jsPDF is imported lazily so it stays out of the main bundle.
 */

const PAGE = { w: 595.28, h: 841.89, ml: 40, mr: 40, mt: 34, mb: 30 };
const CW = PAGE.w - PAGE.ml - PAGE.mr;
export const FONT_MAX = 10.5;
export const FONT_MIN = 8.5;

/** Keep only characters the built-in PDF fonts can draw. */
export const toPdfText = (t: string) =>
  t.replace(/[\u2010-\u2012]/g, "-").replace(/\u2192/g, "->").replace(/[^\x20-\x7E\u00A0-\u00FF\u2013\u2014\u2018\u2019\u201C\u201D\u2022\u2026]/g, "");

const strip = (u: string) => u.replace(/^https?:\/\//, "").replace(/\/$/, "");
export const contactItems = (c: Resume["contact"]) =>
  [c.phone, c.email, c.linkedin && strip(c.linkedin), c.github && strip(c.github), c.portfolio && strip(c.portfolio), c.location].filter(Boolean) as string[];
export const contactLine = (c: Resume["contact"]) => contactItems(c).join("  |  ");

/** Draws (or, when `dry`, only measures) the resume. Returns the y position after the last line. */
export function layoutResume(doc: jsPDF, r: Resume, fs: number, dry: boolean): number {
  const { w, ml, mr, mt } = PAGE;
  const lh = fs * 1.27;
  let y = mt;
  const font = (style: "normal" | "bold" | "italic" = "normal", size = fs) => { doc.setFont("helvetica", style); doc.setFontSize(size); };
  const put = (t: string, x: number, yy: number, o?: { align?: "right" | "center" }) => { if (!dry) doc.text(toPdfText(t), x, yy, o); };
  const wrap = (t: string, width: number): string[] => doc.splitTextToSize(toPdfText(t), width);

  const heading = (t: string) => {
    y += fs * 0.75; font("bold", fs * 0.98); put(t.toUpperCase(), ml, y);
    if (!dry) { doc.setDrawColor(17); doc.setLineWidth(0.6); doc.line(ml, y + 3, w - mr, y + 3); }
    y += lh + 1;
  };
  const twoCol = (left: string, right: string, ls: "bold" | "italic" = "bold", rs: "normal" | "italic" = "normal") => {
    font(rs); const rw = doc.getTextWidth(toPdfText(right)); font(ls);
    wrap(left, CW - rw - 12).forEach((line, i) => { put(line, ml, y); if (i === 0 && right) { font(rs); put(right, w - mr, y, { align: "right" }); font(ls); } y += lh; });
  };
  const bullets = (bs: string[]) => bs.forEach((b) => { font(); wrap(b, CW - 14).forEach((line, i) => { if (i === 0) put("\u2022", ml + 3, y); put(line, ml + 14, y); y += lh; }); y += fs * 0.08; });

  font("bold", fs * 1.95); put(r.contact.name, w / 2, y + fs * 1.3, { align: "center" }); y += fs * 1.95 + 4;
  // Contact items break only between items, never inside one, so a parser never sees a dangling "|" or a split location.
  font("normal", fs * 0.92);
  const sep = "  |  "; const items = contactItems(r.contact);
  const wd = (a: string[]) => doc.getTextWidth(toPdfText(a.join(sep)));
  let rows = [items.join(sep)];
  if (wd(items) > CW) {
    // Too wide for one row: split into two rows of similar length rather than leaving one item alone.
    let best = 1, bestW = Infinity;
    for (let k = 1; k < items.length; k++) { const m = Math.max(wd(items.slice(0, k)), wd(items.slice(k))); if (m < bestW) { bestW = m; best = k; } }
    rows = [items.slice(0, best).join(sep), items.slice(best).join(sep)];
  }
  rows.forEach((l) => { put(l, w / 2, y + 2, { align: "center" }); y += lh; });

  if (r.summary) { heading("Summary"); font(); wrap(r.summary, CW).forEach((l) => { put(l, ml, y); y += lh; }); }
  heading("Technical Skills");
  for (const s of r.skills) {
    // Items follow the label closely so text extraction keeps "Label: items" on one line.
    font("bold"); const label = `${toPdfText(s.label)}:`; const lw = doc.getTextWidth(label) + 5;
    wrap(s.items, CW - lw).forEach((line, i) => { if (i === 0) { font("bold"); put(label, ml, y); } font(); put(line, ml + lw, y); y += lh; });
  }
  heading("Experience");
  let last = "";
  for (const x of r.experience) {
    if (x.company !== last) { twoCol(x.company, x.location); last = x.company; }
    font("italic"); twoCol(x.title, x.dates, "italic", "italic"); bullets(x.bullets);
  }
  if (r.projects.length) { heading("Projects"); r.projects.forEach((p) => { twoCol(p.name, p.tech); bullets(p.bullets); }); }
  heading("Education");
  for (const e of r.education) { twoCol(e.school, e.dates); font(); wrap(e.degree, CW).forEach((l) => { put(l, ml, y); y += lh; }); }
  if (r.achievements.length) { heading("Achievements"); bullets(r.achievements); }
  return y;
}

export interface BuiltPdf { doc: jsPDF; fontSize: number; pages: number; fitsOnePage: boolean }

export async function buildPdf(r: Resume): Promise<BuiltPdf> {
  const { jsPDF: PDF } = await import("jspdf");
  const limit = PAGE.h - PAGE.mb;
  let fs = FONT_MAX;
  for (; fs > FONT_MIN; fs -= 0.25) { if (layoutResume(new PDF({ unit: "pt", format: "a4" }), r, fs, true) <= limit) break; }
  const doc = new PDF({ unit: "pt", format: "a4", compress: true });
  const end = layoutResume(doc, r, fs, false);
  doc.setProperties({ title: `${r.contact.name} Resume`, author: r.contact.name });
  return { doc, fontSize: fs, pages: doc.getNumberOfPages(), fitsOnePage: end <= limit && doc.getNumberOfPages() === 1 };
}

export const pdfFileName = (r: Resume, company: string) =>
  [(r.contact.name || "Resume").replace(/[^\w]+/g, "_"), "Resume", company.replace(/[^\w]+/g, "_")].filter(Boolean).join("_") + ".pdf";

export async function downloadPdf(r: Resume, company: string): Promise<BuiltPdf> {
  const built = await buildPdf(r);
  built.doc.save(pdfFileName(r, company));
  return built;
}

export function resumeAsPlainText(r: Resume): string {
  const L = [r.contact.name, contactLine(r.contact), "", "SKILLS", ...r.skills.map((s) => `${s.label}: ${s.items}`), "", "EXPERIENCE"];
  r.experience.forEach((x) => { L.push(`${x.title}, ${x.company} (${x.dates})`, ...x.bullets.map((b) => "- " + b), ""); });
  L.push("PROJECTS"); r.projects.forEach((p) => L.push(`${p.name} | ${p.tech}`, ...p.bullets.map((b) => "- " + b)));
  L.push("", "EDUCATION", ...r.education.map((e) => `${e.school}, ${e.degree} (${e.dates})`), "", "ACHIEVEMENTS", ...r.achievements.map((a) => "- " + a));
  return L.join("\n");
}
