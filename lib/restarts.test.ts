import { describe, expect, it } from "vitest";
import { computeMetrics, detectRepairs, type Word } from "./metrics";
import { restartsSaid } from "./result-words";
import { RESTART_RULES, heardRestarts, restartRulesOf, restartsOf } from "./restarts";

const said = (text: string) => { let s = 0; return text.split(" ").flatMap((w) => { const key = w.toLowerCase().replace(/[^a-z']/g, ""); const at = { key, sentence: s }; if (/[.?!]$/.test(w)) s++; return key ? [at] : []; }); };
const heard = (text: string) => { const w = said(text); return heardRestarts(w).map(({ from, again }) => w.slice(from, again + 1).map((x) => x.key).join(" ")); };

describe("a restart somebody would hear as one", () => {
  it.each([
    ["I went to the the shop", "the the"],
    ["We should we should go", "we should we"],
    ["They they said no", "they they"],
    ["I I went home", "i i"],
    ["It was a a mess", "a a"],
    ["I was um I was going to ring", "i was um i"],
    ["Ease the days rest ease the days problems", "ease the days rest ease"],
    ["It's it's the market I love", "it's it's"],
    ["The honest answer the honest truth is no", "the honest answer the"],
  ])("%s", (text, at) => expect(heard(text)).toEqual([at]));

  it.each([
    "At the end of the day we went home.",
    "I can't believe I nearly forgot it.",
    "I think I know what to do.",
    "I went to the shop to buy some milk.",
    "A friend of a friend told me.",
    "It's as good as it gets.",
    "It was the first of the two.",
    "I told him I was late.",
    "You build stuff and you trade stuff.",
    "Some days it's nothing. Some days I read it back.",
    "She was kind. She was funny.",
    "It was very very cold.",
    "If you want to start, start tonight.",
    "It was a long long way.",
  ])("and never: %s", (text) => expect(heard(text)).toEqual([]));
});

/** Said at an even pace, as the server hears it: the words bare, and what was said as it is written. */
const spokenAs = (text: string): Word[] => text.split(/\s+/).map((w, i) => ({ word: w.replace(/[^\p{L}\p{N}']/gu, ""), start: Math.round(i * 36) / 100, end: Math.round(i * 36 + 30) / 100 }));

describe("what the server counts is what the phone marks", () => {
  const TALK = "At the end of the day I think I know what I want. So I have to walk to it. We should, um, we should go, and I went to the the shop. Some days I write. Some days I don't.";
  it("the same ones, off the same two things", () => {
    const words = spokenAs(TALK), counted = restartsOf(words, TALK);
    expect(counted.map((r) => r.said)).toEqual(["we should", "the"]);
    expect(restartsSaid(words, TALK, RESTART_RULES)).toEqual(counted);
    expect(computeMetrics(words, 20, undefined, counted.length).repairCount).toBe(2);
    /* when the second try began, so it can be heard from the first */
    for (const r of counted) { expect(r.from!).toBeLessThan(r.at!); expect(words.some((w) => w.start === r.at)).toBe(true); }
  });
  it("and one from before keeps what it was scored with, marks and all", () => {
    const words = spokenAs(TALK), then = detectRepairs(words);
    expect(then).toBeGreaterThan(5);
    expect(restartsSaid(words, TALK)).toHaveLength(then);
    expect(restartRulesOf({ tier1: {} })).toBe(0);
    expect(restartRulesOf({ restartRules: RESTART_RULES })).toBe(RESTART_RULES);
    for (const d of [null, undefined, "x", { restartRules: "964" }]) expect(restartRulesOf(d)).toBe(0);
  });
  it("words that cannot be found in what was written are read by themselves", () => {
    expect(restartsOf(spokenAs("we should we should go now"), "Something else was written down here.").map((r) => r.said)).toEqual(["we should"]);
    expect(restartsOf([], "")).toEqual([]);
  });
});
