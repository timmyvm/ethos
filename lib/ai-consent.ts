/**
 * The yes to the two AI services that score a recording (plan C4, C11;
 * App Review 5.1.2(i)).
 *
 * To score a recording Ethos sends its audio to OpenAI, which turns it
 * into words (lib/transcribe.ts), and the words with the numbers to
 * Anthropic, which writes the feedback (lib/coach.ts). Before the first
 * of those leaves the phone, the person says yes once, and the account
 * keeps it: one versioned record in the account's `user_metadata`,
 * `{ ai_consent: { v, at } }`, the same place `password_set` lives
 * (lib/account-settings.ts). The version rises when a processor changes
 * (whisper-1's replacement), and an account on an older version is asked
 * again. The scoring routes refuse a take without the current version.
 *
 * This is the contract, ahead of the code (Wave 0): `ensureAiConsent()`
 * answers true at once, so nothing waits and nothing is asked yet. P2a
 * fills it in: the sheet after Stop (never before iOS's mic prompt), its
 * Agree and Not now, and the server's 428.
 */

/** The consent's version. Raise it, and Privacy, in the same commit as a processor changes. */
export const AI_CONSENT_VERSION = 1;

/** Where the record lives in `user_metadata`. */
export const AI_CONSENT_KEY = "ai_consent";

/** The record Agree stores. `at` is when, as an ISO time. */
export interface AiConsentRecord {
  v: number;
  at: string;
}

/** Who gets what, in the order a recording reaches them (Privacy names the same two). */
export const AI_PROCESSORS = [
  {
    name: "OpenAI",
    does: "speech to words",
    line: "OpenAI turns your voice into words.",
  },
  {
    name: "Anthropic",
    does: "feedback",
    line: "Anthropic writes Demos's feedback from those words and your numbers.",
  },
] as const;

/** Where the yes is asked, which names the sheet: the recorder, or a round's first question. */
export type AiConsentPlace = "recorder" | "hostile" | "say" | "upload";

/**
 * Whether an account's metadata holds a yes to the current version. Pure,
 * so the page and the server read it the same way (the server from the
 * token's verified claims). Anything else, a missing record, an older or
 * newer version, a malformed one, is no.
 */
export function hasAiConsent(meta: unknown): boolean {
  if (!meta || typeof meta !== "object") return false;
  const record = (meta as Record<string, unknown>)[AI_CONSENT_KEY];
  if (!record || typeof record !== "object") return false;
  return (record as Partial<AiConsentRecord>).v === AI_CONSENT_VERSION;
}

/**
 * Before a take leaves the phone: true once the account has said yes to
 * the current version (asking now if it has not), false on Not now, when
 * nothing is sent and the take stays on the phone.
 */
export async function ensureAiConsent(where?: AiConsentPlace): Promise<boolean> {
  return true;
}
