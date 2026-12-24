import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { TRAIT, TRAITS as TAUGHT } from "@/content/traits";
import { LESSONS } from "@/content/lessons";
import { PATH } from "@/content/path";
import { COMMANDS, findCommands } from "./commands";
import type { CoachOutput } from "./coach";
import { DIMENSION_NAME, dimensionRows, rowsHeadline, STRONG_PHRASE } from "./dimension-rows";
import { DRILLS } from "./drills";
import { GAMES } from "./games";
import { heardOf } from "./heard";
import { cueShortSentence, cueTitle, warmupLead } from "./carried-cue";
import { SKILLS } from "./life";
import { computeMetrics, type RepMetrics } from "./metrics";
import { coachRows, skillRows } from "./numbers";
import { plainLine } from "@/components/press/Bubble";
import { MEASURES } from "./lesson-view";
import { UNITS } from "./path";
import { SKILL_STEPS, saysOf } from "./skill-walk";
import { tipLabel } from "./tip-labels";
import { TOPIC_SHAPES } from "./topics";
import { placeWords } from "./trait-readings";
import { practiseLabel } from "./trait-sheet";
import { wonHead } from "./glance";
import { TRAITS } from "./traits";

/*
 * One name for restarts (#502, Timothy 18 Nov: "I don't really
 * understand restarts either"). A sentence the speaker began, broke off
 * and started again is a "sentence restart" wherever it is counted or
 * explained. Three readers read eight labels cold; "Restarts" alone read
 * as restarting the recording, "Self-corrections" as grammar fixes, and
 * "Restart control" was a second name for the same count. So the word
 * alone is only the name of the skill, beside Fillers, Pausing, Pace and
 * Variety. The stored key stays `repairs`.
 *
 * Every string module the trait's words come from is swept here the way
 * lib/tip-labels.test.ts sweeps the pause words: the lines are built by
 * the code that builds them on screen, not copied.
 */

const OLD_NAMES = /\bRestart control\b|\bself[- ]correct/i;
/* The noun alone: "restart" or "restarts" not after "sentence". The verb
   ("restarted 3 sentences", "restart fewer sentences") is free. */
const BARE_NOUN = /(?<!sentence )\brestarts?\b(?! (?:one|fewer|a|the|your|it|them|every|each) sentences?\b)/i;
const WORDS_OF_489 = /restarted phrases?/i;
/* The skill's own name: alone, with its level, its score, beside another skill's, or as what a line says of the row. */
const NAMED = /\bRestarts\b(?=$| (are|score|and (?:Fillers|Pausing|Pace|Variety))\b| \|)|(?<=gain is in )Restarts\b/g;

const SAID_WELL = { wordCount: 150, distinctRatio: 0.62, repeatShare: 0.05 };
const COACH = {
  focus: "",
  strength: "",
  coachLine: "",
  supply: null,
  dimensions: Object.fromEntries(
    (["structure", "credibility", "engagement", "confidence"] as const).map((k) => [
      k,
      { score: 60, citedMoment: '"you do the small version"', improve: "Open with the claim." },
    ])
  ),
} as unknown as CoachOutput;

const TIER1 = { pause: 72, fillers: 55, repairs: 33, pace: 93, range: 66 };

function everyTip(): string[] {
  const all = new Set<string>();
  for (const t of Object.values(TRAIT)) for (const x of t.howTo) all.add(x);
  for (const s of Object.values(TOPIC_SHAPES)) for (const x of s.tips) all.add(x);
  for (const d of DRILLS) for (const x of d.tips) all.add(x);
  for (const g of GAMES) for (const x of g.tips) all.add(x);
  for (const p of PATH) for (const x of p.tips) all.add(x);
  for (const l of LESSONS) for (const p of l.practices) for (const x of p.tips) all.add(x);
  for (const u of UNITS) for (const l of u.lessons) for (const x of l.tips) all.add(x);
  return [...all];
}

