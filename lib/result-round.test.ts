import { describe, expect, it } from "vitest";
import { gameById, type Game } from "./games";
import type { LadderState } from "./ladder";
import { roundView, whatOpens } from "./result-round";
import type { CutInFact, GameRound, QaRound } from "./round";
import { roundReveal } from "./round-copy";

const [QA, RUSH, INTERVIEW] = ["qa", "rush", "interview"].map((id) => gameById(id) as Game);
const base = { v: 1 as const, level: 1 as const, cap: 90, durationS: 40, stoppedBy: "you" as const, lastWord: 39.5, stars: 2, scorable: true, counted: true, best: null };
const fact = (o: Partial<CutInFact> = {}): CutInFact => ({ at: 17.2, line: "Says who?", gap: 1.2, gapFrom: 17.4, gapTo: 18.6, verdict: "held", fillerAt: null, fillerWord: null, cleanAfter: 22, spokeAfter: 22.3, ...o });
const qa = (o: Partial<QaRound> = {}): QaRound => ({ ...base, game: "qa", cutIns: [fact()], ...o });
const rush = (o: Record<string, unknown> = {}): GameRound => ({ ...base, game: "rush", cap: 30, durationS: 28, lastWord: 27.4, spare: 2.6, landed: true, ...o }) as GameRound;
const interview = (o: Record<string, unknown> = {}): GameRound => ({ ...base, game: "interview", durationS: 75, lastWord: 74.2, firstWord: 1.1, inWindow: true, numberAtEnd: null, cutIns: [], ...o }) as GameRound;
const said = (v: ReturnType<typeof roundView>) => `${v.title}: ${v.number} ${v.counts}`.replace(/\u00a0/g, " ");

const EVERY: [Game, GameRound, string][] = [
  [QA, qa(), "You held it: 1.2s before you answered"],
  [QA, qa({ cutIns: [fact({ gap: 1.4 }), fact({ at: 30, gap: 1.1 })] }), "You held them both: 1.1s before you answered, the shorter of the two"],
  [QA, qa({ cutIns: [fact({ gap: 0.77, verdict: "breath" })] }), "You were too quick: 0.77s before you answered. It takes 0.8s."],
  [QA, qa({ cutIns: [fact({ gap: 3.9, verdict: "long" })] }), "You left me hanging: 3.9s before you answered. 3.5s is the most."],
  [QA, qa({ cutIns: [fact({ verdict: "filled", fillerWord: "um", fillerAt: 17.6 })] }), "You filled it with an um: 1.2s before you went on. It has to be silent."],
  [QA, qa({ cutIns: [fact({ verdict: "filled", fillerWord: "like", fillerAt: 17.6 })] }), "You filled it with a “like”: 1.2s before you went on. It has to be silent."],
  [QA, qa({ cutIns: [fact({ verdict: "filled", fillerAt: 17.6 })] }), "There was a sound in it: 1.2s before you went on. It has to be silent."],
  [QA, qa({ cutIns: [fact({ gap: 0.1, verdict: "through" })] }), "You talked straight over me: 0.1s between me and your next word"],
  [QA, qa({ cutIns: [fact({ spokeAfter: 3 })] }), "You held it, then stopped: 3.0s of talking after that. It takes 5s."],
  [RUSH, rush(), "You beat the clock: 2.6s left when you finished"],
  [RUSH, rush({ stoppedBy: "clock", landed: false }), "The clock got you: 0:30 and you were still going"],
  [RUSH, rush({ lastWord: 12, spare: 18, landed: false }), "You stopped early: 0:12 when you finished. It counts from halfway."],
  [INTERVIEW, interview(), "Right on time: 1:14 when you finished. 1:00 to 1:30 is what they like."],
  [INTERVIEW, interview({ lastWord: 40, inWindow: false }), "Too short: 0:40 when you finished. It takes 1:00."],
  [INTERVIEW, interview({ lastWord: 89.8, stoppedBy: "clock", inWindow: false }), "Too long: 1:30 and you were still going"],
];

describe("what a round came to", () => {
  for (const [game, round, line] of EVERY) it(line, () => {
    const v = roundView(game, round);
    expect(said(v)).toBe(line);
    /* won is the Log's own word for it */
    expect(v.won).toBe(roundReveal(game, round).win);
  });
  it("when he never got in says so, and when he would have", () => {
    const v = roundView(QA, qa({ lastWord: 9, durationS: 10, cutIns: [fact({ at: null, verdict: "missed" })] }));
    expect(v).toMatchObject({ won: false, title: "I never got a word in", number: "0:09" });
    expect(v.counts).toMatch(/^when you stopped\. I cut in after 0:\d\d\.$/);
  });
  it("puts what decided it on the line, inside it, one word or two", () => {
    for (const [game, round] of EVERY) {
      const v = roundView(game, round);
      expect(v.marks.length).toBeGreaterThanOrEqual(1);
      for (const m of v.marks) { expect(m.t).toBeGreaterThanOrEqual(0); expect(m.t, v.title).toBeLessThanOrEqual(v.long); expect(m.says.split(" ").length).toBeLessThanOrEqual(4); }
      if (v.left) { expect(v.left.until).toBeGreaterThan(v.left.from); expect(v.won).toBe(true); }
    }
  });
  it("is one short line under one number, and never tells anybody off", () => {
    for (const [game, round] of EVERY) {
      const v = roundView(game, round);
      expect(v.title.length, v.title).toBeLessThanOrEqual(32);
      expect(v.title).not.toMatch(/[.!]$|—|\b(rep|reps|drill|workout|training|gym|bad|poor|fail)\b/i);
    }
  });
});

describe("what it opens", () => {
  const at = (o: Partial<LadderState> = {}): LadderState => ({ open: 1, counted: 0, of: 2, countedToday: false, mastered: false, best: { 1: null, 2: null, 3: null }, chain: 0, ...o });
  const opens = (now: LadderState, o: Partial<Parameters<typeof whatOpens>[0]> = {}) => whatOpens({ before: now, now, counted: true, won: true, ...o });
  it("is said once, plainly: how many more, and that they have to be on days of their own", () => {
    expect(opens(at())).toBe("Win on two days to open level 2.");
    expect(opens(at({ counted: 1, countedToday: true }))).toBe("One more win on another day opens level 2.");
    expect(opens(at({ counted: 1 }))).toBe("One more win opens level 2.");
    expect(opens(at({ open: 3, of: 3, counted: 1, countedToday: true }))).toBe("Two more wins with three stars on other days master it.");
    expect(opens(at({ open: 3, of: 3, counted: 2 }))).toBe("One more win with three stars masters it.");
  });
  it("says a level that this one opened, and only where it is known that it was this one", () => {
    expect(opens(at({ open: 2 }), { before: at({ counted: 1 }) })).toBe("That opens level 2.");
    expect(opens(at({ open: 2 }), { before: null })).toBe("Win on two days to open level 3.");
    expect(opens(at({ open: 3, of: 3, mastered: true }), { before: at({ open: 3, of: 3, counted: 2 }) })).toBe("That masters it.");
    expect(opens(at({ open: 3, of: 3, mastered: true }))).toBe("You’ve already mastered it.");
  });
  it("says why a win did not count", () => {
    expect(opens(at(), { counted: false })).toBe("It takes two stars to count. Win on two days to open level 2.");
  });
});
