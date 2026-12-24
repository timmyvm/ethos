import { afterEach, describe, expect, it, vi } from "vitest";

/* A stand-in Supabase client whose Google calls fail, so the failure
   paths of signInWithGoogle can be watched from outside. */
const fake = vi.hoisted(() => ({
  anonymous: false,
  error: null as null | { message: string },
  /** What updateUser (the guest's email attach) answers with. */
  updateError: null as null | { message: string },
  /** Where each call asked the auth server to send the person back. */
  redirects: [] as { call: string; to: string | undefined }[],
  /** The user metadata each sign-up asked to keep. */
  signUpData: [] as unknown[],
}));
vi.mock("./supabase-browser", () => ({
  supabaseBrowser: () => ({
    auth: {
      getUser: async () => ({ data: { user: { id: "user-1", is_anonymous: fake.anonymous } }, error: null }),
      linkIdentity: async (a: { options?: { redirectTo?: string } }) => {
        fake.redirects.push({ call: "linkIdentity", to: a.options?.redirectTo });
        return { error: fake.error };
      },
      signInWithOAuth: async (a: { options?: { redirectTo?: string } }) => {
        fake.redirects.push({ call: "signInWithOAuth", to: a.options?.redirectTo });
        return { error: fake.error };
      },
      updateUser: async (_: unknown, o?: { emailRedirectTo?: string }) => {
        fake.redirects.push({ call: "updateUser", to: o?.emailRedirectTo });
        return { data: { user: null }, error: fake.updateError };
      },
      signUp: async (a: { options?: { emailRedirectTo?: string; data?: unknown } }) => {
        fake.redirects.push({ call: "signUp", to: a.options?.emailRedirectTo });
        fake.signUpData.push(a.options?.data);
        return { error: null };
      },
      getSession: async () => ({ data: { session: { access_token: "tok", user: { id: "user-1", is_anonymous: fake.anonymous } } }, error: null }),
      signOut: async () => ({ error: null }),
    },
  }),
}));

import {
  attemptStartedOn,
  createAccount,
  deleteAccount,
  OAUTH_KEY,
  signInWithGoogle,
  callbackCarriesSession,
  callbackProblem,
  emailProblem,
  MIN_PASSWORD,
  OAUTH_TTL_MS,
  parseOAuthAttempt,
  passwordProblem,
  resetReady,
  safeReturnPath,
  signIn,
  signOut,
  withNext,
  callbackScreen,
  humanise,
  AUTH_NO_ANSWER,
  AUTH_OFFLINE,
  AUTH_SERVER_FAILED,
  GOOGLE_DIDNT_OPEN,
  SIGN_IN_FAILED,
} from "./auth";
import { setTesterSink } from "./tester-signal";
import { EMAIL_ASKED_KEY, emailAskedFor } from "./email-asked";
import { CUE_KEY, WARMUP_SKIPPED_KEY } from "./cue-keys";
import { KEPT_STORE } from "./held";
import { SAY_KEY } from "./say-keys";
import { EMPTY_ANSWERS, writeOnboarding, type Answers } from "./answers";
import { WALK_PARAM, decodeWalk } from "./walk-carry";
import { FIRST_TOUCH_KEY } from "./first-touch";

describe("password rules", () => {
  it("asks for length, and no composition rule", () => {
    expect(passwordProblem("b9".repeat(MIN_PASSWORD / 2) + "k")).toBeNull();
    // Eight of one letter is one of the passwords everyone tries (#455).
    expect(passwordProblem("a".repeat(MIN_PASSWORD))).not.toBeNull();
    // No composition rule: a long simple passphrase is fine, which is
    // the point — "one symbol, one digit" pushes people to Password1!.
    expect(passwordProblem("correct horse battery staple")).toBeNull();
  });

  it("rejects a short one with the reason, not a red border", () => {
    expect(passwordProblem("short")).toContain(String(MIN_PASSWORD));
  });
});

