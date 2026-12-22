import { describe, expect, it } from "vitest";
import type { TraitId } from "@/content/traits";
import { glanceFindings, glanceHaptics } from "./haptic-cues";
import type { GlanceClock, GlanceWin } from "./sound-recipes";
import {
  BOSS_AGAINST,
  FIRST_BOSS,
  SETTLE_CAP_MS,
  STAMP_MS,
  bossBeaten,
  glanceBeats,
  glanceWinOf,
  lastBossIndex,
  levelDots,
  clock,
  comeBackLine,
  countWords,
  cueLead,
  earnedLine,
  fittedEarned,
  fitGlance,
  fitGlanceProof,
  OUTSIDE_CEILING,
  PROOF_LINE_NARROW,
  PROOF_LINE_WIDE,
  PROOF_STRUCK_NARROW,
  PROOF_STRUCK_WIDE,
  proofToken,
  GLANCE_WORDS,
  GLANCE_WORDS_FIRST,
  GLANCE_WORDS_LESSON_DONE,
  GLANCE_WORDS_ASK,
  askBudget,
  baselineLine,
  baselineTake,
  rulesBudget,
  starsBudget,
  glanceLine,
  glanceTrait,
  ladderCue,
  ladderLine,
  lessonDone,
  lessonTakes,
  ONE_MORE,
  oneMoreLine,
  playsOnAfterSheet,
  practiceCount,
  repairBudget,
  repairWayOn,
  GLANCE_WORDS_REPAIR,
  roundGlance,
  sheetSections,
  unscoredReason,
  unscoredLedger,
  unscoredNote,
  unscoredTitle,
  KEPT_LINE,
  GLANCE_WORDS_KEPT,
  GLANCE_WORDS_ALLOWANCE,
  type GlanceLine,
  type PracticeTake,
} from "./glance";
import { DAILY_GRANT } from "./metering";
import { SCORED_BACK, SEE_PREMIUM, scoredToday } from "./allowance-copy";
import { gameById, type Game } from "./games";
import type { LadderState } from "./ladder";
import type { GameRound, QaRound } from "./round";
import { ladderView, roundReveal } from "./round-copy";
import { computeMetrics, MIN_WORDS_TO_SCORE, starGoals, substance, type RepMetrics, type Word } from "./metrics";
import { heldPauseMarks } from "./pause-mark";
import { endNote, MOST_PAUSES, type RewardMoment } from "./rewards";
import { levelUpLine } from "./traits";
import { answerLine, cueEvidence, cueSentence, cueShortSentence, type CueKind } from "./carried-cue";
import { DIMENSION_NAME } from "./dimension-rows";
import { PAUSE_RULES, rulesNote } from "./pause-rules";
import type { StreakState } from "./streak";

/*
 * The look fixture's live take (scripts/look-fixtures.mjs), rebuilt here:
 * 62 seconds, four fillers (the first "um" at 0:02), four held pauses,
 * the opening and a landing judged, one mid-sentence pause at 0:20 and
 * one before a sentence with no verdict, 145 words a minute, one restart.
 */
const TRANSCRIPT =
  "So the thing about habits is, um, they compound. You do the small version every day and, like, it builds on its own. Um, the mistake people make is waiting to feel ready. You know, ready is a feeling that shows up after you start. I used to think discipline was the whole answer, and I would plan a week nobody could really do, then miss a day and quit the plan instead of the day. What changed was making the habit small enough that missing it felt stupid. Five minutes. Not an hour, just five minutes I can do standing in a kitchen. And the five minutes usually turns into more, but only because it was allowed to be five.";
