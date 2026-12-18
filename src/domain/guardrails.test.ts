import { describe, expect, it } from "vitest";
import { DraftSchema } from "./schemas";
import type { Draft } from "./schemas";
import { enforce, unverifiedNumbers } from "./guardrails";
import { STARTER_PROFILE as P } from "./starter";

const draft = (over: Partial<Draft> = {}): Draft =>
  DraftSchema.parse({
    summary: "Engineer who cut cloud costs by 52%.",
    experience: P.experience.map((e) => ({ company: e.company, title: e.title, bullets: e.bullets.slice(0, 2) })),
    ...over,
  });

describe("enforce", () => {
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
    const r = enforce(draft({ summary: "Improved throughput by 73%." }), P);
    expect(r.unverifiedNumbers).toContain("73%");
    expect(r.flags.join(" ")).toContain("73%");
  });

  it("does not flag numbers copied from the profile", () => {
    const r = enforce(draft({ summary: "Cut cost by 52% and latency by 80%, 99.9% availability." }), P);
    expect(r.unverifiedNumbers).toEqual([]);
  });

  it("always takes education and contact from the profile", () => {
    const r = enforce(draft(), P);
    expect(r.education).toEqual(P.education);
    expect(r.contact).toEqual(P.contact);
  });

  it("warns when a never-claim item appears", () => {
    const r = enforce(draft({ summary: "Strong Kubernetes experience." }), { ...P, never: "Kubernetes\nRust" });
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
