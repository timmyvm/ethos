import { afterEach, describe, expect, it, vi } from "vitest";
import { readFileSync, readdirSync } from "node:fs";
import path from "node:path";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { isOfAge, markUnderAge, readUnderAge } from "./age-gate";
import { SCORED_KEY, markLater, markScored, needsAccount, readGuest } from "./account-gate";
import { forgetWalk, readOnboarding, writeOnboarding } from "./answers";
import { forgetDaily, readDaily, writeDaily } from "./daily-goal";
import { clearPhone, clearTakes } from "./clear-phone";
import { graphicsBootScript } from "./graphics";
import { googleTakenBootScript } from "./google-taken";
import { dropKept, keptTakes } from "./kept-take";
import { firstRun, gatesShown, markGateShown, markWelcomed, storedAccount } from "./onboarding";
import { phoneAccount } from "./phone-session";
import { DEFAULT_PREFS, readPrefs, writePrefs } from "./prefs";
import { markProMomentShown, proMomentShown } from "./pro-moment";
import { outboxAll, outboxDelete, outboxPut, type OutboxRep } from "./rep-outbox";
import { phoneStore, tabStore } from "./store";
import { fakeStorage } from "./test-stubs/indexed-db";
import { textSizeBootScript } from "./text-size";
import { themeBootScript } from "./theme-boot";
import { wornBootScript } from "@/components/demos/wear/boot";
import { firstRunBootScript, walkBootScript } from "./walk-boot";
import { Broken } from "@/components/Broken";
import { splashBootScript } from "@/components/Splash";

/**
 * A browser that will not remember. "Block all cookies" (Safari's Settings, Chrome's
 * "site data") throws at the word `localStorage` itself, `typeof` included; a full one
 * reads and will not write. The first took every page of the app down to the framework's
 * white one, our own crash page with it, and the second put somebody who had just
 * answered six questions back on the first screen without a word.
 */

const no = () => { throw new DOMException("The operation is insecure.", "SecurityError"); };
/** Nothing can be asked of either: the names themselves throw. */
function blocked() {
  for (const name of ["localStorage", "sessionStorage", "indexedDB"]) Object.defineProperty(globalThis, name, { get: no, configurable: true });
}
/** It can be read, and nothing can be put in it or taken out. */
function full(rows: Record<string, string> = {}) {
  const kept = fakeStorage(rows);
  const shut = { get length() { return kept.length; }, key: (i: number) => kept.key(i), getItem: (k: string) => kept.getItem(k), setItem: () => { throw new DOMException("full", "QuotaExceededError"); }, removeItem: no };
  vi.stubGlobal("localStorage", shut);
  vi.stubGlobal("sessionStorage", shut);
}
afterEach(() => {
  vi.unstubAllGlobals();
  for (const name of ["localStorage", "sessionStorage", "indexedDB"]) Reflect.deleteProperty(globalThis, name);
});

