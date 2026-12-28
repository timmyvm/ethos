import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import {
  ALIVE_KEY,
  CRASHED_KEY,
  LITE_WHY_KEY,
  applyGraphics,
  graphicsBootScript,
  liteGraphics,
  liteWhy,
  markAlive,
  markGone,
  roomForCamera,
  takeCrash,
} from "./graphics";
import { prefersReducedMotion } from "./prefs";

/** A localStorage and a <html> that keeps its attributes, as the boot script sees them. */
function fakeWindow(opts: { ua?: string; dpr?: number; memory?: number; hidden?: boolean; path?: string } = {}) {
  const store = new Map<string, string>();
  const ls = {
    getItem: (k: string) => (store.has(k) ? store.get(k)! : null),
    setItem: (k: string, v: string) => void store.set(k, String(v)),
    removeItem: (k: string) => void store.delete(k),
    clear: () => store.clear(),
    key: () => null,
    get length() {
      return store.size;
    },
  };
  const attrs = new Map<string, string>();
  const html = {
    setAttribute: (k: string, v: string) => void attrs.set(k, v),
    getAttribute: (k: string) => attrs.get(k) ?? null,
  };
  vi.stubGlobal("localStorage", ls);
  vi.stubGlobal("document", { documentElement: html, visibilityState: opts.hidden ? "hidden" : "visible" });
  vi.stubGlobal("navigator", { userAgent: opts.ua ?? "Mozilla/5.0 (Macintosh)", deviceMemory: opts.memory });
  vi.stubGlobal("window", { devicePixelRatio: opts.dpr ?? 2, matchMedia: () => ({ matches: false }) });
  vi.stubGlobal("location", { pathname: opts.path ?? "/" });
  vi.stubGlobal("matchMedia", () => ({ matches: false }));
  return { store, attrs, boot: () => new Function(graphicsBootScript)() };
}

const IPHONE = "Mozilla/5.0 (iPhone; CPU iPhone OS 18_7 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/26.5.2 Mobile/15E148 Safari/604.1";

