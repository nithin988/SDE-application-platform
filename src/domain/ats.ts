import type { Analysis, Coverage, Resume } from "./schemas";

/**
 * Deterministic ATS and writing-quality checks on the finished resume. Nothing here calls a model:
 * these are the things a parser or a recruiter scanning for six seconds would trip over.
 */

export interface AtsItem { ok: boolean; label: string; detail?: string }

const WEAK_START = /^(responsible for|helped|worked on|assisted|participated|involved in|duties|tasked|various|i |my |we )/i;
const DATE_RANGE = /^[A-Z][a-z]{2} \d{4} [\u2013-] ([A-Z][a-z]{2} \d{4}|Present)$/;
const NON_PORTABLE = /[^\u0020-\u024F\u2013\u2014\u2018\u2019\u201C\u201D\u2022\u2026\u00A0]/;
const words = (s: string) => s.trim().split(/\s+/).filter(Boolean).length;

export function atsReport(r: Resume, cov: Coverage, a: Analysis): AtsItem[] {
  const bullets = [...r.experience.flatMap((x) => x.bullets), ...r.projects.flatMap((p) => p.bullets), ...r.achievements];
  const expBullets = [...r.experience.flatMap((x) => x.bullets), ...r.projects.flatMap((p) => p.bullets)];
  const items: AtsItem[] = [];

  const missingContact = (["name", "email", "phone"] as const).filter((k) => !r.contact[k]);
  items.push({ ok: missingContact.length === 0, label: "Contact details complete", ...(missingContact.length ? { detail: `Missing: ${missingContact.join(", ")}. Add them in Profile.` } : {}) });

  const sections = { Skills: r.skills.length, Experience: r.experience.length, Projects: r.projects.length, Education: r.education.length, Achievements: r.achievements.length };
  const missingSec = Object.entries(sections).filter(([, n]) => !n).map(([k]) => k);
  items.push({ ok: missingSec.length === 0, label: "Standard sections present", ...(missingSec.length ? { detail: `Empty: ${missingSec.join(", ")}.` } : {}) });

  const weak = expBullets.filter((b) => WEAK_START.test(b.trim()) || !/^[A-Z]/.test(b.trim()));
  items.push({ ok: weak.length === 0, label: "Every bullet opens with a strong verb", ...(weak.length ? { detail: `${weak.length} bullet${weak.length > 1 ? "s" : ""} start weakly: "${weak[0]!.slice(0, 50)}..."` } : {}) });

  const firsts = new Map<string, number>();
  for (const b of expBullets) { const w = b.trim().split(/\s+/)[0]?.toLowerCase() ?? ""; firsts.set(w, (firsts.get(w) ?? 0) + 1); }
  const repeated = [...firsts].filter(([, n]) => n > 2).map(([w]) => w);
  items.push({ ok: repeated.length === 0, label: "Opening verbs vary", ...(repeated.length ? { detail: `Repeated more than twice: ${repeated.join(", ")}.` } : {}) });

  const long = bullets.filter((b) => words(b) > 32);
  items.push({ ok: long.length === 0, label: "Bullets are short enough to skim", ...(long.length ? { detail: `${long.length} bullet${long.length > 1 ? "s" : ""} over 32 words.` } : {}) });

  const badDates = [...r.experience.map((x) => x.dates), ...r.education.map((e) => e.dates)].filter((d) => d && !DATE_RANGE.test(d));
  items.push({ ok: badDates.length === 0, label: "Dates use one clear format", ...(badDates.length ? { detail: `Check: ${badDates.join("; ")}. Use "Mon YYYY - Mon YYYY".` } : {}) });

  const text = JSON.stringify({ ...r, flags: [], prep: [], talkingPoints: [] });
  items.push({ ok: !NON_PORTABLE.test(text), label: "No symbols that break parsers" });

  const required = a.keywords.filter((k) => k.required).map((k) => k.term);
  const missingReq = required.filter((t) => !cov.hit.includes(t));
  items.push({ ok: missingReq.length === 0, label: "Required keywords are on the resume", ...(missingReq.length ? { detail: `Missing: ${missingReq.slice(0, 6).join(", ")}.` } : {}) });

  items.push({ ok: cov.score >= 70, label: `Keyword match ${cov.score}%`, ...(cov.score < 70 ? { detail: "Below 70%. Check the gaps list; only add what is true for you." } : {}) });
  items.push({ ok: r.unverifiedNumbers.length === 0, label: "Every number comes from your profile", ...(r.unverifiedNumbers.length ? { detail: `Check: ${r.unverifiedNumbers.join(", ")}.` } : {}) });
  return items;
}
