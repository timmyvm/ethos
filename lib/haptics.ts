/**
 * Ethos's one haptic vocabulary (DECISIONS #571, superseding #449's
 * limits inside the app). Every haptic the app plays is a named moment
 * from the table below, defined once with three renderings:
 *
 *  - native: the iPhone app (Capacitor, `@capacitor/haptics`): the
 *    Taptic Engine's own impacts (light, medium, heavy), notifications
 *    (success, warning, error) and selection ticks, and for a big moment
 *    a timed sequence of them;
 *  - vibrate: anything with the Vibration API (Android's browsers), a
 *    millisecond pattern, the values the old `buzz` calls played;
 *  - safari: an iPhone's Safari has neither, and gets nothing outside a
 *    TapTick: the one tick a native switch plays under a person's own tap
 *    (components/ui/TapTick.tsx, #449). "tick" marks the moments a
 *    TapTick carries there; "none" is silent on that phone.
 *
 * Rules every call lives by:
 *  - the Settings switch (Accessibility, Haptics: `prefs.haptics`) is the
 *    one opt-out, read at every call;
 *  - never two haptics within 60 ms (`GUARD_MS`, counted from the last
 *    pulse of the one before, on the rendering this device played: the
 *    native steps in the app, the pattern on Android, held to a long
 *    pulse's end so a vibration is never cut off): a moment that comes inside the guard is
 *    dropped, unless it outranks the one before (a recording starting
 *    over the tap that asked for it), which waits out the guard instead;
 *  - a phone with no Taptic Engine (an iPad) is respected silently: every
 *    native call is caught, and Settings does not offer the row there;
 *  - the native module is imported on first use, so a browser downloads
 *    nothing for it;
 *  - not on scroll, not on a render, and not on a screen nobody acted on
 *    unless it is the moment they are watching (`fromTap` holds a
 *    sheet's rise to one that a tap or a key just asked for).
 *
 * Haptics confirm what the eye sees (Apple's HIG): each lands on the
 * frame its visual lands on, and with the sound it belongs to (#505;
 * the glance's are worked out from its sound cues, `glanceHaptics`).
 *
 * The moments (also docs/haptics.md; `lib/haptics.test.ts` holds both):
 *
 * | moment        | where                                                       | native                                  | vibrate (ms)         |
 * |---------------|-------------------------------------------------------------|-----------------------------------------|----------------------|
 * | tap           | a control that does something (spins, Shop, picture, Hostile) | impact light                          | 6                    |
 * | primary       | the screen's filled tap (Record, Continue, Remind me, Next) | impact medium                           | 8                    |
 * | toggle        | Settings' switches, the Shop's wear                         | selection                               | 12                   |
 * | select        | a segmented control (the Log switch), a tab bar, a picture row | selection                            | 6                    |
 * | sheetOpen     | a sheet rising under the tap that asked for it              | impact light                            | 8                    |
 * | sheetSnap     | a sheet let go after a drag, or closed from its scrim       | impact light                            | 6                    |
 * | swipeLand     | a tab swipe landing on its neighbour                        | selection                               | 6                    |
 * | detent        | the tab bar's well or the price stair passing a step        | selection                               | 6                    |
 * | longPress     | the room's door hold filling                                | impact heavy                            | 12                   |
 * | countdownTick | the last three seconds of think time and the boss's reading | impact light                            | 6                    |
 * | recordStart   | the take starts: the mic is open and the clock runs         | impact heavy                            | 30                   |
 * | recordStop    | Stop claims the take                                        | impact medium, light at 100             | 20, 40, 20           |
 * | spin          | a reel starts (Today's topic, the boss wheel)               | impact medium                           | 20                   |
 * | reelTick      | each candidate taking the reel's window                     | selection                               | 6                    |
 * | reelLand      | the reel's stop                                             | impact medium                           | 10, 30, 10           |
 * | cutIn         | Hostile Q&A's next question arrives                         | impact heavy, light at 90               | 10, 30, 10           |
 * | lineCross     | the glance's count passes your line (#537)                  | selection                               | 6                    |
 * | starLand      | each star on the glance, as its ding plays                  | impact light / medium / heavy           | 10 / 14 / 18         |
 * | scoreSettle   | a number landing: a starless glance, a verdict row, a ring  | impact light                            | 14                   |
 * | nearMiss      | the glance's count stopping 1 to 3 under your line          | impact light                            | 6, 30, 6             |
 * | coinsPaid     | the payout on three stars                                   | impact light at 0, 70, 140              | 8, 40, 8, 40, 8      |
 * | roundWon      | a round won, a swap proved, a first, a claim held           | notification success                    | 12, 40, 18           |
 * | newBest       | a personal best on the glance                               | notification success, light at 150      | 12, 40, 24           |
 * | lessonDone    | a lesson's last practice                                    | notification success, heavy at 160      | 12, 40, 18, 40, 24   |
 * | levelUp       | a level reached, the week's boss scored                     | heavy, heavy at 110, success at 240     | 20, 40, 20, 40, 40   |
 * | ringClose     | a ring closing                                              | notification success                    | 12, 40, 18           |
 * | streakFlame   | the streak's flame lighting                                 | impact heavy                            | 20                   |
 * | weekFill      | the streak's count rolling and today's day filling          | notification success                    | 30                   |
 * | comeback      | a glance after a break, when no bigger moment owns it       | impact medium, light at 120             | 14, 60, 14           |
 * | hop           | the Paw landing on its step (the price ladder)              | impact medium                           | 8, 40, 8             |
 * | purchaseDone  | the Shop's buy landing                                      | notification success                    | 20, 40, 20           |
 * | saved         | a thing asked for is kept: the reminder's hour saved        | notification success                    | 12, 40, 12           |
 * | error         | a failure after an act: mic blocked, a take refused, a buy  | notification error                      | 30, 40, 30, 40, 30   |
 * | warning       | a take kept but not scored (offline, too short)             | notification warning                    | 20, 60, 20           |
 * | pactShake     | each shake (or hold step) of the pact                       | impact light / medium / heavy           | 18                   |
 * | pactKept      | the pact's promise                                          | notification success, heavy at 150      | 30, 50, 90           |
 *
 * Silent on purpose: scroll, the recorder's cut-ins while the mic is hot
 * (a phone's motor in the silence Demos asks for is a sound the
 * envelope hears as yours, F1), a sheet or a screen that opens by
 * itself, a count's every step, and anything on a screen nobody touched.
 */

