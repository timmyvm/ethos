import { readFileSync } from "node:fs";
import path from "node:path";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { afterEach, describe, expect, it, vi } from "vitest";
import { Landing } from "@/app/welcome/Landing";
import { firstRunBootScript, walkBootScript, ONBOARDING_KEY } from "./walk-boot";
import { readOnboarding } from "./answers";
import { readUnderAge, UNDER_AGE_KEY } from "./age-gate";
import { isFirstRun, landingDue, WELCOMED_KEY } from "./onboarding";
import { ALIVE_KEY } from "./graphics";
import { SPLASH_LIFT_MS, SPLASH_WAIT_CAP_MS } from "./splash-timing";

/*
 * The first minute before any JavaScript (#508): the home-screen icon
 * goes straight to the first run (fix 14), and the server's landing is
 * shown only to a walk it is certainly for, never flashed at one that
 * goes on from where it was left (fix 13, #497).
 */
const root = path.resolve(__dirname, "..");

function page(pathname: string, search = "", store: Record<string, string> = {}, splash: string | null = null, ua = "Mozilla/5.0 (iPhone) Version/26.5 Mobile/15E148 Safari/604.1") {
  const attrs = new Map<string, string>();
  if (splash !== null) attrs.set("data-splash", splash);
  const disk = new Map(Object.entries(store));
  const replaced: string[] = [];
  /* the splash's own script has said when its line is said (lib/splash.test.ts plays it) */
  let said = () => {};
  const g = {
    window: { __said: new Promise<void>((ok) => { said = ok; }) },
    location: { pathname, search, replace: (u: string) => replaced.push(u) },
    localStorage: {
      get length() {
        return disk.size;
      },
      key: (i: number) => [...disk.keys()][i] ?? null,
      getItem: (k: string) => (disk.has(k) ? disk.get(k)! : null),
      removeItem: (k: string) => void disk.delete(k),
    },
    document: {
      documentElement: {
        getAttribute: (n: string) => (attrs.has(n) ? attrs.get(n)! : null),
        setAttribute: (n: string, v: string) => void attrs.set(n, v),
        removeAttribute: (n: string) => void attrs.delete(n),
      },
      fonts: { ready: Promise.resolve() },
    },
    performance: { now: () => 0 },
    navigator: { userAgent: ua },
    setTimeout,
    Promise,
  };
  const run = (script: string) =>
    new Function(...Object.keys(g), script)(...Object.values(g));
  return { run, attrs, replaced, said, keys: () => [...disk.keys()] };
}

const SESSION = "sb-abcd-auth-token";
const account = JSON.stringify({ access_token: "t", user: { id: "u", is_anonymous: false } });
const guest = JSON.stringify({ access_token: "t", user: { id: "g", is_anonymous: true } });

