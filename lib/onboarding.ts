/**
 * The first-session pathway (DECISIONS #133–#134).
 *
 * Two questions live here, both answered from localStorage because both
 * describe this browser, not the account:
 *
 *  - Is this a first visit? A fresh browser gets routed to /welcome; a
 *    returning one never does. "Fresh" is decided by two keys: our own
 *    welcomed flag, and any Supabase session in storage: an existing
 *    device that predates the flag must not be bounced into an intro it
 *    has outgrown.
 *
 *  - Has the ask for a name been made? It shows exactly twice per browser:
 *    after the first recording, and once more when the streak reaches 3, and
 *    the flags are what make that "exactly" true across remounts. What the
 *    first run itself says and does is lib/welcome-steps.ts.
 */

import { phoneStore } from "./store";

export const WELCOMED_KEY = "ethos.welcomed";

/** Supabase-js persists its session under `sb-<project-ref>-auth-token`. */
const SB_SESSION = /^sb-.+-auth-token$/;

type GateMoment = "rep1" | "streak";

const GATE_KEYS: Record<GateMoment, string> = {
  rep1: "ethos.gate.rep1",
  streak: "ethos.gate.streak",
};

/**
 * The streak at which the wall fires its second (and last) time.
 * Duolingo's retention team: "going from a 1 to 2-day streak is a huge
 * jump in retention", decaying until ~7; day 3 is where the stake is
 * big enough to name and the habit is still the thing being decided.
 */
export const GATE_STREAK = 3;

/** Pure core of the first-run check, decided over a key snapshot. */
export function isFirstRun(keys: string[]): boolean {
  if (keys.includes(WELCOMED_KEY)) return false;
  return !keys.some((k) => SB_SESSION.test(k));
}

/** One that will not remember is a first visit each time it is opened, until this page has been through the first run. */
export const firstRun = (): boolean => isFirstRun(phoneStore.keys());

/**
 * Whether the first run opens on its landing: for a walk that has not begun, and
 * nothing else. Not one already finished or already past it (a refresh lands
 * where it was left), and not on a phone that has said it is under 16, whose
 * first run is over (lib/age-gate.ts).
 *
 * `done` is this device's walk, which every sign-in has already merged with the
 * account's onboarding row before it lands here (lib/auth-landing.ts
 * `landAfterAuth`, lib/answers-sync.ts `introFinished`), so an account that
 * finished elsewhere arrives done.
 */
export function landingDue(a: {
  /** Finished, for this device and the account it holds. */
  done: boolean;
  /** The stored step; the landing is step 0. */
  step: number;
  /** This device has answered "Under 16". */
  young: boolean;
}): boolean {
  return !a.done && !a.young && a.step === 0;
}

/**
 * Whether this browser holds an account's session, not a guest's and not
 * none (#497): the landing offers Sign in only to somebody who is not. Read from
 * the stored session itself, before paint, so it is never drawn and then taken
 * away.
 */
export function accountIn(entries: readonly (readonly [string, string | null])[]): boolean {
  return entries.some(([k, v]) => {
    if (!SB_SESSION.test(k) || !v) return false;
    try {
      const s = JSON.parse(v) as { access_token?: unknown; user?: { is_anonymous?: unknown } | null };
      return typeof s.access_token === "string" && !!s.user && s.user.is_anonymous !== true;
    } catch {
      return false;
    }
  });
}

export const storedAccount = (): boolean => accountIn(phoneStore.keys().map((k) => [k, phoneStore.getItem(k)] as const));

export const markWelcomed = (): void => phoneStore.setItem(WELCOMED_KEY, new Date().toISOString());

/**
 * Which showing of the save-progress wall this moment has earned, if
 * any. Pure: the callers own reading the session and the flags.
 *
 * `repCountBefore` is the count captured on mount, BEFORE this recording:
 * null means the fetch never landed, and an unknown count never gets
 * the first-recording wall (a wall shown twice to the wrong person is worse than
 * one shown late). The streak showing keys off the real post-recording
 * streak, so it self-corrects: someone who declined after the first recording and kept
 * going gets the second ask when the stake is three days tall.
 */
export function gateMoment(args: {
  anonymous: boolean;
  repCountBefore: number | null;
  streakNow: number;
  shown: Record<GateMoment, boolean>;
}): GateMoment | null {
  if (!args.anonymous) return null;
  if (args.repCountBefore === 0 && !args.shown.rep1) return "rep1";
  if (args.streakNow >= GATE_STREAK && !args.shown.streak) return "streak";
  return null;
}

export const gatesShown = (): Record<GateMoment, boolean> => ({
  rep1: phoneStore.getItem(GATE_KEYS.rep1) !== null,
  streak: phoneStore.getItem(GATE_KEYS.streak) !== null,
});

export const markGateShown = (moment: GateMoment): void => phoneStore.setItem(GATE_KEYS[moment], new Date().toISOString());
