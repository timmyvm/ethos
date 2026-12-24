import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import {
  MAX_WALK_CHARS,
  WALK_PARAM,
  decodeWalk,
  dropWalkFromAddress,
  encodeWalk,
  takeWalkElsewhere,
  takeWalkFromLink,
  takesCarriedWalk,
  walkForElsewhere,
  walkForLink,
  walkOnlyHere,
  withWalk,
  withoutWalk,
} from "./walk-carry";
import { EMPTY_ANSWERS, readOnboarding, writeOnboarding, type Answers } from "./answers";
import { chosenDaily, saveDaily } from "./daily-goal";
import { WELCOMED_KEY } from "./onboarding";
import { WALK, openAt } from "./welcome-steps";
import { FRESH_MS, confirmsSignUp, freshAccount, linkAccessToken, linkType, sessionFromLink, tokenIssuedAt } from "./auth";

/** A localStorage for node. */
function fakeStorage() {
  const m = new Map<string, string>();
  return {
    getItem: (k: string) => m.get(k) ?? null,
    setItem: (k: string, v: string) => void m.set(k, v),
    removeItem: (k: string) => void m.delete(k),
    clear: () => m.clear(),
    key: (i: number) => Array.from(m.keys())[i] ?? null,
    get length() {
      return m.size;
    },
  } as Storage;
}

const SAM: Answers = { ...EMPTY_ANSWERS, name: "Sam", ageBand: "18_24", pains: ["rushing", "fillers"], level: "some" };
const WALKED = { answers: SAM, daily: 2 as const, start: "easy" as const };

/*
 * Site audit F2: an email sign-up made in TikTok's or Instagram's browser
 * is confirmed in Safari, an empty device. The link carries the walk, so
 * Safari lands on the first recording instead of the questions again.
 */