describe("signing in checks the fields before the server does", () => {
  // The forms are noValidate (auth-19): the browser's bubble no longer
  // runs, so these are what an empty or malformed sign-in hears, and
  // `field` is how the form knows which input to mark and refocus.
  it("names a malformed address and points at the email field", async () => {
    expect(await signIn("tim", "a long password")).toEqual({
      ok: false,
      error: expect.stringMatching(/email/),
      field: "email",
    });
  });

  it("asks for the password when it is empty", async () => {
    expect(await signIn("tim@speakethos.com", "")).toEqual({
      ok: false,
      error: "Enter your password.",
      field: "password",
    });
  });
});

describe("email rules", () => {
  it("accepts an ordinary address", () => {
    expect(emailProblem("tim@speakethos.com")).toBeNull();
    expect(emailProblem("  tim@speakethos.com  ")).toBeNull();
  });

  it("rejects what obviously isn't one", () => {
    expect(emailProblem("tim")).not.toBeNull();
    expect(emailProblem("tim@localhost")).not.toBeNull();
    expect(emailProblem("")).not.toBeNull();
  });
});

/*
 * "After trying with Google, after you click out you can't click back
 * into sign in with Google" (25 Sep). The button half lives in
 * lib/use-oauth-return.ts and scripts/check-google-return.mjs; these are
 * the callback half: reading what came back, and where to send them.
 */
describe("the Google round trip, coming back", () => {
  const CB = "https://speakethos.com/auth/callback";

  it("reads a cancel at Google as Google not finishing, not a used link", () => {
    // Supabase puts the error in the query or the fragment depending on
    // the flow; the query wins, as it does in the client.
    expect(callbackProblem(`${CB}?error=access_denied&error_description=The+user+denied+the+request`)).toEqual({ kind: "google" });
    expect(callbackProblem(`${CB}#error=access_denied&error_code=access_denied`)).toEqual({ kind: "google" });
    expect(callbackProblem(`${CB}?error=server_error`)).toEqual({ kind: "google" });
  });

  it("keeps an expired email link as a link problem", () => {
    expect(
      callbackProblem(`${CB}#error=access_denied&error_code=otp_expired&error_description=Email+link+is+invalid+or+has+expired`)
    ).toEqual({ kind: "link" });
  });

  it("says plainly when the Google account belongs to someone else", () => {
    const p = callbackProblem(`${CB}#error=server_error&error_code=identity_already_exists&error_description=Identity+is+already+linked+to+another+user`);
    expect(p.kind).toBe("taken");
    if (p.kind === "taken") expect(p.message).toMatch(/Sign in with it/);
  });

  it("always has a screen for a taken Google account, never a wait with nothing to tap", () => {
    // GoogleTakenSwitch covers it while it signs in; this is what is left
    // when the switch lets go, or has already run for this attempt.
    const taken = `${CB}?next=%2Frep#error_code=identity_already_exists&error_description=Identity+is+already+linked+to+another+user`;
    expect(callbackScreen(callbackProblem(taken))).toBe("taken");
    expect(callbackScreen(callbackProblem(`${CB}?error=access_denied`))).toBe("google");
    expect(callbackScreen(callbackProblem(`${CB}#error_code=otp_expired`))).toBe("stale");
    expect(callbackScreen(callbackProblem(CB))).toBeNull();
  });

  it("sees nothing wrong in a clean return or a session in the URL", () => {
    expect(callbackProblem(CB)).toEqual({ kind: "none" });
    expect(callbackProblem(`${CB}#access_token=a&refresh_token=r&expires_in=3600&token_type=bearer`)).toEqual({ kind: "none" });
    expect(callbackProblem("not a url")).toEqual({ kind: "none" });
  });

  it("knows when a session is on its way in", () => {
    expect(callbackCarriesSession(`${CB}#access_token=a&refresh_token=r`)).toBe(true);
    expect(callbackCarriesSession(`${CB}?code=abc`)).toBe(true);
    expect(callbackCarriesSession(`${CB}?error=access_denied`)).toBe(false);
    expect(callbackCarriesSession(CB)).toBe(false);
  });

  it("only ever sends them back to a path on this site", () => {
    expect(safeReturnPath("/signup")).toBe("/signup");
    expect(safeReturnPath("/welcome/name?next=%2F")).toBe("/welcome/name?next=%2F");
    expect(safeReturnPath("//evil.example")).toBeNull();
    expect(safeReturnPath("/\\evil.example")).toBeNull();
    expect(safeReturnPath("https://evil.example")).toBeNull();
    // Never back to the callback itself, which would loop.
    expect(safeReturnPath("/auth/callback")).toBeNull();
    expect(safeReturnPath(42)).toBeNull();
  });

  it("remembers the attempt for this round trip and no longer", () => {
    const now = 1_000_000_000;
    const raw = (o: object) => JSON.stringify(o);
    expect(parseOAuthAttempt(raw({ from: "/signin", mode: "signin", at: now - 1000 }), now)).toEqual({ from: "/signin", mode: "signin", at: now - 1000 });
    expect(parseOAuthAttempt(raw({ from: "/signin", mode: "signin", at: now - OAUTH_TTL_MS - 1 }), now)).toBeNull();
    expect(parseOAuthAttempt(raw({ from: "//evil.example", mode: "signin", at: now }), now)).toBeNull();
    expect(parseOAuthAttempt(raw({ from: "/signup", mode: "admin", at: now }), now)).toBeNull();
    expect(parseOAuthAttempt("{not json", now)).toBeNull();
    expect(parseOAuthAttempt(null, now)).toBeNull();
  });
});

