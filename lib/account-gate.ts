/**
 * Who may be here without an account.
 *
 * The first recording comes before the account (docs/duo/plan.md, decision 6):
 * somebody finishes the first run, talks, and sees what they said measured, and
 * is asked to put their name on it after that.
 *
 * So a person with no account is let through while nothing of theirs has been
 * scored, and only once they have finished the walk and given an age of 16 or
 * over on a phone that never heard "Under 16" (lib/age-gate.ts). After that:
 *
 *  - the next recording needs an account;
 *  - "Later" on the ask is allowed once, and lets them look at what they have
 *    made: the tabs, Settings, a stored recording. Nothing that records;
 *  - what they said is seen before they are asked: a first recording that was sent without
 *    them (no signal, a yes that came later) has its show, and the ask is at the end of it
 *    (lib/late-show.ts; `gateTo`, which knows the whole address).
 *
 * On a phone that has heard "Under 16" an account is not enough either: anybody
 * can make one. It goes on only if it has given an age of 16 or over itself, or
 * has recordings, so a parent's still works there (`grown`).
 *
 * A phone that has held an account is not a stranger's: it is asked to sign in,
 * as it always was, or somebody who signed out would find an empty record where
 * theirs had been.
 *
 * Open to anybody: the first run, every screen signing in needs, the tester's
 * code, and the pages a person reads before deciding.
 */

import { isOfAge, readUnderAge } from "./age-gate";
import { EMAIL_ASKED_KEY, emailAskedFor } from "./email-asked";
import { withTimeout } from "./load";
import { phoneAccount } from "./phone-session";
import { phoneStore } from "./store";
import { isLateShow } from "./late-show";
import { readSpokeHint } from "./spoke-hint";
import { supabaseBrowser } from "./supabase-browser";
import { STORED_RECORDING } from "./tabs";
import { authHref } from "./use-paywall-return";

const OPEN_PREFIXES = ["/welcome", "/signup", "/signin", "/auth", "/tester", "/about", "/privacy", "/terms"];

/** What somebody who said Later can look at. Everything not named here can record, or might one day, so it asks. */
const LOOKS = ["/", "/history", "/games", "/you", "/shop", "/lessons", "/path", "/settings", "/interview"];

/** The first run. It goes on where it was left. */
export const FIRST_RUN = "/welcome";
/** "Put your name on it", as a page (app/welcome/name): what a second recording, or an app opened again, comes to. */
export const NAME_PAGE = "/welcome/name";

/**
 * Where Sign out lands. A signed-out device that has been through the
 * introduction is sent to sign up from Today, and an account holder
 * leaving theirs was landing on "Create your account".
 */
export const SIGNED_OUT_HOME = "/signin";

interface AccountState {
  /** A session exists, guest or account. */
  signedIn: boolean;
  /** The session is a guest's (Supabase anonymous). */
  anonymous: boolean;
  /** A guest who asked for an email account and has a confirmation link on its way. */
  pendingEmail: boolean;
}

/** What this phone knows of whoever is on it. */
export interface Guest {
  /** It has heard "Under 16". */
  young: boolean;
  /** And the account on it may go on all the same. Where that is not known yet it may look, and not record. */
  grown?: boolean | null;
  /** The walk is finished, and an age of 16 or over was given. */
  ready: boolean;
  /** Something of theirs has been scored. */
  scored: boolean;
  /** They were asked for their name after it, and said Later. */
  later: boolean;
  /** An account has been here. */
  known: boolean;
}
/** Nothing known, so nothing is let through. */
export const STRANGER: Guest = { young: false, ready: false, scored: false, later: false, known: false };

