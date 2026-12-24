import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { resetAudioSessionForTests, setAudioSession } from "./audio-session";
import { resetHapticsForTests } from "./haptics";
import {
  BADGES_SEEN,
  canDeliver,
  canFeel,
  deviceStore,
  LEVEL_HEARD,
  TRAIT_HEARD,
  badgesOwed,
  claimBadge,
  claimLevel,
  claimTrait,
  levelOwed,
  owedBadge,
  owedLevelFrom,
  seedTraits,
  traitOwed,
  type HeardStore,
} from "./owed-once";

/** A store on a Map, as localStorage would hold it. */
function store(init: Record<string, unknown> = {}): HeardStore & { raw: Map<string, string> } {
  const raw = new Map(Object.entries(init).map(([k, v]) => [k, JSON.stringify(v)] as const));
  return { raw, get: (k) => raw.get(k) ?? null, set: (k, v) => void raw.set(k, v) };
}
const value = (s: { raw: Map<string, string> }, key: string) => {
  const r = s.raw.get(key);
  return r === undefined ? undefined : JSON.parse(r);
};

describe("owed once: an empty store produces no cue (plan.md section 4)", () => {
  it("the account's level seeds silently", () => {
    const s = store();
    expect(owedLevelFrom(7, s)).toBeNull();
    expect(claimLevel(7, s)).toBe(false);
    expect(value(s, LEVEL_HEARD)).toBe(7);
  });

  it("badges seed silently, every one earned", () => {
    const s = store();
    expect(owedBadge(["first", "minute"], s)).toBeNull();
    expect(claimBadge("first", ["first", "minute"], true, s)).toBe(false);
    expect(value(s, BADGES_SEEN)).toEqual(["first", "minute"]);
  });

  it("a trait seeds silently, even on a real rise", () => {
    const s = store();
    expect(claimTrait("pause", 0.04, 0.18, true, s)).toBe(false);
    expect(value(s, TRAIT_HEARD)).toEqual({ pause: 0.18 });
  });

  it("an unreadable store is empty, never a cue", () => {
    const s = store();
    s.raw.set(LEVEL_HEARD, "{not json");
    s.raw.set(BADGES_SEEN, JSON.stringify("first"));
    s.raw.set(TRAIT_HEARD, JSON.stringify([0.2]));
    expect(owedLevelFrom(9, s)).toBeNull();
    expect(owedBadge(["first"], s)).toBeNull();
    expect(claimTrait("pause", 0.1, 0.5, true, s)).toBe(false);
  });

  it("a store that throws plays nothing and throws nothing", () => {
    const broken: HeardStore = {
      get: () => {
        throw new Error("blocked");
      },
      set: () => {
        throw new Error("blocked");
      },
    };
    expect(owedLevelFrom(4, broken)).toBeNull();
    expect(claimLevel(4, broken)).toBe(false);
    expect(owedBadge(["first"], broken)).toBeNull();
    expect(claimBadge("first", ["first"], true, broken)).toBe(false);
    expect(() => seedTraits({ pause: 0.3 }, broken)).not.toThrow();
    expect(claimTrait("pause", 0.1, 0.5, true, broken)).toBe(false);
  });
});

describe("the account's level", () => {
  it("plays a rise once, counting from the level heard", () => {
    const s = store({ [LEVEL_HEARD]: 6 });
    expect(levelOwed(7, 6)).toBe("play");
    expect(owedLevelFrom(7, s)).toBe(6);
    expect(claimLevel(7, s)).toBe(true);
    expect(owedLevelFrom(7, s)).toBeNull();
    expect(claimLevel(7, s)).toBe(false);
  });

  /* It was one digit going bold, on a phone that could sound it or be felt. Now it is a sheet, and is seen on any. */
  it("is owed to a phone with everything switched off too, because its sheet is seen", () => {
    expect(canDeliver()).toBe(false);
    const s = store({ [LEVEL_HEARD]: 6 });
    expect(claimLevel(7, s)).toBe(true);
  });

  it("is quiet on the same level, and keeps a lower one silently", () => {
    expect(levelOwed(7, 7)).toBe("quiet");
    const s = store({ [LEVEL_HEARD]: 9 });
    expect(owedLevelFrom(3, s)).toBeNull();
    expect(value(s, LEVEL_HEARD)).toBe(3);
    expect(claimLevel(4, s)).toBe(true);
  });

  it("plays nothing for a level not yet read", () => {
    const s = store({ [LEVEL_HEARD]: 2 });
    expect(owedLevelFrom(0, s)).toBeNull();
    expect(owedLevelFrom(Number.NaN, s)).toBeNull();
  });
});

describe("badges", () => {
  it("gives the first new badge the moment, once, and marks every one earned", () => {
    const s = store({ [BADGES_SEEN]: ["first"] });
    const earned = ["first", "minute", "stop"];
    expect(badgesOwed(earned, ["first"])).toEqual({ seed: false, fresh: ["minute", "stop"] });
    expect(owedBadge(earned, s)).toBe("minute");
    expect(claimBadge("minute", earned, true, s)).toBe(true);
    expect(owedBadge(earned, s)).toBeNull();
    expect(claimBadge("stop", earned, true, s)).toBe(false);
  });

  it("stays owed while nothing could land", () => {
    const s = store({ [BADGES_SEEN]: [] });
    expect(claimBadge("first", ["first"], false, s)).toBe(false);
    expect(owedBadge(["first"], s)).toBe("first");
  });

  it("never claims a badge that is not earned", () => {
    const s = store({ [BADGES_SEEN]: [] });
    expect(claimBadge("ghost", ["first"], true, s)).toBe(false);
    expect(value(s, BADGES_SEEN)).toEqual([]);
  });
});