describe("the walk in the confirmation link (site audit F2)", () => {
  beforeEach(() => {
    (globalThis as { localStorage?: Storage }).localStorage = fakeStorage();
  });
  afterEach(() => {
    delete (globalThis as { localStorage?: Storage }).localStorage;
  });

  it("round-trips every answer, the minutes and the first recording, a name with an accent included", () => {
    const walk = { ...WALKED, answers: { ...SAM, name: "Zoë" } };
    const encoded = encodeWalk(walk);
    expect(encoded).toMatch(/^[A-Za-z0-9_-]+$/);
    expect(encoded.length).toBeLessThan(MAX_WALK_CHARS);
    expect(decodeWalk(encoded)).toEqual(walk);
    expect(decodeWalk(encodeWalk({ answers: SAM, daily: null, start: null }))).toEqual({ answers: SAM, daily: null, start: null });
  });

  it("keeps only what the walk's own lists allow", () => {
    const forged = Buffer.from(JSON.stringify({ v: 1, n: "x".repeat(200), g: "toddler", p: ["rushing", "evil"], l: 7, d: 9, s: "hard", k: 1 })).toString("base64url");
    const walk = decodeWalk(forged)!;
    expect(walk.answers.name).toBe("x".repeat(24));
    expect(walk.answers.ageBand).toBeNull();
    expect(walk.answers.pains).toEqual(["rushing"]);
    expect(walk.answers.level).toBeNull();
    expect(walk.daily).toBeNull();
    expect(walk.start).toBeNull();
  });

  it("refuses what is not a walk", () => {
    expect(decodeWalk(null)).toBeNull();
    expect(decodeWalk("")).toBeNull();
    expect(decodeWalk("not base64!")).toBeNull();
    expect(decodeWalk(Buffer.from("{nope").toString("base64url"))).toBeNull();
    expect(decodeWalk(Buffer.from(JSON.stringify({ v: 2, n: "Sam" })).toString("base64url"))).toBeNull();
    expect(decodeWalk("A".repeat(MAX_WALK_CHARS + 1))).toBeNull();
  });

  it("puts the walk on the link only when this browser finished one", () => {
    expect(walkForLink()).toBeNull();
    writeOnboarding({ answers: SAM, step: 4 });
    expect(walkForLink()).toBeNull();
    writeOnboarding({ done: true, step: 14, start: "easy" });
    saveDaily(2);
    const link = withWalk("/auth/callback?next=%2Flesson%2Ffiller", walkForLink());
    expect(link.startsWith("/auth/callback?next=%2Flesson%2Ffiller&walk=")).toBe(true);
    expect(decodeWalk(new URLSearchParams(link.split("?")[1]).get(WALK_PARAM))).toEqual(WALKED);
    expect(withWalk("/auth/callback", null)).toBe("/auth/callback");
  });

  it("writes the carried walk into an empty browser: finished, welcomed, on its last screen", () => {
    const search = `?next=%2Flesson%2Ffiller&walk=${encodeWalk(WALKED)}`;
    expect(takeWalkFromLink(search)).toBe(true);
    const local = readOnboarding();
    expect(local.done).toBe(true);
    expect(local.answers).toEqual(SAM);
    expect(local.synced).toBe(false);
    expect(local.step).toBe(WALK.length - 1);
    expect(local.start).toBe("easy");
    expect(chosenDaily()).toBe(2);
    expect(localStorage.getItem(WELCOMED_KEY)).not.toBeNull();
  });

  it("never writes over a walk this browser finished itself", () => {
    writeOnboarding({ answers: { ...EMPTY_ANSWERS, name: "Alex" }, done: true, step: 7 });
    expect(takeWalkFromLink(`?walk=${encodeWalk(WALKED)}`)).toBe(false);
    expect(readOnboarding().answers.name).toBe("Alex");
  });

  it("does nothing for a link with no walk", () => {
    expect(takeWalkFromLink("?next=%2F")).toBe(false);
    expect(takeWalkFromLink(null)).toBe(false);
    expect(readOnboarding().done).toBe(false);
  });

  it("takes the walk off the address and leaves the rest", () => {
    const href = `https://speakethos.com/auth/callback?next=%2Flesson%2Ffiller&walk=${encodeWalk(WALKED)}#access_token=t&type=signup`;
    expect(withoutWalk(href)).toBe("https://speakethos.com/auth/callback?next=%2Flesson%2Ffiller#access_token=t&type=signup");
    expect(withoutWalk("https://speakethos.com/auth/callback?next=%2F")).toBe("https://speakethos.com/auth/callback?next=%2F");
  });

  it("knows a new visitor's walk: finished here, heard by no account (review R2-4)", () => {
    expect(walkOnlyHere()).toBe(false);
    writeOnboarding({ answers: SAM, step: 4 });
    expect(walkOnlyHere()).toBe(false);
    writeOnboarding({ done: true, step: 7 });
    expect(walkOnlyHere()).toBe(true);
    // Settled with an account: this browser has met one, so /signin is for it.
    writeOnboarding({ synced: true, syncedTo: ["u-1"] });
    expect(walkOnlyHere()).toBe(false);
  });
});

/*
 * Out of Instagram's browser and into their own, by that app's menu: it opens
 * the address they are on. An address can be passed to anybody, so what it holds
 * is what they picked and never who they are, and the age is asked again.
 */