const WORDS: Word[] = (() => {
  const raw = TRANSCRIPT.match(/[A-Za-z0-9']+/g) ?? [];
  const spaced = TRANSCRIPT.split(/\s+/);
  let t = 0.4;
  return raw.map((word, i) => {
    const w = { word, start: Math.round(t * 100) / 100, end: Math.round((t + 0.3) * 100) / 100 };
    t += 0.38 + (/[.?!]/.test(spaced[i] ?? "") ? 0.9 : 0);
    return w;
  });
})();
const FILLERS = (() => {
  const out: { word: string; t: number }[] = [];
  const w = WORDS.map((x) => x.word.toLowerCase());
  for (let i = 0; i < w.length; i++) {
    if (w[i] === "you" && w[i + 1] === "know") out.push({ word: "you know", t: WORDS[i++].start });
    else if (w[i] === "um" || (w[i] === "like" && w[i + 1] === "it")) out.push({ word: w[i], t: WORDS[i].start });
  }
  return out;
})();
const PAUSES = [
  { t: 2.1, len: 1.2, kind: "pre", verdict: "opening" },
  { t: 20, len: 0.9, kind: "mid" },
  { t: 41, len: 1.5, kind: "pre", verdict: "landing" },
  { t: 58, len: 1.1, kind: "pre" },
] as unknown as RepMetrics["pauses"];

const take = (over: Partial<RepMetrics> = {}): RepMetrics => ({
  ...computeMetrics([], 62),
  durationS: 62,
  wordCount: WORDS.length,
  wpm: 145,
  fillerCount: FILLERS.length,
  fillersPerMin: 3.9,
  fillers: FILLERS,
  topFiller: "um",
  repairCount: 1,
  pauses: PAUSES,
  heldPauses: 4,
  composedPauses: 3,
  midSentencePauses: 1,
  stars: 2,
  substance: { wordCount: WORDS.length, distinctRatio: 0.62, repeatShare: 0.05 },
  ...over,
});
const line = (trait: TraitId, over: Partial<RepMetrics> = {}, extra: Partial<Parameters<typeof glanceLine>[0]> = {}): GlanceLine =>
  glanceLine({ trait, metrics: take(over), words: WORDS, transcript: TRANSCRIPT, lead: "Next time:", ...extra });

const streak = (over: Partial<StreakState> = {}): StreakState => ({
  current: 0,
  longest: 0,
  atRisk: false,
  didToday: false,
  frozenInRun: 0,
  ...over,
});

describe("the fixture's two glances", () => {
  it("a lesson practice on Fillers: the count, the first one playing, and practice 2's target", () => {
    const g = glanceLine({
      trait: "fillers",
      metrics: take(),
      words: WORDS,
      transcript: TRANSCRIPT,
      lead: cueLead({ lesson: { practice: 1, of: 3 } }),
    });
    /* The #427 review: "first ▶0:02" pays for the delta's words, and the
       chip ends the sentence with no stop floating after it. */
    expect(g.sentence).toBe("4 fillers, first 0:02");
    expect(g.moment?.t).toBe(FILLERS[0].t);
    expect(g.moment?.label).toBe("Play 0:02, the first filler");
    expect(g.cue).toBe("Practice 2: under 4.");
    expect(g.parts).toEqual([{ kind: "text", text: "4 fillers, first " }, { kind: "moment" }]);
  });

  it("a daily take on Pausing: pauses between sentences and mid-sentence, the mid-sentence one playing (#490)", () => {
    const g = line("pause");
    /* The #427 review: "3 landed, 1 searching" never said pauses; #490: nor in plain words. */
    expect(g.sentence).toBe("1 of 4 pauses mid-sentence, at 0:20");
    expect(g.cue).toBe("Next time: all 4 pauses between sentences.");
    expect(g.moment).toMatchObject({ t: 20, from: 19, until: 21.9, label: "Play 0:20, a pause mid-sentence" });
  });
});

describe("glanceLine, every row of the tables", () => {
  it("Fillers: two or more, one, none", () => {
    expect(line("fillers").sentence).toBe("4 fillers, first 0:02");
    const one = line("fillers", { fillerCount: 1, fillers: [{ word: "um", t: 31.2 }] });
    expect([one.sentence, one.cue, one.moment?.label]).toEqual(["1 filler, at 0:31", "Next time: none.", "Play 0:31, the filler"]);
    const none = line("fillers", { fillerCount: 0, fillers: [] });
    expect([none.sentence, none.cue, none.moment]).toEqual(["62s without a filler.", "Next time: none again.", null]);
  });

  it("Fillers, capped: the hero has the count, so the line says where, and names it", () => {
    const g = line("fillers", {}, { capped: true, lead: "Practice 2:" });
    expect([g.sentence, g.cue]).toEqual(["First filler at 0:02", "Practice 2: under 4."]);
    const one = line("fillers", { fillerCount: 1, fillers: [{ word: "um", t: 31.2 }] }, { capped: true });
    expect(one.sentence).toBe("The filler at 0:31");
    const none = line("fillers", { fillerCount: 0, fillers: [] }, { capped: true });
    expect([none.sentence, none.cue]).toEqual(["62s without a filler.", null]);
  });

  it("Fillers counted with no times kept: the count and no chip", () => {
    const g = line("fillers", { fillers: [] });
    expect([g.sentence, g.moment, g.cue]).toEqual(["4 fillers in 62s.", null, "Next time: under 4."]);
  });

  it("Pausing: filled, searching, all landed, none held", () => {
    const filled1 = line("pause", {
      pauses: [...PAUSES, { t: 15, len: 1, kind: "pre", verdict: "filled" }] as unknown as RepMetrics["pauses"],
    });
    expect([filled1.sentence, filled1.cue, filled1.moment?.label]).toEqual([
      "1 pause had an um, at 0:15",
      "Next time: keep every pause silent.",
      "Play 0:15, a pause next to an um",
    ]);
    expect(filled1.parts.at(-1)).toEqual({ kind: "moment" });
    const filled2 = line("pause", {
      pauses: [
        { t: 15, len: 1, kind: "pre", verdict: "filled" },
        { t: 33, len: 1, kind: "mid", verdict: "filled" },
      ] as unknown as RepMetrics["pauses"],
    });
    expect(filled2.sentence).toBe("2 pauses had an um, first 0:15");
    const two = line("pause", {
      pauses: [...PAUSES, { t: 30, len: 1, kind: "mid", verdict: "hesitation" }] as unknown as RepMetrics["pauses"],
    });
    expect([two.sentence, two.cue]).toEqual(["2 of 5 pauses mid-sentence, first 0:20", "Next time: all 5 pauses between sentences."]);
    const all = line("pause", {
      pauses: [
        { t: 2.1, len: 1.2, kind: "pre", verdict: "opening" },
        { t: 41, len: 1.5, kind: "pre", verdict: "landing" },
        { t: 58, len: 1.1, kind: "pre", verdict: "landing" },
      ] as unknown as RepMetrics["pauses"],
    });
    expect([all.sentence, all.cue, all.moment?.t, all.moment?.label]).toEqual([
      "All 3 pauses between sentences, longest 0:41",
      "Next time: 4 pauses between sentences.",
      41,
      "Play 0:41, the longest pause between sentences",
    ]);
    const oneLanded = line("pause", { pauses: [{ t: 41, len: 1.5, kind: "pre", verdict: "landing" }] as unknown as RepMetrics["pauses"] });
    expect(oneLanded.sentence).toBe("1 pause between sentences, at 0:41");
    const none = line("pause", { pauses: [{ t: 9, len: 0.4, kind: "beat", verdict: "beat" }] as unknown as RepMetrics["pauses"] });
    expect([none.sentence, none.cue, none.moment]).toEqual(["No one-second pauses in 62s.", "Next time: 1 pause between sentences.", null]);
    const noneLanded = line("pause", { pauses: [{ t: 20, len: 0.9, kind: "mid", verdict: "hesitation" }] as unknown as RepMetrics["pauses"] });
    expect(noneLanded.sentence).toBe("1 pause, mid-sentence, at 0:20");
  });

  it("a pause before a sentence judged dead is too long, never between sentences", () => {
    const g = line("pause", {
      pauses: [{ t: 41, len: 1.5, kind: "pre", verdict: "landing" }, { t: 50, len: 3.9, kind: "pre", verdict: "dead" }] as unknown as RepMetrics["pauses"],
    });
    expect(g.sentence).toBe("1 of 2 pauses too long, at 0:50");
  });

  it("Sentence restarts: two or more, one, none, with no chip this pass", () => {
    expect([line("repairs", { repairCount: 3 }).sentence, line("repairs", { repairCount: 3 }).cue]).toEqual(["3 sentence restarts in 62s.", "Next time: under 3."]);
    expect([line("repairs").sentence, line("repairs").cue]).toEqual(["1 sentence restart in 62s.", "Next time: none."]);
    expect([line("repairs", { repairCount: 0 }).sentence, line("repairs", { repairCount: 0 }).cue]).toEqual(["No sentence restarts in 62s.", "Next time: none again."]);
    expect(line("repairs", { repairCount: 3 }).moment).toBeNull();
  });

  it("Pace: in the zone, over, under", () => {
    expect([line("pace").sentence, line("pace").cue]).toEqual(["145 words a minute, in the zone.", "Next time: 130 to 160 again."]);
    expect([line("pace", { wpm: 172 }).sentence, line("pace", { wpm: 172 }).cue]).toEqual(["172 words a minute.", "Next time: under 160."]);
    expect([line("pace", { wpm: 112 }).sentence, line("pace", { wpm: 112 }).cue]).toEqual(["112 words a minute.", "Next time: over 130."]);
  });

  it("Variety: the word said most, else a vague word, else none (no cue)", () => {
    const said = "The habit is a habit. A habit I keep, my habits.";
    const words = (said.match(/[A-Za-z0-9']+/g) ?? []).map((word, i) => ({ word, start: 1 + i * 0.5, end: 1.3 + i * 0.5 }));
    const rep = glanceLine({ trait: "range", metrics: take({ fillers: [] }), words, transcript: said, lead: "Next time:" });
    expect([rep.sentence, rep.cue, rep.moment?.label]).toEqual(["“habit” 4 times, first 0:01", "Next time: “habit” once.", "Play 0:01, “habit”"]);
    const vagueText = "I did some stuff after work and it was fine overall today.";
    const vw = (vagueText.match(/[A-Za-z0-9']+/g) ?? []).map((word, i) => ({ word, start: 2 + i * 0.5, end: 2.3 + i * 0.5 }));
    const vague = glanceLine({ trait: "range", metrics: take({ fillers: [] }), words: vw, transcript: vagueText, lead: "Next time:" });
    expect([vague.sentence, vague.cue]).toEqual(["“stuff” at 0:03 was vague.", "Next time: name it instead."]);
    const plainText = "Every morning I walk along the river before work starts.";
    const none = glanceLine({ trait: "range", metrics: take({ fillers: [] }), words: null, transcript: plainText, lead: "Next time:" });
    expect([none.sentence, none.cue, none.moment]).toEqual(["No word said 3 times.", null, null]);
  });

  /* P3 (the premium-states plan, S3): a take too short to score tells one
     story. Demos counts the words still owed against the bar
     (MIN_WORDS_TO_SCORE), never a length ("60 to 90 seconds" is not the
     bar), and the take's first filler is his moment, so the glance still
     plays something of it: "anything instead of nothing". */
  it("an unscored take says how many words a score still needs, with its first filler's moment and no cue", () => {
    const said = substance("So the thing about habits is um they compound you do it");
    const short = line("fillers", { substance: said, fillers: [{ word: "um", t: 2.68 }], fillerCount: 1 }, { scorable: false });
    expect([short.sentence, short.cue]).toEqual(["“um” at 0:02. 8 more words and I can score it.", null]);
    expect(short.parts).toEqual([{ kind: "text", text: "“um” at " }, { kind: "moment" }, { kind: "text", text: ". 8 more words and I can score it." }]);
    expect(short.moment).toMatchObject({ t: 2.68, clock: "0:02", until: 4.18, label: "Play 0:02, “um”" });
    expect(short.moment?.from).toBeCloseTo(1.68);
    /* No filler, no chip: the count alone. */
    const clean = line("fillers", { substance: said, fillers: [], fillerCount: 0 }, { scorable: false });
    expect([clean.sentence, clean.cue, clean.moment]).toEqual(["8 more words and I can score it.", null, null]);
    /* A count kept without its times (a stored row): no chip to play. */
    const untimed = line("fillers", { substance: said, fillers: [], fillerCount: 1 }, { scorable: false });
    expect([untimed.sentence, untimed.moment]).toEqual(["8 more words and I can score it.", null]);
    /* Whatever the practice's trait: the bar is the one thing the take missed. */
    for (const trait of ["pause", "repairs", "pace", "range"] as TraitId[]) {
      expect(line(trait, { substance: said, fillers: [], fillerCount: 0 }, { scorable: false }).sentence).toBe("8 more words and I can score it.");
    }
    expect(unscoredReason({ substance: { wordCount: 19, distinctRatio: 1, repeatShare: 0 } })).toBe("1 more word and I can score it.");
    expect(unscoredReason({ substance: { wordCount: 1, distinctRatio: 1, repeatShare: 0 } })).toBe("19 more words and I can score it.");
    expect(unscoredReason({ substance: { wordCount: MIN_WORDS_TO_SCORE - 12, distinctRatio: 1, repeatShare: 0 } })).toBe("12 more words and I can score it.");
    /* 20 or more words, too few different: the repeats, teased, and no chip. */
    expect(unscoredReason({ substance: { wordCount: 40, distinctRatio: 0.2, repeatShare: 0.6 } })).toBe("Mostly the same few words. Try new ones.");
    const repeats = line("fillers", { substance: { wordCount: 40, distinctRatio: 0.2, repeatShare: 0.6 } }, { scorable: false });
    expect([repeats.sentence, repeats.moment]).toEqual(["Mostly the same few words. Try new ones.", null]);
    expect(short.sentence).not.toMatch(/60 to 90|seconds/);
  });

  it("titles an unscored take with its count against the bar, the bar under it, and its numbers as one ledger line", () => {
    const short = { substance: { wordCount: 12, distinctRatio: 0.9, repeatShare: 0 } };
    expect(unscoredTitle(short)).toBe("12 of 20 words");
    expect(unscoredNote(short)).toBe(`A score needs ${MIN_WORDS_TO_SCORE} words.`);
    expect(unscoredTitle({ substance: { wordCount: 0, distinctRatio: 0, repeatShare: 1 } })).toBe("0 of 20 words");
    const repeats = { substance: { wordCount: 40, distinctRatio: 0.2, repeatShare: 0.6 } };
    expect([unscoredTitle(repeats), unscoredNote(repeats)]).toEqual(["Not scored", "Too few different words to score."]);
    expect(unscoredLedger({ durationS: 9.4, fillerCount: 1, wpm: 80 })).toBe("Length 9s, 1 filler, 80 words a minute.");
    expect(unscoredLedger({ durationS: 12, fillerCount: 0, wpm: 61.6 })).toBe("Length 12s, 0 fillers, 62 words a minute.");
    expect(KEPT_LINE).toBe("This one still counts toward your streak.");
    expect(countWords(KEPT_LINE)).toBeLessThanOrEqual(GLANCE_WORDS_KEPT);
  });

  it("the capped glance's meter, its back line and its door fit their ride on the ceiling", () => {
    const meter = [scoredToday(DAILY_GRANT), SCORED_BACK, SEE_PREMIUM].join(" ");
    expect(meter).toBe("3 of 3 scored today Ethos score back at midnight. See Premium");
    expect(countWords(meter)).toBeLessThanOrEqual(GLANCE_WORDS_ALLOWANCE);
  });

  it("a game says the ladder's first sentence and no cue", () => {
    expect(ladderLine("1 of 2 counted. One more on another day opens level 3.")).toBe("1 of 2 counted.");
    expect(ladderLine("0 of 2 counted. Two on two different days open level 2.")).toBe("0 of 2 counted.");
    expect(cueLead({ game: true })).toBeNull();
    expect(line("fillers", {}, { lead: null }).cue).toBeNull();
  });
});

describe("every number Demos says traces to the take", () => {
  const cases: [TraitId, Partial<RepMetrics>][] = [
    ["fillers", {}],
    ["fillers", { fillerCount: 1, fillers: [{ word: "um", t: 31.2 }] }],
    ["fillers", { fillerCount: 0, fillers: [] }],
    ["pause", {}],
    ["pause", { pauses: [{ t: 15, len: 1, kind: "pre", verdict: "filled" }] as unknown as RepMetrics["pauses"] }],
    ["pause", { pauses: [] }],
    ["repairs", { repairCount: 3 }],
    ["pace", { wpm: 172 }],
    ["pace", {}],
    ["range", {}],
  ];
  for (const [trait, over] of cases) {
    it(`${trait} ${JSON.stringify(over).slice(0, 40)}`, () => {
      const m = take(over);
      const g = line(trait, over, { lead: "Practice 2:" });
      const marks = heldPauseMarks(m.pauses);
      const fields = new Set(
        [
          m.fillerCount,
          Math.round(m.durationS),
          m.wpm,
          marks.landed,
          marks.searching,
          marks.held,
          marks.landed + 1,
          m.repairCount,
          m.pauses.filter((p) => (p as { verdict?: string }).verdict === "filled").length,
          ...(trait === "pace" ? [130, 160] : []),
          ...(trait === "range" ? [3, 4] : []),
          2, // "Practice 2:", the next practice's number
          1,
        ].map(String)
      );
      const clocks = new Set([...m.fillers.map((f) => f.t), ...m.pauses.map((p) => p.t), ...WORDS.map((w) => w.start)].map(clock));
      const text = `${g.sentence} ${g.cue ?? ""}`;
      for (const run of text.match(/\d+(?::\d+)?/g) ?? []) {
        expect(fields.has(run) || clocks.has(run), `${run} in "${text}"`).toBe(true);
      }
      if (g.moment) {
        const times = [...m.fillers.map((f) => f.t), ...m.pauses.map((p) => p.t), ...WORDS.map((w) => w.start)];
        expect(times).toContain(g.moment.t);
        expect(g.moment.from).toBeGreaterThanOrEqual(0);
        expect(g.moment.until).toBeGreaterThan(g.moment.from);
        expect(g.parts.filter((p) => p.kind === "moment")).toHaveLength(1);
      } else {
        expect(g.parts.some((p) => p.kind === "moment")).toBe(false);
      }
    });
  }

  it("the landed count is heldPauseMarks' and the closing note's", () => {
    const m = take();
    expect(heldPauseMarks(m.pauses).landed).toBe(3);
    expect(line("pause").sentence).toBe("1 of 4 pauses mid-sentence, at 0:20");
    expect(endNote({ metrics: m, streak: streak(), repCount: 4 }).headline).toBe("3 pauses between sentences");
    /* A pause before a sentence judged dead counts in neither. */
    const dead = take({
      pauses: [...PAUSES, { t: 50, len: 3.9, kind: "pre", verdict: "dead" }] as unknown as RepMetrics["pauses"],
    });
    expect(heldPauseMarks(dead.pauses).landed).toBe(3);
    expect(endNote({ metrics: dead, streak: streak(), repCount: 4 }).headline).toBe("3 pauses between sentences");
  });

  it("a chip window never starts before the take", () => {
    const early = line("fillers", { fillers: [{ word: "um", t: 0.3 }], fillerCount: 1 });
    expect(early.moment).toMatchObject({ from: 0, until: 1.8 });
  });
});

describe("countWords, as the camera counts", () => {
  it("counts a token with a letter or a digit", () => {
    expect(countWords("▲ 3")).toBe(1);
    expect(countWords("0:02.")).toBe(1);
    expect(countWords("“thing”")).toBe(1);
    expect(countWords("/1000")).toBe(1);
    expect(countWords("665 /1000")).toBe(2);
    expect(countWords("  The whole   recording ")).toBe(3);
    expect(countWords("")).toBe(0);
  });
});

describe("fitGlance, the budget", () => {
  /* The delta's words are fixed (the #427 review): "▲ 3 since last time"
     is on the screen, so the budget counts all four of its words. */
  const fixed = ["The cold open", "+1", "665", "/1000", "▲ 3 since last time", "Every number", "Practice 2 of 3", "Retake"];
  const noCoin = fixed.filter((w) => w !== "+1");
  it("keeps everything under the budget, the delta's words counted", () => {
    expect(countWords(fixed.join(" "))).toBe(17);
    const f = fitGlance({ fixed, line: "4 fillers, first 0:02", cue: "Practice 2: under 4.", earned: null });
    expect(f).toEqual({ cue: "Practice 2: under 4.", earned: null, words: 25, short: false });
  });
  it("over it, the cue goes first, then the earned line's tail", () => {
    const best = earnedLine({ bests: [{ headline: "Best Ethos yet", detail: "849, past your 690", tone: "earned" }], trait: "fillers" });
    const roomy = fitGlance({ fixed: noCoin, line: "4 fillers, first 0:02", cue: "Practice 2: under 4.", earned: best });
    expect([roomy.cue, roomy.earned, roomy.words]).toEqual([null, "Best yet, past your 690", 25]);
    const f = fitGlance({ fixed, line: "4 fillers, first 0:02", cue: "Practice 2: under 4.", earned: best });
    expect([f.cue, f.earned, f.words]).toEqual([null, "Best yet", 23]);
  });
  it("never drops the score, the line or the tap", () => {
    const f = fitGlance({ fixed, line: "4 fillers, first 0:02", cue: "Practice 2: under 4.", earned: null }, 3);
    expect(f.cue).toBeNull();
    expect(f.words).toBe(countWords([...fixed, "4 fillers, first 0:02"].join(" ")));
  });
  it("is 25 words, 30 on a lesson's ending", () => {
    expect(GLANCE_WORDS).toBe(25);
    expect(GLANCE_WORDS_LESSON_DONE).toBe(30);
  });
  it("carries the reminder ask's own words on top, up to 16, and never more (#430)", () => {
    expect(askBudget(GLANCE_WORDS, "Same time tomorrow? Remind me at 6 pm Not now")).toBe(35);
    expect(askBudget(GLANCE_WORDS, "")).toBe(25);
    expect(askBudget(GLANCE_WORDS, "Add Ethos to your Home Screen to get reminders. Tap Share, then Add to Home Screen.")).toBe(41);
    expect(askBudget(GLANCE_WORDS, "one two three four five six seven eight nine ten eleven twelve thirteen fourteen fifteen sixteen seventeen")).toBe(41);
    expect(GLANCE_WORDS_ASK).toBe(16);
  });
});

/*
 * The day after a miss (closure.md row 14): after the first recording of
 * 20+ words, the glance's tap is "One more" and "Done for today" its quiet
 * link, with one stone line under it. Only where the take is done for
 * today: Today's practice or a topic of your own.
 */
describe("the way on the day after a miss", () => {
  const missed = new Date(2026, 11, 1);
  const open = { run: 5, missed, counted: 1 as const };
  const base = { repair: open, scorable: true, label: "Done for today", doneForToday: "Done for today", lesson: false, game: false, boss: false };

  it("makes One more the tap, Done for today the quiet link, and says what the second does", () => {
    expect(repairWayOn(base)).toEqual({ tap: "One more", quiet: "Done for today", line: "One more keeps a 5-day streak alive" });
    expect(ONE_MORE).toBe("One more");
    expect(oneMoreLine(3)).toBe("One more keeps a 3-day streak alive");
  });

  it("leaves a lesson's practice, a game round and the boss as they are", () => {
    expect(repairWayOn({ ...base, lesson: true })).toBeNull();
    expect(repairWayOn({ ...base, label: "Practice 2 of 3", lesson: true })).toBeNull();
    expect(repairWayOn({ ...base, game: true, label: "Another round: Q&A" })).toBeNull();
    expect(repairWayOn({ ...base, boss: true })).toBeNull();
    expect(repairWayOn({ ...base, label: "Back to the lesson" })).toBeNull();
  });

  it("changes nothing for a take too short to score, before the first counts, or once the day is kept", () => {
    expect(repairWayOn({ ...base, scorable: false })).toBeNull();
    expect(repairWayOn({ ...base, repair: { ...open, counted: 0 } })).toBeNull();
    expect(repairWayOn({ ...base, repair: null })).toBeNull();
  });

  it("rides on the ceiling: the carried cue gives up its words first, the line and the taps never", () => {
    const way = repairWayOn(base)!;
    const head = ["Today's practice", "+1", "665", "/1000", "▲ 3 since last time", "Every number"];
    const said = { line: "4 fillers, first at 0:02", cue: "Tomorrow: pause where “like” was.", cueShort: "Pause where “like” was.", earned: null };
    // A glance at its ceiling, whole: 25 words with the cue.
    const plain = fitGlance({ fixed: [...head, "Done for today", "Retake"], ...said });
    expect([plain.cue, plain.words]).toEqual([said.cue, GLANCE_WORDS]);
    // The repair's line rides on top (7 words); its two taps take one word more, which the cue gives up.
    expect(repairBudget(GLANCE_WORDS, way.line)).toBe(GLANCE_WORDS + 7);
    expect(repairBudget(GLANCE_WORDS, null)).toBe(GLANCE_WORDS);
    expect(GLANCE_WORDS_REPAIR).toBe(8);
    const f = fitGlance({ fixed: [...head, way.tap, way.quiet, way.line], ...said }, repairBudget(GLANCE_WORDS, way.line));
    expect(f.cue).toBe(said.cueShort);
    expect(f.words).toBe(GLANCE_WORDS + 7);
  });
});

describe("cueLead", () => {
  it("names the next practice, then next time, then next week", () => {
    expect(cueLead({ lesson: { practice: 1, of: 3 } })).toBe("Practice 2:");
    expect(cueLead({ lesson: { practice: 2, of: 3 } })).toBe("Practice 3:");
    expect(cueLead({ lesson: { practice: 3, of: 3 } })).toBe("Next time:");
    expect(cueLead({})).toBe("Next time:");
    expect(cueLead({ boss: true })).toBe("Next week:");
  });
});

describe("glanceTrait", () => {
  it("reads the lesson, then Today's card, then Fillers", () => {
    expect(glanceTrait({ lessonId: "lesson:the-cold-open:1" })).toBe("fillers");
    expect(glanceTrait({ lessonId: "lesson:the-landing:2" })).toBe("pause");
    expect(glanceTrait({ lessonId: "topic:t5", practice: { trait: "pace" } })).toBe("pace");
    expect(glanceTrait({ lessonId: "game:qa:qa2" })).toBe("fillers");
  });
});

/*
 * The first scored recording (the reel's honest wins, build 2): the
 * concern named in the introduction leads Demos's line, in the line that
 * trait already says, so the plan's promised number is the first thing
 * read. Fillers, trailing off, rambling and no answer keep the take's own.
 */
describe("baselineLine", () => {
  const first = (said: string | null, over: Partial<RepMetrics> = {}, extra: Partial<Parameters<typeof baselineLine>[0]> = {}) =>
    baselineLine({ said, metrics: take(over), words: WORDS, transcript: TRANSCRIPT, ...extra });
  const own = (trait: TraitId, over: Partial<RepMetrics> = {}) =>
    glanceLine({ trait, metrics: take(over), words: WORDS, transcript: TRANSCRIPT, lead: null });

  it("rushing: the pace line after their words, fast or in the zone", () => {
    expect(first("rushing", { wpm: 184 })).toEqual({
      parts: [{ kind: "text", text: "You said rushing: 184 words a minute." }],
      sentence: "You said rushing: 184 words a minute.",
      moment: null,
      cue: null,
    });
    expect(first("rushing", { wpm: 148 })?.sentence).toBe("You said rushing: 148 words a minute, in the zone.");
  });

  it("freezing: the pause line, its first letter lowered, with the same moment", () => {
    const g = first("freezing");
    expect(g?.sentence).toBe("You said freezing: 1 of 4 pauses mid-sentence, at 0:20");
    expect(g?.parts).toEqual([{ kind: "text", text: "You said freezing: 1 of 4 pauses mid-sentence, at " }, { kind: "moment" }]);
    expect(g?.moment).toEqual(own("pause").moment);
    expect(g?.cue).toBeNull();
    const all = first("freezing", {
      pauses: [
        { t: 2.1, len: 1.2, kind: "pre", verdict: "opening" },
        { t: 31, len: 1.5, kind: "pre", verdict: "landing" },
        { t: 58, len: 1.1, kind: "pre", verdict: "landing" },
      ] as unknown as RepMetrics["pauses"],
    });
    expect(all?.sentence).toBe("You said freezing: all 3 pauses between sentences, longest 0:31");
    expect(first("freezing", { pauses: [] })?.sentence).toBe("You said freezing: no one-second pauses in 62s.");
  });

  it("sounding flat: the Variety line, a repeated word with its moment, or none", () => {
    const said = "The habit is a habit. A habit I keep, my habits.";
    const words = (said.match(/[A-Za-z0-9']+/g) ?? []).map((word, i) => ({ word, start: 12 + i * 0.5, end: 12.3 + i * 0.5 }));
    const g = baselineLine({ said: "sounding flat", metrics: take({ fillers: [] }), words, transcript: said });
    expect(g?.sentence).toBe("You said sounding flat: “habit” 4 times, first 0:12");
    expect(g?.moment?.label).toBe("Play 0:12, “habit”");
    expect(g?.cue).toBeNull();
    const plainText = "Every morning I walk along the river before work starts.";
    const none = baselineLine({ said: "sounding flat", metrics: take({ fillers: [] }), words: null, transcript: plainText });
    expect(none?.sentence).toBe("You said sounding flat: no word said 3 times.");
  });

  it("keeps the take's own line for fillers, trailing off, rambling and no answer", () => {
    for (const said of ["fillers", "trailing off", "rambling", null, undefined, "", "something else"]) {
      expect(first(said as string | null)).toBeNull();
    }
  });

  it("is the first scored recording's only: a later take, an unscored first or a game keeps its own", () => {
    const at = { repCountBefore: 0, ethosIndex: 640, previousIndex: null };
    expect(baselineTake(at)).toBe(true);
    expect(baselineTake({ ...at, repCountBefore: 1 })).toBe(false);
    expect(baselineTake({ ...at, previousIndex: 610 })).toBe(false);
    expect(baselineTake({ ...at, ethosIndex: null })).toBe(false);
    expect(baselineTake({ ...at, repCountBefore: null })).toBe(false);
    expect(baselineTake({ ...at, game: true })).toBe(false);
  });

  it("says nothing on a take too short to score, or a capped one", () => {
    expect(first("rushing", {}, { scorable: false })).toBeNull();
    expect(first("rushing", {}, { capped: true })).toBeNull();
  });

  it("fits the first take's ceiling with the reminder ask on it", () => {
    const words = countWords(first("sounding flat", { pauses: [] })?.sentence ?? "");
    expect(words).toBeLessThanOrEqual(10);
    expect(askBudget(GLANCE_WORDS_FIRST, "Same time tomorrow? Remind me at 6 pm Not now")).toBe(GLANCE_WORDS_FIRST + 10);
  });
});

describe("earnedLine", () => {
  const ladder: RewardMoment = { headline: "Level 3 is open", detail: "x", tone: "earned" };
  const index: RewardMoment = { headline: "Best Ethos yet", detail: "849, past your 690", tone: "earned" };
  const clean: RewardMoment = { headline: "Cleanest recording yet", detail: "1.2/min, under your 2", tone: "earned" };
  const held: RewardMoment = { headline: MOST_PAUSES, detail: "4 pauses between sentences, past your 3", tone: "earned" };
  const round: RewardMoment = { headline: "Best round yet", detail: "22s", tone: "earned" };
  it("takes the ladder over the Index over the trait's record over the best round", () => {
    expect(earnedLine({ bests: [index, clean, round], ladderMoment: ladder, trait: "fillers" })?.text).toBe("Level 3 is open");
    expect(earnedLine({ bests: [round, clean, index], trait: "fillers" })?.text).toBe("Best yet, past your 690");
    expect(earnedLine({ bests: [round, clean], trait: "fillers" })?.text).toBe("Cleanest recording yet");
    expect(earnedLine({ bests: [round, held], trait: "pause" })?.text).toBe("Most pauses yet");
    expect(earnedLine({ bests: [round, held], trait: "fillers" })?.text).toBe("Best round yet");
  });
  /* The moment as lib/traits.ts writes it: Pace to 3 and Pausing to 2. */
  const levelUp = levelUpLine(
    [
      { key: "pace", from: 2, to: 3, paid: 93 },
      { key: "pause", from: 1, to: 2, paid: 72 },
    ],
    (k) => ({ pace: "Pace", pause: "Pausing" })[k as "pace" | "pause"]
  )!;
  const oneUp = levelUpLine([{ key: "pace", from: 2, to: 3, paid: 93 }], () => "Pace")!;
  it("says the levels a recording crossed under the ladder and over a best Index (#498)", () => {
    expect(earnedLine({ bests: [index, clean], ladderMoment: ladder, levelUp, trait: "fillers" })?.text).toBe("Level 3 is open");
    expect(earnedLine({ bests: [index, clean], levelUp, trait: "fillers" })).toEqual({
      text: "Pace reached level 3, Pausing level 2",
      short: "Pace reached level 3",
      tone: "earned",
      levelUp,
    });
    expect(earnedLine({ bests: [index], levelUp: null, trait: "fillers" })?.text).toBe("Best yet, past your 690");
  });
  it("gives up a level-up's words before the cue, and the cue only when no form of it fits (#498 review)", () => {
    const fixed = ["The cold open", "665", "/1000", "▲ 3 since last time", "Every number", "Go again", "Retake"];
    const fit = (words: string[], earned: Parameters<typeof fitGlance>[0]["earned"], extra = {}) =>
      fitGlance({ fixed: words, line: "4 fillers, first 0:02", cue: "Practice 2: under 4.", earned, ...extra });
    // 14 fixed and 8 for the line and the cue: "Pace: level 3" is the one form that fits beside them.
    expect(fit(fixed, earnedLine({ bests: [], levelUp, trait: "fillers" }))).toEqual({
      cue: "Practice 2: under 4.",
      earned: "Pace: level 3",
      words: 25,
      short: false,
    });
    expect(fit(fixed, earnedLine({ bests: [], levelUp: oneUp, trait: "fillers" }))).toMatchObject({ cue: "Practice 2: under 4.", earned: "Pace: level 3" });
    // A best Index keeps #427's order: the cue goes first, and its tail stays while it fits.
    expect(fit(fixed, earnedLine({ bests: [index], trait: "fillers" }))).toMatchObject({ cue: null, earned: "Best yet, past your 690" });
    // With the day's coin there is no room for both: the cue goes, and the longest form that fits stays.
    const coined = [...fixed, "+1"];
    expect(fit(coined, earnedLine({ bests: [], levelUp, trait: "fillers" }))).toMatchObject({ cue: null, earned: "Pace reached level 3", words: 23 });
    // A carried cue (#477) tries its short forms with every form of the level-up before it goes.
    expect(fit(coined, earnedLine({ bests: [], levelUp, trait: "fillers" }), { lineShort: "4 fillers.", cueShort: "Under 4." })).toEqual({
      cue: "Practice 2: under 4.",
      earned: "Pace reached level 3",
      words: 25,
      short: true,
    });
    const tight = [...coined, "One", "two", "three"];
    expect(fit(tight, earnedLine({ bests: [], levelUp, trait: "fillers" }), { lineShort: "4 fillers.", cueShort: "Under 4." })).toEqual({
      cue: "Under 4.",
      earned: "Pace: level 3",
      words: 25,
      short: true,
    });
  });
  it("shortens a level-up before a carried cue's line or its Tomorrow (the 18 Nov merge)", () => {
    /* look-trait-xp's "one" scene on the merged build: a road take ends on
       "Done for today" (#493), and the stars' goals ride on the ceiling
       (#504). "Pace reached level 3" fitted only with the line's chip and
       "Tomorrow:" both cut; "Pace: level 3" gives up its word first, and
       then the chip goes before "Tomorrow:" does, #477's order. */
    const goals = ["20+ words", "Under 12 slips", "Under 4 slips"];
    const fixed = ["Today's practice", "665", "/1000", "▲ 213 since last time", "Every number", "Done for today", "Retake", ...goals];
    const f = fitGlance(
      {
        fixed,
        line: "“um” 2 times, first 0:02",
        cue: "Tomorrow: pause where “um” was.",
        lineShort: "“um” 2 times.",
        cueShort: "Pause where “um” was.",
        earned: earnedLine({ bests: [], levelUp: oneUp, trait: "fillers" }),
      },
      starsBudget(GLANCE_WORDS, goals)
    );
    expect(f).toMatchObject({ cue: "Tomorrow: pause where “um” was.", earned: "Pace: level 3", short: true });
    expect(f.words).toBeLessThanOrEqual(starsBudget(GLANCE_WORDS, goals));
  });
  it("holds its ceiling with everything on it at once: goals, a level-up, the rules note, a carried cue and a proof line (the 18 Nov merge)", () => {
    /* The worst a road take can bring, every piece from its own source,
       the fixed words as app/rep/page.tsx lays them: a coin, "▲ 213
       since last time", the #491 note on the jump, #504's three goals,
       #498's level-up with its two longest names and "and 3 more", and
       #477's line and cue at their longest: an answer with its cue, or
       the cue's own evidence with the chip, each with its short form.
       Whenever any arrangement of the line, the cue and the level-up fits
       the ceiling, the glance takes one that does; where none can, it
       takes the fewest words. The goals, the note, the score and the taps
       never go, and the level-up always keeps a form.
       And Say it better's proof on top (#509), at the longest pair #429
       lets through and at a common one: a token outside the ceiling, so
       it never waits and costs nothing, word for word (the same cue, the
       same form of the level-up and of the line, the same count). #507's
       line rode on the ceiling and waited in every one of these. */
    const name = (k: string) => DIMENSION_NAME[k as keyof typeof DIMENSION_NAME];
    const ups = [
      levelUpLine([{ key: "fillers", from: 2, to: 3, paid: 93 }], name)!,
      levelUpLine(
        [
          { key: "repairs", from: 9, to: 10, paid: 95 },
          { key: "fillers", from: 9, to: 10, paid: 94 },
          { key: "pace", from: 1, to: 2, paid: 90 },
          { key: "range", from: 1, to: 2, paid: 80 },
          { key: "pause", from: 1, to: 2, paid: 70 },
        ],
        name
      )!,
    ];
    const kinds: CueKind[] = ["filler", "searching", "filled", "unheld", "restarts", "fast", "slow", "repeat"];
    /* cueEvidence's own templates, with the chip, and their short forms. */
    const EVIDENCE: Record<CueKind, [string, string]> = {
      filler: ["“basically” 12 times, first 0:20", "“basically” 12 times."],
      repeat: ["“basically” 12 times, first 0:20", "“basically” 12 times."],
      searching: ["3 misplaced pauses, first 0:20", "3 misplaced pauses."],
      filled: ["3 pauses had an um, first 0:20", "3 pauses had an um."],
      unheld: ["3 pauses between sentences, first 0:20", "3 pauses between sentences."],
      /* #502 named it: "4 sentence restarts in 300s." (cueEvidence, checked below). */
      restarts: ["4 sentence restarts in 300s.", "4 sentence restarts."],
      fast: ["188 words a minute.", "188 words a minute."],
      slow: ["98 words a minute.", "98 words a minute."],
    };
    {
      const restarts = cueEvidence({ kind: "restarts", word: null }, { metrics: { ...computeMetrics([], 300), repairCount: 4 } as RepMetrics, tier1: {} });
      expect([restarts.line.sentence, restarts.short.sentence]).toEqual(EVIDENCE.restarts);
    }
    /* The proof's two pairs: the longest #429 lets through (eight words
       said, six better) and a common one, each at a two-digit time. */
    const PROOFS = [
      null,
      { key: "c:9", said: "a week that no person could actually do", better: "a week nobody could survive at all", at: 61, end: 63 },
      { key: "c:1", said: "the thing is", better: "the point is", at: 14, end: 15 },
    ];
    const shown = { always: 0, wide: 0, never: 0 };
    const lines = kinds.flatMap((kind) => {
      const cue = { kind, word: kind === "filler" || kind === "repeat" ? "basically" : null };
      const now = kind === "fast" ? 188 : kind === "slow" ? 98 : 3;
      const answer = answerLine({ ...cue, now, before: kind === "fast" || kind === "slow" ? 150 : 0, held: false, rested: false });
      const [line, lineShort] = EVIDENCE[kind];
      return [
        { line: answer.line.sentence, lineShort: answer.short.sentence, cue: cueSentence(cue), cueShort: cueShortSentence(cue) },
        { line, lineShort, cue: cueSentence(cue), cueShort: cueShortSentence(cue) },
      ];
    });
    const note = rulesNote({
      now: { rules: PAUSE_RULES, index: 665, pause: 73 },
      previousIndex: 452,
      prior: [{ ethos_index: 452, dimensions: { tier1: { pause: 26 } }, mode: "rep" }],
    })!;
    expect(note.kind).toBe("delta");
    let checked = 0;
    let none = 0;
    for (const durationS of [20, 62, 90, 300]) {
      const goals = starGoals(durationS);
      for (const coined of [false, true]) {
        for (const rules of [null, note.text]) {
          for (const levelUp of ups) {
            for (const said of lines) {
              const fixed = ["Today's practice", coined ? "+1" : "", "665", "/1000", "▲ 213 since last time", "Every number", "Done for today", "Retake", rules ?? "", ...goals];
              const budget = starsBudget(rulesBudget(GLANCE_WORDS, rules), goals);
              const f = fitGlance({ fixed, ...said, earned: earnedLine({ bests: [], levelUp, trait: "fillers" }) }, budget);
              const totals = [said.line, said.lineShort].flatMap((line) =>
                [said.cue, said.cueShort, ""].flatMap((cue) =>
                  levelUp.forms.map((e) => countWords([...fixed, line, cue, e.text].join(" ")))
                )
              );
              const fewest = Math.min(...totals);
              const what = `${durationS}s ${coined ? "coin " : ""}${rules ? "note " : ""}${said.line} / ${f.earned} / ${f.cue}`;
              if (fewest <= budget) expect(f.words, what).toBeLessThanOrEqual(budget);
              else {
                none += 1;
                expect(f.words, what).toBe(fewest);
              }
              expect(levelUp.forms.map((x) => x.text)).toContain(f.earned);
              for (const pair of PROOFS) {
                const g = fitGlanceProof({ fixed, ...said, earned: earnedLine({ bests: [], levelUp, trait: "fillers" }) }, budget, pair);
                const how = `${what} + ${pair?.better ?? "no proof"}`;
                // It costs nothing: the cue, the level-up's form, the line's form and the count are the glance's without it.
                expect({ cue: g.cue, earned: g.earned, short: g.short, words: g.words }, how).toEqual(f);
                expect(levelUp.forms.map((x) => x.text)).toContain(g.earned);
                // And it never waits: every proved swap is on the glance.
                if (pair === null) expect(g.proof, how).toBeNull();
                else {
                  expect(g.proof, how).toEqual(proofToken(pair));
                  shown[g.proof!.struck] += 1;
                }
              }
              checked += 1;
            }
          }
        }
      }
    }
    expect(checked).toBe(4 * 2 * 2 * 2 * kinds.length * 2);
    /* Only a long line beside a coin leaves no room for a level-up's shortest form. */
    expect(none).toBeLessThan(checked / 8);
    /* With everything on it the glance is fitted to its edge (two words
       spare at most), and #507's line waited in every one of these. The
       token shows in all of them: the common pair whole, the longest
       with its struck phrase left to the swap's sheet. */
    expect(shown).toEqual({ always: checked, wide: 0, never: checked });
  });
  it("keeps the first recording's glance at its ceiling: the form that fits, never the one past it (#498 review)", () => {
    /* look-trait-xp's first scene: the header, the Index with "Day 0. ...", the door and Go again were 20 words. */
    const before = fitGlance(
      {
        fixed: ["Today's practice", "665", "/1000", "Day 0. Everything after this has a number to beat.", "Every number", "Go again: The baseline"],
        line: "“um” 2 times, first 0:02",
        cue: "Tomorrow: a pause instead.",
        lineShort: "“um” 2 times.",
        cueShort: "A pause instead.",
        earned: earnedLine({ bests: [], levelUp, trait: "fillers" }),
      },
      GLANCE_WORDS_FIRST
    );
    // "Pace reached level 3" beside the whole line is 29 against 28: the fallback used to keep it anyway.
    expect(before).toEqual({ cue: null, earned: "Pace: level 3", words: GLANCE_WORDS_FIRST, short: false });
    /* The same scene on the merged build (the 18 Nov merge's review): "Done
       for today" and Retake (#493) and the goals (#504) are 28 words of
       36, and the cue says its word. No cue form fits beside a level-up,
       so the cue goes and the longest form that fits stays. */
    const goals = ["20+ words", "Under 12 slips", "Under 4 slips"];
    const f = fitGlance(
      {
        fixed: ["Today's practice", "665", "/1000", "Day 0. Everything after this has a number to beat.", "Every number", "Done for today", "Retake", ...goals],
        line: "“um” 2 times, first 0:02",
        cue: "Tomorrow: pause where “um” was.",
        lineShort: "“um” 2 times.",
        cueShort: "Pause where “um” was.",
        earned: earnedLine({ bests: [], levelUp, trait: "fillers" }),
      },
      starsBudget(GLANCE_WORDS_FIRST, goals)
    );
    expect(f).toEqual({ cue: null, earned: "Pace: level 3", words: starsBudget(GLANCE_WORDS_FIRST, goals), short: false });
    // Over random fixed lengths: whenever any form fits once the cue has gone, the glance is within its budget.
    for (let extra = 0; extra < 12; extra++) {
      const words = Array.from({ length: extra }, (_, i) => `w${i}`);
      const g = fitGlance({ fixed: [...words], line: "4 fillers, first 0:02", cue: "Practice 2: under 4.", earned: earnedLine({ bests: [], levelUp, trait: "fillers" }) });
      if (countWords([...words, "4 fillers, first 0:02", "Pace: level 3"].join(" ")) <= GLANCE_WORDS) expect(g.words).toBeLessThanOrEqual(GLANCE_WORDS);
    }
  });
  it("draws the fitted form's own pieces, so each trait it names wears its colour", () => {
    const line = earnedLine({ bests: [], levelUp, trait: "fillers" });
    expect(fittedEarned(line, "Pace reached level 3")).toEqual({
      text: "Pace reached level 3",
      tone: "earned",
      delta: undefined,
      levelUp: { pieces: [{ key: "pace", name: "Pace" }, " reached level 3"] },
    });
    expect(fittedEarned(line, "Pace: level 3")?.levelUp).toEqual({ pieces: [{ key: "pace", name: "Pace" }, ": level 3"] });
    expect(fittedEarned(line, "Pace reached level 3, Pausing level 2")?.levelUp?.pieces).toHaveLength(5);
    expect(fittedEarned(earnedLine({ bests: [index], trait: "fillers" }), "Best yet")?.levelUp).toBeUndefined();
    expect(fittedEarned(line, null)).toBeNull();
  });
  it("is empty when nothing was earned, and ink for a second score", () => {
    expect(earnedLine({ bests: [], trait: "fillers" })).toBeNull();
    /* The #427 review: no bare "▲ 4" beside Presence on the glance; its
       change since the last video is the sheet's. */
    expect(earnedLine({ bests: [], trait: "fillers", presence: { score: 72, previous: 68 } })).toEqual({
      text: "Presence 72",
      short: null,
      tone: "plain",
    });
    expect(earnedLine({ bests: [], trait: "fillers", accuracy: 72 })).toMatchObject({ text: "Accuracy 72", tone: "plain" });
    expect(earnedLine({ bests: [index], trait: "fillers", accuracy: 72 })?.tone).toBe("earned");
  });
});

describe("sheetSections, the door's contents", () => {
  const base = {
    bests: 0, accuracy: false, round: false, audio: true, fillers: 4,
    coach: true, capped: false, presence: false, closing: true, ladder: false,
  };
  /* The #427 review: the sheet opened on Hear it back's controls; it
     opens on the coach now, the thing worth reading. */
  it("a lesson practice: the coach, Hear it back, every dimension, the words, the closing note last", () => {
    expect(sheetSections(base)).toEqual(["coach", "hear", "dimensions", "words", "closing"]);
  });
  it("a game's round card on top, then the coach and the records; its ladder at the end", () => {
    expect(sheetSections({ ...base, bests: 2, round: true, ladder: true })).toEqual([
      "round", "coach", "records", "hear", "dimensions", "words", "closing", "ladder",
    ]);
  });
  it("no audio lists every filler; capped says the read is back tomorrow; video adds Presence; the boss its accuracy", () => {
    expect(sheetSections({ ...base, audio: false, coach: false, capped: true, presence: true, accuracy: true })).toEqual([
      "capped", "accuracy", "fillers", "dimensions", "presence", "words", "closing",
    ]);
    expect(sheetSections({ ...base, audio: false, fillers: 0 })).not.toContain("fillers");
  });
  it("never drops the dimensions or the transcript", () => {
    const s = sheetSections({ ...base, audio: false, fillers: 0, coach: false, closing: false });
    expect(s).toEqual(["dimensions", "words"]);
  });
});

describe("the glance's copy", () => {
  const all: string[] = [];
  for (const trait of ["fillers", "pause", "repairs", "pace", "range"] as TraitId[]) {
    for (const over of [{}, { fillerCount: 0, fillers: [] }, { repairCount: 0 }, { wpm: 172 }, { pauses: [] }] as Partial<RepMetrics>[]) {
      const g = line(trait, over, { lead: "Practice 2:" });
      all.push(g.sentence, g.cue ?? "");
      const c = line(trait, over, { capped: true });
      all.push(c.sentence, c.cue ?? "");
    }
  }
  all.push(
    unscoredReason({ substance: { wordCount: 12, distinctRatio: 1, repeatShare: 0 } }),
    unscoredReason({ substance: { wordCount: 40, distinctRatio: 0.2, repeatShare: 0.6 } }),
    line("fillers", { substance: { wordCount: 12, distinctRatio: 1, repeatShare: 0 } }, { scorable: false }).sentence
  );
  it("has no em dash, never says rep, and at most seven words before the cue", () => {
    for (const s of all) {
      expect(s).not.toContain("—");
      expect(s).not.toMatch(/\breps?\b/i);
      expect(s.match(/, not /g)?.length ?? 0).toBeLessThanOrEqual(1);
    }
    for (const trait of ["fillers", "pause", "repairs", "pace"] as TraitId[]) {
      expect(countWords(line(trait).sentence)).toBeLessThanOrEqual(7);
      expect(countWords(line(trait).cue ?? "")).toBeLessThanOrEqual(7);
    }
  });
});

describe("the trait the hero counts is the trait the line names (the #427 review)", () => {
  /* A capped take's hero is its filler count; Demos's line under it said
     "3 landed, 1 searching": three numbers about two traits, the second
     never named. The line now follows the hero. */
  it("on a capped take the line is about fillers and says so, whatever the practice", () => {
    for (const trait of ["fillers", "pause", "repairs", "pace", "range"] as TraitId[]) {
      for (const over of [{}, { fillerCount: 1, fillers: [{ word: "um", t: 31.2 }] }, { fillerCount: 0, fillers: [] }, { fillers: [] }] as Partial<RepMetrics>[]) {
        const g = line(trait, over, { capped: true });
        expect(g.sentence, `${trait} ${JSON.stringify(over)}`).toMatch(/filler/);
      }
    }
  });
  it("everywhere else the line names its own trait", () => {
    const word: Record<TraitId, RegExp> = { fillers: /filler/, pause: /pause/, repairs: /restart/, pace: /words a minute/, range: /“|word/ };
    for (const trait of ["fillers", "pause", "repairs", "pace", "range"] as TraitId[]) {
      for (const over of [{}, { fillerCount: 0, fillers: [] }, { repairCount: 0 }, { wpm: 172 }, { pauses: [] }] as Partial<RepMetrics>[]) {
        expect(line(trait, over).sentence, `${trait} ${JSON.stringify(over)}`).toMatch(word[trait]);
      }
    }
  });
  it("a sentence a chip ends takes no stop after it", () => {
    for (const trait of ["fillers", "pause", "range"] as TraitId[]) {
      const g = line(trait);
      if (g.parts.at(-1)?.kind === "moment") expect(g.sentence).not.toMatch(/\.$/);
      expect(g.parts.some((p) => p.kind === "text" && p.text === ".")).toBe(false);
    }
  });
});

describe("a game's glance (the #427 review)", () => {
  const qa = gameById("qa") as Game;
  const round = {
    game: "qa", v: 1, level: 1, cap: 90, durationS: 62, stoppedBy: "you", lastWord: 61.4, stars: 2, scorable: true, counted: true, best: 22,
    cutIns: [{ at: 17.2, line: "Says who?", gap: 1.2, gapFrom: 17.4, gapTo: 18.6, verdict: "held", fillerAt: null, fillerWord: null, cleanAfter: 22, spokeAfter: 30 }],
  } as unknown as QaRound;
  const state = (over: Partial<LadderState>): LadderState => ({
    open: 1, counted: 0, of: 2, countedToday: false, mastered: false, best: { 1: null, 2: null, 3: null }, chain: 0, ...over,
  });

  it("Demos says the round's result with its moment, the same shape as every glance", () => {
    const reveal = roundReveal(qa, round);
    const ladder = ladderView(qa, state({}), state({ counted: 1, countedToday: true }), true);
    const g = roundGlance({ round, reveal, cue: ladderCue(ladder.line) });
    expect(g.sentence).toBe("Held 1.2s after my cut-in 0:17");
    expect(g.moment).toMatchObject({ t: 17.2, clock: "0:17", label: "Play 0:17, where I cut in" });
    expect(g.moment?.until).toBeCloseTo(20.1);
    expect(g.parts.filter((p) => p.kind === "moment")).toHaveLength(1);
    expect(g.cue).toBe("Another day's round opens level 2.");
    /* The round's glance has every glance's shape and fits the budget with
       its cue: the header, the score and its delta, the door, the tap and
       Retake. */
    const fit = fitGlance({
      fixed: ["Q&A", "665", "/1000", "▲ 3 since last time", "Every number", "Another round: Q&A", "Retake"],
      line: g.sentence,
      cue: g.cue,
      earned: null,
    });
    expect(fit.cue).toBe(g.cue);
    expect(fit.words).toBeLessThanOrEqual(25);
  });

  it("the cue is what the count means, never the count alone", () => {
    expect(ladderCue("1 of 2 counted. One more opens level 2.")).toBe("One more round opens level 2.");
    expect(ladderCue("1 of 2 counted. One more on another day opens level 3.")).toBe("Another day's round opens level 3.");
    expect(ladderCue("0 of 2 counted. Two on two different days open level 2.")).toBe("Two days' rounds open level 2.");
    expect(ladderCue("2 of 3 days at three stars. One more masters Q&A.")).toBe("One more masters Q&A.");
    expect(ladderCue("3 of 3 days at three stars.")).toBeNull();
  });

  it("a cut-in not held, one talked through, one that never came", () => {
    const short = { ...round, cutIns: [{ ...round.cutIns[0], gap: 0.4, verdict: "breath" }] } as unknown as QaRound;
    expect(roundGlance({ round: short, reveal: roundReveal(qa, short), cue: null }).sentence).toBe("0.4s after my cut-in 0:17");
    const through = { ...round, cutIns: [{ ...round.cutIns[0], gap: null, verdict: "through" }] } as unknown as QaRound;
    expect(roundGlance({ round: through, reveal: roundReveal(qa, through), cue: null }).sentence).toBe("You talked through my cut-in 0:17");
    const never = { ...round, lastWord: 12.3, cutIns: [{ ...round.cutIns[0], at: null }] } as unknown as QaRound;
    const g = roundGlance({ round: never, reveal: roundReveal(qa, never), cue: null });
    expect([g.sentence, g.moment]).toEqual(["You stopped at 0:12, before I cut in.", null]);
  });

  it("Speed rush and Interview say their one number", () => {
    const rush = gameById("rush") as Game;
    const r = { game: "rush", v: 1, level: 1, cap: 45, durationS: 40, stoppedBy: "you", lastWord: 39.6, stars: 2, scorable: true, counted: true, best: null, landed: true, spare: 5.4 } as unknown as GameRound;
    expect(roundGlance({ round: r, reveal: roundReveal(rush, r), cue: null }).sentence).toBe("5.4s to spare.");
    const clocked = { ...r, stoppedBy: "clock", lastWord: 44.8, landed: false } as unknown as GameRound;
    expect(roundGlance({ round: clocked, reveal: roundReveal(rush, clocked), cue: null }).sentence).toBe("The clock stopped you at 0:45.");
    const interview = gameById("interview") as Game;
    const i = { game: "interview", v: 1, level: 1, cap: 90, durationS: 75, stoppedBy: "you", lastWord: 72.4, firstWord: 1, stars: 2, scorable: true, counted: true, best: null, inWindow: true, numberAtEnd: null } as unknown as GameRound;
    expect(roundGlance({ round: i, reveal: roundReveal(interview, i), cue: null }).sentence).toBe("Last word at 1:12, inside the window.");
  });
});

describe("a lesson's ending (the #427 review)", () => {
  const row = (n: number, fillers: number, pauses: unknown[] = [], wpm = 140, index: number | null = 650) => ({
    lesson_id: `lesson:the-cold-open:${n}`, filler_count: fillers, pauses: pauses as RepMetrics["pauses"], wpm, ethos_index: index,
  });
  const current: PracticeTake = { fillers: 3, pauses: PAUSES, wpm: 145, index: 689 };

  it("reads the newest take of each practice and this one off the screen", () => {
    const rows = [row(1, 6), row(1, 4), row(2, 4), row(3, 9)];
    const takes = lessonTakes({ lessonId: "the-cold-open", of: 3, practice: 3, current, rows });
    expect(takes?.map((t) => t.fillers)).toEqual([4, 4, 3]);
    expect(lessonDone("fillers", takes)).toEqual({ text: "Lesson done: 4, 4, 3 fillers", short: "Lesson done: 4, 4, 3", tone: "earned" });
  });

  it("is not done while a practice has no take", () => {
    expect(lessonTakes({ lessonId: "the-cold-open", of: 3, practice: 3, current, rows: [row(1, 4)] })).toBeNull();
    expect(lessonDone("fillers", null)).toBeNull();
  });

  it("counts each lesson in its own trait: pauses between sentences, words a minute, else the Index", () => {
    const takes: PracticeTake[] = [
      { fillers: 5, pauses: [{ t: 2, len: 1.2, kind: "pre", verdict: "landing" }] as unknown as RepMetrics["pauses"], wpm: 152, index: 640 },
      { fillers: 4, pauses: [], wpm: 148, index: 652 },
      current,
    ];
    expect(lessonDone("pause", takes)?.text).toBe("Lesson done: 1, 0, 3 pauses between sentences");
    expect(practiceCount("pause", current)).toBe(heldPauseMarks(PAUSES).landed);
    expect(lessonDone("pace", takes)?.text).toBe("Lesson done: 152, 148, 145 words a minute");
    expect(lessonDone("repairs", takes)).toEqual({ text: "Lesson done: 640, 652, 689", short: null, tone: "earned" });
    expect(lessonDone("range", [...takes.slice(0, 2), { ...current, index: null }])).toBeNull();
  });

  it("every number on it is a field of a take", () => {
    const takes = lessonTakes({ lessonId: "the-cold-open", of: 3, practice: 3, current, rows: [row(1, 4), row(2, 4)] });
    const text = lessonDone("fillers", takes)?.text ?? "";
    expect(text.match(/\d+/g)).toEqual(["4", "4", "3"]);
  });

  it("points at coming back with the streak's next day", () => {
    expect(comeBackLine(6)).toBe("Day 7 tomorrow");
    expect(comeBackLine(1)).toBe("Day 2 tomorrow");
    expect(comeBackLine(0)).toBeNull();
  });
});

describe("what plays on when the sheet closes (the #427 review)", () => {
  const moment = { from: 1.68, until: 4.18 };
  it("the glance's own moment plays on: its chip can stop it", () => {
    expect(playsOnAfterSheet({ from: 1.68, until: 4.18 }, moment)).toBe(true);
  });
  it("anything started in the sheet stops with it", () => {
    expect(playsOnAfterSheet(null, moment)).toBe(false);
    expect(playsOnAfterSheet({ from: 19, until: 21.9 }, moment)).toBe(false);
    expect(playsOnAfterSheet({ from: 1.68, until: 4.18 }, null)).toBe(false);
  });
});

/* Say it better's proof token (#509): the take that said a saved swap's
   better phrase shows it, under the score, outside the ceiling. */
describe("the proof token (#509)", () => {
  const goals = starGoals(62);
  const fixed = ["Today's practice", "665", "/1000", "▲ 3 since last time", "Every number", "Done for today", "Retake", ...goals];
  const budget = starsBudget(GLANCE_WORDS, goals);
  const common = { key: "c:1", said: "the thing is", better: "the point is", at: 11.3, end: 12.4 };
  const middling = { key: "c:7", said: "making the thing small", better: "making the habit small", at: 31, end: 32.5 };
  /* #429's longest: eight words said, six better. */
  const longest = { key: "c:9", said: "a week that no person could actually do", better: "a week nobody could survive at all", at: 61, end: 63 };
  /* An ordinary returning take: yesterday's cue answered, tomorrow's set. */
  const carried = {
    fixed,
    line: "“um” 2, down from 5. 0:02",
    lineShort: "“um” 2, down from 5.",
    cue: "Tomorrow: pause where “like” was.",
    cueShort: "Pause where “like” was.",
    earned: null,
  };
  const levelUp = levelUpLine([{ key: "pace", from: 2, to: 3, paid: 93 }], () => "Pace")!;

  it("never waits and costs the glance nothing: the returning glance #507's line waited on", () => {
    for (const p of [carried, { ...carried, earned: earnedLine({ bests: [], levelUp, trait: "fillers" }) }]) {
      const base = fitGlance(p, budget);
      for (const pair of [common, middling, longest]) {
        const t = fitGlanceProof(p, budget, pair);
        expect({ cue: t.cue, earned: t.earned, short: t.short, words: t.words }).toEqual(base);
        expect(t.proof?.key).toBe(pair.key);
      }
    }
    // The glance it lands on is already at its ceiling: no line could have ridden on it.
    expect(fitGlance(carried, budget).words).toBe(budget);
    expect(fitGlanceProof(carried, budget, null).proof).toBeNull();
  });

  it("keeps the struck phrase under the better one where both fit two lines, and leaves the longest pair's to the sheet", () => {
    expect(proofToken(common)).toMatchObject({ better: "the point is", said: "the thing is", struck: "always" });
    // Two lines from 375 up; at 320 the better phrase takes two, so the struck one is drawn only from 375.
    expect(proofToken(middling).struck).toBe("wide");
    // #429's longest would take a third line on any phone: the token holds the better phrase alone.
    expect(proofToken(longest)).toMatchObject({ better: longest.better, said: longest.said, struck: "never" });
    // The rule is the lengths, exactly at their edges.
    const at = (better: number, said: number) => proofToken({ ...common, better: "b".repeat(better), said: "s".repeat(said) }).struck;
    expect(at(PROOF_LINE_NARROW, PROOF_STRUCK_NARROW)).toBe("always");
    expect(at(PROOF_LINE_NARROW + 1, PROOF_STRUCK_NARROW)).toBe("wide");
    expect(at(PROOF_LINE_NARROW, PROOF_STRUCK_NARROW + 1)).toBe("wide");
    expect(at(PROOF_LINE_WIDE, PROOF_STRUCK_WIDE)).toBe("wide");
    expect(at(PROOF_LINE_WIDE + 1, 3)).toBe("never");
    expect(at(3, PROOF_STRUCK_WIDE + 1)).toBe("never");
  });

  it("plays the better phrase, a second before it to a breath after, and names the moment by its time", () => {
    expect(proofToken(common).moment).toMatchObject({ clock: "0:11", label: "0:11, play where you said it" });
    expect(proofToken(common).moment.from).toBeCloseTo(10.3);
    expect(proofToken(common).moment.until).toBeCloseTo(13.9);
    expect(proofToken({ ...common, at: 0.4 }).moment.from).toBe(0);
  });

  it("is the glance's one named piece outside its ceiling", () => {
    expect(OUTSIDE_CEILING).toBe("data-say-token");
  });

  it("keeps its own moment playing when the sheet closes, as Demos's does", () => {
    const demos = { from: 1.68, until: 4.18 };
    const proof = proofToken(common).moment;
    expect(playsOnAfterSheet({ from: proof.from, until: proof.until }, demos, proof)).toBe(true);
    expect(playsOnAfterSheet({ from: 1.68, until: 4.18 }, demos, proof)).toBe(true);
    expect(playsOnAfterSheet({ from: 19, until: 21.9 }, demos, proof)).toBe(false);
    expect(playsOnAfterSheet({ from: proof.from, until: proof.until }, demos, null)).toBe(false);
  });
});

/* ------------------------------------------------------------------ */
/* The glance's choreography (the YAY wave, plan sections 2 and 3)     */
/* ------------------------------------------------------------------ */

describe("glanceBeats: every hit has a frame, on the plan's clock", () => {
  const clock = (over: Partial<GlanceClock> = {}): GlanceClock => ({ landAfter: 900, starStep: 120, starMs: 300, reduced: false, crossAt: null, ...over });

  it("S1: 3 stars, a new best, over the line, the day's coin", () => {
    const b = glanceBeats({ win: { stars: 3, best: true }, clock: clock({ crossAt: 429 }), coins: { n: 1, from: 0 }, celebrate: true });
    expect(b.crossAt).toBe(429);
    expect(b.starHits).toEqual([1010, 1130, 1250]);
    expect(b.starsDone).toBe(1440);
    expect(b.three).toBe(1440);
    expect(b.top).toMatchObject({ sound: "best", at: 1890, land: 2150, tier: "big" });
    /* Demos's pose and the burst on three's chord; the best's line stamps onto its strike. */
    expect(b.celebrateAt).toBe(1440);
    expect(b.stampAt).toBe(2150 - STAMP_MS);
    expect(b.huge).toBeNull();
    /* The coin 300 after the strike, its ping 42 in; Demos 200 after it. */
    expect(b.coins).toEqual({ n: 1, at: 2450, pings: [2492], carried: false });
    expect(b.demosAt).toBe(2692);
    /* Without the coin, 240 after the strike. */
    expect(glanceBeats({ win: { stars: 3, best: true }, clock: clock({ crossAt: 429 }), celebrate: true }).demosAt).toBe(2390);
  });

  it("S3: 1 star under the line, the coin at 1310 and nothing else", () => {
    const b = glanceBeats({ win: { stars: 1 }, clock: clock(), coins: { n: 1, from: 0 } });
    expect(b.crossAt).toBeNull();
    expect(b.starHits).toEqual([1010]);
    expect(b.top).toBeNull();
    expect(b.celebrateAt).toBeNull();
    expect(b.coins).toEqual({ n: 1, at: 1310, pings: [1352], carried: false });
    expect(b.demosAt).toBe(1552);
  });

  it("S2: a level up read late plays from when it was read; its line enters on the first bell, Demos after its D7", () => {
    const b = glanceBeats({ win: { stars: 2, level: true }, clock: clock(), topFrom: 1900 });
    expect(b.starsDone).toBe(1320);
    expect(b.top).toMatchObject({ sound: "level", at: 1900, land: 2140 });
    expect(levelDots(b.top)).toEqual([1900, 1980, 2060]);
    expect(b.stampAt).toBe(1900);
    expect(b.demosAt).toBe(1900 + 480);
    /* Read before its slot, it keeps its slot. */
    expect(glanceBeats({ win: { stars: 2, level: true }, clock: clock(), topFrom: 600 }).top?.at).toBe(1320);
  });

  it("S8: the boss beaten on three stars: the pose on three, the thump and the 24 on the home chord", () => {
    const b = glanceBeats({ win: { stars: 3, boss: true }, clock: clock(), celebrate: true });
    expect(b.top).toMatchObject({ sound: "boss", at: 1890, land: 2130, tier: "huge" });
    expect(b.celebrateAt).toBe(1440);
    expect(b.huge).toBe(2130);
    expect(b.stampAt).toBe(2030);
    expect(b.demosAt).toBe(2370);
  });

  it("S7: a lesson's chord at 2110 on three stars; under three, Demos celebrates on it", () => {
    expect(glanceBeats({ win: { stars: 3, lessonDone: true }, clock: clock() }).top?.land).toBe(2110);
    const two = glanceBeats({ win: { stars: 2, lessonDone: true }, clock: clock(), celebrate: true });
    expect(two.top).toMatchObject({ at: 1320, land: 1540 });
    expect(two.celebrateAt).toBe(1540);
  });

  it("a comeback in the top slot carries its three coins: the header counts on its own pings", () => {
    const b = glanceBeats({ win: { stars: 2, comeback: true }, clock: clock(), coins: { n: 3, from: 0 } });
    expect(b.top?.sound).toBe("comeback");
    expect(b.coins).toEqual({ n: 3, at: 1320, pings: [1362, 1482, 1602], carried: true });
    expect(b.demosAt).toBe(1602 + 240);
  });

  it("a coin credited after its slot pings when the ledger says so", () => {
    const b = glanceBeats({ win: { stars: 1 }, clock: clock(), coins: { n: 1, from: 2000 } });
    expect(b.coins?.at).toBe(2000);
  });

  it("a starless take is silent: no top, no coin pinged (the +1 stands unsounded), Demos at stars done", () => {
    const b = glanceBeats({ win: { stars: 0, best: true }, clock: clock(), coins: { n: 1, from: 0 }, celebrate: true });
    expect(b.top).toBeNull();
    expect(b.coins).toBeNull();
    expect(b.starHits).toEqual([]);
    expect(b.demosAt).toBe(b.starsDone);
  });

  it("a top that has started keeps its sound, as a played slot never plays again", () => {
    const b = glanceBeats({ win: { stars: 3, level: true }, clock: clock(), playedTop: "best" });
    expect(b.top?.sound).toBe("best");
  });

  it("while the rewards read is out, Demos and the coins wait, up to the cap", () => {
    const b = glanceBeats({ win: { stars: 2 }, clock: clock(), coins: { n: 1, from: 0 }, settled: false });
    expect(b.coins?.at).toBe(1320 + SETTLE_CAP_MS);
    expect(b.demosAt).toBe(1320 + SETTLE_CAP_MS + 42 + 200);
    const settled = glanceBeats({ win: { stars: 2 }, clock: clock(), coins: { n: 1, from: 0 } });
    expect(settled.coins?.at).toBe(1130 + 300);
  });

  it("reduced motion stills the picture only: the stars still sound at 110, 230, 350, and Demos speaks at once", () => {
    const b = glanceBeats({ win: { stars: 3 }, clock: clock({ reduced: true }) });
    expect(b.starHits).toEqual([110, 230, 350]);
    expect(b.demosAt).toBe(0);
  });

  it("keeps the haptic budget with the coin laid on (plan 2D)", () => {
    for (const win of [{ stars: 3, best: true }, { stars: 3, boss: true }, { stars: 3, mastered: true }, { stars: 2, level: true }, { stars: 1 }] as GlanceWin[]) {
      const c = clock({ crossAt: 429 });
      const b = glanceBeats({ win, clock: c, coins: { n: 1, from: 0 } });
      const felt = glanceHaptics(win, c, { coins: b.coins && !b.coins.carried ? { n: b.coins.n, atMs: b.coins.at } : null });
      expect(glanceFindings(felt), JSON.stringify(win)).toEqual([]);
    }
  });
});

describe("the boss is beaten only against your most recent earlier boss (plan row 13)", () => {
  const row = (mode: string, index: number | null, daysAgo: number, id = `r${daysAgo}`) => ({
    id,
    mode,
    ethos_index: index,
    created_at: new Date(Date.UTC(2026, 11, 14 - daysAgo, 9)).toISOString(),
  });

  it("reads the most recent earlier boss, whenever it was", () => {
    expect(lastBossIndex([row("boss", 640, 30), row("daily", 700, 2), row("boss", 666, 12)])).toBe(666);
    expect(lastBossIndex([row("daily", 700, 2)])).toBeNull();
    expect(lastBossIndex([row("boss", null, 3), row("boss", 610, 20)])).toBe(610);
    expect(lastBossIndex(null)).toBeUndefined();
    /* The take itself, if the history already holds it, is not its own last boss. */
    expect(lastBossIndex([row("boss", 700, 0, "live"), row("boss", 666, 12)], "live")).toBe(666);
    expect(lastBossIndex([row("boss", 700, 0, "live")], "live")).toBeNull();
  });

  it("an earlier boss that never scored makes this one no first, and beats nothing", () => {
    /* Was null, so a boss with one star read "Your first weekly boss". */
    expect(lastBossIndex([row("boss", null, 7), row("daily", 640, 1)])).toBeUndefined();
    expect(bossBeaten({ index: 650, stars: 1, last: lastBossIndex([row("boss", null, 7)]) })).toBe(false);
  });

  it("finds a last boss past the newest 90 recordings, as the spine holds it", () => {
    /* A boss of 720 in September, then 95 daily takes: the newest 90 hold no boss. */
    const spine = [row("boss", 720, 90), ...Array.from({ length: 95 }, (_, i) => row("daily", 600, 80, `d${i}`))];
    const newest90 = spine.slice(-90);
    expect(lastBossIndex(newest90)).toBeNull();
    expect(lastBossIndex(spine)).toBe(720);
    expect(bossBeaten({ index: 650, stars: 1, last: lastBossIndex(spine) })).toBe(false);
  });

  it("beats it only by beating it; the first boss with a star counts; an unread history claims nothing", () => {
    expect(bossBeaten({ index: 700, stars: 3, last: 666 })).toBe(true);
    expect(bossBeaten({ index: 650, stars: 3, last: 666 })).toBe(false);
    expect(bossBeaten({ index: 666, stars: 3, last: 666 })).toBe(false);
    expect(bossBeaten({ index: 600, stars: 1, last: null })).toBe(true);
    expect(bossBeaten({ index: 600, stars: 0, last: null })).toBe(false);
    expect(bossBeaten({ index: 700, stars: 3, last: undefined })).toBe(false);
    expect(bossBeaten({ index: null, stars: 2, last: 500 })).toBe(false);
  });

  it("names the comparison under the copy rules", () => {
    for (const line of [BOSS_AGAINST, FIRST_BOSS]) {
      expect(line).not.toMatch(/—|!|\.$|\b(beast|grind|unstoppable|discipline|gym|workout|drill|rep|training)\b/i);
    }
  });
});

describe("glanceWinOf: a sound never claims what the screen does not", () => {
  const base = {
    bests: [] as { headline: string }[],
    trait: "fillers" as TraitId,
    scorable: true,
    lessonDone: false,
    levelUp: false,
    ladder: null,
    roundWon: false,
    boss: false,
    first: false,
    comeback: false,
    coins: 0,
    comebackCoins: 3,
  };

  it("sounds a best only for a best Ethos; any other record is the earned line's record or nothing", () => {
    expect(glanceWinOf({ ...base, bests: [{ headline: "Best Ethos yet" }] }).best).toBe(true);
    expect(glanceWinOf({ ...base, bests: [{ headline: "Most pauses yet" }] })).toMatchObject({ best: false, record: false });
    expect(glanceWinOf({ ...base, bests: [{ headline: "Cleanest recording yet" }] })).toMatchObject({ best: false, record: true });
    expect(glanceWinOf({ ...base, trait: "pause", bests: [{ headline: MOST_PAUSES }] }).record).toBe(true);
    expect(glanceWinOf({ ...base, bests: [{ headline: "Best round yet" }] }).record).toBe(true);
    expect(glanceWinOf({ ...base, scorable: false, bests: [{ headline: "Best Ethos yet" }] }).best).toBe(false);
  });

  it("plays the comeback only once its coins are credited", () => {
    expect(glanceWinOf({ ...base, comeback: true, coins: 0 }).comeback).toBe(false);
    expect(glanceWinOf({ ...base, comeback: true, coins: 1 }).comeback).toBe(false);
    expect(glanceWinOf({ ...base, comeback: true, coins: 3 }).comeback).toBe(true);
  });

  it("tells a game mastered from a rung opened", () => {
    expect(glanceWinOf({ ...base, ladder: "Speed rush mastered" })).toMatchObject({ mastered: true, level: false });
    expect(glanceWinOf({ ...base, ladder: "Level 2 is open" })).toMatchObject({ mastered: false, level: true });
    expect(glanceWinOf({ ...base, levelUp: true }).level).toBe(true);
  });

  it("passes the boss beaten through only on a scored take", () => {
    expect(glanceWinOf({ ...base, boss: true }).boss).toBe(true);
    expect(glanceWinOf({ ...base, boss: true, scorable: false }).boss).toBe(false);
  });
});