import { isNativeApp } from "./native";
import { readPrefs } from "./prefs";

/* ------------------------------------------------------------------ */
/* The vocabulary                                                      */
/* ------------------------------------------------------------------ */

export type Impact = "light" | "medium" | "heavy";
export type Notice = "success" | "warning" | "error";

/** One pulse of a native rendering, `at` ms from the moment's start. */
export type NativeStep =
  | { at: number; impact: Impact }
  | { at: number; notification: Notice }
  | { at: number; selection: true };

export type Rendering = {
  /** The iPhone app's Taptic Engine, through Capacitor's Haptics. */
  native: readonly NativeStep[];
  /** The Vibration API's pattern: on, off, on, in ms. */
  vibrate: number | readonly number[];
  /** An iPhone's Safari: the tick under a TapTick, or nothing. */
  safari: "tick" | "none";
};

export type MomentDef = Rendering & {
  /** Where it plays, for the table. */
  where: string;
  /**
   * For the 60 ms guard: 0 a tap's echo, 1 a moment, 2 an outcome. A
   * moment inside the guard waits it out only if it outranks the last.
   */
  rank: 0 | 1 | 2;
  /** Escalating renderings by step (star 1, 2, 3; the pact's shakes): step 0 is the moment's own. */
  steps?: readonly Pick<Rendering, "native" | "vibrate">[];
};

const at0 = (impact: Impact): NativeStep[] => [{ at: 0, impact }];
const notice = (notification: Notice): NativeStep[] => [{ at: 0, notification }];
const SELECTION: NativeStep[] = [{ at: 0, selection: true }];

