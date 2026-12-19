import { describe, expect, it } from "vitest";
import { AnalysisSchema, DraftSchema } from "./schemas";
import type { Profile } from "./schemas";
import { enforce } from "./guardrails";
import { coverage } from "./coverage";
import { atsReport } from "./ats";
import { STARTER_PROFILE as S } from "./starter";

const P: Profile = { ...S, contact: { ...S.contact, name: "A Nithin", email: "a@b.co", phone: "+91 90000 00000" } };
const analysis = AnalysisSchema.parse({ keywords: [{ term: "Node.js", weight: 3, required: true }, { term: "Rust", weight: 2, required: true }] });
const build = (bullets: string[], profile: Profile = P) => {
  const r = enforce(DraftSchema.parse({ skills: P.skills, experience: [{ company: P.experience[0]!.company, title: P.experience[0]!.title, bullets }] }), profile);
  return atsReport(r, coverage(analysis, r, profile), analysis);
};
const find = (items: ReturnType<typeof build>, text: string) => items.find((i) => i.label.startsWith(text))!;

describe("atsReport", () => {
  it("passes a clean resume on the structural checks", () => {
    const items = build(["Built a typed API layer.", "Reduced cloud cost by 52% with Docker.", "Migrated a codebase to TypeScript."]);
    for (const l of ["Contact details", "Standard sections", "Every bullet opens", "Opening verbs vary", "Bullets are short", "Dates use one", "No symbols", "Every number"]) expect(find(items, l).ok, l).toBe(true);
  });
  it("flags weak openers, repeated verbs, long bullets and missing contact", () => {
    const long = "Built " + "very ".repeat(34) + "large systems.";
    const items = build(["Responsible for the API layer.", "Built one.", "Built two.", "Built three.", long], { ...P, contact: { ...P.contact, phone: "" } });
    expect(find(items, "Every bullet opens").ok).toBe(false);
    expect(find(items, "Opening verbs").detail).toContain("built");
    expect(find(items, "Bullets are short").ok).toBe(false);
    expect(find(items, "Contact details").detail).toContain("phone");
  });
  it("reports missing required keywords and odd date formats", () => {
    const items = build(["Built services."], { ...P, experience: P.experience.map((e) => ({ ...e, dates: "2025 to now" })) });
    expect(find(items, "Required keywords").detail).toContain("Rust");
    expect(find(items, "Dates use one").ok).toBe(false);
  });
});
