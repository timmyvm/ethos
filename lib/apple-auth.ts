/**
 * Sign in with Apple, from the page (plan C2; design.md B1, B5, B6).
 *
 * Inside the iPhone app the button opens Apple's own sheet through
 * Ethos's plugin (`EthosNative`, native/ethos-native), and the identity
 * token it returns signs in on Supabase. The web has no Apple button in
 * 1.0 (design.md B8): a browser, and an app build whose plugin cannot
 * sign in with Apple (the ping-only build, builds 5.1 and 7), draw none.
 *
 *   - Available only in the app, on a build whose plugin lists
 *     `signInWithApple` (the bridge's `PluginHeaders`, read without a
 *     call, so the button is there on the first frame the app draws), or,
 *     where the bridge lists nothing, answers `capabilities()` with
 *     `{ appleSignIn: true }`.
 *   - A raw nonce is made here; its SHA-256 goes to Apple, which signs it
 *     into the identity token, and the raw one to Supabase
 *     (`signInWithIdToken`, or `linkIdentity` for a guest on sign-up, as
 *     Google's link does in lib/auth.ts, so its recordings stay its own).
 *   - The authorization code goes to /api/auth/apple/token right after,
 *     so the account can be revoked at Apple when it is deleted. It is
 *     single use and lasts five minutes. Without the server's Sign in
 *     with Apple key (T8) the route answers `{ stored: false }` and logs
 *     it; the sign-in is the same either way (C10).
 *   - The name Apple gives on the first authorization is saved to the
 *     account (`full_name`, `given_name`), to `profiles.display_name`
 *     when that is empty, and to the introduction's answer when it has
 *     none, so the introduction never asks for it (4.8; `storedAppleName`).
 *   - Nothing here throws: a cancel gives the button back, and every
 *     other failure is a line for the person (lib/auth.ts `APPLE_LINES`).
 *
 * Fallback A (plan 3.6): `NEXT_PUBLIC_APP_SOCIAL_SIGNIN=off` takes Apple,
 * Google and Link Google out of the app (`appSocialSignIn`), so the app
 * signs in with Ethos's own email and password alone and 4.8 does not
 * apply. A browser keeps Google either way.
 */

import { APPLE_LINES, freshAccount, humanise } from "./auth";
import { cleanName, readOnboarding, writeOnboarding } from "./answers";
import { updateDisplayName } from "./client-data";
import { isNativeApp } from "./native";
import { supabaseBrowser } from "./supabase-browser";
import { carryTesting, testerCarryToken } from "./tester-client";

/** Ethos's plugin on the bridge: the Swift class's `jsName` (EthosNativePlugin.swift). */
export const APPLE_PLUGIN = "EthosNative";

/** The same two doors Google has (lib/auth.ts `signInWithGoogle`). */
export type AppleMode = "signup" | "signin";

export type AppleSignInResult =
  /**
   * In: a session on this page. `linked` when a guest's account took the
   * Apple identity; `named` when the account has a name from Apple;
   * `fresh` when the account was made by this sign-in (lib/auth.ts
   * `freshAccount`), which is what the landing says.
   */
  | { status: "signedIn"; linked: boolean; named: boolean; fresh: boolean }
  /** The person closed Apple's sheet: the button comes back, nothing is said. */
  | { status: "cancelled" }
  /**
   * Shown to the person as it is (plain, never blaming). `taken`: the
   * Apple Account is another Ethos account's way in, so the next tap
   * signs in to it rather than linking again.
   */
  | { status: "failed"; error: string; taken?: boolean }
  /** No Sign in with Apple here: the web, an older build, or fallback A. */
  | { status: "unavailable" };

/* ------------------------------------------------------------------ */
/* Fallback A: the switch                                              */
/* ------------------------------------------------------------------ */

/**
 * Whether the app offers third-party sign-in at all (plan 3.6, fallback
 * A). `off` hides Apple's button, Google's and Settings' Link Google and
 * Link Apple inside the app; anything else, or nothing, leaves them on.
 * Inlined at build time: flipping it is a Vercel variable and a deploy.
 */
