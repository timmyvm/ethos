import { describe, expect, it } from "vitest";
import { answerFact } from "./heard";
import { computeMetrics, starGoals, type Pause, type RepMetrics } from "./metrics";
import { against, factOf, restGoal, scoreView } from "./score-view";

const metrics = (o: Partial<RepMetrics> = {}): RepMetrics => ({ ...computeMetrics([], 62), durationS: 62, wpm: 145, fillerCount: 4, fillers: [2, 7, 10, 15].map((t) => ({ word: "um", t })), pauses: [], repairCount: 1, stars: 2, substance: { wordCount: 121, distinctRatio: 0.62, repeatShare: 0 } as RepMetrics["substance"], ...o });
const base = { metrics: metrics(), scorable: true, index: 665, trait: "fillers" as const };
/** as it is read: a space that holds two words together is a space */
const plain = (s: string | null | undefined) => (s ?? "").replace(/\u00a0/g, " ");

describe("the number and the line under it", () => {
  it("says what it is on a first one, and holds every other against their usual", () => {
    expect(scoreView(base)).toMatchObject({ big: { kind: "score", value: 665 }, under: "Out of 1000. This is the one to beat.", tone: null });
    // one before it that this phone could not read: it is held against that, and never called the first
    expect(scoreView({ ...base, first: false }).under).toBe("Out of 1000.");
    expect(scoreView({ ...base, first: false, last: 600 })).toMatchObject({ under: "65 over your last one", tone: "up" });
    expect(scoreView({ ...base, usual: 656 })).toMatchObject({ under: "9 over your usual", tone: "up" });
    expect(scoreView({ ...base, usual: 665 })).toMatchObject({ under: "Right on your usual", tone: null });
  });
  it("never says they are under anything: only what their usual is", () => {
    expect(scoreView({ ...base, usual: 677 })).toMatchObject({ under: "Your usual is 677", tone: null });
    for (const was of [666, 700, 990]) expect(scoreView({ ...base, usual: was }).told).not.toMatch(/under|below|short of|down/i);
    expect(against(640, 665, "your last one")).toBe("Your last one was 665");
  });
  it("says a best first, with the one it passed where that is known", () => {
    expect(plain(scoreView({ ...base, usual: 656, best: { past: 660 } }).under)).toBe("Your best yet, past 660");
    expect(scoreView({ ...base, usual: 656, best: { past: 660 } }).tone).toBe("up");
    expect(scoreView({ ...base, best: { past: null } }).under).toBe("Your best yet");
  });
  it("says a boss is beaten in gold, in words, and what the last one was where he is not", () => {
    expect(scoreView({ ...base, usual: 640, best: { past: 640 }, boss: { last: 610, beaten: true } })).toMatchObject({ under: "You beat him", tone: "won", more: null });
    expect(scoreView({ ...base, boss: { last: 678 } })).toMatchObject({ under: "Your last boss was 678", tone: null });
    expect(scoreView({ ...base, boss: { last: 640 } }).under).toBe("25 over your last boss");
    expect(scoreView({ ...base, boss: { last: null } }).under).toBe("Out of 1000. The next one has 665 to beat.");
    /* nobody knows what the last one was: so nothing is said about it */
    expect(scoreView({ ...base, boss: { last: undefined } }).under).toBe("Out of 1000.");
  });
  it("on one looked at again says when it was, and keeps what it won beside that", () => {
    const that = { ...base, day: "that day" };
    expect(plain(scoreView(that).under)).toBe("Out of 1000, that day");
    expect(plain(scoreView({ ...that, plain: true }).under)).toBe("Out of 1000, that day");
    expect(scoreView({ ...that, best: { past: null } })).toMatchObject({ earned: "Your best yet", tone: null });
    expect(scoreView({ ...that, best: { past: null }, boss: { last: undefined, beaten: true } }).earned).toBe("You beat him");
    expect(scoreView(that).earned).toBeNull();
  });
  it("says where the mic went, under the number", () => {
    expect(scoreView({ ...base, lost: "The mic went at 0:34." }).more).toBe("The mic went at 0:34.");
  });
});

