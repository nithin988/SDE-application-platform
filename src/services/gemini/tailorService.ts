import { AnalysisSchema, DraftSchema, ProfileSchema } from "@/domain/schemas";
import type { Analysis, Profile, Resume, TailorResult } from "@/domain/schemas";
import { enforce } from "@/domain/guardrails";
import { coverage } from "@/domain/coverage";
import type { GeminiClient } from "./client";
import { ANALYZE_SYSTEM, IMPORT_SYSTEM, READ_LINK_PROMPT, TAILOR_SYSTEM, analyzePrompt, importPrompt, tailorPrompt } from "./prompts";

export type TailorStep = "read" | "analyze" | "write" | "check" | "done";

export interface TailorRequest {
  profile: Profile;
  company: string; role: string; url: string; jd: string; notes: string;
  /** Reuse an earlier analysis and previous draft to improve rather than start over. */
  improve?: { previous: TailorResult; fixes: string };
  key: string;
  onStep?: (s: TailorStep) => void;
}

export class UnreadablePostingError extends Error {
  constructor() { super("Could not read that page. Paste the description instead."); this.name = "UnreadablePostingError"; }
}

/**
 * Orchestrates the pipeline: read posting -> analyze -> write -> verify (and one automatic repair
 * if the guardrails find numbers that are not in the profile). Two model calls in the common case.
 */
export function createTailorService(client: GeminiClient) {
  async function readPosting(url: string): Promise<string> {
    const t = await client.generateText({ prompt: READ_LINK_PROMPT(url), urlContext: true, temperature: 0 });
    if (/^UNREADABLE/.test(t) || t.length < 150) throw new UnreadablePostingError();
    return t;
  }

  async function tailor(req: TailorRequest): Promise<TailorResult> {
    const step = req.onStep ?? (() => {});
    let jd = req.jd.trim();
    if (!jd) { step("read"); jd = await readPosting(req.url); }

    let analysis: Analysis;
    if (req.improve) analysis = req.improve.previous.analysis;
    else { step("analyze"); analysis = await client.generateJson(AnalysisSchema, { system: ANALYZE_SYSTEM, prompt: analyzePrompt(jd, req.company, req.role), temperature: 0.1 }); }

    step("write");
    const base = { profile: req.profile, analysis, company: req.company, role: req.role, notes: req.notes };
    let resume: Resume = enforce(
      await client.generateJson(DraftSchema, { system: TAILOR_SYSTEM, prompt: tailorPrompt({ ...base, ...(req.improve ? { previous: req.improve.previous.resume, fixes: req.improve.fixes } : {}) }) }),
      req.profile,
    );

    step("check");
    if (resume.unverifiedNumbers.length) {
      resume = enforce(
        await client.generateJson(DraftSchema, { system: TAILOR_SYSTEM, prompt: tailorPrompt({ ...base, previous: resume, fixes: `These numbers are not in the profile, remove or correct them: ${resume.unverifiedNumbers.join(", ")}` }) }),
        req.profile,
      );
    }
    let cov = coverage(analysis, resume, req.profile);
    // Keywords the profile supports but the draft left off: one more pass to work them in, kept only if it scores higher.
    if (!req.improve && cov.omitted.length) {
      const retry = enforce(
        await client.generateJson(DraftSchema, { system: TAILOR_SYSTEM, prompt: tailorPrompt({ ...base, previous: resume, fixes: `Work these in where your profile truthfully supports them, never invent: ${cov.omitted.join(", ")}` }) }),
        req.profile,
      );
      const better = coverage(analysis, retry, req.profile);
      if (better.score >= cov.score && retry.unverifiedNumbers.length <= resume.unverifiedNumbers.length) { resume = retry; cov = better; }
    }
    step("done");
    return { key: req.key, at: Date.now(), company: req.company, role: req.role, url: req.url, jd, notes: req.notes, analysis, resume, coverage: cov };
  }

  async function importProfile(text: string): Promise<Profile> {
    return client.generateJson(ProfileSchema, { system: IMPORT_SYSTEM, prompt: importPrompt(text) });
  }

  return { tailor, importProfile, readPosting };
}
export type TailorService = ReturnType<typeof createTailorService>;
