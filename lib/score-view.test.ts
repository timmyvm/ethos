import { describe, expect, it } from "vitest";
import { computeMetrics, starGoals, type Pause, type RepMetrics } from "./metrics";
import { CAPPED_SHEET } from "./allowance-copy";
import { against, NO_READ, restGoal, scoreView, sheetNote } from "./score-view";

const metrics = (o: Partial<RepMetrics> = {}): RepMetrics => ({ ...computeMetrics([], 62), durationS: 62, wpm: 145, fillerCount: 4, fillers: [2, 7, 10, 15].map((t) => ({ word: "um", t })), pauses: [], repairCount: 1, stars: 2, substance: { wordCount: 121, distinctRatio: 0.62, repeatShare: 0 } as RepMetrics["substance"], ...o });
const base = { metrics: metrics(), scorable: true, index: 665, trait: "fillers" as const };

describe("the number and the line under it", () => {
  it("says what it is on a first one, and holds every other against their usual", () => {
    expect(scoreView(base)).toMatchObject({ big: { kind: "score", value: 665 }, under: "Your Ethos number, out of 1000", up: false });
    /* one from the Log says when it was: "Your Ethos number" is the one on Today */
    expect(scoreView({ ...base, day: "that day" }).under).toBe("Out of 1000, that day");
    expect(scoreView({ ...base, day: "that day", plain: true }).under).toBe("Out of 1000, that day");
    expect(scoreView({ ...base, day: "that day", best: { past: null } }).under).toBe("Your best yet");
    expect(scoreView({ ...base, usual: 656 })).toMatchObject({ under: "9 over your usual", up: true });
    expect(scoreView({ ...base, usual: 677 })).toMatchObject({ under: "12 under your usual", up: false });
    expect(scoreView({ ...base, usual: 665 })).toMatchObject({ under: "Right on your usual", up: false });
  });
  it("says a best first, with the one it passed where that is known", () => {
    expect(scoreView({ ...base, usual: 656, best: { past: 660 } })).toMatchObject({ under: "Your best yet, past 660", up: true });
    expect(scoreView({ ...base, best: { past: null } }).under).toBe("Your best yet");
  });
  it("says a boss is beaten, and by how much, or how far short it was, and what a first is for", () => {
    const boss = { last: 610, covered: 3, of: 4 };
    expect(scoreView({ ...base, usual: 640, boss: { ...boss, beaten: true } })).toMatchObject({ under: "Boss beaten", more: "55 over your last", won: true, up: false, facts: [{ value: "4" }, { value: "3 of 4", label: "points covered" }] });
    expect(scoreView({ ...base, boss: { ...boss, last: 678 } })).toMatchObject({ under: "13 short of your last boss", more: null, won: false, up: false });
    expect(scoreView({ ...base, boss: { ...boss, last: null } })).toMatchObject({ under: "Your first weekly boss", more: "The next one has 665 to beat", won: false });
    expect(scoreView({ ...base, best: { past: 640 }, boss: { ...boss, beaten: true } })).toMatchObject({ under: "Boss beaten", more: "Your best yet, past 640" });
    /* nobody knows what the last one was: so nothing is said about it */
    expect(scoreView({ ...base, boss: { ...boss, last: undefined } })).toMatchObject({ under: "Your Ethos number, out of 1000", more: null });
    /* aloud it is all there once */
    expect(scoreView({ ...base, boss: { ...boss, beaten: true } }).told).toBe("Your Ethos number, 665 of 1000. Boss beaten. 2 of 3 stars. 4 ums, 3 of 4 points covered. 55 over your last.");
  });
  it("says so where a boss has a number and its points were never checked, and what the mic did first", () => {
    const boss = { last: null, covered: null, of: 0 };
    expect(scoreView({ ...base, boss: { ...boss, last: 678 } }).more).toBe("I couldn’t check the points this time.");
    expect(scoreView({ ...base, boss: { ...boss, last: 640, beaten: true } })).toMatchObject({ under: "Boss beaten", more: "25 over your last. I couldn’t check the points this time." });
    expect(scoreView({ ...base, boss })).toMatchObject({ under: "Your first weekly boss", more: "The next one has 665 to beat. I couldn’t check the points this time.", facts: [{ value: "4" }, { label: "words a minute" }] });
    expect(scoreView({ ...base, boss, lost: "The mic went at 0:34." }).more).toBe("The mic went at 0:34.");
    /* past the day's scores there is no number either, and that is what is said */
    expect(scoreView({ ...base, boss, index: null, capped: true }).more).toBeNull();
  });
  it("on one from the Log, says it was beaten and nothing about a last one that has changed since", () => {
    const boss = { last: undefined, covered: 3, of: 4 };
    expect(scoreView({ ...base, day: "that day", boss: { ...boss, beaten: true } })).toMatchObject({ under: "Boss beaten", more: "Out of 1000, that day", won: true });
    expect(scoreView({ ...base, day: "that day", boss })).toMatchObject({ under: "Out of 1000, that day", more: null, won: false });
    expect(scoreView({ ...base, day: "that day", boss, best: { past: null } })).toMatchObject({ under: "Your best yet", up: true });
  });
  it("says a jump is partly the new scoring, and where the mic went, under the number", () => {
    expect(scoreView({ ...base, rules: "About 20 of that is the scoring." }).more).toBe("About 20 of that is the scoring.");
    expect(scoreView({ ...base, lost: "The mic went at 0:34." }).more).toBe("The mic went at 0:34.");
  });
});

