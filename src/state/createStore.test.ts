import { beforeEach, describe, expect, it, vi } from "vitest";
import { z } from "zod";
import { createStore } from "./createStore";

const schema = z.object({ n: z.number().default(0) });
beforeEach(() => localStorage.clear());

describe("createStore", () => {
  it("returns the fallback when nothing is stored", () => {
    expect(createStore("a", schema, () => ({ n: 1 })).get()).toEqual({ n: 1 });
  });
  it("persists writes and reloads them", () => {
    const s = createStore("b", schema, () => ({ n: 0 })); s.set({ n: 5 });
    expect(createStore("b", schema, () => ({ n: 0 })).get()).toEqual({ n: 5 });
  });
  it("falls back instead of crashing on corrupt or wrong-shaped data", () => {
    localStorage.setItem("sde.c", "{not json"); expect(createStore("c", schema, () => ({ n: 9 })).get()).toEqual({ n: 9 });
    localStorage.setItem("sde.d", JSON.stringify({ n: "x" })); expect(createStore("d", schema, () => ({ n: 9 })).get()).toEqual({ n: 9 });
  });
  it("supports updater functions and notifies subscribers", () => {
    const s = createStore("e", schema, () => ({ n: 1 })); const fn = vi.fn(); const off = s.subscribe(fn);
    s.set((p) => ({ n: p.n + 1 })); expect(s.get().n).toBe(2); expect(fn).toHaveBeenCalledTimes(1);
    off(); s.set({ n: 3 }); expect(fn).toHaveBeenCalledTimes(1);
  });
});
