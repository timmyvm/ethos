import { readFileSync } from "node:fs";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { Demos } from "@/components/demos/Demos";
import { BLIP, HEARD, NOBODY, POKE_MS, met, poked, turned, type Does } from "@/components/demos/poke";
import { DEMOS_POSES, demosLayers, demosSvg, eyesOf, type DemosPose } from "@/components/demos/rig";
import { TALK } from "@/lib/intro-sound";

/*
 * Demos, pressed (components/demos/poke.ts). Three people who tried the app pressed him on
 * every page he was on, and he never blinked. These hold what he answers with, and that he
 * never takes a press that belongs to what he is standing in.
 */
const felt = vi.hoisted(() => ({ moments: [] as string[], blips: [] as number[], sounding: false }));
vi.mock("@/lib/haptics", () => ({ pressFelt: (m: string) => felt.moments.push(m) }));
vi.mock("@/lib/audio-session", () => ({ takePlaying: () => felt.sounding }));
vi.mock("@/lib/prefs", async (real) => ({ ...(await real<object>()), prefersReducedMotion: () => calm }));
vi.mock("@/components/SoundUnlock", () => ({ loadKit: () => ({ then: (fn: (k: object) => void) => fn({ soundContext: () => ({ state: "running" }), playBlips: (b: unknown[]) => felt.blips.push(b.length) }) }) }));
let calm = false;

describe("what each press is met with", () => {
  const five = (ms: number) => { let was = NOBODY; const all: Does[] = []; for (let i = 0; i < 6; i++) { const m = met(was, 1000 + i * ms); was = m.presses; all.push(m.does); } return all; };
  it("a blip, an ear, a laugh, and the fifth inside three seconds is one too many", () => expect(five(500)).toEqual(["up", "ear", "laugh", "up", "cross", "up"]));
  it("five slow ones never annoy him: he begins again", () => expect(five(900)).toEqual(["up", "ear", "laugh", "up", "up", "ear"]));
  it("forgets after a while", () => expect(met({ n: 2, first: 0, last: 0 }, 5000).does).toBe("up"));
  it("speaks in his own voice, a third higher for an ear and low when he has had enough", () => {
    expect([BLIP.freq, BLIP.endFreq, BLIP.attackS]).toEqual([TALK.freq, TALK.endFreq, TALK.attackS]);
    expect(HEARD.ear[0].freq / HEARD.up[0].freq).toBeCloseTo(1.26, 2);
    expect(HEARD.cross[0].freq).toBeLessThan(HEARD.up[0].freq * 0.7);
    expect(HEARD.up[0].attackS + HEARD.up[0].decayS).toBeCloseTo(0.06, 5);
  });
  it("is over in the time the stylesheet has for it", () => {
    const css = readFileSync("components/demos/demos.css", "utf8");
    const secs = (name: string) => [...css.matchAll(new RegExp(`${name} ([\\d.]+)s[^;,]*?(?: (\\d))?[;,]`, "g"))].map((m) => Number(m[1]) * Number(m[2] ?? 1) * 1000);
    for (const [name, most] of [["d-poke-up", POKE_MS.up], ["d-poke-ear", POKE_MS.ear], ["d-poke-ha", POKE_MS.laugh], ["d-poke-cross", POKE_MS.cross]] as const) {
      expect(secs(name).length, name).toBeGreaterThan(0);
      for (const ms of secs(name)) expect(ms, name).toBeLessThanOrEqual(most + 1);
    }
  });
});

