import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { RecordKey } from "@/components/rep/Minute";
import { Reading } from "@/components/rep/Reading";
import { Stage } from "@/components/rep/Stage";
import { shapeOf } from "@/components/rep/Warmup";
import { LESSONS } from "@/content/lessons";
import type { Cue } from "./carried-cue";
import type { RepRow } from "./client-data";
import { computeMetrics, substance, type RepMetrics } from "./metrics";
import { withFrom } from "./back-from";
import { cueTitle, warmupLead } from "./cue-words";
import { DRILLS } from "./drills";
import { BOSS_RULE, bossPrompt, resolveRepConfig } from "./rep-config";
import {
  askOf,
  backLabel,
  celebratesStreak,
  clock,
  defaultBack,
  goalOf,
  leaveSays,
  liveSays,
  tipRooms,
  lostAsked,
  overRecord,
  recordsBroken,
  micLostLine,
  micLostSaid,
  tooShort,
  bossTip,
  newsBefore,
  oneLine,
  overSays,
  slipSays,
  waitTitle,
  withoutDone,
} from "./rep-screen";
import { personalBests } from "./rewards";
import { talkFrom } from "./skill-walk";
import { repairAfterTake, type RepairState, type StreakState } from "./streak";
import { ONE_MORE, wayOn } from "./way-on";
import { repSource } from "./test-stubs/rep-source";

const streak = (over: Partial<StreakState> = {}): StreakState => ({
  current: 0,
  longest: 0,
  atRisk: false,
  didToday: false,
  frozenInRun: 0,
  ...over,
});

const metrics = (over: Partial<RepMetrics> = {}): RepMetrics => ({
  ...computeMetrics([], 60),
  durationS: 60,
  wpm: 145,
  fillerCount: 3,
  fillersPerMin: 3,
  heldPauses: 2,
  composedPauses: 0,
  midSentencePauses: 2,
  stars: 2,
  ...over,
});

const rep = (over: Partial<RepRow> = {}): RepRow =>
  ({
    id: Math.random().toString(36),
    duration_s: 60,
    filler_count: 5,
    ethos_index: 600,
    pauses: [],
    created_at: new Date().toISOString(),
    ...over,
  }) as RepRow;

describe("celebratesStreak", () => {
  it("rolls the streak up on the take that made today count", () => {
    expect(celebratesStreak(streak({ current: 7, didToday: true }), { didToday: false })).toBe(true);
  });

  it("stays down on a second take of a day already spoken", () => {
    // Retake, Go again, Practice 2 of 3, or an evening take: the roll
    // and the day-7 fanfare used to replay on every one.
    expect(celebratesStreak(streak({ current: 7, didToday: true }), { didToday: true })).toBe(false);
  });

  it("stays down when the take's row never landed", () => {
    // Yesterday keeps a 6-day streak alive; nothing grew today.
    expect(celebratesStreak(streak({ current: 6, didToday: false }), { didToday: false })).toBe(false);
  });

  it("celebrates when the screen never learned the day's start", () => {
    expect(celebratesStreak(streak({ current: 1, didToday: true }), null)).toBe(true);
    expect(celebratesStreak(streak({ current: 0 }), null)).toBe(false);
  });
});

describe("the clock", () => {
  it("counts whole seconds and never rounds one up", () => {
    expect([0, 0.9, 14.99, 60, 75.4, 600].map(clock)).toEqual(["0:00", "0:00", "0:14", "1:00", "1:15", "10:00"]);
  });
});

describe("goalOf: what the row of dots comes to", () => {
  it("is a minute, whatever the most a recording may run is", () => {
    const lesson = resolveRepConfig({ lesson: "the-landing", q: "1" });
    expect(lesson.maxSeconds).toBe(90);
    expect(goalOf(lesson)).toBe(60);
    expect(goalOf(resolveRepConfig({ topic: "t1" }))).toBe(60);
  });

  it("is the clock itself where the clock is the point: a tight timer, a game, the boss", () => {
    expect(goalOf(resolveRepConfig({ lesson: "f1", mods: "tight", premium: true }))).toBe(30);
    expect(goalOf(resolveRepConfig({ game: "rush", q: "ru1", level: 3 }))).toBe(20);
    expect(goalOf(resolveRepConfig({ game: "qa", q: "qa1" }))).toBe(90);
    expect(goalOf(resolveRepConfig({ boss: "crispr" }))).toBe(90);
    // and nothing in an address moves it
    expect(goalOf(resolveRepConfig({ boss: "crispr" }), "30")).toBe(90);
  });

  it("lets a first one ask for less, never for more than a minute or for nothing", () => {
    const lesson = resolveRepConfig({ lesson: "the-landing", q: "1" });
    expect(goalOf(lesson, "30")).toBe(30);
    for (const junk of [null, "", "0", "5", "90", "-3", "soon"]) expect(goalOf(lesson, junk), String(junk)).toBe(60);
  });
});

