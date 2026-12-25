import { afterEach, beforeEach, describe, expect, it } from "vitest";
import {
  cleanAnswers,
  cleanName,
  EMPTY_STATE,
  isAgeBand,
  isGoal,
  isPain,
  MAX_NAME,
  MAX_PAINS,
  readOnboarding,
  forgetWalk,
  stepFromStore,
  WALK_LAYOUT,
  writeOnboarding,
} from "./answers";

/** A localStorage for node: the walk's persistence is what's under test. */
function fakeStorage() {
  const m = new Map<string, string>();
  return {
    getItem: (k: string) => m.get(k) ?? null,
    setItem: (k: string, v: string) => void m.set(k, v),
    removeItem: (k: string) => void m.delete(k),
    clear: () => m.clear(),
    key: (i: number) => Array.from(m.keys())[i] ?? null,
    get length() {
      return m.size;
    },
  } as Storage;
}

describe("answers", () => {
  it("validates against the closed sets", () => {
    expect(isAgeBand("u18")).toBe(true);
    expect(isAgeBand(17)).toBe(false);
    expect(isGoal("feet")).toBe(true);
    expect(isGoal("swagger")).toBe(false);
    expect(isPain("rambling")).toBe(true);
  });

  it("cleans unknown values to null and caps the pains", () => {
    const a = cleanAnswers({
      ageBand: "u18",
      goal: "nope" as never,
      pains: ["fillers", "fillers", "rushing", "flat", "rambling"] as never,
      level: "often",
    });
    expect(a).toEqual({
      name: null,
      ageBand: "u18",
      goal: null,
      pains: ["fillers", "rushing", "flat"],
      level: "often",
      context: null,
      time: null,
    });
    expect(a.pains.length).toBe(MAX_PAINS);
  });

  /*
   * The name is the one free-text answer in the walk (#249), so it is
   * the one that can arrive as anything at all.
   */
  it("trims, caps and blanks the name", () => {
    expect(cleanName("  Tim  ")).toBe("Tim");
    expect(cleanName("   ")).toBeNull();
    expect(cleanName("")).toBeNull();
    expect(cleanName(42 as never)).toBeNull();
    expect(cleanName(null)).toBeNull();
    // Capped, then trimmed again, so a cut mid-space leaves no tail.
    const long = "a".repeat(MAX_NAME + 10);
    expect(cleanName(long)).toHaveLength(MAX_NAME);
    expect(cleanName("Tim".padEnd(MAX_NAME + 4, " ") + "X")).toBe("Tim");
    expect(cleanAnswers({ name: "  Tim  " } as never).name).toBe("Tim");
  });

  it("reads an empty state where there is no storage", () => {
    expect(readOnboarding()).toEqual(EMPTY_STATE);
  });
});

describe("persistence", () => {
  beforeEach(() => {
    (globalThis as { localStorage?: Storage }).localStorage = fakeStorage();
  });
  afterEach(() => {
    delete (globalThis as { localStorage?: Storage }).localStorage;
  });

  it("keeps the step and the answers across a refresh", () => {
    writeOnboarding({ answers: { ...EMPTY_STATE.answers, goal: "present" } });
    writeOnboarding({ step: 5 });
    const s = readOnboarding();
    expect(s.answers.goal).toBe("present");
    expect(s.step).toBe(5);
    expect(s.done).toBe(false);
  });

  it("marks a changed answer unsynced, and only a sync marks it synced", () => {
    writeOnboarding({ answers: { ...EMPTY_STATE.answers, level: "never" }, done: true });
    expect(readOnboarding().synced).toBe(false);
    writeOnboarding({ synced: true });
    expect(readOnboarding().synced).toBe(true);
    writeOnboarding({ answers: { ...EMPTY_STATE.answers, level: "some" } });
    expect(readOnboarding().synced).toBe(false);
    writeOnboarding({ step: 2 });
    expect(readOnboarding().synced).toBe(false);
  });

  it("keeps the accounts it settled with when an answer changes, and reads only user ids (#499)", () => {
    writeOnboarding({ answers: { ...EMPTY_STATE.answers, level: "never" }, done: true, synced: true, syncedTo: ["acct-a", "acct-b"] });
    writeOnboarding({ answers: { ...EMPTY_STATE.answers, level: "some" } });
    expect(readOnboarding()).toMatchObject({ synced: false, syncedTo: ["acct-a", "acct-b"] });
    localStorage.setItem("ethos.onboarding", JSON.stringify({ answers: {}, step: 9, done: true, synced: true, syncedTo: "acct-a" }));
    expect(readOnboarding().syncedTo).toEqual([]);
    localStorage.setItem("ethos.onboarding", JSON.stringify({ answers: {}, step: 9, done: true, syncedTo: ["acct-a", 4, null, "acct-a", "acct-b"] }));
    expect(readOnboarding().syncedTo).toEqual(["acct-a", "acct-b"]);
  });

  it("survives a corrupt value", () => {
    localStorage.setItem("ethos.onboarding", "{not json");
    expect(readOnboarding()).toEqual(EMPTY_STATE);
    localStorage.setItem("ethos.onboarding", JSON.stringify({ step: -4, answers: { pains: "fillers" } }));
    expect(readOnboarding().step).toBe(0);
    expect(readOnboarding().answers.pains).toEqual([]);
  });
});