describe("where there is no number", () => {
  it("never makes one up: it says why, when, and that everything else was still counted", () => {
    const capped = scoreView({ ...base, index: null, capped: true });
    expect(capped.big).toEqual({ kind: "none", title: "That one’s not scored" });
    expect(capped.under).toBe("3 of 3 scored today. More at midnight.");
    expect(capped.facts).toHaveLength(2);
    expect(capped.stars).toBe(2);
    expect(scoreView({ ...base, index: null, capped: "then" }).under).toMatch(/scored that day/);
    const unread = scoreView({ ...base, index: null });
    expect(unread.big).toEqual({ kind: "none", title: "No number this time" });
    expect(unread.under).toMatch(/Everything I counted is here/);
  });
  it("counts the words of one too short, and how many more it takes", () => {
    const v = scoreView({ ...base, scorable: false, index: null, metrics: metrics({ stars: 0, substance: { wordCount: 12, distinctRatio: 0.9 } as RepMetrics["substance"] }), kept: "This one still counts for today." });
    expect(v).toMatchObject({ stars: 0, rest: null, big: { kind: "words", value: 12 }, under: "words. 8 more and I can score it.", more: "This one still counts for today.", facts: [] });
    expect(scoreView({ ...base, scorable: false, index: null, metrics: metrics({ substance: { wordCount: 1, distinctRatio: 1 } as RepMetrics["substance"] }) }).under).toMatch(/^word\. 19 more/);
    /* enough words, and nearly all the same one */
    expect(scoreView({ ...base, scorable: false, index: null, metrics: metrics({ substance: { wordCount: 31, distinctRatio: 0.1 } as RepMetrics["substance"] }) })).toMatchObject({ big: { kind: "none" }, under: "Mostly the same few words. Try new ones." });
  });
});

describe("what was counted", () => {
  const second = (trait: Parameters<typeof scoreView>[0]["trait"], m: Partial<RepMetrics> = {}) => scoreView({ ...base, trait, metrics: metrics(m) }).facts[1];
  it("is the fillers, and the thing the recording was for", () => {
    expect(scoreView(base).facts).toEqual([{ value: "4", label: "ums", ink: "pink" }, { value: "145", label: "words a minute", ink: "teal" }]);
    expect(second("pause", { pauses: [{ t: 9, len: 1, kind: "pre", verdict: "landing" }, { t: 20, len: 1, kind: "mid" }] as unknown as Pause[] })).toEqual({ value: "1", label: "clean pause", ink: "blue" });
    expect(second("repairs")).toEqual({ value: "1", label: "sentence restarted", ink: "amber" });
    expect(second("range")).toEqual({ value: "62%", label: "different words", ink: "violet" });
    expect(scoreView({ ...base, round: { number: "1.2s", note: "held after I cut in" } }).facts[1]).toEqual({ value: "1.2s", label: "held after I cut in", ink: "ink" });
  });
  it("calls them fillers as soon as one of them was not an um", () => {
    expect(scoreView({ ...base, metrics: metrics({ fillers: [{ word: "um", t: 1 }, { word: "like", t: 2 }], fillerCount: 2 }) }).facts[0].label).toBe("fillers");
    expect(scoreView({ ...base, metrics: metrics({ fillers: [], fillerCount: 0 }) }).facts[0]).toMatchObject({ value: "0", label: "fillers" });
  });
});

