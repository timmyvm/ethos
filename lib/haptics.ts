/**
 * Ethos's one haptic vocabulary (DECISIONS #571; the YAY wave's score,
 * plan section 2D). Every haptic the app plays is a named moment from
 * the table below, defined once with its renderings:
 *
 *  - score: the iPhone app's own pattern (`ahap`, one AHAP file per
 *    moment in public/haptics/, played by EthosHapticsPlugin through
 *    lib/native-haptics.ts): transients as intensity and sharpness, ms
 *    from the sound's start, each on that sound's hit, and at most one
 *    continuous event after the landing. Only the moments a win owns
 *    have one;
 *  - native: the "old app" rendering, the Taptic Engine's own impacts
 *    and notifications through `@capacitor/haptics`, at the score's
 *    times. Every binary has it, so it plays wherever the plugin does
 *    not. Since the first TestFlight (14 Dec: "haptics are very subtle i
 *    didnt even notice them") nothing is a light impact or a selection
 *    tick: a tap is medium, the screen's filled tap heavy, and every call
 *    of a win heavy or a success;
 *  - vibrate: anything with the Vibration API (Android's browsers): on,
 *    off, on in ms, a leading 0 being a silent lead-in to the hit;
 *  - safari: an iPhone's Safari has none of these and gets nothing
 *    outside a TapTick, the one tick a native switch plays under a
 *    person's own tap (components/ui/TapTick.tsx, #449). "tick" marks
 *    the moments a TapTick carries there; "none" is silent on that phone.
 *    No win is felt in Safari.
 *
 * Rules every call lives by:
 *  - the Settings switch (Accessibility, Haptics: `prefs.haptics`) is the
 *    one opt-out, read at every call;
 *  - while a take plays back, no moment plays (a tap's own echo still
 *    does): the kit never plays over the person's voice;
 *  - the guard (`GUARD_MS`, 60): never two pulses within 60 ms, counted
 *    on the rendering this phone plays, pulse by pulse: the score's
 *    transients through the plugin (an AHAP moment holds the guard only
 *    over its `guardSpanMs`, first transient to last, never its fading
 *    tail), the native steps in the old app, and on Android the whole
 *    pattern from its call to its last pulse (held to a long pulse's
 *    end), because a second `vibrate` cancels what is left of the first.
 *    A moment that comes inside it: a lower rank is dropped; a higher
 *    rank plays on time and cuts what is left of the lower one (the rank
 *    cut), waiting only until 60 ms after the lower's last pulse felt;
 *    an equal rank layers in the app and waits its turn on Android; a
 *    tap's echo inside another echo is dropped;
 *  - a phone with no Taptic Engine (an iPad) is respected silently: every
 *    native call is caught, and Settings does not offer the row there;
 *  - the native modules are imported on first use, so a browser
 *    downloads nothing for them;
 *  - not on scroll, not on a render, and not on a screen nobody acted on
 *    unless it is the moment they are watching (`fromTap` holds a
 *    sheet's rise to one that a tap or a key just asked for, and the
 *    Paw's hop is felt only under a person's own tap or drag).
 *
 * Haptics confirm what the eye sees (Apple's HIG): each lands on the
 * frame its visual lands on, and with the sound it belongs to (#505;
 * the glance's are worked out from its sound cues, `glanceHaptics`).
 * The budget the scores keep (plan 2D) is `HAPTIC_BUDGET`, checked by
 * `patternFindings` here, `glanceFindings` in lib/haptic-cues.ts, the
 * tests and scripts/check-haptics.mjs.
 *
 * The moments (also docs/haptics.md; `lib/haptics.test.ts` holds both).
 * "app" is the score through the plugin, ms: intensity/sharpness, with
 * the old app's primitives after the bar; a "~" marks a continuous event:
 *
 * | moment          | where                                                         | app (plugin \| old app)                                            | vibrate (ms)                       | rank |
 * |-----------------|---------------------------------------------------------------|--------------------------------------------------------------------|------------------------------------|------|
 * | tap             | a control that does something (spins, Shop, picture, Hostile) | medium                                                             | 20                                 | 0    |
 * | primary         | the screen's filled tap (Record, Continue, Next, Start)       | heavy                                                              | 30                                 | 0    |
 * | toggle          | Settings' switches, the Shop's wear                           | medium                                                             | 20                                 | 0    |
 * | select          | a segmented control, a tab bar tap, an answer chosen          | medium                                                             | 20                                 | 0    |
 * | sheetOpen       | a sheet rising under the tap that asked for it                | medium                                                             | 20                                 | 0    |
 * | sheetSnap       | a sheet let go after a drag, or closed from its scrim         | medium                                                             | 20                                 | 0    |
 * | swipeLand       | a tab swipe landing on its neighbour                          | medium                                                             | 20                                 | 0    |
 * | detent          | the tab bar's well or the price stair passing a step          | medium                                                             | 20                                 | 0    |
 * | longPress       | the room's door hold filling                                  | heavy                                                              | 30                                 | 1    |
 * | countdownTick   | the last three seconds of think time and the boss's reading   | medium                                                             | 20                                 | 0    |
 * | recordStart     | the take starts: the mic is open and the clock runs           | heavy                                                              | 30                                 | 1    |
 * | recordStop      | Stop claims the take                                          | heavy, medium at 100                                               | 30, 40, 20                         | 1    |
 * | spin            | a reel starts, as the spin tap's TapTick                      | medium                                                             | 20                                 | 0    |
 * | reelTick        | removed (#306): kept while components/Reel.tsx still calls it | medium                                                             | 20                                 | 0    |
 * | reelLand        | the reel's stop: one tick                                     | medium                                                             | 20                                 | 0    |
 * | cutIn           | Hostile Q&A's next question arrives                           | heavy, medium at 90                                                | 20, 40, 20                         | 1    |
 * | lineCross       | the glance's count passes your line (#537)                    | 7: .50/.50 \| heavy 7                                              | 20                                 | 1    |
 * | starLand        | each star on the glance, as its ding plays                    | 6: .60/.45; 5: .80/.60; 10: 1/.75, 96: .50/.70 \| heavy; heavy; heavy, heavy 96 | 20 / 30 / 45, 51, 20               | 1    |
 * | threeStars      | three stars: the chord that resolves them                     | 14: 1/.50 \| success 14                                            | 40                                 | 1    |
 * | coinsCredited   | a coin the ledger credited, as the header's +1 pops           | 48: .55/.80 \| heavy 48                                            | 0, 48, 20                          | 1    |
 * | comeback        | the header's +3 after a day without a recording               | 48, 168: .60/.80, 288: .70/.80 \| heavy x3                         | 0, 48, 20, 100, 20, 100, 20        | 2    |
 * | ding            | a trait's reading risen, a badge landing, a better line said  | 7: .80/.60 \| heavy 7                                              | 30                                 | 1    |
 * | ringClose       | a ring closing on screen                                      | 66: .60/.60 \| heavy 66                                            | 0, 66, 20                          | 1    |
 * | freezeEarned    | a streak freeze earned: the chip lands under the week         | 0: .70/.60, 90: .60/.60 \| heavy 0, heavy 90                       | 20, 70, 20                         | 1    |
 * | pactKept        | the pact's promise                                            | 7: .75/.45 \| heavy 7                                              | 35                                 | 2    |
 * | roundWon        | a round won, a swap proved, a first, a claim held             | 6: .50/.50, 106: .90/.70 \| heavy 6, success 106                   | 0, 6, 20, 80, 35                   | 2    |
 * | recordSet       | a trait's record, a game's best round                         | 6: .90/.60, 86: .50/.70 \| heavy 6, heavy 86                       | 0, 6, 35, 45, 20                   | 2    |
 * | newBest         | a new best Ethos number                                       | 266: 1/.80, 346: .55/.60, ~346 to 646 \| success 266, heavy 346    | 0, 266, 50, 30, 20                 | 2    |
 * | lessonDone      | a lesson's last practice                                      | 14: .60, 124: .70, 226: 1/.80, ~226 to 526 \| heavy, heavy, success 226 | 0, 14, 20, 90, 20, 82, 50          | 2    |
 * | levelUp         | a level reached: a trait's, a game's rung, the account's      | 6: .50, 86: .60, 166: .75, 246: 1/.85, ~246 to 546 \| heavy x3, success | 0, 6, 20, 60, 20, 60, 20, 60, 50   | 2    |
 * | bossBeaten      | the week's boss beaten (your last boss's number passed)       | 6: .60, 246: 1/.60, 336: 1/.60, boom 336 to 516 \| heavy, heavy, success | 0, 6, 20, 220, 50, 40, 60          | 2    |
 * | mastered        | a game mastered, a unit done                                  | 6: .50, 166: .70, 261: 1/.80, 351: 1/.80, boom 351 to 531 \| heavy x3, success | 0, 6, 20, 140, 20, 75, 50, 40, 60  | 2    |
 * | streakDay       | the take that made today count                                | 66: .50, 156: .60, 246: .75, 386: 1/.70, 586: .50 \| heavy x5      | 0, 66, 20, 70, 20, 70, 20, 120, 40, 160, 20 | 2    |
 * | streakBest      | the longest run yet, passed                                   | as streakDay, the roll 1/.80, ~386 to 586 \| success at 386        | as streakDay, the roll 50          | 2    |
 * | streakMilestone | the streak on 7, 14 or 30 days                                | 66: .50, 196: .60, 326: .75, 456: 1/.80, 536: 1/.80, 656: .50, boom 536 to 716 \| heavy x4, success, heavy | 0, 66, 20, 110, 20, 110, 20, 110, 50, 30, 50, 70, 20 | 2    |
 * | streakCentury   | the streak on 50, 100 or 200 days                             | as streakMilestone, boom 536 to 776                                | as streakMilestone, the second pulse 80 | 2    |
 * | streakYear      | the streak on 365 days, and each year                         | as streakMilestone, boom 536 to 836                                | as streakMilestone, the second pulse 100 | 2    |
 * | scoreSettle     | removed: kept while app/practice/[trait]/page.tsx calls it    | medium                                                             | 20                                 | 0    |
 * | streakFlame     | removed: kept while components/StreakMoment.tsx calls it      | heavy                                                              | 20                                 | 1    |
 * | weekFill        | removed: kept while components/StreakMoment.tsx calls it      | success                                                            | 30                                 | 2    |
 * | hop             | the Paw landing on its step, only under a person's own touch  | medium                                                             | 20, 40, 20                         | 1    |
 * | purchaseDone    | the Shop's buy landing: a confirmation                        | medium                                                             | 20                                 | 0    |
 * | saved           | a thing asked for is kept: the reminder's hour, a word saved  | medium                                                             | 20                                 | 0    |
 * | error           | a failure after an act: mic blocked, a take refused, a buy    | error                                                              | 30, 40, 30, 40, 30                 | 2    |
 * | warning         | a take kept but not scored (offline, too short)               | warning                                                            | 20, 60, 20                         | 2    |
 * | pactShake       | each shake (or hold step) of the pact, rising                 | medium / heavy / heavy, heavy 80                                   | 20 / 30 / 40, 40, 20               | 1    |
 *
 * Silent on purpose, in every channel: a loss (a take with no star, a
 * take under your line, a close finish: no near miss, no settle), a
 * streak broken or a freeze spent, scroll, the recorder's cut-ins while
 * the mic is hot (a phone's motor in the silence Demos asks for is a
 * sound the envelope hears as yours, F1), everything between Record's
 * press and the take's end, a sheet or a screen that opens by itself, a
 * count's every step, a page after Checkout, and anything on a screen
 * nobody touched.
 */

