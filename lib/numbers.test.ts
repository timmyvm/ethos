import { describe, expect, it } from "vitest";
import { computeMetrics, type Pause, type RepMetrics } from "./metrics";
import { coachRows, foldedRows, sameAdvice, skillRows, WHAT_IT_IS } from "./numbers";

const metrics = (o: Partial<RepMetrics> = {}): RepMetrics => ({ ...computeMetrics([], 62), durationS: 62, wpm: 145, fillerCount: 4, fillers: [{ word: "um", t: 2 }, { word: "like", t: 7 }, { word: "um", t: 10 }, { word: "you know", t: 15 }], repairCount: 1, pauses: [{ t: 9, len: 1.2, kind: "pre", verdict: "landing" }, { t: 20, len: 0.9, kind: "mid" }] as unknown as Pause[], substance: { wordCount: 121, distinctRatio: 0.62, repeatShare: 0 } as RepMetrics["substance"], ...o });
const tier1 = { pause: 72, fillers: 55, repairs: 44, pace: 93, range: 66 };
const rows = (o: Partial<Parameters<typeof skillRows>[0]> = {}) => skillRows({ metrics: metrics(), tier1, scored: true, ...o });
const by = (key: string, o?: Partial<Parameters<typeof skillRows>[0]>) => rows(o).find((r) => r.key === key)!;