describe("the walk in another app's address bar", () => {
  beforeEach(() => {
    (globalThis as { localStorage?: Storage }).localStorage = fakeStorage();
  });
  afterEach(() => {
    delete (globalThis as { localStorage?: Storage }).localStorage;
  });

  it("holds what they picked, and neither their name nor their age", () => {
    writeOnboarding({ answers: SAM, done: true, step: 14, start: "easy" });
    saveDaily(3);
    const carried = decodeWalk(new URLSearchParams(walkForElsewhere()).get(WALK_PARAM))!;
    expect(carried).toEqual({ answers: { ...SAM, name: null, ageBand: null }, daily: 3, start: "easy" });
  });

  it("is taken up by an empty browser, which asks how old they are and then goes straight on", () => {
    expect(takeWalkElsewhere(`?walk=${encodeWalk(WALKED)}`)).toBe(true);
    const local = readOnboarding();
    expect(local.answers).toEqual({ ...SAM, ageBand: null });
    const at = (ageBand: Answers["ageBand"]) => openAt({ step: local.step, done: local.done, answers: { ageBand }, daily: chosenDaily(), start: local.start });
    expect(at(null)).toBe("age");
    expect(at("18_24")).toBe("ready");
  });

  it("an age written into one is never believed, however it got there", () => {
    takeWalkElsewhere(`?walk=${encodeWalk({ ...WALKED, answers: { ...SAM, ageBand: "35_plus" } })}`);
    expect(readOnboarding().answers.ageBand).toBeNull();
  });

  it("never writes over a walk finished here, and does nothing for an address with none", () => {
    writeOnboarding({ answers: { ...EMPTY_ANSWERS, name: "Alex", ageBand: "25_34" }, done: true, step: 14 });
    expect(takeWalkElsewhere(`?walk=${encodeWalk(WALKED)}`)).toBe(false);
    expect(readOnboarding().answers).toMatchObject({ name: "Alex", ageBand: "25_34" });
    expect(takeWalkElsewhere("?utm_source=tiktok")).toBe(false);
  });
});

/*
 * Review R1-3: the callback reached takeWalkFromLink for anybody signed
 * in, so a bare /auth/callback?walk= could hand a stranger's answers to
 * an account that never finished the introduction.
 */
describe("which callback takes a carried walk (review R1-3)", () => {
  const ok = { native: false, fromLink: true, google: false, confirmed: true };

  it("takes it from a web sign-up's own link, the one that just confirmed it", () => {
    expect(takesCarriedWalk(ok)).toBe(true);
  });

  it("never when the session in use is not the one the link brought", () => {
    expect(takesCarriedWalk({ ...ok, fromLink: false })).toBe(false);
  });

  it("never from a link that did not just confirm a sign-up", () => {
    expect(takesCarriedWalk({ ...ok, confirmed: false })).toBe(false);
  });

  it("never on a Google return, and never in the shell", () => {
    expect(takesCarriedWalk({ ...ok, google: true })).toBe(false);
    expect(takesCarriedWalk({ ...ok, native: true })).toBe(false);
  });
});

/*
 * Review R2-1: the walk was taken only for an account made in the last
 * 15 minutes, by the age of its email identity, which is made at sign-up.
 * A link opened 20 minutes after Create my account sent Safari back to
 * the door and all four questions. What counts is whether this link has
 * just confirmed the sign-up.
 *
 * Review R3-1: round 2 then took `type=signup` from the address at its
 * word, beside a test that only asked whether the address had a token or
 * a code in it. auth-js keeps the session already stored when the
 * address's token fails, so `?walk=<forged>&code=x#type=signup` wrote a
 * stranger's walk into whoever was signed in. The session in use must be
 * the one the link's own token brought.
 */