/*
 * There have been five walks, and a step counts in the one that stored it:
 * three pitch screens and six questions, no mark; the room's (layout 2); the
 * room's after #501 (layout 3); the one with a page between every two questions
 * (layout 4, lib/welcome-steps.test.ts); and today's (layout 5).
 * Somebody who left an older one part way comes back to the first of today's
 * questions, or, once they had answered everything it had, to what it never
 * asked. Nobody lands past the end, and nobody lands on the landing who had
 * started.
 */
describe("a walk stored before today's", () => {
  beforeEach(() => {
    (globalThis as { localStorage?: Storage }).localStorage = fakeStorage();
  });
  afterEach(() => {
    delete (globalThis as { localStorage?: Storage }).localStorage;
  });
  const goal = 2, daily = 6;

  it("layout 3: its door is the landing, its questions the first of today's, its plan and its account ask the minutes", () => {
    expect([0, 1, 2, 3, 4, 5, 6, 7].map((n) => stepFromStore(n, 3))).toEqual([0, goal, goal, goal, goal, goal, daily, daily]);
  });

  it("layout 2 goes by the way layout 3 took it", () => {
    expect([0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10].map((n) => stepFromStore(n, 2))).toEqual([0, goal, goal, goal, goal, goal, goal, goal, goal, daily, daily]);
  });

  it("and the first walk, whose pitch is the landing", () => {
    expect([0, 1, 2].map((n) => stepFromStore(n, undefined))).toEqual([0, 0, 0]);
    expect(stepFromStore(3, undefined)).toBe(goal); // the name
    expect(stepFromStore(9, undefined)).toBe(goal); // the beat
    expect(stepFromStore(11, undefined)).toBe(daily); // the plan
    expect(stepFromStore(12, undefined)).toBe(daily); // the account ask
  });

  it("nothing stored by an older one lands past where the age has been asked for certain", () => {
    for (const layout of [undefined, 1, 2, 3]) for (const n of [14, 99, 4000]) expect(stepFromStore(n, layout)).toBe(daily);
  });

  it("reads an old store in today's steps, and moves it only once", () => {
    localStorage.setItem("ethos.onboarding", JSON.stringify({ answers: { name: "Tim", pains: [] }, step: 5, done: false, synced: false }));
    expect(readOnboarding().step).toBe(goal);
    /* A write that is not about the step (the sync) keeps it where it is. */
    writeOnboarding({ synced: true });
    expect(readOnboarding().step).toBe(goal);
    expect(JSON.parse(localStorage.getItem("ethos.onboarding")!).walk).toBe(WALK_LAYOUT);
    /* and what they had said is still said */
    expect(readOnboarding().answers.name).toBe("Tim");
  });

  it("never moves a step today's walk wrote", () => {
    writeOnboarding({ step: 5 });
    expect(readOnboarding().step).toBe(5);
    expect(stepFromStore(5, WALK_LAYOUT)).toBe(5);
  });

  it("forgets the whole of it when somebody says they are under 16", () => {
    writeOnboarding({ step: 7, answers: { ...EMPTY_STATE.answers, goal: "sharper", pains: ["fillers"] }, unsure: false, start: "easy" });
    forgetWalk();
    expect(localStorage.getItem("ethos.onboarding")).toBeNull();
    expect(readOnboarding()).toEqual(EMPTY_STATE);
  });

  it("keeps a first recording they picked, and no other word for one", () => {
    writeOnboarding({ start: "real" });
    expect(readOnboarding().start).toBe("real");
    localStorage.setItem("ethos.onboarding", JSON.stringify({ start: "level", unsure: "yes", walk: 5 }));
    expect(readOnboarding()).toMatchObject({ start: null, unsure: false });
  });
});
