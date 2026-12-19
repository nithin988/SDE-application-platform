import { describe, expect, it, vi } from "vitest";
import type { z } from "zod";
import { STARTER_PROFILE as P } from "@/domain/starter";
import type { GeminiClient } from "./client";
import { UnreadablePostingError, createTailorService } from "./tailorService";

const analysis = { role_title: "SDE I", seniority: "entry", domain: "payments", must_have: ["React"], nice_to_have: [], themes: [], phrases: [], keywords: [{ term: "React", aliases: [], weight: 3, required: true }, { term: "Kubernetes", aliases: [], weight: 2, required: false }] };
// `text` becomes the first bullet of the newest role: the resume has no summary, so that is where claims land.
const draft = (text: string) => ({ summary: "", skills: P.skills, experience: P.experience.map((e, i) => ({ company: e.company, title: e.title, bullets: i === 0 ? [text, ...e.bullets.slice(0, 1)] : e.bullets.slice(0, 2) })), projects: [], achievements: [], prep: [], talking_points: [] });

function fakeClient(replies: unknown[], text = "posting text ".repeat(30)) {
  const prompts: string[] = [];
  const client: GeminiClient = {
    generateText: vi.fn(async () => text),
    generateJson: vi.fn(async (schema: z.ZodType, o: { prompt: string }) => { prompts.push(o.prompt); return schema.parse(replies.shift()); }) as unknown as GeminiClient["generateJson"],
  };
  return { client, prompts };
}
const req = { profile: P, company: "Acme", role: "SDE I", url: "", jd: "We need React.", notes: "", key: "k" };

describe("tailor pipeline", () => {
  it("makes exactly two model calls when the draft is clean, and scores coverage locally", async () => {
    const { client } = fakeClient([analysis, draft("Builds React apps.")]);
    const steps: string[] = [];
    const r = await createTailorService(client).tailor({ ...req, onStep: (s) => steps.push(s) });
    expect(client.generateJson).toHaveBeenCalledTimes(2);
    expect(steps).toEqual(["analyze", "write", "check", "done"]);
    expect(r.coverage.hit).toContain("React");
    expect(r.coverage.gaps).toContain("Kubernetes");
    expect(r.coverage.score).toBe(60);
  });

  it("runs one automatic repair pass when the draft contains an unverified number", async () => {
    const { client, prompts } = fakeClient([analysis, draft("Raised conversion by 73%."), draft("Builds React apps.")]);
    const r = await createTailorService(client).tailor(req);
    expect(client.generateJson).toHaveBeenCalledTimes(3);
    expect(prompts[2]).toContain("73%");
    expect(r.resume.unverifiedNumbers).toEqual([]);
  });

  it("reads the posting from the link when no description is given", async () => {
    const { client } = fakeClient([analysis, draft("Builds React apps.")]);
    const r = await createTailorService(client).tailor({ ...req, jd: "", url: "https://example.com/job" });
    expect(client.generateText).toHaveBeenCalledOnce();
    expect(r.jd.length).toBeGreaterThan(150);
  });

  it("asks the user to paste the description when the page cannot be read", async () => {
    const { client } = fakeClient([], "UNREADABLE");
    await expect(createTailorService(client).tailor({ ...req, jd: "", url: "https://x.test" })).rejects.toBeInstanceOf(UnreadablePostingError);
  });

  it("improve reuses the earlier analysis and skips the analyze call", async () => {
    const first = fakeClient([analysis, draft("Builds React apps.")]);
    const svc = createTailorService(first.client);
    const prev = await svc.tailor(req);
    const second = fakeClient([draft("Builds React apps with Docker.")]);
    await createTailorService(second.client).tailor({ ...req, improve: { previous: prev, fixes: "add Docker" } });
    expect(second.client.generateJson).toHaveBeenCalledTimes(1);
    expect(second.prompts[0]).toContain("add Docker");
  });

  it("runs one extra pass to add keywords the profile supports but the draft left off, and keeps the better draft", async () => {
    const a = { ...analysis, keywords: [{ term: "Firestore", aliases: [], weight: 3, required: true }] };
    const bare = { ...draft("Builds apps."), skills: [] };
    const { client, prompts } = fakeClient([a, bare, draft("Built apps on Firestore.")]);
    const r = await createTailorService(client).tailor(req);
    expect(client.generateJson).toHaveBeenCalledTimes(3);
    expect(prompts[2]).toContain("Firestore");
    expect(r.coverage.hit).toContain("Firestore");
  });

  it("keeps the first draft if the extra pass scores lower", async () => {
    const a = { ...analysis, keywords: [{ term: "Firestore", aliases: [], weight: 3, required: true }, { term: "Postman", aliases: [], weight: 1, required: false }] };
    const first = { ...draft("Used Postman for API tests."), skills: [] };
    const worse = { ...draft("Did work."), skills: [], experience: P.experience.map((e) => ({ company: e.company, title: e.title, bullets: ["Did work."] })) };
    const { client } = fakeClient([a, first, worse]);
    const r = await createTailorService(client).tailor(req);
    expect(r.coverage.hit).toContain("Postman");
  });
});
