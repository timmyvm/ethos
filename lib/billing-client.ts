/**
 * The browser's calls to the billing routes (app/api/billing/*), typed
 * to the contract lib/billing-routes.test.ts documents. The sixth route,
 * the webhook, is Stripe's alone and never called from here.
 *
 * Each call carries this session's token and answers a discriminated
 * result instead of throwing: `{ ok: true, ... }`, or `{ ok: false,
 * status, error }` where `error` is one short sentence to show as it is,
 * which stands on the one line over a key of a narrow phone
 * (components/premium/Said.tsx). A no about the person or their plan (a
 * 4xx) is the server's own; when it is the server that failed (a 5xx) what
 * it says is for its log, and the line is ours. A network failure or a
 * request that hangs past `TIMEOUT_MS` is status 0. Nothing here polls:
 * sync asks Stripe and is rate limited, so it is called once, on a
 * return from Checkout or the portal.
 *
 * Client only. Never import lib/billing.ts (the server's) from a page.
 *
 * Inside the iPhone app Checkout and the portal are refused here, before
 * any request leaves (lib/app-money.ts): the screens never offer them
 * there, and this holds whatever a screen does. Resume is refused too:
 * keeping a web plan agrees to its next payment. Cancel stays (a server
 * call that sells nothing); sync reads the row.
 */
import { checkoutHere, portalHere } from "./app-money";
import type { BillingRow } from "./client-data";
import { forgetProfile } from "./held";
import { isNativeApp } from "./native";
import { APP_PAYWALL_COPY } from "./plan-view";
import { supabaseBrowser } from "./supabase-browser";

/** A request that has not answered by now is reported, not waited on. */
export const TIMEOUT_MS = 20_000;

export interface BillingFailure {
  ok: false;
  /** The HTTP status; 0 when the server never answered. */
  status: number;
  /** One short sentence, safe to show as it is. */
  error: string;
  /** Checkout's 403, or no session at all: a plan needs a real account. */
  needsAccount?: boolean;
  /** A 429's wait, in seconds. */
  retryAfterS?: number;
}

export type CheckoutResult =
  | { ok: true; kind: "checkout"; url: string }
  /** The account already has a live plan: open the portal, never a second plan. */
  | { ok: true; kind: "manage" }
  | BillingFailure;

export type PortalResult = { ok: true; url: string } | BillingFailure;

/** sync, cancel and resume: the plan as the server now has it. */
export type PlanResult = { ok: true; billing: BillingRow | null; premium: boolean } | BillingFailure;

export const OFFLINE = "No answer. Check your connection.";
export const NO_SESSION = "You’re signed out. Sign in, then try again.";
export const NEEDS_ACCOUNT = "Premium needs an account. Make one and everything you’ve practised stays.";
/** Checkout's `{ manage: "apple" }`: the account's plan is the App Store's. */
export const APPLE_MANAGED = "You have Premium already, with Apple.";
/** Checkout asked for inside the app: refused before any request. */
export const CHECKOUT_NOT_IN_APP = APP_PAYWALL_COPY.unavailable;
/** The portal, or resuming a plan set to end, asked for inside the app: refused before any request. */
export const PAYMENTS_NOT_IN_APP = "Your plan’s payments can’t be changed in the app.";

/** What is said when it was not the person's doing, or the answer carries no sentence. */
const FALLBACK = {
  checkout: "It didn’t open. Nothing was charged.",
  portal: "Stripe didn’t open. Try again in a minute.",
  sync: "Your plan didn’t load. Try again in a minute.",
  cancel: "It didn’t cancel. Try again in a minute.",
  resume: "Nothing changed. Try again in a minute.",
} as const;

type Route = keyof typeof FALLBACK;

/** Where the browser is now, as a same-origin path to come back to. */
export function currentPath(): string {
  if (typeof window === "undefined") return "/you";
  const { pathname, search, hash } = window.location;
  return `${pathname}${search}${hash}`;
}

async function token(): Promise<string | null> {
  try {
    const db = supabaseBrowser();
    if (!db) return null;
    return (await db.auth.getSession()).data.session?.access_token ?? null;
  } catch {
    return null;
  }
}

type Answer =
  | { ok: true; status: number; body: Record<string, unknown> }
  | BillingFailure;

