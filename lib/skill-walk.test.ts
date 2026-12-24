import { describe, expect, it } from "vitest";
import { LESSONS, lessonById } from "@/content/lessons";
import { TRAITS, TRAIT, type TraitId } from "@/content/traits";
import type { RepRow } from "./client-data";
import { SKILLS, lifeOf, type Filed } from "./life";
import { computeMetrics } from "./metrics";
import { skillRows } from "./numbers";
import { resolveRepConfig } from "./rep-config";
import { CTA, SKILL_STEPS, afterOf, hisWay, lastTime, saysOf, soFar, talkFrom } from "./skill-walk";
import { printed } from "./trait-sheet";

let n = 0;
const filed = (lesson_id: string | null): Filed => ({ id: `r${++n}`, created_at: new Date(Date.UTC(2026, 0, 1) + n * 3_600_000).toISOString(), lesson_id });
/** A minute of talking, as a list has it. */
const row = (over: Partial<RepRow> = {}): RepRow => ({ id: `row${++n}`, created_at: new Date(Date.UTC(2026, 0, 1) + n * 3_600_000).toISOString(), lesson_id: null, duration_s: 60, wpm: 140, filler_count: 4, fillers: Array.from({ length: 4 }, (_, i) => ({ word: "um", t: i })), pauses: [{ t: 5, len: 1.2, kind: "pre", verdict: "landing" }], scorable: true, word_count: 140, distinct_words: 80, transcript: "", dimensions: { tier1: { pause: 60, fillers: 60, repairs: 80, pace: 90, range: 60 } }, ...over }) as unknown as RepRow;
const ums = (count: number) => row({ filler_count: count, fillers: Array.from({ length: count }, (_, i) => ({ word: "um", t: i })) as RepRow["fillers"] });
const at = (href: string) => new URL(href, "http://ethos.local").searchParams;

describe("what he says", () => {
  it("names the skill as every other screen does, and then says what it is in the skill's own words", () => {
    for (const t of TRAITS) {
      expect(saysOf(t.id, "what").startsWith(`##${SKILLS.find((k) => k.id === t.id)!.name}##\n`), t.id).toBe(true);
      expect(saysOf(t.id, "ways").length, t.id).toBeGreaterThan(10);
      expect(t.howTo, t.id).toHaveLength(3);
    }
    expect(saysOf("pace", "how")).toContain("Three ways");
  });
  it("says it in three lines at most where he leans on what there is to hear, or the fourth is behind it", () => {
    for (const t of TRAITS) for (const step of ["ways", "how"] as const) expect(saysOf(t.id, step).length, `${t.id} ${step}`).toBeLessThanOrEqual(52);
  });
  it("says on the key what the key does, and the last of them talks", () => {
    expect(SKILL_STEPS.map((s) => CTA[s])).toEqual(["Show me", "How to do it", "Talk for a minute"]);
  });
});

describe("where Talk goes from a skill", () => {
  const from = (skill: TraitId, rows: Filed[], over: Partial<Parameters<typeof talkFrom>[1]> = {}) => talkFrom(skill, { life: lifeOf(rows), filed: rows, pool: "all", ...over });
  it("is that skill's own next practice, so it goes on the record like any other", () => {
    for (const { id } of SKILLS) {
      const first = LESSONS.find((l) => l.trait === id)!;
      expect(at(from(id, [])).get("lesson"), id).toBe(first.id);
    }
    const q = at(from("pause", [filed("lesson:the-landing:1"), filed("topic:t40")]));
    expect([q.get("lesson"), q.get("q")]).toEqual(["the-landing", "2"]);
    expect(resolveRepConfig({ lesson: q.get("lesson"), q: q.get("q"), pool: "all" }).lessonId).toBe("lesson:the-landing:2");
  });
  it("opens the skill's first where what they have done is not known", () => {
    const q = at(talkFrom("pace", { life: null, filed: [], pool: "school" }));
    expect([lessonById(q.get("lesson"))?.trait, q.get("q")]).toEqual(["pace", "1"]);
  });
  it("comes back here for the number, and then to wherever they came from", () => {
    expect(at(from("pace", [])).get("back")).toBe("/practice/pace?done=1");
    expect(at(from("pace", [], { from: "you" })).get("back")).toBe("/practice/pace?done=1&from=you");
  });
  it("takes the way they picked with it, and the recorder leads with that one", () => {
    for (const way of [0, 1, 2]) {
      const q = at(from("fillers", [], { way }));
      const c = resolveRepConfig({ lesson: q.get("lesson"), q: q.get("q"), tip: q.get("tip"), pool: "all" });
      expect(c.tips[0]).toBe(TRAIT.fillers.howTo[way]);
      expect(c.tips).toHaveLength(3);
      expect(new Set(c.tips).size).toBe(3);
    }
    expect(at(from("fillers", [])).has("tip")).toBe(false);
  });
  it("has one ready of its own: the one that practice leads with anyway", () => {
    for (const { id } of SKILLS) for (const rows of [[], [filed(`lesson:${LESSONS.find((l) => l.trait === id)!.id}:1`)]]) {
      const q = at(from(id, rows));
      expect(TRAIT[id].howTo[hisWay(id, lifeOf(rows))]).toBe(resolveRepConfig({ lesson: q.get("lesson"), q: q.get("q"), pool: "all" }).tips[0]);
    }
  });
});

