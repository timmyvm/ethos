import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { createClient, type SupabaseClient } from "@supabase/supabase-js";

/*
 * Signing out, on the auth library itself and not a stand-in for it: what it
 * does to the session on this phone when the server fails is what went wrong.
 * It takes it off, so "you're still signed in" was false and a second press had
 * nothing left to end the other devices with. It went to sign-in all the same,
 * and somebody who had lost a phone believed it was out.
 */

const held = vi.hoisted(() => ({ db: null as null | SupabaseClient }));
vi.mock("./supabase-browser", () => ({
  supabaseBrowser: () => held.db,
  currentSession: async () => null,
  sessionToken: async () => null,
  ensureSession: async () => null,
}));

import { signOutEverywhere } from "./account-settings";
import { signOut } from "./auth";
import { sessionStore } from "./left-guest";

const SESSION = "sb-supabase-auth-token";
const KEPT = ["ethos.held", "ethos.cue", "ethos.cue.skipped", "ethos.say.v1"];
const disk = new Map<string, string>();
/** The status the auth server gives each time it is asked to end sessions; the last goes for every one after it. */
let answers: number[] = [204];
/** What it was asked to end, in order. */
let asked: string[] = [];
/** The other phone, which only a sign-out of every device ends. */
let lostPhoneIn = true;
let refreshes: number | null = null;
/** The session it is renewed to, once somebody answers. */
let renewed: string | null = null;

const b64 = (o: object) => Buffer.from(JSON.stringify(o)).toString("base64url");
function signedIn(seconds = 3600, which = "s-1") {
  const exp = Math.floor(Date.now() / 1000) + seconds;
  const token = `${b64({ alg: "HS256", typ: "JWT" })}.${b64({ sub: "user-a", exp, role: "authenticated", session_id: which })}.sig`;
  const user = { id: "user-a", aud: "authenticated", email: "tim@example.com", app_metadata: {}, user_metadata: {}, created_at: "2026-11-01T00:00:00Z" };
  const session = JSON.stringify({ access_token: token, token_type: "bearer", expires_in: 3600, expires_at: exp, refresh_token: "r1", user });
  disk.set(SESSION, session);
  return session;
}
const answer = (status: number, body: object | null) => new Response(body && JSON.stringify(body), { status, headers: { "Content-Type": "application/json" } });
const server = async (input: RequestInfo | URL): Promise<Response> => {
  const url = new URL(String(input));
  if (/\/token$/.test(url.pathname)) return renewed ? answer(200, JSON.parse(renewed)) : refreshes === null ? answer(503, { message: "down" }) : answer(refreshes, { error_code: "refresh_token_not_found", msg: "Invalid Refresh Token" });
  if (!/\/logout$/.test(url.pathname)) return answer(200, {});
  const scope = url.searchParams.get("scope") ?? "";
  asked.push(scope);
  const status = answers.length > 1 ? answers.shift()! : answers[0];
  if (status === 0) throw new TypeError("Failed to fetch");
  if (status >= 400) return answer(status, status === 403 ? { error_code: "session_not_found", msg: "Session from session_id claim in JWT does not exist" } : { message: "down" });
  if (scope === "global") lostPhoneIn = false;
  return answer(204, null);
};

beforeEach(() => {
  disk.clear();
  answers = [204];
  asked = [];
  lostPhoneIn = true;
  refreshes = null;
  renewed = null;
  const storage = { getItem: (k: string) => disk.get(k) ?? null, setItem: (k: string, v: string) => void disk.set(k, v), removeItem: (k: string) => void disk.delete(k) };
  vi.stubGlobal("localStorage", storage);
  vi.stubEnv("NEXT_PUBLIC_SUPABASE_URL", "http://supabase.local");
  signedIn();
  for (const k of KEPT) disk.set(k, "{}");
  disk.set("ethos.theme", "dark");
  held.db = createClient("http://supabase.local", "anon", {
    auth: { storageKey: SESSION, storage: sessionStore, autoRefreshToken: false, detectSessionInUrl: false },
    global: { fetch: server },
  });
});
afterEach(() => {
  vi.useRealTimers();
  vi.unstubAllGlobals();
  vi.unstubAllEnvs();
});

const STILL_IN = { ok: false, error: "That didn’t go through, so you’re still signed in. Try again." };