describe("the Google attempt, remembered and forgotten", () => {
  const store = new Map<string, string>();
  const install = (pathname: string) => {
    store.clear();
    vi.stubGlobal("window", { location: { pathname, search: "", origin: "https://speakethos.com" } });
    vi.stubGlobal("sessionStorage", {
      getItem: (k: string) => store.get(k) ?? null,
      setItem: (k: string, v: string) => void store.set(k, v),
      removeItem: (k: string) => void store.delete(k),
    });
  };
  afterEach(() => {
    vi.unstubAllGlobals();
    fake.anonymous = false;
    fake.error = null;
  });

  it("keeps the attempt when the browser is on its way to Google", async () => {
    install("/signup");
    expect(await signInWithGoogle("signup")).toEqual({ ok: true });
    expect(JSON.parse(store.get(OAUTH_KEY) ?? "{}").from).toBe("/signup");
  });

  it("forgets it when the call fails, so a later callback is not read as a Google return", async () => {
    install("/signin");
    fake.error = { message: "Request rate limit reached" };
    const r = await signInWithGoogle("signin");
    expect(r.ok).toBe(false);
    expect(store.has(OAUTH_KEY)).toBe(false);
  });

  it("forgets it when linking to an anonymous session fails too", async () => {
    install("/welcome");
    fake.anonymous = true;
    fake.error = { message: "Manual linking is disabled" };
    const r = await signInWithGoogle("signup");
    expect(r).toEqual({ ok: false, error: expect.stringMatching(/email/) });
    expect(store.has(OAUTH_KEY)).toBe(false);
  });

  it("knows which page an attempt started on, whatever its query", () => {
    const at = Date.now();
    expect(attemptStartedOn({ from: "/welcome/name", mode: "signup", at }, "/welcome/name")).toBe(true);
    expect(attemptStartedOn({ from: "/welcome/name?next=%2Frep%2Fr1", mode: "signup", at }, "/welcome/name")).toBe(true);
    expect(attemptStartedOn({ from: "/welcome/names", mode: "signup", at }, "/welcome/name")).toBe(false);
    expect(attemptStartedOn({ from: "/signup", mode: "signup", at }, "/welcome/name")).toBe(false);
    expect(attemptStartedOn(null, "/welcome/name")).toBe(false);
  });
});