/** Every line the trait's name or count can reach the screen in. */
function sweep(): string[] {
  const out: string[] = [];
  const add = (...s: (string | null | undefined)[]) => s.forEach((x) => x && out.push(x));

  /* The trait itself: card, score, level, unit, teaching. */
  for (const t of Object.values(TRAIT)) {
    add(t.name, t.why, t.distinction, t.walkthrough.ask, t.walkthrough.before.name, t.walkthrough.after.name, t.walkthrough.note);
    /* the skill told, after its short name, which is the one word on the record too (lib/life.ts SKILLS) */
    add(...SKILL_STEPS.map((step) => plainLine(saysOf(t.id, step).split("\n").at(-1)!)), MEASURES[t.id]);
    add(placeWords({ id: t.id, percentile: 40 }));
  }
  for (const t of TRAITS) add(t.name);
  for (const t of TAUGHT) add(practiseLabel(t.id));
  add(...Object.values(DIMENSION_NAME), ...Object.values(STRONG_PHRASE));
  for (const more of [[], [{ key: "pause" as const, from: 2, to: 3, paid: 66, more: 5 }]]) { const won = wonHead({ levelUp: [{ key: "repairs", from: 2, to: 3, paid: 66, more: 5 }, ...more] }); add(won?.title, won?.line); }

  /* Every tip and its face. */
  for (const tip of everyTip()) add(tip, tipLabel(tip));
  for (const l of LESSONS) add(l.title, l.blurb);
  for (const p of PATH) add(p.title);

  /* What he heard, the cue carried to tomorrow and its answer, and every number. */
  for (const n of [0, 1, 3]) {
    const metrics = { ...computeMetrics([], 62), repairCount: n, repairsPerMin: n, substance: SAID_WELL } as RepMetrics;
    const heard = heardOf({ trait: "repairs", metrics, scorable: true });
    add(heard?.say, heard?.next?.line, warmupLead({ kind: "restarts", word: null, last: n }));
    for (const before of [0, 2, 5]) add(heardOf({ trait: "repairs", metrics, scorable: true, cue: { answer: { kind: "restarts", word: null, now: n, before, held: n < before }, cue: null, fresh: false, next: null } as never })?.say);
    for (const r of [...skillRows({ metrics, tier1: TIER1, scored: true }), ...coachRows({ dimensions: COACH.dimensions, tier1: TIER1, anchors: { hedgeCount: 2, restartCount: n }, metrics })]) add(r.why, r.how);
  }
  add(cueTitle({ kind: "restarts", word: null }), cueShortSentence({ kind: "restarts", word: null }));

  /* The rows' headline with the trait lowest, at both bands. */
  add(rowsHeadline(dimensionRows({ pause: 90, fillers: 80, repairs: 30, pace: 85, range: 88 }, null)));
  add(rowsHeadline(dimensionRows({ pause: 90, fillers: 80, repairs: 60, pace: 85, range: 88 }, null)));

  /* The command menu as it is drawn: titles only, the aliases are hidden. */
  for (const c of COMMANDS) add(c.title);
  return out;
}

describe("one name for restarts (#502)", () => {
  const lines = sweep();

  it("finds the lines", () => {
    expect(lines.length).toBeGreaterThan(200);
    expect(lines.filter((s) => /sentence restarts?/i.test(s)).length).toBeGreaterThan(10);
  });

  it("never says Restart control or Self-corrections", () => {
    for (const s of lines) expect(s, s).not.toMatch(OLD_NAMES);
  });

  it("never says a bare restart: a count is always of sentence restarts, and the word alone is the skill", () => {
    for (const s of lines) expect(s.replace(NAMED, ""), s).not.toMatch(BARE_NOUN);
    for (const s of lines) expect(s, s).not.toMatch(WORDS_OF_489);
  });

  it("never says a sentence is started over in a tip, where it reads as the recording", () => {
    for (const tip of everyTip()) {
      expect(tip, tip).not.toMatch(/\bstart(s|ed|ing)? over\b/i);
      expect(tipLabel(tip), tip).not.toMatch(/\bstart(s|ed|ing)? over\b/i);
    }
  });

  it("names every one of the five the same on its card, its score, its level and the menu", () => {
    expect(TRAIT.repairs.name).toBe("Restarts");
    for (const { id, name } of SKILLS) expect([TRAIT[id].name, DIMENSION_NAME[id], TRAITS.find((t) => t.key === id)?.name, TAUGHT.find((t) => t.id === id)?.name, COMMANDS.find((c) => c.id === `trait:${id}`)?.title], id).toEqual(Array(5).fill(name));
  });

  it("is always about a sentence, when he says what he heard", () => {
    const say = (n: number) => heardOf({ trait: "repairs", metrics: { ...computeMetrics([], 62), repairCount: n, substance: SAID_WELL } as RepMetrics, scorable: true })?.say;
    for (const n of [0, 1, 2, 3, 12]) expect(say(n)).toMatch(/\bsentence\b/);
    expect(say(3)).toMatch(/a sentence started twice/);
  });

  /* The five skills have one word each since the redesign (lib/life.ts): Fillers,
     Pausing, Restarts, Pace, Variety. The word stands alone only as that name, over
     a row or on a ring, and what is under it says it is about a sentence. */
  it("is Restarts where the five are named, and the line under it says what of", () => {
    expect(SKILLS.find((k) => k.id === "repairs")?.name).toBe("Restarts");
    for (const n of [0, 1, 3]) {
      const row = skillRows({ metrics: { ...computeMetrics([], 62), repairCount: n, substance: SAID_WELL } as RepMetrics, tier1: TIER1, scored: true }).find((r) => r.key === "repairs")!;
      expect([row.name, row.value]).toEqual(["Restarts", String(n)]);
      expect(row.why).toMatch(/\bsentence\b/);
    }
  });

  it("takes a plural verb in the rows' headline", () => {
    expect(rowsHeadline(dimensionRows({ pause: 90, fillers: 80, repairs: 30, pace: 85, range: 88 }, null))).toMatch(
      /Restarts are the one to work on\.$/
    );
    expect(rowsHeadline(dimensionRows({ pause: 90, fillers: 80, repairs: 60, pace: 85, range: 88 }, null))).toMatch(
      /The most to gain is in Restarts\.$/
    );
    expect(rowsHeadline(dimensionRows({ pause: 30, fillers: 80, repairs: 90, pace: 85, range: 88 }, null))).toMatch(
      /Pausing is the one to work on\.$/
    );
  });

  it("says the skill on You's key, so it never reads as practising the restarts", () => {
    expect(practiseLabel("repairs")).toBe("Practise finishing sentences");
  });

  it("still finds the trait by its old words in the command menu", () => {
    for (const q of ["restart", "restart control", "self corrections", "false starts", "sentence"]) {
      expect(
        findCommands(q).some((c) => c.id === "trait:repairs"),
        q
      ).toBe(true);
    }
  });
});

