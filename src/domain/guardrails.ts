import type { Draft, Profile, Resume } from "./schemas";

/**
 * The model proposes; this function decides. Everything that must be true of a resume
 * (employers, titles, dates, education, no invented numbers) is enforced here in plain code,
 * never delegated to the prompt. Pure and fully unit-tested.
 */

const NUMBER = /\d[\d,.]*\+?%?/g;
const trimNum = (n: string) => n.replace(/[+.,]+$/, "").toLowerCase();

/** Numbers appearing in `texts` that do not occur anywhere in the profile's own text. */
export function unverifiedNumbers(texts: string[], profile: Profile): string[] {
  const source = JSON.stringify(profile).toLowerCase();
  const found = texts.join(" \n ").match(NUMBER) ?? [];
  return [...new Set(found.filter((n) => !source.includes(trimNum(n))))];
}

const splitList = (s: string) => s.split(/[\n,;]+/).map((x) => x.trim().toLowerCase()).filter((x) => x.length > 1);

export function enforce(draft: Draft, profile: Profile): Resume {
  const flags: string[] = [];

  // 1. Roles: identity fields always come from the profile, never from the model.
  const experience = draft.experience.flatMap((x) => {
    const m =
      profile.experience.find((e) => e.company === x.company && e.title === x.title) ??
      profile.experience.find((e) => e.title === x.title) ??
      profile.experience.find((e) => e.company === x.company);
    if (!m) {
      flags.push(`Dropped a role that is not in your profile: ${x.title || "unknown"}.`);
      return [];
    }
    return [{ company: m.company, title: m.title, location: m.location, dates: m.dates, bullets: x.bullets.map((b) => b.trim()).filter(Boolean) }];
  });
  for (const e of profile.experience) {
    if (!experience.some((x) => x.company === e.company && x.title === e.title)) {
      flags.push(`Left out ${e.title}, ${e.company}. Add it back if the job needs it.`);
    }
  }

  // 2. Projects are never left out: if the model returns fewer than two, fill from the profile (up to two in total).
  const projects = draft.projects.map((p) => ({ name: p.name, tech: p.tech, bullets: p.bullets.filter(Boolean) })).filter((p) => p.name);
  const want = Math.min(2, projects.length + profile.projects.filter((p) => !projects.some((d) => d.name === p.name)).length);
  for (const p of profile.projects) {
    if (projects.length >= want) break;
    if (!projects.some((d) => d.name === p.name)) projects.push({ name: p.name, tech: p.tech, bullets: p.bullets.slice(0, 2) });
  }

  // 3. Certifications are printed under Achievements, always, first.
  const baseAch = draft.achievements.length ? draft.achievements : profile.achievements;
  const achievements = [...new Set([...profile.certifications, ...baseAch].map((a) => a.trim()).filter(Boolean))];

  // 4. Numbers: any figure not present in the profile is flagged.
  const bad = unverifiedNumbers([...experience.flatMap((x) => x.bullets), ...projects.flatMap((p) => p.bullets)], profile);
  if (bad.length) flags.push(`Numbers not found in your profile: ${bad.join(", ")}. Check or remove before sending.`);

  const resume: Resume = {
    contact: profile.contact, summary: "", skills: draft.skills, experience, projects,
    education: profile.education, achievements, certifications: [], prep: draft.prep, talkingPoints: draft.talking_points,
    flags, unverifiedNumbers: bad,
  };

  // 5. Never-claim list.
  const body = JSON.stringify({ ...resume, flags: [] }).toLowerCase();
  for (const n of splitList(profile.never)) if (body.includes(n)) flags.push(`Mentions "${n}", which is on your never-claim list.`);

  return resume;
}