import { isNativeApp } from "./native";
import {
  loadNativeHaptics,
  nativeHapticsReady,
  NATIVE_LOOKAHEAD_MS,
  patternName,
  playPattern,
  preloadPatterns,
  stopPatterns,
  warmPatterns,
} from "./native-haptics";
import { readPrefs } from "./prefs";

/* ------------------------------------------------------------------ */
/* The vocabulary                                                      */
/* ------------------------------------------------------------------ */

export type Impact = "light" | "medium" | "heavy";
export type Notice = "success" | "warning" | "error";

/** One pulse of the old app's rendering, `at` ms from the moment's start. */
export type NativeStep =
  | { at: number; impact: Impact }
  | { at: number; notification: Notice }
  | { at: number; selection: true };

/** One transient of the app's own pattern: ms from the sound's start, intensity and sharpness 0 to 1. `land` marks the landing. */
export type Transient = { at: number; i: number; s: number; land?: true };
/** A continuous event: from `at` for `ms`, at intensity `i` and sharpness `s`. */
export type Continuous = { at: number; ms: number; i: number; s: number };
/** The plugin's pattern for a moment (plan 2D), written to its AHAP file by scripts/haptics (WP4). */
export type Score = { transients: readonly Transient[]; continuous?: Continuous };

/** How big a win is (plan section 2): full intensity only on a big or huge landing. */
export type Size = "small" | "medium" | "big" | "huge";

export type Rendering = {
  /** The old app's Taptic Engine, through Capacitor's Haptics. */
  native: readonly NativeStep[];
  /** The Vibration API's pattern: on, off, on, in ms (a leading 0 is a silent lead-in). */
  vibrate: number | readonly number[];
  /** An iPhone's Safari: the tick under a TapTick, or nothing. */
  safari: "tick" | "none";
  /** The app's own pattern, played by the plugin. */
  score?: Score;
  /** Its AHAP file (public/haptics/<file>), and what the guard holds for it: first transient to last. */
  ahap?: { file: string; guardSpanMs: number };
  /** The sound it is felt with (lib/sound-recipes.ts `SoundId`), whose landing its landing sits on. */
  sound?: string;
  size?: Size;
};

/** A step's own renderings (a star's place, a shake's strength). */
export type Step = Pick<Rendering, "native" | "vibrate" | "score" | "ahap" | "sound" | "size">;

export type MomentDef = Rendering & {
  /** Where it plays, for the table. */
  where: string;
  /**
   * 0 a tap's echo, 1 a moment, 2 an outcome. Inside the guard a lower
   * rank is dropped and a higher one cuts it, on time.
   */
  rank: 0 | 1 | 2;
  /** Escalating renderings by step (star 1, 2, 3; the pact's shakes): step 0 is the moment's own. */
  steps?: readonly Step[];
  /** Plays only under a person's own tap, key or drag in the last second. */
  gesture?: true;
  /** Out of the plan's vocabulary; kept, unchanged, while the named call site still asks for it. */
  removed?: string;
};

const at0 = (impact: Impact): NativeStep[] => [{ at: 0, impact }];
const notice = (notification: Notice): NativeStep[] => [{ at: 0, notification }];
const medium = (at: number): NativeStep => ({ at, impact: "medium" });
const heavy = (at: number): NativeStep => ({ at, impact: "heavy" });
const success = (at: number): NativeStep => ({ at, notification: "success" });
const tr = (at: number, i: number, s: number): Transient => ({ at, i, s });
const land = (at: number, i: number, s: number): Transient => ({ at, i, s, land: true });

/** A moment's AHAP file: its name in kebab case, a step numbered from 1 (the plugin's names are [a-z0-9-]). */
export function ahapFile(moment: string, step?: number): string {
  const kebab = moment.replace(/[A-Z]/g, (c) => `-${c.toLowerCase()}`);
  return `${kebab}${step === undefined ? "" : `-${step + 1}`}.ahap`;
}

