import { describe, expect, it } from "vitest";
import { answerFact } from "./heard";
import { computeMetrics, starGoals, type Pause, type RepMetrics } from "./metrics";
import { factOf, restGoal, scoreView } from "./score-view";

const metrics = (o: Partial<RepMetrics> = {}): RepMetrics => ({ ...computeMetrics([], 62), durationS: 62, wpm: 145, fillerCount: 4, fillers: [2, 7, 10, 15].map((t) => ({ word: "um", t })), pauses: [], repairCount: 1, stars: 2, substance: { wordCount: 121, distinctRatio: 0.62, repeatShare: 0 } as RepMetrics["substance"], ...o });
const base = { metrics: metrics(), scorable: true, index: 665, trait: "fillers" as const };
/** as it is read: a space that holds two words together is a space */
const plain = (s: string | null | undefined) => (s ?? "").replace(/\u00a0/g, " ");

describe("the score and the line under it", () => {
  it("has one name: a first one says that it is, and every other is held against their usual", () => {
    expect(scoreView(base).big).toEqual({ kind: "score", value: 665 });
    expect(plain(scoreView(base).under)).toBe("Your first score, out of 1000");
    // one before it that this phone could not read: it is never called the first
    expect(plain(scoreView({ ...base, first: false }).under)).toBe("Your score, out of 1000");
    expect(scoreView({ ...base, first: false, last: 600 }).under).toBe("Your last score was 600");
    for (const was of [600, 665, 677]) expect(scoreView({ ...base, usual: was })).toMatchObject({ under: `Your usual score is ${was}`, tone: null });
  });
  it("never says they are under anything, and never calls it a number or an Ethos anything", () => {
    for (const p of [{ usual: 700 }, { last: 700, first: false }, { boss: { last: 700 } }, { best: { past: 600 } }, {}, { index: null, capped: true as const }, { index: null }, { day: "today" }]) {
      const { told, under } = scoreView({ ...base, ...p });
      expect(`${told} ${under}`).not.toMatch(/\bnumber|Ethos|below|short of|down/i);
      expect(under).not.toMatch(/\bunder\b/i);
    }
  });
  it("says a best first, with the one it passed where that is known", () => {
    expect(plain(scoreView({ ...base, usual: 656, best: { past: 660 } }).under)).toBe("Your best score yet, past 660");
    expect(scoreView({ ...base, usual: 656, best: { past: 660 } }).tone).toBe("best");
    expect(scoreView({ ...base, best: { past: null } }).under).toBe("Your best score yet");
  });
  it("says a boss is beaten in gold, in words, and what the last one was where he is not", () => {
    expect(scoreView({ ...base, usual: 640, best: { past: 640 }, boss: { last: 610, beaten: true, all: true } })).toMatchObject({ under: "All points covered", tone: "won", more: null });
    /* by a score over the last one, with a point missed, it is that and not the other (31 Dec, #989) */
    expect(scoreView({ ...base, usual: 640, boss: { last: 610, beaten: true } })).toMatchObject({ under: "Won on score", tone: "won", more: null });
    for (const last of [678, 640]) expect(scoreView({ ...base, boss: { last } })).toMatchObject({ under: `Your last boss score was ${last}`, tone: null });
    expect(plain(scoreView({ ...base, boss: { last: null } }).under)).toBe("Your first boss score, out of 1000");
    /* nobody knows what the last one was: so nothing is said about it */
    expect(plain(scoreView({ ...base, boss: { last: undefined } }).under)).toBe("Your score, out of 1000");
  });
  it("on one looked at again says when it was, and keeps what it won beside that", () => {
    const that = { ...base, day: "that day" };
    expect(plain(scoreView(that).under)).toBe("Score that day, out of 1000");
    expect(plain(scoreView({ ...that, plain: true }).under)).toBe("Score that day, out of 1000");
    /* it stands beside the record, in half a page: it breaks after its comma and nowhere else */
    expect(scoreView(that).under.split(" ")).toHaveLength(2);
    expect(scoreView({ ...that, best: { past: null } })).toMatchObject({ earned: "Your best yet", tone: null });
    expect(scoreView({ ...that, best: { past: null }, boss: { last: undefined, beaten: true, all: true } }).earned).toBe("All points covered");
    expect(scoreView({ ...that, best: { past: null }, boss: { last: undefined, beaten: true, all: false } }).earned).toBe("Won on score");
    expect(scoreView(that).earned).toBeNull();
  });
  it("says where the mic went, under the score", () => {
    expect(scoreView({ ...base, lost: "The mic went at 0:34." }).more).toBe("The mic went at 0:34.");
  });
});