describe("a trait's reading", () => {
  it("plays a real rise from a real reading, past what was heard, once", () => {
    expect(traitOwed(0.04, 0.18, 0.04)).toBe("play");
    const s = store({ [TRAIT_HEARD]: { pause: 0.04 } });
    expect(claimTrait("pause", 0.04, 0.18, true, s)).toBe(true);
    expect(claimTrait("pause", 0.04, 0.18, true, s)).toBe(false);
    expect(value(s, TRAIT_HEARD)).toEqual({ pause: 0.18 });
  });

  it("is silent on a drop and on a first reading, and remembers the reading", () => {
    expect(traitOwed(0.5, 0.4, 0.3)).toBe("quiet");
    expect(traitOwed(0, 0.4, 0.1)).toBe("quiet");
    const s = store({ [TRAIT_HEARD]: { pause: 0.5 } });
    expect(claimTrait("pause", 0.5, 0.4, true, s)).toBe(false);
    expect(value(s, TRAIT_HEARD)).toEqual({ pause: 0.4 });
    expect(claimTrait("pause", 0.4, 0.45, true, s)).toBe(true);
  });

  it("stays owed while nothing could land", () => {
    const s = store({ [TRAIT_HEARD]: { pause: 0.1 } });
    expect(claimTrait("pause", 0.1, 0.3, false, s)).toBe(false);
    expect(value(s, TRAIT_HEARD)).toEqual({ pause: 0.1 });
    expect(claimTrait("pause", 0.1, 0.3, true, s)).toBe(true);
  });

  it("seeds every trait it has no reading for, and leaves the ones it has", () => {
    const s = store({ [TRAIT_HEARD]: { pause: 0.1 } });
    seedTraits({ pause: 0.6, pace: 0.3 }, s);
    expect(value(s, TRAIT_HEARD)).toEqual({ pause: 0.1, pace: 0.3 });
    const empty = store();
    seedTraits({ pause: 0.6 }, empty);
    expect(value(empty, TRAIT_HEARD)).toEqual({ pause: 0.6 });
  });

  it("keeps each trait apart", () => {
    const s = store({ [TRAIT_HEARD]: { pause: 0.1, pace: 0.9 } });
    expect(claimTrait("pace", 0.2, 0.5, true, s)).toBe(false);
    expect(claimTrait("pause", 0.2, 0.5, true, s)).toBe(true);
  });
});

describe("a moment is not delivered over a take of the person's own (the say test's Hear it back, F3)", () => {
  afterEach(() => {
    vi.unstubAllGlobals();
    resetAudioSessionForTests();
    resetHapticsForTests();
  });

  it("Android: felt only while nothing of theirs plays, so an owed level stays owed until it can land", () => {
    const line = { paused: false, ended: false, muted: false, volume: 1 };
    vi.stubGlobal("navigator", {
      userAgent: "Mozilla/5.0 (Linux; Android 15; Pixel 9) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/142.0.0.0 Mobile Safari/537.36",
      vibrate: () => true,
      userActivation: { hasBeenActive: true },
    });
    vi.stubGlobal("document", { querySelectorAll: () => [line], addEventListener: () => {}, removeEventListener: () => {} });
    resetHapticsForTests();
    setAudioSession("playback");
    expect(canFeel()).toBe(false);
    expect(canDeliver()).toBe(false);
    /* The line ends with no reset of its own: the stale ask no longer holds the app silent. */
    line.ended = true;
    expect(canFeel()).toBe(true);
    expect(canDeliver()).toBe(true);
  });
});

describe("what this phone has heard is one account's", () => {
  const kept = new Map<string, string>();
  const signedIn = (id: string) => kept.set("sb-look-auth-token", JSON.stringify({ user: { id } }));
  beforeEach(() => {
    kept.clear();
    vi.stubEnv("NEXT_PUBLIC_SUPABASE_URL", "https://look.supabase.co");
    vi.stubGlobal("localStorage", { getItem: (k: string) => kept.get(k) ?? null, setItem: (k: string, v: string) => void kept.set(k, v) });
  });
  afterEach(() => { vi.unstubAllGlobals(); vi.unstubAllEnvs(); });

  it("so somebody who signs in here is not told of a level they reached long ago", () => {
    signedIn("a-guest");
    expect(owedLevelFrom(1, deviceStore)).toBeNull();
    signedIn("a-regular");
    expect(owedLevelFrom(9, deviceStore)).toBeNull();
    expect(claimLevel(9, deviceStore)).toBe(false);
    /* and is told of the next one */
    expect(owedLevelFrom(10, deviceStore)).toBe(9);
    expect(claimLevel(10, deviceStore)).toBe(true);
  });

  it("and what was written down before it said whose it was is taken for theirs", () => {
    signedIn("me");
    kept.set(LEVEL_HEARD, "6");
    kept.set(BADGES_SEEN, JSON.stringify(["first"]));
    expect(owedLevelFrom(7, deviceStore)).toBe(6);
    expect(owedBadge(["first", "minute"], deviceStore)).toBe("minute");
    expect(claimBadge("minute", ["first", "minute"], true, deviceStore)).toBe(true);
    expect(JSON.parse(kept.get(BADGES_SEEN)!)).toEqual({ uid: "me", value: ["first", "minute"] });
    signedIn("somebody-else");
    expect(owedBadge(["first", "minute", "week"], deviceStore)).toBeNull();
  });
});