/** A scored rendering: its AHAP file and guard span worked out from the score, so the two never disagree. */
function scored<const R extends Omit<Step, "ahap"> & { score: Score } & Partial<Pick<MomentDef, "where" | "rank" | "safari">>>(
  moment: string,
  r: R,
  step?: number
): R & { ahap: { file: string; guardSpanMs: number } } {
  const ats = r.score.transients.map((t) => t.at);
  return { ...r, ahap: { file: ahapFile(moment, step), guardSpanMs: Math.max(...ats) - Math.min(...ats) } };
}

/* The streak's chime (plan S4): three taps on the run, the roll, the settle click. */
const CHIME = [tr(66, 0.5, 0.5), tr(156, 0.6, 0.5), tr(246, 0.75, 0.6)];
const CHIME_OLD = [heavy(66), heavy(156), heavy(246)];
/* The milestone's run (S5): every other note, to keep 80 ms between taps, then the double strike. */
const RUN = [tr(66, 0.5, 0.5), tr(196, 0.6, 0.5), tr(326, 0.75, 0.6), land(456, 1, 0.8), tr(536, 1, 0.8), tr(656, 0.5, 0.95)];
const RUN_OLD = [heavy(66), heavy(196), heavy(326), heavy(456), success(536), heavy(656)];
const runVibrate = (second: number, after: number) => [0, 66, 20, 110, 20, 110, 20, 110, 50, 30, second, after, 20];
const BOOM = (ms: number): Continuous => ({ at: 536, ms, i: 0.4, s: 0.1 });