/*
 * The paywall's account ask promises the person comes back to the sheet
 * ("paywall=1"). Every way through sign-up has to carry that `next` to
 * the page the confirmation link or Google lands on, or they end on
 * Today with the sheet gone.
 */
describe("sign-up carries where to come back to", () => {
  const next = "/you?paywall=1";
  const encoded = encodeURIComponent(next);
  afterEach(() => {
    vi.unstubAllGlobals();
    fake.anonymous = false;
    fake.error = null;
    fake.redirects = [];
  });
  const install = () => {
    vi.stubGlobal("window", { location: { pathname: "/signup", search: `?next=${encoded}`, origin: "https://speakethos.com" } });
    vi.stubGlobal("sessionStorage", { getItem: () => null, setItem: () => {}, removeItem: () => {} });
  };

  it("adds a safe next to a path, keeping the query it has", () => {
    expect(withNext("/auth/reset?first=1", next)).toBe(`/auth/reset?first=1&next=${encoded}`);
    expect(withNext("/auth/callback", next)).toBe(`/auth/callback?next=${encoded}`);
  });

  it("drops a next that could leave the site or loop", () => {
    expect(withNext("/auth/callback", "//evil.com")).toBe("/auth/callback");
    expect(withNext("/auth/callback", "/.//evil.com")).toBe("/auth/callback");
    expect(withNext("/auth/callback", "https://evil.com/x")).toBe("/auth/callback");
    expect(withNext("/auth/callback", "/signup?next=%2Fyou")).toBe("/auth/callback");
    expect(withNext("/auth/callback", null)).toBe("/auth/callback");
  });

  it("sends an anonymous session's confirmation link to the password page with next", async () => {
    install();
    fake.anonymous = true;
    expect(await createAccount("a@b.co", "", next)).toEqual({ ok: true, checkInbox: true });
    expect(fake.redirects).toEqual([{ call: "updateUser", to: `https://speakethos.com/auth/reset?first=1&next=${encoded}` }]);
  });

  it("sends a fresh sign-up's confirmation link to the callback with next", async () => {
    install();
    expect(await createAccount("a@b.co", "longenough", next)).toEqual({ ok: true, checkInbox: true, thenSignIn: true });
    expect(fake.redirects).toEqual([{ call: "signUp", to: `https://speakethos.com/auth/callback?next=${encoded}` }]);
  });

  it("asks a sign-up with no guest session to sign in once confirmed, never a guest", async () => {
    install();
    // signUp makes no session, so the floor would ask for an account again.
    expect((await createAccount("a@b.co", "longenough")).thenSignIn).toBe(true);
    fake.anonymous = true;
    expect((await createAccount("a@b.co", "")).thenSignIn).toBeUndefined();
  });

  it("tells the account gate a guest's link is on its way when the server timed out", async () => {
    install();
    const store = new Map<string, string>();
    vi.stubGlobal("localStorage", {
      getItem: (k: string) => store.get(k) ?? null,
      setItem: (k: string, v: string) => void store.set(k, v),
    });
    const quiet = vi.spyOn(console, "error").mockImplementation(() => {});
    fake.anonymous = true;
    fake.updateError = { message: "504: Gateway Timeout" };
    const result = await createAccount("a@b.co", "", next);
    fake.updateError = null;
    quiet.mockRestore();
    expect(result).toMatchObject({ ok: true, checkInbox: true });
    const flag = store.get(EMAIL_ASKED_KEY);
    expect(flag).toBeDefined();
    expect(emailAskedFor(flag!, "user-1")).toBe(true);
  });

  it("sends Google back to the callback with next, linking or signing in", async () => {
    install();
    fake.anonymous = true;
    await signInWithGoogle("signup", next);
    fake.anonymous = false;
    await signInWithGoogle("signin", next);
    expect(fake.redirects).toEqual([
      { call: "linkIdentity", to: `https://speakethos.com/auth/callback?next=${encoded}` },
      { call: "signInWithOAuth", to: `https://speakethos.com/auth/callback?next=${encoded}` },
    ]);
  });

  it("keeps the old landing pages when there is nowhere to come back to", async () => {
    install();
    fake.anonymous = true;
    await createAccount("a@b.co", "");
    expect(fake.redirects[0].to).toBe("https://speakethos.com/auth/reset?first=1");
  });
});

