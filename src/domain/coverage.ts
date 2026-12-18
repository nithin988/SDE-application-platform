import type { Analysis, Coverage, Profile, Resume } from "./schemas";

/** Deterministic keyword coverage. We do not ask the model to grade itself. */

const norm = (s: string) => " " + s.toLowerCase().replace(/[^a-z0-9+#./ ]+/g, " ").replace(/\s+/g, " ") + " ";
const contains = (hay: string, term: string) => {
  const t = norm(term).trim();
  return !!t && (hay.includes(` ${t} `) || hay.includes(` ${t}s `));
};

export function resumeText(r: Resume): string {
  return [
    r.summary,
    r.skills.map((s) => `${s.label} ${s.items}`).join(" "),
    r.experience.map((x) => `${x.title} ${x.bullets.join(" ")}`).join(" "),
    r.projects.map((p) => `${p.name} ${p.tech} ${p.bullets.join(" ")}`).join(" "),
    r.achievements.join(" "),
  ].join(" ");
}

export function coverage(analysis: Analysis, resume: Resume, profile: Profile): Coverage {
  const onResume = norm(resumeText(resume));
  const inProfile = norm(JSON.stringify(profile));
  let got = 0, total = 0;
  const hit: string[] = [], omitted: string[] = [], gaps: string[] = [];
  for (const k of analysis.keywords) {
    const forms = [k.term, ...k.aliases].filter(Boolean);
    total += k.weight;
    if (forms.some((f) => contains(onResume, f))) { got += k.weight; hit.push(k.term); }
    else if (forms.some((f) => contains(inProfile, f))) omitted.push(k.term);
    else gaps.push(k.term);
  }
  return { score: total ? Math.round((100 * got) / total) : 0, hit, omitted, gaps };
}
