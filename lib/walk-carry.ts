/**
 * The first run, carried from one browser to another (the launch round,
 * site audit F2).
 *
 * The walk is before any account, so its answers live only in the browser it
 * was walked in, and a visitor from TikTok or Instagram walks it inside that
 * app's browser. There are two ways out of there into their own, and the walk
 * goes with them both ways:
 *
 *  - They sign up with an email, and Mail opens the link in Safari or Chrome:
 *    an empty device. So a web sign-up puts a copy of the finished walk in its
 *    own link (`walk=`), and /auth/callback writes it to the browser that opens
 *    it before it asks whether the introduction is finished
 *    (lib/auth-landing.ts `finishedWithin`): the answers go up to the new
 *    account as if walked there.
 *  - They choose their own browser from that app's menu, which is the steadier
 *    place to record (lib/in-app.ts). That opens the address they are on, so at
 *    the end of the walk, in there, the address holds it (`walkForElsewhere`),
 *    and the first run takes it up (`takeWalkElsewhere`). An address can be
 *    passed on to anybody, so this one never holds the age, and it is asked
 *    again: nothing in a link gets past that question.
 *
 * Only what the walk stores: the answers (every value checked against its list
 * by `cleanAnswers`, the name capped at 24), the minutes a day and the first
 * recording they picked. A walk already finished in the opening browser is never
 * written over, and an account that finished the introduction elsewhere keeps its
 * own (lib/answers-sync.ts `meet`). Web only: the iPhone app's link says to open
 * the app instead (lib/auth.ts FROM_APP) and carries none.
 */
import { cleanAnswers, readOnboarding, writeOnboarding, type Answers, type StartId } from "./answers";
import { chosenDaily, cleanDaily, writeDaily, type Daily } from "./daily-goal";
import { markWelcomed } from "./onboarding";
import { WALK, stepNo } from "./welcome-steps";

/** The query key. */
export const WALK_PARAM = "walk";

/** Longer than any real walk encodes to; anything past it is not ours. */
export const MAX_WALK_CHARS = 800;

/** A finished walk stands on its last screen (lib/answers.ts WALK_LAYOUT 4). */
const LAST_STEP = stepNo(WALK[WALK.length - 1]);

type CarriedWalk = { answers: Answers; daily: Daily | null; start: StartId | null };

function toBase64Url(text: string): string {
  const bytes = new TextEncoder().encode(text);
  let bin = "";
  for (const b of bytes) bin += String.fromCharCode(b);
  return btoa(bin).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
}

function fromBase64Url(s: string): string {
  const b64 = s.replace(/-/g, "+").replace(/_/g, "/");
  const bin = atob(b64 + "=".repeat((4 - (b64.length % 4)) % 4));
  return new TextDecoder("utf-8", { fatal: true }).decode(Uint8Array.from(bin, (c) => c.charCodeAt(0)));
}

/** A finished walk as the link carries it: short, URL-safe, versioned. */
export function encodeWalk(walk: CarriedWalk): string {
  const a = cleanAnswers(walk.answers);
  const packed: Record<string, unknown> = { v: 1 };
  if (a.name !== null) packed.n = a.name;
  if (a.ageBand !== null) packed.g = a.ageBand;
  if (a.goal !== null) packed.o = a.goal;
  if (a.pains.length > 0) packed.p = a.pains;
  if (a.level !== null) packed.l = a.level;
  if (a.context !== null) packed.c = a.context;
  if (a.time !== null) packed.t = a.time;
  if (walk.daily !== null) packed.d = walk.daily;
  if (walk.start !== null) packed.s = walk.start;
  return toBase64Url(JSON.stringify(packed));
}

/** The walk a link carries, or null for none, a stranger's or a broken one. */
export function decodeWalk(raw: string | null | undefined): CarriedWalk | null {
  if (!raw || raw.length > MAX_WALK_CHARS || !/^[A-Za-z0-9_-]+$/.test(raw)) return null;
  let packed: unknown;
  try {
    packed = JSON.parse(fromBase64Url(raw));
  } catch {
    return null;
  }
  if (!packed || typeof packed !== "object" || (packed as { v?: unknown }).v !== 1) return null;
  const p = packed as Record<string, unknown>;
  const answers = cleanAnswers({
    name: p.n as never,
    ageBand: p.g as never,
    goal: p.o as never,
    pains: p.p as never,
    level: p.l as never,
    context: p.c as never,
    time: p.t as never,
  });
  return { answers, daily: cleanDaily(p.d), start: p.s === "easy" || p.s === "real" ? p.s : null };
}