/*
 * The final pass of 18 Nov: signing out forgot the carried cue and the
 * numbers kept between opens, and Say it better's copy of its test
 * (#507, its swaps and the days each was tested) stayed on the phone.
 * Every way out of an account, in one place: a plain sign-out and a
 * deleted account (Sign out everywhere is lib/sign-out.test.ts).
 */
describe("leaving an account forgets what this phone kept for it", () => {
  const disk = new Map<string, string>();
  const kept = () => {
    disk.clear();
    disk.set(KEPT_STORE, JSON.stringify({ v: 1, owner: "user-1", items: { profile: { display_name: "Tim" } } }));
    disk.set(CUE_KEY, JSON.stringify({ uid: "user-1", state: { text: "a sentence of their own words" } }));
    disk.set(WARMUP_SKIPPED_KEY, "2026-11-18");
    disk.set(SAY_KEY, JSON.stringify({ uid: "user-1", states: { "c:1": { step: 1, due: "2026-11-20", at: "2026-11-18T08:00:00.000Z" } } }));
    disk.set("ethos.theme", "dark");
    vi.stubGlobal("localStorage", {
      getItem: (k: string) => disk.get(k) ?? null,
      setItem: (k: string, v: string) => void disk.set(k, v),
      removeItem: (k: string) => void disk.delete(k),
    });
  };
  const accountKeys = [KEPT_STORE, CUE_KEY, WARMUP_SKIPPED_KEY, SAY_KEY];
  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it("a sign-out", async () => {
    kept();
    await signOut();
    for (const k of accountKeys) expect(disk.has(k), k).toBe(false);
    // The phone's own settings are not the account's.
    expect(disk.get("ethos.theme")).toBe("dark");
  });

  it("a deleted account, before the page empties the rest", async () => {
    kept();
    vi.stubGlobal("fetch", async () => new Response(JSON.stringify({ ok: true }), { status: 200 }));
    expect(await deleteAccount()).toEqual({ ok: true });
    for (const k of accountKeys) expect(disk.has(k), k).toBe(false);
  });

  it("a delete that failed keeps them: the account is still here", async () => {
    kept();
    vi.stubGlobal("fetch", async () => new Response("", { status: 502 }));
    expect((await deleteAccount()).ok).toBe(false);
    for (const k of accountKeys) expect(disk.has(k), k).toBe(true);
  });
});

describe("deleting the account, when the server cannot say what happened", () => {
  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it("never tells someone with a plan that nothing happened: the plan is cancelled first", async () => {
    vi.stubGlobal("fetch", async () => {
      throw new TypeError("network");
    });
    const lost = await deleteAccount({ plan: true });
    expect(lost.ok).toBe(false);
    expect(lost.error).toBe("The server didn’t answer. Your account is still here, but your plan may have ended. Try again.");
    vi.stubGlobal("fetch", async () => new Response("<html>gateway</html>", { status: 504 }));
    expect((await deleteAccount({ plan: true })).error).toBe(
      "That didn’t go through. Your account is still here, but your plan may have ended. Try again."
    );
  });

  it("keeps the plain line for an account with no plan", async () => {
    vi.stubGlobal("fetch", async () => {
      throw new TypeError("network");
    });
    expect((await deleteAccount()).error).toBe("The server didn’t answer. Nothing was deleted; try again.");
    vi.stubGlobal("fetch", async () => new Response("", { status: 502 }));
    expect((await deleteAccount()).error).toBe("That didn’t go through. Nothing was deleted.");
  });

  it("says the server's own sentence when it has one", async () => {
    const said = "Your plan is cancelled, but your audio didn't delete. Nothing else was touched; try again.";
    vi.stubGlobal("fetch", async () => new Response(JSON.stringify({ error: said }), { status: 502 }));
    expect((await deleteAccount({ plan: true })).error).toBe(said);
  });
});

