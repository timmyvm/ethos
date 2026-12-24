import { describe, expect, it } from "vitest";
import {
  AGE_BANDS,
  BOSSES,
  CONTEXTS,
  GOALS,
  LEVELS,
  PAINS,
  TIMES,
  UNSURE,
} from "@/content/portfolio";
import { EMPTY_ANSWERS, type Answers } from "./answers";
import { UNITS } from "./path";
import { buildPortfolio, poolFor } from "./portfolio";
import { poolForRow } from "./pool";
import { fitsPool, TOPICS } from "./topics";
import { ASKED, QUICK } from "./welcome-steps";

const words = (s: string) => s.trim().split(/\s+/).filter(Boolean).length;
const budget = (s: string) => {
  expect(words(s)).toBeLessThanOrEqual(15);
  expect(s).not.toContain("—");
};

/**
 * content/portfolio.ts is the one editable mapping (DECISIONS #232);
 * these hold it to the road and to the copy rules, so an edit that
 * names a unit that doesn't exist, or writes a sixteen-word line,
 * fails here rather than on a phone.
 */
describe("the mapping", () => {
  it("names only units that exist on the road", () => {
    for (const p of PAINS) expect(UNITS.some((u) => u.id === p.unit)).toBe(true);
  });

  it("names only bosses that exist", () => {
    for (const g of GOALS) expect(BOSSES[g.boss]).toBeDefined();
  });

  it("keeps every tappable answer and headline inside the budget", () => {
    for (const list of [AGE_BANDS, GOALS, PAINS, LEVELS, CONTEXTS, TIMES]) {
      for (const o of list) budget(o.label);
    }
    for (const g of GOALS) budget(g.headline);
  });

  /**
   * Demos answers everything he asks except the age, which gets the same line
   * whichever band is picked, and Under 16, which gets none (lib/age-gate.ts):
   * nothing he says may hint which answer gets in. What he says to what they
   * notice names what is really counted (lib/welcome-steps.test.ts).
   */
  it("gives Demos a line for a goal, a level and what they notice, and none for an age", () => {
    for (const list of [GOALS, LEVELS, PAINS]) for (const o of list) expect([o.id, Boolean(o.reply)]).toEqual([o.id, true]);
    for (const list of [AGE_BANDS, CONTEXTS, TIMES]) for (const o of list) expect(o).not.toHaveProperty("reply");
  });

  it("keeps every reply inside the budget", () => {
    for (const r of [...GOALS, ...PAINS, ...LEVELS, UNSURE].map((o) => o.reply)) budget(r);
  });

  /**
   * A reply that praises the choice is the one kind of line this table
   * may not hold: the whole point is that the app heard a thing, not
   * that it approves of you (vision.md, and CLAUDE.md on manufactured
   * feeling).
   */
  it("never congratulates anybody for an answer", () => {
    const FLATTERY = /\b(great|nice|awesome|perfect|good choice|love (that|it)|excellent)\b/i;
    for (const r of [...GOALS, ...PAINS, ...LEVELS, UNSURE].map((o) => o.reply)) {
      expect([r, FLATTERY.test(r)]).toEqual([r, false]);
    }
  });

  /** The hours have to be hours Settings also offers, or the two
   *  screens disagree about what "evening" means. */
  it("offers only hours the settings screen offers", () => {
    const settings = [null, 7, 8, 12, 18, 20, 21];
    for (const t of TIMES) expect(settings).toContain(t.hour);
  });

  /** The first run asks for one window and says the reminder's own words (lib/welcome-steps.ts `knock`). The hours here stay plain times (#249). */
  it("never makes a question of the hour, or a promise of its label", () => {
    expect([...ASKED, QUICK].join(" ")).not.toMatch(/time|hour/);
    const PROMISE = /\b(remind(er|ers|s)?|notif\w*|alert\w*|nudge\w*|ping\w*|buzz\w*)\b/i;
    for (const s of TIMES.map((t) => t.label)) expect([s, PROMISE.test(s)]).toEqual([s, false]);
  });
});