describe("askOf: the topic, and the one thing to do this time", () => {
  it("is a practice's own topic and the first of its three tactics", () => {
    for (const lesson of LESSONS) {
      lesson.practices.forEach((practice, i) => {
        const ask = askOf(resolveRepConfig({ lesson: lesson.id, q: String(i + 1), pool: "all" }));
        expect(ask.topic, lesson.id).toBe(practice.prompt);
        expect(practice.tips[0].startsWith(ask.tip), lesson.id).toBe(true);
        /* the last one is from memory, and says so before they start */
        expect(ask.also, lesson.id).toBe(i === 2 ? "The topic hides when you start." : "");
      });
    }
  });

  /* Why it works is a second line, and nobody reads two before they talk. */
  it("is one thing to do, said once: what explains it goes, and one half of it never does", () => {
    expect(oneLine('Close your mouth between sentences. You can\'t say "um" with it shut.')).toBe("Close your mouth between sentences.");
    expect(oneLine("Pause long enough to count to two in your head.")).toBe("Pause long enough to count to two in your head.");
    for (const whole of ['Need a second to think? Stay quiet instead of saying "um".', 'Name a thing in full once, like "my new phone". Then just say "it".', 'Skip "really" and "very". Say the exact word instead.']) expect(oneLine(whole), whole).toBe(whole);
  });

  it("never says a length that is not the one at the end of the dots", () => {
    expect(askOf(resolveRepConfig({ lesson: "f1" })).tip).toBe("Sixty seconds, no notes.");
    expect(askOf(resolveRepConfig({ lesson: "f1", mods: "tight", premium: true })).tip).toBe("30 seconds, no notes.");
  });

  it("says a game's direction and the boss's rule whole: a score may not mark down what the screen never said", () => {
    const boss = resolveRepConfig({ boss: "crispr" });
    expect(askOf(boss)).toEqual({ topic: "CRISPR", tip: bossTip(boss.topic!.truth.length), also: "" });
    /* how many there are to cover, no clock (#486), and that a wrong one owned up to costs less, which is the check's own rule (lib/rep-config.ts) */
    expect(BOSS_RULE).toMatch(/Say so/);
    expect(bossPrompt(boss.topic!)).toContain(BOSS_RULE);
    expect(bossTip(5)).toBe("All 5 points, from memory. Not sure of one? Say so.");
    expect(bossTip(5)).not.toMatch(/second|minute/);
    expect(askOf(resolveRepConfig({ game: "qa", q: "qa2" }))).toEqual({ topic: "Would you rather be respected or liked?", tip: "When I cut in, hold a second.", also: "" });
  });

  it("splits an older practice's paragraph into what to talk about and what to do", () => {
    const ask = (id: string) => askOf(resolveRepConfig({ lesson: id }));
    expect(ask("f3")).toMatchObject({ topic: "Describe your morning routine", tip: 'Pause wherever you\'d say "um".' });
    // one that opens with what to do: the topic is the first whole sentence of it
    expect(ask("t3")).toMatchObject({ topic: "Your topic is the last object you touched", tip: "No think time. Go." });
    // a question keeps its mark, and one sentence is a topic with the practice's own tactic
    for (const d of DRILLS) {
      const { topic, tip } = ask(d.id);
      expect(topic.length, d.id).toBeGreaterThan(12);
      expect(topic, d.id).not.toMatch(/\.$/);
      expect(tip.length, d.id).toBeGreaterThan(8);
      expect(d.prompt, d.id).toContain(topic);
    }
  });

  it("is yesterday's cue on the day's first one, in the two lines the reminder says", () => {
    const cue: Cue = { kind: "filler", word: "like", from: 9, last: 9, givenOn: "2026-12-22", answeredOn: null, tries: 0, line: null };
    const ask = askOf(resolveRepConfig({ lesson: "the-landing", q: "1" }), cue);
    expect(ask.tip).toBe(`${warmupLead(cue)}. ${cueTitle(cue)}.`);
    expect(ask.tip).toBe("Last time, “like” 9 times. Pause where the “like” was.");
  });

  it("says he will cut in when somebody has stacked that on a practice", () => {
    expect(askOf(resolveRepConfig({ lesson: "f1", mods: "interrupt", premium: true })).also).toBe("I cut in once.");
  });
});