export const MOMENTS = {
  tap: { where: "a control that does something", native: at0("medium"), vibrate: 20, safari: "tick", rank: 0 },
  primary: { where: "the screen's filled tap", native: at0("heavy"), vibrate: 30, safari: "tick", rank: 0 },
  toggle: { where: "Settings' switches, the Shop's wear", native: at0("medium"), vibrate: 20, safari: "tick", rank: 0 },
  select: { where: "a segmented control, a tab bar tap, a picture row, an answer chosen", native: at0("medium"), vibrate: 20, safari: "tick", rank: 0 },
  sheetOpen: { where: "a sheet rising under the tap that asked for it", native: at0("medium"), vibrate: 20, safari: "none", rank: 0 },
  sheetSnap: { where: "a sheet let go after a drag, or closed from its scrim", native: at0("medium"), vibrate: 20, safari: "none", rank: 0 },
  swipeLand: { where: "a tab swipe landing on its neighbour", native: at0("medium"), vibrate: 20, safari: "none", rank: 0 },
  detent: { where: "the tab bar's well or the price stair passing a step", native: at0("medium"), vibrate: 20, safari: "none", rank: 0 },
  longPress: { where: "the room's door hold filling", native: at0("heavy"), vibrate: 30, safari: "none", rank: 1 },
  countdownTick: { where: "the last three seconds of think time and the boss's reading", native: at0("medium"), vibrate: 20, safari: "none", rank: 0 },
  recordStart: { where: "the take starts", native: at0("heavy"), vibrate: 30, safari: "none", rank: 1 },
  recordStop: { where: "Stop claims the take", native: [heavy(0), medium(100)], vibrate: [30, 40, 20], safari: "tick", rank: 1 },
  spin: { where: "a reel starts, as the spin tap's TapTick", native: at0("medium"), vibrate: 20, safari: "tick", rank: 0 },
  reelTick: {
    where: "each candidate taking the reel's window, 68 ms apart at least",
    native: at0("medium"),
    vibrate: 20,
    safari: "none",
    rank: 0,
    removed: "components/Reel.tsx (the reel loses its per-cell ticks, #306; WP7)",
  },
  reelLand: { where: "the reel's stop: one tick", native: at0("medium"), vibrate: 20, safari: "none", rank: 0 },
  cutIn: { where: "Hostile Q&A's next question arrives", native: [heavy(0), medium(90)], vibrate: [20, 40, 20], safari: "none", rank: 1 },

  /* ---- the wins: the score in plan 2D, raised so it is felt (TestFlight, 14 Dec): every
     transient 0.5 or more, the big and huge landings 1.0, every old app call heavy or success,
     every Android pulse 20 ms or more. Each on its sound's hit. ---- */
  lineCross: scored("lineCross", {
    where: "the glance's count passes your line",
    sound: "line",
    size: "medium",
    score: { transients: [land(7, 0.5, 0.5)] },
    native: [heavy(7)],
    vibrate: 20,
    safari: "none",
    rank: 1,
  }),
  starLand: {
    ...scored("starLand", { sound: "star-1", size: "small", score: { transients: [land(6, 0.6, 0.45)] }, native: [heavy(6)], vibrate: 20 }, 0),
    where: "each star on the glance, as its ding plays",
    safari: "none",
    rank: 1,
    steps: [
      scored("starLand", { sound: "star-1", size: "small", score: { transients: [land(6, 0.6, 0.45)] }, native: [heavy(6)], vibrate: 20 }, 0),
      scored("starLand", { sound: "star-2", size: "medium", score: { transients: [land(5, 0.8, 0.6)] }, native: [heavy(5)], vibrate: 30 }, 1),
      scored(
        "starLand",
        { sound: "star-3", size: "big", score: { transients: [land(10, 1, 0.75), tr(96, 0.5, 0.7)] }, native: [heavy(10), heavy(96)], vibrate: [45, 51, 20] },
        2
      ),
    ],
  },
  threeStars: scored("threeStars", {
    where: "three stars: the chord that resolves them",
    sound: "three",
    size: "big",
    score: { transients: [land(14, 1, 0.5)] },
    native: [success(14)],
    vibrate: 40,
    safari: "none",
    rank: 1,
  }),
  coinsCredited: scored("coinsCredited", {
    where: "a coin the ledger credited, as the header's +1 pops",
    sound: "coin",
    size: "small",
    score: { transients: [land(48, 0.55, 0.8)] },
    native: [heavy(48)],
    vibrate: [0, 48, 20],
    safari: "none",
    rank: 1,
  }),
  comeback: scored("comeback", {
    where: "the header's +3 after a day without a recording",
    sound: "comeback",
    size: "medium",
    score: { transients: [tr(48, 0.6, 0.8), tr(168, 0.6, 0.8), land(288, 0.7, 0.8)] },
    native: [heavy(48), heavy(168), heavy(288)],
    vibrate: [0, 48, 20, 100, 20, 100, 20],
    safari: "none",
    rank: 2,
  }),
  ding: scored("ding", {
    where: "a trait's reading risen, a badge landing, a better line said",
    sound: "ding",
    size: "medium",
    score: { transients: [land(7, 0.8, 0.6)] },
    native: [heavy(7)],
    vibrate: 30,
    safari: "none",
    rank: 1,
  }),
  ringClose: scored("ringClose", {
    where: "a ring closing on screen, open to full",
    sound: "close",
    size: "small",
    score: { transients: [land(66, 0.6, 0.6)] },
    native: [heavy(66)],
    vibrate: [0, 66, 20],
    safari: "none",
    rank: 1,
  }),
  freezeEarned: scored("freezeEarned", {
    where: "a streak freeze earned: its chip lands under the week",
    size: "medium",
    score: { transients: [land(0, 0.7, 0.6), tr(90, 0.6, 0.6)] },
    native: [heavy(0), heavy(90)],
    vibrate: [20, 70, 20],
    safari: "none",
    rank: 1,
  }),
  pactKept: scored("pactKept", {
    where: "the pact's promise",
    sound: "pact",
    size: "small",
    score: { transients: [land(7, 0.75, 0.45)] },
    native: [heavy(7)],
    vibrate: 35,
    safari: "none",
    rank: 2,
  }),
  roundWon: scored("roundWon", {
    where: "a round won, a swap proved, a first, a claim held",
    sound: "round",
    size: "medium",
    score: { transients: [tr(6, 0.5, 0.5), land(106, 0.9, 0.7)] },
    native: [heavy(6), success(106)],
    vibrate: [0, 6, 20, 80, 35],
    safari: "none",
    rank: 2,
  }),
  recordSet: scored("recordSet", {
    where: "a trait's record broken, a game's best round",
    sound: "record",
    size: "medium",
    score: { transients: [land(6, 0.9, 0.6), tr(86, 0.5, 0.7)] },
    native: [heavy(6), heavy(86)],
    vibrate: [0, 6, 35, 45, 20],
    safari: "none",
    rank: 2,
  }),
  newBest: scored("newBest", {
    where: "a new best Ethos number, past every earlier one",
    sound: "best",
    size: "big",
    score: { transients: [land(266, 1, 0.8), tr(346, 0.55, 0.6)], continuous: { at: 346, ms: 300, i: 0.3, s: 0.3 } },
    native: [success(266), heavy(346)],
    vibrate: [0, 266, 50, 30, 20],
    safari: "none",
    rank: 2,
  }),
  lessonDone: scored("lessonDone", {
    where: "a lesson's last practice",
    sound: "lesson",
    size: "big",
    score: { transients: [tr(14, 0.6, 0.5), tr(124, 0.7, 0.5), land(226, 1, 0.8)], continuous: { at: 226, ms: 300, i: 0.3, s: 0.2 } },
    native: [heavy(14), heavy(124), success(226)],
    vibrate: [0, 14, 20, 90, 20, 82, 50],
    safari: "none",
    rank: 2,
  }),
  levelUp: scored("levelUp", {
    where: "a level reached: a trait's, a game's rung, the account's",
    sound: "level",
    size: "big",
    score: {
      transients: [tr(6, 0.5, 0.6), tr(86, 0.6, 0.6), tr(166, 0.75, 0.7), land(246, 1, 0.85)],
      continuous: { at: 246, ms: 300, i: 0.3, s: 0.4 },
    },
    native: [heavy(6), heavy(86), heavy(166), success(246)],
    vibrate: [0, 6, 20, 60, 20, 60, 20, 60, 50],
    safari: "none",
    rank: 2,
  }),
  bossBeaten: scored("bossBeaten", {
    where: "the week's boss beaten: your last boss's number passed",
    sound: "boss",
    size: "huge",
    score: { transients: [tr(6, 0.6, 0.2), land(246, 1, 0.6), tr(336, 1, 0.6)], continuous: { at: 336, ms: 180, i: 0.4, s: 0.1 } },
    native: [heavy(6), heavy(246), success(336)],
    vibrate: [0, 6, 20, 220, 50, 40, 60],
    safari: "none",
    rank: 2,
  }),
  mastered: scored("mastered", {
    where: "a game mastered, a unit done",
    sound: "mastered",
    size: "huge",
    score: {
      transients: [tr(6, 0.5, 0.6), tr(166, 0.7, 0.6), land(261, 1, 0.8), tr(351, 1, 0.8)],
      continuous: { at: 351, ms: 180, i: 0.4, s: 0.1 },
    },
    native: [heavy(6), heavy(166), heavy(261), success(351)],
    vibrate: [0, 6, 20, 140, 20, 75, 50, 40, 60],
    safari: "none",
    rank: 2,
  }),
  streakDay: scored("streakDay", {
    where: "the take that made today count, once a day",
    sound: "streak",
    size: "big",
    score: { transients: [...CHIME, land(386, 1, 0.7), tr(586, 0.5, 0.95)] },
    native: [...CHIME_OLD, heavy(386), heavy(586)],
    vibrate: [0, 66, 20, 70, 20, 70, 20, 120, 40, 160, 20],
    safari: "none",
    rank: 2,
  }),
  streakBest: scored("streakBest", {
    where: "the longest run yet, passed by a day",
    sound: "streak-best",
    size: "big",
    score: { transients: [...CHIME, land(386, 1, 0.8), tr(586, 0.5, 0.95)], continuous: { at: 386, ms: 200, i: 0.3, s: 0.3 } },
    native: [...CHIME_OLD, success(386), heavy(586)],
    vibrate: [0, 66, 20, 70, 20, 70, 20, 120, 50, 150, 20],
    safari: "none",
    rank: 2,
  }),
  streakMilestone: scored("streakMilestone", {
    where: "the streak on 7, 14 or 30 days",
    sound: "streak-milestone",
    size: "huge",
    score: { transients: RUN, continuous: BOOM(180) },
    native: RUN_OLD,
    vibrate: runVibrate(50, 70),
    safari: "none",
    rank: 2,
  }),
  streakCentury: scored("streakCentury", {
    where: "the streak on 50, 100 or 200 days",
    sound: "streak-century",
    size: "huge",
    score: { transients: RUN, continuous: BOOM(240) },
    native: RUN_OLD,
    vibrate: runVibrate(80, 40),
    safari: "none",
    rank: 2,
  }),
  streakYear: scored("streakYear", {
    where: "the streak on 365 days, and each year after",
    sound: "streak-year",
    size: "huge",
    score: { transients: RUN, continuous: BOOM(300) },
    native: RUN_OLD,
    vibrate: runVibrate(100, 20),
    safari: "none",
    rank: 2,
  }),

  /* ---- out of the plan, kept while a call site still asks ---- */
  scoreSettle: {
    where: "a trait ring's real rise",
    native: at0("medium"),
    vibrate: 20,
    safari: "none",
    rank: 0,
    removed: "app/practice/[trait]/page.tsx (the rise becomes `ding`; WP7)",
  },
  streakFlame: {
    where: "the streak's flame lighting",
    native: at0("heavy"),
    vibrate: 20,
    safari: "none",
    rank: 1,
    removed: "components/StreakMoment.tsx (replaced by `streakDay` and the tiers; WP6)",
  },
  weekFill: {
    where: "the streak's count rolling and today's day filling",
    native: notice("success"),
    vibrate: 30,
    safari: "none",
    rank: 2,
    removed: "components/StreakMoment.tsx (replaced by `streakDay` and the tiers; WP6)",
  },

  /* ---- confirmations and the rest ---- */
  hop: { where: "the Paw landing on its step, under a person's own touch", native: at0("medium"), vibrate: [20, 40, 20], safari: "none", rank: 1, gesture: true },
  purchaseDone: { where: "the Shop's buy landing", native: at0("medium"), vibrate: 20, safari: "none", rank: 0 },
  saved: { where: "a thing asked for is kept: the reminder's hour, a word saved", native: at0("medium"), vibrate: 20, safari: "none", rank: 0 },
  error: { where: "a failure after an act", native: notice("error"), vibrate: [30, 40, 30, 40, 30], safari: "none", rank: 2 },
  warning: { where: "a take kept but not scored", native: notice("warning"), vibrate: [20, 60, 20], safari: "none", rank: 2 },
  pactShake: {
    where: "each shake of the pact, rising as it fills",
    native: at0("medium"),
    vibrate: 20,
    safari: "none",
    rank: 1,
    steps: [
      { native: at0("medium"), vibrate: 20 },
      { native: at0("heavy"), vibrate: 30 },
      { native: [heavy(0), heavy(80)], vibrate: [40, 40, 20] },
    ],
  },
} as const satisfies Record<string, MomentDef>;

export type Moment = keyof typeof MOMENTS;
export const MOMENT_NAMES = Object.keys(MOMENTS) as Moment[];

