import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { PLACES, WEAR, dressed, type WearId } from "@/components/demos/wear/things";
import { markOf, proved, putOn, wornFrom, wornNow } from "@/components/demos/wear/worn";
import { wornBootScript } from "@/components/demos/wear/boot";
import { sessionKey } from "./phone-session";
import { readPrefs, writePrefs } from "./prefs";

/*
 * What Demos has on (components/demos/wear). What is theirs is what the coin ledger proves, as
 * it was last read; what is on is theirs to choose, a place at a time; and both are one
 * account's. Run: npx vitest run lib/wear.test.ts
 */
const ME = "6f1d2c3a-0b4e-4f5a-9c8d-7e6f5a4b3c2d", has = (...ids: WearId[]) => ({ of: markOf(ME), has: ids, put: {} });

describe("what is on", () => {
  it("is the last thing bought for each place, where nobody has chosen", () => {
    expect(wornFrom(has("wear_beanie", "wear_glasses", "wear_hat"), ME)).toEqual(["wear_hat", "wear_glasses"]);
    expect(wornFrom(has("wear_hat", "wear_beanie"), ME)).toEqual(["wear_beanie"]);
  });
  it("is what they chose, and nothing in a place they took it off", () => {
    expect(wornFrom({ ...has("wear_beanie", "wear_hat"), put: { head: "wear_beanie" } }, ME)).toEqual(["wear_beanie"]);
    expect(wornFrom({ ...has("wear_beanie", "wear_hat", "wear_scarf"), put: { head: null } }, ME)).toEqual(["wear_scarf"]);
  });
  it("is never what the ledger does not prove, nor what is no longer a thing", () => {
    expect(wornFrom({ ...has("wear_scarf"), put: { head: "wear_hat" } }, ME)).toEqual(["wear_scarf"]);
    expect(wornFrom({ of: markOf(ME), has: ["wear_crown", "pose_speaking"], put: { eyes: "wear_monocle" } }, ME)).toEqual([]);
  });
  it("is one account's: nothing for anybody else on this phone, and nothing with nobody there", () => {
    expect(wornFrom(has("wear_hat"), "you")).toEqual([]);
    expect(wornFrom(has("wear_hat"), null)).toEqual([]);
    expect(wornFrom(null, ME)).toEqual([]);
  });
  it("is one thing in each place and six at the most", () => {
    const all = wornFrom(has(...(Object.keys(WEAR) as WearId[])), ME);
    expect(all).toHaveLength(PLACES.length);
    expect(new Set(all.map((id) => WEAR[id].place)).size).toBe(all.length);
  });
});

describe("what that is on him", () => {
  it("is each thing in its own place, and the big headphones round his neck only where nothing else is on it", () => {
    const on = dressed(["wear_hat", "wear_phones", "wear_vinyl"]);
    expect([on.head, on.ears, on.round].every(Boolean)).toBe(true);
    expect([on.neck, on.lip, on.eyes]).toEqual(["", "", ""]);
    expect(dressed(["wear_phones", "wear_scarf"]).round).toBe("");
    expect(Object.values(dressed([])).join("")).toBe("");
  });
});

describe("what this phone keeps of it", () => {
  const SESSION = sessionKey("http://look.local")!;
  const signIn = (id: string, is_anonymous = false) => localStorage.setItem(SESSION, JSON.stringify({ user: { id, is_anonymous } }));
  beforeEach(() => {
    vi.stubEnv("NEXT_PUBLIC_SUPABASE_URL", "http://look.local");
    const kept = new Map<string, string>();
    vi.stubGlobal("localStorage", { getItem: (k: string) => kept.get(k) ?? null, setItem: (k: string, v: string) => void kept.set(k, String(v)), removeItem: (k: string) => void kept.delete(k), key: (i: number) => [...kept.keys()][i] ?? null, get length() { return kept.size; } });
    vi.stubGlobal("window", { dispatchEvent: () => true, addEventListener: () => {}, removeEventListener: () => {} });
  });
  afterEach(() => { vi.unstubAllGlobals(); vi.unstubAllEnvs(); });

  it("is written down only when it is news, and what the ledger does not prove comes off", () => {
    signIn(ME);
    proved(["pose_speaking"]);
    expect(readPrefs().worn).toBeNull();
    proved(["pose_speaking", "wear_hat"]);
    expect(wornNow()).toEqual(["wear_hat"]);
    const same = wornNow();
    writePrefs({ sound: false });
    expect(wornNow()).toBe(same);
    proved([]);
    expect(wornNow()).toEqual([]);
  });
  it("puts a thing on and takes it off, and a read of the ledger does not undo either", () => {
    signIn(ME);
    putOn("head", "wear_beanie");
    putOn("eyes", "wear_glasses");
    putOn("head", null);
    proved(["wear_beanie", "wear_glasses"]);
    expect(wornNow()).toEqual(["wear_glasses"]);
    putOn("head", "wear_beanie");
    expect(wornNow()).toEqual(["wear_beanie", "wear_glasses"]);
  });
  it("does not say who they were, to whoever has the phone next", () => {
    signIn(ME);
    putOn("head", "wear_hat");
    localStorage.removeItem(SESSION);
    expect(localStorage.getItem("ethos.prefs")).toContain("wear_hat");
    expect(localStorage.getItem("ethos.prefs")).not.toContain(ME);
    expect(wornNow()).toEqual([]);
  });
  it("is not the next account's, and a guest has none of it", () => {
    signIn(ME);
    putOn("head", "wear_hat");
    signIn("you");
    expect(wornNow()).toEqual([]);
    proved(["wear_scarf"]);
    expect(wornNow()).toEqual(["wear_scarf"]);
    signIn("you", true);
    expect(wornNow()).toEqual([]);
  });
});

/* A page opened from nothing is drawn by the server, who has no idea what he has on. */
describe("before the page's own code is here", () => {
  const head = (worn: unknown) => {
    const attrs: Record<string, string> = {}, style: Record<string, string> = {};
    const root = { setAttribute: (k: string, v: string) => void (attrs[k] = v), style: { setProperty: (k: string, v: string) => void (style[k] = v) } };
    new Function("localStorage", "document", wornBootScript)({ getItem: () => JSON.stringify({ worn }) }, { documentElement: root });
    return { attrs, style };
  };
  it("he waits where he has something on, and their records are the right colour", () => {
    expect(head({ of: "x", has: ["wear_hat", "wear_vinyl"], put: {} })).toEqual({ attrs: { "data-dressing": "" }, style: { "--vinyl": "#16224f", "--ghost": "#2c3b78" } });
    expect(head({ of: "x", has: ["wear_hat"], put: {} }).style).toEqual({});
  });
  it("and nothing waits for a record, for a record that was taken off, or where nothing was ever bought", () => {
    expect(head({ of: "x", has: ["wear_vinyl"], put: { record: null } })).toEqual({ attrs: {}, style: {} });
    expect(head(null)).toEqual({ attrs: {}, style: {} });
    expect(head(undefined)).toEqual({ attrs: {}, style: {} });
  });
});