describe("the number it comes back with", () => {
  it("is the last recording's, the same one You has, and what it is of", () => {
    const rows = [ums(9), ums(4)];
    const a = afterOf("fillers", rows);
    expect(a.now).toBe(printed("fillers", 4));
    expect(a).toMatchObject({ unit: "fillers a minute", better: true, line: `It was ${printed("fillers", 9)} the time before.` });
    expect(lastTime("fillers", rows)).toBe(`Last time: ${a.now} fillers a minute`);
  });
  it("says which way it went only when it went the right way, and nobody that they got worse", () => {
    expect(afterOf("fillers", [ums(9), ums(2)]).say).toBe("Down. The good kind of down.");
    expect(afterOf("pause", [row({ pauses: [] }), row({ pauses: [3, 12, 20, 31, 40].map((t) => ({ t, len: 1.2, kind: "pre", verdict: "landing" })) as RepRow["pauses"] })]).say).toBe("Up. That’s the right way.");
    const worse = afterOf("fillers", [ums(2), ums(9)]);
    expect(worse).toMatchObject({ better: false, say: "That’s one more on the record." });
    expect(`${worse.say} ${worse.line}`).not.toMatch(/worse|down|bad|more ums|drop/i);
    expect(afterOf("fillers", [ums(4), ums(4)]).line).toBe("The same as the time before.");
  });
  it("is a first number to somebody with only one, and says which way is better", () => {
    expect(afterOf("pace", [row()])).toMatchObject({ say: "That’s your first number.", now: "140", then: null, better: false });
    const first = (skill: TraitId, r: RepRow = row()) => afterOf(skill, [r]).line;
    expect([first("fillers"), first("repairs"), first("pause"), first("range")]).toEqual(["Next time, fewer.", "Next time, fewer.", "Next time, more.", "Next time, more."]);
    /* nobody is asked for fewer than none, or for more than all of them */
    expect(first("fillers", ums(0))).toBe("That’s as low as it goes.");
    expect(first("repairs", row({ dimensions: { tier1: { pause: 60, fillers: 60, repairs: 100, pace: 90, range: 60 } } as RepRow["dimensions"] }))).toBe("That’s as low as it goes.");
    expect(first("range", row({ word_count: 24, distinct_words: 24 } as Partial<RepRow>))).toBe("That’s as high as it goes.");
    expect(lastTime("pace", [])).toBeNull();
    expect(lastTime("pace", null)).toBeNull();
  });
  /* Pace is the one with a right place and not a right way: a big 212 over "something to beat" told them to go faster. */
  it("holds a pace against the stretch that is easy to follow, on the first and on every one after", () => {
    const at = (...wpm: number[]) => afterOf("pace", wpm.map((w) => row({ wpm: w })));
    expect(at(212).line).toBe("52 over the 130 to 160 that’s easy to follow.");
    expect(at(96).line).toBe("34 under the 130 to 160 that keeps people with you.");
    expect(at(145).line).toBe("Inside the 130 to 160 that’s easy to follow.");
    expect(at(150, 205)).toMatchObject({ better: false, say: "That’s one more on the record.", line: "45 over the 130 to 160 that’s easy to follow. It was 150 the time before." });
    expect(at(205, 150)).toMatchObject({ better: true, say: "Down. The good kind of down.", line: "Inside the 130 to 160 that’s easy to follow. It was 205 the time before." });
    for (const wpm of [212, 96, 145]) expect(at(wpm).line).not.toMatch(/beat|next time/i);
    /* and it is the sentence Every number has */
    expect(skillRows({ metrics: { ...computeMetrics([], 60), durationS: 60, wpm: 212 }, tier1: { pause: 1, fillers: 1, repairs: 1, pace: 1, range: 1 }, scored: true }).find((r) => r.key === "pace")!.why).toContain("52 over the 130 to 160 that’s easy to follow");
  });
  it("is none for one too short to count, and never a nought", () => {
    const short = row({ scorable: false, word_count: 6 });
    expect(afterOf("pace", [row(), short])).toMatchObject({ now: null, better: false, say: "That one was too short to count." });
    expect(afterOf("pace", [row(), short]).line).toMatch(/^A number needs \d+ words\. It’s in your Log all the same\.$/);
    expect(lastTime("pace", [row(), short])).toBe("Last time: 140 words a minute");
  });
});

/* The line at the foot of the last screen. Demos stands on the end of it, so there is always room for him past the last bar. */
describe("every one of these there has been", () => {
  it("is a bar each, and never more than leave him his place", () => {
    expect(soFar("fillers", [], true)).toBeNull();
    expect(soFar("fillers", [row({ scorable: false, word_count: 4 })], true)).toBeNull();
    expect(soFar("fillers", [ums(4)], true)).toMatchObject({ of: 1, first: printed("fillers", 4), last: printed("fillers", 4) });
    const many = Array.from({ length: 88 }, (_, i) => ums(90 - i));
    const line = soFar("fillers", many, true)!;
    expect(line.bars).toHaveLength(26);
    expect(line).toMatchObject({ of: 88, first: "90", last: printed("fillers", 3) });
    line.bars.forEach((b, i) => { if (i) expect(b).toBeLessThan(line.bars[i - 1]); });
  });
  it("says when the first of them was, and calls it day 1 only when it is", () => {
    const rows = [ums(6), ums(4)];
    expect(soFar("fillers", rows, true)!.when).toBe("on day 1");
    /* the newest ninety of more than that, and a first one from before restarts were counted */
    expect(soFar("fillers", rows, false, new Date(rows[0].created_at))!.when).toBe("today");
    expect(soFar("repairs", [row({ dimensions: null }), row({ created_at: "2026-11-02T09:00:00Z" }), row()], true, new Date("2026-12-23T09:00:00Z"))!.when).toBe("on 2 Nov");
  });
  it("leaves out one too short to count, and the last of it is still the last that did", () => {
    expect(soFar("pace", [row({ wpm: 150 }), row({ wpm: 60, scorable: false, word_count: 5 })], true)).toMatchObject({ of: 1, last: "150" });
  });
});
