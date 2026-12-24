import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { authServer } from "./test-stubs/auth-server";
import { fakeStorage } from "./test-stubs/indexed-db";

/*
 * Who somebody is comes from the session their phone holds, and never from a question
 * that got no answer. Four roads took silence for nobody: a guest's Continue with Google
 * made a new, empty account over the only session that could open what they had recorded;
 * their email was turned away for want of a password; a good link was called expired;
 * and a recording made on an account whose token had run out was filed under a stranger.
 *
 * On the auth library itself, against a server that behaves as its source says.
 */
const h = vi.hoisted(() => ({ made: [] as { auth: { stopAutoRefresh: () => Promise<void> } }[] }));
vi.mock("@supabase/supabase-js", async (original) => {
  const real = await original<typeof import("@supabase/supabase-js")>();
  return { ...real, createClient: ((...how: Parameters<typeof real.createClient>) => { const db = real.createClient(...how); h.made.push(db); return db; }) as typeof real.createClient };
});

const KEY = "sb-supabase-auth-token";
let server: ReturnType<typeof authServer>;
let disk: Storage;

/** This phone's own modules, started afresh on what is on its disk, as a page load is. */
async function phone(native = false) {
  vi.resetModules();
  vi.stubGlobal("localStorage", disk);
  vi.stubGlobal("sessionStorage", fakeStorage());
  vi.stubGlobal("window", { location: { origin: "https://speakethos.com", pathname: "/signup", search: "" }, ...(native ? { Capacitor: { isNativePlatform: () => true, getPlatform: () => "ios" } } : {}) });
  vi.stubGlobal("navigator", { userAgent: "Mozilla/5.0 (iPhone)", onLine: server.quiet !== "drop" });
  return { ...(await import("./auth")), ...(await import("./supabase-browser")), ...(await import("./email-asked")) };
}
const held = () => JSON.parse(disk.getItem(KEY) ?? "null") as { user: { id: string; is_anonymous: boolean } } | null;
/** Somebody is signed in on this phone, with this many seconds left of their token. */
async function on(who: { id: string; email?: string; is_anonymous?: boolean; password?: string; providers?: string[] }, seconds = 3600) {
  const b = server.browser();
  await server.signIn(b, who, seconds);
  disk.setItem(KEY, b.disk.get(KEY)!);
}
const GUEST = { id: "guest" };
const TIM = { id: "tim", email: "tim@example.com", is_anonymous: false, password: "my red bike", providers: ["email"] };
const LAPSED = -60;

beforeEach(() => {
  vi.stubEnv("NEXT_PUBLIC_SUPABASE_URL", "http://supabase.local");
  vi.stubEnv("NEXT_PUBLIC_SUPABASE_ANON_KEY", "anon");
  vi.stubEnv("NEXT_PUBLIC_SITE_URL", "https://speakethos.com");
  vi.spyOn(console, "error").mockImplementation(() => {});
  vi.spyOn(console, "warn").mockImplementation(() => {});
  server = authServer(KEY);
  disk = fakeStorage();
  vi.stubGlobal("fetch", server.fetch);
});
afterEach(() => {
  /* A client goes on keeping its session fresh, and reads the phone as it is then (lib/store.ts), which would be the next test's. */
  for (const db of h.made.splice(0)) void db.auth.stopAutoRefresh();
  vi.useRealTimers();
  vi.unstubAllGlobals();
  vi.unstubAllEnvs();
  vi.restoreAllMocks();
});
/** What it says, once the waits the auth library puts between its own tries have gone by. */
async function said<T>(ask: () => Promise<T>): Promise<T> {
  if (!vi.isFakeTimers()) vi.useFakeTimers({ now: Date.now() });
  let over = false;
  const p = ask().finally(() => { over = true; });
  p.catch(() => {});
  for (let i = 0; i < 240 && !over; i++) await vi.advanceTimersByTimeAsync(500);
  return p;
}