describe("the store", () => {
  it("is the browser's own where there is one: the same key, the same value, and nothing beside it", () => {
    const [phone, tab] = [fakeStorage({ a: "1" }), fakeStorage()];
    vi.stubGlobal("localStorage", phone);
    vi.stubGlobal("sessionStorage", tab);
    expect(phoneStore.getItem("a")).toBe("1");
    phoneStore.setItem("b", "2");
    expect(phone.getItem("b")).toBe("2");
    expect(tab.getItem("b")).toBeNull();
    phoneStore.removeItem("a");
    expect(phone.getItem("a")).toBeNull();
    expect(phoneStore.keys()).toEqual(["b"]);
    expect(phoneStore.forgets()).toBe(false);
    /* and another tab's write is read at once */
    phone.setItem("b", "3");
    expect(phoneStore.getItem("b")).toBe("3");
    /* finding out whether it forgets leaves nothing behind */
    expect(phoneStore.forgets()).toBe(false);
    expect(phoneStore.keys()).toEqual(["b"]);
  });

  for (const [name, shut] of [["one that throws at its name", blocked], ["one that is full", full]] as const) {
    it(`${name}: nothing throws, and it is all there for as long as the page is`, () => {
      shut();
      for (const s of [phoneStore, tabStore]) {
        expect(s.getItem("a")).toBeNull();
        s.setItem("a", "1");
        expect(s.getItem("a")).toBe("1");
        expect(s.keys()).toEqual(["a"]);
        s.removeItem("a");
        expect(s.getItem("a")).toBeNull();
        expect(s.keys()).toEqual([]);
      }
      expect(phoneStore.forgets()).toBe(true);
    });
  }

  it("what a full one already had is still read, and what is changed on top of it is what was changed", () => {
    full({ "ethos.daily": "2", "ethos.prefs": "{}" });
    expect(readDaily()).toBe(2);
    writeDaily(3);
    expect(readDaily()).toBe(3);
    forgetDaily();
    expect(readDaily()).toBe(1);
    expect(phoneStore.keys()).toEqual(["ethos.prefs"]);
  });

  it("the moment it can be written to again, it is, and nothing old stands in front of it", () => {
    const kept = fakeStorage();
    let shut = true;
    vi.stubGlobal("localStorage", { getItem: (k: string) => kept.getItem(k), setItem: (k: string, v: string) => (shut ? no() : kept.setItem(k, v)), removeItem: (k: string) => kept.removeItem(k) });
    phoneStore.setItem("a", "1");
    expect(kept.getItem("a")).toBeNull();
    shut = false;
    phoneStore.setItem("a", "2");
    kept.setItem("a", "3");
    expect(phoneStore.getItem("a")).toBe("3");
    expect(phoneStore.forgets()).toBe(false);
  });

  it("a server keeps nothing: what one person wrote is never the next one's", () => {
    expect(typeof localStorage).toBe("undefined");
    phoneStore.setItem("ethos.onboarding", "somebody's");
    expect(phoneStore.getItem("ethos.onboarding")).toBeNull();
    expect(phoneStore.keys()).toEqual([]);
    expect(phoneStore.forgets()).toBe(false);
  });
});

describe("the first run, in a browser that will not remember", () => {
  for (const [name, shut] of [["throws", blocked], ["is full", full]] as const) {
    it(`where storage ${name}, somebody who has answered everything is let through to the recorder`, () => {
      shut();
      expect(readPrefs()).toMatchObject({ theme: DEFAULT_PREFS.theme });
      expect(firstRun()).toBe(true);
      markWelcomed();
      expect(firstRun()).toBe(false);
      writeOnboarding({ answers: { name: null, ageBand: "18_24", goal: "sharper", pains: ["fillers"], level: "some", context: null, time: null } });
      writeOnboarding({ done: true, start: "easy", step: 14 });
      writeDaily(2);
      expect(readOnboarding()).toMatchObject({ done: true, start: "easy", answers: { ageBand: "18_24", goal: "sharper" } });
      expect(readDaily()).toBe(2);
      const nobody = { signedIn: false, anonymous: false, pendingEmail: false };
      expect(readGuest(nobody)).toMatchObject({ ready: true, scored: false, young: false });
      expect(needsAccount(nobody, "/rep", false, readGuest(nobody))).toBe(false);
      /* and the score, Later and the sheet that has been shown are as true as anywhere */
      expect(gatesShown()).toEqual({ rep1: false, streak: false });
      markScored(); markLater(); markGateShown("rep1");
      expect(readGuest(nobody)).toMatchObject({ scored: true, later: true });
      expect(gatesShown().rep1).toBe(true);
      expect(needsAccount(nobody, "/rep", false, readGuest(nobody))).toBe(true);
      writePrefs({ theme: "dark" });
      expect(readPrefs().theme).toBe("dark");
      /* what is shown once a phone is not shown to one that cannot be told it was */
      markProMomentShown();
      expect(proMomentShown()).toBe(true);
      for (const k of phoneStore.keys()) phoneStore.removeItem(k);
      expect(proMomentShown()).toBe(true);
    });

    it(`where storage ${name}, Under 16 holds for as long as the page does, and leaves nothing they said`, () => {
      shut();
      writeOnboarding({ answers: { name: null, ageBand: null, goal: "sharper", pains: [], level: null, context: null, time: null }, step: 7 });
      markUnderAge();
      forgetWalk();
      expect(readUnderAge()).toBe(true);
      expect(readOnboarding().answers.goal).toBeNull();
      expect(isOfAge(readOnboarding().answers.ageBand)).toBe(false);
      for (const k of phoneStore.keys()) phoneStore.removeItem(k);
    });

    it(`where storage ${name}, a session is where the auth client left it, so somebody who is in is not walked again`, () => {
      shut();
      /* lib/supabase-browser.ts hands the client this same store */
      phoneStore.setItem("sb-project-auth-token", JSON.stringify({ access_token: "t", user: { id: "u1", is_anonymous: false } }));
      expect(firstRun()).toBe(false);
      expect(storedAccount()).toBe(true);
      expect(phoneAccount("https://project.supabase.co")).toBe("u1");
      phoneStore.removeItem("sb-project-auth-token");
    });
  }

  it("the auth client keeps the session in it too, and never in a store of its own", () => {
    const read = (f: string) => readFileSync(path.resolve(__dirname, f), "utf8");
    expect(read("supabase-browser.ts")).toMatch(/createClient\(url, key, \{ auth: \{ storage: sessionStore \} \}\)/);
    /* which keeps a guest's aside, and is this one otherwise */
    expect(read("left-guest.ts")).toMatch(/import \{[^}]*phoneStore[^}]*\} from "\.\/store";/);
    expect(read("left-guest.ts")).toMatch(/export const sessionStore = \{[\s\S]*?getItem[\s\S]*?phoneStore/);
  });
  it("a mark that is only a mark is in one place", () => {
    const phone = fakeStorage();
    vi.stubGlobal("localStorage", phone);
    markScored();
    expect(phone.getItem(SCORED_KEY)).not.toBeNull();
  });
});