/** A moment's rendering at a step (a star's place, a shake's strength). */
export function renderingFor(moment: Moment, step = 0): Rendering & { rank: 0 | 1 | 2 } {
  const def: MomentDef = MOMENTS[moment];
  const steps = def.steps;
  const s: Step | null = steps && steps.length ? steps[Math.max(0, Math.min(steps.length - 1, Math.round(step)))] : null;
  const pick = s ?? def;
  return {
    native: pick.native,
    vibrate: pick.vibrate,
    safari: def.safari,
    rank: def.rank,
    ...(pick.score ? { score: pick.score } : {}),
    ...(pick.ahap ? { ahap: pick.ahap } : {}),
    ...(pick.sound ? { sound: pick.sound } : {}),
    ...(pick.size ? { size: pick.size } : {}),
  };
}

/** Every rendering a moment has: its own, then each step's, with the step (undefined for a moment without steps). */
export function renderingsOf(moment: Moment): { step: number | undefined; r: Rendering & { rank: 0 | 1 | 2 } }[] {
  const def: MomentDef = MOMENTS[moment];
  if (!def.steps?.length) return [{ step: undefined, r: renderingFor(moment) }];
  return def.steps.map((_, i) => ({ step: i, r: renderingFor(moment, i) }));
}

/** The moments' AHAP files, each once, with the moment and step they render: what WP4 generates. */
export function ahapPatterns(): { file: string; name: string; moment: Moment; step: number | undefined; score: Score; rank: 0 | 1 | 2; sound?: string }[] {
  const out: ReturnType<typeof ahapPatterns> = [];
  for (const moment of MOMENT_NAMES) {
    for (const { step, r } of renderingsOf(moment)) {
      if (!r.ahap || !r.score) continue;
      out.push({ file: r.ahap.file, name: patternName(r.ahap.file), moment, step, score: r.score, rank: r.rank, ...(r.sound ? { sound: r.sound } : {}) });
    }
  }
  return out;
}

/** The AHAP names a set of moments can play, every step included: for `preloadHaptics`. */
export function ahapNamesFor(moments: readonly Moment[]): string[] {
  const names = new Set<string>();
  for (const m of moments) for (const { r } of renderingsOf(m)) if (r.ahap) names.add(patternName(r.ahap.file));
  return [...names];
}

/** The last pulse of the old app's rendering, ms from its start. */
export function spanOf(r: Pick<Rendering, "native">): number {
  return Math.max(0, ...r.native.map((s) => s.at));
}

/** A vibration pattern's pulses: [start, ms]. A leading 0 is a lead-in, not a pulse. */
export function pulsesOf(r: Pick<Rendering, "vibrate">): [number, number][] {
  const p = typeof r.vibrate === "number" ? [r.vibrate] : [...r.vibrate];
  const out: [number, number][] = [];
  let at = 0;
  p.forEach((ms, i) => {
    if (i % 2 === 0 && ms > 0) out.push([at, ms]);
    at += Math.max(0, ms);
  });
  return out;
}

/**
 * The last pulse of a vibration pattern, ms from its start, held late
 * enough that the guard runs to the pattern's end: a second
 * `navigator.vibrate` cancels whatever of the first is left, so a pulse
 * longer than the guard (the year's 100) is never cut off by a tap.
 */
export function vibrateSpanOf(r: Pick<Rendering, "vibrate">): number {
  const pulses = pulsesOf(r);
  if (!pulses.length) return 0;
  const [start, ms] = pulses[pulses.length - 1];
  return Math.max(start, start + ms - GUARD_MS);
}

/** How a moment plays on this phone: the plugin's pattern, the old app's primitives, the Vibration API. */
export type Route = "plugin" | "native" | "vibrate";

/**
 * The pulses the guard counts for a rendering on a route, ms from the
 * moment's start: the score's transients through the plugin, the native
 * steps in the old app, a pattern's pulse starts on Android with a long
 * pulse held to its end.
 */
export function onsetsOn(route: Route, r: Rendering): number[] {
  if (route === "plugin" && r.score) return r.score.transients.map((t) => t.at).sort((a, b) => a - b);
  if (route === "vibrate") {
    const out: number[] = [];
    for (const [start, ms] of pulsesOf(r)) {
      out.push(start);
      if (ms > GUARD_MS) out.push(start + ms - GUARD_MS);
    }
    return out.length ? out : [0];
  }
  return r.native.map((s) => s.at).sort((a, b) => a - b);
}

/** The span the guard counts from, on the rendering this device plays (the review of #571). */
export function spanOn(env: "native" | "vibrate", r: Rendering): number {
  return env === "vibrate" ? vibrateSpanOf(r) : spanOf(r);
}

/* ------------------------------------------------------------------ */
/* The budget (plan 2D)                                                */
/* ------------------------------------------------------------------ */

/**
 * What every pattern, and every glance laid out from `glanceHaptics`,
 * keeps (plan 2D; `quietBeforeTopMs` is 180 where the plan says 200,
 * DECISIONS: a one- or two-star glance's top moment sits at stars done,
 * 184 to 199 ms after the last star's tap, on the sound's own clock).
 */
export const HAPTIC_BUDGET = {
  /** Transients at least this far apart, in a moment and across a sequence. */
  gapMs: 80,
  /** At most this many transients in any second, and in a glance. */
  perSecond: 8,
  perGlance: 12,
  /** Haptic silence between the moment before and a top moment's first transient (its own pickups belong to it). */
  quietBeforeTopMs: 180,
  /**
   * Every felt transient at least this strong; full intensity on every big
   * or huge landing and only there. Raised from 0.25 after the first
   * TestFlight (14 Dec, "haptics are very subtle i didnt even notice them").
   */
  minIntensity: 0.5,
  /** One continuous event at most, from the landing on, this long and this soft. */
  continuousMs: 300,
  continuousMax: 0.3,
  /** The huge tier's boom, the one exception. */
  boom: { minMs: 180, maxMs: 300, i: 0.4, s: 0.1 },
  /**
   * The old app: primitives this far apart, at most this many calls. No
   * light impact and no selection tick anywhere (too faint to notice on
   * the first TestFlight): a tap is a medium impact at least, and every
   * call of a win is a heavy impact or a success.
   */
  oldAppGapMs: 80,
  oldAppCalls: 6,
  oldAppWin: ["heavy", "success"],
  /** Android: pulse starts this far apart; every pulse at least this long, a tap's echo included (felt on a cheap ERM motor). */
  androidGapMs: 50,
  androidPulseMs: 20,
  /** A landing sits on its sound's land, within the landing's attack (section 1: every landing attacks in 5 to 18 ms). */
  attackMs: 18,
} as const;

/**
 * What is wrong with one rendering against the budget and the plugin's
 * limits: empty when it keeps them. `soundLandOf` gives a sound's landing
 * in ms when the caller knows it (lib/sound-recipes.ts `SOUND_HITS`).
 */