describe("where there is no number", () => {
  it("past the day's three makes the ums the number, because that is what the stars are for, and says when there is one again", () => {
    const capped = scoreView({ ...base, index: null, capped: true });
    expect(capped).toMatchObject({ big: { kind: "ums", value: 4 }, under: "ums", more: "No number today: you’ve had your 3. More at midnight.", stars: 2, ums: null });
    expect(capped.fact).not.toBeNull();
    expect(scoreView({ ...base, index: null, capped: "then" }).more).toBe("No number that day: you’d had your 3.");
    expect(scoreView({ ...base, index: null, capped: true, metrics: metrics({ fillerCount: 0, fillers: [] }) })).toMatchObject({ big: { kind: "none", title: "Not one um" }, under: "Or like, or you know." });
  });
  it("never makes one up where his read of it did not come", () => {
    expect(scoreView({ ...base, index: null })).toMatchObject({ big: { kind: "none", title: "No number this time" }, under: "My read of it didn’t come through. What I counted is here." });
  });
  it("counts the words of one too short, and says what it takes", () => {
    const words = (wordCount: number, distinctRatio = 0.9) => metrics({ stars: 0, substance: { wordCount, distinctRatio } as RepMetrics["substance"] });
    const v = scoreView({ ...base, scorable: false, index: null, metrics: words(12), kept: "This one still counts for today." });
    expect(v).toMatchObject({ stars: 0, rest: null, big: { kind: "none", title: "Too short to score" }, under: "12 words. It takes 20.", more: "This one still counts for today.", ums: null, fact: null });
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
  it("is the ums, which they were, and one thing more with what it means", () => {
    expect(scoreView(base)).toMatchObject({ ums: { n: 4, which: "ums" }, fact: { value: "145", label: "words a minute", means: "easy to follow", ink: "teal" } });
    expect(plain(scoreView({ ...base, metrics: metrics({ fillers: [{ word: "um", t: 1 }, { word: "like", t: 2 }, { word: "um", t: 3 }], fillerCount: 3 }) }).ums?.which)).toBe("2 um, 1 like");
  });
  it("is of what the recording was for", () => {
    expect(second("pause", { pauses: [{ t: 9, len: 1, kind: "pre", verdict: "landing" }, { t: 20, len: 1, kind: "mid" }] as unknown as Pause[] })).toEqual({ value: "1", label: "clean pause", means: "after a full sentence", ink: "blue" });
    expect(second("repairs")).toMatchObject({ value: "1", label: "sentence restarted", ink: "amber" });
    expect(second("range")).toMatchObject({ value: "62%", label: "different words", ink: "violet" });
    expect(second("pace", { wpm: 190 }).means).toBe("a lot to keep up with");
  });
  it("is the answer to yesterday’s cue on the day there is one", () => {
    const fact = answerFact({ kind: "filler", word: "like", now: 4, before: 9, held: true });
    expect(scoreView({ ...base, fact }).fact).toEqual({ value: "4", label: "“like”", means: "down from 9", ink: "pink" });
  });
});

describe("after words the support line came up for", () => {
  const heavy = { ...base, plain: true, kept: "This one still counts for today." };
  it("is the number and what it is: nothing earned, nothing held against anything, nothing counted at them", () => {
    const all = scoreView({ ...heavy, usual: 600, best: { past: 640 }, boss: { last: 500, beaten: true }, lost: "The mic went at 0:34." });
    expect(all).toEqual({ stars: 0, goals: starGoals(62), rest: null, big: { kind: "score", value: 665 }, under: "Out of 1000.", tone: null, more: null, earned: null, ums: null, fact: null, told: "Your Ethos number, 665 of 1000." });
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
  it("say what the last was for when they are all in, and what the next one asks when they are not", () => {
    expect(restGoal(m(2, 0, 3))).toEqual({ text: starGoals(62)[2], met: true });
    expect(restGoal(m(5, 0, 2))).toEqual({ text: "2 fewer ums and likes for the next star", met: false });
    expect(restGoal({ ...m(5, 0, 2), fillers: Array.from({ length: 5 }, (_, i) => ({ word: "um", t: i })) })?.text).toBe("2 fewer ums for the next star");
    expect(restGoal(m(20, 0, 1))).toEqual({ text: "Under 12 ums and likes for the next star", met: false });
    /* restarts only where there were not the ums for it */
    expect(restGoal(m(0, 4, 2))?.text).toBe("1 fewer restart for the next star");
    expect(restGoal(m(0, 0, 0, 9))).toBeNull();
  });
});

it("says all of it once, for somebody who cannot see it arrive", () => {
  expect(scoreView({ ...base, usual: 656 }).told).toBe("Your Ethos number, 665 of 1000. 9 over your usual. 2 of 3 stars. 4 ums, 145 words a minute, easy to follow.");
  expect(plain(scoreView({ ...base, index: null, capped: true }).told)).toMatch(/^4 ums\. 2 of 3 stars\. 145 words a minute, easy to follow\. No number today/);
});
