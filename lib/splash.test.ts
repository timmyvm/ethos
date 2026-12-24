import { readFileSync } from "node:fs";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { afterEach, describe, expect, it, vi } from "vitest";
import { Splash, splashBootScript } from "@/components/Splash";
import capacitorConfig from "../capacitor.config";
import { LAUNCH_SHELL } from "./native";
import { SPLASH_LATE_MS, SPLASH_LIFT_MS, SPLASH_REST_MS, SPLASH_WAIT_CAP_MS } from "./splash-timing";
import { walkBootScript } from "./walk-boot";

/*
 * The way in (components/Splash.tsx): the name, a line said once, and off. It is
 * drawn before any JavaScript, once a tab, and in the iPhone app it has to meet
 * the launch screen that is in the binary.
 */
const IPHONE = "Mozilla/5.0 (iPhone; CPU iPhone OS 26_5 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Mobile/15E148";
function open({ path = "/", search = "", ua = IPHONE, seen = false, robot = false, theme = "light", reduce = false, installed = false, clock = () => 0 }: { path?: string; search?: string; ua?: string; seen?: boolean; robot?: boolean; theme?: "light" | "dark"; reduce?: boolean; installed?: boolean; /** ms since they asked for the page */ clock?: () => number } = {}) {
  const el = (attrs: Record<string, string>) => {
    const has = new Map(Object.entries(attrs));
    const seen: { names: string[]; tell: () => void }[] = [];
    return {
      getAttribute: (n: string) => has.get(n) ?? null,
      setAttribute: (n: string, v: string) => { has.set(n, v); for (const s of [...seen]) if (s.names.includes(n)) s.tell(); },
      removeAttribute(n: string) { has.delete(n); for (const s of [...seen]) if (s.names.includes(n)) s.tell(); },
      seen,
    };
  };
  const root = el({ "data-theme": theme, "data-motion": reduce ? "reduce" : "full" });
  const bar = el({ content: theme === "dark" ? "#121212" : "#ffffff" });
  const tab = new Map(seen ? [["ethos.splash", "1"]] : []);
  const later: [number, () => void][] = [];
  class Eye {
    private on: { list: ReturnType<typeof el>["seen"]; item: { names: string[]; tell: () => void } }[] = [];
    constructor(private readonly tell: () => void) {}
    observe(node: ReturnType<typeof el>, { attributeFilter }: { attributeFilter: string[] }) { const item = { names: attributeFilter, tell: this.tell }; node.seen.push(item); this.on.push({ list: node.seen, item }); }
    disconnect() { for (const { list, item } of this.on) list.splice(list.indexOf(item), 1); }
  }
  const frame: (() => void)[] = [];
  let heard: ((e: unknown) => void) | null = null;
  const window_: { __said?: Promise<void> } = {};
  const g = {
    window: window_,
    location: { pathname: path, search },
    navigator: { userAgent: ua, webdriver: robot },
    localStorage: { length: 0, key: () => null, getItem: () => null },
    sessionStorage: { getItem: (k: string) => tab.get(k) ?? null, setItem: (k: string, v: string) => void tab.set(k, v) },
    document: { documentElement: root, fonts: { ready: Promise.resolve() }, querySelector: (q: string) => (q === 'meta[name="theme-color"]' ? bar : null), addEventListener: (_: string, f: (e: unknown) => void) => { heard = f; }, removeEventListener: () => { heard = null; } },
    matchMedia: (q: string) => ({ matches: installed && q.includes("standalone") }),
    performance: { now: clock },
    requestAnimationFrame: (f: () => void) => void frame.push(f),
    MutationObserver: Eye,
    setTimeout: (f: () => void, ms: number) => (vi.isFakeTimers() ? void setTimeout(f, ms) : void later.push([ms, f])),
  };
  const run = (script: string) => new Function(...Object.keys(g), script)(...Object.values(g));
  run(splashBootScript);
  return { splash: root.getAttribute("data-splash"), launch: root.getAttribute("data-launch"), tab, root, bar, later, run, paints: () => frame.splice(0).forEach((f) => f()), bars: (e: { animationName: string; target: { nextSibling: unknown } }) => heard?.(e) };
}