describe("his eyes", () => {
  it("turn to the finger, and no further than an eye goes", () => {
    expect(turned(0, 0)).toEqual([0, 0]);
    expect(turned(400, 0)).toEqual([11, 0]);
    expect(turned(0, -400)).toEqual([0, -12]);
    /* a finger between them is looked at by both */
    expect(turned(54, 0)[0]).toBeGreaterThan(9);
    expect(turned(-54, 0)[0]).toBeLessThan(-9);
  });
  it("are in every drawing of him that answers, a second pair where his own are shut, and never shown", () => {
    for (const pose of DEMOS_POSES) {
      const { up } = demosLayers(pose, "t", { alive: true });
      expect(up.match(/class="d-own d-[lr]"/g), pose).toHaveLength(2);
      expect(up.match(/class="d-other d-[lr]" display="none"/g), pose).toHaveLength(2);
      expect(up.match(/class="d-low" display="none"/g), pose).toHaveLength(2);
      expect(up.match(/class="d-gaze d-gaze-l"/g), pose).toHaveLength(1);
      expect(up.match(/class="d-hit"/g), pose).toHaveLength(1);
      expect(eyesOf(pose).shut, pose).toBe(["celebrate", "listen", "pleased", "beaten", "asleep", "snoozing", "attablelistens", "buried"].includes(pose));
    }
  });
  it("has no hole in him a finger falls through: every piece of where he can be pressed is drawn the same way round", () => {
    /* a press on his chest, right under his chin, met nothing in every pose that stands, and people said that he ignored them */
    for (const pose of DEMOS_POSES) {
      const d = /class="d-hit" d="([^"]+)"/.exec(demosLayers(pose, "t", { alive: true }).up)![1];
      for (const piece of d.split(/(?=M)/)) {
        const sweeps = [...piece.matchAll(/a[\d.]+ [\d.]+ 0 1 ([01])/g)].map((m) => m[1]);
        if (sweeps.length) { expect(sweeps, `${pose}: ${piece}`).toEqual(["0", "0"]); continue; }
        /* the only one with corners is his trunk */
        expect(piece, pose).toBe("M104 236V430H296V236Z");
      }
    }
  });
  it("cost a picture of him nothing", () => {
    for (const pose of DEMOS_POSES) expect(demosSvg(pose, "t"), pose).not.toMatch(/d-hit|d-other|d-low|display="none"/);
  });
});

describe("where he answers", () => {
  const html = (props: Parameters<typeof Demos>[0]) => renderToStaticMarkup(createElement(Demos, props));
  it("everywhere he is alive, and not where he is a picture or something else is pressed", () => {
    expect(html({})).toContain("d-hit");
    for (const props of [{ quiet: true }, { idle: false }, { crop: "bust" as const }, { crop: "head" as const }, { line: 0.02 }]) expect(html(props), JSON.stringify(props)).not.toContain("d-hit");
  });
  it("is no stop for the keyboard, and is called what he was", () => {
    expect(html({})).not.toMatch(/tabindex|role=|aria-label/);
    expect(html({})).toMatch(/aria-hidden="true"/);
  });
  it("opens the letter when it is empty", () => {
    expect(html({ pose: "letter" })).toContain('data-pose="letter"');
    expect(html({ pose: "letter", open: true })).toContain('data-pose="opened"');
    expect(html({ pose: "hello", open: true })).toContain('data-pose="hello"');
  });
});

