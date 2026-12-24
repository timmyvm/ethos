import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { authServer } from "./test-stubs/auth-server";
import { fakeStorage } from "./test-stubs/indexed-db";

/*
 * Two browsers and one person. They record in the first (the iPhone app, most often),
 * and give an email there. The link opens in the second, where they are confirmed and
 * pick a password, and that ends the first one's session (supabase/auth, user.go
 * UpdatePassword). Nobody told the first one anything: it said "Check your inbox" for
 * good, to a guest who was no longer one.
 *
 * On the auth library itself, against a server that behaves as its source says.
 */
const KEY = "sb-supabase-auth-token";
const EMAIL = "sam@example.com";
let server: ReturnType<typeof authServer>;
let disk: Storage;
let clock: number;

async function app({ native = true } = {}) {
  vi.resetModules();
  vi.stubGlobal("window", { location: { origin: "https://speakethos.com", pathname: "/signup", search: "" }, ...(native ? { Capacitor: { isNativePlatform: () => true, getPlatform: () => "ios" } } : {}) });
  return { ...(await import("./auth")), ...(await import("./supabase-browser")), ...(await import("./email-asked")), ...(await import("./email-news")), ...(await import("./clear-phone")) };
}
const held = () => JSON.parse(disk.getItem(KEY) ?? "null") as { user: { id: string; is_anonymous: boolean; email?: string } } | null;
async function said<T>(ask: () => Promise<T>): Promise<T> {
  let over = false;
  const p = ask().finally(() => { over = true; });
  p.catch(() => {});
  for (let i = 0; i < 240 && !over; i++) await vi.advanceTimersByTimeAsync(500);
  return p;
}
const later = (minutes: number) => vi.setSystemTime(Date.now() + minutes * 60_000);

/** Sam, with one recording and no account, on this phone. */
async function guest(seconds = 3600) {
  const b = server.browser();
  await server.signIn(b, { id: "sam" }, seconds);
  disk.setItem(KEY, b.disk.get(KEY)!);
}

beforeEach(() => {
  vi.stubEnv("NEXT_PUBLIC_SUPABASE_URL", "http://supabase.local");
  vi.stubEnv("NEXT_PUBLIC_SUPABASE_ANON_KEY", "anon");
  vi.stubEnv("NEXT_PUBLIC_SITE_URL", "https://speakethos.com");
  vi.spyOn(console, "error").mockImplementation(() => {});
  vi.spyOn(console, "warn").mockImplementation(() => {});
  clock = Date.parse("2026-12-24T09:00:00Z");
  vi.useFakeTimers({ now: clock });
  server = authServer(KEY);
  disk = fakeStorage();
  vi.stubGlobal("fetch", server.fetch);
  vi.stubGlobal("localStorage", disk);
  vi.stubGlobal("sessionStorage", fakeStorage());
  vi.stubGlobal("navigator", { userAgent: "Mozilla/5.0 (iPhone)", onLine: true });
});
afterEach(() => {
  vi.useRealTimers();
  vi.unstubAllGlobals();
  vi.unstubAllEnvs();
  vi.restoreAllMocks();
});

describe("the link the app sends", () => {
  it("says it came from the app, as every other one it sends does, and the web's does not", async () => {
    await guest();
    let { createAccount, sendReset } = await app();
    await createAccount(EMAIL, "", "/");
    expect(server.letters[0].land).toBe("https://speakethos.com/auth/reset?first=1&next=%2F&from=app");
    server.users.set("tim", { id: "tim", email: "tim@example.com", is_anonymous: false, password: "x", providers: ["email"] });
    await sendReset("tim@example.com");
    expect(server.letters[1].land).toBe("https://speakethos.com/auth/reset?from=app");
    later(2);
    ({ createAccount, sendReset } = await app({ native: false }));
    await createAccount(EMAIL, "", "/");
    await sendReset("tim@example.com");
    expect(server.letters.slice(2).map((l) => l.land)).toEqual(["https://speakethos.com/auth/reset?first=1&next=%2F", "https://speakethos.com/auth/reset"]);
  });
});

