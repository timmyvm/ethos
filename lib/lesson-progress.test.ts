import { describe, expect, it } from "vitest";
import { LESSONS, FINAL_MOD, lessonById } from "@/content/lessons";
import { TRAITS } from "@/content/traits";
import { TOPICS } from "./topics";
import { modById } from "./stress-mods";
import { resolveRepConfig } from "./rep-config";
import { parsePracticeId, practiceLessonId } from "./lesson-progress";
import { lifeOf } from "./life";

describe("the lessons", () => {
  it("is fifteen, three per trait", () => {
    expect(LESSONS.length).toBe(15);
    for (const t of TRAITS) {
      expect([t.id, LESSONS.filter((l) => l.trait === t.id).length]).toEqual([t.id, 3]);
    }
  });

  it("takes every prompt from a topic that already existed", () => {
    for (const l of LESSONS) {
      for (const p of l.practices) {
        const topic = TOPICS.find((t) => t.id === p.topicId);
        expect([l.id, topic?.prompt]).toEqual([l.id, p.prompt]);
      }
    }
  });

  /*
   * The last practice is harder, and the thing that makes it harder is
   * FREE. A lesson whose final step needed a subscription would be
   * progress sold for money, which #14 rules out.
   */
  it("puts a mod on the last practice and nowhere else", () => {
    for (const l of LESSONS) {
      l.practices.forEach((p, i) => {
        const last = i === l.practices.length - 1;
        expect([l.id, i, Boolean(p.mods?.length)]).toEqual([l.id, i, last]);
      });
    }
  });

  it("never puts a premium mod on a lesson", () => {
    for (const l of LESSONS) {
      for (const p of l.practices) {
        for (const m of p.mods ?? []) {
          expect([l.id, m, modById(m)?.premium]).toEqual([l.id, m, false]);
        }
      }
    }
    expect(modById(FINAL_MOD)?.premium).toBe(false);
  });
});

describe("what a practice is filed as", () => {
  it("round-trips a practice id", () => {
    expect(parsePracticeId(practiceLessonId("the-landing", 2))).toEqual({
      lessonId: "the-landing",
      practice: 2,
    });
  });

  /* Somebody who swaps the topic is still doing that practice. What they talked about
     goes on the end of the id, because it is the only record of it. */
  it("round-trips one on another topic, and it counts for the lesson all the same", () => {
    expect(practiceLessonId("the-landing", 2, "t212")).toBe("lesson:the-landing:2:t212");
    expect(parsePracticeId("lesson:the-landing:2:t212")).toEqual({ lessonId: "the-landing", practice: 2, topicId: "t212" });
    for (const own of [null, undefined, ""]) expect(practiceLessonId("the-landing", 2, own)).toBe("lesson:the-landing:2");
    const did = lifeOf(["lesson:the-landing:2:t212", "lesson:the-landing:2", "lesson:the-landing:1:t9"].map((lesson_id, i) => ({ id: `r${i}`, created_at: `2026-01-0${i + 1}T08:00:00Z`, lesson_id })));
    expect(did.lessons["the-landing"]).toBe(2);
    expect(did.practices["the-landing"]).toEqual([1, 2]);
  });

  it("ignores ids that are not lesson practices", () => {
    for (const id of [null, "f1", "topic:t3", "game:qa:qa3", "lesson:", "lesson:x:0"]) {
      expect([id, parsePracticeId(id)]).toEqual([id, null]);
    }
  });
});

describe("recording a lesson practice", () => {
  it("resolves the right prompt and files it under the lesson", () => {
    const l = lessonById("the-cold-open")!;
    const c = resolveRepConfig({ lesson: l.id, q: "2" });
    expect(c.prompt).toBe(l.practices[1].prompt);
    expect(c.lessonId).toBe("lesson:the-cold-open:2");
  });

  it("turns the final practice's mod on", () => {
    const c = resolveRepConfig({ lesson: "the-cold-open", q: "3" });
    expect(c.hidePrompt).toBe(true);
  });

  it("leaves the earlier practices alone", () => {
    expect(resolveRepConfig({ lesson: "the-cold-open", q: "1" }).hidePrompt).toBe(false);
  });

  it("clamps a practice number that is out of range", () => {
    expect(resolveRepConfig({ lesson: "the-cold-open", q: "9" }).lessonId).toBe(
      "lesson:the-cold-open:3"
    );
    expect(resolveRepConfig({ lesson: "the-cold-open", q: "0" }).lessonId).toBe(
      "lesson:the-cold-open:1"
    );
  });
});
