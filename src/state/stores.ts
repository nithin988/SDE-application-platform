import { z } from "zod";
import { ProfileSchema, TailorResultSchema, emptyProfile } from "@/domain/schemas";
import { createStore } from "./createStore";

export const profileStore = createStore("profile", ProfileSchema, emptyProfile);

// ---------- Gemini settings ----------
export const SettingsSchema = z.object({
  /** One key per line (or comma separated). More than one enables rotation when a key hits its quota. */
  keys: z.string().default(""),
  /** Discovered from the key at first use; never typed by hand. */
  model: z.string().default(""),
  /** Tailor new openings in the background as soon as the list loads. */
  auto: z.boolean().default(true),
});
export const settingsStore = createStore("settings", SettingsSchema, () => SettingsSchema.parse({}));
export const apiKeys = () => settingsStore.get().keys.split(/[\s,]+/).filter(Boolean);

// ---------- tailored resumes, keyed by job id or "ext:<time>" ----------
const MAX_RESULTS = 80;
export const resultsStore = createStore("results", z.record(z.string(), TailorResultSchema), () => ({}));
export function saveResult(r: z.output<typeof TailorResultSchema>) {
  resultsStore.set((prev) => {
    const next = { ...prev, [r.key]: r };
    const keep = Object.values(next).sort((a, b) => b.at - a.at).slice(0, MAX_RESULTS).map((x) => x.key);
    return Object.fromEntries(keep.map((k) => [k, next[k]!]));
  });
}
export function deleteResult(key: string) { resultsStore.set((prev) => { const n = { ...prev }; delete n[key]; return n; }); }

// ---------- lightweight tracking ----------
export const appliedStore = createStore("applied", z.record(z.string(), z.string()), () => ({}));
export const pinsStore = createStore("pins", z.array(z.string()), () => []);
export const visitsStore = createStore("visits", z.record(z.string(), z.string()), () => ({}));
export const customCompaniesStore = createStore("customCompanies", z.array(z.object({ name: z.string(), url: z.string(), cat: z.string() })), () => []);