describe("what the first phone hears", () => {
  it("nothing, for somebody who has given no email, and it does not ask", async () => {
    await guest();
    const { emailNews } = await app();
    expect(await emailNews()).toBeNull();
    expect(server.asked).toEqual([]);
  });

  it("nothing yet, while the letter is on its way: one question, and still a guest", async () => {
    await guest();
    const { createAccount, emailNews } = await app();
    await createAccount(EMAIL, "");
    server.asked.length = 0;
    expect(await emailNews()).toBeNull();
    expect(server.asked).toEqual(["GET /user"]);
    expect(held()!.user.is_anonymous).toBe(true);
  });

  it("the password is still to pick, once the link has been opened and no more than that: it can be picked here", async () => {
    await guest();
    const { createAccount, emailNews, followNews, setNewPassword } = await app();
    await createAccount(EMAIL, "");
    const safari = server.browser();
    expect(server.openLetter(safari, EMAIL)).toMatch(/from=app$/);
    expect(await emailNews()).toBe("password");
    expect(await followNews("password", "/you")).toBe("/auth/reset?first=1&next=%2Fyou");
    /* the same person, and this phone knows they are an account now */
    expect(held()!.user).toMatchObject({ id: "sam", email: EMAIL, is_anonymous: false });
    /* asked for once: somebody who went on without it is not taken back to it */
    expect(await emailNews()).toBeNull();
    /* and picked here, it is the one */
    expect(await setNewPassword("my red bike", EMAIL)).toEqual({ ok: true });
    expect(server.users.get("sam")!.password).toBe("my red bike");
  });

  it("to sign in, once it has been picked in the other browser: the address is kept, and it is the same person with the same recordings", async () => {
    await guest();
    const { createAccount, emailNews, followNews, emailAsked, signIn } = await app();
    await createAccount(EMAIL, "", "/");
    const safari = server.browser();
    server.openLetter(safari, EMAIL);
    await safari.db.auth.updateUser({ password: "my red bike" });
    expect(await emailNews()).toBe("signin");
    expect(await followNews("signin", "/")).toBe("/signin?next=%2F");
    expect(held()).toBeNull();
    expect(emailAsked()).toMatchObject({ user: "sam", email: EMAIL });
    expect(await signIn(EMAIL, "my red bike")).toEqual({ ok: true, account: "existing" });
    expect(held()!.user.id).toBe("sam");
  });

  it("the same, picked after this phone had already heard of the first half", async () => {
    await guest();
    const { createAccount, emailNews, followNews } = await app();
    await createAccount(EMAIL, "");
    const safari = server.browser();
    server.openLetter(safari, EMAIL);
    await followNews((await emailNews()) as "password", null);
    await safari.db.auth.updateUser({ password: "my red bike" });
    expect(await emailNews()).toBe("signin");
  });

  it("the same, opened again long after: the token has run out, and the address is still known", async () => {
    await guest(60);
    const first = await app();
    await first.createAccount(EMAIL, "");
    const safari = server.browser();
    server.openLetter(safari, EMAIL);
    await safari.db.auth.updateUser({ password: "my red bike" });
    later(90);
    const { emailNews, followNews, emailAsked } = await app();
    expect(await said(emailNews)).toBe("gone");
    expect(await followNews("gone", "/you")).toBe("/signin?next=%2Fyou");
    expect(emailAsked()?.email).toBe(EMAIL);
  });

  it.each(["drop", 503] as const)("nothing it can act on, when nobody answers (%s): everything is as it was, and it hears the next time", async (how) => {
    for (const seconds of [3600, 60]) {
      server = authServer(KEY);
      vi.stubGlobal("fetch", server.fetch);
      await guest(seconds);
      const { createAccount, emailNews } = await app();
      await createAccount(EMAIL, "");
      const safari = server.browser();
      server.openLetter(safari, EMAIL);
      await safari.db.auth.updateUser({ password: "my red bike" });
      later(5);
      server.quiet = how;
      expect(await said(emailNews)).toBe("unheard");
      expect(held()!.user).toMatchObject({ id: "sam", is_anonymous: true });
      server.quiet = null;
      later(2);
      expect(await said(emailNews)).toBe(seconds === 60 ? "gone" : "signin");
    }
  });

  it("nothing, for somebody who has linked Google since: there is no password to pick", async () => {
    await guest();
    const { createAccount, emailNews, emailAsked } = await app();
    await createAccount(EMAIL, "");
    Object.assign(server.users.get("sam")!, { is_anonymous: false, email: EMAIL, providers: ["google"] });
    expect(await emailNews()).toBeNull();
    expect(emailAsked()).toBeNull();
  });

  it("nothing, once somebody else is in on this phone, and the letter is forgotten", async () => {
    await guest();
    const { createAccount, emailNews, emailAsked } = await app();
    await createAccount(EMAIL, "");
    const b = server.browser();
    await server.signIn(b, { id: "tim", email: "tim@example.com", is_anonymous: false, providers: ["email"] });
    disk.setItem(KEY, b.disk.get(KEY)!);
    expect(await emailNews()).toBeNull();
    expect(emailAsked()).toBeNull();
  });

  it("nothing after a sign-out: the next sign-in is not told of a password nobody has picked", async () => {
    await guest();
    const { createAccount, emailNews, emailAsked, signOut } = await app();
    await createAccount(EMAIL, "");
    await signOut();
    expect(emailAsked()).toBeNull();
    expect(await emailNews()).toBeNull();
  });
});

