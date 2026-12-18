import { JobsFeedSchema, TrackedSchema } from "@/domain/schemas";
import type { JobsFeed, Tracked } from "@/domain/schemas";

/** Reads the static feed written by scripts/fetch_jobs.py (refreshed daily by CI). */
const url = (file: string) => `${import.meta.env.BASE_URL}data/${file}`;

async function getJson<T>(file: string, parse: (x: unknown) => T, fresh: boolean): Promise<T> {
  const res = await fetch(url(file), { cache: fresh ? "no-store" : "default" });
  if (!res.ok) throw new Error(`Could not load ${file} (${res.status})`);
  return parse(await res.json());
}

export const fetchFeed = (fresh = false): Promise<JobsFeed> => getJson("jobs-nithin.json", (x) => JobsFeedSchema.parse(x), fresh);
export const fetchTracked = (fresh = false): Promise<Tracked> => getJson("companies.json", (x) => TrackedSchema.parse(x), fresh);