describe("when it shows", () => {
  it("once a tab, on the app's own pages", () => {
    expect(open()).toMatchObject({ splash: "on", launch: null });
    expect(open().tab.get("ethos.splash")).toBe("1");
    expect(open({ seen: true }).splash).toBeNull();
    for (const path of ["/about", "/privacy", "/terms", "/auth/callback"]) expect(open({ path }).splash, path).toBeNull();
    for (const path of ["/welcome", "/history", "/aboutness"]) expect(open({ path }).splash, path).toBe("on");
  });
  it("never to a camera or a crawler, unless it asks", () => {
    expect(open({ robot: true }).splash).toBeNull();
    expect(open({ robot: true, search: "?splash" }).splash).toBe("on");
    expect(open({ seen: true, search: "?a=1&splash" }).splash).toBe("on");
  });
});

/*
 * Seen whole or not at all. It used to be timed from when the page was asked for, so on
 * a quick open it left with two thirds of its line up, and on a slow one it was a flash
 * of orange, already leaving, with none.
 */
describe("the line under the name", () => {
  afterEach(() => vi.useRealTimers());
  const [takes, each, wait] = /animation: splash-say (\d+)ms var\(--move\) calc\(var\(--k\) \* (\d+)ms \+ (\d+)ms\) backwards/.exec(readFileSync("app/globals.css", "utf8"))!.slice(1).map(Number);
  const BARS = 48;

  /** The way in over the landing: the head runs at `head`, and the first frame is painted at `paint`. How much of the line was up as it left, and when; or that it was never there. */
  async function played(head: number, paint: number, how: Parameters<typeof open>[0] = {}) {
    vi.useFakeTimers();
    const t0 = Date.now();
    const clock = () => Date.now() - t0;
    await vi.advanceTimersByTimeAsync(head);
    const p = open({ path: "/welcome", clock, ...how });
    p.run(walkBootScript);
    await vi.advanceTimersByTimeAsync(paint - head);
    p.paints();
    if (p.root.getAttribute("data-splash") !== "on") { await vi.advanceTimersByTimeAsync(6000); return { seen: false, back: p.root.getAttribute("data-splash") }; }
    let up = 0;
    for (let k = 0; k < BARS; k++) setTimeout(() => { up++; p.bars({ animationName: "splash-say", target: { nextSibling: k < BARS - 1 ? {} : null } }); }, wait + each * k + takes);
    /* the landing's own words end too, and are not the line */
    setTimeout(() => p.bars({ animationName: "word-in", target: { nextSibling: null } }), 10);
    let left = null as { up: number; at: number } | null;
    p.root.seen.push({ names: ["data-splash"], tell: () => { if (!left && p.root.getAttribute("data-splash") === "out") left = { up, at: clock() - paint }; } });
    await vi.advanceTimersByTimeAsync(6000);
    return { seen: true, ...left!, back: p.root.getAttribute("data-splash") };
  }

  it("is finished, wherever the first frame falls, or was never there", async () => {
    for (const [head, paint] of [[0, 0], [0, 16], [90, 300], [252, 377], [SPLASH_LATE_MS, SPLASH_LATE_MS]]) {
      const it = await played(head, paint);
      expect(it, `${head}, ${paint}`).toMatchObject({ seen: true, up: BARS, back: null });
      /* and it has rested, so what they saw was a whole one */
      expect((it as { at: number }).at - (wait + each * (BARS - 1) + takes)).toBe(SPLASH_REST_MS);
    }
    for (const [head, paint] of [[SPLASH_LATE_MS + 1, 900], [900, 940], [3000, 3100]]) expect(await played(head, paint), `${head}, ${paint}`).toEqual({ seen: false, back: null });
  });
  it("a stylesheet that keeps the first frame back counts as waiting too: the splash is taken off before it is ever painted", async () => {
    expect(await played(120, 900)).toEqual({ seen: false, back: null });
  });
  it("an app that was opened has its way in, however long it took, and whole", async () => {
    for (const how of [{ installed: true }, { ua: `${IPHONE} EthosApp/1.0` }, { search: "?splash" }]) expect(await played(1800, 2900, how), JSON.stringify(how)).toMatchObject({ seen: true, up: BARS, back: null });
  });
  it("with less motion there is no line to say, so there is none of it", () => {
    expect(open({ reduce: true }).splash).toBeNull();
    expect(open({ reduce: true }).tab.get("ethos.splash")).toBe("1");
    expect(open({ reduce: true, search: "?splash" }).splash).toBe("on");
  });
  it("one that never says it is done is lifted anyway, before the stylesheet fades it by itself", async () => {
    vi.useFakeTimers();
    const p = open({ path: "/welcome" });
    p.run(walkBootScript);
    p.paints();
    await vi.advanceTimersByTimeAsync(SPLASH_WAIT_CAP_MS - 1);
    expect(p.root.getAttribute("data-splash")).toBe("on");
    await vi.advanceTimersByTimeAsync(1);
    expect(p.root.getAttribute("data-splash")).toBe("out");
    await vi.advanceTimersByTimeAsync(SPLASH_LIFT_MS);
    expect(p.root.getAttribute("data-splash")).toBeNull();
  });
});

