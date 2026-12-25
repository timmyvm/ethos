import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { ACTS, OPENING, REST_MS, live, nextAct, restMs, smooth, type Act } from "@/components/demos/life";
import { DEMOS_POSES, demosLayers, demosSvg, eyesOf } from "@/components/demos/rig";
import { readFileSync } from "node:fs";
import { openLayer } from "./overlay-layers";

/*
 * What Demos does when nobody has asked him anything, and when he stops
 * (components/demos/life.ts). He took a decoder and a graphics context to blink
 * once; now he takes nothing at all while nobody can see him.
 */
describe("one thing at a time", () => {
  it("rests two to five seconds between, never on a beat", () => {
    expect(restMs(0)).toBe(REST_MS[0]);
    expect(restMs(1)).toBe(REST_MS[1]);
    expect(restMs(-3)).toBe(REST_MS[0]);
    expect(restMs(7)).toBe(REST_MS[1]);
    expect(REST_MS[0]).toBeGreaterThanOrEqual(1500);
  });
  it("mostly blinks, and never blinks a shut eye or looks away from what he is looking at", () => {
    const all = (pose: (typeof DEMOS_POSES)[number]) => new Set(Array.from({ length: 100 }, (_, i) => nextAct(pose, i / 100)));
    expect([...all("neutral")].sort()).toEqual(["blink", "ear", "glance", "slow", "twice"]);
    expect(Array.from({ length: 100 }, (_, i) => nextAct("neutral", i / 100)).filter((a) => a === "blink").length).toBeGreaterThan(50);
    expect(Array.from({ length: 100 }, (_, i) => nextAct("neutral", i / 100)).filter((a) => a === "slow").length).toBeLessThan(12);
    for (const shut of ["celebrate", "pleased", "asleep"] as const) expect([...all(shut)], shut).toEqual(["ear"]);
    for (const looking of ["think", "peek", "clock", "build"] as const) expect(all(looking).has("glance"), looking).toBe(false);
  });
  it("does nothing at all while he listens: his ears are the voice's", () => {
    for (const pose of ["listen", "attablelistens", "buried"] as const) expect(Array.from({ length: 20 }, (_, i) => nextAct(pose, i / 20)), pose).toEqual(Array(20).fill(null));
  });
  it("each thing is played by the stylesheet, and is over in the time it is given", () => {
    const css = readFileSync("components/demos/demos.css", "utf8");
    for (const [act, ms] of Object.entries(ACTS)) {
      const rule = new RegExp(`data-does="${act}"\\][^{]*\\{ animation: ([^;]+);`).exec(css)?.[1];
      expect(rule, act).toBeTruthy();
      const [, takes, late, times] = /([\d.]+)s\b(?:[^\d]*(?:cubic-bezier\([^)]*\)|linear|step-end|ease-in-out|ease-out))?(?:\s+([\d.]+)s)?(?:\s+(\d+))?$/.exec(rule!) ?? [];
      expect((Number(takes) * Number(times ?? 1) + Number(late ?? 0)) * 1000, `${act}: ${rule}`).toBeLessThanOrEqual(ms + 1);
    }
  });
});