export const MOMENTS = {
  tap: { where: "a control that does something", native: at0("light"), vibrate: 6, safari: "tick", rank: 0 },
  primary: { where: "the screen's filled tap", native: at0("medium"), vibrate: 8, safari: "tick", rank: 0 },
  toggle: { where: "Settings' switches, the Shop's wear", native: SELECTION, vibrate: 12, safari: "tick", rank: 0 },
  select: { where: "a segmented control, a tab bar tap, a picture row", native: SELECTION, vibrate: 6, safari: "tick", rank: 0 },
  sheetOpen: { where: "a sheet rising under the tap that asked for it", native: at0("light"), vibrate: 8, safari: "none", rank: 0 },
  sheetSnap: { where: "a sheet let go after a drag, or closed from its scrim", native: at0("light"), vibrate: 6, safari: "none", rank: 0 },
  swipeLand: { where: "a tab swipe landing on its neighbour", native: SELECTION, vibrate: 6, safari: "none", rank: 0 },
  detent: { where: "the tab bar's well or the price stair passing a step", native: SELECTION, vibrate: 6, safari: "none", rank: 0 },
  longPress: { where: "the room's door hold filling", native: at0("heavy"), vibrate: 12, safari: "none", rank: 1 },
  countdownTick: { where: "the last three seconds of think time and the boss's reading", native: at0("light"), vibrate: 6, safari: "none", rank: 0 },
  recordStart: { where: "the take starts", native: at0("heavy"), vibrate: 30, safari: "none", rank: 1 },
  recordStop: {
    where: "Stop claims the take",
    native: [
      { at: 0, impact: "medium" },
      { at: 100, impact: "light" },
    ],
    vibrate: [20, 40, 20],
    safari: "tick",
    rank: 1,
  },
  spin: { where: "a reel starts", native: at0("medium"), vibrate: 20, safari: "tick", rank: 0 },
  reelTick: { where: "each candidate taking the reel's window", native: SELECTION, vibrate: 6, safari: "none", rank: 0 },
  reelLand: { where: "the reel's stop", native: at0("medium"), vibrate: [10, 30, 10], safari: "none", rank: 1 },
  cutIn: {
    where: "Hostile Q&A's next question arrives",
    native: [
      { at: 0, impact: "heavy" },
      { at: 90, impact: "light" },
    ],
    vibrate: [10, 30, 10],
    safari: "none",
    rank: 1,
  },
  lineCross: { where: "the glance's count passes your line", native: SELECTION, vibrate: 6, safari: "none", rank: 0 },
  starLand: {
    where: "each star on the glance",
    native: at0("light"),
    vibrate: 10,
    safari: "none",
    rank: 1,
    steps: [
      { native: at0("light"), vibrate: 10 },
      { native: at0("medium"), vibrate: 14 },
      { native: at0("heavy"), vibrate: 18 },
    ],
  },
  scoreSettle: { where: "a number landing where it stops", native: at0("light"), vibrate: 14, safari: "none", rank: 0 },
  nearMiss: { where: "the glance's count stopping 1 to 3 under your line", native: at0("light"), vibrate: [6, 30, 6], safari: "none", rank: 0 },
  coinsPaid: {
    where: "the payout on three stars",
    native: [
      { at: 0, impact: "light" },
      { at: 70, impact: "light" },
      { at: 140, impact: "light" },
    ],
    vibrate: [8, 40, 8, 40, 8],
    safari: "none",
    rank: 1,
  },
  roundWon: { where: "a round won, a swap proved, a first, a claim held", native: notice("success"), vibrate: [12, 40, 18], safari: "none", rank: 2 },
  newBest: {
    where: "a personal best on the glance",
    native: [
      { at: 0, notification: "success" },
      { at: 150, impact: "light" },
    ],
    vibrate: [12, 40, 24],
    safari: "none",
    rank: 2,
  },
  lessonDone: {
    where: "a lesson's last practice",
    native: [
      { at: 0, notification: "success" },
      { at: 160, impact: "heavy" },
    ],
    vibrate: [12, 40, 18, 40, 24],
    safari: "none",
    rank: 2,
  },
  levelUp: {
    where: "a level reached, the week's boss scored",
    native: [
      { at: 0, impact: "heavy" },
      { at: 110, impact: "heavy" },
      { at: 240, notification: "success" },
    ],
    vibrate: [20, 40, 20, 40, 40],
    safari: "none",
    rank: 2,
  },
  ringClose: { where: "a ring closing", native: notice("success"), vibrate: [12, 40, 18], safari: "none", rank: 2 },
  streakFlame: { where: "the streak's flame lighting", native: at0("heavy"), vibrate: 20, safari: "none", rank: 1 },
  weekFill: { where: "the streak's count rolling and today's day filling", native: notice("success"), vibrate: 30, safari: "none", rank: 2 },
  comeback: {
    where: "a glance after a break, when no bigger moment owns it",
    native: [
      { at: 0, impact: "medium" },
      { at: 120, impact: "light" },
    ],
    vibrate: [14, 60, 14],
    safari: "none",
    rank: 1,
  },
  hop: { where: "the Paw landing on its step", native: at0("medium"), vibrate: [8, 40, 8], safari: "none", rank: 1 },
  purchaseDone: { where: "the Shop's buy landing", native: notice("success"), vibrate: [20, 40, 20], safari: "none", rank: 2 },
  saved: { where: "a thing asked for is kept: the reminder's hour saved", native: notice("success"), vibrate: [12, 40, 12], safari: "none", rank: 2 },
  error: { where: "a failure after an act", native: notice("error"), vibrate: [30, 40, 30, 40, 30], safari: "none", rank: 2 },
  warning: { where: "a take kept but not scored", native: notice("warning"), vibrate: [20, 60, 20], safari: "none", rank: 2 },
  pactShake: {
    where: "each shake of the pact",
    native: at0("light"),
    vibrate: 18,
    safari: "none",
    rank: 1,
    steps: [
      { native: at0("light"), vibrate: 18 },
      { native: at0("medium"), vibrate: 18 },
      { native: at0("heavy"), vibrate: 18 },
    ],
  },
  pactKept: {
    where: "the pact's promise",
    native: [
      { at: 0, notification: "success" },
      { at: 150, impact: "heavy" },
    ],
    vibrate: [30, 50, 90],
    safari: "none",
    rank: 2,
  },
} as const satisfies Record<string, MomentDef>;

