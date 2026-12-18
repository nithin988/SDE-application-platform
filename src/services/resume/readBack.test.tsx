import { describe, expect, it } from "vitest";
import { render } from "@testing-library/react";
import { DraftSchema } from "@/domain/schemas";
import { enforce } from "@/domain/guardrails";
import { STARTER_PROFILE as P } from "@/domain/starter";
import { Paper } from "@/ui/tailor/Paper";
import { readBack } from "./readBack";

const resume = enforce(DraftSchema.parse({
  summary: "Original summary.", skills: P.skills.slice(0, 2),
  experience: P.experience.map((e) => ({ company: e.company, title: e.title, bullets: e.bullets.slice(0, 2) })),
  projects: P.projects.slice(0, 1).map((p) => ({ name: p.name, tech: p.tech, bullets: p.bullets.slice(0, 1) })),
}), P);

describe("readBack", () => {
  it("round-trips an untouched sheet", () => {
    const { container } = render(<Paper resume={resume} editable={false} onFit={() => {}} />);
    const out = readBack(container.querySelector(".paper")!, resume);
    expect(out.summary).toBe(resume.summary);
    expect(out.experience.map((x) => x.bullets)).toEqual(resume.experience.map((x) => x.bullets));
    expect(out.skills).toEqual(resume.skills);
  });

  it("picks up hand edits but never touches titles or dates", () => {
    const { container } = render(<Paper resume={resume} editable onFit={() => {}} />);
    const paper = container.querySelector<HTMLElement>(".paper")!;
    paper.querySelector("li")!.textContent = "Edited by hand.";
    paper.querySelector("h2 + p")!.textContent = "New summary.";
    const out = readBack(paper, resume);
    expect(out.experience[0]!.bullets[0]).toBe("Edited by hand.");
    expect(out.summary).toBe("New summary.");
    expect(out.experience[0]!.title).toBe(resume.experience[0]!.title);
    expect(out.experience[0]!.dates).toBe(resume.experience[0]!.dates);
  });
});