describe("a sign-up's link opened late still carries the walk (review R2-1, R3-1)", () => {
  const now = Date.parse("2026-12-16T09:00:00Z");
  const ago = (min: number) => new Date(now - min * 60_000).toISOString();
  const b64url = (o: object) => Buffer.from(JSON.stringify(o)).toString("base64url");
  /** An access token as the auth server issues it, `issued` minutes ago by its clock. */
  const jwt = (sub: string, issued = 0) =>
    `${b64url({ alg: "HS256", typ: "JWT" })}.${b64url({ sub, iat: Math.floor((now - issued * 60_000) / 1000), exp: Math.floor(now / 1000) + 3600 })}.sig`;
  const hash = (token: string, type: string | null) =>
    `#access_token=${token}&expires_in=3600&refresh_token=r&token_type=bearer${type ? `&type=${type}` : ""}`;
  const link = (type: string | null, token = jwt("u-new")) => `https://speakethos.com/auth/callback?next=%2Flesson%2Ffiller&walk=abc${hash(token, type)}`;
  /** Signed up `made` minutes ago, its email confirmed `confirmed` minutes ago. */
  const user = (made: number, confirmed: number | null) => ({
    created_at: ago(made),
    identities: [{ created_at: ago(made) }],
    email_confirmed_at: confirmed === null ? null : ago(confirmed),
  });
  /** The session the client holds once the address is read: the link's own, unless given another. */
  const session = (u: ReturnType<typeof user>, token = jwt("u-new")) => ({ access_token: token, user: u });
  const takes = (href: string, s: ReturnType<typeof session> | null) =>
    takesCarriedWalk({ native: false, fromLink: sessionFromLink(href, s), google: false, confirmed: confirmsSignUp(href, s?.user) });

  it("takes it for an identity made 20 minutes ago and confirmed now", () => {
    const late = user(20, 0);
    // What the round 1 rule asked, and why it failed.
    expect(freshAccount(late, now)).toBe(false);
    expect(takes(link("signup"), session(late))).toBe(true);
    // A link that names no type is read by the confirmation's time beside its token's.
    expect(takes(link(null), session(late))).toBe(true);
    // An hour, or the rest of the day, is the same link.
    expect(takes(link("signup"), session(user(60 * 23, 0)))).toBe(true);
  });

  it("never for an email confirmed 40 days ago", () => {
    const old = user(60 * 24 * 40, 60 * 24 * 40);
    expect(takes(link(null), session(old))).toBe(false);
    expect(takes(link("magiclink"), session(old))).toBe(false);
    expect(takes(link("recovery"), session(old))).toBe(false);
  });

  it("never from a link of another kind, however recent its confirmation", () => {
    for (const type of ["magiclink", "recovery", "invite", "email_change"]) {
      expect(takes(link(type), session(user(0, 0))), type).toBe(false);
    }
  });

  it("never when the session in use is not the link's, whatever its hash says (review R3-1)", () => {
    // Somebody signed in here 40 days ago, with no finished introduction.
    const victim = session(user(60 * 24 * 40, 60 * 24 * 40), jwt("u-victim", 60));
    const forged = "https://speakethos.com/auth/callback?walk=abc";
    // The two links review 3 saw taken: a code with no verifier, and a token that fails.
    expect(takes(`${forged}&code=x#type=signup`, victim)).toBe(false);
    expect(takes(`${forged}#access_token=junk&expires_in=3600&refresh_token=x&token_type=bearer&type=signup`, victim)).toBe(false);
    // Another account's real token, the session still the one stored here.
    expect(takes(link("signup", jwt("u-other")), victim)).toBe(false);
    expect(takes(link(null, jwt("u-other")), victim)).toBe(false);
    // The bare address, with or without a type, and no session at all.
    expect(takes(`${forged}#type=signup`, victim)).toBe(false);
    expect(takes(forged, victim)).toBe(false);
    expect(takes(link("signup"), null)).toBe(false);
    // The same link, once its own token is the session: taken.
    const own = jwt("u-new");
    expect(takes(link("signup", own), session(user(20, 0), own))).toBe(true);
  });

  it("reads a link with no type by the auth server's clock alone, inside the window", () => {
    const at = (confirmedMs: number) => ({ email_confirmed_at: new Date(confirmedMs).toISOString() });
    expect(confirmsSignUp(link(null), user(20, 0))).toBe(true);
    // Either side of the token's issue, inside FRESH_MS only.
    expect(confirmsSignUp(link(null), at(now - FRESH_MS + 1000))).toBe(true);
    expect(confirmsSignUp(link(null), at(now + FRESH_MS - 1000))).toBe(true);
    expect(confirmsSignUp(link(null), at(now - FRESH_MS - 1000))).toBe(false);
    // A token issued an hour after the confirmation: an older account's later sign-in.
    expect(confirmsSignUp(link(null, jwt("u-new", -60)), user(20, 0))).toBe(false);
    // The older field, where email_confirmed_at is absent.
    expect(confirmsSignUp(link(null), { confirmed_at: ago(1) })).toBe(true);
    // Never confirmed, no user to read, or no token time to read it by.
    expect(confirmsSignUp(link(null), user(0, null))).toBe(false);
    expect(confirmsSignUp(link(null), null)).toBe(false);
    expect(confirmsSignUp(link(null, "junk"), user(0, 0))).toBe(false);
    expect(confirmsSignUp("https://speakethos.com/auth/callback?code=x", user(0, 0))).toBe(false);
  });

  it("gives the same answer whatever the device's clock says", () => {
    vi.useFakeTimers();
    try {
      for (const off of [-6, 0, 6, 24 * 40]) {
        vi.setSystemTime(now + off * 3_600_000);
        expect(takes(link("signup"), session(user(20, 0))), `${off}h`).toBe(true);
        expect(takes(link(null), session(user(20, 0))), `${off}h`).toBe(true);
        expect(takes(link(null), session(user(60 * 24 * 40, 60 * 24 * 40))), `${off}h`).toBe(false);
      }
    } finally {
      vi.useRealTimers();
    }
  });

  it("reads the link's kind and token from the hash only", () => {
    expect(linkType("https://speakethos.com/auth/callback?type=signup")).toBeNull();
    expect(linkType("https://speakethos.com/auth/callback#access_token=t&type=recovery")).toBe("recovery");
    expect(linkType("not a url")).toBeNull();
    expect(linkAccessToken("https://speakethos.com/auth/callback?access_token=t")).toBeNull();
    expect(linkAccessToken("https://speakethos.com/auth/callback#access_token=")).toBeNull();
    expect(linkAccessToken("https://speakethos.com/auth/callback#access_token=t&type=signup")).toBe("t");
    expect(sessionFromLink("https://speakethos.com/auth/callback#access_token=", { access_token: "" })).toBe(false);
  });

  it("reads a token's issue time, and nothing from what is not one", () => {
    expect(tokenIssuedAt(jwt("u-new", 5))).toBe(Math.floor((now - 5 * 60_000) / 1000) * 1000);
    for (const bad of [null, undefined, "", "junk", "a.b.c", `${b64url({})}.${b64url({ iat: "soon" })}.s`, `x.${b64url({ sub: "u" })}.s`]) {
      expect(tokenIssuedAt(bad), String(bad)).toBeNull();
    }
  });
});