export type Moment = keyof typeof MOMENTS;
export const MOMENT_NAMES = Object.keys(MOMENTS) as Moment[];

/** A moment's rendering at a step (a star's place, a shake's strength). */
export function renderingFor(moment: Moment, step = 0): Rendering & { rank: 0 | 1 | 2 } {
  const def: MomentDef = MOMENTS[moment];
  const steps = def.steps;
  const s = steps && steps.length ? steps[Math.max(0, Math.min(steps.length - 1, Math.round(step)))] : null;
  return { native: s?.native ?? def.native, vibrate: s?.vibrate ?? def.vibrate, safari: def.safari, rank: def.rank };
}

/** The last pulse of a native rendering, ms from its start. */
export function spanOf(r: Pick<Rendering, "native">): number {
  return Math.max(0, ...r.native.map((s) => s.at));
}

/**
 * The last pulse of a vibration pattern (on, off, on), ms from its
 * start, held late enough that the guard runs to the pattern's end: a
 * second `navigator.vibrate` cancels whatever of the first is left, so
 * a pulse longer than the guard (the pact's 90) is never cut off.
 */
export function vibrateSpanOf(r: Pick<Rendering, "vibrate">): number {
  const p = typeof r.vibrate === "number" ? [r.vibrate] : [...r.vibrate];
  let at = 0;
  let lastOn = 0;
  let end = 0;
  p.forEach((ms, i) => {
    if (i % 2 === 0 && ms > 0) {
      lastOn = at;
      end = at + ms;
    }
    at += Math.max(0, ms);
  });
  return Math.max(lastOn, end - GUARD_MS);
}