describe("how he blinks", () => {
  const css = readFileSync("components/demos/demos.css", "utf8");
  const at = (name: string) => new RegExp(`@keyframes ${name} \\{([^@]*?)\\} \\}`).exec(css)![1];
  it("with lids, over an eye that does not change: half, shut, half, open, 40 ms each, and a slow one 90", () => {
    /* it was the whole eye squashed flat, pupil and shine and all, and a camera catches that on nearly every page */
    expect(css).not.toMatch(/d-eye[^{]*\{[^}]*scaleY/);
    const up = demosLayers("neutral", "t", { alive: true }).up;
    expect(up.match(/class="d-lid d-half"/g)).toHaveLength(2);
    expect(up.match(/class="d-lid d-shut"/g)).toHaveLength(1);
    expect([ACTS.blink / 4, ACTS.slow / 4]).toEqual([40, 90]);
    expect(at("d-half")).toMatch(/0%, 50% \{ visibility: visible; \} 25%, 75%, 100% \{ visibility: hidden;/);
    expect(at("d-shut")).toMatch(/0%, 50%, 100% \{ visibility: hidden; \} 25% \{ visibility: visible;/);
  });
  it("in every pose with his eyes open, and never in a picture of him", () => {
    for (const pose of DEMOS_POSES) {
      expect(demosLayers(pose, "t", { blinks: true }).up.includes("d-shut"), pose).toBe(!eyesOf(pose).shut);
      expect(demosSvg(pose, "t"), pose).not.toContain("d-lid");
    }
  });
});

describe("where he was not a moment ago", () => {
  it("he lands once: a change of pose is him changing, and never him coming back", () => {
    /* left on, his landing began again from nothing as each change ended, and he was gone from the screen for a sixth of a second (held in a browser by scripts/check-motion.mjs) */
    const src = readFileSync("components/demos/Demos.tsx", "utf8");
    expect(src).toContain('data-arrive={arrive && !landed ? "" : undefined}');
    expect(src).toMatch(/if \(pose === worn\) \{[\s\S]{0,420}?return;\s*\}[^}]*?setLanded\(true\);/);
    /* asked for another and back again before he had changed, his eyes are open again: they were left shut */
    expect(src).toMatch(/if \(\/\^down\$\|-first\$\/\.test\(el\.current\?\.dataset\.swap \?\? ""\)\) delete el\.current!\.dataset\.swap;/);
  });
});

describe("his ears", () => {
  it("are quick to a word and slow to let it go, whatever the screen runs at", () => {
    expect(smooth(0, 1, 1000 / 60)).toBeCloseTo(0.35, 5);
    expect(smooth(1, 0, 1000 / 60)).toBeCloseTo(0.92, 5);
    /* two frames at 120 are one at 60 */
    expect(smooth(smooth(0, 1, 1000 / 120), 1, 1000 / 120)).toBeCloseTo(0.35, 5);
    /* a tab that was away does not make them jump */
    expect(smooth(0, 1, 5000)).toBeLessThan(0.85);
    /* a frame can be stamped before the clock was read, by a lot on a phone that stalled as its mic opened: his ears wait, and never run backwards through the roof */
    expect(smooth(0.2, 1, -500)).toBe(0.2);
  });
});

describe("only while somebody can see him", () => {
  let hidden = false;
  let see: (on: boolean) => void;
  const heard = new Map<string, () => void>();
  const node = () => ({ dataset: {} as Record<string, string>, style: { setProperty: vi.fn() } });
  beforeEach(() => {
    vi.useFakeTimers();
    vi.spyOn(Math, "random").mockReturnValue(0);
    hidden = false;
    heard.clear();
    vi.stubGlobal("window", globalThis);
    vi.stubGlobal("document", { get hidden() { return hidden; }, addEventListener: (t: string, f: () => void) => heard.set(t, f), removeEventListener: (t: string) => heard.delete(t) });
    vi.stubGlobal("IntersectionObserver", class { constructor(f: (e: { isIntersecting: boolean }[]) => void) { see = (on) => f([{ isIntersecting: on }]); } observe() {} disconnect() {} });
  });
  afterEach(() => { vi.useRealTimers(); vi.restoreAllMocks(); vi.unstubAllGlobals(); });
  const him = (pose: Parameters<ReturnType<typeof live>["wear"]>[0] = "neutral", calm = false) => { const n = node(); const l = live(n as unknown as HTMLElement, calm); l.wear(pose); return { n, l, is: () => ({ awake: "idle" in n.dataset, does: (n.dataset.does ?? null) as Act | null }) }; };

  it("sleeps until he is on the screen, then breathes, rests and blinks", () => {
    const d = him();
    vi.advanceTimersByTime(60_000);
    expect(d.is()).toEqual({ awake: false, does: null });
    see(true);
    expect(d.is()).toEqual({ awake: true, does: null });
    vi.advanceTimersByTime(REST_MS[0]);
    expect(d.is().does).toBe("blink");
    vi.advanceTimersByTime(ACTS.blink);
    expect(d.is().does).toBeNull();
  });
  it("stops off the screen, in a hidden tab and under a sheet, and goes on after", () => {
    const d = him();
    see(true);
    see(false);
    expect(d.is().awake).toBe(false);
    see(true);
    hidden = true;
    heard.get("visibilitychange")!();
    expect(d.is().awake).toBe(false);
    hidden = false;
    heard.get("visibilitychange")!();
    expect(d.is().awake).toBe(true);
    const shut = openLayer({ contains: () => false } as unknown as Node);
    expect(d.is().awake).toBe(false);
    vi.advanceTimersByTime(60_000);
    expect(d.is().does).toBeNull();
    shut();
    expect(d.is().awake).toBe(true);
  });
  it("on the sheet itself he goes on", () => {
    const d = him();
    see(true);
    const shut = openLayer({ contains: () => true } as unknown as Node);
    expect(d.is().awake).toBe(true);
    shut();
  });
  it("waves hello once, when he is first seen, and not again after a sheet", () => {
    expect(OPENING.hello).toBe("wave");
    const d = him("hello");
    see(true);
    expect(d.is().does).toBe("wave");
    vi.advanceTimersByTime(ACTS.wave);
    see(false);
    see(true);
    expect(d.is().does).toBeNull();
  });
  it("on a small phone he waves as he arrives, and then holds still", () => {
    const d = him("hello", true);
    see(true);
    expect(d.is()).toEqual({ awake: false, does: "wave" });
    vi.advanceTimersByTime(ACTS.wave);
    vi.advanceTimersByTime(60_000);
    expect(d.is()).toEqual({ awake: false, does: null });
  });
  it("his stopwatch goes a second at a time, and stops when nobody is looking", () => {
    const d = him("clock");
    see(true);
    vi.advanceTimersByTime(3050);
    expect(d.n.style.setProperty.mock.calls).toEqual([["--hand", "1"], ["--hand", "2"], ["--hand", "3"]]);
    see(false);
    vi.advanceTimersByTime(5000);
    expect(d.n.style.setProperty).toHaveBeenCalledTimes(3);
  });
  it("leaves nothing running when he goes", () => {
    const d = him("clock");
    see(true);
    d.l.end();
    vi.advanceTimersByTime(60_000);
    expect(d.is()).toEqual({ awake: false, does: null });
    expect(heard.size).toBe(0);
  });
});