/*
 * The review of #502. One name made two counts that disagreed read as a
 * contradiction, and two lines read the wrong way round.
 */
describe("one name, one number (the review of #502)", () => {
  const take = (repairCount: number, extra: Partial<RepMetrics> = {}) =>
    ({ ...computeMetrics([], 65), repairCount, repairsPerMin: repairCount, substance: SAID_WELL, ...extra }) as RepMetrics;
  const steady = (metrics: RepMetrics, restartCount: number, tier1: Parameters<typeof coachRows>[0]["tier1"] = TIER1) => coachRows({ dimensions: COACH.dimensions, tier1, anchors: { hedgeCount: 2, restartCount }, metrics }).find((r) => r.name === "Steadiness")!.why;

  it("Steadiness counts the Restarts row's restarts, not the judge's wider count", () => {
    /* countRestarts adds every "I mean", "wait no" and "sorry" to the
       row's count; the take below had 1 restart and 2 of those. */
    expect(skillRows({ metrics: take(1), tier1: TIER1, scored: true }).find((r) => r.key === "repairs")?.value).toBe("1");
    expect(steady(take(1), 3)).toMatch(/2\u00a0phrases like “maybe” or “I guess”, 1\u00a0sentence restart\.$/);
    expect(steady(take(0), 2)).toMatch(/“I guess”, no sentence restarts\.$/);
    /* No line ends on a bare count: the number keeps its word. */
    expect(steady(take(3), 3)).toContain("3\u00a0sentence restarts");
  });

  it("keeps the judge's count where no Restarts row is drawn", () => {
    const before = { pause: 72, fillers: 55, pace: 93, range: 66 };
    expect(skillRows({ metrics: take(0), tier1: before, scored: true }).some((r) => r.key === "repairs")).toBe(false);
    expect(steady(take(0), 3, before)).toMatch(/3\u00a0sentence restarts\.$/);
  });

  it("never says how many where a stored score of 0 cannot say", () => {
    const row = skillRows({ metrics: take(4, { repairsAtLeast: true }), tier1: TIER1, scored: true }).find((r) => r.key === "repairs")!;
    expect([row.value, row.why.startsWith("A minute, at least.")]).toEqual(["3+", true]);
    expect(steady(take(4, { repairsAtLeast: true }), 6)).toMatch(/6\u00a0sentence restarts\.$/);
  });

  it("opens no tip with an order to restart, and never calls a restart not an error", () => {
    for (const tip of everyTip()) expect(tip, tip).not.toMatch(/^Restart\b/);
    expect(TRAIT.repairs.distinction).not.toMatch(/restarts? is not/i);
    expect(TRAIT.repairs.distinction).toMatch(/restart the sentence/);
  });
});

/* At 320 a long name beside "Work on this" was once cut short. A name and what is under it wrap instead. */
it("cuts no row's name short in Every number", () => {
  const src = readFileSync("components/result/Numbers.tsx", "utf8");
  expect(src).toContain('<b data-row-name="">{set(name)}</b>');
  expect(src).not.toMatch(/\btruncate\b|line-clamp|textOverflow/);
  expect(readFileSync("app/globals.css", "utf8").match(/\.num-row[^{]*\{[^}]*\}/g)?.join("")).not.toMatch(/ellipsis|nowrap/);
});
