/**
 * Ethos is for 16 and up (#561).
 *
 * The first run's age question offers "Under 16" after the bands, a
 * neutral age screen: nothing on it hints which answer gets in, he
 * answers every one of them and the key reads every one of them back, and
 * there is no way past it without one. Picking it and pressing the key
 * ends the walk on the stop screen, and this device remembers, so going
 * back and picking an older band does not reopen it, the sign-up form
 * refuses too (components/AuthForm.tsx), and so does every screen that
 * could record (lib/account-gate.ts). That is the FTC's own advice for
 * an age screen, and the reason the answer is kept on the device rather
 * than only in the walk's state.
 *
 * It is asked before the first recording, which since December comes
 * before the account, so this is the only thing between somebody under
 * 16 and the microphone. Nothing about them is stored on the server, and
 * what they had already answered goes from the phone with it
 * (lib/answers.ts `forgetWalk`). "Under 16" is never an age band
 * (content/portfolio.ts AGE_BANDS, the onboarding table's check), so it
 * can never reach the database.
 */

import { phoneStore } from "./store";

export const MIN_AGE = 16;

/** The neutral row on the age question, under the bands, with a space before it: it was the first, where a thumb lands, and one slip shut the phone for good. */
export const AGE_FLOOR = { id: "u16", label: `Under ${MIN_AGE}` } as const;

/**
 * The bands, every one of them 16 and over (content/portfolio.ts AGE_BANDS,
 * held equal by lib/age-gate.test.ts). Spelt here because the account gate asks
 * on every page, and must not carry the whole answers table to do it.
 */
const OF_AGE: readonly unknown[] = ["u18", "18_24", "25_34", "35_plus"];
/** An age was given, and it is 16 or over. */
export const isOfAge = (band: unknown): boolean => OF_AGE.includes(band);

/** The stop screen, in Demos's voice: consoling, never a scolding. */
export const AGE_STOP = {
  title: `Ethos is for ${MIN_AGE} and up`,
  /* it is a hair too wide for a line of its own on any phone, so it is told where to turn */
  line: `Come back\u00a0when you’re\u00a0${MIN_AGE}. I’ll save your seat.`,
  /** The phone does not open again by itself, so somebody who slipped is told who can help. */
  slip: "Pressed the wrong one? Write to",
  write: "hello@speakethos.com",
  action: "Write to me",
} as const;

/** This device has answered "Under 16". The head script reads it before paint (lib/walk-boot.ts). */
export const UNDER_AGE_KEY = "ethos.under16";

/** True once this device has answered "Under 16". */
export const readUnderAge = (): boolean => phoneStore.getItem(UNDER_AGE_KEY) === "1";

/** On DELETE /api/account when it is the stop that asks (lib/age-stop.ts), and not the person. */
export const ONLY_IF_NEW = "x-ethos-only-if-new";
/** And where a guest's own session is what asks, for what they left on a phone (lib/bring.ts `letGo`): they may have made an account since, and nobody asked for that to go. */
export const ONLY_IF_GUEST = "x-ethos-only-if-guest";

/** Remember the answer, so the walk, the sign-up and the recorder all stay shut. */
export const markUnderAge = (): void => phoneStore.setItem(UNDER_AGE_KEY, "1");