describe("a screen that broke", () => {
  const said = () => renderToStaticMarkup(createElement(Broken, { error: new Error("x"), reset: () => {} })).replace(/<[^>]+>/g, " ");
  it("says their recordings are safe, but not to a guest whose browser will have forgotten them by the next page", () => {
    vi.stubGlobal("localStorage", fakeStorage());
    expect(said()).toContain("Your recordings are safe.");
    vi.unstubAllGlobals();
    blocked();
    expect(said()).toContain("That one’s on me");
    expect(said()).not.toContain("safe");
    phoneStore.setItem("sb-project-auth-token", JSON.stringify({ access_token: "t", user: { id: "u1", is_anonymous: false } }));
    expect(said()).toContain("Your recordings are safe.");
    phoneStore.removeItem("sb-project-auth-token");
  });
});

/* ------------------------------------------------------------- the recordings, and everything else */

describe("the databases, in a browser that will not remember", () => {
  it("are empty and take nothing, and nobody who asks is thrown at", async () => {
    blocked();
    const rep = { id: "ethos-1", createdAt: 1, fields: {}, blob: new Blob(["x"]), owner: null } as unknown as OutboxRep;
    expect(await outboxPut(rep)).toBe(false);
    expect(await outboxAll()).toEqual([]);
    await outboxDelete("ethos-1");
    expect(await keptTakes()).toEqual([]);
    await dropKept("ethos-1");
    for (const way of ["signOut", "account", "replaced", "recordings"] as const) expect(() => clearPhone(way), way).not.toThrow();
    await clearTakes({ of: null });
  });
});