/*
 * /auth/reset decides between the password form and "That link has
 * expired". The device that started a save still holds its anonymous
 * session when the save link turns out dead (auth-js keeps the session
 * on a failed URL login), so that session is not a confirmed email.
 */
describe("the password page, after a save link", () => {
  const anon = { signedIn: true, anonymous: true, email: null };
  const real = { signedIn: true, anonymous: false, email: "t@x.co" };
  const out = { signedIn: false, anonymous: false, email: null };
  const dead = "https://speakethos.com/auth/reset?first=1#error=access_denied&error_code=otp_expired&error_description=Email+link+is+invalid+or+has+expired";
  const fine = "https://speakethos.com/auth/reset?first=1";

  it("sends an expired link on the saving device to the expired-link screen", () => {
    expect(resetReady(anon, true, dead)).toBe(false);
  });

  it("still lets a fresh first-password link through", () => {
    expect(resetReady(anon, true, fine)).toBe(true);
    expect(resetReady(real, true, fine)).toBe(true);
  });

  it("lets a confirmed account reopening its used link set a password", () => {
    expect(resetReady(real, true, dead)).toBe(true);
  });

  it("keeps the reset flow to full accounts", () => {
    expect(resetReady(anon, false, fine)).toBe(false);
    expect(resetReady(real, false, fine)).toBe(true);
    expect(resetReady(out, true, fine)).toBe(false);
  });
});

/*
 * Review R1-2: the walk in a web sign-up's link (site audit F2) and the
 * first touch it keeps (F3) had no test that could fail; the redirect
 * test above holds only because its storage has no finished walk. These
 * run createAccount itself, on the web and in the shell.
 */
describe("a sign-up's link and metadata, web and shell (site audit F2, F3)", () => {
  const IG =
    "Mozilla/5.0 (iPhone; CPU iPhone OS 26_5_2 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Mobile/23F84 Instagram 444.0.0.31.65 (iPhone18,3; iOS 26_5_2; en_US; en; scale=3.00; 1206x2622; IABMV/1; 1047335181) NW/7 Safari/604.1";
  const SHELL = "Mozilla/5.0 (iPhone; CPU iPhone OS 26_5_2 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Mobile/15E148 EthosApp/1.0.1";
  const ZOE: Answers = { ...EMPTY_ANSWERS, name: "Zoë", ageBand: "18_24", pains: ["rushing", "fillers"], level: "some" };
  const TOUCH = { source: "instagram", medium: "social", campaign: "p01", content: "hook2", app: "Instagram" };
  const disk = new Map<string, string>();
  /** A browser that walked the introduction to the end, pact made, from a tagged post. */
  const walked = (ua: string, native: boolean) => {
    disk.clear();
    fake.redirects = [];
    fake.signUpData = [];
    vi.stubGlobal("localStorage", {
      getItem: (k: string) => disk.get(k) ?? null,
      setItem: (k: string, v: string) => void disk.set(k, v),
      removeItem: (k: string) => void disk.delete(k),
    });
    vi.stubGlobal("sessionStorage", { getItem: () => null, setItem: () => {}, removeItem: () => {} });
    vi.stubGlobal("navigator", { userAgent: ua });
    vi.stubGlobal("window", {
      location: { pathname: "/signup", search: "", origin: "https://speakethos.com" },
      ...(native ? { Capacitor: { isNativePlatform: () => true, getPlatform: () => "ios" } } : {}),
    });
    writeOnboarding({ answers: ZOE, step: 7, done: true });
    disk.set("ethos.daily", "2");
    disk.set(FIRST_TOUCH_KEY, JSON.stringify(TOUCH));
  };
  afterEach(() => {
    vi.unstubAllGlobals();
    fake.redirects = [];
    fake.signUpData = [];
  });

  it("on the web, the link carries the finished walk and the account keeps the first touch", async () => {
    walked(IG, false);
    expect(await createAccount("zoe@example.com", "correct horse 42")).toMatchObject({ ok: true, checkInbox: true });
    const to = new URL(fake.redirects[0].to!);
    expect(to.pathname).toBe("/auth/callback");
    expect(to.searchParams.get("from")).toBeNull();
    expect(decodeWalk(to.searchParams.get(WALK_PARAM))).toEqual({ answers: ZOE, daily: 2, start: null });
    expect(fake.signUpData[0]).toEqual({ first_touch: TOUCH });
  });

  it("in the shell, the link says from=app, carries no walk, and the account keeps nothing", async () => {
    walked(SHELL, true);
    expect(await createAccount("zoe@example.com", "correct horse 42")).toMatchObject({ ok: true, checkInbox: true });
    const to = new URL(fake.redirects[0].to!);
    expect(to.searchParams.get("from")).toBe("app");
    expect(to.searchParams.has(WALK_PARAM)).toBe(false);
    expect(fake.signUpData[0]).toEqual({});
  });

  it("by the bridge alone, whatever the agent says", async () => {
    walked(IG, true);
    await createAccount("zoe@example.com", "correct horse 42");
    expect(new URL(fake.redirects[0].to!).searchParams.has(WALK_PARAM)).toBe(false);
    expect(fake.signUpData[0]).toEqual({});
  });
});

