import { afterEach, beforeEach, describe, expect, it } from "vitest";
import {
  MAX_WALK_CHARS,
  PACT_MARK,
  WALK_PARAM,
  decodeWalk,
  encodeWalk,
  takeWalkFromLink,
  takesCarriedWalk,
  walkForLink,
  withWalk,
  withoutWalk,
} from "./walk-carry";
import { EMPTY_ANSWERS, readOnboarding, writeOnboarding, type Answers } from "./answers";
import { WELCOMED_KEY } from "./onboarding";
import { PACT_KEY } from "@/components/ShakePact";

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
});

/*
 * Review R1-3: the callback reached takeWalkFromLink for anybody signed
 * in, so a bare /auth/callback?walk= could hand a stranger's answers to
 * an account that never finished the introduction.
 */
describe("which callback takes a carried walk (review R1-3)", () => {
  const ok = { native: false, linked: true, google: false, fresh: true };

  it("takes it from a web sign-up's own link, for the account it just made", () => {
    expect(takesCarriedWalk(ok)).toBe(true);
  });

  it("never from an address that brought no session of its own", () => {
    expect(takesCarriedWalk({ ...ok, linked: false })).toBe(false);
  });

  it("never for an account made before this link", () => {
    expect(takesCarriedWalk({ ...ok, fresh: false })).toBe(false);
  });

  it("never on a Google return, and never in the shell", () => {
    expect(takesCarriedWalk({ ...ok, google: true })).toBe(false);
    expect(takesCarriedWalk({ ...ok, native: true })).toBe(false);
  });
});
