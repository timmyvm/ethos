import { describe, expect, it } from "vitest";
import { PAINS } from "@/content/portfolio";
import type { TraitId } from "@/content/traits";
import { baselineTake, clock, firstAnswers, glanceTrait, KEPT_LINE, lessonTakes, practiceCount, presenceLine, type PracticeTake } from "./glance";
import { threeCounts } from "./groove-note";
import type { RepMetrics } from "./metrics";
import { heldPauseMarks } from "./pause-mark";

const PAUSES = [
  { t: 2.1, len: 1.2, kind: "pre", verdict: "landing" },
  { t: 20, len: 1.4, kind: "mid", verdict: "searching" },
  { t: 31, len: 1.5, kind: "pre", verdict: "landing" },
  { t: 44, len: 0.4, kind: "beat" },
  { t: 58, len: 1.1, kind: "pre", verdict: "landing" },
] as unknown as RepMetrics["pauses"];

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

it("says what the camera made of it, and up only when it is", () => {
  expect(presenceLine({ score: 720, previous: 680 })).toBe("Your Presence was 720, up 40");
  expect(presenceLine({ score: 640, previous: 680 })).toBe("Your Presence was 640");
  expect(presenceLine({ score: 640, previous: null })).toBe("Your Presence was 640");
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
    expect(counts("fillers", takes)).toBe("4, then 4, then 3 ums and likes");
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
    expect(counts("pause", takes)).toBe("1, then 0, then 3 clean pauses");
    expect(counts("pace", takes)).toBe("152, then 148, then 145 words a minute");
    expect(counts("repairs", takes)).toBe("scores of 640, then 652, then 689");
    expect(counts("range", [...takes.slice(0, 2), { ...current, index: null }])).toBeNull();
  });
});

it("writes a second of a recording as minutes and seconds, and never before it began", () => {
  expect([0, 2.4, 59.9, 60, 61.2, 3601, -1].map(clock)).toEqual(["0:00", "0:02", "0:59", "1:00", "1:01", "60:01", "0:00"]);
});

it("says a short one still counts as a fact, with nothing to win and nothing to lose", () => {
  expect(KEPT_LINE).not.toMatch(/!|—|\b(lose|lost|broke|break|save)\b/i);
});