describe("the bar a browser draws over the page", () => {
  const go = /--go: (#[0-9a-f]{6});/.exec(readFileSync("app/globals.css", "utf8"))![1];
  it("is the orange while it is up, whatever the page says meanwhile, and the page's own as it lifts", () => {
    for (const theme of ["light", "dark"] as const) {
      const ground = theme === "dark" ? "#121212" : "#ffffff";
      const { root, bar } = open({ theme });
      expect(bar.getAttribute("content")).toBe(go);
      /* the page wakes and sets its own (components/Theme.tsx) */
      bar.setAttribute("content", ground);
      expect(bar.getAttribute("content")).toBe(go);
      root.setAttribute("data-splash", "out");
      expect(bar.getAttribute("content")).toBe(ground);
      /* and it is out of the way for good */
      bar.setAttribute("content", "#123456");
      root.removeAttribute("data-splash");
      expect(bar.getAttribute("content")).toBe("#123456");
    }
  });
  it("is given back when nothing came to lift it, once it has faded by itself", () => {
    const { bar, later } = open();
    const [, hold, late] = /animation: splash-fallback (\d+)ms var\(--ease-out\) ([\d.]+)s forwards/.exec(readFileSync("app/globals.css", "utf8"))!;
    expect(later).toHaveLength(1);
    expect(later[0][0]).toBeGreaterThanOrEqual(Number(late) * 1000 + Number(hold));
    expect(SPLASH_WAIT_CAP_MS).toBeLessThan(Number(late) * 1000);
    later[0][1]();
    expect(bar.getAttribute("content")).toBe("#ffffff");
  });
  it("is left alone where there is no orange: a page that skips it, and today's app", () => {
    expect(open({ seen: true }).bar.getAttribute("content")).toBe("#ffffff");
    expect(open({ ua: `${IPHONE} EthosApp/1.0` }).bar.getAttribute("content")).toBe("#ffffff");
  });
});

describe("after the iPhone's own launch screen", () => {
  it("is the orange one only where the binary's is", () => {
    expect(LAUNCH_SHELL).toBe("1.0.1");
    for (const v of ["0.6", "1", "1.0", "1.0.0"]) expect(open({ ua: `${IPHONE} EthosApp/${v}` }).launch, v).toBe("old");
    for (const v of ["1.0.1", "1.0.2", "1.0.10", "1.1", "2", "2.0.1"]) expect(open({ ua: `${IPHONE} EthosApp/${v}` }).launch, v).toBe("new");
    /* a shell that names no version is one that is already out there */
    for (const agent of ["EthosApp/", "EthosApp/beta"]) expect(open({ ua: `${IPHONE} ${agent}` }).launch, agent).toBe("old");
    expect(open({ ua: `${IPHONE} NotEthosApp/9` }).launch).toBeNull();
  });
  it("the one on the App Store has the old white screen, and the next build has the new one", () => {
    expect(open({ ua: `${IPHONE} EthosApp/1.0` }).launch).toBe("old");
    expect(open({ ua: `${IPHONE} ${capacitorConfig.ios?.appendUserAgent}` }).launch).toBe("new");
  });
});

describe("what it is", () => {
  const html = renderToStaticMarkup(createElement(Splash));
  const css = readFileSync("app/globals.css", "utf8");
  const rule = (sel: string) => { const i = css.indexOf(`${sel} {`); return i < 0 ? "" : css.slice(i, css.indexOf("}", i)); };

  it("is the name and one line, and fetches nothing", () => {
    expect(html.replace(/<[^>]+>/g, "")).toBe("ethos");
    expect((html.match(/<i /g) ?? []).length).toBe(48);
    expect(html).not.toMatch(/<img|url\(|<svg/);
    expect(html).toMatch(/^<div class="splash" aria-hidden="true">/);
  });
  it("costs a page that does not show it nothing but a few bytes", () => {
    expect(rule(".splash")).toContain("display: none");
    expect(html.length).toBeLessThan(2600);
  });
  it("says the line in well under a second, and lifts in the time it is given", () => {
    const [, takes, each, late] = /animation: splash-say (\d+)ms var\(--move\) calc\(var\(--k\) \* (\d+)ms \+ (\d+)ms\) backwards/.exec(css)!.map(Number);
    expect(takes + 47 * each + late + SPLASH_REST_MS).toBeLessThan(800);
    expect(rule(':root[data-splash="out"] .splash')).toContain(`transition: transform ${SPLASH_LIFT_MS}ms`);
    expect(rule(':root[data-splash="out"] .splash')).toContain("translateY(-100%)");
  });
  it("is taken off a page the server drew by lib/walk-boot.ts in the same time", () => {
    const walk = readFileSync("lib/walk-boot.ts", "utf8");
    expect(walk).toMatch(/window\.__said/);
    expect(readFileSync("components/SplashLift.tsx", "utf8")).toMatch(/__said/);
    const gone = /removeAttribute\('data-splash'\); \}, (\$\{SPLASH_LIFT_MS\}|\d+)\)/.exec(walk)?.[1];
    expect(gone === "${SPLASH_LIFT_MS}" ? SPLASH_LIFT_MS : Number(gone)).toBe(SPLASH_LIFT_MS);
  });
  it("on the old white one it is the name on the page's own ground, and goes as it came", () => {
    const old = rule(':root[data-launch="old"] .splash');
    expect(old).toContain("background: var(--ground)");
    expect(rule(':root[data-launch="old"] .splash > .line')).toContain("visibility: hidden");
    expect(rule(':root[data-launch="old"][data-splash="out"] .splash')).toMatch(/transform: none; opacity: 0/);
  });
});