describe("the home-screen icon on a first run (fix 14)", () => {
  it("goes to the first run before Today's code loads", () => {
    const p = page("/");
    p.run(firstRunBootScript);
    expect(p.replaced).toEqual(["/welcome"]);
  });

  it("takes down the alive mark the graphics boot put up for `/`, so the landing never reads a crash", () => {
    // lib/graphics.ts's boot runs first and marks the page alive; a page
    // sent on before its code loads never takes the mark down itself, and
    // the landing's boot would read it as a crash: lite graphics, reduced
    // motion, a crash report, for every new phone (#508).
    const p = page("/", "", { [ALIVE_KEY]: JSON.stringify({ path: "/", at: 1 }) });
    p.run(firstRunBootScript);
    expect(p.replaced).toEqual(["/welcome"]);
    expect(p.keys()).not.toContain(ALIVE_KEY);
    // A page that stays keeps its mark.
    const stays = page("/", "", { [WELCOMED_KEY]: "x", [ALIVE_KEY]: "{}" });
    stays.run(firstRunBootScript);
    expect(stays.keys()).toContain(ALIVE_KEY);
  });

  it("runs after the graphics boot in the layout's head", () => {
    const layout = readFileSync(path.join(root, "app/layout.tsx"), "utf8");
    expect(layout.indexOf("__html: graphicsBootScript")).toBeGreaterThan(0);
    expect(layout.indexOf("__html: firstRunBootScript")).toBeGreaterThan(layout.indexOf("__html: graphicsBootScript"));
  });

  it("carries a camera's ?splash along", () => {
    const p = page("/", "?splash");
    p.run(firstRunBootScript);
    expect(p.replaced).toEqual(["/welcome?splash"]);
  });

  it("never moves a phone that has been here, or any other page", () => {
    for (const p of [
      page("/", "", { [WELCOMED_KEY]: "x" }),
      page("/", "", { [SESSION]: guest }),
      page("/you"),
      page("/welcome"),
    ]) {
      p.run(firstRunBootScript);
      expect(p.replaced).toEqual([]);
    }
  });

  it("decides exactly as Today's own fallback does (lib/onboarding.ts isFirstRun)", () => {
    const stores: Record<string, string>[] = [
      {},
      { [WELCOMED_KEY]: "1" },
      { [SESSION]: account },
      { [SESSION]: "" },
      { "sb-x-auth-token-code-verifier": "v" },
      { [ONBOARDING_KEY]: "{}" },
      { "ethos.theme": "dark" },
    ];
    for (const store of stores) {
      const p = page("/", "", store);
      p.run(firstRunBootScript);
      expect(p.replaced.length > 0, JSON.stringify(store)).toBe(isFirstRun(Object.keys(store)));
    }
  });
});