async function post(route: Route, body?: Record<string, unknown>): Promise<Answer> {
  const bearer = await token();
  if (!bearer) {
    return route === "checkout"
      ? { ok: false, status: 401, error: NEEDS_ACCOUNT, needsAccount: true }
      : { ok: false, status: 401, error: NO_SESSION };
  }
  const controller = typeof AbortController === "function" ? new AbortController() : null;
  const timer = controller ? setTimeout(() => controller.abort(), TIMEOUT_MS) : null;
  let res: Response;
  try {
    res = await fetch(`/api/billing/${route}`, {
      method: "POST",
      headers: { "Content-Type": "application/json", Authorization: `Bearer ${bearer}` },
      body: JSON.stringify(body ?? {}),
      signal: controller?.signal,
    });
  } catch {
    return { ok: false, status: 0, error: OFFLINE };
  } finally {
    if (timer) clearTimeout(timer);
  }
  const parsed = (await res.json().catch(() => null)) as unknown;
  const json = parsed && typeof parsed === "object" && !Array.isArray(parsed) ? (parsed as Record<string, unknown>) : {};
  if (res.ok) {
    // A sync, a cancel or a resume can move Premium: the plan is read again (lib/held.ts).
    if (route !== "checkout" && route !== "portal") forgetProfile();
    return { ok: true, status: res.status, body: json };
  }
  const error = res.status < 500 && typeof json.error === "string" && json.error.trim() ? json.error.trim() : FALLBACK[route];
  return {
    ok: false,
    status: res.status,
    error,
    ...(json.needsAccount === true ? { needsAccount: true } : {}),
    ...(typeof json.retryAfterS === "number" ? { retryAfterS: json.retryAfterS } : {}),
  };
}

/** An https (or, in development, http) URL the browser may be sent to: Stripe's pages. A `javascript:` or junk answer is refused. */
function sendable(raw: unknown): string | null {
  if (typeof raw !== "string" || !raw) return null;
  try {
    const url = new URL(raw);
    return url.protocol === "https:" || url.protocol === "http:" ? url.toString() : null;
  } catch {
    return null;
  }
}

/** Not the server's fault and not the person's: an answer we cannot use. */
const malformed = (route: Route, status: number): BillingFailure => ({ ok: false, status, error: FALLBACK[route] });

/**
 * POST /api/billing/checkout. `returnTo` is where Checkout's back arrow
 * lands (a same-origin path; the server sends anything else to /you).
 */
export async function startCheckout(opts: { returnTo?: string } = {}): Promise<CheckoutResult> {
  // The flag is the caller's to read; here only the app is refused.
  if (!checkoutHere(isNativeApp(), true)) return { ok: false, status: 403, error: CHECKOUT_NOT_IN_APP };
  const a = await post("checkout", { returnTo: opts.returnTo ?? currentPath() });
  if (!a.ok) return a;
  if (a.body.manage === true) return { ok: true, kind: "manage" };
  /* An App Store plan is running on this account (lib/billing.ts
     createCheckout): Apple bills it and only Apple's subscriptions manage
     it, so there is no second plan and no Stripe page to open. */
  if (a.body.manage === "apple") return { ok: false, status: 409, error: APPLE_MANAGED };
  const url = sendable(a.body.url);
  return url ? { ok: true, kind: "checkout", url } : malformed("checkout", a.status);
}

/** POST /api/billing/portal: Stripe's page for the card, the receipts and cancelling. */
export async function openPortal(opts: { returnTo?: string } = {}): Promise<PortalResult> {
  if (!portalHere(isNativeApp())) return { ok: false, status: 403, error: PAYMENTS_NOT_IN_APP };
  const a = await post("portal", { returnTo: opts.returnTo ?? currentPath() });
  if (!a.ok) return a;
  const url = sendable(a.body.url);
  return url ? { ok: true, url } : malformed("portal", a.status);
}

function plan(route: Route, a: Answer): PlanResult {
  if (!a.ok) return a;
  if (!("billing" in a.body) || typeof a.body.premium !== "boolean") return malformed(route, a.status);
  const billing = a.body.billing;
  if (billing !== null && (typeof billing !== "object" || Array.isArray(billing))) return malformed(route, a.status);
  return { ok: true, billing: billing as BillingRow | null, premium: a.body.premium };
}

/** POST /api/billing/sync: Stripe's word on the plan now. Once per return, never polled. */
export async function syncPlan(): Promise<PlanResult> {
  return plan("sync", await post("sync"));
}

/** POST /api/billing/cancel: cancel at the end of the paid month; a declined plan ends now. 409 when already ending or ended. */
export async function cancelPlan(): Promise<PlanResult> {
  return plan("cancel", await post("cancel"));
}

/** POST /api/billing/resume: undo a cancel that has not taken effect. 409 once the plan has ended. */
export async function resumePlan(): Promise<PlanResult> {
  // Keeping a web plan agrees to its next payment, outside the App Store.
  if (!portalHere(isNativeApp())) return { ok: false, status: 403, error: PAYMENTS_NOT_IN_APP };
  return plan("resume", await post("resume"));
}