describe("Settings, Sign out", () => {
  it("ends this phone and no other", async () => {
    await signOut();
    expect(asked).toEqual(["local"]);
    expect(lostPhoneIn).toBe(true);
    expect(disk.has(SESSION)).toBe(false);
  });

  it("signs this phone out with no network too", async () => {
    answers = [0];
    await signOut();
    expect(disk.has(SESSION)).toBe(false);
    for (const k of KEPT) expect(disk.has(k), k).toBe(false);
  });

  /* The auth client tries for half a minute to renew it, and then leaves the session where it was. */
  it("and with no network and a token that has run out, which nobody is there to renew: at once, where the phone knows", async () => {
    vi.stubGlobal("navigator", { onLine: false });
    signedIn(-10);
    const from = Date.now();
    await signOut();
    expect(Date.now() - from).toBeLessThan(500);
    expect(disk.has(SESSION)).toBe(false);
    for (const k of KEPT) expect(disk.has(k), k).toBe(false);
  });

  it("and in a moment where it does not, and a renewal that comes after is not written back", async () => {
    vi.useFakeTimers();
    signedIn(-10);
    const out = signOut();
    await vi.advanceTimersByTimeAsync(3100);
    await out;
    expect(disk.has(SESSION)).toBe(false);
    const again = signedIn(3600); /* the same session, a token on */
    disk.delete(SESSION);
    renewed = again;
    await vi.advanceTimersByTimeAsync(40_000);
    expect(disk.has(SESSION)).toBe(false);
    /* and signing in again is another session, which is */
    sessionStore.setItem(SESSION, signedIn(3600, "s-2"));
    expect(disk.has(SESSION)).toBe(true);
  });
});

describe("Settings, Sign out of all devices", () => {
  it("ends every device, this one last", async () => {
    expect(await signOutEverywhere()).toEqual({ ok: true });
    expect(asked[0]).toBe("global");
    expect(lostPhoneIn).toBe(false);
    expect(disk.has(SESSION)).toBe(false);
  });

  it.each([["fails", 503], ["does not answer", 0], ["has had too many", 429]])("when the server %s, says still signed in, and it is true: the next press ends them all", async (_, status) => {
    answers = [status, 204];
    expect(await signOutEverywhere()).toEqual(STILL_IN);
    expect(disk.has(SESSION)).toBe(true);
    expect(lostPhoneIn).toBe(true);
    expect(await signOutEverywhere()).toEqual({ ok: true });
    expect(lostPhoneIn).toBe(false);
    expect(disk.has(SESSION)).toBe(false);
  });

  it("never says it worked where this phone had nothing to end the others with", async () => {
    /* Signed out in another tab. */
    disk.delete(SESSION);
    expect(await signOutEverywhere()).toEqual({ ok: false, out: true });
    expect(asked).toEqual([]);
    /* Ended from another device, and this page has not heard. */
    signedIn();
    answers = [403];
    expect(await signOutEverywhere()).toEqual({ ok: false, out: true });
    expect(lostPhoneIn).toBe(true);
    expect(disk.has(SESSION)).toBe(false);
  });

  it("with a session that ran out: still in while the server is down, out when it says so", async () => {
    vi.useFakeTimers();
    const press = async () => {
      const said = signOutEverywhere();
      await vi.advanceTimersByTimeAsync(60_000);
      return said;
    };
    signedIn(-60);
    expect(await press()).toEqual(STILL_IN);
    expect(disk.has(SESSION)).toBe(true);
    refreshes = 400;
    await vi.advanceTimersByTimeAsync(120_000);
    expect(await press()).toEqual({ ok: false, out: true });
    expect(disk.has(SESSION)).toBe(false);
    expect(lostPhoneIn).toBe(true);
  });

  /* #508 review: the page leaves for /signin, where nothing else would clear these. */
  it("what this phone kept for the account goes with it, and stays while it is still signed in", async () => {
    answers = [500, 204];
    await signOutEverywhere();
    for (const k of KEPT) expect(disk.has(k), k).toBe(true);
    await signOutEverywhere();
    for (const k of KEPT) expect(disk.has(k), k).toBe(false);
    // The phone's own settings are not the account's.
    expect(disk.get("ethos.theme")).toBe("dark");
  });
});