describe("the five that are counted", () => {
  it("have what was counted large, their short names, and a word for how it went beside the score", () => {
    expect(rows().map((r) => [r.name, r.value, r.went?.word, r.went?.score])).toEqual([["Fillers", "4", "Okay", 55], ["Restarts", "1", "Work on this", 44], ["Pausing", "1 of 2", "Strong", 72], ["Pace", "145", "Strong", 93], ["Variety", "62%", "Okay", 66]]);
  });
  it("each say one thing worth knowing, as a sentence that stands by itself", () => {
    expect(by("fillers").why).toBe("About one every 15 seconds. 2 were “um”");
    expect(by("pause").why).toBe("1 of 2 came after a full sentence. The other one came mid-sentence");
    expect(by("pace").why).toBe("145 words a minute. 130 to 160 is easy to follow");
    expect(by("pace", { metrics: metrics({ wpm: 184 }) }).why).toBe("184 words a minute is 24 over the 130 to 160 that’s easy to follow");
    expect(by("repairs").why).toBe("You started a sentence twice");
    expect(by("repairs", { metrics: metrics({ repairCount: 3 }) }).why).toBe("You started 3 sentences twice");
    /* and which they were, where they can be told: they are the ones marked in what they said */
    expect(by("repairs", { again: ["some days"] }).why).toBe("You started a sentence twice: “some days”");
    expect(by("repairs", { metrics: metrics({ repairCount: 3 }), again: ["some days", "you", "i"] }).why).toBe("You started 3 sentences twice: “some days”, “you” and “i”");
    expect(by("repairs", { metrics: metrics({ repairCount: 5 }), again: ["a", "b", "c", "d", "e"] }).why).toBe("You started 5 sentences twice: “a”, “b”, “c” and 2 more");
    /* never as many as were not counted */
    expect(by("repairs", { metrics: metrics({ repairCount: 3 }), again: ["some days"] }).why).toBe("You started 3 sentences twice");
    expect(by("repairs", { metrics: metrics({ repairCount: 0 }) }).why).toBe("You finished every sentence you started");
    expect(by("range").why).toBe("62 of every 100 words you said were new ones");
  });
  it("say what the filler said most does to a sentence, and nothing where there was no such word", () => {
    expect(by("fillers").how).toBe("A second of silence sounds like thinking, and a sound over it sounds like searching.");
    expect(by("fillers", { metrics: metrics({ fillers: [{ word: "like", t: 2 }], fillerCount: 1 }) }).how).toMatch(/^As a filler it hedges/);
    expect(by("fillers", { metrics: metrics({ fillers: [{ word: "like", t: 2 }, { word: "um", t: 9 }], fillerCount: 2 }) }).how).toBeNull();
    expect(by("fillers", { metrics: metrics({ fillers: [], fillerCount: 0 }) }).how).toBeUndefined();
  });
  it("say what was counted in one too short to score, and nothing about it", () => {
    const short = rows({ scored: false, metrics: metrics({ durationS: 9, wpm: 80, fillerCount: 1, fillers: [{ word: "um", t: 2 }], repairCount: 0, pauses: [] }) });
    expect(short.map((r) => [r.name, r.value, r.why])).toEqual([["Fillers", "1", "It was “um”"], ["Restarts", "0", "Sentences started twice"], ["Pausing", "0", "Nothing longer than a breath"], ["Pace", "80", "80 words a minute"], ["Variety", "62%", "62 of every 100 words you said were new ones"]]);
    expect(short.every((r) => !r.how && r.went === null)).toBe(true);
    /* none of them is none of them, whatever an old row says its most used one was */
    expect(rows({ scored: false, metrics: metrics({ durationS: 9, fillerCount: 0, fillers: [], topFiller: "um" }) })[0]).toMatchObject({ value: "0", why: "In 9 seconds" });
  });
  it("say how many fillers against their first week, where that can be read", () => {
    expect(by("fillers", { trend: "3.9 a minute. It was 7.6 in your first week." }).why).toBe("3.9 a minute. It was 7.6 in your first week. 2 were “um”");
    expect(by("fillers", { trend: "3.9 a minute. It was 7.6 in your first week." }).how).toBeNull();
  });
  it("say nothing they cannot: no row for restarts nobody scored, at least 3 where only the score was kept, and nothing about how a short one went", () => {
    expect(rows({ tier1: { pause: 72, fillers: 55, pace: 93, range: 66 } }).map((r) => r.key)).not.toContain("repairs");
    expect(by("repairs", { metrics: metrics({ repairsAtLeast: true }) }).value).toBe("3+");
    expect(rows({ scored: false }).every((r) => r.went === null)).toBe(true);
    expect(by("range", { metrics: metrics({ substance: undefined }) }).value).toBe("—");
    expect(by("pause", { metrics: metrics({ pauses: [] }) })).toMatchObject({ value: "0", why: "Nothing longer than a breath" });
  });
  it("say what the other pauses did, where they all did the same, and how long the longest was where there is no other", () => {
    const P = (verdict: string, len = 1.1, kind = "pre") => ({ t: 9, len, kind, verdict });
    const why = (...pauses: unknown[]) => by("pause", { metrics: metrics({ pauses: pauses as Pause[] }) });
    expect(why(P("landing", 1.2), P("landing", 1.6)).why).toBe("Both came after a full sentence. The longest was 1.6 seconds");
    expect(why(P("landing"), P("dead", 4), P("dead", 5)).why).toBe("1 of 3 came after a full sentence. The other 2 ran over 3.5 seconds");
    expect(why(P("landing"), P("filled"), P("filled")).why).toBe("1 of 3 came after a full sentence. The other 2 were next to an um");
    expect(why(P("landing", 1.3), P("filled"), P("hesitation", 1, "mid")).why).toBe("1 of 3 came after a full sentence. The longest was 1.3 seconds. 1 had an um next to it");
    expect(why(P("hesitation", 0.9, "mid"))).toMatchObject({ value: "0 of 1", why: "It came mid-sentence" });
    expect(why(P("hesitation", 0.9, "mid"), P("hesitation", 1, "mid"))).toMatchObject({ value: "0 of 2", why: "Both came mid-sentence" });
  });
});

describe("the four the coach judges", () => {
  const four = { score: 64, citedMoment: "“ready is a feeling”.", improve: "Open with the claim." };
  const dimensions = { structure: four, credibility: { ...four, score: 71 }, engagement: { ...four, score: 40 }, confidence: { ...four, score: 66 } };
  it("have the moment each is about, what would move it, and their score", () => {
    const all = coachRows({ dimensions, tier1, anchors: { hedgeCount: 2, restartCount: 5 }, metrics: metrics() });
    expect(all.map((r) => [r.name, r.value, r.went?.word])).toEqual([["Structure", "64", "Okay"], ["Credibility", "71", "Strong"], ["Engagement", "40", "Work on this"], ["Steadiness", "66", "Okay"]]);
    expect(all.every((r) => r.how === "Open with the claim.")).toBe(true);
    /* the restarts row's own count, never the judge's other one */
    expect(all[3].why).toBe("“ready is a feeling”. 2\u00a0phrases like “maybe” or “I guess”, 1\u00a0sentence started twice.");
    /* the coach often sends their words and nothing after them: the count is still a sentence of its own */
    const bare = (cited: string) => coachRows({ dimensions: { ...dimensions, confidence: { ...four, citedMoment: cited } }, tier1, anchors: { hedgeCount: 0, restartCount: 0 }, metrics: metrics({ repairCount: 0 }) })[3].why;
    expect(bare("“ready is a feeling”")).toBe("“ready is a feeling”. No phrases like “maybe” or “I guess”, no sentence started twice.");
    expect(bare("You said “is it?”")).toBe("You said “is it?” No phrases like “maybe” or “I guess”, no sentence started twice.");
  });
});