/*
 * Sign-in failures (the premium-states plan, P4; the B06 finding): the
 * auth server's words are for developers, and humanise used to hand any
 * it did not know straight to the screen ("Failed to fetch", "Database
 * error querying schema"). Now what happened is said in Ethos's words,
 * and the raw message goes to the tester log only.
 */
describe("humanise: every failure in Ethos's words", () => {
  const online = (on: boolean | undefined) => vi.stubGlobal("navigator", on === undefined ? undefined : { onLine: on });
  afterEach(() => vi.unstubAllGlobals());

  it("a fetch that never reached the server, offline: You're offline", () => {
    online(false);
    for (const m of ["Failed to fetch", "Load failed", "NetworkError when attempting to fetch resource."]) {
      expect(humanise(m)).toBe(AUTH_OFFLINE);
    }
    expect(humanise({ name: "AuthRetryableFetchError", message: "{}", status: 0 })).toBe(AUTH_OFFLINE);
    expect(AUTH_OFFLINE).toBe("You’re offline. Connect, then try again.");
  });

  it("the same fetch with the phone online: the server didn't answer, never a claim that the phone is offline", () => {
    online(true);
    expect(humanise("Failed to fetch")).toBe(AUTH_NO_ANSWER);
    expect(humanise({ name: "AuthRetryableFetchError", message: "Load failed", status: 0 })).toBe(AUTH_NO_ANSWER);
  });

  it("a 5xx from the auth server: its failure, said as one", () => {
    online(true);
    expect(humanise({ name: "AuthApiError", message: "Database error querying schema", status: 500 })).toBe(AUTH_SERVER_FAILED);
    expect(humanise({ name: "AuthRetryableFetchError", message: "upstream connect error", status: 503 })).toBe(AUTH_SERVER_FAILED);
    expect(AUTH_SERVER_FAILED).toBe("Ethos’s sign-in server failed. Try again in a minute.");
  });

  it("anything it doesn't know: the default line, with a person to email, never the input", () => {
    online(true);
    expect(SIGN_IN_FAILED).toBe("Ethos couldn’t sign you in. Try again, or email us.");
    for (const m of ["Something odd happened in GoTrue", "Unexpected token '<'", "{}", "", "invalid_grant", "Signups not allowed for this instance"]) {
      expect(humanise(m), m).toBe(SIGN_IN_FAILED);
      expect(humanise({ message: m, status: 400 }), m).toBe(SIGN_IN_FAILED);
    }
  });

  it("never returns an unknown input unchanged (a property over every case it maps)", () => {
    online(true);
    const known = new Set<string>([SIGN_IN_FAILED, AUTH_OFFLINE, AUTH_NO_ANSWER, AUTH_SERVER_FAILED]);
    const inputs = [
      "Failed to fetch",
      "Database error saving new user",
      "Error sending confirmation email",
      "AuthApiError: Request rate limit reached",
      "Invalid login credentials",
      "Email not confirmed",
      "User already registered",
      "Password should be at least 8 characters",
      "something nobody has seen yet",
      "x".repeat(200),
    ];
    for (const m of inputs) {
      const out = humanise(m);
      expect(out, m).not.toBe(m);
      expect(out, m).not.toMatch(/fetch|GoTrue|AuthApiError|schema|grant/i);
      expect(out.length, m).toBeGreaterThan(0);
      if (!/rate limit|invalid login|not confirmed|already registered|password should/i.test(m)) expect(known.has(out), m).toBe(true);
    }
  });

  it("keeps every line it already knew", () => {
    online(true);
    expect(humanise("Invalid login credentials")).toBe("That email and password don’t match. Try again or reset it.");
    expect(humanise("Email not confirmed")).toBe("Open the link in your inbox first, then sign in.");
    expect(humanise({ message: "Request rate limit reached", status: 429 })).toBe("Too many tries in a row. Give it a minute.");
    /* the whole project's, and nothing went: not "too many tries", which would be theirs */
    expect(humanise({ message: "email rate limit exceeded", status: 429, code: "over_email_send_rate_limit" })).toBe("Ethos can’t send another email just yet. Try again in a few minutes.");
    expect(humanise("identity is already linked")).toBe("That Google account already belongs to another Ethos account. Sign in with it instead.");
  });

  it("the raw message goes to the tester log only (a no-op for everyone else), never on screen", () => {
    online(true);
    const notes: string[] = [];
    setTesterSink({ record() {}, boundary() {}, note: (l) => notes.push(l) });
    try {
      expect(humanise("Something odd happened in GoTrue")).toBe(SIGN_IN_FAILED);
      expect(humanise({ name: "AuthApiError", message: "Database error querying schema", status: 500 })).toBe(AUTH_SERVER_FAILED);
    } finally {
      setTesterSink(null);
    }
    expect(notes).toEqual(["Sign-in: Something odd happened in GoTrue", "Sign-in: 500 Database error querying schema"]);
  });

  it("the ledger's rules on its lines: no em dash, no full stop missing, one negation at most, no banned word", () => {
    for (const s of [SIGN_IN_FAILED, AUTH_OFFLINE, AUTH_NO_ANSWER, AUTH_SERVER_FAILED]) {
      expect(s).not.toMatch(/—/);
      expect(s).toMatch(/\.$/);
      expect(s).not.toMatch(/\b(gym|workout|drill|reps?|training|confiden)/i);
      expect((s.match(/\b(not|never|no|didn't|don't|couldn't|isn't|can't|won't)\b/gi) ?? []).length, s).toBeLessThanOrEqual(1);
    }
    // The default line's door is the phrase itself (AuthForm draws it as the mailto link).
    expect(SIGN_IN_FAILED.endsWith("or email us.")).toBe(true);
  });

  it("Google's own line reaches the form as it is: signInWithGoogle humanises only the server's words", async () => {
    expect(GOOGLE_DIDNT_OPEN).toBe("Google didn’t open. Try again.");
    // humanise itself knows no line of Ethos's own, so the caller must not hand it one.
    expect(humanise(GOOGLE_DIDNT_OPEN)).toBe(SIGN_IN_FAILED);
    // signInWithGoogle hands its own lines through as they are: only the server's words are humanised.
    const src = (await import("node:fs")).readFileSync("lib/auth.ts", "utf8");
    expect(src).toMatch(/if \(!oauth\) return failed\(GOOGLE_DIDNT_OPEN\);/);
    expect(src).toMatch(/const failed = \(line: string\): AuthResult => \{\s*forgetOAuthAttempt\(\);\s*return \{ ok: false, error: line \};/);
  });
});