describe("a question that got no answer", () => {
  it.each(["one read dropped", "every read answering 503"] as const)("leaves a guest a guest: %s", async (how) => {
    await on(GUEST);
    if (how === "one read dropped") server.drops = "GET /user"; else server.quiet = 503;
    const { sessionState } = await phone();
    expect(await sessionState()).toEqual({ signedIn: true, anonymous: true, email: "" });
  });

  it("does not call a good link expired: the session it brought is on the phone", async () => {
    await on(TIM);
    server.drops = "GET /user";
    const { sessionState, resetReady } = await phone();
    const who = await sessionState();
    expect(who).toEqual({ signedIn: true, anonymous: false, email: TIM.email });
    expect(resetReady(who, true, "https://speakethos.com/auth/reset?first=1#access_token=x&type=email_change")).toBe(true);
  });

  it("keeps them who they are with a token that has run out and nobody there to renew it", async () => {
    for (const [who, state] of [[GUEST, { signedIn: true, anonymous: true, email: "" }], [TIM, { signedIn: true, anonymous: false, email: TIM.email }]] as const) {
      await on(who, LAPSED);
      server.quiet = "drop";
      const { sessionState, localSessionState } = await phone();
      expect(await said(sessionState)).toEqual(state);
      expect(await said(localSessionState)).toEqual(state);
    }
  });

  it("is not the same as the server's own word that the session is over", async () => {
    await on(TIM);
    const { sessionState, sessionOver } = await phone();
    /* signed out everywhere, from another phone */
    const other = server.browser();
    await server.signIn(other, TIM);
    await other.db.auth.updateUser({ password: "another one" });
    expect(await sessionState()).toEqual({ signedIn: false, anonymous: false, email: null });
    expect(sessionOver({ name: "AuthRetryableFetchError", status: 503 })).toBe(false);
    expect(sessionOver({ name: "AuthUnknownError" })).toBe(false);
    expect(sessionOver({ status: 429, code: "over_request_rate_limit" })).toBe(false);
    expect(sessionOver({ status: 400, code: "refresh_token_not_found" })).toBe(true);
  });
});

describe("Continue with Google, on a phone with a recording and no account", () => {
  it("links to the guest, and asks the network nothing about who that is", async () => {
    await on(GUEST);
    server.drops = "GET /user";
    const { signInWithGoogle, readOAuthAttempt } = await phone();
    expect(await signInWithGoogle("signup", "/", undefined, 1)).toEqual({ ok: true });
    expect(server.asked).toEqual(["GET /user/identities/authorize"]);
    /* whose it was goes with them, so the page they come back to knows whether it came along */
    expect(readOAuthAttempt()).toMatchObject({ mode: "signup", recordings: 1, guest: "guest" });
  });

  it("goes nowhere when the session cannot be read, and says why", async () => {
    await on(GUEST, LAPSED);
    server.quiet = "drop";
    const { signInWithGoogle, readOAuthAttempt, AUTH_OFFLINE } = await phone();
    expect(await said(() => signInWithGoogle("signup", "/"))).toEqual({ ok: false, error: AUTH_OFFLINE });
    expect(readOAuthAttempt()).toBeNull();
    expect(held()?.user.id).toBe("guest");
  });

  it("is a sign-in for somebody with nothing here", async () => {
    const { signInWithGoogle, readOAuthAttempt } = await phone();
    expect(await signInWithGoogle("signup", "/")).toEqual({ ok: true });
    expect(server.asked).toEqual([]);
    expect(readOAuthAttempt()?.guest).toBeUndefined();
  });
});

describe("Send me the link", () => {
  it("goes to a guest's email whatever becomes of a question about who they are", async () => {
    await on(GUEST);
    server.drops = "GET /user";
    const { createAccount } = await phone();
    expect(await createAccount("sam@example.com", "", "/")).toEqual({ ok: true, checkInbox: true });
    expect(server.letters).toMatchObject([{ to: "sam@example.com", user: "guest" }]);
  });

  it.each([3600, LAPSED])("with no signal says so, and never asks for a password the form has not got (%s seconds of token left)", async (seconds) => {
    await on(GUEST, seconds);
    server.quiet = "drop";
    const { createAccount, AUTH_OFFLINE } = await phone();
    expect(await said(() => createAccount("sam@example.com", ""))).toEqual({ ok: false, error: AUTH_OFFLINE });
    expect(server.letters).toEqual([]);
  });
});

describe("a recording on its way up", () => {
  it("gets a guest of its own on a phone nobody is on", async () => {
    const { ensureSession } = await phone();
    expect(await ensureSession()).toEqual(expect.any(String));
    expect(held()?.user.is_anonymous).toBe(true);
  });

  it("never has one written over an account whose token could not be renewed", async () => {
    await on(TIM, LAPSED);
    server.down = "POST /token";
    const { ensureSession } = await phone();
    await expect(said(ensureSession)).rejects.toMatchObject({ status: 503 });
    expect(server.asked).not.toContain("POST /signup");
    expect(held()?.user.id).toBe("tim");
  });
});