export function patternFindings(moment: Moment, step: number | undefined, soundLandOf?: (sound: string) => number | undefined): string[] {
  const B = HAPTIC_BUDGET;
  const r = renderingFor(moment, step);
  const name = `${moment}${step === undefined ? "" : ` step ${step}`}`;
  const out: string[] = [];
  const pulses = pulsesOf(r);
  for (let i = 1; i < pulses.length; i++) {
    if (pulses[i][0] - pulses[i - 1][0] < B.androidGapMs) out.push(`${name}: Android pulses ${pulses[i - 1][0]} and ${pulses[i][0]} closer than ${B.androidGapMs} ms`);
  }
  for (const [at, ms] of pulses) if (ms < B.androidPulseMs) out.push(`${name}: Android pulse at ${at} is ${ms} ms, under ${B.androidPulseMs}`);
  const steps = [...r.native].sort((a, b) => a.at - b.at);
  for (const s of steps) {
    const kind = "impact" in s ? s.impact : "notification" in s ? s.notification : "selection";
    if (kind === "light" || kind === "selection") out.push(`${name}: old app ${kind} at ${s.at}, too faint to feel`);
    if (r.score && !(B.oldAppWin as readonly string[]).includes(kind)) out.push(`${name}: old app ${kind} at ${s.at}, a win's call is heavy or a success`);
  }
  for (let i = 1; i < steps.length; i++) {
    if (steps[i].at - steps[i - 1].at < B.oldAppGapMs) out.push(`${name}: old app calls at ${steps[i - 1].at} and ${steps[i].at} closer than ${B.oldAppGapMs} ms`);
  }
  if (steps.length > B.oldAppCalls) out.push(`${name}: ${steps.length} old app calls, over ${B.oldAppCalls}`);
  const sc = r.score;
  if (!sc) return out;
  const ts = [...sc.transients].sort((a, b) => a.at - b.at);
  const marked = ts.filter((t) => t.land);
  if (marked.length !== 1) out.push(`${name}: ${marked.length} landings marked, not 1`);
  const landing = marked[0] ?? ts[0];
  if ((r.size === "big" || r.size === "huge") && landing.i < 1) out.push(`${name}: a ${r.size} landing at ${landing.i}, not full intensity`);
  for (let i = 1; i < ts.length; i++) if (ts[i].at - ts[i - 1].at < B.gapMs) out.push(`${name}: transients ${ts[i - 1].at} and ${ts[i].at} closer than ${B.gapMs} ms`);
  for (const t of ts) {
    if (t.i < B.minIntensity) out.push(`${name}: transient at ${t.at} at ${t.i}, under ${B.minIntensity}`);
    if (t.i > 1 || t.s < 0 || t.s > 1) out.push(`${name}: transient at ${t.at} out of range`);
    if (t.i >= 1 && !(t.land || (r.size === "huge" && t.at > landing.at))) out.push(`${name}: full intensity at ${t.at} is not its landing`);
    if (t.i >= 1 && r.size !== "big" && r.size !== "huge") out.push(`${name}: full intensity on a ${r.size ?? "unsized"} moment`);
  }
  const c = sc.continuous;
  if (c) {
    const boom = r.size === "huge";
    if (c.at < landing.at) out.push(`${name}: a continuous event swells before the landing`);
    if (boom) {
      if (c.ms < B.boom.minMs || c.ms > B.boom.maxMs || c.i > B.boom.i || c.s > B.boom.s) out.push(`${name}: the boom is ${c.ms} ms at ${c.i}/${c.s}`);
    } else if (c.ms > B.continuousMs || c.i > B.continuousMax) out.push(`${name}: a continuous event of ${c.ms} ms at ${c.i}`);
  }
  const end = Math.max(...ts.map((t) => t.at), c ? c.at + c.ms : 0);
  if (end > 2600) out.push(`${name}: the pattern runs ${end} ms, over the plugin's 2600`);
  if (ts.length + (c ? 1 : 0) > 64) out.push(`${name}: over the plugin's 64 events`);
  if (c && c.ms > 1200) out.push(`${name}: a continuous event over the plugin's 1200 ms`);
  if (r.ahap) {
    const span = ts[ts.length - 1].at - ts[0].at;
    if (r.ahap.guardSpanMs !== span) out.push(`${name}: guardSpanMs ${r.ahap.guardSpanMs}, its transients span ${span}`);
    if (!/^[a-z0-9-]{1,40}\.ahap$/.test(r.ahap.file)) out.push(`${name}: AHAP file ${r.ahap.file} is not a plugin name`);
  }
  /* Every rendering lands with its sound: the transient, the old app's call and an Android pulse. */
  const soundLand = r.sound && soundLandOf ? soundLandOf(r.sound) : undefined;
  if (soundLand !== undefined) {
    const sits = (at: number) => at - soundLand >= 0 && at - soundLand <= B.attackMs;
    if (!sits(landing.at)) out.push(`${name}: lands at ${landing.at}, its sound at ${soundLand}`);
    if (!steps.some((s) => sits(s.at))) out.push(`${name}: no old app call on its sound's landing (${soundLand})`);
    if (!pulses.some(([at]) => sits(at))) out.push(`${name}: no Android pulse on its sound's landing (${soundLand})`);
  }
  return out;
}

/* ------------------------------------------------------------------ */
/* Where we are                                                        */
/* ------------------------------------------------------------------ */

/**
 * iOS's major version as a Safari user agent states it ("CPU iPhone OS
 * 18_6 like Mac OS X"), or null. Since iOS 26 the string is frozen at
 * 18_6, which is still the answer wanted here: 18 or later.
 */
export function iosMajor(ua: string): number | null {
  const m = /\bOS (\d+)[._]\d+/.exec(ua);
  return m ? Number(m[1]) : null;
}

export type TickEnv = {
  ua: string;
  /** `navigator.vibrate` exists: the Vibration API does the work, and better. */
  vibrates: boolean;
  /** The iPhone app: the Taptic Engine does it, and the page draws no switch. */
  native?: boolean;
};

/**
 * Whether a tap can tick on this device (#449): an iPhone's browser on
 * iOS 18 or later with no vibration to ask for. Not an iPad (no Taptic
 * Engine), not iOS 17 (the switch is there from 17.4 and its haptic from
 * 18), never where `navigator.vibrate` exists, and never in the app,
 * which asks the Taptic Engine itself.
 */
export function tapTickOffered(env: TickEnv): boolean {
  if (env.native || env.vibrates) return false;
  if (!/\b(iPhone|iPod)\b/.test(env.ua)) return false;
  const major = iosMajor(env.ua);
  return major !== null && major >= 18;
}

/**
 * How this device plays a moment: "native" (the app's Taptic Engine),
 * "vibrate" (the Vibration API), "tick" (an iPhone's Safari: only the
 * switch under a TapTick) or "none".
 */
export type HapticEnv = "native" | "vibrate" | "tick" | "none";

export function envFor(env: TickEnv): HapticEnv {
  if (env.native) return "native";
  if (env.vibrates) return "vibrate";
  return tapTickOffered(env) ? "tick" : "none";
}

/** This device, asked once: a phone does not change what it is mid-visit. */
let here: HapticEnv | null = null;
export function hapticEnv(): HapticEnv {
  if (here !== null) return here;
  if (typeof navigator === "undefined") return "none";
  try {
    here = envFor({ ua: navigator.userAgent, vibrates: typeof navigator.vibrate === "function", native: isNativeApp() });
  } catch {
    here = "none";
  }
  if (here === "native") {
    void loadNative();
    loadNativeHaptics();
  }
  return here;
}

/**
 * Whether this device can give any haptic at all. Settings' row asks:
 * the app on a phone (not an iPad, which has no Taptic Engine: iPadOS's
 * app states a Mac or an iPad), a Vibration API, or the tap's tick.
 */
export function hapticsHere(): boolean {
  const env = hapticEnv();
  if (env === "native") return !/\b(iPad|Macintosh)\b/.test(navigator.userAgent);
  return env !== "none";
}

/**
 * A take playing back: the kit never plays over the person's voice.
 * WebKit states it on `navigator.audioSession` (components/TakeAudio.tsx
 * asks for "playback" while a take sounds, lib/audio-session.ts).
 * LAND STEP: read lib/audio-session.ts's own report once WP2 adds it,
 * which also covers Chrome, where the session has no state to read.
 */
function playingBack(): boolean {
  try {
    const s = (navigator as { audioSession?: { type?: string } } | undefined)?.audioSession;
    return s?.type === "playback";
  } catch {
    return false;
  }
}

/* ------------------------------------------------------------------ */
/* Playing                                                             */
/* ------------------------------------------------------------------ */

type HapticsApi = {
  impact: (o: { style: "LIGHT" | "MEDIUM" | "HEAVY" }) => Promise<void>;
  notification: (o: { type: "SUCCESS" | "WARNING" | "ERROR" }) => Promise<void>;
  selectionStart: () => Promise<void>;
  selectionChanged: () => Promise<void>;
  selectionEnd: () => Promise<void>;
};

