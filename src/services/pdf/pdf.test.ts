import { describe, expect, it } from "vitest";
import { DraftSchema } from "@/domain/schemas";
import { enforce } from "@/domain/guardrails";
import { STARTER_PROFILE as P } from "@/domain/starter";
import { buildPdf, pdfFileName, toPdfText } from "./pdf";

const resume = enforce(
  DraftSchema.parse({
    summary: "Software Development Engineer with React, TypeScript and AWS experience.",
    skills: P.skills,
    experience: P.experience.map((e) => ({ company: e.company, title: e.title, bullets: e.bullets })),
    projects: P.projects.map((p) => ({ name: p.name, tech: p.tech, bullets: p.bullets })),
  }),
  { ...P, contact: { ...P.contact, email: "a@example.com", phone: "+91 00000 00000" } },
);

describe("buildPdf", () => {
  it("fits a full resume on one A4 page by shrinking the font", async () => {
    const out = await buildPdf(resume);
    expect(out.pages).toBe(1);
    expect(out.fitsOnePage).toBe(true);
    expect(out.fontSize).toBeGreaterThanOrEqual(8.5);
  });

  it("flags a resume that cannot fit even at the minimum size", async () => {
    const huge = { ...resume, achievements: Array.from({ length: 80 }, (_, i) => `Achievement number ${i} with several extra words to take up room on the page`) };
    expect((await buildPdf(huge)).fitsOnePage).toBe(false);
  });

  it("writes real selectable text", async () => {
    const out = await buildPdf(resume);
    const raw = out.doc.output("arraybuffer");
    expect(raw.byteLength).toBeGreaterThan(2000);
  });
});

describe("helpers", () => {
  it("strips characters the built-in fonts cannot draw", () => {
    expect(toPdfText("Built \u2192 shipped \u2013 done \u{1F680}")).toBe("Built -> shipped \u2013 done ");
  });
  it("builds a safe file name", () => {
    expect(pdfFileName(resume, "Stripe, Inc.")).toBe("A_Nithin_Resume_Stripe_Inc_.pdf");
  });
});
