import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { Said } from "@/components/result/Numbers";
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
    const page = () => renderToStaticMarkup(createElement(Said, { transcript: "So the thing is that habits compound.", words: null, metrics: computeMetrics([], 20), take: null, repId: "x" }));
    expect(page()).toMatch(/data-said-how=""[^>]*>Press /);
    store.set("ethos.said.told", "3");
    expect(page()).not.toContain("Press ");
    expect(page()).toContain("habits");
  });
});