describe("the landing before React (fix 13)", () => {
  afterEach(() => vi.useRealTimers());

  it("is shown to a first run", () => {
    const p = page("/welcome");
    p.run(walkBootScript);
    expect(p.attrs.get("data-walk")).toBe("landing");
  });

  it("sends a finished walk with an account, or a scored first take, to Today before React", () => {
    const signed = page("/welcome", "", { [ONBOARDING_KEY]: JSON.stringify({ step: 0, done: true }), [SESSION]: account });
    signed.run(walkBootScript);
    expect(signed.replaced).toEqual(["/"]);
    const scored = page("/welcome", "", { [ONBOARDING_KEY]: JSON.stringify({ step: 0, done: true }), "ethos.first.scored": "1" });
    scored.run(walkBootScript);
    expect(scored.replaced).toEqual(["/"]);
    const young = page("/welcome", "", { [ONBOARDING_KEY]: JSON.stringify({ step: 0, done: true }), [SESSION]: account, [UNDER_AGE_KEY]: "1" });
    young.run(walkBootScript);
    expect(young.replaced).toEqual([]);
  });

  it("is hidden from a carried walk, one part way through, a finished one, and a phone that has said it is under 16", () => {
    for (const p of [
      page("/welcome", "?walk=eyJ2IjoxfQ"),
      page("/welcome", "", { [ONBOARDING_KEY]: JSON.stringify({ step: 2, done: false }) }),
      page("/welcome", "", { [ONBOARDING_KEY]: JSON.stringify({ step: 0, done: true }) }),
      page("/welcome", "", { [UNDER_AGE_KEY]: "1" }),
    ]) {
      p.run(walkBootScript);
      expect(p.attrs.get("data-walk")).toBe("resume");
    }
  });

  it("never shows it to a walk it is not for (no flash, #497)", () => {
    const walks: unknown[] = [
      null,
      {},
      { step: 0 },
      { step: 0, done: false, walk: 4 },
      { step: 0, done: false, walk: 3 },
      { step: 0, done: false, walk: 2 },
      { step: 1, walk: 4 },
      { step: 1, walk: 2 },
      { step: 2, walk: 1 },
      { step: 3 },
      { step: 0, done: true },
      { step: -1 },
      { step: "0" },
      { step: 1.5 },
      { done: "yes" },
      [],
      "x",
      7,
    ];
    let shown = 0;
    for (const w of walks) {
      for (const search of ["", "?utm_source=tiktok"]) {
        for (const young of [false, true]) {
          const store: Record<string, string> = { ...(w === null ? {} : { [ONBOARDING_KEY]: JSON.stringify(w) }), ...(young ? { [UNDER_AGE_KEY]: "1" } : {}) };
          const p = page("/welcome", search, store);
          p.run(walkBootScript);
          if (p.attrs.get("data-walk") !== "landing") continue;
          shown++;
          // Shown: the walk itself must open on it.
          vi.stubGlobal("window", { localStorage: { getItem: (k: string) => store[k] ?? null } });
          vi.stubGlobal("localStorage", { getItem: (k: string) => store[k] ?? null });
          try {
            const saved = readOnboarding();
            expect(landingDue({ done: saved.done, step: saved.step, young: readUnderAge() }), JSON.stringify(w)).toBe(true);
          } finally {
            vi.unstubAllGlobals();
          }
        }
      }
    }
    expect(shown).toBeGreaterThan(4);
  });

  it("hides Sign in from somebody who is in, never from a guest", () => {
    const a = page("/welcome", "", { [SESSION]: account });
    a.run(walkBootScript);
    expect(a.attrs.has("data-walk-account")).toBe(true);
    const g = page("/welcome", "", { [SESSION]: guest });
    g.run(walkBootScript);
    expect(g.attrs.has("data-walk-account")).toBe(false);
  });

  it("lifts the splash off a landing it drew, the way SplashLift does", async () => {
    vi.useFakeTimers();
    const p = page("/welcome", "", {}, "on");
    p.run(walkBootScript);
    await vi.advanceTimersByTimeAsync(700);
    expect(p.attrs.get("data-splash")).toBe("on");
    p.said();
    await vi.advanceTimersByTimeAsync(1);
    expect(p.attrs.get("data-splash")).toBe("out");
    await vi.advanceTimersByTimeAsync(SPLASH_LIFT_MS);
    expect(p.attrs.has("data-splash")).toBe(false);
  });

  it("holds it for as long as the phone's own launch screen is over it, which is as long as the line is not said", async () => {
    vi.useFakeTimers();
    const p = page("/welcome", "", {}, "on");
    p.attrs.set("data-launch", "new");
    p.run(walkBootScript);
    await vi.advanceTimersByTimeAsync(SPLASH_WAIT_CAP_MS + 400);
    expect(p.attrs.get("data-splash")).toBe("on");
    p.said();
    await vi.advanceTimersByTimeAsync(1);
    expect(p.attrs.get("data-splash")).toBe("out");
    expect(readFileSync(path.join(root, "app/globals.css"), "utf8")).toMatch(/:root\[data-launch="new"\]:not\(\[data-shell="app"\]\) \.splash > \.line > i \{ animation-play-state: paused; \}/);
  });

  it("says its sentence once the splash is off it, and never underneath", () => {
    const css = readFileSync(path.join(root, "app/globals.css"), "utf8");
    expect(css).toMatch(/:root\[data-splash="on"\] \.landing \*, :root\[data-splash="on"\] \.landing \*::before \{ animation-play-state: paused; \}/);
  });

  it("leaves the splash to React on a walk that goes on", async () => {
    vi.useFakeTimers();
    const p = page("/welcome", "", { [ONBOARDING_KEY]: JSON.stringify({ step: 5, done: false, walk: 4 }) }, "on");
    p.run(walkBootScript);
    await vi.advanceTimersByTimeAsync(2000);
    expect(p.attrs.get("data-splash")).toBe("on");
  });

  it("does nothing off /welcome", () => {
    for (const where of ["/", "/welcome/name"]) {
      const p = page(where);
      p.run(walkBootScript);
      expect(p.attrs.size, where).toBe(0);
    }
  });
});

/*
 * The server draws the landing seconds before its code can hear it on a
 * phone, so everything on it that can be pressed is a link, and the press is
 * felt and answered with no code at all.
 */