/*
 * The one line over Record. More than one could be true; the first in this order
 * is said, and nothing else is.
 */
describe("overRecord: one line, in its order", () => {
  const all = { waiting: "mic", online: false, thinking: false, noVideo: true, video: true, news: true, inApp: "Instagram", crowdNoise: true, repair: { run: 5, counted: 1 }, spent: true, best: "Your best at level 2: 712." } as const;
  it("goes down the list as each stops being true", () => {
    const order = ["wait", "offline", "no-video", "video", "first", "browser", "noise", "keep", "spent", "best", "none"];
    const keys = ["waiting", "online", "noVideo", "video", "news", "inApp", "crowdNoise", "repair", "spent", "best"] as const;
    let p: Parameters<typeof overRecord>[0] = { ...all };
    expect(overRecord(p).kind).toBe(order[0]);
    keys.forEach((k, i) => {
      p = { ...p, [k]: k === "online" ? true : k === "spent" ? false : null };
      expect(overRecord(p).kind, `without ${k}`).toBe(order[i + 1]);
    });
  });

  it("has nothing to say where nothing is news: Today said talk for a minute, and the line of dots says how long (loop-21)", () => {
    expect(overRecord({}).text).toBe("");
    expect(overRecord({ online: true }).text).toBe("");
  });

  it("sends the promises about the mic and the camera on to Privacy, and nothing else", () => {
    expect(overRecord({ video: true })).toMatchObject({ text: "The video never leaves this device.", privacy: true });
    expect(overRecord({ news: true })).toMatchObject({ text: "The mic is only on while you record.", privacy: true });
    expect(overRecord({ spent: true }).privacy).toBeUndefined();
  });

  /* It stood right over the key without one, as a name for it, and "You're offline. It sends itself when you're online" had one stop here and two once it was kept (31 Dec, #989). It stands under the clock now, on the line's own left edge. */
  it("is a sentence, with its full stop, whichever it is, and is short enough to be read before pressing it", () => {
    for (const p of [{ online: false, sends: true }, { online: false, sends: false }, { noVideo: true }, { video: true }, { news: true }, { crowdNoise: true }, { repair: { run: 5, counted: 1 } }, { spent: true }, { best: "Your best at level 2: 712." }] as Parameters<typeof overRecord>[0][]) {
      const { text } = overRecord(p);
      expect(text, text).toMatch(/[^.]\.$/);
      expect(text, text).not.toMatch(/—|–/);
      expect(text.length, text).toBeLessThan(70);
    }
    expect(overRecord({ inApp: "Instagram" }).text).toMatch(/\.$/);
    /* and one that is only going on is no sentence */
    for (const waiting of ["mic", "camera"] as const) expect(overRecord({ waiting }).text).toBe(`Waiting for the ${waiting}`);
  });
});

/* How many are left is on no screen. That this one will have no score is, before they talk and where the advice was, because it is the one thing about the allowance that changes what they are about to get. */
describe("newsBefore: what they will not get for this one", () => {
  it("is said when the day's three are given, and never what is left of them", () => {
    for (const left of [null, 1, 2, 3]) expect(newsBefore({ left, game: false, boss: false }), `${left}`).toBeNull();
    expect(newsBefore({ left: 0, game: false, boss: false })).toBe("This one gets stars, not a score. Scores are back at midnight.");
  });
  it("tells somebody about to spend their one go at the boss that nobody can check it today", () => {
    expect(newsBefore({ left: 0, game: false, boss: true })).toBe("No score today, and I\u00a0can’t check your points.");
  });
  it("leaves a round's own rule where it is, and says it over the key", () => {
    expect(newsBefore({ left: 0, game: true, boss: false })).toBeNull();
    expect(overRecord({ spent: true }).text).toBe("This one gets stars, not a score.");
    const page = readFileSync("app/rep/page.tsx", "utf8");
    expect(page).toContain("spent: left === 0 && !!game,");
    expect(page).not.toMatch(/scores? left|scoredLeftToday/);
  });
});