/** The span the guard counts from, on the rendering this device plays (the review of #571). */
export function spanOn(env: "native" | "vibrate", r: Rendering): number {
  return env === "vibrate" ? vibrateSpanOf(r) : spanOf(r);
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
  if (here === "native") void loadNative();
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

function playNative(r: Rendering): void {
  for (const s of r.native) {
    const go = () => {
      /* Loaded (the usual case: `hapticEnv` starts the import on its first
         answer), the pulse leaves in this same task, on its frame. */
      if (plugin) pulse(plugin, s);
      else
        void loadNative().then(() => {
          if (plugin) pulse(plugin, s);
        });
    };
    if (s.at > 0) setTimeout(go, s.at);
    else go();
  }
}

function playVibrate(r: Rendering): void {
  try {
    const pattern = typeof r.vibrate === "number" ? r.vibrate : [...r.vibrate];
    navigator.vibrate?.(pattern);
  } catch {}
}

/** The guard: never two haptics within this many ms. */
export const GUARD_MS = 60;
/** How recent a tap or key must be for `fromTap`. */
export const TAP_RECENT_MS = 1000;

const realNow = () => (typeof performance !== "undefined" ? performance.now() : Date.now());
let clock: () => number = realNow;
/** The last pulse played or promised, and its rank. */
let last = { at: -Infinity, rank: 0 as number };
let lastGesture = -Infinity;

/**
 * Where the guard lets a moment of `rank` with `span` ms of pulses play:
 * ms from now, or null to drop it.
 */
function admit(rank: number, span: number): number | null {
  const now = clock();
  if (now - last.at >= GUARD_MS) {
    last = { at: now + span, rank };
    return 0;
  }
  if (rank > last.rank) {
    const start = last.at + GUARD_MS;
    last = { at: start + span, rank };
    return start - now;
  }
  return null;
}

/* A person's tap or key, for moments that only play under one. */
if (typeof window !== "undefined") {
  const mark = () => {
    lastGesture = clock();
  };
  try {
    window.addEventListener("pointerup", mark, { capture: true, passive: true });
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
};

/**
 * Play a named moment now, the way this device can. Silent with Haptics
 * off, on an iPhone's Safari (its tick is drawn by TapTick, not asked
 * for), on a desktop, inside the guard, and on any failure.
 */
export function haptic(moment: Moment, opts: HapticOptions = {}): void {
  try {
    if (!readPrefs().haptics) return;
    const env = hapticEnv();
    if (env !== "native" && env !== "vibrate") return;
    if (opts.fromTap && clock() - lastGesture > TAP_RECENT_MS) return;
    const one = renderingFor(moment, opts.step);
    const times = Math.max(1, Math.min(6, Math.round(opts.times ?? 1)));
    const r: Rendering =
      times === 1
        ? one
        : {
            native: Array.from({ length: times }, (_, i) => one.native.map((s) => ({ ...s, at: s.at + i * (spanOf(one) + GUARD_MS) }))).flat(),
            vibrate: Array.from({ length: times }, () => (typeof one.vibrate === "number" ? [one.vibrate] : [...one.vibrate]))
              .flatMap((p, i) => (i === 0 ? p : [24, ...p])),
            safari: one.safari,
          };
    const wait = admit(one.rank, spanOn(env, r));
    if (wait === null) return;
    const play = () => (env === "native" ? playNative(r) : playVibrate(r));
    if (wait > 0) setTimeout(play, wait);
    else play();
  } catch {}
}

/** A moment `ms` from now; returns its cancel. */
export function hapticAt(moment: Moment, ms: number, opts: HapticOptions = {}): () => void {
  if (ms <= 0) {
    haptic(moment, opts);
    return () => {};
  }
  const t = setTimeout(() => haptic(moment, opts), ms);
  return () => clearTimeout(t);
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
  last = { at: -Infinity, rank: 0 };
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
