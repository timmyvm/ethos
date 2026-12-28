import { readFileSync } from "node:fs";
import { describe, expect, it, vi } from "vitest";
import { backFrom, fromParam, withFrom } from "./back-from";

vi.mock("next/navigation", () => ({
  redirect: (to: string) => { throw new Error(`to ${to}`); },
  notFound: () => { throw new Error("nowhere"); },
}));

/**
 * D18: a back control names its parent. The two screens more than one
 * tab opens read `?from=`; with none, their owning tab.
 */
describe("a back names the screen it returns to", () => {
  it("reads the opener from ?from=", () => {
    expect(backFrom("today", "lessons")).toEqual({ href: "/", label: "Today" });
    expect(backFrom("log", "today")).toEqual({ href: "/history", label: "Log" });
    expect(backFrom("you", "today")).toEqual({ href: "/you", label: "You" });
    expect(backFrom("lessons", "today")).toEqual({ href: "/lessons", label: "Lessons" });
  });

  it("falls back to the owning tab for a missing or unknown value", () => {
    expect(backFrom(null, "today").label).toBe("Today");
    expect(backFrom(undefined, "lessons").label).toBe("Lessons");
    expect(backFrom("settings", "lessons").label).toBe("Lessons");
    expect(backFrom("toString", "today").label).toBe("Today");
    expect(fromParam("constructor")).toBeUndefined();
  });

  it("adds from= after any query the door already carries", () => {
    expect(withFrom("/practice/pace", "today")).toBe("/practice/pace?from=today");
    expect(withFrom("/practice/pace?done=1", "you")).toBe("/practice/pace?done=1&from=you");
    expect(withFrom("/a?b=1#c", "log")).toBe("/a?b=1&from=log#c");
    expect(withFrom("/practice/pace", undefined)).toBe("/practice/pace");
  });

  /* A lesson and a skill are opened by a link, a reminder, the command menu, a
     recording and You: back is wherever that was, and otherwise the tab that has them. */
  it("a lesson and a skill go back to whoever opened them", () => {
    expect(readFileSync("components/lessons/OneLesson.tsx", "utf8")).toContain('const parent = backFrom(from, "lessons");');
    expect(readFileSync("components/lessons/SkillWalk.tsx", "utf8")).toContain('const parent = backFrom(from, "today");');
  });

  it("the old address of a unit goes to its skill's first lesson, and still says who opened it", async () => {
    const { default: Unit } = await import("@/app/lesson/[unit]/page");
    const goes = (unit: string, from?: string) => Unit({ params: Promise.resolve({ unit }), searchParams: Promise.resolve({ from }) } as Parameters<typeof Unit>[0]).then(() => null, (e: Error) => e.message);
    expect(await goes("filler")).toBe("to /lessons/the-cold-open");
    expect(await goes("filler", "log")).toBe("to /lessons/the-cold-open?from=log");
    expect(await goes("pause")).toBe("to /lessons/the-landing");
    expect(await goes("pace")).toBe("to /lessons/room-to-land");
    for (const gone of ["boss", "structure", "nothing"]) expect(await goes(gone), gone).toBe("nowhere");
  });
});