/* The phone is propped two steps away: two grey words under the topic told nobody anything. */
it("slipSays what to do and not what is wrong, short enough to be as big as their picture will hold", () => {
  expect(slipSays("ok")).toBeNull();
  for (const s of ["eyes", "slouch", "hands"] as const) expect(slipSays(s)).toMatch(/^\w+ up$/);
});

/*
 * The day after a miss (closure.md row 14), on one screen: the take's own answer
 * moves the repair the next take is judged from, read back or not. The review (26
 * Nov): a read that failed after the first take left the screen on its opening
 * state, so the second take, which kept the day, still drew "One more", and the
 * line still asked for two. The line is worked out from that one state now.
 */
describe("a repair carried from take to take on one screen", () => {
  const open: RepairState = { run: 5, missed: new Date(2026, 11, 1), counted: 0 };
  const at = new Date(2026, 11, 2, 19);
  const line = (repair: RepairState | null) => overRecord({ repair });
  /* the key the score ends on, from the same state */
  const key = (repair: RepairState | null) =>
    wayOn({ repair, scorable: true, heavy: false, guest: false, game: null, boss: false, close: false, ride: null, walk: null, from: null }).key.label;

  it("asks for one more after the first, and for nothing after the second, with no read between", () => {
    expect(line(open).text).toBe("Two recordings today keep your 5\u00a0days.");
    const first = repairAfterTake(open, { scorable: true, stored: true, at });
    expect(key(first)).toBe(ONE_MORE);
    expect(line(first).text).toBe("One more today keeps your 5\u00a0days.");
    // The second take is judged from what the first left, not the opening state.
    const second = repairAfterTake(first, { scorable: true, stored: true, at });
    expect(second).toBeNull();
    expect(key(second)).toBe("Continue");
    expect(line(second).kind).toBe("none");
  });

  it("asks for the same again after one too short to count", () => {
    expect(repairAfterTake(open, { scorable: false, stored: true, at })).toBe(open);
  });

  it("is the page's one state for both, moved in the same breath as the baseline", () => {
    const page = repSource();
    expect(page).toMatch(/baselineRef\.current = \{ \.\.\.baselineRef\.current, repair: repairPredicted \};\s*setRepairOpen\(repairPredicted\);/);
    expect(page).toMatch(/repair: repairOpen,/);
  });
});

describe("liveSays: under the topic while they talk", () => {
  const p = { seconds: 20, goal: 60, cap: 90, line: "Finish, then pause." };
  it("is the one thing to do, until a tactic's moment", () => {
    expect(liveSays(p)).toBe("Finish, then pause.");
    /* a label with no stop to it takes turns here with lines that have one */
    expect(liveSays({ ...p, tip: "One moment only" })).toBe("One moment only.");
    expect(liveSays({ ...p, tip: "Mouth shut, no “um”" })).toBe("Mouth shut, no “um”.");
    expect(liveSays({ ...p, tip: "Say who it’s for." })).toBe("Say who it’s for.");
  });
  it("says when they are there, and stops nobody", () => {
    expect(liveSays({ ...p, seconds: 60, tip: "One moment only" })).toBe("That’s your minute. Finish your point.");
    expect(liveSays({ ...p, seconds: 30, goal: 30 })).toBe("That’s your 30 seconds. Finish your point.");
    /* and in the last ten seconds, when it will stop by itself: a red key with a square on it needs no words of its own */
    expect(liveSays({ ...p, seconds: 79 })).toMatch(/^That’s your minute/);
    for (const seconds of [80, 89]) expect(liveSays({ ...p, seconds, tip: "One moment only" })).toBe("It stops at 1:30.");
    expect(readFileSync("app/rep/page.tsx", "utf8")).toContain('over: live || warming ? "" :');
  });
  it("leaves a round to its own words: the clock is the game, and its topic has said how long", () => {
    expect(liveSays({ ...p, seconds: 28, goal: 30, cap: 30, tip: "Last line is the one they keep." })).toBe("Last line is the one they keep.");
  });
});

