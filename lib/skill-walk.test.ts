import { readFileSync } from "node:fs";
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
  it("says it in few enough words, over what there is to hear or to pick, to be three lines at the most", () => {
    for (const t of TRAITS) for (const step of ["ways", "how"] as const) expect(saysOf(t.id, step).length, `${t.id} ${step}`).toBeLessThanOrEqual(52);
  });
  /* Three grey slabs with two lines of words in each (the last review, 31 Dec): each way has its picture, drawn in the line as the answers of the first run are */
  it("has a picture for each of the three ways, in the line, on its square, and no two of the fifteen alike", () => {
    const all = TRAITS.flatMap((t) => { expect(t.marks, t.id).toHaveLength(t.howTo.length); return t.marks.map((m, i) => ({ at: `${t.id} ${i + 1}`, m })); });
    for (const { at, m } of all) {
      /* something of the skill's own, or the quiet or the um it is about, beside what anybody says */
      expect(m.some(([, , is]) => is === "skill" || is === "quiet"), at).toBe(true);
      for (const [x, tall, is, wide = 5, down = 24] of m) {
        const [half, high] = is === "no" ? [7.4, 9.2] : [wide / 2, tall / 2];
        expect(x - half, `${at}: past the left`).toBeGreaterThanOrEqual(0);
        expect(x + half, `${at}: past the right`).toBeLessThanOrEqual(48);
        expect(down - high, `${at}: over the top`).toBeGreaterThanOrEqual(0);
        expect(down + high, `${at}: under the foot`).toBeLessThanOrEqual(48);
      }
    }
    expect(new Set(all.map(({ m }) => JSON.stringify(m))).size).toBe(15);
    /* a picture, and never words in one: the key has its own */
    expect(readFileSync("components/lessons/WayMark.tsx", "utf8")).not.toMatch(/<text/);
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
  it("for a lesson they pressed is that lesson, and it comes back to the lesson's own page", () => {
    const lesson = lessonById("one-gear-down")!;
    const q = at(from("pace", [], { lesson, from: "today" }));
    expect([q.get("lesson"), q.get("q"), q.get("back"), q.has("tip")]).toEqual(["one-gear-down", "1", "/lessons/one-gear-down?from=today", false]);
    /* and with nothing known of what they have done, it is still that one */
    expect(at(talkFrom("pace", { life: null, filed: [], pool: "all", lesson })).get("lesson")).toBe("one-gear-down");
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
  const like = (count: number) => row({ filler_count: count, fillers: Array.from({ length: count }, (_, i) => ({ word: "like", t: i })) as RepRow["fillers"] });
  const paused = (count: number) => row({ pauses: Array.from({ length: count }, (_, i) => ({ t: 3 + i * 7, len: 1.2, kind: "pre", verdict: "landing" })) as RepRow["pauses"] });
  const again = (score: number) => row({ dimensions: { tier1: { pause: 60, fillers: 60, repairs: score, pace: 90, range: 60 } } as RepRow["dimensions"] });
  const varied = (words: number) => row({ word_count: 100, distinct_words: words } as Partial<RepRow>);

  it("is the last recording's, the same one You has, and says what it counted", () => {
    const rows = [ums(9), ums(4)];
    expect(afterOf("fillers", rows)).toMatchObject({ title: "That’s better", went: "better", now: "4", of: "ums in\u00a060\u00a0seconds, 9 in\u00a060 last time", line: null });
    expect(lastTime("fillers", rows)).toEqual({ now: "4", of: "ums in\u00a060\u00a0seconds, last time" });
    /* a like is not an um */
    expect(afterOf("fillers", [ums(9), like(4)]).of).toBe("likes in\u00a060\u00a0seconds, 9 in\u00a060 last time");
  });
  it("is better, the same or neither, and each of its titles is true by itself", () => {
    const says = (skill: TraitId, a: RepRow, b: RepRow) => { const x = afterOf(skill, [a, b]); return [x.title, x.went, x.of]; };
    expect(says("fillers", ums(2), ums(9))).toEqual(["A few more than last time", "other", "ums in\u00a060\u00a0seconds, 2 in\u00a060 last time"]);
    expect(says("fillers", ums(4), ums(4))).toEqual(["Same as last time", "same", "ums in\u00a060\u00a0seconds"]);
    expect(says("pause", paused(1), paused(5))).toEqual(["That’s better", "better", "clean pauses in\u00a060\u00a0seconds, 1 in\u00a060 last time"]);
    expect(says("pause", paused(5), paused(1))).toEqual(["Fewer than last time", "other", "clean pause in\u00a060\u00a0seconds, 5 in\u00a060 last time"]);
    expect(says("repairs", again(80), again(40))).toEqual(["A few more than last time", "other", "sentences started twice in\u00a060\u00a0seconds, 1 in\u00a060 last time"]);
    expect(says("range", varied(70), varied(55))).toEqual(["Fewer different words than last time", "other", "different words, 70% last time"]);
    expect(says("range", varied(55), varied(70))[0]).toBe("That’s better");
  });
  it("calls it the same for as little as one recording is unlike another", () => {
    expect(afterOf("range", [varied(62), varied(61)])).toMatchObject({ title: "About the same as last time", went: "same", of: "different words, 62% last time" });
  });
  it("is Not one where there was none, whatever came before, and only of what there should be less of", () => {
    for (const rows of [[ums(0)], [ums(7), ums(0)], [ums(0), ums(0)]]) expect(afterOf("fillers", rows)).toMatchObject({ title: "Not one", went: "none", now: "0" });
    expect(afterOf("repairs", [again(40), again(100)])).toMatchObject({ title: "Not one", went: "none" });
    expect(afterOf("pause", [paused(3), paused(0)])).toMatchObject({ title: "Fewer than last time", went: "other", now: "0" });
  });
  it("tells nobody that they got worse", () => {
    const worse = [["fillers", ums(2), ums(9)], ["pause", paused(5), paused(0)], ["repairs", again(80), again(0)], ["pace", row({ wpm: 150 }), row({ wpm: 212 })], ["range", varied(70), varied(40)]] as const;
    for (const [skill, a, b] of worse) { const x = afterOf(skill, [a, b]); expect(`${x.title} ${x.of} ${x.line}`, skill).not.toMatch(/worse|bad|drop|only|down|lost/i); }
  });
  it("is a first number to somebody with only one, and says which way is better", () => {
    expect(afterOf("pace", [row()])).toMatchObject({ title: "That’s your first one", went: "first", now: "140", of: "words a minute" });
    const first = (skill: TraitId, r: RepRow = row()) => afterOf(skill, [r]).line;
    expect([first("fillers"), first("repairs"), first("pause"), first("range")]).toEqual(["Next time, fewer.", "Next time, fewer.", "Next time, more.", "Next time, more."]);
    /* nobody is asked for fewer than none, or for more than all of them */
    expect(first("fillers", ums(0))).toBeNull();
    expect(first("repairs", again(100))).toBeNull();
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
    expect(at(150, 205)).toMatchObject({ went: "other", title: "Faster than last time", of: "words a minute, 150 last time", line: "45 over the 130 to 160 that’s easy to follow." });
    expect(at(150, 90)).toMatchObject({ went: "other", title: "Slower than last time" });
    expect(at(205, 150)).toMatchObject({ went: "better", title: "That’s better", of: "words a minute, down from 205", line: "Inside the 130 to 160 that’s easy to follow." });
    /* inside it both times there is nothing to be better at, however far apart the two are */
    expect(at(135, 158)).toMatchObject({ went: "same", title: "Easy to follow again" });
    expect(at(162, 158)).toMatchObject({ went: "same", title: "Easy to follow" });
    for (const wpm of [212, 96, 145]) expect(at(wpm).line).not.toMatch(/beat|next time/i);
    /* and it is the sentence Every number has */
    expect(skillRows({ metrics: { ...computeMetrics([], 60), durationS: 60, wpm: 212 }, tier1: { pause: 1, fillers: 1, repairs: 1, pace: 1, range: 1 }, scored: true }).find((r) => r.key === "pace")!.why).toContain("52 over the 130 to 160 that’s easy to follow");
  });
  it("is none for one too short to count, and never a nought", () => {
    const short = row({ scorable: false, word_count: 6 });
    expect(afterOf("pace", [row(), short])).toMatchObject({ now: null, went: null, title: "Too short to count" });
    expect(afterOf("pace", [row(), short]).line).toMatch(/^It takes \d+ words\. It’s in your Log all the same\.$/);
    expect(lastTime("pace", [row(), short])?.now).toBe("140");
  });
});

/* The line at the foot of the last screen. Demos stands on the end of it, so there is always room for him past the last bar. */
describe("every one of these there has been", () => {
  it("is a bar each, and never more than leave him his place", () => {
    expect(soFar("fillers", [], true)).toBeNull();
    expect(soFar("fillers", [row({ scorable: false, word_count: 4 })], true)).toBeNull();
    expect(soFar("fillers", [ums(4)], true)).toMatchObject({ of: 1, first: "4", last: "4" });
    const many = Array.from({ length: 88 }, (_, i) => ums(90 - i));
    const line = soFar("fillers", many, true)!;
    expect(line.bars).toHaveLength(13);
    expect(line).toMatchObject({ of: 88, first: "90", last: "3" });
    /* fewer ums every time, and each bar is how many there were */
    line.bars.forEach((b, i) => { if (i) expect(b).toBeLessThan(line.bars[i - 1]); });
  });
  it("says when the first of them was, and calls it day 1 only when it is", () => {
    const rows = [ums(6), ums(4)];
    expect(soFar("fillers", rows, true)!.when).toBe("in\u00a060 seconds on day\u00a01");
    /* the newest ninety of more than that, and a first one from before restarts were counted */
    expect(soFar("fillers", rows, false, new Date(rows[0].created_at))!.when).toBe("in\u00a060 seconds today");
    expect(soFar("repairs", [row({ dimensions: null }), row({ created_at: "2026-11-02T09:00:00Z" }), row()], true, new Date("2026-12-23T09:00:00Z"))!.when).toMatch(/^in\u00a060 seconds on 2.Nov$/);
  });
  /* "Where nothing has happened he is still the biggest thing there: 189 wide beside a chart squeezed into a third of its booth" (the last review, 31 Dec) */
  it("has him beside it for good news and for nothing else, and otherwise the bars have the booth, with both of its numbers said", () => {
    const after = readFileSync("components/lessons/SkillAfter.tsx", "utf8");
    expect(after).toMatch(/const COMES: [^=]*= \{ better: "celebrate", none: "celebrate", first: "pleased" \};/);
    /* a count that did not come is something that did not reach him, as it is on every other page */
    expect(after).toMatch(/const him = after\?\.went \? COMES\[after\.went\] : !after && failed \? UNPLUGGED : undefined;/);
    expect(after).toMatch(/\{him \? <div className="skill-him"><Demos pose=\{him\} arrive \/><\/div> : null\}/);
    expect(after).toMatch(/\{line && alone && line\.of > 1 \? <span><b>\{line\.last\}<\/b> \{fresh \? "now" : "last time"\}<\/span> : null\}/);
    /* and somebody who hears it is told which way the bars go */
    expect(after).toMatch(/from \$\{line\.first\} to \$\{line\.last\}\. \$\{tallerIs\(skill\)\}/);
  });
  it("leaves out one too short to count, and the last of it is still the last that did", () => {
    expect(soFar("pace", [row({ wpm: 150 }), row({ wpm: 60, scorable: false, word_count: 5 })], true)).toMatchObject({ of: 1, last: "150" });
  });
});
