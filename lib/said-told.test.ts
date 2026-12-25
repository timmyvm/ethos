import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { RepResult } from "@/components/RepResult";
import type { TakeAudio } from "@/components/TakeAudio";
import { computeMetrics } from "./metrics";

const store = new Map<string, string>();
const phone = { getItem: (k: string) => store.get(k) ?? null, setItem: (k: string, v: string) => void store.set(k, v) };
/** The module as an open of the app has it: what it has counted this visit is gone with the last one. */
const opened = async () => { vi.resetModules(); return import("./said-told"); };
beforeEach(() => { store.clear(); vi.stubGlobal("localStorage", phone); });
afterEach(() => vi.unstubAllGlobals());

describe("how their words work is said three times, and then never again", () => {
  it("over the first three they open, whichever visit that is", async () => {
    let { saysHow, saidHow } = await opened();
    for (const id of ["a", "b"]) { expect(saysHow(id)).toBe(true); saidHow(id); }
    ({ saysHow, saidHow } = await opened());
    expect(saysHow("c")).toBe(true); saidHow("c");
    expect(saysHow("d")).toBe(false);
    expect((await opened()).saysHow("a")).toBe(false);
  });
  it("counts one once, however often they go back to it, and does not take the line away from under them", async () => {
    const { saysHow, saidHow } = await opened();
    for (const id of ["a", "a", "a", "a", "b", "c"]) saidHow(id);
    expect(store.get("ethos.said.told")).toBe("3");
    expect([saysHow("c"), saysHow("d")]).toEqual([true, false]);
  });
  it("is said where the phone keeps nothing", async () => {
    vi.stubGlobal("localStorage", { getItem() { throw new Error("no"); }, setItem() { throw new Error("no"); } });
    const { saysHow, saidHow } = await opened();
    for (const id of ["a", "b", "c", "d"]) { saidHow(id); expect(saysHow(id)).toBe(true); }
  });
  it("stands over the words, and where it is over they start where it stood", () => {
    const words = "So the thing is that habits compound.".split(" ").map((word, i) => ({ word, start: i * 0.4, end: i * 0.4 + 0.3 }));
    const take: TakeAudio = { element: null, ref: { current: null }, playable: true, failed: false, retry: () => {}, span: null, play: () => {}, pause: () => {} };
    const result = { transcript: "So the thing is that habits compound.", words, repId: "x", metrics: computeMetrics(words, 20), tier1: { pause: 50, fillers: 50, pace: 50, range: 50 }, anchors: { hedgeCount: 0, restartCount: 0 }, coach: null, ethosIndex: null, scorable: false };
    const page = () => renderToStaticMarkup(createElement(RepResult, { result, take }));
    expect(page()).toMatch(/data-said-how=""[^>]*>Press any word to hear it\./);
    store.set("ethos.said.told", "3");
    expect(page()).not.toContain("Press any");
    expect(page()).toContain("habits");
  });
});
