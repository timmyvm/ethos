import { describe, expect, it } from "vitest";
import { PAINS } from "@/content/portfolio";
import type { TraitId } from "@/content/traits";
import {
  baselineTake, BEST_ETHOS, clock, earnedLine, firstAnswers, glanceTrait, inHisWords, KEPT_LINE, ladderCue, lessonTakes, practiceCount, wonHead, type PracticeTake,
} from "./glance";
import { threeCounts } from "./groove-note";
import type { RepMetrics } from "./metrics";
import { heldPauseMarks } from "./pause-mark";
import { MOST_PAUSES, type RewardMoment } from "./rewards";
import { DIMENSION_NAME } from "./dimension-rows";
import { traitLevels, type LevelUp, type TraitKey } from "./traits";

const PAUSES = [
  { t: 2.1, len: 1.2, kind: "pre", verdict: "landing" },
  { t: 20, len: 1.4, kind: "mid", verdict: "searching" },
  { t: 31, len: 1.5, kind: "pre", verdict: "landing" },
  { t: 44, len: 0.4, kind: "beat" },
  { t: 58, len: 1.1, kind: "pre", verdict: "landing" },
] as unknown as RepMetrics["pauses"];
const record = (headline: string): RewardMoment => ({ headline, detail: "" });

describe("what a recording was for", () => {
  it("is its lesson's skill, then Today's, then fillers", () => {
    expect(glanceTrait({ lessonId: "lesson:the-cold-open:1" })).toBe("fillers");
    expect(glanceTrait({ lessonId: "lesson:the-landing:2" })).toBe("pause");
    expect(glanceTrait({ lessonId: "topic:t5", practice: { trait: "pace" } })).toBe("pace");
    expect(glanceTrait({ lessonId: "game:qa:qa2" })).toBe("fillers");
  });
});

describe("the first one", () => {
  it("is the first scored recording only: a later one, one not scored or a game is not it", () => {
    const at = { repCountBefore: 0, ethosIndex: 640, previousIndex: null };
    expect(baselineTake(at)).toBe(true);
    expect(baselineTake({ ...at, repCountBefore: 1 })).toBe(false);
    expect(baselineTake({ ...at, previousIndex: 610 })).toBe(false);
    expect(baselineTake({ ...at, ethosIndex: null })).toBe(false);
    /* not known is never first */
    expect(baselineTake({ ...at, repCountBefore: null })).toBe(false);
    expect(baselineTake({ ...at, game: true })).toBe(false);
  });
  it("answers what they said bothers them, in the skill he said he would count for it", () => {
    for (const pain of PAINS) expect(firstAnswers({ said: pain.said }), pain.label).toBe(pain.trait === "fillers" ? null : pain.trait);
    for (const said of [null, undefined, "", "something else"]) expect(firstAnswers({ said }), String(said)).toBeNull();
  });
  it("answers nothing on one too short to score, or past the day's scored ones", () => {
    expect(firstAnswers({ said: "rushing", scorable: false })).toBeNull();
    expect(firstAnswers({ said: "rushing", capped: true })).toBeNull();
  });
});