/** `path` with this browser's finished walk, or as it was when there is none to carry. */
export function withWalk(path: string, encoded: string | null): string {
  if (!encoded) return path;
  return `${path}${path.includes("?") ? "&" : "?"}${WALK_PARAM}=${encoded}`;
}

/**
 * This browser holds a finished walk that no account has heard yet: a
 * new visitor's, whose answers live only here (review R2-4). /signin in
 * another app's browser then keeps quiet about Google in the phone's own
 * browser, which would make a new Google account there without the walk;
 * email is the way that carries it.
 */
export function walkOnlyHere(): boolean {
  const local = readOnboarding();
  return local.done && local.syncedTo.length === 0;
}

/** This browser's finished walk, encoded for a confirmation link; null when it is not finished. */
export function walkForLink(): string | null {
  const local = readOnboarding();
  if (!local.done) return null;
  return encodeWalk({ answers: local.answers, daily: chosenDaily(), start: local.start });
}

/** The same for the address bar of another app's browser: everything but the age, and the name, which is nobody's business in an address. */
export function walkForElsewhere(): string {
  const local = readOnboarding();
  return `${WALK_PARAM}=${encodeWalk({ answers: { ...local.answers, ageBand: null, name: null }, daily: chosenDaily(), start: local.start })}`;
}

/**
 * Whether /auth/callback takes the walk in its address (review R1-3,
 * R2-1, R3-1): only on the web, only when the session in use is the one
 * the link's own token brought (`fromLink`, lib/auth.ts sessionFromLink),
 * never on a Google return, and only when that link has just confirmed
 * a sign-up (`confirmed`, lib/auth.ts confirmsSignUp), however long ago
 * the account was made: a link opened an hour after Create my account
 * still carries on. Whatever an address says about itself (a token that
 * fails, a code no verifier goes with, `type=signup`), the session that
 * was already signed in here is not the link's, so a crafted link writes
 * nothing into it.
 */
export function takesCarriedWalk(at: { native: boolean; fromLink: boolean; google: boolean; confirmed: boolean }): boolean {
  return !at.native && at.fromLink && !at.google && at.confirmed;
}

/**
 * Takes the carried walk off the address bar at once, keeping the rest
 * (the session's own hash included, for the client to read), so the
 * answers never sit in the address while the session is read (review
 * R1-4). True when there was one to take off.
 */
export function dropWalkFromAddress(w: {
  location: { href: string };
  history: { state: unknown; replaceState(data: unknown, unused: string, url: string): void };
}): boolean {
  const href = w.location.href;
  const bare = withoutWalk(href);
  if (bare === href) return false;
  w.history.replaceState(w.history.state, "", bare);
  return true;
}

const carriedIn = (search: string | null | undefined): CarriedWalk | null => {
  try {
    return decodeWalk(new URLSearchParams(search ?? "").get(WALK_PARAM));
  } catch {
    return null;
  }
};
function settle(walk: CarriedWalk): true {
  writeOnboarding({ answers: walk.answers, start: walk.start, step: LAST_STEP, done: true });
  if (walk.daily) writeDaily(walk.daily);
  markWelcomed();
  return true;
}

/**
 * The walk a confirmation link carries, onto this browser, when this
 * browser has not finished one of its own. True when it was written.
 */
export function takeWalkFromLink(search: string | null | undefined): boolean {
  const walk = carriedIn(search);
  return !!walk && !readOnboarding().done && settle(walk);
}

/** The walk an address brought out of another app's browser. Whatever it says about an age is not taken: the first run opens on that question (lib/welcome-steps.ts `openAt`). */
export function takeWalkElsewhere(search: string | null | undefined): boolean {
  const walk = carriedIn(search);
  return !!walk && !readOnboarding().done && settle({ ...walk, answers: { ...walk.answers, ageBand: null } });
}

/** `href` without the carried walk, so the address bar no longer holds the answers. */
export function withoutWalk(href: string): string {
  try {
    const url = new URL(href);
    if (!url.searchParams.has(WALK_PARAM)) return href;
    url.searchParams.delete(WALK_PARAM);
    return url.toString();
  } catch {
    return href;
  }
}