/* The plugin, once its import lands. Kept in a variable and never handed
   to a promise: a Capacitor plugin is a proxy that answers every name,
   `then` included, so resolving a promise with it waits for good on a
   "then" the bridge does not have. */
let plugin: HapticsApi | null = null;
let loading: Promise<void> | null = null;
/* Which import may set the plugin: a reset (tests) leaves an earlier one's answer unheard. */
let generation = 0;
type Loader = () => Promise<{ Haptics: unknown }>;
const importPlugin: Loader = () => import("@capacitor/haptics");
let loader: Loader = importPlugin;
/** The plugin, imported once and only in the app. */
function loadNative(): Promise<void> {
  if (!loading) {
    const mine = generation;
    loading = loader().then(
      (m) => {
        if (mine === generation) plugin = m.Haptics as unknown as HapticsApi;
      },
      () => {
        if (mine === generation) plugin = null;
      }
    );
  }
  return loading;
}

/** One native pulse. Every failure is silent: no Taptic Engine, an old shell, a plugin missing. */
function pulse(api: HapticsApi, s: NativeStep): void {
  const quiet = (p: Promise<void> | undefined) => void p?.catch(() => {});
  try {
    if ("impact" in s) quiet(api.impact({ style: s.impact.toUpperCase() as "LIGHT" | "MEDIUM" | "HEAVY" }));
    else if ("notification" in s) quiet(api.notification({ type: s.notification.toUpperCase() as "SUCCESS" | "WARNING" | "ERROR" }));
    else {
      quiet(api.selectionStart());
      quiet(api.selectionChanged());
      quiet(api.selectionEnd());
    }
  } catch {}
}

function nativeStep(s: NativeStep): void {
  /* Loaded (the usual case: `hapticEnv` starts the import on its first
     answer), the pulse leaves in this same task, on its frame. */
  if (plugin) pulse(plugin, s);
  else
    void loadNative().then(() => {
      if (plugin) pulse(plugin, s);
    });
}

function vibrate(pattern: number | number[]): void {
  try {
    navigator.vibrate?.(pattern);
  } catch {}
}

/** The guard: never two pulses within this many ms. */
export const GUARD_MS = 60;
/** How recent a tap or key must be for `fromTap` (and a gesture-only moment). */
export const TAP_RECENT_MS = 1000;

const realNow = () => (typeof performance !== "undefined" ? performance.now() : Date.now());
let clock: () => number = realNow;
let lastGesture = -Infinity;

type Timer = ReturnType<typeof setTimeout>;
/**
 * A moment the guard holds: its pulses on the page's clock, its rank,
 * and how to stop what is left of it. On Android, `from` is its call:
 * the vibrator is busy from there to its last pulse.
 */
type Held = {
  rank: number;
  route: Route;
  onsets: number[];
  from: number;
  /** A later moment takes over at `at`: what of this one would play from there does not. */
  cut: (at: number, byPlugin: boolean) => void;
  /** Nothing follows: what is left of it, silenced now. */
  stop: () => void;
};
let held: Held[] = [];

const lastOf = (h: Held) => h.onsets[h.onsets.length - 1] ?? h.from;

/** Whether a moment starting at `start` with these offsets comes inside a held one's guard. */
function inside(h: Held, route: Route, start: number, offsets: readonly number[]): boolean {
  if (route === "vibrate" || h.route === "vibrate") {
    /* One vibrator: a call anywhere in a running pattern cuts it, so the
       guard holds from its call to its last pulse. */
    return start < lastOf(h) + GUARD_MS && h.from < start + offsets[offsets.length - 1] + GUARD_MS;
  }
  return h.onsets.some((o) => offsets.some((f) => Math.abs(start + f - o) < GUARD_MS));
}

/**
 * Where the guard lets a moment of `rank` play, with its pulses at
 * `offsets` from its start, asked for at `want` on the page's clock: the
 * start, or null to drop it. A lower moment it lands inside is cut at
 * that start (the rank cut, on time): the higher one waits only until 60
 * ms after the lower's last pulse already felt. Equal ranks layer in the
 * app; on Android, where one vibrator plays one pattern, the later waits
 * for the earlier's end.
 */
function admit(rank: number, route: Route, offsets: readonly number[], want: number, byPlugin: boolean): number | null {
  const now = clock();
  held = held.filter((h) => lastOf(h) + GUARD_MS > now);
  let start = want;
  let lower: Held[] = [];
  for (let pass = 0; pass < 6; pass++) {
    const hits = held.filter((h) => inside(h, route, start, offsets));
    if (!hits.length) break;
    if (rank === 0 || hits.some((h) => h.rank > rank)) return null;
    let need = start;
    for (const h of hits) {
      if (h.rank < rank) {
        const felt = h.onsets.filter((o) => o < start);
        if (felt.length) need = Math.max(need, Math.max(...felt) + GUARD_MS - offsets[0]);
      } else if (route === "vibrate" || h.route === "vibrate") {
        need = Math.max(need, lastOf(h) + GUARD_MS);
      }
    }
    lower = hits.filter((h) => h.rank < rank);
    if (need === start) break;
    start = need;
  }
  for (const h of lower) {
    if (!inside(h, route, start, offsets)) continue;
    h.cut(start, byPlugin);
    h.onsets = h.onsets.filter((o) => o < start);
    if (!h.onsets.length) held = held.filter((x) => x !== h);
  }
  return start;
}

/* A person's tap or key, for moments that only play under one. */
if (typeof window !== "undefined") {
  const mark = () => {
    lastGesture = clock();
  };
  try {
    window.addEventListener("pointerup", mark, { capture: true, passive: true });
    window.addEventListener("pointermove", (e) => (e.buttons ? mark() : undefined), { capture: true, passive: true });
    window.addEventListener("keydown", mark, { capture: true, passive: true });
  } catch {}
}

export type HapticOptions = {
  /** A star's place (0, 1, 2), a shake's strength: the rendering's step. */
  step?: number;
  /** Plays only if a person's tap or key landed in the last second (a sheet's rise). */
  fromTap?: boolean;
  /** The moment again, this many times, each a guard apart (a stair dragged past three steps). */
  times?: number;
  /**
   * Starts this many ms from now. Through the plugin it is scheduled on
   * the engine's clock at once (`hapticAt` and the glance's runner hand
   * a moment over `NATIVE_LOOKAHEAD_MS` early); elsewhere a timer waits.
   */
  delayMs?: number;
};

const NOOP = () => {};

/** The route this phone plays a rendering on, or null for none. */
function routeFor(env: HapticEnv, r: Rendering): Route | null {
  if (env === "vibrate") return "vibrate";
  if (env !== "native") return null;
  return r.ahap && nativeHapticsReady(patternName(r.ahap.file)) ? "plugin" : "native";
}

/**
 * Whether a moment would go through the plugin now, so a timed caller
 * hands it over ahead (`NATIVE_LOOKAHEAD_MS`), to be scheduled on the
 * engine's clock. Any failure: no.
 */
export function hapticLead(moment: Moment, step?: number): number {
  try {
    if (hapticEnv() !== "native") return 0;
    return routeFor("native", renderingFor(moment, step)) === "plugin" ? NATIVE_LOOKAHEAD_MS : 0;
  } catch {
    return 0;
  }
}

