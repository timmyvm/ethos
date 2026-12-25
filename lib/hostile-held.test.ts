import { readFileSync } from "node:fs";
import { afterEach, describe, expect, it, vi } from "vitest";
import type { HostileVerdict } from "./hostile";
import { holdJudged, lastJudged, letGoJudged, type Judged } from "./hostile-held";

const one = { score: 74, citedMoment: "“it” held", improve: "Say it once more." };
const verdict: HostileVerdict = { held: one, answered: one, composed: one, coachLine: "You held it." };
const judged = (who: string | null): Judged => ({
  who, side: "for", verdict, past: 61, bank: null, prompt: { id: "zoos", claim: "Zoos should exist" },
  round: { said: [{ transcript: "a", seconds: 40, levels: [], url: "blob:a" }, { transcript: "b", seconds: 30, levels: [], url: "blob:b" }], asked: [], numbers: [] },
});

describe("the last round he judged", () => {
  afterEach(() => { vi.restoreAllMocks(); letGoJudged(); });

  it("is there for whoever it was, however they left it, and for nobody else", () => {
    holdJudged(judged("ana"));
    expect(lastJudged("ana")?.verdict).toBe(verdict);
    /* read again now it would have this one in it, and no best is past itself */
    expect(lastJudged("ana")?.past).toBe(61);
    expect(lastJudged("ben")).toBeNull();
    expect(lastJudged(null)).toBeNull();
  });

  it("goes with another claim, and its recordings with it", () => {
    const gone = vi.spyOn(URL, "revokeObjectURL").mockImplementation(() => {});
    holdJudged(judged("ana"));
    letGoJudged();
    expect(lastJudged("ana")).toBeNull();
    expect(gone.mock.calls.map(([url]) => url)).toEqual(["blob:a", "blob:b"]);
  });

  /* What is kept about anybody did not change for this: it is a variable, and it is gone when the app is shut. */
  it("is written down nowhere", () => {
    expect(readFileSync("lib/hostile-held.ts", "utf8")).not.toMatch(/localStorage|sessionStorage|indexedDB|phoneStore|tabStore|fetch\(/);
  });
});
