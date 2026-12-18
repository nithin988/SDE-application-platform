import { useCallback, useEffect, useState } from "react";
import type { JobsFeed, Tracked } from "@/domain/schemas";
import { fetchFeed, fetchTracked } from "@/services/jobs/jobsApi";

interface JobsState { feed: JobsFeed | null; tracked: Tracked["tracked"]; error: string | null; loading: boolean }

export function useJobs() {
  const [s, setS] = useState<JobsState>({ feed: null, tracked: [], error: null, loading: true });
  const load = useCallback(async (fresh = false) => {
    setS((p) => ({ ...p, loading: true, error: null }));
    try {
      const [feed, tracked] = await Promise.all([fetchFeed(fresh), fetchTracked(fresh).catch(() => ({ tracked: [] as Tracked["tracked"] }))]);
      setS({ feed, tracked: tracked.tracked, error: null, loading: false });
    } catch (e) { setS((p) => ({ ...p, loading: false, error: e instanceof Error ? e.message : "Could not load openings." })); }
  }, []);
  useEffect(() => { void load(false); }, [load]);
  return { ...s, refresh: () => load(true) };
}