describe("after words the support line came up for", () => {
  const plain = { ...base, plain: true, kept: "This one still counts for today." };
  it("is the number and what it is: nothing earned, nothing held against anything, nothing counted at them", () => {
    const all = scoreView({ ...plain, usual: 600, best: { past: 640 }, boss: { last: 500, covered: 1, of: 4, beaten: true }, round: { number: "1.2s", note: "held" }, rules: "About 20 of that is the scoring.", lost: "The mic went at 0:34." });
    expect(all).toEqual({ stars: 0, goals: starGoals(62), rest: null, big: { kind: "score", value: 665 }, under: "Your Ethos number, out of 1000", up: false, won: false, more: null, facts: [], told: "Your Ethos number, 665 of 1000." });
  });
  it("where there is none, says that it is kept, and never how much more to say or what a score would cost", () => {
    for (const why of [{ scorable: false }, { capped: true }, {}]) {
      const none = scoreView({ ...plain, ...why, index: null, metrics: metrics({ substance: { wordCount: 5, distinctRatio: 1 } as RepMetrics["substance"] }) });
      expect(none).toMatchObject({ stars: 0, rest: null, big: { kind: "none", title: "It’s kept" }, under: "This one isn’t scored.", more: null, facts: [], told: "It’s kept. This one isn’t scored." });
    }
    /* nothing stored it, so nothing says it is kept */
    expect(scoreView({ ...plain, index: null, kept: null })).toMatchObject({ big: { kind: "none", title: "That one’s not scored" }, under: "", told: "That one’s not scored." });
  });
});

describe("the stars at rest", () => {
  it("say what the last was for when they are all in, and what the next one asks when they are not", () => {
    expect(restGoal({ fillerCount: 2, repairCount: 0, durationS: 62, stars: 3 })).toEqual({ text: starGoals(62)[2], met: true });
    expect(restGoal({ fillerCount: 5, repairCount: 0, durationS: 62, stars: 2 })).toEqual({ text: "2 fewer fillers for the next star", met: false });
    expect(restGoal({ fillerCount: 20, repairCount: 0, durationS: 62, stars: 1 })).toEqual({ text: "Next star: under 12 fillers and restarts", met: false });
    /* of what they said, and restarts only where there were not the fillers for it */
    expect(restGoal({ fillerCount: 1, repairCount: 4, durationS: 62, stars: 2 })?.text).toBe("2 fewer fillers or restarts for the next star");
    expect(restGoal({ fillerCount: 0, repairCount: 4, durationS: 62, stars: 2 })?.text).toBe("1 fewer restart for the next star");
    expect(restGoal({ fillerCount: 0, repairCount: 0, durationS: 9, stars: 0 })).toBeNull();
  });
});

it("says all of it once, for somebody who cannot see it arrive", () => {
  expect(scoreView({ ...base, usual: 656 }).told).toBe("Your Ethos number, 665 of 1000. 9 over your usual. 2 of 3 stars. 4 ums, 145 words a minute.");
  expect(against(0, "your usual")).toBe("Right on your usual");
});

describe("what stands over every number, where his read is not under it", () => {
  it("says why, and never says a read went missing where none was ever due", () => {
    expect(sheetNote({ scorable: true, capped: false, read: true })).toBeNull();
    expect(sheetNote({ scorable: true, capped: false, read: false })).toBe(NO_READ);
    expect(sheetNote({ scorable: true, capped: true, read: false })).toBe(CAPPED_SHEET);
    expect(sheetNote({ scorable: false, capped: false, read: false })).toBeNull();
  });
});