describe("the landing works before it wakes", () => {
  const css = readFileSync(path.join(root, "app/globals.css"), "utf8");
  const run = readFileSync(path.join(root, "app/welcome/FirstRun.tsx"), "utf8");
  const html = renderToStaticMarkup(createElement(Landing, {}));
  const layout = readFileSync(path.join(root, "app/layout.tsx"), "utf8");

  it("is what the server's frame draws, with no search-param hook to keep it out", () => {
    expect(run).toMatch(/if \(!awake \|\|/);
    expect(run).toMatch(/const \[awake, setAwake\] = useState\(false\);/);
    expect(run).not.toMatch(/useSearchParams\(/);
  });

  it("starts with a real link to a place on the page, and logs in with another", () => {
    expect(html).toMatch(/<a [^>]*class="key [^>]*href="#hello"[^>]*>Get started<\/a>|<a [^>]*href="#hello"[^>]*class="key [^>]*>Get started<\/a>/);
    expect(html).toMatch(/href="\/signin"/);
    expect(html).toMatch(/<main[^>]*id="hello"/);
    expect(html).not.toMatch(/<button/);
  });

  it("sends the words away and leaves the key down on that press, in CSS", () => {
    expect(css).toMatch(/\.landing:target > :not\(\.shelf\) \{ opacity: 0;/);
    expect(css).toMatch(/\.landing:target \.key\[data-tone="go"\] \{[^}]*transform: translateY\(var\(--depth\)\)/);
    expect(run).toMatch(/window\.location\.hash === "#hello"/);
  });

  it("is hidden from a walk that goes on, and Sign in from somebody who is in", () => {
    expect(css).toMatch(/:root\[data-walk="resume"\] \.landing \{ visibility: hidden; \}/);
    expect(css).toMatch(/:root\[data-walk-account\] \.landing \[data-login\] \{ display: none; \}/);
    expect(html).toMatch(/data-login/);
    expect(renderToStaticMarkup(createElement(Landing, { account: true }))).not.toMatch(/Sign in/);
  });

  it("runs the first-run script before the splash's and the walk's after it", () => {
    const a = layout.indexOf("__html: firstRunBootScript");
    const b = layout.indexOf("__html: splashBootScript");
    const c = layout.indexOf("__html: walkBootScript");
    expect(a).toBeGreaterThan(0);
    expect(a).toBeLessThan(b);
    expect(b).toBeLessThan(c);
  });
});

/*
 * Visitors from a post (the launch round, site audit F3 and F4): a bio
 * link's campaign tags survive the first-run redirect, and the shell is
 * marked before paint on every page.
 */
describe("a tagged link", () => {
  it("carries a link's campaign tags to the first run, and nothing else", () => {
    const p = page("/", "?utm_source=tiktok&utm_medium=social&utm_campaign=p01&utm_content=hook2&fbclid=xyz&email=a%40b.com");
    p.run(firstRunBootScript);
    expect(p.replaced).toEqual(["/welcome?utm_source=tiktok&utm_medium=social&utm_campaign=p01&utm_content=hook2"]);
  });

  it("keeps ?splash beside them, and goes bare when there is nothing to keep", () => {
    const a = page("/", "?splash&utm_source=instagram");
    a.run(firstRunBootScript);
    expect(a.replaced).toEqual(["/welcome?splash&utm_source=instagram"]);
    const b = page("/", "?ref=abc");
    b.run(firstRunBootScript);
    expect(b.replaced).toEqual(["/welcome"]);
  });

  it("drops a tag too long to be one", () => {
    const p = page("/", `?utm_source=${"x".repeat(300)}&utm_campaign=bio`);
    p.run(firstRunBootScript);
    expect(p.replaced).toEqual(["/welcome?utm_campaign=bio"]);
  });

  it("opens on the landing inside another app's browser like anywhere else", () => {
    const ig = page("/welcome", "", {}, null, "Mozilla/5.0 (iPhone) Mobile/23F84 Instagram 444.0.0.31.65 (iPhone18,3; iOS 26_5_2) NW/7 Safari/604.1");
    ig.run(walkBootScript);
    expect(ig.attrs.get("data-walk")).toBe("landing");
  });
});
