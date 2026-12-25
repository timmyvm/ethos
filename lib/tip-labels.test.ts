import { describe, expect, it } from "vitest";
import { TRAIT } from "@/content/traits";
import { TOPIC_SHAPES } from "@/lib/topics";
import { DRILLS } from "@/lib/drills";
import { GAMES } from "@/lib/games";
import { PATH } from "@/content/path";
import { LESSONS } from "@/content/lessons";
import { tipLabel } from "@/lib/tip-labels";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { RepResult } from "@/components/RepResult";
import type { TakeAudio } from "@/components/TakeAudio";
import { PAINS } from "@/content/portfolio";
import { EMPTY_ANSWERS } from "@/lib/answers";
import { cueTitle, warmupLead } from "@/lib/carried-cue";
import type { RepRow } from "@/lib/client-data";
import type { CoachOutput } from "@/lib/coach";
import { DIMENSION_NAME } from "@/lib/dimension-rows";
import { threeCounts } from "@/lib/groove-note";
import { answerFact, heardOf } from "@/lib/heard";
import { computeMetrics, type Pause, type RepMetrics } from "@/lib/metrics";
import { PAUSE_WHY_WORDS } from "@/lib/pause-mark";
import { reportJudged, type JudgedPause, type PauseVerdict } from "@/lib/pause-quality";
import { buildPortfolio } from "@/lib/portfolio";
import { personalBests } from "@/lib/rewards";
import { scoreView } from "@/lib/score-view";
import { placeWords } from "@/lib/trait-readings";

/*
 * Every tactic the recording screen, a lesson or a practice can show
 * has a glanceable face: at most five words (feedback round, 25 Sep:
 * "wouldn't read the instructions"). The sentence itself opens on tap.
 */
function everyTip(): string[] {
  const all = new Set<string>();
  for (const t of Object.values(TRAIT)) for (const x of t.howTo) all.add(x);
  for (const s of Object.values(TOPIC_SHAPES)) for (const x of s.tips) all.add(x);
  for (const d of DRILLS) for (const x of d.tips) all.add(x);
  for (const g of GAMES) for (const x of g.tips) all.add(x);
  for (const p of PATH) for (const x of p.tips) all.add(x);
  for (const l of LESSONS) for (const p of l.practices) for (const x of p.tips) all.add(x);
  return [...all];
}