describe("what it won that is worth the heading", () => {
  const ups = (...of: [TraitKey, number][]): LevelUp[] => of.map(([key, to]) => ({ key, from: to - 1, to, paid: 66, more: 7 }));
  it("is a game's level with what that level is, in the words of whoever plays it", () => {
    const moment = { headline: "Level 2 is open", detail: "Demos cuts in twice." } as const;
    expect(wonHead({ ladderMoment: moment, levelUp: ups(["pace", 3]) })).toEqual({ title: "Level 2 is open", line: "I cut in twice." });
    expect(wonHead({ ladderMoment: { headline: "Q&A mastered", detail: "Three days at level 3, three stars each." } })).toEqual({ title: "Q&A mastered", line: "Three days at level 3, three stars each." });
  });
  it("is one skill's new level, and what the next one takes in recordings like it", () => {
    expect(wonHead({ levelUp: ups(["pace", 3]) })).toEqual({ title: "Level 3 in Pace", line: "7 more like this one for level 4." });
    expect(wonHead({ levelUp: [{ key: "repairs", from: 1, to: 2, paid: 100, more: 1 }] })).toEqual({ title: "Level 2 in Restarts", line: "One more like this one for level 3." });
    /* twenty three of them is no news: the line is left to him */
    expect(wonHead({ levelUp: [{ key: "fillers", from: 5, to: 6, paid: 20, more: 23 }] })).toEqual({ title: "Level 6 in Fillers", line: null });
    expect(wonHead({})).toBeNull();
    expect(wonHead({ levelUp: [] })).toBeNull();
  });
  /* "Pausing reached level 2, Restarts level 2 and 1 more." reads like a log. */
  it("says how many went up when it is more than one, and names every one of them with its level", () => {
    expect(wonHead({ levelUp: ups(["pause", 2], ["repairs", 2]) })).toEqual({ title: "Two skills went up", line: "Pausing and Restarts, both to level 2." });
    expect(wonHead({ levelUp: ups(["pause", 1], ["pace", 1], ["range", 1]) })).toEqual({ title: "Three skills went up", line: "Pausing, Pace and Variety, all to level 1." });
    expect(wonHead({ levelUp: ups(["pace", 3], ["pause", 2]) })?.line).toBe("Pace to level 3, Pausing to level 2.");
    expect(wonHead({ levelUp: ups(["pace", 3], ["range", 3], ["pause", 2], ["fillers", 2], ["repairs", 1]) })?.line).toBe("Pace and Variety to level 3, Pausing and Fillers to level 2, Restarts to level 1.");
    const nine = traitLevels([]).map((t) => t.key);
    const all = wonHead({ levelUp: ups(...nine.map((k): [TraitKey, number] => [k, 1])) })!;
    expect(all.title).toBe("Nine skills went up");
    for (const k of nine) expect(all.line).toContain(DIMENSION_NAME[k]);
    /* it is the line under a heading: three lines of a phone at the most */
    expect(all.line!.length).toBeLessThanOrEqual(110);
  });
  it("says about himself what the engine says about Demos, and nothing else", () => {
    expect(inHisWords("After Demos cut in at 0:17, you spoke 12s clean.")).toBe("After I cut in at 0:17, you spoke 12s clean.");
    expect(inHisWords("held after he cut in")).toBe("held after I cut in");
    expect(inHisWords("Demos asks one follow-up.")).toBe("I ask one follow-up.");
    expect(inHisWords("The question shows when you press Record.")).toBe("The question shows when you press Record.");
  });
});

describe("the one other thing it earned", () => {
  it("is a record at what it was for, then a game's best round", () => {
    const bests = [record("Cleanest recording yet"), record("Best round yet")];
    expect(earnedLine({ bests, trait: "fillers" })).toBe("Cleanest recording yet");
    expect(earnedLine({ bests, trait: "pace" })).toBe("Best round yet");
    expect(earnedLine({ bests: [record(MOST_PAUSES)], trait: "pause" })).toBe(MOST_PAUSES);
  });
  it("leaves another skill's record to Every number, and a new best number to the score that has just said it", () => {
    expect(earnedLine({ bests: [record(MOST_PAUSES)], trait: "fillers" })).toBeNull();
    expect(earnedLine({ bests: [record(BEST_ETHOS)], trait: "fillers" })).toBeNull();
  });
  it("is what the camera made of it, when nothing was won, and says up only when it is", () => {
    expect(earnedLine({ bests: [], trait: "fillers", presence: { score: 720, previous: 680 } })).toBe("Your Presence was 720, up 40");
    expect(earnedLine({ bests: [], trait: "fillers", presence: { score: 640, previous: 680 } })).toBe("Your Presence was 640");
    expect(earnedLine({ bests: [], trait: "fillers", presence: { score: 640, previous: null } })).toBe("Your Presence was 640");
    expect(earnedLine({ bests: [], trait: "fillers" })).toBeNull();
  });
});