describe("the portfolio", () => {
  const every: Answers[] = [EMPTY_ANSWERS];
  for (const g of GOALS)
    for (const p of PAINS)
      for (const l of LEVELS)
        every.push({ ...EMPTY_ANSWERS, ageBand: "18_24", goal: g.id, pains: [p.id], level: l.id });

  it("is three lines, each inside the budget, for every answer", () => {
    for (const a of every) {
      const plan = buildPortfolio(a);
      expect(plan.lines).toHaveLength(3);
      for (const l of [plan.headline, plan.line, ...plan.lines]) budget(l);
      if (plan.boss) budget(plan.boss.line);
    }
  });

  /* #490: "Opens at 4 stars" was a gate on a total of stars no screen
     counts since #486; the plan says where the unit stands on the road. */
  it("names where a later unit stands on the road, never a count of stars", () => {
    const pace = UNITS.find((u) => u.id === "pace")!;
    const plan = buildPortfolio({ ...EMPTY_ANSWERS, pains: ["rushing"] });
    expect(plan.lines[2]).toBe("Then Pace control, unit 2 of 7, for rushing.");
    expect(plan.focus?.unlocksAt).toBe(pace.unlocksAt);
    for (const a of every) {
      for (const line of buildPortfolio(a).lines) {
        expect(line, line).not.toMatch(/\bstars?\b(?! you earn)/i);
      }
    }
  });

  it("keeps the first unit's pain on the first unit", () => {
    const plan = buildPortfolio({ ...EMPTY_ANSWERS, pains: ["fillers"] });
    expect(plan.lines[2]).toBe("Filler elimination first. Every lesson in it targets fillers.");
  });

  it("leads with the first pain when there are several", () => {
    const plan = buildPortfolio({ ...EMPTY_ANSWERS, pains: ["freezing", "fillers"] });
    expect(plan.focus?.pain).toBe("freezing");
    expect(plan.lines[1]).toBe("First number: pauses between sentences, and pauses mid-sentence.");
  });

  it("still has a plan when every question was skipped", () => {
    const plan = buildPortfolio(EMPTY_ANSWERS);
    expect(plan.headline).toBe("Your first month.");
    expect(plan.lines[1]).toBe("First number: your Ethos number, out of 1000.");
    expect(plan.lines[2]).toBe("Then the road, one unit at a time.");
    expect(plan.boss).toBeNull();
    expect(plan.settings).toEqual({ frameStep: false, intros: true, reminderHour: null });
  });

  it("sets the three defaults from the answers, and nothing else scores", () => {
    expect(buildPortfolio({ ...EMPTY_ANSWERS, level: "never" }).settings).toEqual({ frameStep: true, intros: true, reminderHour: null });
    expect(buildPortfolio({ ...EMPTY_ANSWERS, level: "often" }).settings).toEqual({ frameStep: false, intros: false, reminderHour: null });
    expect(buildPortfolio({ ...EMPTY_ANSWERS, time: "evening" }).settings.reminderHour).toBe(18);
    // "No reminder" and "never asked" resolve the same, on purpose.
    expect(buildPortfolio({ ...EMPTY_ANSWERS, time: "off" }).settings.reminderHour).toBeNull();
  });

  it("picks the boss from the goal", () => {
    expect(buildPortfolio({ ...EMPTY_ANSWERS, goal: "feet" }).boss?.name).toBe("Hostile Q&A");
    expect(buildPortfolio({ ...EMPTY_ANSWERS, goal: "present" }).boss?.name).toBe("Weekly boss");
  });
});

describe("the prompt pool", () => {
  it("is school by age or by place", () => {
    expect(poolFor({ ...EMPTY_ANSWERS, ageBand: "u18" })).toBe("school");
    expect(poolFor({ ...EMPTY_ANSWERS, context: "class" })).toBe("school");
    expect(poolFor({ ...EMPTY_ANSWERS, ageBand: "25_34", context: "work" })).toBe("work");
    expect(poolFor({ ...EMPTY_ANSWERS, ageBand: "18_24" })).toBe("all");
    expect(poolFor({ ...EMPTY_ANSWERS, ageBand: "25_34", context: "social" })).toBe("social");
    expect(poolFor({ ...EMPTY_ANSWERS, ageBand: "18_24", context: "class" })).toBe("school");
  });

  /* #489: the job prompts wait for an age, or for Work as the place. */
  it("is school when the age was never given, unless the place is Work", () => {
    expect(poolFor(EMPTY_ANSWERS)).toBe("school");
    expect(poolFor({ ...EMPTY_ANSWERS, context: "social" })).toBe("school");
    expect(poolFor({ ...EMPTY_ANSWERS, context: "online" })).toBe("school");
    expect(poolFor({ ...EMPTY_ANSWERS, context: "work" })).toBe("work");
  });

  /* The reminder reads the account's row through the same rule. */
  it("reads the account's row the way the phone reads its answers", () => {
    expect(poolForRow(null)).toBe("school");
    expect(poolForRow(undefined)).toBe("school");
    expect(poolForRow({ age_band: null, context: null })).toBe("school");
    expect(poolForRow({ age_band: "u18", context: "work" })).toBe("school");
    expect(poolForRow({ age_band: "18_24", context: null })).toBe("all");
    expect(poolForRow({ age_band: "25_34", context: "online" })).toBe("online");
    expect(poolForRow({ age_band: null, context: "work" })).toBe("work");
    // A value the table never held is an answer never given.
    expect(poolForRow({ age_band: "19-22", context: "meetings" })).toBe("school");
    for (const ageBand of [null, "u18", "18_24", "25_34", "35_plus"] as const) {
      for (const context of [null, "class", "work", "social", "online"] as const) {
        expect(poolForRow({ age_band: ageBand, context })).toBe(poolFor({ ...EMPTY_ANSWERS, ageBand, context }));
      }
    }
  });

  it("drops the job prompts for school and nothing else", () => {
    const dropped = (pool: Parameters<typeof fitsPool>[1]) => TOPICS.filter((t) => !fitsPool(t, pool)).map((t) => t.id);
    expect(dropped("school")).toEqual(["t10", "t11", "t18"]);
    expect(dropped("work")).toEqual([]);
    expect(dropped("all")).toEqual([]);
  });
});
