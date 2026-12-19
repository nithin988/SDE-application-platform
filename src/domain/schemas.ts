import { z } from "zod";

/**
 * Single source of truth for every shape that crosses a trust boundary:
 * localStorage, the jobs feed, user-imported JSON and (most importantly) model output.
 * Types are inferred from these schemas so runtime validation and compile-time types cannot drift.
 */

const text = z.string().default("");
const list = <T extends z.ZodType>(item: T) => z.array(item).default([]);

export const ContactSchema = z.object({
  name: text, phone: text, email: text, linkedin: text, github: text, portfolio: text, location: text,
});
export const SkillGroupSchema = z.object({ label: text, items: text });
export const ExperienceSchema = z.object({
  company: text, title: text, location: text, dates: text, bullets: list(z.string()),
});
export const ProjectSchema = z.object({ name: text, tech: text, link: text, bullets: list(z.string()) });
export const EducationSchema = z.object({ school: text, degree: text, dates: text });

export const ProfileSchema = z.object({
  contact: ContactSchema.default(() => ContactSchema.parse({})),
  summary: text,
  skills: list(SkillGroupSchema),
  experience: list(ExperienceSchema),
  projects: list(ProjectSchema),
  education: list(EducationSchema),
  achievements: list(z.string()),
  certifications: list(z.string()),
  /** Words for how the candidate works (ownership, ...). The tailor may use them where real work backs them up. */
  personality: text,
  /** Skills the candidate has touched; the tailor may list them when a posting asks, and must flag them. */
  stretch: text,
  /** Skills the candidate does not have; must never appear on a resume. */
  never: text,
  /** Master notes: anything verified that is not in the sections above (full resume text, project write-ups, numbers). */
  facts: text,
});

// ---------- jobs feed (written by scripts/fetch_jobs.py) ----------
export const JobSchema = z.object({
  id: z.string(), company: z.string(), title: z.string(), location: z.string().default(""),
  url: z.string(), first_seen: z.string().default(""), is_new: z.boolean().default(false),
  description: z.string().default(""),
});
export const JobsFeedSchema = z.object({
  label: z.string().default(""), generated_at: z.string(), total: z.number().default(0),
  new_today: z.number().default(0), errors: list(z.string()), jobs: list(JobSchema),
});
export const TrackedSchema = z.object({
  generated_at: z.string().optional(),
  tracked: list(z.object({ name: z.string(), url: z.string() })),
});

// ---------- model output (never trusted: parsed, then checked against the profile) ----------
export const KeywordSchema = z.object({
  term: z.string(), aliases: list(z.string()),
  weight: z.coerce.number().min(1).max(3).catch(1), required: z.boolean().catch(false),
});
export const AnalysisSchema = z.object({
  role_title: text, seniority: text, domain: text, must_have: list(z.string()), nice_to_have: list(z.string()),
  keywords: list(KeywordSchema), themes: list(z.string()), phrases: list(z.string()),
  /** What the day-to-day work mostly is: frontend, backend, fullstack, devops, data, mobile or general. */
  focus: text,
  /** Working-style qualities the posting values (ownership, collaboration...). */
  traits: list(z.string()),
});
export const DraftSchema = z.object({
  summary: text,
  skills: list(SkillGroupSchema),
  experience: list(z.object({ company: text, title: text, bullets: list(z.string()) })),
  projects: list(z.object({ name: text, tech: text, bullets: list(z.string()) })),
  achievements: list(z.string()),
  prep: list(z.string()),
  talking_points: list(z.string()),
});

// ---------- the checked resume + what we store ----------
export const ResumeSchema = z.object({
  contact: ContactSchema,
  summary: text,
  skills: list(SkillGroupSchema),
  experience: list(ExperienceSchema),
  projects: list(z.object({ name: text, tech: text, bullets: list(z.string()) })),
  education: list(EducationSchema),
  achievements: list(z.string()),
  certifications: list(z.string()),
  prep: list(z.string()),
  talkingPoints: list(z.string()),
  /** Human-readable warnings produced by the guardrails. */
  flags: list(z.string()),
  /** Numbers in the resume that do not occur anywhere in the profile. */
  unverifiedNumbers: list(z.string()),
});
export const CoverageSchema = z.object({
  score: z.number(), hit: list(z.string()), omitted: list(z.string()), gaps: list(z.string()),
});
export const TailorResultSchema = z.object({
  key: z.string(), at: z.number(), company: text, role: text, url: text, jd: text, notes: text,
  analysis: AnalysisSchema, resume: ResumeSchema, coverage: CoverageSchema,
});

export type Contact = z.infer<typeof ContactSchema>;
export type SkillGroup = z.infer<typeof SkillGroupSchema>;
export type Experience = z.infer<typeof ExperienceSchema>;
export type Project = z.infer<typeof ProjectSchema>;
export type Education = z.infer<typeof EducationSchema>;
export type Profile = z.infer<typeof ProfileSchema>;
export type Job = z.infer<typeof JobSchema>;
export type JobsFeed = z.infer<typeof JobsFeedSchema>;
export type Tracked = z.infer<typeof TrackedSchema>;
export type Keyword = z.infer<typeof KeywordSchema>;
export type Analysis = z.infer<typeof AnalysisSchema>;
export type Draft = z.infer<typeof DraftSchema>;
export type Resume = z.infer<typeof ResumeSchema>;
export type Coverage = z.infer<typeof CoverageSchema>;
export type TailorResult = z.infer<typeof TailorResultSchema>;

export const emptyProfile = (): Profile => ProfileSchema.parse({});
