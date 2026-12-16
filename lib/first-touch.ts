/**
 * Where a web visitor came from, once (the launch round, site audit F3).
 *
 * Timothy posts on TikTok and Instagram and wants to know which post
 * brought which sign-up. The least that answers it: a link's campaign
 * tags (`utm_source`, `utm_medium`, `utm_campaign`, `utm_content`, the
 * keys lib/walk-boot.ts carries into /welcome) and the name of the app
 * whose browser opened the page (lib/in-app.ts), noted on this device
 * the first time either is seen and never again, then kept with a new
 * account made in this browser (user metadata `first_touch`, written by
 * the sign-up itself, so no table and no migration). No time, no
 * address, no page history, no id: a source, a post and an app.
 *
 * Web only. Nothing is noted in Ethos's own shell (by its agent or its
 * bridge), so the iPhone app's privacy answers are untouched. The
 * privacy page and Settings' What Ethos keeps say so ("Where you came
 * from").
 */
import { inEthosShell } from "./native";
import { inAppBrowser } from "./in-app";

/** The query keys a tagged link carries (lib/walk-boot.ts keeps them through the first-run redirect). */
export const TAG_PARAMS = ["utm_source", "utm_medium", "utm_campaign", "utm_content"] as const;

export const FIRST_TOUCH_KEY = "ethos.first-touch";

/** Longest tag kept; a post id or a word, never a sentence. */
export const MAX_TAG = 40;

export type FirstTouch = {
  source?: string;
  medium?: string;
  campaign?: string;
  content?: string;
  /** The app whose browser opened the page (lib/in-app.ts names). */
  app?: string;
};

const FIELDS: Record<(typeof TAG_PARAMS)[number], keyof FirstTouch> = {
  utm_source: "source",
  utm_medium: "medium",
  utm_campaign: "campaign",
  utm_content: "content",
};

/** A tag as kept: lower case letters, digits, `-` and `_`, at most 40, or nothing. */
export function cleanTag(raw: unknown): string | null {
  if (typeof raw !== "string") return null;
  const t = raw.trim().toLowerCase().replace(/[^a-z0-9_-]/g, "").slice(0, MAX_TAG);
  return t.length > 0 ? t : null;
}

const APP_NAME = /^[A-Za-z]{1,20}$/;

/** Only the known fields, each cleaned; null when nothing is left. */
export function cleanTouch(raw: unknown): FirstTouch | null {
  if (!raw || typeof raw !== "object") return null;
  const r = raw as Record<string, unknown>;
  const out: FirstTouch = {};
  for (const field of Object.values(FIELDS)) {
    if (field === "app") continue;
    const v = cleanTag(r[field]);
    if (v) out[field] = v;
  }
  if (typeof r.app === "string" && APP_NAME.test(r.app)) out.app = r.app;
  return Object.keys(out).length > 0 ? out : null;
}

/**
 * What this page load says about where the visitor came from: the tags in
 * `search` and the app in `ua`. Null in the shell (by agent or `native`),
 * and when there is neither a tag nor an app.
 */
export function touchFrom(search: string | null | undefined, ua: string | null | undefined, native: boolean): FirstTouch | null {
  if (native || inEthosShell(ua)) return null;
  const raw: Record<string, string> = {};
  try {
    const q = new URLSearchParams(search ?? "");
    for (const key of TAG_PARAMS) {
      const v = q.get(key);
      if (v !== null) raw[FIELDS[key]] = v;
    }
  } catch {}
  const app = inAppBrowser(ua ?? "");
  if (app) raw.app = app;
  return cleanTouch(raw);
}

/** The first touch this browser noted, or null. */
export function readFirstTouch(): FirstTouch | null {
  try {
    const raw = localStorage.getItem(FIRST_TOUCH_KEY);
    return raw ? cleanTouch(JSON.parse(raw)) : null;
  } catch {
    return null;
  }
}

/** Notes this page load's touch, only if this browser has none yet. */
export function noteFirstTouch(search: string, ua: string, native: boolean): void {
  try {
    if (localStorage.getItem(FIRST_TOUCH_KEY) !== null) return;
    const touch = touchFrom(search, ua, native);
    if (touch) localStorage.setItem(FIRST_TOUCH_KEY, JSON.stringify(touch));
  } catch {}
}

/**
 * The first touch to keep with an account made here: in a browser only,
 * never in the shell. Spread into a sign-up's user metadata.
 */
export function firstTouchForAccount(ua: string | null | undefined, native: boolean): { first_touch: FirstTouch } | Record<string, never> {
  if (native || inEthosShell(ua)) return {};
  const touch = readFirstTouch();
  return touch ? { first_touch: touch } : {};
}

/**
 * Whether /auth/callback writes the first touch onto the account it just
 * signed in to (review R2-2): a Google return (`google`) that made the
 * account just now (`fresh`, lib/auth.ts freshAccount), as an email
 * sign-up keeps it at signUp. Never an older account's Google sign-in,
 * whose first touch was another visit's, and never a resent link's.
 */
export function keepsGoogleTouch(at: { fresh: boolean; google: boolean; resent: boolean }): boolean {
  return at.google && at.fresh && !at.resent;
}