/* Review R1-4, R2-2: the walk leaves the address bar, and only the walk. */
describe("the walk off the address bar (review R1-4)", () => {
  function stubWindow(href: string) {
    const calls: { state: unknown; url: string }[] = [];
    const w = {
      location: { href },
      history: {
        state: { key: "k1" },
        replaceState(state: unknown, _unused: string, url: string) {
          calls.push({ state, url });
          w.location.href = url;
        },
      },
    };
    return { w, calls };
  }

  it("takes it off, keeping the query's rest, the session's hash and history's state", () => {
    const { w, calls } = stubWindow(`https://speakethos.com/auth/callback?next=%2F&walk=${encodeWalk(WALKED)}#access_token=t&type=signup`);
    expect(dropWalkFromAddress(w)).toBe(true);
    expect(calls).toEqual([{ state: { key: "k1" }, url: "https://speakethos.com/auth/callback?next=%2F#access_token=t&type=signup" }]);
    expect(w.location.href).not.toMatch(/[?&]walk=/);
  });

  it("leaves an address with no walk alone", () => {
    const { w, calls } = stubWindow("https://speakethos.com/auth/callback?next=%2F#access_token=t");
    expect(dropWalkFromAddress(w)).toBe(false);
    expect(calls).toEqual([]);
  });
});
