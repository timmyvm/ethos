/**
 * Ethos is for 16 and up (#561).
 *
 * The introduction's age question offers "Under 16" beside the bands, a
 * neutral age screen: nothing on it hints which answer gets in. Picking
 * it and tapping Next ends the walk on the stop screen, and this device
 * remembers, so going back and picking an older band does not reopen
 * it, and the sign-up form refuses too (components/AuthForm.tsx). That
 * is the FTC's own advice for an age screen, and the reason the answer
 * is kept on the device rather than only in the walk's state.
 *
 * Nothing about the person is stored on the server: the stop comes
 * before any account, and "Under 16" is never an age band
 * (content/portfolio.ts AGE_BANDS, the onboarding table's check), so
 * it can never reach the database.
 */

export const MIN_AGE = 16;

/** The neutral row on the age question, above the bands. */
export const AGE_FLOOR = { id: "u16", label: `Under ${MIN_AGE}` } as const;

/** The stop screen, in Demos's voice: consoling, never a scolding. */
export const AGE_STOP = {
  title: `Ethos is for ${MIN_AGE} and up`,
  line: `Come back when you're ${MIN_AGE}. I'll save your seat.`,
  /** The one tap: somewhere to read, since there is nothing to do here. */
  action: "About Ethos",
} as const;

const KEY = "ethos.under16";

/** True once this device has answered "Under 16". Storage may be blocked. */
export function readUnderAge(): boolean {
  try {
    return window.localStorage.getItem(KEY) === "1";
  } catch {
    return false;
  }
}

/** Remember the answer, so the walk and the sign-up both stay shut. */
export function markUnderAge(): void {
  try {
    window.localStorage.setItem(KEY, "1");
  } catch {
    /* A blocked store: the walk's own state still stops this visit. */
  }
}
