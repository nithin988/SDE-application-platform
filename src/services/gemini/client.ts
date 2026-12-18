import type { z } from "zod";

export type GeminiErrorCode = "no_key" | "auth" | "model" | "quota" | "network" | "blocked" | "parse" | "http";

export class GeminiError extends Error {
  constructor(public readonly code: GeminiErrorCode, message: string) {
    super(message);
    this.name = "GeminiError";
  }
}

const MESSAGES: Record<number, [GeminiErrorCode, string]> = {
  400: ["http", "Gemini rejected the request. Check the key and model."],
  401: ["auth", "Key not accepted."],
  403: ["auth", "Key not allowed for this model."],
  404: ["model", "Model not found. Check the model name in settings."],
  429: ["quota", "Quota reached on every key. Wait a minute or add another key."],
};

export interface GeminiConfig {
  getKeys: () => string[];
  getModel: () => string;
  fetchImpl?: typeof fetch;
  sleep?: (ms: number) => Promise<void>;
  endpoint?: string;
}

export interface GenerateOptions {
  prompt: string;
  system?: string;
  temperature?: number;
  /** Let Gemini open URLs found in the prompt (plain-text output only). */
  urlContext?: boolean;
  signal?: AbortSignal;
}

export interface GeminiClient {
  generateText(o: GenerateOptions): Promise<string>;
  generateJson<S extends z.ZodType>(schema: S, o: GenerateOptions): Promise<z.output<S>>;
}

const ENDPOINT = "https://generativelanguage.googleapis.com/v1beta/models";

/**
 * Thin, dependency-injected client. Responsibilities: key rotation on quota errors,
 * bounded retry with backoff, error taxonomy, and schema-validated JSON. No prompt knowledge lives here.
 */
export function createGeminiClient(cfg: GeminiConfig): GeminiClient {
  const doFetch = cfg.fetchImpl ?? ((...a: Parameters<typeof fetch>) => fetch(...a));
  const sleep = cfg.sleep ?? ((ms: number) => new Promise<void>((r) => setTimeout(r, ms)));
  let cursor = 0;

  async function call(o: GenerateOptions, json: boolean): Promise<string> {
    const keys = cfg.getKeys();
    if (!keys.length) throw new GeminiError("no_key", "Add your Gemini key first (top right).");
    const body: Record<string, unknown> = {
      contents: [{ role: "user", parts: [{ text: o.prompt }] }],
      generationConfig: { temperature: o.temperature ?? 0.3, ...(json && !o.urlContext ? { responseMimeType: "application/json" } : {}) },
      ...(o.system ? { systemInstruction: { parts: [{ text: o.system }] } } : {}),
      ...(o.urlContext ? { tools: [{ url_context: {} }] } : {}),
    };
    const url = `${cfg.endpoint ?? ENDPOINT}/${encodeURIComponent(cfg.getModel())}:generateContent`;
    let last: GeminiError | null = null;

    for (let attempt = 0; attempt < keys.length * 2 + 1; attempt++) {
      const key = keys[cursor % keys.length]!;
      let res: Response;
      try {
        res = await doFetch(url, { method: "POST", headers: { "Content-Type": "application/json", "x-goog-api-key": key }, body: JSON.stringify(body), signal: o.signal });
      } catch (e) {
        if (o.signal?.aborted) throw e;
        last = new GeminiError("network", "Could not reach Gemini. Check your connection.");
        await sleep(800);
        continue;
      }
      if (res.status === 429 || res.status === 503) {
        last = new GeminiError("quota", MESSAGES[429]![1]);
        if (keys.length > 1) cursor = (cursor + 1) % keys.length;
        await sleep(res.status === 503 ? 1800 : 1200 * (attempt + 1));
        continue;
      }
      if (!res.ok) {
        const [code, msg] = MESSAGES[res.status] ?? (["http", `Gemini error ${res.status}.`] as [GeminiErrorCode, string]);
        let detail = "";
        try { detail = ((await res.json()) as { error?: { message?: string } }).error?.message ?? ""; } catch { /* body not JSON */ }
        throw new GeminiError(code, res.status === 404 || !detail ? msg : `${msg} ${detail.slice(0, 140)}`);
      }
      const data = (await res.json()) as { candidates?: { content?: { parts?: { text?: string }[] } }[] };
      const text = (data.candidates?.[0]?.content?.parts ?? []).map((p) => p.text ?? "").join("").trim();
      if (!text) { last = new GeminiError("blocked", "Gemini returned nothing (it may have blocked the content). Try again."); continue; }
      return text;
    }
    throw last ?? new GeminiError("http", "Gemini did not answer.");
  }

  return {
    generateText: (o) => call(o, false),
    async generateJson(schema, o) {
      const text = await call(o, true);
      let raw: unknown;
      try { raw = JSON.parse(text.replace(/^```json\s*|\s*```$/g, "")); }
      catch { throw new GeminiError("parse", "Gemini's answer was not valid JSON. Try again."); }
      const parsed = schema.safeParse(raw);
      if (!parsed.success) throw new GeminiError("parse", "Gemini's answer had the wrong shape. Try again.");
      return parsed.data;
    },
  };
}