describe("a tactic, short", () => {
  const tips = everyTip();

  it("finds the tactics", () => {
    expect(tips.length).toBeGreaterThan(100);
  });

  it("gives every shipped tactic a label written by hand", () => {
    expect(tips.filter((t) => tipLabel(t).endsWith("…"))).toEqual([]);
  });

  it("keeps every label to five words, with no dash and no banned word", () => {
    for (const t of tips) {
      const label = tipLabel(t);
      expect(label.split(/\s+/).length, label).toBeLessThanOrEqual(5);
      expect(label, label).not.toMatch(/—|–/);
      expect(label, label).not.toMatch(/\b(gym|workout|drill|reps?|training)\b/i);
    }
  });

  /* The two-second test (#483, Timothy on 16 Nov: "Concrete nouns" and
     "A short concrete noun beats a long abstract one every time" could
     not be understood in two seconds). A tactic is read by someone who
     never studied grammar, so no grammar word reaches one: an example
     says it instead ("exams", not "stuff"). The headings over the
     tactics (a lesson's title and blurb, a practice's angle) are held to
     the same words. */
  it("says every tactic without a grammar word", () => {
    const GRAMMAR = /\b(nouns?|pronouns?|clauses?|abstract|concrete|connectives?|register|cadence|emphasis|fillers?|crutch)\b/i;
    for (const t of tips) {
      expect(t, t).not.toMatch(GRAMMAR);
      expect(tipLabel(t), t).not.toMatch(GRAMMAR);
    }
    for (const l of LESSONS) {
      expect(l.title, l.id).not.toMatch(GRAMMAR);
      expect(l.blurb, l.id).not.toMatch(GRAMMAR);
    }
    for (const p of PATH) expect(p.title, p.id).not.toMatch(GRAMMAR);
  });

  it("falls back to a short clause for an unlabelled sentence", () => {
    expect(tipLabel("Say one true thing about the weather, then stop.")).toBe(
      "Say one true thing about…"
    );
  });

  /* The two-second sweep (#490): the app's own words for a pause and its
     scoring never reach these surfaces. A pause is "between sentences" or
     "mid-sentence", a filled one has "an um" next to it; nothing "lands",
     "searches" or is "composed" or "held"; no "wpm", "crutch", "hedge",
     "dead air", "cold open" or "gear"; a rule is said with its number
     ("0 a minute scores 100"), never "None scores 100" or "earns a bonus";
     the plan names no count of stars (#486). */
  it("says the pause surfaces in plain words (#490)", () => {
    const APP_WORDS =
      /\b(landed|landing|land(s)? (a|the|your) points?|let your points land|searching|composed|held pauses?|hold 1|silence you've held|crutch|wpm|hedges?|counted rather than judged|dead air|none scores|earns a bonus|cold open|gear|distinct words?|follow-through|reads as)\b/i;
    const lines = plainSweepLines();
    expect(lines.length).toBeGreaterThan(150);
    for (const s of lines) expect(s, s).not.toMatch(APP_WORDS);
    for (const s of lines) expect(s, s).not.toMatch(/—|\bINSTEAD\b/);
    /* The plan's later unit says where it stands, never the stars it opens at. */
    for (const p of PAINS) {
      const plan = buildPortfolio({ ...EMPTY_ANSWERS, pains: [p.id] });
      for (const s of plan.lines) expect(s, s).not.toMatch(/\bopens at \d+ stars?\b/i);
    }
  });
});

/* ---- #490: every line the pause surfaces can say, gathered for the sweep ---- */

const P = (t: number, kind: Pause["kind"], verdict?: PauseVerdict, len = 1.1, note = ""): JudgedPause =>
  ({ t, len, kind, ...(verdict ? { verdict } : {}), note }) as JudgedPause;
const MIC = "0:15 · 1.0s with a sound in it. The mic heard it, the transcript didn't.";
const PAUSE_SETS: JudgedPause[][] = [
  [P(2, "pre", "landing"), P(20, "mid", "hesitation"), P(33, "mid", "hesitation"), P(41, "pre", "landing")],
  [P(2, "pre", "landing"), P(15, "pre", "filled")],
  [P(2, "pre", "landing"), P(15, "pre", "filled", 1, MIC), P(30, "mid", "filled")],
  [P(2, "pre", "hesitation"), P(20, "mid", "hesitation"), P(50, "pre", "dead", 4)],
  [P(2, "pre", "opening"), P(41, "pre", "landing"), P(58, "pre", "landing")],
  [P(9, "beat", "beat", 0.4)],
  [P(20, "mid", "hesitation")],
  [P(20, "pre", "hesitation"), P(30, "pre", "hesitation"), P(44, "pre", "landing")],
  [P(2, "pre"), P(17, "mid"), P(30, "pre")],
];
const SAID_WELL = { wordCount: 150, distinctRatio: 0.62, repeatShare: 0.05 };
const visibleText = (html: string) =>
  html.replace(/<[^>]+>/g, " ").replace(/&quot;/g, '"').replace(/&#x27;/g, "'").replace(/\s+/g, " ");

const SWEEP_COACH = {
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

function sweepTake(over: Partial<RepRow>): RepRow {
  return {
    id: Math.random().toString(36),
    lesson_id: null,
    created_at: new Date(2026, 7, 9, 12).toISOString(),
    duration_s: 60,
    transcript:
      "The best part of my week was a long walk by the river with my sister after work on Friday, talking about nothing much.",
    wpm: 145,
    filler_count: 3,
    fillers: [],
    pauses: [],
    stars: 2,
    focus: null,
    strength: null,
    supply: null,
    ethos_index: 600,
    audio_path: null,
    dimensions: null,
    mode: "daily",
    mods: [],
    xp_multiplier: 1,
    boss_topic_id: null,
    accuracy: null,
    capture_mode: "voice",
    ...over,
  } as RepRow;
}

function plainSweepLines(): string[] {
  const out: string[] = [];
  const add = (...s: (string | null | undefined)[]) => s.forEach((x) => x && out.push(x));

  add(...Object.values(PAUSE_WHY_WORDS), ...Object.values(DIMENSION_NAME));
  for (const set of PAUSE_SETS) {
    const metrics = {
      ...computeMetrics([], 62),
      pauses: set,
      heldPauses: set.filter((p) => p.kind !== "beat").length,
      composedPauses: set.filter((p) => p.kind === "pre").length,
      midSentencePauses: set.filter((p) => p.kind === "mid").length,
      unvoicedHesitations: 4,
      substance: SAID_WELL,
    } as RepMetrics;
    /* The report's own line. */
    add(reportJudged(set, 62).headline);
    /* The score, and the one thing he asks for next. */
    const spoken = Array.from({ length: 60 }, (_, k) => ({ word: `word${k}`, start: k, end: k + 0.4 }));
    const heard = heardOf({ trait: "pause", metrics, scorable: true, words: spoken, transcript: spoken.map((w) => w.word).join(" ") });
    add(heard?.title, heard?.other);
    const view = scoreView({ metrics, scorable: true, index: 640, trait: "pause" });
    add(view.told, view.fact?.label, view.fact?.means, view.rest?.text);
    add(threeCounts("pause", [1, 0, 3]));
    /* The page of a recording, with its words, every number and the reasons folded under them, with a sound to play and without. */
    const take = { element: null, ref: { current: null }, playable: true, failed: false, retry: () => {}, span: null, play: () => {}, pause: () => {} } as TakeAudio;
    const tier1 = { pause: 72, fillers: 55, repairs: 33, pace: 93, range: 66 };
    const result = { transcript: spoken.map((w) => w.word).join(" "), words: spoken, repId: "sweep", metrics, tier1, anchors: { hedgeCount: 2, restartCount: 1 }, coach: SWEEP_COACH, ethosIndex: 640, scorable: true, day: "that day" };
    for (const playable of [true, false]) add(visibleText(renderToStaticMarkup(createElement(RepResult, { result, take: { ...take, playable } }))));
    /* The cue carried to tomorrow, about pauses, and its answer the day after. */
    for (const kind of ["searching", "filled", "unheld"] as const) {
      const c = { kind, word: null, last: 2 };
      add(warmupLead(c), cueTitle(c));
      for (const [now, before] of [[0, 3], [1, 3], [2, 2], [3, 1]]) { const f = answerFact({ kind, word: null, now, before, held: now < before }); add(`${f.value} ${f.label}, ${f.means}`); }
    }
  }

  /* The records on Every number. */
  const clean = { ...computeMetrics([], 62), fillerCount: 0, wpm: 145, substance: SAID_WELL } as RepMetrics;
  const prior = [sweepTake({ filler_count: 5, pauses: [P(2, "pre", "landing")] })];
  for (const b of personalBests(prior, { ...clean, fillersPerMin: 1, heldPauses: 6 } as RepMetrics, 900)) add(b.headline, b.detail);

  /* A lesson's page, the practice titles and each trait's own words. */
  for (const l of LESSONS) add(l.title, l.blurb);
  for (const p of PATH) add(p.title);
  for (const t of Object.values(TRAIT)) {
    add(t.why, t.walkthrough.ask, t.walkthrough.before.name, t.walkthrough.after.name, t.walkthrough.note);
    add(placeWords({ id: t.id, percentile: 40 }));
  }

  /* The introduction's plan and Demos's replies. */
  for (const p of PAINS) {
    add(p.line, p.reply);
    const plan = buildPortfolio({ ...EMPTY_ANSWERS, pains: [p.id] });
    add(...plan.lines);
  }
  return out;
}