describe("leaveSays: what will happen to the one they are leaving", () => {
  const p = { seconds: 14.6, game: false, boss: false, here: "phone" };
  it("keeps one of ten seconds and over until midnight, and says its length as the clock did", () => {
    expect(leaveSays(p)).toMatchObject({ title: "Leave without this one?", line: "Your 0:14 stays on this phone until midnight, or until you record another." });
    expect(leaveSays({ ...p, seconds: 10 }).line).toMatch(/^Your 0:10 stays/);
  });
  it("never says one stays that does not (lib/kept-take.ts)", () => {
    for (const q of [{ ...p, seconds: 9.9 }, { ...p, game: true }, { ...p, boss: true }]) {
      expect(leaveSays(q).line).toMatch(/so this one goes\.$/);
      /* and only then is the key that does it red (loop-4) */
      expect(leaveSays(q).goes).toBe(true);
    }
    expect(leaveSays(p).goes).toBe(false);
  });
  it("asks about starting over in as few words, and says how long the one that goes is", () => {
    expect(overSays(14.6)).toEqual({ title: "Start over?", line: "Your 0:14 goes.", go: "Start over", goes: true });
  });
  it("says the same of one the phone took the mic from while the sheet was asking (record-5)", () => {
    expect(lostAsked(p).title).toBe("Your 0:14 is still here");
    expect(lostAsked(p).line).toMatch(/^It waits on Today until midnight/);
    expect(lostAsked({ ...p, seconds: 5.2 })).toEqual({ title: "Stopped at 0:05", line: "Nothing was sent. Under 10 seconds isn’t kept." });
    expect(lostAsked({ ...p, game: true }).line).toBe("Nothing was sent. A round only counts when you finish it.");
    expect(lostAsked({ ...p, boss: true }).line).toBe("Nothing was sent. The boss only counts when you finish it.");
  });
});

describe("the lines a take that did not score says", () => {
  it("a stop too soon: how long, that nothing went, the bar", () => {
    expect(tooShort(1.2)).toEqual({ title: "Stopped at 0:01", line: "Nothing was sent. A score needs 20 words." });
    // half a second still ran: never "0:00"
    expect(tooShort(0.2).title).toBe("Stopped at 0:01");
  });

  it("the mic lost: when, and whether the page was left or the track ended", () => {
    expect(micLostLine({ at: 41.6, why: "mic" })).toBe("The mic cut out at 0:41.");
    expect(micLostLine({ at: 41.6, why: "hidden" })).toBe("Stopped at 0:41 when Ethos left the screen.");
    expect(micLostSaid({ at: 5.2, why: "mic" })).toBe("The mic cut out at 0:05. Go again when you’re ready.");
    expect(micLostSaid({ at: 5.2, why: "hidden" })).toBe("Ethos left the screen at 0:05. Go again when you’re ready.");
  });
});

describe("recordsBroken", () => {
  // Two words in five seconds, after takes at 5 and 3 fillers a minute.
  const prior = [rep({ filler_count: 5 }), rep({ filler_count: 3 })];
  const twoWords = metrics({ durationS: 5, wordCount: 2, wpm: 24, fillerCount: 0, fillersPerMin: 0, heldPauses: 0, midSentencePauses: 0 });

  it("breaks no record on one too short to score", () => {
    expect(recordsBroken({ prior, metrics: twoWords, ethosIndex: null, scorable: false })).toEqual([]);
  });

  it("is the personal bests on one that scored", () => {
    /* A take and a history that measured something (lib/rewards.ts only
       holds records on those): enough words to score, on both sides. */
    const said =
      "The best part of my week was a long walk by the river with my sister after work on Friday, talking about nothing much.";
    const measuredPrior = prior.map((r) => ({ ...r, transcript: said }));
    const m = metrics({ substance: substance(said), fillersPerMin: 1, fillerCount: 1, composedPauses: 1 });
    const broken = recordsBroken({ prior: measuredPrior, metrics: m, ethosIndex: 640, scorable: true });
    expect(broken).toEqual(personalBests(measuredPrior, m, 640));
    expect(broken.length).toBeGreaterThan(0);
  });
});

