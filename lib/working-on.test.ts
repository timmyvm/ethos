import { describe, expect, it } from "vitest";
import { LESSONS } from "@/content/lessons";
import { practiceLessonId } from "./lesson-progress";
import { lifeOf, type Filed } from "./life";
import { startNow } from "./working-on";

/* Settings, Working on: the skill they pick waits for the one they have begun, and this is how to have it today. */
const lessonsOf = (trait: string) => LESSONS.filter((l) => l.trait === trait);
let day = 0;
const did = (lesson: string, practice: number): Filed => ({ id: `r${++day}`, created_at: new Date(Date.UTC(2026, 0, day)).toISOString(), lesson_id: practiceLessonId(lesson, practice), scorable: true });

describe("starting the skill they picked", () => {
  const [first, second] = lessonsOf("pace");
  const fillers = lessonsOf("fillers")[0];

  it("opens its first practice, and one recording of it puts their record on it", () => {
    const rows = [did(fillers.id, 1), did(fillers.id, 2)];
    const life = lifeOf(rows, { focus: "pace" });
    // Picked, and still on the one they began: that is the wait this answers.
    expect(life.next.skill).toBe("fillers");
    const href = startNow("pace", life)!;
    const at = new URL(href, "https://x.invalid");
    expect(at.pathname).toBe("/rep");
    expect([at.searchParams.get("lesson"), at.searchParams.get("q"), at.searchParams.get("back")]).toEqual([first.id, "1", "/"]);
    const after = lifeOf([...rows, did(first.id, 1)], { focus: "pace" });
    expect(after.next.skill).toBe("pace");
    expect(startNow("pace", after)).toBeNull();
  });

  it("goes on where that skill was left, never back to its beginning", () => {
    const rows = [did(first.id, 1), did(first.id, 2), did(fillers.id, 1)];
    const at = new URL(startNow("pace", lifeOf(rows, { focus: "pace" }))!, "https://x.invalid");
    expect([at.searchParams.get("lesson"), at.searchParams.get("q")]).toEqual([first.id, "3"]);
    const next = new URL(startNow("pace", lifeOf([...rows, did(first.id, 3), did(fillers.id, 2)], { focus: "pace" }))!, "https://x.invalid");
    expect([next.searchParams.get("lesson"), next.searchParams.get("q")]).toEqual([second.id, "1"]);
  });

  it("offers nothing where there is nothing to start", () => {
    const life = lifeOf([did(fillers.id, 1)], {});
    expect(startNow(null, life)).toBeNull();
    expect(startNow("fillers", life)).toBeNull();
    expect(startNow("pace", null)).toBeNull();
  });
});