describe("everything that is kept goes through lib/store.ts", () => {
  const ROOT = path.resolve(__dirname, "..");
  const files = (dir: string): string[] => readdirSync(path.join(ROOT, dir), { withFileTypes: true }).flatMap((e) => {
    const at = `${dir}/${e.name}`;
    if (e.isDirectory()) return e.name === "test-stubs" || e.name === "__fixtures__" ? [] : files(at);
    return /\.tsx?$/.test(e.name) && !/\.test\.tsx?$/.test(e.name) ? [at] : [];
  });
  /** The code, without what is written about it. */
  const code = (f: string) => readFileSync(path.join(ROOT, f), "utf8").replace(/\/\*[\s\S]*?\*\//g, "").replace(/(^|\s)\/\/.*$/gm, "$1");
  const NAMES = /\b(?:localStorage|sessionStorage|indexedDB)\b/;
  /* These run in the head, before there is any code to import: each asks in a try of its own, and is run where the names throw, below. */
  const HEAD = ["components/demos/wear/boot.ts", "components/Splash.tsx", "lib/google-taken.ts", "lib/graphics.ts", "lib/text-size.ts", "lib/theme-boot.ts", "lib/walk-boot.ts"];

  it("no screen and no part of one asks the browser itself, whose names can throw", () => {
    const all = ["app", "components", "content", "lib"].flatMap(files);
    expect(all.length).toBeGreaterThan(300);
    expect(all.filter((f) => f !== "lib/store.ts" && !HEAD.includes(f) && NAMES.test(code(f)))).toEqual([]);
  });
  it("and what the head runs does so in the script and nowhere else in the file", () => {
    for (const f of HEAD) {
      expect(code(f), f).toMatch(NAMES);
      expect(code(f).replace(/`(?:\\.|[^`\\])*`/g, "``"), f).not.toMatch(NAMES);
    }
  });
});

/* ------------------------------------------------------------- what the head runs before any of it */

describe("the head's scripts, where the names themselves throw", () => {
  function head(script: string, { path: pathname = "/welcome", search = "", dark = true, reduce = true } = {}) {
    const attrs = new Map<string, string>();
    const replaced: string[] = [];
    const written: string[] = [];
    const root = { getAttribute: (n: string) => attrs.get(n) ?? null, setAttribute: (n: string, v: string) => void attrs.set(n, v), removeAttribute: (n: string) => void attrs.delete(n), appendChild: () => {}, removeChild: () => {} };
    const g: Record<string, unknown> = {
      location: { pathname, search, hash: "", replace: (u: string) => replaced.push(u) },
      document: { documentElement: root, readyState: "loading", visibilityState: "visible", querySelector: () => null, write: (s: string) => void written.push(s), createElement: () => ({ style: {} }), fonts: { ready: Promise.resolve() } },
      navigator: { userAgent: "Mozilla/5.0 (iPhone)" },
      matchMedia: (q: string) => ({ matches: q.includes("dark") ? dark : reduce }),
      performance: { now: () => 0 }, setTimeout, requestAnimationFrame: (f: () => void) => f(), screen: { width: 390, height: 844 },
      /* an iPhone with its text two steps up */
      CSS: { supports: () => true }, getComputedStyle: () => ({ fontSize: "21px" }),
      MutationObserver: class { observe() {} disconnect() {} },
    };
    g.window = { ...g, addEventListener: () => {}, devicePixelRatio: 3 };
    /* the names are looked for in the page, and it is the page that says no */
    const page = new Proxy(g, { has: (_, k) => typeof k === "string", get: (_, k) => (k === Symbol.unscopables ? undefined : ["localStorage", "sessionStorage"].includes(String(k)) ? no() : k in g ? g[String(k)] : (globalThis as Record<string | symbol, unknown>)[k]) });
    new Function("page", `with (page) {${script}}`)(page);
    return { attrs, replaced, written };
  }

  it("none of them throws", () => {
    for (const s of [themeBootScript, wornBootScript, textSizeBootScript, graphicsBootScript, googleTakenBootScript, firstRunBootScript, splashBootScript, walkBootScript]) for (const at of ["/", "/welcome", "/rep"]) expect(() => head(s, { path: at })).not.toThrow();
  });
  it("the phone's own dark and its own less motion are followed before the first paint", () => {
    const { attrs } = head(themeBootScript);
    expect([attrs.get("data-theme"), attrs.get("data-motion")]).toEqual(["dark", "reduce"]);
    const other = head(themeBootScript, { dark: false, reduce: false }).attrs;
    expect([other.get("data-theme"), other.get("data-motion")]).toEqual(["light", "full"]);
  });
  it("and so is its text size", () => {
    expect(head(textSizeBootScript).written[0]).toContain("initial-scale=1.21875");
  });
  it("it is a phone that has never opened Ethos: straight to the first run, on its landing", () => {
    expect(head(firstRunBootScript, { path: "/", search: "?utm_source=tiktok" }).replaced).toEqual(["/welcome?utm_source=tiktok"]);
    expect(head(walkBootScript).attrs.get("data-walk")).toBe("landing");
  });
  it("and it has no way in played to it, which it would be shown again on every page", () => {
    expect(head(splashBootScript).attrs.has("data-splash")).toBe(false);
  });
});