describe("recordsBroken, a game round's best (M4)", () => {
  const said =
    "The best part of my week was a long walk by the river with my sister after work on Friday, talking about nothing much.";
  const m = metrics({ substance: substance(said), fillersPerMin: 1, fillerCount: 1 });
  const base = {
    prior: [],
    metrics: m,
    ethosIndex: 640,
  };

  it("leads the records with Best round yet when the level's best went up", () => {
    const broken = recordsBroken({
      ...base,
      scorable: true,
      gameBest: { game: "qa", level: 2, before: 22, now: 31 },
    });
    expect(broken[0]).toEqual({
      headline: "Best round yet",
      detail: "31\u00a0seconds without an um after I cut in, past your 22",
    });
  });

  it("breaks nothing on a first round, a tie, or a take too short to score", () => {
    expect(recordsBroken({ ...base, scorable: true, gameBest: { game: "qa", level: 1, before: null, now: 20 } })).toEqual([]);
    expect(recordsBroken({ ...base, scorable: true, gameBest: { game: "rush", level: 1, before: 4, now: 4 } })).toEqual([]);
    expect(recordsBroken({ ...base, scorable: false, gameBest: { game: "qa", level: 1, before: 10, now: 30 } })).toEqual([]);
  });
});

describe("the recording screen's back link", () => {
  it("sends a game back to Practice, where it was opened", () => {
    const game = resolveRepConfig({ game: "qa", q: "qa1" });
    expect(game.lessonId.startsWith("game:")).toBe(true);
    expect(defaultBack(game)).toBe("/games");
    expect(backLabel(defaultBack(game))).toBe("Games");
  });

  it("keeps a boss on Boss and everything else on Today", () => {
    expect(defaultBack(resolveRepConfig({ boss: "crispr" }))).toBe("/boss");
    expect(defaultBack(resolveRepConfig({ lesson: "h4" }))).toBe("/");
    expect(backLabel("/")).toBe("Today");
  });

  it("names every place it can go", () => {
    expect(backLabel("/boss/crispr")).toBe("Weekly boss");
    expect(backLabel("/boss?from=today")).toBe("Weekly boss");
    expect(backLabel("/lessons/h4?from=today")).toBe("Lesson");
    expect(backLabel("/practice/x")).toBe("Skill");
    expect(backLabel("/games#qa")).toBe("Games");
    expect(backLabel("/you")).toBe("Back");
  });

  /* Not now, a recording the server did not take, Leave part way: each landed on "Up. That's the right way." over the number of the one before. */
  it("goes back to a skill's walk, never to the screen for the number a recording has just made", () => {
    for (const from of [undefined, "you", "log"] as const) {
      const sent = new URL(talkFrom("pause", { life: null, filed: [], pool: "all", from }), "http://x").searchParams.get("back")!;
      expect(sent).toContain("done=1");
      expect(withoutDone(sent)).toBe(withFrom("/practice/pause", from));
    }
    for (const href of ["/", "/you", "/lessons/h4?from=today", "/a?undone=1", "/a?done=12&b=1"]) expect(withoutDone(href)).toBe(href);
    /* one address for all of them on the recorder, and the results read their own */
    const page = readFileSync("app/rep/page.tsx", "utf8");
    expect(page.match(/safeBack\(/g)).toHaveLength(1);
    expect(page).toContain('withoutDone(safeBack(searchParams.get("back"))');
    expect(readFileSync("components/result/ResultFlow.tsx", "utf8")).toContain('const backTo = safeBack(searchParams.get("back"));');
  });
});

describe("the wait's heading", () => {
  const heading = (props: Parameters<typeof Reading>[0]) => /<h1[^>]*>([^<]*)<\/h1>/.exec(renderToStaticMarkup(createElement(Reading, props)))?.[1] ?? "";
  const take = { levels: [0.2, 0.5], seconds: 62 };

  it("keeps the copy rules: no number, no stop on a title, nothing a recording could contradict", () => {
    expect(waitTitle()).not.toMatch(/\.$|\d|—|–/);
    expect(waitTitle().length).toBeLessThanOrEqual(28);
  });

  /* It was three more titles in turn over a small line that said something else (A90). */
  it("is one thing from Stop to the score, and what he is doing is the small line's", () => {
    for (const stage of ["sending", "received", "transcribing", "reading", "saving"] as const) expect(heading({ ...take, wait: { stage, early: null } }), stage).toBe("Scoring your recording");
    expect(heading({ ...take, cuts: [14.5] })).toBe("Scoring your recording");
  });

  it("does not say he has all of one the phone stopped hearing, and says it is safe when it did not get through, where it is", () => {
    expect(heading({ ...take, lost: micLostLine({ at: 41.6, why: "mic" }) })).toBe("The mic cut out at 0:41");
    expect(heading({ ...take, attempt: 1 })).toBe("Your 1:02 is safe");
    expect(heading({ ...take, attempt: 1, held: false })).toBe("Your 1:02 isn’t sent yet");
    /* the server has it: the try before is over */
    expect(heading({ ...take, attempt: 1, wait: { stage: "received", early: null } })).toBe("Scoring your recording");
  });
});

describe("leaving the score cuts its sound and haptic at once (plan section 4)", () => {
  it("whichever way they go: the next screen of it, out of it, or straight to another recording", () => {
    const flow = readFileSync("components/result/ResultFlow.tsx", "utf8");
    /* `turn` may be told that nothing stays (null): he is not on every screen of it any more. What it cuts first is the same. */
    for (const way of ['const turn = (next: () => void, stays: Stays | null = "him") => {', "const leave = (href: string) => {", "const act = (does: Does) => {"]) {
      const at = flow.indexOf(way);
      expect(at, way).toBeGreaterThan(-1);
      expect(flow.slice(at, flow.indexOf("\n  };", at)), way).toContain("silenceAll();");
    }
  });

  it("and pressing Record does, before the mic is open", () => {
    const page = readFileSync("app/rep/page.tsx", "utf8");
    const start = page.slice(page.indexOf("const startRep = useCallback("));
    expect(start.indexOf("silenceAll();")).toBeGreaterThan(-1);
    expect(start.indexOf("silenceAll();")).toBeLessThan(start.indexOf("getUserMedia("));
  });
});

/* The booth is where every recording starts from, and at rest it was a grey number over an empty dark box (31 Dec, #989). */
describe("the recorder's instrument, before they talk and while they do", () => {
  const stage = (over: Partial<Parameters<typeof Stage>[0]>) => renderToStaticMarkup(createElement(Stage, { line: { current: null }, seconds: 0, end: 60, asks: 60, ...over }));
  const scale = (html: string) => [.../class="stage-scale"[^>]*>(.*?)<\/span>/.exec(html)?.[1].matchAll(/>(\d:\d\d)</g) ?? []].map((m) => m[1]);

  it("stands at the time they are asked for, with a few round times over the row, and once they talk at what they have said beside it", () => {
    const rest = stage({});
    expect(rest).toMatch(/<p class="clock" aria-hidden="true">1:00<\/p>/);
    expect(scale(rest)).toEqual(["0:15", "0:30", "0:45"]);
    expect(scale(stage({ asks: 30 }))).toEqual(["0:10", "0:20"]);
    expect(scale(stage({ asks: 90 }))).toEqual(["0:30", "1:00"]);
    const live = stage({ live: true, seconds: 4 });
    expect(live).toMatch(/class="clock" data-clock="" data-on=""[^>]*data-goal="1:00" role="timer">0:04</);
    expect(scale(live)).toEqual([]);
  });
  it("has the note where the scale would be, and no words at all while the mic is open", () => {
    const told = stage({ over: "You’re offline.", kind: "offline" });
    expect(told).toMatch(/<p class="over" data-record-cue="" data-kind="offline"><span>You’re offline\.<\/span><\/p>/);
    expect(scale(told)).toEqual([]);
    expect(scale(stage({ over: "", kind: "none" }))).toHaveLength(3);
    expect(stage({ over: "", live: true })).toContain('<p class="over" data-record-cue=""><span></span></p>');
  });
  /* With less motion asked for, on a computer, the topic over it went from one size to the other on every frame (31 Dec): a change of size was a transition of 1ms, and what was read inside it was the size before. */
  it("has a topic over it that is measured with nothing of it on its way, there and on Today", () => {
    const fit = readFileSync("lib/topic-lines.ts", "utf8").split("export function fitTopic(")[1];
    expect(fit).toMatch(/for \(let el: HTMLElement \| null = words; el; el = el === on \? null : el\.parentElement\) el\.style\.setProperty\("transition", "none", "important"\);/);
    expect(fit.indexOf('"transition", "none", "important"')).toBeLessThan(fit.indexOf("getComputedStyle("));
    expect(fit.indexOf('"transition", "none", "important"')).toBeLessThan(fit.indexOf("offsetHeight"));
    for (const f of ["components/rep/Minute.tsx", "components/home/Topic.tsx"]) expect(readFileSync(f, "utf8"), f).toMatch(/fitTopic\((?:el, words|h)\)/);
  });
  it("never stands at nothing: with the half minute to think gone it is what they are asked for again", () => {
    expect(stage({ think: { left: 12, of: 30 } })).toMatch(/aria-label="12 seconds to think">0:12</);
    expect(stage({ think: { left: 0, of: 30 } })).toMatch(/<p class="clock" aria-hidden="true">1:00<\/p>/);
  });
  it("turns every tick gold at what was asked for and not a second before, and starts no second lap", () => {
    const ring = (seconds: number, of: number, prize = true) => { const html = renderToStaticMarkup(createElement(RecordKey, { state: "live", minute: { seconds, of, prize } })); return [html.match(/data-on="" data-there=""/g)?.length ?? 0, html.match(/<line [^>]*data-on=""/g)?.length ?? 0]; };
    expect(ring(59, 60)).toEqual([0, 59]);
    for (const [seconds, of] of [[60, 60], [83, 60], [30, 30], [41, 30]] as const) expect(ring(seconds, of), `${seconds} of ${of}`).toEqual([60, 60]);
    /* where the time is all there is, getting to the end of it is no prize */
    expect(ring(90, 90, false)).toEqual([0, 60]);
  });
  it("says the minute in gold and the end in the red of Stop: no green, and one red, on the booth", () => {
    const css = readFileSync("app/look/recorder.css", "utf8").replace(/\/\*[\s\S]*?\*\//g, "");
    expect(css).not.toMatch(/--good/);
    expect(css).toMatch(/\.rec-ring > line\[data-there\] \{ stroke: var\(--gold\);/);
    expect(css).toMatch(/\.rec-booth \.clock\[data-late\] \{ color: var\(--bad\); \}/);
    /* and somebody who asked their phone for more contrast has the paler one */
    expect(css).toMatch(/@media \(prefers-contrast: more\) \{ \.rec-booth \.clock\[data-late\] \{ color: var\(--bad-ink\); \} \}/);
    expect(readFileSync("app/globals.css", "utf8")).toMatch(/\.over\[data-kind="keep"\] \{ color: var\(--gold-ink\); \}/);
  });
  it("draws the sentence to say first as it is said: a bar for every word, and nothing but quiet where the pause is", () => {
    const cue = { kind: "filler", word: "like", from: 9, last: 9, givenOn: "2026-12-30", answeredOn: null, tries: 0, line: { text: "The thing about habits is, ‖ they compound quietly.", at: 3 } } as Cue;
    const { bars, quiets } = shapeOf(cue), hush = [...quiets].sort((a, b) => a - b);
    expect(bars).toHaveLength(48);
    expect(hush.length).toBeGreaterThan(5);
    expect(hush.at(-1)! - hush[0]).toBe(hush.length - 1);
    for (const i of hush) expect(bars[i]).toBe(0);
    /* words on both sides of it, and it is unlit: nobody has said it yet */
    expect(bars.slice(0, hush[0]).some((h) => h > 0.5) && bars.slice(hush.at(-1)! + 1).some((h) => h > 0.5)).toBe(true);
    const html = stage({ asks: null, short: true, shape: shapeOf(cue) });
    expect(html).toContain("--bar:var(--unlit)");
    expect(html.match(/background:var\(--quiet\)/g)).toHaveLength(hush.length);
    expect(html).not.toMatch(/class="clock"|stage-scale/);
  });
});

describe("tipRooms: what else can come to stand under the topic", () => {
  it("is that they have done the time they were asked for, where they may go on past it", () => {
    expect(tipRooms("Finish, then pause.", 60, 90)).toEqual(["Finish, then pause.", "That’s your minute. Finish your point."]);
    expect(tipRooms("Finish, then pause.", 30, 90)).toEqual(["Finish, then pause.", "That’s your 30 seconds. Finish your point."]);
    expect(tipRooms("Finish, then pause.", 60, 60)).toEqual(["Finish, then pause."]);
  });
  it("is asked of here by the recorder", () => {
    const page = readFileSync("app/rep/page.tsx", "utf8");
    expect(page).toContain("tips: game ? [atRest] : [...tipRooms(goesOn, goal, config.maxSeconds), ");
    /* and what stands there before they talk and what will while they do are kept room for on both sides of Talk: it jumped 24 as they began to speak, in three kinds of start (31 Dec, #989) */
    expect(page).toMatch(/stands=\{thinking \? \[\{ topic: topics\.before, tips: \[THINK_SAYS, THOUGHT_SAYS\] \}\] : \[before, during\]\}\s*held=\{live \|\| !!opening\}/);
  });
});