describe("as they fold on a recording’s page", () => {
  const judge = (score: number, improve: string) => ({ score, citedMoment: "“ready is a feeling”.", improve });
  const coach = { structure: judge(64, "Open with the claim."), credibility: judge(71, "Give one number."), engagement: judge(40, "Give one number, early."), confidence: judge(66, "Say it once and stop.") };
  const all = (o: Partial<Parameters<typeof foldedRows>[0]> = {}) => foldedRows({ metrics: metrics(), tier1, scored: true, coach, anchors: { hedgeCount: 0, restartCount: 1 }, ...o });
  it("the ones to work on stand first, then the okay ones, then the strong, and every one has a number", () => {
    expect(all().map((r) => [r.name, r.count, r.band])).toEqual([["Restarts", "1", "work"], ["Engagement", "40", "work"], ["Fillers", "4", "okay"], ["Variety", "62%", "okay"], ["Structure", "64", "okay"], ["Steadiness", "66", "okay"], ["Pausing", "1 of 2", "strong"], ["Pace", "145", "strong"], ["Credibility", "71", "strong"]]);
    /* a mark says what it is out of, and a count is never taken for one */
    expect(all().filter((r) => r.mark).map((r) => r.key)).toEqual(["engagement", "structure", "confidence", "credibility"]);
  });
  it("only what there is to work on has a colour", () => {
    for (const r of all()) expect(r.ink === "ink", r.key).toBe(r.band !== "work" || r.mark);
  });
  it("each says what it is, in words for somebody who has never been on a course", () => {
    for (const r of all()) expect(r.what).toBe(WHAT_IT_IS[r.key]);
    for (const line of Object.values(WHAT_IT_IS)) { expect(line).not.toMatch(/filler|structure|credib|engage|stead|variety|hesitat/i); expect(line.length).toBeLessThanOrEqual(38); }
  });
  it("say how much of the score each was, and only where they add up to it", () => {
    const made = (score: number) => all({ score });
    /* 72, 55, 44, 93 and 66 of 150, 100, 50, 100 and 100, and the four of 150, 150, 100 and 100 */
    const total = made(0).length && [108, 55, 22, 93, 66, 96, 107, 40, 66].reduce((n, x) => n + x);
    expect(made(total).reduce((n, r) => n + (r.worth ?? 0), 0)).toBe(total);
    expect(made(total).find((r) => r.key === "pause")?.worth).toBe(108);
    for (const none of [made(total + 1), all(), all({ score: total, coach: null })]) expect(none.every((r) => r.worth === null)).toBe(true);
  });
  it("gives a piece of advice once, however many rows it would be true of", () => {
    const how = Object.fromEntries(all().map((r) => [r.key, r.how]));
    /* the first of the two that has it: the one that is to be worked on */
    expect(how).toMatchObject({ engagement: "Give one number, early.", credibility: null, structure: "Open with the claim." });
    expect(sameAdvice("Give one number.", "Give one number, early.")).toBe(true);
    expect(sameAdvice("Give one number.", "Open with the claim.")).toBe(false);
  });
  it("claims nothing about one too short to score, and judges nothing", () => {
    const short = all({ scored: false, metrics: metrics({ durationS: 9 }) });
    expect(short).toHaveLength(5);
    expect(short.every((r) => r.band === null && r.worth === null && r.how === null && r.ink === "ink")).toBe(true);
  });
  it("says inside Pausing, and nowhere else, that part of a jump is the new way pauses are scored", () => {
    const rules = "Part of this jump comes from new pause scoring.";
    expect(all({ rules }).filter((r) => r.also).map((r) => [r.key, r.also])).toEqual([["pause", rules]]);
  });
});
