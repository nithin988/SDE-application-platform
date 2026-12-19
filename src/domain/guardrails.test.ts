import { describe, expect, it } from "vitest";
import { DraftSchema } from "./schemas";
import type { Draft } from "./schemas";
import { enforce, unverifiedNumbers } from "./guardrails";
import { STARTER_PROFILE as P } from "./starter";

const draft = (over: Partial<Draft> = {}): Draft =>
  DraftSchema.parse({
    experience: P.experience.map((e) => ({ company: e.company, title: e.title, bullets: e.bullets.slice(0, 2) })),
    ...over,
  });

describe("enforce", () => {
  it("has no summary, always has two projects, and prints certifications first under Achievements", () => {
    const r = enforce(draft({ projects: [] }), { ...P, certifications: ["MERN Stack Certification"] });
    expect(r.summary).toBe("");
    expect(r.projects.map((p) => p.name)).toEqual(P.projects.slice(0, 2).map((p) => p.name));
    expect(r.achievements[0]).toBe("MERN Stack Certification");
    expect(r.achievements).toContain(P.achievements[0]);
  });
  it("keeps the model's projects and tops up from the profile only when fewer than two", () => {
    const r = enforce(draft({ projects: [{ name: "DSA Mastery", tech: "Python", bullets: ["Built a site."] }] }), P);
    expect(r.projects.map((p) => p.name)).toEqual(["DSA Mastery", P.projects[0]!.name]);
  });

  it("copies employer, title, location and dates from the profile, whatever the model wrote", () => {
    const d = draft({ experience: [{ company: "Kimaru.ai", title: "Lead Software Development Engineer", bullets: ["Did a thing."] }] });
    d.experience[0]!.company = "Kimaru.ai";
    const r = enforce(d, P);
    expect(r.experience[0]).toMatchObject({ company: "Kimaru.ai", title: "Lead Software Development Engineer", dates: P.experience[0]!.dates, location: "Remote" });
  });

  it("drops roles that do not exist in the profile and says so", () => {
    const d = draft();
    d.experience.push({ company: "Ghost Corp", title: "CTO", bullets: ["Led 200 engineers"] });
    const r = enforce(d, P);
    expect(r.experience.some((x) => x.company === "Ghost Corp")).toBe(false);
    expect(r.flags.join(" ")).toContain("not in your profile");
  });

  it("flags a number that is not in the profile", () => {
    const r = enforce(draft({ experience: [{ company: P.experience[0]!.company, title: P.experience[0]!.title, bullets: ["Improved throughput by 73%."] }] }), P);
    expect(r.unverifiedNumbers).toContain("73%");
    expect(r.flags.join(" ")).toContain("73%");
  });

  it("does not flag numbers copied from the profile", () => {
    const r = enforce(draft({ experience: [{ company: P.experience[0]!.company, title: P.experience[0]!.title, bullets: ["Cut cost by 52% and latency by 80%, 99.9% availability."] }] }), P);
    expect(r.unverifiedNumbers).toEqual([]);
  });

  it("always takes education and contact from the profile", () => {
    const r = enforce(draft(), P);
    expect(r.education).toEqual(P.education);
    expect(r.contact).toEqual(P.contact);
  });

  it("warns when a never-claim item appears", () => {
    const r = enforce(draft({ experience: [{ company: P.experience[0]!.company, title: P.experience[0]!.title, bullets: ["Strong Kubernetes experience."] }] }), { ...P, never: "Kubernetes\nRust" });
    expect(r.flags.join(" ")).toContain("never-claim");
  });

  it("notes roles the model left out", () => {
    const d = draft(); d.experience = d.experience.slice(0, 1);
    expect(enforce(d, P).flags.join(" ")).toContain("Left out");
  });
});

describe("unverifiedNumbers", () => {
  it("ignores trailing punctuation and deduplicates", () => {
    expect(unverifiedNumbers(["Grew 91%. Then 91% again, 52%."], P)).toEqual(["91%"]);
  });
});