describe("a recording made here in the meantime", () => {
  it("is never filed under a stranger: nobody new is made on a phone whose guest has become an account", async () => {
    await guest(60);
    const { createAccount, ensureSession } = await app();
    await createAccount(EMAIL, "");
    const safari = server.browser();
    server.openLetter(safari, EMAIL);
    await safari.db.auth.updateUser({ password: "my red bike" });
    later(5);
    server.asked.length = 0;
    /* the ladder tries more than once: the first finds the token over, and the next finds no session at all */
    for (let i = 0; i < 3; i++) await expect(said(ensureSession), `try ${i + 1}`).rejects.toBeTruthy();
    expect(server.asked).not.toContain("POST /signup");
  });
});

describe("another letter", () => {
  it("to the same address inside the minute is the one that is on its way", async () => {
    await guest();
    const { createAccount, JUST_SENT_NOTE } = await app();
    expect(await createAccount(EMAIL, "")).toEqual({ ok: true, checkInbox: true });
    vi.setSystemTime(Date.now() + 20_000);
    expect(await createAccount("Sam@example.com ", "")).toEqual({ ok: true, checkInbox: true, note: JUST_SENT_NOTE, wait: 40 });
    expect(server.letters).toHaveLength(1);
  });

  it("to a mistyped one put right has not gone, and is not said to have: how long until it can", async () => {
    await guest();
    const { createAccount, ONE_A_MINUTE, emailAsked } = await app();
    await createAccount("sam@exmaple.com", "");
    vi.setSystemTime(Date.now() + 15_000);
    expect(await createAccount(EMAIL, "")).toEqual({ ok: false, error: ONE_A_MINUTE, wait: 45 });
    expect(emailAsked()?.email).toBe("sam@exmaple.com");
    vi.setSystemTime(Date.now() + 45_000);
    expect(await createAccount(EMAIL, "")).toEqual({ ok: true, checkInbox: true });
    expect(server.letters.map((l) => [l.to, l.spent])).toEqual([["sam@exmaple.com", true], [EMAIL, false]]);
    expect(emailAsked()?.email).toBe(EMAIL);
  });

  it("after the minute goes, and is the only one that works", async () => {
    await guest();
    const { createAccount } = await app();
    await createAccount(EMAIL, "");
    vi.setSystemTime(Date.now() + 60_000);
    expect(await createAccount(EMAIL, "")).toEqual({ ok: true, checkInbox: true });
    expect(server.letters.map((l) => l.spent)).toEqual([true, false]);
  });

  it("asked for once the link has been opened elsewhere goes on to what is left instead", async () => {
    await guest();
    let { createAccount } = await app();
    await createAccount(EMAIL, "", "/");
    later(2);
    const safari = server.browser();
    server.openLetter(safari, EMAIL);
    expect(await createAccount(EMAIL, "", "/")).toEqual({ ok: true, go: "/auth/reset?first=1&next=%2F" });
    expect(held()!.user.is_anonymous).toBe(false);
    /* and with the password picked there, to the sign-in */
    Object.assign(server.users.get("sam")!, { is_anonymous: true, email: "", providers: [] });
    await guest();
    ({ createAccount } = await app());
    later(2);
    await createAccount(EMAIL, "", "/");
    server.openLetter(safari, EMAIL);
    await safari.db.auth.updateUser({ password: "my red bike" });
    expect(await createAccount(EMAIL, "", "/")).toEqual({ ok: false, go: "/signin?next=%2F" });
    expect(held()).toBeNull();
  });
});

describe("a forgotten password", () => {
  const ASKED = ["tim@example.com", "nobody@example.com"];
  /** Everything that comes back to the page, for an address with an account and for one without. */
  async function both(before: (send: (to: string) => Promise<unknown>, to: string) => Promise<unknown>) {
    const said: unknown[] = [];
    for (const to of ASKED) {
      server = authServer(KEY);
      server.users.set("tim", { id: "tim", email: ASKED[0], is_anonymous: false, password: "x", providers: ["email"] });
      vi.stubGlobal("fetch", server.fetch);
      const { sendReset } = await app({ native: false });
      said.push(await before(sendReset, to));
    }
    return said;
  }

  it("says the same whether the address has an account or not: the first time, and again inside the minute", async () => {
    const [has, hasNot] = await both(async (send, to) => [await send(to), await send(to)]);
    expect(has).toEqual(hasNot);
    expect(has).toEqual([{ ok: true, checkInbox: true }, { ok: true, checkInbox: true }]);
  });

  it("and with nobody there, says so to both", async () => {
    const [has, hasNot] = await both(async (send, to) => { server.quiet = "drop"; vi.stubGlobal("navigator", { userAgent: "x", onLine: false }); return send(to); });
    expect(has).toEqual(hasNot);
    expect(has).toMatchObject({ ok: false, error: "You’re offline. Connect, then try again." });
  });

  it("but never says a letter is on its way when the post has stopped for everybody", async () => {
    const [has] = await both(async (send, to) => { server.postFull = true; return send(to); });
    expect(has).toEqual({ ok: false, error: "Ethos can’t send another email just yet. Try again in a few minutes." });
  });
});