describe("where there is no score", () => {
  it("past the day’s three the stars are the big thing, and nothing that is low for good stands where high is good", () => {
    const capped = scoreView({ ...base, index: null, capped: true });
    expect(capped).toMatchObject({ big: { kind: "stars" }, under: "Stars only: you’ve had today’s 3 scores. More at midnight.", stars: 2, ums: { n: 4 } });
    expect(capped.rest).toEqual(scoreView(base).rest);
    expect(capped.fact).not.toBeNull();
    expect(scoreView({ ...base, index: null, capped: "then" }).under).toBe("Stars only: you’d had your 3 scores that day.");
  });
  it("never makes one up where his read of it did not come", () => {
    expect(scoreView({ ...base, index: null })).toMatchObject({ big: { kind: "stars" }, under: "No score this time: my read of it didn’t come through." });
  });
  it("counts the words of one too short, and says what it takes", () => {
    const words = (wordCount: number, distinctRatio = 0.9) => metrics({ stars: 0, substance: { wordCount, distinctRatio } as RepMetrics["substance"] });
    const v = scoreView({ ...base, scorable: false, index: null, metrics: words(12), kept: "This one still counts for today." });
    expect(v).toMatchObject({ stars: 0, rest: null, big: { kind: "none", title: "Too short to score" }, under: "12 words. It takes 20.", more: "This one still counts for today.", ums: null, fact: null, better: null });
    expect(scoreView({ ...base, scorable: false, index: null, metrics: words(1) }).under).toBe("1 word. It takes 20.");
    expect(scoreView({ ...base, scorable: false, index: null, metrics: words(0) }).under).toBe("No words. It takes 20.");
    /* on its own page, the same thing about another day */
    expect(scoreView({ ...base, scorable: false, index: null, metrics: words(14), day: "that day" }).under).toBe("14 words. A score needs 20.");
    /* enough words, and nearly all the same one */
    expect(scoreView({ ...base, scorable: false, index: null, metrics: words(31, 0.1) })).toMatchObject({ big: { kind: "none", title: "I can’t score that one" }, under: "It was mostly the same few words." });
  });
});

describe("what was counted", () => {
  const second = (trait: Parameters<typeof scoreView>[0]["trait"], m: Partial<RepMetrics> = {}) => factOf(metrics(m), trait);
  it("is the ums, which they were, the restarts, and one thing more with what it means", () => {
    expect(scoreView({ ...base, metrics: metrics({ repairCount: 0 }) }).ums).toEqual({ n: 4, which: "ums", restarts: null });
    expect(plain(scoreView({ ...base, metrics: metrics({ repairCount: 3 }) }).ums?.restarts)).toBe("3 restarts");
    expect(scoreView(base)).toMatchObject({ ums: { n: 4, which: "ums", restarts: "1\u00a0restart" }, fact: { value: "145", label: "words a minute", means: "easy to follow", ink: "teal" } });
    expect(plain(scoreView({ ...base, metrics: metrics({ fillers: [{ word: "um", t: 1 }, { word: "like", t: 2 }, { word: "um", t: 3 }], fillerCount: 3 }) }).ums?.which)).toBe("2 um, 1 like");
  });
  it("is of what the recording was for", () => {
    expect(second("pause", { pauses: [{ t: 9, len: 1, kind: "pre", verdict: "landing" }, { t: 20, len: 1, kind: "mid" }] as unknown as Pause[] })).toEqual({ value: "1", label: "clean pause", means: "after a full sentence", ink: "blue" });
    expect(second("repairs")).toMatchObject({ value: "1", label: "sentence started twice", ink: "amber" });
    expect(second("range")).toMatchObject({ value: "62%", label: "different words", ink: "violet" });
    expect(second("pace", { wpm: 190 }).means).toBe("a lot to keep up with");
  });
  /* "145 words a minute" stood under a pane that said 145, and "3 clean pauses" under one that said 3 (31 Dec, #989) */
  it("is on the page once: what a pane has already is not said again under it, and what none has is", () => {
    const of = (trait: Parameters<typeof scoreView>[0]["trait"], o = {}) => scoreView({ ...base, trait, ...o });
    expect(of("fillers").cards.map((c) => [c.name, c.value, c.unit, c.means])).toEqual([["Pace", "145", "a minute", "easy to follow"], ["Pausing", "0", "clean pauses", "stop where a sentence ends"]]);
    for (const trait of ["fillers", "pace", "pause"] as const) expect(of(trait).apart, trait).toBeNull();
    for (const trait of ["repairs", "range"] as const) expect(of(trait).apart, trait).toEqual(of(trait).fact);
    /* yesterday's one thing is always answered, whatever it was about */
    const fact = answerFact({ kind: "fast", word: null, now: 150, before: 190, held: true });
    expect(of("fillers", { fact }).apart).toEqual(fact);
  });
  it("is the answer to yesterday’s cue on the day there is one", () => {
    const fact = answerFact({ kind: "filler", word: "like", now: 4, before: 9, held: true });
    expect(scoreView({ ...base, fact }).fact).toEqual({ value: "4", label: "“like”", means: "down from 9", ink: "pink" });
  });
  it("has a skill that got better beside it where one did, and says that instead of the plain fact", () => {
    const better = { title: "Fewer ums and likes", line: "6.1 to 3.8 a minute" };
    const v = scoreView({ ...base, better });
    expect(v.better).toEqual(better);
    expect(v.told).toContain("Fewer ums and likes, 6.1 to 3.8 a minute");
    expect(v.told).not.toContain("words a minute");
  });
});