describe("lite graphics (#412)", () => {
  beforeEach(() => fakeWindow());
  afterEach(() => vi.unstubAllGlobals());

  /* An iPhone 11 used to open with Demos standing like a picture of himself. */
  it("a small phone draws what any other does, and only the camera is kept from it", () => {
    const guess = (device: Parameters<typeof fakeWindow>[0]) => {
      const w = fakeWindow(device);
      w.boot();
      expect([w.attrs.get("data-graphics"), liteGraphics()]).toEqual(["full", false]);
      return roomForCamera();
    };
    expect(guess({ ua: IPHONE, dpr: 2 })).toBe(false); // SE, XR, 11
    expect(guess({ ua: IPHONE, dpr: 3 })).toBe(true); // a 3x iPhone has room until it shows otherwise
    expect(guess({ ua: "Mozilla/5.0 (iPad; CPU OS 18_7)", dpr: 2 })).toBe(true);
    expect(guess({ ua: "Mozilla/5.0 (Linux; Android 14)", dpr: 2.6, memory: 2 })).toBe(false);
    expect(guess({ ua: "Mozilla/5.0 (Linux; Android 14)", dpr: 2.6, memory: 8 })).toBe(true);
  });

  it("reads a page that died on screen as a crash, and draws the reload lite", () => {
    const w = fakeWindow({ ua: IPHONE, dpr: 3, path: "/rep" });
    w.store.set(ALIVE_KEY, JSON.stringify({ path: "/rep", at: 1_700_000_000_000 }));
    w.boot();
    expect(w.store.get(LITE_WHY_KEY)).toBe("crash");
    expect(JSON.parse(w.store.get(CRASHED_KEY)!)).toEqual({ path: "/rep", at: 1_700_000_000_000 });
    expect(w.attrs.get("data-graphics")).toBe("lite");
    expect(w.attrs.has("data-motion")).toBe(false); // lite rests what loops; it never takes the press off a key
    // And this page is the one on screen now.
    expect(JSON.parse(w.store.get(ALIVE_KEY)!).path).toBe("/rep");
  });

  it("draws full on a phone that never crashed", () => {
    const w = fakeWindow({ ua: IPHONE, dpr: 3 });
    w.boot();
    expect(w.store.has(LITE_WHY_KEY)).toBe(false);
    expect(w.store.has(CRASHED_KEY)).toBe(false);
    expect(w.attrs.get("data-graphics")).toBe("full");
    expect(w.attrs.has("data-motion")).toBe(false); // the theme's script answers motion
  });

  it("an end the app saw (hidden, pagehide) is not a crash", () => {
    const w = fakeWindow({ ua: IPHONE, dpr: 3 });
    markAlive("/rep");
    markGone();
    w.boot();
    expect(w.store.has(CRASHED_KEY)).toBe(false);
    expect(w.attrs.get("data-graphics")).toBe("full");
  });

  it("a page left before it has woken is not a crash either: the boot script takes its own mark down", () => {
    const w = fakeWindow({ ua: IPHONE, dpr: 3, path: "/you" });
    const goes: (() => void)[] = [];
    vi.stubGlobal("window", { devicePixelRatio: 3, matchMedia: () => ({ matches: false }), addEventListener: (type: string, fn: () => void) => { if (type === "pagehide") goes.push(fn); } });
    w.boot();
    expect(w.store.has(ALIVE_KEY)).toBe(true);
    goes.forEach((fn) => fn());
    expect(w.store.has(ALIVE_KEY)).toBe(false);
    w.boot();
    expect(w.store.has(CRASHED_KEY)).toBe(false);
    expect(w.attrs.get("data-graphics")).toBe("full");
  });

  it("remembers which it was, and a crash on a small phone is still a crash", () => {
    const w = fakeWindow({ ua: IPHONE, dpr: 2, path: "/rep" });
    w.boot();
    expect(w.store.get(LITE_WHY_KEY)).toBe("device");
    w.boot(); // the page died on screen: its mark is still up
    expect(w.store.get(LITE_WHY_KEY)).toBe("crash");
    expect(w.attrs.get("data-graphics")).toBe("lite");
    expect(liteGraphics()).toBe(true);
    expect(roomForCamera()).toBe(false);
  });

  it("keeps the person's choice over every guess, both ways", () => {
    const off = fakeWindow({ ua: IPHONE, dpr: 2 });
    off.store.set("ethos.prefs", JSON.stringify({ liteGraphics: false }));
    off.store.set(ALIVE_KEY, JSON.stringify({ path: "/rep", at: 1 }));
    off.boot();
    expect(off.attrs.get("data-graphics")).toBe("full");
    // The crash is still reported to tester collection.
    expect(off.store.has(CRASHED_KEY)).toBe(true);

    const on = fakeWindow({ ua: IPHONE, dpr: 3 });
    on.store.set("ethos.prefs", JSON.stringify({ liteGraphics: true }));
    on.boot();
    expect(on.attrs.get("data-graphics")).toBe("lite");
  });

  it("does not mark a page opened hidden as on screen", () => {
    const w = fakeWindow({ hidden: true });
    w.boot();
    expect(w.store.has(ALIVE_KEY)).toBe(false);
  });

  it("survives a corrupt store", () => {
    const w = fakeWindow({ ua: IPHONE, dpr: 3 });
    w.store.set("ethos.prefs", "{not json");
    w.store.set(ALIVE_KEY, "{not json");
    expect(() => w.boot()).not.toThrow();
    expect(w.attrs.get("data-graphics")).toBe("lite");
    expect(JSON.parse(w.store.get(CRASHED_KEY)!).path).toBe("/");
  });

  it("still knows a phone whose graphics gave out in an older version", () => {
    const w = fakeWindow();
    w.store.set(LITE_WHY_KEY, "gpu");
    expect(liteWhy()).toBe("gpu");
    expect(liteGraphics()).toBe(true);
    w.store.set("ethos.prefs", JSON.stringify({ liteGraphics: false }));
    expect(liteGraphics()).toBe(false);
    expect(roomForCamera()).toBe(true);
  });

  /* It used to be the reduced-motion app too, so no key went down on a phone it was on for. */
  it("is not less motion: only somebody who asked for that gets it", () => {
    const w = fakeWindow({ ua: IPHONE, dpr: 3 });
    w.store.set("ethos.prefs", JSON.stringify({ liteGraphics: true }));
    w.boot();
    expect(liteGraphics()).toBe(true);
    expect(prefersReducedMotion()).toBe(false);
    applyGraphics(true);
    expect(w.attrs.has("data-motion")).toBe(false);
    w.store.set("ethos.prefs", JSON.stringify({ reducedMotion: true }));
    expect(prefersReducedMotion()).toBe(true);
  });

  it("hands a crash to tester collection once", () => {
    const w = fakeWindow();
    w.store.set(CRASHED_KEY, JSON.stringify({ path: "/rep", at: 5 }));
    expect(takeCrash()).toEqual({ path: "/rep", at: 5 });
    expect(takeCrash()).toBeNull();
  });
});

describe("the pose model on an iPhone (#412)", () => {
  it("never tries the GPU delegate on an iPhone, an iPad or an in-app browser there", async () => {
    const { appleMobileIn, poseDelegates } = await import("./pose-client");
    const vincentIab =
      "Mozilla/5.0 (iPhone; CPU iPhone OS 26_5_2 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Mobile/15E148 Instagram 453.0.0.39.58";
    expect(appleMobileIn(vincentIab)).toBe(true);
    expect(appleMobileIn("Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/605.1.15", 5)).toBe(true); // an iPad asking for desktop
    expect(appleMobileIn("Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/605.1.15", 0)).toBe(false);
    expect(poseDelegates(true)).toEqual(["CPU"]);
    expect(poseDelegates(false)).toEqual(["GPU", "CPU"]);
  });
});
