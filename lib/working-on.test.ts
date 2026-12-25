import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { LESSONS } from "@/content/lessons";
import { practiceLessonId } from "./lesson-progress";
import { lifeOf, type Filed } from "./life";
import { gymWord } from "./register";
import { workingLine } from "./working-on";

/* Settings, Working on: the skill they pick waits for the one they have begun, and the line over the answers says so. */
const lessonsOf = (trait: string) => LESSONS.filter((l) => l.trait === trait);
let day = 0;
const did = (lesson: string, practice: number): Filed => ({ id: `r${++day}`, created_at: new Date(Date.UTC(2026, 0, day)).toISOString(), lesson_id: practiceLessonId(lesson, practice), scorable: true });
const [pausing] = lessonsOf("pause");
const nine = (trait: string) => lessonsOf(trait).flatMap((l) => l.practices.map((_, i) => did(l.id, i + 1)));

describe("what picking one does", () => {
  it("says that the one they have begun comes first, and why, and then the one they picked", () => {
    expect(workingLine("fillers", lifeOf([did(pausing.id, 1)], { focus: "fillers" }))).toBe("Pausing first, because you’ve begun it. Then fillers.");
    expect(workingLine("pace", lifeOf([did(lessonsOf("fillers")[0].id, 1)], { focus: "pace" }))).toBe("Fillers first, because you’ve begun them. Then pace.");
  });
  it("says how many are left where that is the one they are on, and where they never picked", () => {
    expect(workingLine("pause", lifeOf([did(pausing.id, 1)], { focus: "pause" }))).toBe("Pausing it is. 8 recordings to go.");
    expect(workingLine("pause", lifeOf(nine("pause").slice(1), { focus: "pause" }))).toBe("Pausing it is. 1 recording to go.");
    expect(workingLine(null, lifeOf([did(pausing.id, 1)]))).toBe("Pausing it is. 8 recordings to go.");
    expect(workingLine("range", lifeOf([], { focus: "range" }))).toBe("Variety it is. 9 recordings to go.");
  });
  /* "Because you've begun it" would not be true: nothing is begun, and theirs is finished. */
  it("never says that they have begun one they have not: where theirs is finished, it says that", () => {
    expect(workingLine("pause", lifeOf(nine("pause"), { focus: "pause", weakest: ["pace"] }))).toBe("You’ve done all 3 lessons on pausing. Pace next.");
  });
  it("promises nothing about recordings it has not read", () => {
    expect(workingLine("repairs", null)).toBe("Restarts first.");
    expect(workingLine(null, null)).toBe("");
  });
  it("is in the app's words", () => {
    for (const line of [workingLine("fillers", lifeOf([did(pausing.id, 1)])), workingLine("pause", lifeOf(nine("pause"), { focus: "pause" }))]) {
      expect(gymWord(line), line).toBeNull();
      expect(line).not.toMatch(/\u2014|\u2013|'/);
    }
  });
});

/* Somebody went for the last answer, caught the key that stood on it, and was thrown into a recording. */
describe("the page", () => {
  const page = readFileSync("app/settings/practice/focus/page.tsx", "utf8");
  it("only changes a setting: there is no key on it, and nothing that opens the recorder", () => {
    expect(page).not.toMatch(/KeyLink|<Key\b|repHref|\/rep/);
  });
  it("has the six answers alone, with no skill's name beside any of them", () => {
    expect(page).not.toMatch(/aside:/);
    expect(page).toMatch(/<Choices fill /);
  });
});