describe("after words the support line came up for", () => {
  const heavy = { ...base, plain: true, kept: "This one still counts for today." };
  it("is the score and what it is: nothing earned, nothing held against anything, nothing counted at them", () => {
    const all = scoreView({ ...heavy, usual: 600, best: { past: 640 }, boss: { last: 500, beaten: true }, lost: "The mic went at 0:34.", better: { title: "Steadier", line: "74 to 80 out of 100" } });
    expect(all).toEqual({ stars: 0, goals: starGoals(62), rest: null, big: { kind: "score", value: 665 }, under: "Your score, out\u00a0of\u00a01000", tone: null, more: null, earned: null, ums: null, better: null, fact: null, apart: null, cards: [], told: "Your score, 665 of 1000." });
  });
  it("where there is none, says that it is kept, and never how much more to say or what a score would cost", () => {
    for (const why of [{ scorable: false }, { capped: true }, {}]) {
      const none = scoreView({ ...heavy, ...why, index: null, metrics: metrics({ substance: { wordCount: 5, distinctRatio: 1 } as RepMetrics["substance"] }) });
      expect(none).toMatchObject({ stars: 0, rest: null, big: { kind: "none", title: "It’s kept" }, under: "This one isn’t scored.", more: null, ums: null, fact: null, told: "It’s kept. This one isn’t scored." });
    }
    /* nothing stored it, so nothing says it is kept */
    expect(scoreView({ ...heavy, index: null, kept: null })).toMatchObject({ big: { kind: "none", title: "That one’s not scored" }, under: "", told: "That one’s not scored." });
  });
});

describe("the stars at rest", () => {
  const m = (fillerCount: number, repairCount: number, stars: 0 | 1 | 2 | 3, durationS = 62) => ({ fillerCount, repairCount, stars, durationS });
  const said = (word: string, n: number) => Array.from({ length: n }, () => ({ word }));
  it("say what the last was for when they are all in", () => {
    expect(restGoal(m(2, 0, 3))).toEqual({ text: starGoals(62)[2], met: true });
    expect(restGoal(m(0, 0, 0, 9))).toBeNull();
  });
  it("otherwise count what the stars count, all of it and nothing else, and say what the next one takes", () => {
    /* a judge had 3 um and 1 like, 3 restarts nobody told them of, and “under 5” over a 4 */
    expect(restGoal({ ...m(4, 3, 2), fillers: [...said("um", 3), ...said("like", 1)] })).toEqual({ text: "7 ums, likes and restarts. Under 4 for the next star.", met: false });
    expect(restGoal({ ...m(5, 0, 2), fillers: said("um", 5) })?.text).toBe("5 ums. Under 4 for the next star.");
    expect(restGoal({ ...m(20, 0, 1), fillers: [...said("um", 19), ...said("like", 1)] })?.text).toBe("20 ums and likes. Under 12 for the next star.");
    expect(restGoal({ ...m(4, 0, 2), fillers: said("like", 4) })?.text).toBe("4 likes. Under 4 for the next star.");
    expect(restGoal({ ...m(4, 1, 2), fillers: said("um", 4) })?.text).toBe("5 ums and restarts. Under 4 for the next star.");
    /* and names nothing that is not in it */
    expect(restGoal({ ...m(7, 0, 2), fillers: [...said("um", 3), ...said("basically", 3), ...said("like", 1)] })?.text).toBe("7 filler words. Under 4 for the next star.");
    expect(restGoal({ ...m(4, 1, 2), fillers: [...said("um", 2), ...said("you know", 2)] })?.text).toBe("5 filler words and restarts. Under 4 for the next star.");
    expect(restGoal(m(0, 4, 2))?.text).toBe("4 restarts. Under 4 for the next star.");
    /* one that was so short that the next takes none at all */
    expect(restGoal({ ...m(1, 0, 2, 10), fillers: said("um", 1) })?.text).toBe("1 um. The next star takes none.");
  });
  it("never have more in the count than stands in the row under it", () => {
    for (const [ums, restarts] of [[4, 3], [0, 2], [6, 0], [1, 1]]) {
      const v = scoreView({ ...base, metrics: metrics({ fillerCount: ums, fillers: said("um", ums).map((f, t) => ({ ...f, t })), repairCount: restarts }) });
      expect(Number(/^\d+/.exec(v.rest!.text)![0])).toBe(v.ums!.n + Number(/^\d+/.exec(v.ums!.restarts ?? "0")![0]));
    }
  });
});

it("says all of it once, for somebody who cannot see it arrive", () => {
  expect(plain(scoreView({ ...base, usual: 656 }).told)).toBe("Your score, 665 of 1000. Your usual score is 656. 2 of 3 stars. 4 ums, 1 restart. 145 words a minute, easy to follow.");
  expect(plain(scoreView({ ...base, index: null, capped: true }).told)).toBe("Stars only: you’ve had today’s 3 scores. More at midnight. 2 of 3 stars. 4 ums, 1 restart. 145 words a minute, easy to follow.");
});
