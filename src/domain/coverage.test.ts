import { describe, expect, it } from "vitest";
import { AnalysisSchema, DraftSchema } from "./schemas";
import { enforce } from "./guardrails";
import { coverage } from "./coverage";
import { STARTER_PROFILE as P } from "./starter";

const analysis = AnalysisSchema.parse({
  keywords: [
    { term: "React", aliases: [], weight: 3 },
    { term: "AWS", aliases: ["Amazon Web Services", "EC2"], weight: 3 },
    { term: "Docker", aliases: [], weight: 2 },
    { term: "Kubernetes", aliases: ["K8s"], weight: 3 },
    { term: "Postman", aliases: [], weight: 1 },
  ],
});

describe("coverage", () => {
  const resume = enforce(
    DraftSchema.parse({
      summary: "Builds React apps on Amazon Web Services.",
      skills: [{ label: "Cloud", items: "AWS, GCP" }],
      experience: P.experience.slice(0, 1).map((e) => ({ company: e.company, title: e.title, bullets: ["Shipped React UI."] })),
    }),
    P,
  );
  const c = coverage(analysis, resume, P);

  it("counts a term as covered when it, or an alias, is on the resume", () => {
    expect(c.hit).toEqual(expect.arrayContaining(["React", "AWS"]));
  });
  it("separates terms the profile has but the resume omitted", () => {
    expect(c.omitted).toEqual(expect.arrayContaining(["Docker", "Postman"]));
  });
  it("reports terms missing from the profile as real gaps", () => {
    expect(c.gaps).toEqual(["Kubernetes"]);
  });
  it("weights the score: (3+3)/(3+3+2+3+1) = 50", () => {
    expect(c.score).toBe(50);
  });
  it("does not match substrings (java vs javascript)", () => {
    const a = AnalysisSchema.parse({ keywords: [{ term: "Java", aliases: [], weight: 1 }] });
    const r = enforce(DraftSchema.parse({ skills: [{ label: "L", items: "JavaScript" }] }), { ...P, skills: [{ label: "L", items: "JavaScript" }], experience: [] });
    expect(coverage(a, r, { ...P, skills: [{ label: "L", items: "JavaScript" }], experience: [], projects: [], achievements: [], summary: "", facts: "", stretch: "" }).hit).toEqual([]);
  });
  it("is 0 for an analysis with no keywords instead of NaN", () => {
    expect(coverage(AnalysisSchema.parse({}), resume, P).score).toBe(0);
  });
});