export function appSocialSignIn(flag: string | undefined = process.env.NEXT_PUBLIC_APP_SOCIAL_SIGNIN): boolean {
  return (flag ?? "").trim().toLowerCase() !== "off";
}

/**
 * Whether a Google button or Link Google is drawn: always in a browser.
 * In the app, only beside Apple's (4.8: a third-party sign-in needs Sign
 * in with Apple as an equal option): never under fallback A, and never
 * on a build whose bridge does not list `signInWithApple`, such as a
 * binary that lost Ethos's plugin from its class list (review fix F5).
 */
export function googleOffered(native: boolean, flag?: string): boolean {
  if (!native) return true;
  if (!appSocialSignIn(flag)) return false;
  return pluginOffers(globalHost()) === "yes";
}

/* ------------------------------------------------------------------ */
/* The plugin                                                          */
/* ------------------------------------------------------------------ */

/** What AppleSignIn.swift resolves with (native/ethos-native/README.md). */
export interface AppleAnswer {
  identityToken?: string;
  authorizationCode?: string;
  user?: string;
  email?: string;
  givenName?: string;
  familyName?: string;
  cancelled?: boolean;
}

export interface EthosNativePlugin {
  capabilities(): Promise<{ appleSignIn?: boolean; version?: number }>;
  signInWithApple(options: { nonce: string }): Promise<AppleAnswer>;
}

type Header = { name?: string; methods?: { name?: string }[] };
type CapGlobal = { isNativePlatform?: () => boolean; PluginHeaders?: Header[] };

/**
 * What the bridge says of Ethos's plugin, without a call: `yes` when it
 * lists `signInWithApple`, `no` when it lists the plugin without it or
 * lists plugins without this one, `unknown` when it lists nothing.
 */
export function pluginOffers(host: { Capacitor?: CapGlobal } | null | undefined): "yes" | "no" | "unknown" {
  try {
    const headers = host?.Capacitor?.PluginHeaders;
    if (!Array.isArray(headers)) return "unknown";
    const ours = headers.find((h) => h?.name === APPLE_PLUGIN);
    if (!ours) return "no";
    return Array.isArray(ours.methods) && ours.methods.some((m) => m?.name === "signInWithApple") ? "yes" : "no";
  } catch {
    return "unknown";
  }
}

const globalHost = () => (typeof window === "undefined" ? null : (window as unknown as { Capacitor?: CapGlobal }));

/**
 * Whether to draw the Apple button, read before paint after hydration
 * (components/AppleButton.tsx `useAppleSignInHere`): in the app, with
 * fallback A off, on a build whose bridge lists the method.
 */
export function appleSignInHere(): boolean {
  if (!appSocialSignIn() || !isNativeApp()) return false;
  return pluginOffers(globalHost()) === "yes";
}

/* Held in a box and never handed to a promise on its own: a Capacitor
   plugin is a proxy that answers every name, `then` included, so a
   promise resolved with it waits for good (lib/native-haptics.ts). */
type Loader = () => Promise<{ plugin: EthosNativePlugin }>;
const importPlugin: Loader = () =>
  import("@capacitor/core").then(({ registerPlugin }) => ({ plugin: registerPlugin<EthosNativePlugin>(APPLE_PLUGIN) }));
let loader: Loader = importPlugin;

/** Tests only: stand a plugin in for the bridge's. */
export function setApplePluginLoaderForTests(next: Loader | null): void {
  loader = next ?? importPlugin;
}

function within<T>(p: Promise<T>, ms: number): Promise<T | null> {
  return Promise.race([p, new Promise<null>((resolve) => setTimeout(() => resolve(null), ms))]);
}

/** Whether to draw the Apple button; the same answer as `appleSignInHere`, asking the plugin where the bridge lists nothing. Read after mount. */
export async function appleSignInAvailable(): Promise<boolean> {
  if (!appSocialSignIn() || !isNativeApp()) return false;
  const listed = pluginOffers(globalHost());
  if (listed !== "unknown") return listed === "yes";
  try {
    const { plugin } = await loader();
    const caps = await within(plugin.capabilities(), 3000);
    return caps?.appleSignIn === true;
  } catch {
    return false;
  }
}

