import { describe, expect, it, vi } from "vitest";
import { z } from "zod";
import { GeminiError, createGeminiClient, pickModel } from "./client";

const ok = (text: string) => new Response(JSON.stringify({ candidates: [{ content: { parts: [{ text }] } }] }), { status: 200 });
const status = (s: number, message = "") => new Response(JSON.stringify({ error: { message } }), { status: s });
const make = (responses: (Response | Error)[], keys = ["k1"]) => {
  const calls: { key: string | undefined }[] = [];
  const fetchImpl = vi.fn(async (_u: RequestInfo | URL, init?: RequestInit) => {
    calls.push({ key: (init?.headers as Record<string, string>)["x-goog-api-key"] });
    const r = responses.shift(); if (!r) throw new Error("no more responses"); if (r instanceof Error) throw r; return r;
  }) as unknown as typeof fetch;
  return { calls, client: createGeminiClient({ getKeys: () => keys, getModel: () => "m", fetchImpl, sleep: async () => {} }) };
};

describe("GeminiClient", () => {
  it("fails fast with no_key when no key is configured", async () => {
    const { client } = make([], []);
    await expect(client.generateText({ prompt: "x" })).rejects.toMatchObject({ code: "no_key" });
  });

  it("returns text and sends the key in a header, not the URL", async () => {
    const { client, calls } = make([ok("hello")]);
    expect(await client.generateText({ prompt: "x" })).toBe("hello");
    expect(calls[0]!.key).toBe("k1");
  });

  it("rotates to the next key when one hits its quota", async () => {
    const { client, calls } = make([status(429), ok("fine")], ["a", "b"]);
    expect(await client.generateText({ prompt: "x" })).toBe("fine");
    expect(calls.map((c) => c.key)).toEqual(["a", "b"]);
  });

  it("gives up with a quota error after bounded retries", async () => {
    const { client } = make(Array.from({ length: 9 }, () => status(429)));
    await expect(client.generateText({ prompt: "x" })).rejects.toMatchObject({ code: "quota" });
  });

  it("maps auth and model errors without retrying", async () => {
    const a = make([status(403, "denied")]);
    await expect(a.client.generateText({ prompt: "x" })).rejects.toMatchObject({ code: "auth" });
    const m = make([status(404)]);
    await expect(m.client.generateText({ prompt: "x" })).rejects.toMatchObject({ code: "model" });
    expect(a.calls).toHaveLength(1);
  });

  it("retries a network failure and then succeeds", async () => {
    const { client } = make([new TypeError("offline"), ok("back")]);
    expect(await client.generateText({ prompt: "x" })).toBe("back");
  });

  it("parses fenced JSON and validates it against the schema", async () => {
    const { client } = make([ok('```json\n{"n": 3}\n```')]);
    expect(await client.generateJson(z.object({ n: z.number() }), { prompt: "x" })).toEqual({ n: 3 });
  });

  it("raises a parse error for invalid JSON or the wrong shape", async () => {
    const bad = make([ok("not json")]);
    await expect(bad.client.generateJson(z.object({ n: z.number() }), { prompt: "x" })).rejects.toBeInstanceOf(GeminiError);
    const wrong = make([ok('{"n":"three"}')]);
    await expect(wrong.client.generateJson(z.object({ n: z.number() }), { prompt: "x" })).rejects.toMatchObject({ code: "parse" });
  });
});

const M = (name: string, methods = ["generateContent"]) => ({ name: `models/${name}`, supportedGenerationMethods: methods });
const listing = (...n: string[]) => new Response(JSON.stringify({ models: n.map((x) => M(x)) }), { status: 200 });

describe("pickModel", () => {
  it("prefers the newest stable flash model and skips non-text or lite models", () => {
    expect(pickModel([M("gemini-3.5-pro"), M("gemini-3.5-flash"), M("gemini-3.8-flash-preview"), M("gemini-3.5-flash-lite"), M("gemini-3.5-flash-image"), M("text-embedding-004"), { name: "models/gemini-9-flash", supportedGenerationMethods: ["embedContent"] }])).toBe("gemini-3.5-flash");
  });
  it("returns null when nothing usable is offered", () => { expect(pickModel([M("gemma-3"), M("gemini-embedding-001")])).toBeNull(); });
});

describe("model discovery", () => {
  function withCache(responses: Response[]) {
    let model = ""; const urls: string[] = [];
    const fetchImpl = vi.fn(async (u: RequestInfo | URL) => { urls.push(String(u)); return responses.shift()!; }) as unknown as typeof fetch;
    const client = createGeminiClient({ getKeys: () => ["k"], getModel: () => model, setModel: (m) => { model = m; }, fetchImpl, sleep: async () => {} });
    return { client, urls, get model() { return model; }, set model(v: string) { model = v; } };
  }
  it("finds and caches a model on first use", async () => {
    const t = withCache([listing("gemini-3.5-flash"), ok("hi"), ok("again")]);
    expect(await t.client.generateText({ prompt: "x" })).toBe("hi");
    expect(t.model).toBe("gemini-3.5-flash");
    expect(t.urls[1]).toContain("gemini-3.5-flash:generateContent");
    await t.client.generateText({ prompt: "y" });
    expect(t.urls).toHaveLength(3); // no second listing
  });
  it("re-discovers once when a cached model has been retired", async () => {
    const t = withCache([status(404), listing("gemini-4-flash"), ok("works")]);
    t.model = "gemini-old-flash";
    expect(await t.client.generateText({ prompt: "x" })).toBe("works");
    expect(t.model).toBe("gemini-4-flash");
  });
  it("reports a bad key from the listing as an auth problem", async () => {
    const t = withCache([status(400, "API key not valid")]);
    await expect(t.client.generateText({ prompt: "x" })).rejects.toBeInstanceOf(GeminiError);
  });
});
