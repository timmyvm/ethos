import { describe, expect, it } from "vitest";
import {
  AGE_BANDS,
  BOSSES,
  CONTEXTS,
  GOALS,
  LEVELS,
  NAME_REPLY,
  OPENING,
  PAINS,
  TIMES,
} from "@/content/portfolio";
import { EMPTY_ANSWERS, type Answers } from "./answers";
import { QUESTIONS } from "./onboarding";
import { UNITS } from "./path";
import { buildPortfolio, dayOneNote, poolFor, topicsFor } from "./portfolio";
import { poolForRow } from "./pool";
import { TOPICS } from "./topics";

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
   * Demos replies where an answer changes something and nods where it
   * does not (#249), and "something" means a NUMBER or a SETTING, not a
   * word in the plan.
   *
   * So: every pain replies, because each one names what gets measured.
   * Every level replies, because each one moves `frameStep` or
   * `intros`. Every age band replies (#552, Timothy: "under 18 has text
   * change but the rest dont"), each naming the prompt pool it sets:
   * school for under 18, every pool for the rest. And the goal, the
   * place and the hour say nothing —
   * the goal because the plan two screens later IS that answer and
   * saying it early spoils it, the place because it narrows the same
   * prompt pool the age question already spoke about, and the hour
   * because the only honest thing to say about it would be a promise
   * about notifications that nobody has granted yet.
   *
   * The point of the test is the rule, not the strings: adding a reply
   * to the goal table fails here, and that failure is the argument.
   */
  it("gives Demos a line only where the answer moves a number or a setting", () => {
    for (const p of PAINS) expect([p.id, Boolean(p.reply)]).toEqual([p.id, true]);
    for (const l of LEVELS) expect([l.id, Boolean(l.reply)]).toEqual([l.id, true]);
    for (const b of AGE_BANDS) {
      expect([b.id, Boolean(b.reply)]).toEqual([b.id, true]);
      /* The line names the pool the band sets, so two bands on one pool say one line. */
      expect([b.id, b.reply.includes("school")]).toEqual([b.id, b.pool === "school"]);
    }
    for (const list of [GOALS, CONTEXTS, TIMES]) {
      for (const o of list) expect(o).not.toHaveProperty("reply");
    }
  });

  it("keeps every reply and opening inside the budget", () => {
    const replies = [
      ...PAINS.map((p) => p.reply),
      ...LEVELS.map((l) => l.reply),
      ...AGE_BANDS.flatMap((b) => (b.reply ? [b.reply] : [])),
      NAME_REPLY("Tim"),
      OPENING.full("Tim", "trailing off"),
      OPENING.noName("trailing off"),
      OPENING.noPain("Tim"),
      OPENING.none,
    ];
    for (const r of replies) budget(r);
  });

  /**
   * A reply that praises the choice is the one kind of line this table
   * may not hold: the whole point is that the app heard a thing, not
   * that it approves of you (vision.md, and CLAUDE.md on manufactured
   * feeling).
   */
  it("never congratulates anybody for an answer", () => {
    const FLATTERY = /\b(great|nice|awesome|perfect|good choice|love (that|it)|excellent)\b/i;
    for (const r of [...PAINS.map((p) => p.reply), ...LEVELS.map((l) => l.reply)]) {
      expect([r, FLATTERY.test(r)]).toEqual([r, false]);
    }
  });

  /** The hours have to be hours Settings also offers, or the two
   *  screens disagree about what "evening" means. */
  it("offers only hours the settings screen offers", () => {
    const settings = [null, 7, 8, 12, 18, 20, 21];
    for (const t of TIMES) expect(settings).toContain(t.hour);
  });

  /**
   * The walk asks no hour (#552, Timothy: "remove that. Make it so that
   * after the first lesson. ask when"). The first recording's glance
   * asks it (#430), on the screen that can ask for the permission and
   * send the reminder. The hour labels themselves stay plain times
   * (#249): the glance's button says "Remind me", never the label.
   */
  it("never asks the hour before the first recording", () => {
    expect(QUESTIONS.map((q) => q.id)).not.toContain("time");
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
      expect(plan.stepParts).toHaveLength(3);
      for (const l of [plan.headline, plan.line, ...plan.lines]) budget(l);
      for (const s of plan.stepParts) {
        budget(s.lead);
        budget(s.detail);
      }
      if (plan.boss) budget(plan.boss.line);
    }
  });

  /*
   * intro-b-12: the screen draws the steps as data, a lead to count
   * down and a detail under it, so a number is set as a number rather
   * than parsed back out of a sentence. Every detail is a sentence that
   * starts with a capital, whatever the table's line started with.
   */
  it("gives each step a lead and a detail, in that order", () => {
    const pace = UNITS.find((u) => u.id === "pace")!;
    const plan = buildPortfolio({ ...EMPTY_ANSWERS, pains: ["rushing"] });
    expect(plan.stepParts).toEqual([
      { lead: "Day 1", detail: "Your first 60 seconds set the baseline." },
      { lead: "First number", detail: "Your words a minute against the 130 to 160 zone." },
      { lead: "Then Pace control", detail: `Unit ${UNITS.indexOf(pace) + 1} of ${UNITS.length}, the one for rushing.` },
    ]);
    expect(buildPortfolio({ ...EMPTY_ANSWERS, pains: ["fillers"] }).stepParts[2]).toEqual({
      lead: "Then Filler elimination",
      detail: "The unit for fillers. It opens on day one.",
    });
    expect(buildPortfolio(EMPTY_ANSWERS).stepParts.slice(1)).toEqual([
      { lead: "First number", detail: "Your Ethos Index, out of 1000." },
      { lead: "Then the road", detail: "Each unit opens with the stars you earn." },
    ]);
    for (const a of every) {
      for (const s of buildPortfolio(a).stepParts) expect(s.detail).toMatch(/^[A-Z]/);
    }
  });

  /* #490: "Opens at 4 stars" was a gate on a total of stars no screen
     counts since #486; the plan says where the unit stands on the road. */
  it("names where a later unit stands on the road, never a count of stars", () => {
    const pace = UNITS.find((u) => u.id === "pace")!;
    const plan = buildPortfolio({ ...EMPTY_ANSWERS, pains: ["rushing"] });
    expect(plan.lines[2]).toBe("Then Pace control, unit 2 of 7, for rushing.");
    expect(plan.stepParts[2]).toEqual({ lead: "Then Pace control", detail: "Unit 2 of 7, the one for rushing." });
    expect(plan.focus?.unlocksAt).toBe(pace.unlocksAt);
    for (const a of every) {
      for (const line of [...buildPortfolio(a).lines, ...buildPortfolio(a).stepParts.map((s) => s.detail)]) {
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
    expect(plan.lines[1]).toBe("First number: your Ethos Index, out of 1000.");
    expect(plan.lines[2]).toBe("Then the road, one unit at a time.");
    expect(plan.boss).toBeNull();
    expect(plan.settings).toEqual({ frameStep: false, intros: true, reminderHour: null });
    expect(plan.opening).toBe("The numbers start today.");
    expect(plan.name).toBeNull();
  });

  it("sets the three defaults from the answers, and nothing else scores", () => {
    expect(buildPortfolio({ ...EMPTY_ANSWERS, level: "never" }).settings).toEqual({ frameStep: true, intros: true, reminderHour: null });
    expect(buildPortfolio({ ...EMPTY_ANSWERS, level: "often" }).settings).toEqual({ frameStep: false, intros: false, reminderHour: null });
    expect(buildPortfolio({ ...EMPTY_ANSWERS, time: "evening" }).settings.reminderHour).toBe(18);
    // "No reminder" and "never asked" resolve the same, on purpose.
    expect(buildPortfolio({ ...EMPTY_ANSWERS, time: "off" }).settings.reminderHour).toBeNull();
  });

  /*
   * Demos's opening line degrades rather than leaves a hole: the name
   * and the first thing they noticed are each skippable, so all four
   * combinations have to be a true sentence on their own (#249).
   */
  it("opens in their name and their words, and shortens when it cannot", () => {
    const both = buildPortfolio({ ...EMPTY_ANSWERS, name: "Tim", pains: ["rushing"] });
    expect(both.opening).toBe("Tim, you said rushing. Now it's a number.");
    expect(buildPortfolio({ ...EMPTY_ANSWERS, pains: ["rushing"] }).opening).toBe(
      "You said rushing. Now it's a number."
    );
    expect(buildPortfolio({ ...EMPTY_ANSWERS, name: "Tim" }).opening).toBe(
      "Tim, the numbers start today."
    );
    expect(buildPortfolio(EMPTY_ANSWERS).opening).toBe("The numbers start today.");
  });

  /**
   * His opening line and the plan's three lines land on ONE screen, a
   * few pixels apart, so a phrase in both is the app saying the same
   * thing twice in the same breath.
   *
   * This is not hypothetical. The first version of the opening read
   * "Sixty seconds a day, measured." directly above `PLAN_LINES.dayOne`
   * ("Day 1: The baseline. Sixty seconds, measured."), and nobody
   * noticed until three judges read the screen as a whole rather than
   * the strings one at a time. Word pairs, because a shared pair is
   * what the ear actually hears; pairs of pure filler don't count.
   */
  it("never says the same thing twice on the plan screen", () => {
    const FILLER = new Set(
      "a an the and or of to in on it its is you your i my for at that this with from then so be will was".split(" ")
    );
    const pairs = (s: string) => {
      const w = s.toLowerCase().replace(/[^a-z0-9\s]/g, " ").split(/\s+/).filter(Boolean);
      return w.slice(0, -1).flatMap((x, i) =>
        FILLER.has(x) && FILLER.has(w[i + 1]) ? [] : [`${x} ${w[i + 1]}`]
      );
    };
    for (const a of every) {
      const plan = buildPortfolio(a);
      /*
       * Their OWN words are exempt. "You said trailing off" and "the
       * unit for trailing off" are supposed to be the same phrase: that
       * is the app proving it kept the answer, not repeating itself.
       * Everything Demos adds around it has to be new.
       */
      const said = plan.focus?.said ?? "";
      const strip = (s: string) => (said ? s.split(said).join(" ") : s);
      /* The steps as the screen draws them count too (intro-b-12). */
      const drawn = plan.stepParts.flatMap((s) => [s.lead, s.detail]);
      const rest = new Set(
        [...plan.lines, ...drawn, plan.boss?.line ?? ""].map(strip).flatMap(pairs)
      );
      const shared = pairs(strip(plan.opening)).filter((x) => rest.has(x));
      expect([plan.opening, shared]).toEqual([plan.opening, []]);
    }
  });

  it("picks the boss from the goal", () => {
    expect(buildPortfolio({ ...EMPTY_ANSWERS, goal: "feet" }).boss?.name).toBe("Hostile Q&A");
    expect(buildPortfolio({ ...EMPTY_ANSWERS, goal: "present" }).boss?.name).toBe("Weekly boss");
  });

  it("repeats the answer back on day one, in their words", () => {
    expect(dayOneNote({ ...EMPTY_ANSWERS, pains: ["fillers", "rushing"] })).toBe(
      "You said: fillers, rushing. The baseline sets the number to beat."
    );
    expect(dayOneNote(EMPTY_ANSWERS)).toBeUndefined();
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
    const kept = topicsFor("school").map((t) => t.id);
    for (const id of ["t10", "t11", "t18"]) expect(kept).not.toContain(id);
    expect(kept).toContain("t19");
    expect(kept.length).toBe(TOPICS.length - 3);
    expect(topicsFor("work")).toBe(TOPICS);
    expect(topicsFor("all")).toBe(TOPICS);
  });
});