/* ------------------------------------------------------------------ */
/* The nonce                                                           */
/* ------------------------------------------------------------------ */

function hex(bytes: Uint8Array): string {
  return Array.from(bytes, (b) => b.toString(16).padStart(2, "0")).join("");
}

/** 32 random bytes as hex: the raw nonce Supabase is given. */
export function rawNonce(): string {
  const bytes = new Uint8Array(32);
  crypto.getRandomValues(bytes);
  return hex(bytes);
}

/** The SHA-256 of `s`, lowercase hex: what Apple is given and signs into the token. */
export async function sha256Hex(s: string): Promise<string> {
  const digest = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(s));
  return hex(new Uint8Array(digest));
}

/* ------------------------------------------------------------------ */
/* Apple's sheet                                                       */
/* ------------------------------------------------------------------ */

/** What Apple's sheet gave, with the raw nonce its token was made for. */
export interface AppleCredential {
  identityToken: string;
  authorizationCode: string | null;
  /** The raw nonce: Supabase hashes it and checks it against the token. */
  nonce: string;
  givenName: string | null;
  familyName: string | null;
}

export type CredentialResult =
  | { status: "ok"; credential: AppleCredential }
  | { status: "cancelled" }
  | { status: "failed"; error: string }
  | { status: "unavailable" };

/** The line for each way the plugin rejects (AppleSignIn.Failure). */
export function pluginLine(code: unknown): string | null {
  switch (code) {
    case "apple_unknown":
      /* 1000: a phone signed out of its Apple Account, or (on TestFlight)
         the entitlement lost in signing (design.md B4). */
      return "Apple didn't sign you in. Check this iPhone is signed in to an Apple Account in Settings, then try again.";
    case "apple_not_interactive":
    case "apple_no_window":
      /* Settings' Link Google says "Google didn't open. Try again." (#570). */
      return "Sign in with Apple didn't open. Try again.";
    case "apple_busy":
      /* A second tap while the sheet is up: the first one is still going. */
      return null;
    default:
      return APPLE_LINES.failed;
  }
}

/** Apple's sheet, once: the hashed nonce in, the token and the name out. */
export async function appleCredential(): Promise<CredentialResult> {
  if (!(await appleSignInAvailable())) return { status: "unavailable" };
  const nonce = rawNonce();
  let answer: AppleAnswer;
  try {
    const hashed = await sha256Hex(nonce);
    const { plugin } = await loader();
    answer = await plugin.signInWithApple({ nonce: hashed });
  } catch (e) {
    const line = pluginLine((e as { code?: unknown } | null)?.code);
    return line ? { status: "failed", error: line } : { status: "cancelled" };
  }
  if (answer?.cancelled) return { status: "cancelled" };
  if (typeof answer?.identityToken !== "string" || !answer.identityToken) {
    return { status: "failed", error: APPLE_LINES.failed };
  }
  const text = (v: unknown) => (typeof v === "string" && v.trim() ? v.trim().slice(0, 100) : null);
  return {
    status: "ok",
    credential: {
      identityToken: answer.identityToken,
      authorizationCode: text(answer.authorizationCode),
      nonce,
      givenName: text(answer.givenName),
      familyName: text(answer.familyName),
    },
  };
}

/* ------------------------------------------------------------------ */
/* After Apple: the code and the name                                  */
/* ------------------------------------------------------------------ */

/** How long the page waits on each of the two writes after signing in before it goes on. */
export const AFTER_APPLE_CAP_MS = 3000;

/** The authorization code, to the server that keeps it for the revoke at deletion (design.md B7). */
export async function postAppleCode(code: string | null, accessToken: string | null | undefined): Promise<boolean> {
  if (!code || !accessToken) return false;
  try {
    const res = await fetch("/api/auth/apple/token", {
      method: "POST",
      headers: { "Content-Type": "application/json", Authorization: `Bearer ${accessToken}` },
      body: JSON.stringify({ code }),
      /* The page may be leaving as this goes: it still goes. */
      keepalive: true,
    });
    return res.ok;
  } catch {
    return false;
  }
}

