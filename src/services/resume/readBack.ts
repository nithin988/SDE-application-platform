import type { Resume } from "@/domain/schemas";

const t = (el: Element | null | undefined) => (el?.textContent ?? "").replace(/\s+/g, " ").trim();
const items = (ul: Element | undefined) => (ul ? [...ul.querySelectorAll("li")].map(t).filter(Boolean) : null);

/**
 * Reads hand edits from the rendered resume back into structured data, so the PDF and the
 * coverage score reflect exactly what the user sees. Only text is read; roles, titles and dates are kept.
 */
export function readBack(paper: HTMLElement, resume: Resume): Resume {
  const out: Resume = structuredClone(resume);
  const summary = paper.querySelector("h2 + p");
  if (summary && out.summary) out.summary = t(summary);

  const lists = [...paper.querySelectorAll("ul:not(.certs)")];
  let i = 0;
  for (const x of out.experience) x.bullets = items(lists[i++]) ?? x.bullets;
  for (const p of out.projects) p.bullets = items(lists[i++]) ?? p.bullets;
  if (out.achievements.length) out.achievements = items(lists[i]) ?? out.achievements;

  const rows = [...paper.querySelectorAll(".sk")];
  if (rows.length === out.skills.length) {
    out.skills = rows.map((r) => ({ label: t(r.querySelector("b")).replace(/:$/, ""), items: t(r.querySelector("span")) }));
  }
  return out;
}
