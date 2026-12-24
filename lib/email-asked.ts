/**
 * That a guest has given an email and a letter is on its way (lib/auth.ts
 * createAccount): whose, and to which address.
 *
 * The session knows the address too (`new_email`), but not when the auth
 * server's answer timed out, though the letter usually goes anyway, and not once
 * it has ended, which is what picking a password somewhere else does to it. So
 * the phone keeps it: the account gate leaves them be while they wait
 * (lib/account-gate.ts), lib/email-news.ts finds out what came of it, and a
 * sign-in opens with the address already in it.
 */
import { phoneStore } from "./store";

export interface EmailAsked {
  user: string;
  email: string;
  at: number;
  /** its password has been asked for on this phone, and they went on without it: not again */
  told?: true;
}

export const EMAIL_ASKED_KEY = "ethos.email-asked";
/** A day. A link lasts an hour, but a letter can be slow and a phone put down. */
export const EMAIL_ASKED_MS = 24 * 60 * 60_000;

function parse(raw: string | null, now: number): EmailAsked | null {
  try {
    const p = JSON.parse(raw ?? "null") as Partial<EmailAsked> | null;
    if (typeof p?.user !== "string" || typeof p.at !== "number") return null;
    if (now - p.at >= EMAIL_ASKED_MS || p.at > now + 60_000) return null;
    return { user: p.user, email: typeof p.email === "string" ? p.email : "", at: p.at, ...(p.told ? { told: true } : {}) };
  } catch {
    return null;
  }
}

export const emailAsked = (now = Date.now()): EmailAsked | null => parse(phoneStore.getItem(EMAIL_ASKED_KEY), now);
export const emailAskedFor = (raw: string | null, userId: string, now = Date.now()): boolean => parse(raw, now)?.user === userId;
export const rememberEmailAsked = (user: string, email: string, now = Date.now()): void => phoneStore.setItem(EMAIL_ASKED_KEY, JSON.stringify({ user, email, at: now }));
export const forgetEmailAsked = (): void => phoneStore.removeItem(EMAIL_ASKED_KEY);

export function markEmailTold(now = Date.now()): void {
  const asked = emailAsked(now);
  if (asked) phoneStore.setItem(EMAIL_ASKED_KEY, JSON.stringify({ ...asked, told: true }));
}