describe("a finger on him", () => {
  const win = new Map<string, (e: object) => void>();
  let live = false;
  let inside = false;
  const him = (pose: DemosPose = "neutral", talking = false) => {
    const life = { hold: vi.fn(), go: vi.fn(), wear() {}, end() {} };
    const vars: Record<string, string> = {};
    const box = (left: number) => ({ getBoundingClientRect: () => ({ left, top: 160, width: 50, height: 60 }) });
    const node = {
      dataset: {} as Record<string, string>, offsetWidth: 420, parentElement: null,
      style: { setProperty: (k: string, v: string) => { vars[k] = v; } },
      closest: () => (inside ? {} : null),
      querySelectorAll: (q: string) => (q.startsWith(".d-l") ? [box(120)] : [box(230)]),
      getBoundingClientRect: () => ({ left: 0, top: 0, width: 420, height: 450 }),
    };
    const p = poked(node as unknown as HTMLElement, () => ({ pose, talking, life }));
    const at = (x: number, y: number) => ({ clientX: x, clientY: y, isPrimary: true, button: 0, pointerType: "touch" });
    return { is: node.dataset, vars, life, p, down: (x = 100, y = 190) => p.press(at(x, y) as unknown as PointerEvent), move: (x: number, y: number) => win.get("pointermove")?.(at(x, y)), up: (x = 100, y = 190) => win.get("pointerup")?.(at(x, y)), cancel: () => win.get("pointercancel")?.({}) };
  };
  beforeEach(() => {
    vi.useFakeTimers();
    felt.moments = []; felt.blips = []; felt.sounding = false; calm = false; live = false; inside = false;
    win.clear();
    vi.stubGlobal("window", Object.assign(Object.create(globalThis), { addEventListener: (t: string, f: (e: object) => void) => win.set(t, f), removeEventListener: (t: string) => win.delete(t) }));
    vi.stubGlobal("document", { querySelector: () => (live ? {} : null), scrollingElement: null });
  });
  afterEach(() => { vi.useRealTimers(); vi.unstubAllGlobals(); });

  it("is down at once with his eyes on it, and stays so for as long as it is there", () => {
    const d = him();
    d.down();
    expect(d.is).toMatchObject({ pressed: "", see: "look", mouth: "o" });
    expect(Number.parseFloat(d.vars["--lx"])).toBeLessThan(0);
    expect(felt.moments).toEqual(["tap"]);
    expect(d.life.hold).toHaveBeenCalled();
    vi.advanceTimersByTime(5000);
    expect(d.is.pressed).toBe("");
    expect(felt.blips).toEqual([]);
    d.up();
    expect(d.is).toMatchObject({ poke: "up", see: "look" });
    expect("pressed" in d.is).toBe(false);
    expect(felt.blips).toEqual([1]);
    vi.advanceTimersByTime(POKE_MS.up);
    expect(d.is).toEqual({});
    expect(d.life.go).toHaveBeenCalled();
  });
  it("shows a quick tap for as long as a key does", () => {
    const d = him();
    d.down();
    vi.advanceTimersByTime(30);
    d.up();
    expect(d.is.pressed).toBe("");
    vi.advanceTimersByTime(61);
    expect(d.is.poke).toBe("up");
  });
  it("the fifth is one too many: brows down, and away from the finger", () => {
    const d = him();
    for (let i = 0; i < 5; i++) { d.down(); vi.advanceTimersByTime(100); d.up(); vi.advanceTimersByTime(330); }
    expect(d.is).toMatchObject({ poke: "cross", see: "cross", mouth: "flat" });
    expect(d.vars["--lean"]).toBe("7deg");
    vi.advanceTimersByTime(POKE_MS.cross);
    expect(d.is).toEqual({});
  });
  it("with his counter out he is found counting: a paw goes over the number, and after that he is as he always is", () => {
    const d = him("count");
    d.down(); vi.advanceTimersByTime(100); d.up();
    expect(d.is).toMatchObject({ poke: "caught", see: "caught", mouth: "flat" });
    vi.advanceTimersByTime(POKE_MS.caught);
    expect(d.is).toEqual({});
    d.down(); vi.advanceTimersByTime(100); d.up();
    expect(d.is.poke).toBe("ear");
    const drawn = (pose: DemosPose) => renderToStaticMarkup(createElement(Demos, { pose }));
    expect(drawn("count").match(/<g class="d-cover" display="none">/g)).toHaveLength(1);
    expect(drawn("neutral") + drawn("listen")).not.toContain("d-cover");
  });

  it("asleep, he opens the eye it is nearer to and shuts it again, and says nothing", () => {
    const d = him("asleep");
    d.down(300);
    expect(d.is).toMatchObject({ see: "peep", peep: "r" });
    vi.advanceTimersByTime(100);
    d.up(300);
    vi.advanceTimersByTime(700);
    expect(d.is.see).toBe("peep");
    vi.advanceTimersByTime(200);
    expect(d.is.see).toBeUndefined();
    expect(felt.blips).toEqual([]);
  });
  it("only looks while a mic is open or a recording sounds", () => {
    for (const how of ["mic", "sound"]) {
      live = how === "mic";
      felt.sounding = how === "sound";
      felt.moments = [];
      const d = him();
      d.down();
      expect(d.is, how).toMatchObject({ see: "look" });
      expect("pressed" in d.is, how).toBe(false);
      vi.advanceTimersByTime(120);
      d.up();
      expect(d.is.poke, how).toBeUndefined();
      expect([felt.moments, felt.blips], how).toEqual([[], []]);
    }
  });
  it("with less motion asked for, looks and blips and does not go down", () => {
    calm = true;
    const d = him();
    d.down();
    vi.advanceTimersByTime(120);
    expect(d.is).toMatchObject({ see: "look" });
    expect("pressed" in d.is).toBe(false);
    d.up();
    expect(d.is.poke).toBeUndefined();
    expect(felt.blips).toEqual([1]);
  });
  it("leaves the press to what he is standing in", () => {
    inside = true;
    const d = him();
    d.down();
    expect(d.is).toEqual({});
    expect(felt.moments).toEqual([]);
    expect(win.size).toBe(0);
  });
  it("is let go of quietly by a finger that was only going past, and goes on looking after it", () => {
    const d = him();
    d.down();
    vi.advanceTimersByTime(120);
    d.move(300, 190);
    expect("pressed" in d.is).toBe(false);
    expect(Number.parseFloat(d.vars["--lx"])).toBeGreaterThan(0);
    d.up(300);
    expect(felt.blips).toEqual([]);
    vi.advanceTimersByTime(POKE_MS.up);
    expect(d.is).toEqual({});
  });
  it("goes on saying what he was saying", () => {
    const d = him("speak", true);
    d.is.mouth = "open";
    d.down();
    expect(d.is.mouth).toBe("open");
  });
  it("leaves nothing behind when he goes", () => {
    const d = him();
    d.down();
    d.p.end();
    expect(win.size).toBe(0);
  });
});