const under = (path: string, base: string) => path === base || path.startsWith(`${base}/`) || path.startsWith(`${base}?`);
export const openWithoutAccount = (path: string): boolean => OPEN_PREFIXES.some((p) => under(path, p));
/** A page to look at: nothing on it makes a recording (the practice interview listens, and keeps and sends nothing). */
export const onlyLooks = (path: string): boolean => LOOKS.some((p) => (p === "/" ? path === "/" || path.startsWith("/?") : under(path, p))) || STORED_RECORDING.test(path.split(/[?#]/)[0]);

/**
 * Whether this screen needs an account first. A fresh device is not asked
 * here: it goes through the first run instead (`introFirst`).
 */
export function needsAccount(state: AccountState, path: string, fresh: boolean, guest: Guest = STRANGER): boolean {
  if (fresh || openWithoutAccount(path)) return false;
  const account = state.signedIn && !state.anonymous;
  if (guest.young) return !(account && (guest.grown ?? onlyLooks(path)));
  if (account) return false;
  // The email is on its way: the account exists once they open the link.
  if (state.anonymous && state.pendingEmail) return false;
  if (guest.known || !guest.ready) return true;
  if (!guest.scored) return false;
  return !(guest.later && onlyLooks(path));
}

/**
 * Whether a fresh device is sent to the introduction from this screen:
 * from any of them, so a shared link to /rep or /history cannot be recorded
 * on without it.
 */
export function introFirst(path: string, fresh: boolean): boolean {
  return fresh && !openWithoutAccount(path);
}

/**
 * Where the gate sends somebody from `here`, or null to leave them be.
 *
 *  - not finished the first run: back into it, where they left it;
 *  - "Under 16" was said here: the page that says so. For an account that is the
 *    first run's own, since it has nothing to sign up to;
 *  - spoken once, and wanting to again: their record, with "by" a blank. Not
 *    with no network (`online`): nobody could sign it, and Today has just said
 *    to talk anyway, so what they record is kept here and the next open asks. Nor
 *    to somebody who is only looking, after the support line (`resting`);
 *  - signed out of an account this phone has held: sign in, and back here after;
 *  - anybody else: sign up, and back here after.
 */
export function gateTo(state: AccountState, here: string, fresh: boolean, guest: Guest = STRANGER, online = true, resting = false): string | null {
  const path = here.split(/[?#]/)[0] || "/";
  if (introFirst(path, fresh)) return FIRST_RUN;
  if (state.anonymous && !guest.young && !guest.known && isLateShow(here)) return null;
  if (!needsAccount(state, path, fresh, guest)) return null;
  if (guest.young) return state.signedIn && !state.anonymous ? FIRST_RUN : authHref("signup", here);
  if (!guest.known) {
    if (!guest.ready && !guest.scored) return FIRST_RUN;
    if (guest.scored && state.anonymous) return online && !(resting && onlyLooks(path)) ? authHref("signup", here).replace(/^\/signup/, NAME_PAGE) : null;
  }
  return authHref(guest.known && !state.signedIn ? "signin" : "signup", here);
}

/* ------------------------------------------------ the pages that send somebody on by themselves */

/**
 * Whether "Put your name on it" has nobody to ask, and why: there is an account, or no
 * session at all ("account"), or nothing of theirs is on the record ("record"). Null for
 * those it is for. `onRecord` is null until the recordings have been read.
 *
 * The rows decide, and never the mark this phone keeps: whoever is sent on for having
 * nothing here has the mark taken off them (`forgetScored`). Going by it alone, the gate
 * sent somebody who had deleted their recording here, and this page sent them back, several
 * times a second and for ever.
 */
export function nothingToSign(state: AccountState | null, onRecord: number | null): "account" | "record" | null {
  if (state && (!state.signedIn || !state.anonymous)) return "account";
  return state && onRecord === 0 ? "record" : null;
}

/** Whether the first run is over for somebody and has nothing for them: they are on Today. Never where it has stopped. */
export const walkedAlready = (w: { young: boolean; done: boolean; /** an account is on this phone */ account: boolean; scored: boolean }): boolean => !w.young && w.done && (w.account || w.scored);

/**
 * Where a signing-in page's way back goes, and it always goes somewhere. Null is
 * the page under it in this phone's history, where the gate would let this person
 * stay on it. Otherwise it is wherever the gate itself would have them for what
 * they were after (`next`): their first recording with a blank for a name, or the
 * first run. An arrow to a page that sent them straight back here looked dead, and
 * testers tapped it again and again; none at all left somebody in the iPhone app
 * with nothing to do but close it.
 *
 * One phone has nowhere else: signed out of an account, whatever it asks for is
 * behind this page, so its way out is what a stranger reads. And a state nobody
 * could read sends nobody anywhere.
 */
export function wayBack({ state, under, next, here, fresh, guest = state ? readGuest(state) : STRANGER }: {
  state: AccountState | null;
  /** the page under this one, where the phone can say (lib/back.ts `pathUnder`) */
  under: string | null;
  next: string | null;
  /** the page it is on */
  here: string;
  fresh: boolean;
  guest?: Guest;
}): string | null {
  const sent = (to: string) => (state ? gateTo(state, to, fresh, guest) : null);
  if (under !== null && sent(under) === null) return null;
  const to = next ?? (fresh ? FIRST_RUN : "/");
  const way = sent(to) ?? to;
  return way.split(/[?#]/)[0] === here ? "/about" : way;
}

/* ------------------------------------------------ what this phone remembers */

/** Set once something of a guest's has been scored; an account's own recordings are the account's to count. */
export const SCORED_KEY = "ethos.first.scored";
/** Set by "Later", once. */
export const LATER_KEY = "ethos.first.later";
/** Set the first time this phone is seen holding an account. */
export const ACCOUNT_KEY = "ethos.account";
/** The account that was found to be somebody's of 16 or over, on a phone that has heard otherwise: asked once, so that no signal shuts nobody out. */
export const GROWN_KEY = "ethos.grown";

const marked = (key: string): boolean => phoneStore.getItem(key) !== null;
const mark = (key: string): void => { if (!marked(key)) phoneStore.setItem(key, new Date().toISOString()); };
export const markScored = (): void => mark(SCORED_KEY);
export const forgetScored = (): void => phoneStore.removeItem(SCORED_KEY);
export const markLater = (): void => mark(LATER_KEY);
export const saidLater = (): boolean => marked(LATER_KEY);
export const markAccount = (): void => mark(ACCOUNT_KEY);
export const markGrown = (): void => { const who = phoneAccount(); if (who) phoneStore.setItem(GROWN_KEY, who); };

let rested = false;
/** The support line came up for what they said, so they are asked nothing more until Ethos is next opened (lib/result-steps.ts). Here and never on the phone: nothing is kept about those words, not even that there were any (#562). */
export const letRest = (): void => { rested = true; };
export const resting = (): boolean => rested;
let lineUp = -Infinity;
/** The sheet with the line on it is on the screen (components/SupportSheet.tsx). That is enough, whatever raised it and by whichever way out they leave: it used to be the results' own Continue that said so, and by any other the tabs cheered the recording those words were in. */
export const lineIsUp = (): void => { rested = true; lineUp = Date.now(); };
/** It has been up since this was said, so it is not raised for the same words again. */
export const lineUpSince = (at: number | null): boolean => at !== null && lineUp >= at;

/** What the gate needs of the walk (lib/answers.ts keeps it), read as it lies: this runs on every page, and must not carry the whole answers table. */
function walkHere(): { done: boolean; ageBand: unknown; settled: boolean } {
  try {
    const w = JSON.parse(phoneStore.getItem("ethos.onboarding") ?? "null") as { done?: unknown; answers?: { ageBand?: unknown }; syncedTo?: unknown } | null;
    return { done: w?.done === true, ageBand: w?.answers?.ageBand, settled: Array.isArray(w?.syncedTo) && w.syncedTo.length > 0 };
  } catch {
    return { done: false, ageBand: null, settled: false };
  }
}

export function readGuest(state: Pick<AccountState, "signedIn">): Guest {
  const walk = walkHere();
  const grown = phoneStore.getItem(GROWN_KEY);
  return {
    young: readUnderAge(),
    ...(grown !== null && grown === phoneAccount() ? { grown: true } : null),
    ready: walk.done && isOfAge(walk.ageBand),
    scored: marked(SCORED_KEY),
    later: saidLater(),
    /* With no session at all, answers that reached somebody, or a recording that landed, were an account's. */
    known: marked(ACCOUNT_KEY) || (!state.signedIn && (walk.settled || readSpokeHint() !== null)),
  };
}

/** What auth-js's getSession answers, as much of it as the gate reads. */
interface SessionRead {
  data: { session: { user: { id: string; is_anonymous?: boolean; new_email?: string } } | null };
  error: unknown;
}

/**
 * The gate's reading of this device's stored session, or null when it
 * cannot say. getSession answers with an error and no session when a
 * lapsed token could not be refreshed (offline, or the auth server
 * down) while the session is still stored: that is an account it
 * cannot reach, never a device without one, and reading it as signed
 * out sent account holders to "Create your account".
 */
export function accountState(read: SessionRead, emailAsked: string | null = null, now = Date.now()): AccountState | null {
  if (read.error) return null;
  const user = read.data.session?.user ?? null;
  return {
    signedIn: user !== null,
    anonymous: user?.is_anonymous ?? false,
    pendingEmail: Boolean(user?.new_email) || (user !== null && emailAskedFor(emailAsked, user.id, now)),
  };
}

/**
 * This device's state as the gate reads it, from the stored session (no
 * network call unless a lapsed token needs refreshing), or null when it
 * cannot say.
 */
export async function readAccountState(): Promise<AccountState | null> {
  const db = supabaseBrowser();
  if (!db) return null;
  try {
    return accountState(await db.auth.getSession(), phoneStore.getItem(EMAIL_ASKED_KEY));
  } catch {
    return null;
  }
}

/* ------------------------------------------------ the gate, as a page opens */

/** What it may have to ask (lib/client-data.ts), brought in only when it does. */
interface Reads {
  fetchRepSpine(): Promise<readonly { scorable?: boolean | null }[]>;
  fetchOnboarding(): Promise<{ age_band?: unknown } | null>;
}

/** Longer than this and they have got on with something, so the answer is for the next page, which finds it on the phone. */
export const ASK_MS = 2000;
const inTime = <T>(ask: Promise<T>): Promise<T | null> => withTimeout(ask, ASK_MS).catch(() => null);

/**
 * Where the page that has just opened sends whoever is on this phone, or null.
 *
 * What the phone knows is read from the phone. Two things are asked of the network, each
 * until the answer is yes and then never again: whether a guest has had something scored,
 * because the rows say so however they got there (another tab, a recording that sent itself
 * later), and whether an account on a phone that has heard "Under 16" has given an age of 16
 * or over itself, or has a recording. No answer stops nobody who is only looking.
 */
export async function gateNow(state: AccountState, here: string, fresh: boolean, reads: () => Promise<Reads>): Promise<string | null> {
  const account = state.signedIn && !state.anonymous;
  if (account) markAccount();
  let guest = readGuest(state);
  if (account && guest.young && !guest.grown) {
    const grown = async () => {
      const { fetchOnboarding, fetchRepSpine } = await reads();
      const [row, said] = await Promise.allSettled([fetchOnboarding(), fetchRepSpine()]);
      const yes = (row.status === "fulfilled" && isOfAge(row.value?.age_band)) || (said.status === "fulfilled" && said.value.length > 0);
      if (yes) markGrown();
      /* one that got no answer is not a no */
      return yes || (row.status === "fulfilled" && said.status === "fulfilled" ? false : null);
    };
    guest = { ...guest, grown: await inTime(grown()) };
  }
  if (state.anonymous && guest.ready && !guest.scored) {
    const scored = async () => {
      const rows = await (await reads()).fetchRepSpine();
      /* `isOnRecord` (lib/life.ts), said here because this is on every page and that brings the lessons with it */
      if (!rows.some((r) => r.scorable !== false)) return false;
      markScored();
      return true;
    };
    guest = { ...guest, scored: (await inTime(scored())) === true };
  }
  return gateTo(state, here, fresh, guest, typeof navigator === "undefined" || navigator.onLine !== false, resting());
}