/** The rendering asked for, repeated `times` over, each a guard apart (Android: pulse starts 50 ms apart). */
function repeated(one: Rendering, times: number): Rendering {
  if (times === 1) return one;
  const gap = spanOf(one) + GUARD_MS;
  const pattern = typeof one.vibrate === "number" ? [one.vibrate] : [...one.vibrate];
  const off = Math.max(24, HAPTIC_BUDGET.androidGapMs - pattern.reduce((a, b) => a + b, 0));
  return {
    native: Array.from({ length: times }, (_, i) => one.native.map((s) => ({ ...s, at: s.at + i * gap }))).flat(),
    vibrate: Array.from({ length: times }, () => pattern).flatMap((p, i) => (i === 0 ? p : [off, ...p])),
    safari: one.safari,
  };
}

/**
 * Play a named moment, the way this device can, now or `delayMs` from
 * now. Silent with Haptics off, during a take's playback (a tap's echo
 * aside), on an iPhone's Safari (its tick is drawn by TapTick, not asked
 * for), on a desktop, inside the guard, and on any failure. Returns its
 * cancel: what of it has not played yet stops.
 */
export function haptic(moment: Moment, opts: HapticOptions = {}): () => void {
  try {
    if (!readPrefs().haptics) return NOOP;
    const env = hapticEnv();
    if (env !== "native" && env !== "vibrate") return NOOP;
    const def: MomentDef = MOMENTS[moment];
    if (def.rank > 0 && playingBack()) return NOOP;
    const recent = clock() - lastGesture <= TAP_RECENT_MS;
    if ((opts.fromTap || def.gesture) && !recent) return NOOP;
    const one = renderingFor(moment, opts.step);
    const times = Math.max(1, Math.min(6, Math.round(opts.times ?? 1)));
    const r = repeated(one, times);
    const route = routeFor(env, r);
    if (!route) return NOOP;
    const offsets = onsetsOn(route, r);
    const now = clock();
    const start = admit(def.rank, route, offsets, now + Math.max(0, opts.delayMs ?? 0), route === "plugin");
    if (start === null) return NOOP;
    const wait = Math.max(0, start - now);
    const entry: Held = { rank: def.rank, route, onsets: offsets.map((o) => start + o), from: start, cut: NOOP, stop: NOOP };
    if (route === "plugin") {
      playPattern(patternName(r.ahap!.file), def.rank, wait);
      const end = start + Math.max(...offsets);
      /* A higher pattern cuts it in the plugin itself, at its start; anything else stops the plugin there. */
      entry.cut = (at, byPlugin) => {
        if (byPlugin) return;
        const ms = at - clock();
        if (ms <= 0) stopPatterns();
        else setTimeout(stopPatterns, ms);
      };
      entry.stop = () => {
        if (clock() <= end) stopPatterns();
      };
    } else if (route === "native") {
      const timers = new Map<NativeStep, Timer>();
      for (const s of r.native) {
        const ms = wait + s.at;
        if (ms <= 0) nativeStep(s);
        else
          timers.set(
            s,
            setTimeout(() => {
              timers.delete(s);
              nativeStep(s);
            }, ms)
          );
      }
      entry.cut = (at) => {
        for (const [s, t] of timers) {
          if (start + s.at >= at) {
            clearTimeout(t);
            timers.delete(s);
          }
        }
      };
      entry.stop = () => entry.cut(-Infinity, false);
    } else {
      const pattern = typeof r.vibrate === "number" ? r.vibrate : [...r.vibrate];
      let timer: Timer | null = null;
      if (wait <= 0) vibrate(pattern);
      else
        timer = setTimeout(() => {
          timer = null;
          vibrate(pattern);
        }, wait);
      const lastPulse = start + Math.max(0, ...pulsesOf(r).map(([at]) => at));
      /* A later moment's own call cuts a running pattern; only a call not yet made needs calling off. */
      entry.cut = (at) => {
        if (timer !== null && at <= start) {
          clearTimeout(timer);
          timer = null;
        }
      };
      entry.stop = () => {
        if (timer !== null) {
          clearTimeout(timer);
          timer = null;
          return;
        }
        /* A pulse still to come: silence the pattern; one already playing out is left to end. */
        const t = clock();
        if (t >= start && t < lastPulse) vibrate(0);
      };
    }
    held.push(entry);
    return () => {
      try {
        entry.stop();
        held = held.filter((h) => h !== entry);
      } catch {}
    };
  } catch {
    return NOOP;
  }
}

/**
 * A moment `ms` from now; returns its cancel. Through the plugin it is
 * handed over `NATIVE_LOOKAHEAD_MS` early and scheduled on the engine's
 * clock, so its pulse lands on its frame rather than a bridge hop late.
 */
export function hapticAt(moment: Moment, ms: number, opts: HapticOptions = {}): () => void {
  if (ms <= 0) return haptic(moment, opts);
  const lead = Math.min(ms, hapticLead(moment, opts.step));
  const due = clock() + ms;
  let cancel: () => void = NOOP;
  const off = hapticLater(() => {
    cancel = haptic(moment, { ...opts, delayMs: Math.max(0, due - clock()) });
  }, ms - lead);
  return () => {
    off();
    cancel();
  };
}

/* Moments laid on a clock and not yet handed over: `stopHaptics` calls them off. */
const waiting = new Set<() => void>();

/**
 * A timer for a moment still to come (`hapticAt`, the screen's
 * HapticRunner), which `stopHaptics` calls off with everything playing,
 * so Record's press leaves nothing waiting to land on the take. Returns
 * its cancel.
 */
export function hapticLater(fn: () => void, ms: number): () => void {
  const off = () => {
    clearTimeout(t);
    waiting.delete(off);
  };
  const t = setTimeout(() => {
    waiting.delete(off);
    fn();
  }, ms);
  waiting.add(off);
  return off;
}

/* ------------------------------------------------------------------ */
/* The app's engine, and the mic                                       */
/* ------------------------------------------------------------------ */

/**
 * Start the app's haptic engine now (Stop's press, WP5): the record
 * session or the engine's idle shutdown can have stopped it, and a cold
 * start makes the first star late or lost. Also brings in the old app's
 * plugin. Nothing outside the app.
 */
export function warmHaptics(): void {
  try {
    if (hapticEnv() !== "native" || !readPrefs().haptics) return;
    void loadNative();
    loadNativeHaptics();
    warmPatterns();
  } catch {}
}

/**
 * Build the players for the moments a screen is about to play (the
 * glance on its mount, the streak's moment as it opens), every step
 * included. Nothing outside the app, or with Haptics off.
 */
export function preloadHaptics(names: readonly Moment[]): void {
  try {
    if (hapticEnv() !== "native" || !readPrefs().haptics) return;
    loadNativeHaptics();
    preloadPatterns(ahapNamesFor(names));
  } catch {}
}

/**
 * Every moment playing or waiting, off now (`silenceAll` on Record's
 * press, a route change, the page hidden; Continue and Back mid-moment).
 * A tap's echo already felt is left alone: Record's own press is felt
 * before the mic opens, and the take's start still waits out its guard.
 */
export function stopHaptics(): void {
  try {
    for (const off of [...waiting]) off();
    for (const h of held) if (h.rank > 0) h.stop();
    held = held.filter((h) => h.rank === 0);
    stopPatterns();
  } catch {}
}

/* ------------------------------------------------------------------ */
/* Tests only                                                          */
/* ------------------------------------------------------------------ */

/**
 * Tests only: forget the device and the guard, and optionally stand
 * something in for the plugin's import (`load`, resolved with the module
 * as the app's import would be).
 */
export function resetHapticsForTests(now?: () => number, load?: Loader): void {
  here = null;
  plugin = null;
  loading = null;
  generation += 1;
  loader = load ?? importPlugin;
  held = [];
  for (const off of [...waiting]) off();
  lastGesture = -Infinity;
  clock = now ?? realNow;
}

/** Tests only: the plugin's import, landed. */
export function nativeLoadedForTests(): Promise<void> {
  return loadNative();
}

/** Tests only: say a tap just landed. */
export function markGestureForTests(): void {
  lastGesture = clock();
}
