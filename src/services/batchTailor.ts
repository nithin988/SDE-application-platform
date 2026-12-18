import type { Job } from "@/domain/schemas";
import { apiKeys, appliedStore, profileStore, resultsStore, saveResult } from "@/state/stores";
import { tailorService } from "./container";

let running = false;

export function canTailor(): boolean {
  const p = profileStore.get();
  return apiKeys().length > 0 && !!p.contact.name && p.experience.length + p.projects.length > 0;
}

/** Listed jobs that have a scanned description but no tailored resume yet (applied ones are skipped). */
export function pendingJobs(jobs: Job[]): Job[] {
  const results = resultsStore.get(), applied = appliedStore.get();
  return jobs.filter((j) => j.description && !results[j.id] && !applied[j.id]);
}

export interface BatchOutcome { done: number; error?: string }

/** Tailors pending jobs one after another. Stops at the first error (usually a quota) so it never loops. */
export async function tailorBatch(jobs: Job[], onProgress: (done: number, total: number) => void, limit = 12): Promise<BatchOutcome> {
  if (running || !canTailor()) return { done: 0 };
  running = true;
  const queue = pendingJobs(jobs).slice(0, limit);
  let done = 0;
  try {
    onProgress(0, queue.length);
    for (const j of queue) {
      try {
        saveResult(await tailorService.tailor({ profile: profileStore.get(), key: j.id, company: j.company, role: j.title, url: j.url, jd: j.description, notes: "" }));
      } catch (e) {
        return { done, error: e instanceof Error ? e.message : "Stopped." };
      }
      onProgress(++done, queue.length);
    }
    return { done };
  } finally { running = false; }
}