/** The name Apple gave, as the account keeps it: the given name, and both parts as the full name. */
export function appleNames(c: Pick<AppleCredential, "givenName" | "familyName">): { given: string | null; full: string | null } {
  const given = cleanName(c.givenName);
  const full = [c.givenName, c.familyName].filter((p): p is string => !!p && !!p.trim()).join(" ").trim().slice(0, 100);
  return { given, full: full || null };
}

/**
 * Apple's name on the first authorization (design.md B6): on the
 * account's metadata, as the display name when the profile has none,
 * and as the introduction's answer when it has none. Nothing given,
 * nothing written. Each write is the account's own (RLS).
 */
export async function saveAppleName(c: Pick<AppleCredential, "givenName" | "familyName">): Promise<boolean> {
  const { given, full } = appleNames(c);
  if (!given && !full) return false;
  const db = supabaseBrowser();
  if (!db) return false;
  await db.auth
    .updateUser({ data: { ...(full ? { full_name: full } : {}), ...(given ? { given_name: given } : {}) } })
    .catch(() => null);
  if (given) {
    const { data } = await db
      .from("profiles")
      .select("display_name")
      .maybeSingle()
      .then(
        (r) => r,
        () => ({ data: null })
      );
    const held = cleanName((data as { display_name?: unknown } | null)?.display_name);
    if (!held) await updateDisplayName(given).catch(() => false);
    const local = readOnboarding();
    if (!local.answers.name) writeOnboarding({ answers: { ...local.answers, name: given } });
  }
  return true;
}

/** The code and the name, each capped, so the landing never waits long on either. */
async function afterApple(c: AppleCredential, accessToken: string | null | undefined): Promise<void> {
  await Promise.all([
    within(postAppleCode(c.authorizationCode, accessToken), AFTER_APPLE_CAP_MS),
    within(
      saveAppleName(c).catch(() => false),
      AFTER_APPLE_CAP_MS
    ),
  ]);
}

/* ------------------------------------------------------------------ */
/* The sign-in                                                         */
/* ------------------------------------------------------------------ */

type AuthErr = { message?: string; code?: string; status?: number } | null | undefined;

/** The line for an auth server error on Apple's token, and whether the Apple Account is taken. */
export function appleAuthError(error: AuthErr): { error: string; taken: boolean } {
  const text = `${error?.code ?? ""} ${error?.message ?? ""}`;
  const line = humanise(text, "apple");
  return { error: line, taken: line === APPLE_LINES.taken };
}

/** The parts of an auth user the name check reads (Supabase's `User`). */
export interface AppleUser {
  is_anonymous?: boolean | null;
  identities?: { provider?: string | null }[] | null;
  app_metadata?: { provider?: string | null; providers?: unknown } | null;
  user_metadata?: Record<string, unknown> | null;
}

/** Apple is one of this account's ways in. */
export function hasApple(user: AppleUser | null | undefined): boolean {
  if (!user) return false;
  if ((user.identities ?? []).some((i) => i?.provider === "apple")) return true;
  const listed = user.app_metadata?.providers;
  return user.app_metadata?.provider === "apple" || (Array.isArray(listed) && listed.includes("apple"));
}

/**
 * The name Apple gave this account, or null: an account that signs in
 * with Apple, with a given name (or a full name's first word) on it.
 * The introduction skips its name question for it (4.8, [SIWA-NAME]).
 */
export function appleNameOf(user: AppleUser | null | undefined): string | null {
  if (!user || user.is_anonymous || !hasApple(user)) return null;
  const meta = user.user_metadata ?? {};
  const given = cleanName(meta.given_name);
  if (given) return given;
  const full = typeof meta.full_name === "string" ? meta.full_name.trim().split(/\s+/)[0] : null;
  return cleanName(full);
}

/** Supabase-js keeps its session under `sb-<project-ref>-auth-token`. */
const SB_SESSION = /^sb-.+-auth-token$/;