describe("the launch screen in the binary is its first frame", () => {
  const sb = readFileSync("native/ios/App/App/Base.lproj/LaunchScreen.storyboard", "utf8");
  const css = readFileSync("app/globals.css", "utf8");
  const go = /--go: (#[0-9a-f]{6});/.exec(css)![1];

  it("is the orange, in light and in dark", () => {
    const ground = JSON.parse(readFileSync("native/ios/App/App/Assets.xcassets/SplashGround.colorset/Contents.json", "utf8")) as { colors: { appearances?: unknown; color: { components: Record<string, string> } }[] };
    expect(ground.colors).toHaveLength(1);
    const { red, green, blue } = ground.colors[0].color.components;
    expect(`#${[red, green, blue].map((c) => c.slice(2).toLowerCase()).join("")}`).toBe(go);
    expect(sb).toContain('<color key="backgroundColor" name="SplashGround"/>');
  });
  it("has the name where the page has it: 34 above the middle, in the box it was drawn in", () => {
    /* one column in the middle of the screen: the name (78 at 1.08), 24, and the line's 44 */
    const size = Number(/<Wordmark size=\{(\d+)\}/.exec(readFileSync("components/Splash.tsx", "utf8"))![1]);
    const gap = Number(/:root\[data-splash\] \.splash \{[^}]*gap: (\d+)px/.exec(css)![1]);
    const line = Number(/\.splash > \.line \{[^}]*height: (\d+)px/.exec(css)![1]);
    const name = size * 1.08;
    expect((name + gap + line) / 2 - name / 2).toBeCloseTo(34, 0);
    expect(sb).toMatch(/firstAttribute="centerY" secondItem="Ze5-6b-2t3" secondAttribute="centerY" constant="-34"/);
    expect(sb).toMatch(/firstAttribute="centerX" secondItem="Ze5-6b-2t3" secondAttribute="centerX" id/);
    const [w, h] = [Number(/firstAttribute="width" constant="(\d+)"/.exec(sb)![1]), Number(/firstAttribute="height" constant="(\d+)"/.exec(sb)![1])];
    expect(sb).toContain('image="SplashName"');
    for (const [scale, file] of [[1, "splash-name.png"], [2, "splash-name@2x.png"], [3, "splash-name@3x.png"]] as const) {
      const png = readFileSync(`native/ios/App/App/Assets.xcassets/SplashName.imageset/${file}`);
      expect([png.readUInt32BE(16), png.readUInt32BE(20)], file).toEqual([w * scale, h * scale]);
    }
  });
});
