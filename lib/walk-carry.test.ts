import { afterEach, beforeEach, describe, expect, it } from "vitest";
import {
  MAX_WALK_CHARS,
  PACT_MARK,
  WALK_PARAM,
  decodeWalk,
  dropWalkFromAddress,
  encodeWalk,
  takeWalkFromLink,
  takesCarriedWalk,
  walkForLink,
  walkOnlyHere,
  withWalk,
  withoutWalk,
} from "./walk-carry";
import { EMPTY_ANSWERS, readOnboarding, writeOnboarding, type Answers } from "./answers";
import { WELCOMED_KEY } from "./onboarding";
import { PACT_KEY } from "@/components/ShakePact";
import { FRESH_MS, callbackCarriesSession, confirmsSignUp, freshAccount, linkType } from "./auth";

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

/*
 * Site audit F2: an email sign-up made in TikTok's or Instagram's browser
 * is confirmed in Safari, an empty device. The link carries the walk, so
 * Safari lands on the first recording instead of the room again.
 */
describe("the walk in the confirmation link (site audit F2)", () => {
  beforeEach(() => {
    (globalThis as { localStorage?: Storage }).localStorage = fakeStorage();
  });
  afterEach(() => {
    delete (globalThis as { localStorage?: Storage }).localStorage;
  });

  it("round-trips every answer and the pact, a name with an accent included", () => {
    const walk = { answers: { ...SAM, name: "Zoë" }, promised: true };
    const encoded = encodeWalk(walk);
    expect(encoded).toMatch(/^[A-Za-z0-9_-]+$/);
    expect(encoded.length).toBeLessThan(MAX_WALK_CHARS);
    expect(decodeWalk(encoded)).toEqual(walk);
    expect(decodeWalk(encodeWalk({ answers: SAM, promised: false }))).toEqual({ answers: SAM, promised: false });
  });

  it("keeps only what the walk's own lists allow", () => {
    const forged = Buffer.from(JSON.stringify({ v: 1, n: "x".repeat(200), g: "toddler", p: ["rushing", "evil"], l: 7, k: 1 })).toString("base64url");
    const walk = decodeWalk(forged)!;
    expect(walk.answers.name).toBe("x".repeat(24));
    expect(walk.answers.ageBand).toBeNull();
    expect(walk.answers.pains).toEqual(["rushing"]);
    expect(walk.answers.level).toBeNull();
    expect(walk.promised).toBe(true);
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
    writeOnboarding({ done: true, step: 7 });
    localStorage.setItem(PACT_MARK, "2026-12-16");
    const link = withWalk("/auth/callback?next=%2Flesson%2Ffiller", walkForLink());
    expect(link.startsWith("/auth/callback?next=%2Flesson%2Ffiller&walk=")).toBe(true);
    expect(decodeWalk(new URLSearchParams(link.split("?")[1]).get(WALK_PARAM))).toEqual({ answers: SAM, promised: true });
    expect(withWalk("/auth/callback", null)).toBe("/auth/callback");
  });

  it("writes the carried walk into an empty browser: finished, welcomed, the pact made", () => {
    const search = `?next=%2Flesson%2Ffiller&walk=${encodeWalk({ answers: SAM, promised: true })}`;
    expect(takeWalkFromLink(search)).toBe(true);
    const local = readOnboarding();
    expect(local.done).toBe(true);
    expect(local.answers).toEqual(SAM);
    expect(local.synced).toBe(false);
    expect(localStorage.getItem(WELCOMED_KEY)).not.toBeNull();
    expect(localStorage.getItem(PACT_KEY)).not.toBeNull();
  });

  it("never writes over a walk this browser finished itself", () => {
    writeOnboarding({ answers: { ...EMPTY_ANSWERS, name: "Alex" }, done: true, step: 7 });
    expect(takeWalkFromLink(`?walk=${encodeWalk({ answers: SAM, promised: false })}`)).toBe(false);
    expect(readOnboarding().answers.name).toBe("Alex");
  });

  it("does nothing for a link with no walk", () => {
    expect(takeWalkFromLink("?next=%2F")).toBe(false);
    expect(takeWalkFromLink(null)).toBe(false);
    expect(readOnboarding().done).toBe(false);
  });

  it("takes the walk off the address and leaves the rest", () => {
    const href = `https://speakethos.com/auth/callback?next=%2Flesson%2Ffiller&walk=${encodeWalk({ answers: SAM, promised: false })}#access_token=t&type=signup`;
    expect(withoutWalk(href)).toBe("https://speakethos.com/auth/callback?next=%2Flesson%2Ffiller#access_token=t&type=signup");
    expect(withoutWalk("https://speakethos.com/auth/callback?next=%2F")).toBe("https://speakethos.com/auth/callback?next=%2F");
  });

  it("marks the pact with the pact's own key", () => {
    expect(PACT_MARK).toBe(PACT_KEY);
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
 * Review R1-3: the callback reached takeWalkFromLink for anybody signed
 * in, so a bare /auth/callback?walk= could hand a stranger's answers to
 * an account that never finished the introduction.
 */
describe("which callback takes a carried walk (review R1-3)", () => {
  const ok = { native: false, linked: true, google: false, confirmed: true };

  it("takes it from a web sign-up's own link, the one that just confirmed it", () => {
    expect(takesCarriedWalk(ok)).toBe(true);
  });

  it("never from an address that brought no session of its own", () => {
    expect(takesCarriedWalk({ ...ok, linked: false })).toBe(false);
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
 */
describe("a sign-up's link opened late still carries the walk (review R2-1)", () => {
  const now = Date.parse("2026-12-16T09:00:00Z");
  const ago = (min: number) => new Date(now - min * 60_000).toISOString();
  const hash = (type: string | null) =>
    `#access_token=t&expires_in=3600&refresh_token=r&token_type=bearer${type ? `&type=${type}` : ""}`;
  const link = (type: string | null) => `https://speakethos.com/auth/callback?next=%2Flesson%2Ffiller&walk=abc${hash(type)}`;
  /** Signed up `made` minutes ago, its email confirmed `confirmed` minutes ago. */
  const user = (made: number, confirmed: number | null) => ({
    created_at: ago(made),
    identities: [{ created_at: ago(made) }],
    email_confirmed_at: confirmed === null ? null : ago(confirmed),
  });
  const takes = (href: string, u: ReturnType<typeof user>, at = now) =>
    takesCarriedWalk({ native: false, linked: callbackCarriesSession(href), google: false, confirmed: confirmsSignUp(href, u, at) });

  it("takes it for an identity made 20 minutes ago and confirmed now", () => {
    const late = user(20, 0);
    // What the round 1 rule asked, and why it failed.
    expect(freshAccount(late, now)).toBe(false);
    expect(takes(link("signup"), late)).toBe(true);
    // A link that names no type (a code exchange) is read by the confirmation's own time.
    expect(takes(link(null), late)).toBe(true);
    // An hour, or the rest of the day, is the same link.
    expect(takes(link("signup"), user(60 * 23, 0))).toBe(true);
  });

  it("never for an email confirmed 40 days ago", () => {
    const old = user(60 * 24 * 40, 60 * 24 * 40);
    expect(takes(link(null), old)).toBe(false);
    expect(takes(link("magiclink"), old)).toBe(false);
    expect(takes(link("recovery"), old)).toBe(false);
  });

  it("never from a link of another kind, however recent its confirmation", () => {
    for (const type of ["magiclink", "recovery", "invite", "email_change"]) {
      expect(takes(link(type), user(0, 0)), type).toBe(false);
    }
  });

  it("reads the confirmation either way of the device's clock, inside the window only", () => {
    expect(confirmsSignUp(link(null), user(20, -10), now)).toBe(true);
    expect(confirmsSignUp(link(null), { email_confirmed_at: new Date(now - FRESH_MS + 1000).toISOString() }, now)).toBe(true);
    expect(confirmsSignUp(link(null), { email_confirmed_at: new Date(now - FRESH_MS - 1000).toISOString() }, now)).toBe(false);
    // The older field, where email_confirmed_at is absent.
    expect(confirmsSignUp(link(null), { confirmed_at: ago(1) }, now)).toBe(true);
    // Never confirmed, or no user to read.
    expect(confirmsSignUp(link(null), user(0, null), now)).toBe(false);
    expect(confirmsSignUp(link(null), null, now)).toBe(false);
  });

  it("takes type=signup at its word when the device's clock is far off", () => {
    expect(takes(link("signup"), user(0, 0), now + 6 * 3_600_000)).toBe(true);
  });

  it("still never from a bare address, whatever its hash says without a session", () => {
    const bare = "https://speakethos.com/auth/callback?walk=abc#type=signup";
    expect(linkType(bare)).toBe("signup");
    expect(takes(bare, user(0, 0))).toBe(false);
  });

  it("reads the link's kind from the hash only", () => {
    expect(linkType("https://speakethos.com/auth/callback?type=signup")).toBeNull();
    expect(linkType("https://speakethos.com/auth/callback#access_token=t&type=recovery")).toBe("recovery");
    expect(linkType("not a url")).toBeNull();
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
    const { w, calls } = stubWindow(`https://speakethos.com/auth/callback?next=%2F&walk=${encodeWalk({ answers: SAM, promised: true })}#access_token=t&type=signup`);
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