it("says what a game's count means, never the count alone", () => {
  expect(ladderCue("1 of 2 counted. One more opens level 2.")).toBe("One more round opens level 2.");
  expect(ladderCue("1 of 2 counted. One more on another day opens level 3.")).toBe("Another day’s round opens level 3.");
  expect(ladderCue("0 of 2 counted. Two on two different days open level 2.")).toBe("Two days’ rounds open level 2.");
  expect(ladderCue("2 of 3 days at three stars. One more masters Q&A.")).toBe("One more masters Q&A.");
  expect(ladderCue("3 of 3 days at three stars.")).toBeNull();
});

describe("a lesson's three", () => {
  const row = (n: number, fillers: number, pauses: unknown[] = [], wpm = 140, index: number | null = 650) => ({
    lesson_id: `lesson:the-cold-open:${n}`, filler_count: fillers, pauses: pauses as RepMetrics["pauses"], wpm, ethos_index: index,
  });
  const current: PracticeTake = { fillers: 3, pauses: PAUSES, wpm: 145, index: 689 };
  const counts = (trait: TraitId, takes: PracticeTake[]) => threeCounts(trait, takes.map((t) => practiceCount(trait, t)));

  it("is the newest recording of each, and this one off the screen", () => {
    const takes = lessonTakes({ lessonId: "the-cold-open", of: 3, practice: 3, current, rows: [row(1, 6), row(1, 4), row(2, 4), row(3, 9)] })!;
    expect(takes.map((t) => t.fillers)).toEqual([4, 4, 3]);
    expect(counts("fillers", takes)).toBe("4, 4 and 3 fillers");
  });
  it("counts a practice said about another topic, which is filed under it all the same", () => {
    const takes = lessonTakes({ lessonId: "the-cold-open", of: 3, practice: 3, current, rows: [row(1, 4), { ...row(2, 5), lesson_id: "lesson:the-cold-open:2:t212" }, { ...row(1, 9), lesson_id: "lesson:the-coldest-open:1" }] });
    expect(takes?.map((t) => t.fillers)).toEqual([4, 5, 3]);
  });
  it("is not done while one of them has no recording", () => {
    expect(lessonTakes({ lessonId: "the-cold-open", of: 3, practice: 3, current, rows: [row(1, 4)] })).toBeNull();
  });
  it("counts each in the lesson's own skill, and a score is only ever called a score", () => {
    const takes: PracticeTake[] = [
      { fillers: 5, pauses: [{ t: 2, len: 1.2, kind: "pre", verdict: "landing" }] as unknown as RepMetrics["pauses"], wpm: 152, index: 640 },
      { fillers: 4, pauses: [], wpm: 148, index: 652 },
      current,
    ];
    expect(practiceCount("pause", current)).toBe(heldPauseMarks(PAUSES).landed);
    expect(counts("pause", takes)).toBe("1, 0 and 3 clean pauses");
    expect(counts("pace", takes)).toBe("152, 148 and 145 words a minute");
    expect(counts("repairs", takes)).toBe("scores of 640, 652 and 689");
    expect(counts("range", [...takes.slice(0, 2), { ...current, index: null }])).toBeNull();
  });
});

it("writes a second of a recording as minutes and seconds, and never before it began", () => {
  expect([0, 2.4, 59.9, 60, 61.2, 3601, -1].map(clock)).toEqual(["0:00", "0:02", "0:59", "1:00", "1:01", "60:01", "0:00"]);
});

it("says a short one still counts as a fact, with nothing to win and nothing to lose", () => {
  expect(KEPT_LINE).not.toMatch(/!|—|\b(lose|lost|broke|break|save)\b/i);
});