/**
 * `appleNameOf` for the session this browser holds, read from storage
 * before paint, with no call (lib/onboarding.ts `storedAccount` reads it
 * the same way).
 */
export function storedAppleName(): string | null {
  if (typeof localStorage === "undefined") return null;
  try {
    for (let i = 0; i < localStorage.length; i++) {
      const k = localStorage.key(i);
      if (!k || !SB_SESSION.test(k)) continue;
      const raw = localStorage.getItem(k);
      if (!raw) continue;
      const s = JSON.parse(raw) as { user?: AppleUser | null };
      const name = appleNameOf(s?.user);
      if (name) return name;
    }
  } catch {}
  return null;
}

/** Sign in, or sign up, with Apple. The caller then lands where Google's return lands (`landAfterAuth`). */
export async function signInWithApple(mode: AppleMode, next?: string | null): Promise<AppleSignInResult> {
  void next;
  try {
    const db = supabaseBrowser();
    if (!db) return { status: "failed", error: "Accounts aren't configured yet." };
    if (!(await appleSignInAvailable())) return { status: "unavailable" };
    /* A guest's sign-up keeps its user, as Google's does: decided before
       the sheet, from the session this page holds. */
    const { data: held } = await db.auth.getSession().catch(() => ({ data: { session: null } }));
    const link = mode === "signup" && held.session?.user?.is_anonymous === true;
    const sheet = await appleCredential();
    if (sheet.status !== "ok") return sheet;
    const c = sheet.credential;

    let signed: { user: AppleUser & { created_at?: string; identities?: { created_at?: string; provider?: string | null }[] | null } | null; access: string | null };
    if (link) {
      const { data, error } = await db.auth.linkIdentity({ provider: "apple", token: c.identityToken, nonce: c.nonce });
      if (error) return { status: "failed", ...appleAuthError(error) };
      signed = { user: data.user, access: data.session?.access_token ?? null };
    } else {
      /* A phone that joined testing on its guest session takes that
         testing into the account (lib/auth.ts `passwordSignIn`). */
      const carry = await testerCarryToken();
      const { data, error } = await db.auth.signInWithIdToken({ provider: "apple", token: c.identityToken, nonce: c.nonce });
      if (error) return { status: "failed", ...appleAuthError(error) };
      signed = { user: data.user, access: data.session?.access_token ?? null };
      await carryTesting(carry).catch(() => false);
    }
    await afterApple(c, signed.access);
    const named = !!appleNames(c).given || !!appleNameOf(signed.user);
    return { status: "signedIn", linked: link, named, fresh: freshAccount(signed.user) };
  } catch {
    return { status: "failed", error: APPLE_LINES.failed };
  }
}

/**
 * Settings, Account's Link Apple (#479's Link Google, for Apple): the
 * account signed in now takes Apple as a way in. `taken` when that Apple
 * Account has its own Ethos account; nothing changes on this one then.
 */
export async function linkAppleToAccount(): Promise<
  { status: "linked" } | { status: "cancelled" } | { status: "failed"; error: string } | { status: "unavailable" }
> {
  try {
    const db = supabaseBrowser();
    if (!db) return { status: "failed", error: "Accounts aren't configured yet." };
    const { data: held } = await db.auth.getSession().catch(() => ({ data: { session: null } }));
    if (!held.session || held.session.user.is_anonymous) return { status: "failed", error: "Sign in first." };
    const sheet = await appleCredential();
    if (sheet.status !== "ok") return sheet;
    const c = sheet.credential;
    const { data, error } = await db.auth.linkIdentity({ provider: "apple", token: c.identityToken, nonce: c.nonce });
    if (error) {
      const { error: line, taken } = appleAuthError(error);
      if (taken) return { status: "failed", error: "That Apple Account has its own Ethos account. Nothing changed on this one." };
      if (line === APPLE_LINES.manualLinking) return { status: "failed", error: "Ethos can't link Apple yet." };
      return { status: "failed", error: line };
    }
    await afterApple(c, data.session?.access_token ?? held.session.access_token);
    return { status: "linked" };
  } catch {
    return { status: "failed", error: APPLE_LINES.failed };
  }
}
