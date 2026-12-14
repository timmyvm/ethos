import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import {
  CEILING,
  CueRunner,
  LIMIT,
  MASTER_OUT,
  SETTLE_S,
  SILENCE_S,
  ceilingCurve,
  closeSound,
  playBlips,
  playSound,
  resetSoundForTests,
  silenceAll,
  soundContext,
  unlockSound,
} from "./sound";
import { RECIPES, VOICES, type Cue } from "./sound-recipes";
import { claimXpTicks } from "./use-sound-cues";

/**
 * The kit's contract (#505): one context, made only in a tap; one switch
 * (Settings' Sound), which a forced audition alone may pass; nothing
 * through a paused context; the ambient session so the silent switch
 * holds; a limiter on the master; and a moment's cues played on its
 * clock, each slot once.
 */

/* A Web Audio stand-in that records what was asked of it. */
class Param {
  value = 0;
  calls: [string, number, number?][] = [];
  setValueAtTime(v: number, t: number) {
    this.calls.push(["set", v, t]);
    this.value = v;
  }
  linearRampToValueAtTime(v: number, t: number) {
    this.calls.push(["lin", v, t]);
  }
  exponentialRampToValueAtTime(v: number, t: number) {
    this.calls.push(["exp", v, t]);
  }
  cancelScheduledValues(t: number) {
    this.calls.push(["cancel", 0, t]);
  }
}
class Node {
  outs: Node[] = [];
  constructor(public kind: string, public ctx: FakeContext) {
    ctx.nodes.push(this);
  }
  connect<T extends Node>(n: T): T {
    this.outs.push(n);
    return n;
  }
  disconnect() {}
}
class Source extends Node {
  started: number | null = null;
  stopped: number | null = null;
  start(t = 0) {
    this.started = t;
  }
  stop(t = 0) {
    this.stopped = t;
  }
}
class FakeContext {
  static made = 0;
  nodes: Node[] = [];
  state: "running" | "suspended" | "closed" = "suspended";
  currentTime = 10;
  sampleRate = 4000;
  destination = { kind: "destination" } as unknown as Node;
  resumes = 0;
  closes = 0;
  /* A real phone answers resume() later; a test can hold it suspended. */
  wakes = true;
  constructor() {
    FakeContext.made++;
  }
  resume() {
    this.resumes++;
    if (this.wakes) this.state = "running";
    return Promise.resolve();
  }
  close() {
    this.closes++;
    this.state = "closed";
    return Promise.resolve();
  }
  createGain() {
    return Object.assign(new Node("gain", this), { gain: new Param() });
  }
  createBiquadFilter() {
    return Object.assign(new Node("filter", this), { type: "", frequency: new Param(), Q: new Param(), gain: new Param() });
  }
  createDynamicsCompressor() {
    return Object.assign(new Node("compressor", this), {
      threshold: new Param(),
      knee: new Param(),
      ratio: new Param(),
      attack: new Param(),
      release: new Param(),
    });
  }
  createConvolver() {
    return Object.assign(new Node("convolver", this), { buffer: null as unknown });
  }
  createWaveShaper() {
    return Object.assign(new Node("shaper", this), { curve: null as Float32Array | null, oversample: "none" });
  }
  createStereoPanner() {
    return Object.assign(new Node("panner", this), { pan: new Param() });
  }
  createBuffer(channels: number, length: number) {
    const data = Array.from({ length: channels }, () => new Float32Array(length));
    return { getChannelData: (c: number) => data[c], length };
  }
  createBufferSource() {
    return Object.assign(new Source("buffer", this), { buffer: null as unknown, loop: false });
  }
  createOscillator() {
    return Object.assign(new Source("osc", this), { type: "", frequency: new Param(), detune: new Param() });
  }
  of(kind: string) {
    return this.nodes.filter((n) => n.kind === kind);
  }
}

const store = new Map<string, string>();
let session: { type: string } | undefined;

beforeEach(() => {
  resetSoundForTests();
  FakeContext.made = 0;
  store.clear();
  session = { type: "auto" };
  vi.stubGlobal("window", { AudioContext: FakeContext });
  vi.stubGlobal("localStorage", {
    getItem: (k: string) => store.get(k) ?? null,
    setItem: (k: string, v: string) => void store.set(k, v),
    removeItem: (k: string) => void store.delete(k),
  });
  vi.stubGlobal("navigator", {
    get audioSession() {
      return session;
    },
  });
});
afterEach(() => {
  vi.unstubAllGlobals();
});

const soundOff = () => store.set("ethos.prefs", JSON.stringify({ sound: false }));
const ctx = () => soundContext() as unknown as FakeContext;

describe("the context: made only in a tap", () => {
  it("plays nothing before a tap has made the context, and makes none", () => {
    expect(playSound("star-1")).toBeNull();
    expect(FakeContext.made).toBe(0);
  });

  it("makes one context in the tap, wakes it, primes it with a silent sample and builds the master there", () => {
    const c = unlockSound() as unknown as FakeContext;
    expect(FakeContext.made).toBe(1);
    expect(c.state).toBe("running");
    expect(c.of("buffer")[0]).toMatchObject({ started: 0 });
    expect(c.of("compressor")).toHaveLength(1);
    expect(unlockSound()).toBe(c as unknown as AudioContext);
    expect(FakeContext.made).toBe(1);
  });

  /* #505 review, from wt-onboard's 399ea8f: an iPhone makes the context
     on a tap's pointerdown, which WebKit does not count as the gesture,
     and lets it sound only on the same tap's touchend. */
  it("primes and wakes again on every tap until the context runs, then leaves it alone", () => {
    const c = unlockSound() as unknown as FakeContext;
    c.state = "suspended";
    c.wakes = false;
    unlockSound();
    expect(FakeContext.made).toBe(1);
    expect(c.of("buffer").filter((b) => (b as Source).started === 0)).toHaveLength(2);
    expect(c.resumes).toBe(2);
    c.state = "running";
    unlockSound();
    expect(c.of("buffer").filter((b) => (b as Source).started === 0)).toHaveLength(2);
    expect(c.resumes).toBe(2);
  });

  it("closes when asked (leaving the introduction), and the next tap makes a new one", () => {
    const c = unlockSound() as unknown as FakeContext;
    closeSound();
    expect(c.closes).toBe(1);
    expect(soundContext()).toBeNull();
    expect(playSound("star-1")).toBeNull();
    const d = unlockSound() as unknown as FakeContext;
    expect(FakeContext.made).toBe(2);
    expect(d).not.toBe(c);
    expect(d.of("compressor")).toHaveLength(1);
    expect(() => closeSound()).not.toThrow();
    expect(() => closeSound()).not.toThrow();
  });

  it("asks for the ambient session in the tap, so the silent switch holds and other audio keeps playing", () => {
    unlockSound();
    expect(session?.type).toBe("ambient");
  });
});

describe("the switch (Settings, Sound)", () => {
  it("plays with Sound on, the default", () => {
    unlockSound();
    expect(playSound("star-1")).not.toBeNull();
  });

  it("plays nothing with Sound off, unless the audition forces it", () => {
    unlockSound();
    soundOff();
    const before = ctx().of("osc").length;
    expect(playSound("three")).toBeNull();
    expect(ctx().of("osc").length).toBe(before);
    expect(playSound("three", { force: true })).not.toBeNull();
  });

  it("plays nothing through a context the phone paused, and asks it to wake", () => {
    unlockSound();
    ctx().state = "suspended";
    const resumes = ctx().resumes;
    expect(playSound("star-2")).toBeNull();
    expect(ctx().resumes).toBe(resumes + 1);
  });

  it("leaves a playing take's session alone", () => {
    unlockSound();
    session = { type: "playback" };
    playSound("star-1");
    expect(session.type).toBe("playback");
  });
});

describe("playing a sound", () => {
  it("strikes every partial of every note, after the limiter has settled", () => {
    const c = unlockSound() as unknown as FakeContext;
    const before = c.of("osc").length;
    c.currentTime = 10.1;
    playSound("star-3");
    const oscs = c.of("osc").slice(before) as Source[];
    const partials = RECIPES["star-3"].notes.reduce((a, n) => a + VOICES[n.voice].length, 0);
    expect(oscs).toHaveLength(partials);
    for (const o of oscs) expect(o.started!).toBeGreaterThanOrEqual(10 + SETTLE_S - 1e-9);
  });

  it("runs the master through a limiter, so a pile of coins never clips", () => {
    const c = unlockSound() as unknown as FakeContext;
    const lim = c.of("compressor")[0] as unknown as { threshold: Param; ratio: Param };
    expect(lim.threshold.value).toBe(LIMIT.threshold);
    expect(LIMIT.threshold).toBeLessThanOrEqual(-1);
    expect(lim.ratio.value).toBeGreaterThanOrEqual(12);
  });

  /* The #505 review rendered stacks through Chromium's own Web Audio:
     eleven sounds at once came out at +0.6 dBFS, ten payouts at +1.6,
     past the compressor. The chain ends in a ceiling. */
  it("ends the chain in a ceiling no stack of sounds can pass", () => {
    const c = unlockSound() as unknown as FakeContext;
    const [shaper] = c.of("shaper") as unknown as { curve: Float32Array; oversample: string; outs: unknown[] }[];
    expect(shaper.outs).toEqual([c.destination]);
    expect(shaper.oversample).toBe("4x");
    const gains = c.of("gain") as unknown as { gain: Param; outs: unknown[] }[];
    expect(gains.some((g) => g.outs[0] === shaper && g.gain.value > 0)).toBe(true);
    const curve = shaper.curve;
    expect(Math.max(...curve.map(Math.abs))).toBeLessThanOrEqual(CEILING.top + 1e-6);
    expect(20 * Math.log10(CEILING.top)).toBeLessThanOrEqual(-0.5 + 1e-3);
  });

  it("leaves every level a sound reaches alone, and bends only what is over the knee", () => {
    const curve = ceilingCurve();
    const at = (x: number) => {
      /* The WaveShaper's own reading: linear between the curve's points. */
      const p = ((x + 1) / 2) * (curve.length - 1);
      const i = Math.min(curve.length - 2, Math.floor(p));
      return curve[i] + (curve[i + 1] - curve[i]) * (p - i);
    };
    expect(curve.length % 2).toBe(1);
    expect(at(0)).toBeCloseTo(0, 9);
    for (const x of [0.01, 0.2, 0.5, 0.82, CEILING.knee]) {
      expect(at(x)).toBeCloseTo(x, 5);
      expect(at(-x)).toBeCloseTo(-x, 5);
    }
    let last = -Infinity;
    for (let x = -1; x <= 1; x += 0.001) {
      const y = at(x);
      expect(y).toBeGreaterThanOrEqual(last - 1e-9);
      last = y;
    }
    expect(at(1)).toBeLessThan(CEILING.top);
    expect(at(1)).toBeGreaterThan(CEILING.knee);
  });

  it("stops a sound in a 40ms fade", () => {
    const c = unlockSound() as unknown as FakeContext;
    const p = playSound("three")!;
    c.currentTime = 11;
    p.stop();
    const stops = c.of("osc").map((o) => (o as Source).stopped);
    expect(stops.every((s) => s !== null)).toBe(true);
  });

  it("plays the introduction's blips on the same context and switch", () => {
    const c = unlockSound() as unknown as FakeContext;
    const before = c.of("osc").length;
    const blip = { type: "sine" as const, freq: 600, endFreq: 470, peak: 0.03, attackS: 0.004, decayS: 0.036, at: 0 };
    playBlips([blip]);
    expect(c.of("osc").length).toBe(before + 1);
    soundOff();
    playBlips([blip]);
    expect(c.of("osc").length).toBe(before + 1);
  });
});

describe("CueRunner: a moment's sounds on its clock", () => {
  function clock() {
    let now = 0;
    let id = 0;
    const timers = new Map<number, { at: number; fn: () => void }>();
    return {
      now: () => now,
      set: (fn: () => void, ms: number) => {
        timers.set(++id, { at: now + ms, fn });
        return id;
      },
      clear: (h: unknown) => void timers.delete(h as number),
      advance(ms: number) {
        now += ms;
        for (const [k, t] of [...timers].sort((a, b) => a[1].at - b[1].at)) {
          if (t.at <= now) {
            timers.delete(k);
            t.fn();
          }
        }
      },
      pending: () => timers.size,
    };
  }
  const cue = (sound: Cue["sound"], atMs: number, slot: string = sound): Cue => ({ sound, atMs, slot });
  /* Each cue laid on the fake clock, as the kit lays it on the audio clock. */
  const scheduleOn = (c: ReturnType<typeof clock>, played: string[]) => (q: Cue, delayMs: number) => {
    const h = c.set(() => void played.push(q.sound), delayMs);
    return () => c.clear(h);
  };

  it("plays each cue at its time", () => {
    const c = clock();
    const played: string[] = [];
    const r = new CueRunner(scheduleOn(c, played), c.now);
    r.run([cue("star-1", 660), cue("star-2", 780)]);
    c.advance(700);
    expect(played).toEqual(["star-1"]);
    c.advance(100);
    expect(played).toEqual(["star-1", "star-2"]);
  });

  it("never plays a slot twice, and a moment read later takes the slot it waited in", () => {
    const c = clock();
    const played: string[] = [];
    const r = new CueRunner(scheduleOn(c, played), c.now);
    r.run([cue("star-1", 100), cue("best", 1000, "top")]);
    c.advance(200);
    /* The level-up is read after the stored row lands: it replaces the best. */
    r.run([cue("star-1", 100), cue("level", 1000, "top")]);
    c.advance(1000);
    expect(played).toEqual(["star-1", "level"]);
  });

  it("plays a cue that arrives after its time at once", () => {
    const c = clock();
    const played: string[] = [];
    const r = new CueRunner(scheduleOn(c, played), c.now);
    r.run([cue("star-1", 100)]);
    c.advance(2000);
    r.run([cue("star-1", 100), cue("lesson", 1000, "top")]);
    c.advance(0);
    expect(played).toEqual(["star-1", "lesson"]);
  });

  it("drops whatever has not played when the screen goes", () => {
    const c = clock();
    const played: string[] = [];
    const r = new CueRunner(scheduleOn(c, played), c.now);
    r.run([cue("star-1", 100), cue("three", 1000)]);
    c.advance(150);
    r.cancel();
    c.advance(2000);
    expect(played).toEqual(["star-1"]);
    expect(c.pending()).toBe(0);
  });
});

describe("a moment's cues on the audio clock", () => {
  it("lays every cue at once at its own time, so a busy page cannot make a ding late", () => {
    const c = unlockSound() as unknown as FakeContext;
    c.currentTime = 20;
    const before = c.of("osc").length;
    const r = new CueRunner(undefined, () => 0);
    r.run([
      { sound: "star-1", atMs: 660, slot: "star-1" },
      { sound: "star-2", atMs: 780, slot: "star-2" },
    ]);
    const starts = (c.of("osc").slice(before) as Source[]).map((o) => o.started!);
    const firstOf = (id: "star-1" | "star-2") => 20 + 0.01 + (id === "star-1" ? 0.66 : 0.78);
    expect(Math.min(...starts)).toBeCloseTo(firstOf("star-1"), 6);
    expect(starts.some((t) => Math.abs(t - firstOf("star-2")) < 1e-6)).toBe(true);
  });

  /* The #505 review: a drop was stop()'s 40ms fade, so a cue replaced
     (or a screen left) within 40ms of its start sounded on the way down. */
  it("drops a sound due within the fade whole: gain to nothing now, every source stopped before its start", () => {
    const c = unlockSound() as unknown as FakeContext;
    c.currentTime = 40;
    const before = c.of("osc").length;
    const gainsBefore = c.of("gain").length;
    const p = playSound("star-2")!;
    expect(p.startsAt).toBeCloseTo(40.01, 6);
    p.drop();
    const oscs = c.of("osc").slice(before) as Source[];
    for (const o of oscs) expect(o.stopped!).toBeLessThan(o.started!);
    const bus = c.of("gain")[gainsBefore] as unknown as { gain: Param };
    expect(bus.gain.calls.at(-1)).toEqual(["set", 0, 40]);
    /* A sound already sounding is not dropped: it rings out. */
    const q = playSound("star-1")!;
    const sounding = c.of("osc").slice(before + oscs.length) as Source[];
    const ends = sounding.map((o) => o.stopped);
    c.currentTime = 40.2;
    q.drop();
    expect(sounding.map((o) => o.stopped)).toEqual(ends);
  });

  it("stops a cue that has not started when the screen goes", () => {
    const c = unlockSound() as unknown as FakeContext;
    c.currentTime = 30;
    let now = 0;
    const r = new CueRunner(undefined, () => now);
    const before = c.of("osc").length;
    r.run([{ sound: "three", atMs: 1000, slot: "payout" }]);
    now = 200;
    r.cancel();
    const oscs = c.of("osc").slice(before) as Source[];
    /* Stopped before its start: it never sounds. */
    for (const o of oscs) expect(o.stopped!).toBeLessThan(o.started!);
  });
});

describe("silenceAll: everything off at Record's press (plan 5.1)", () => {
  it("calls off every waiting cue, fades the master to nothing within 30 ms, and the next sound brings it back", () => {
    const c = unlockSound() as unknown as FakeContext;
    c.currentTime = 50;
    const [shaper] = c.of("shaper");
    const out = (c.of("gain") as unknown as { gain: Param; outs: unknown[] }[]).find((g) => g.outs[0] === shaper)!;
    let now = 0;
    const r = new CueRunner(undefined, () => now);
    const before = c.of("osc").length;
    r.run([{ sound: "star-1", atMs: 800, slot: "star-1" }]);
    const waiting = c.of("osc").slice(before) as Source[];
    const ringing = playSound("three")!;
    const rung = c.of("osc").slice(before + waiting.length) as Source[];
    c.currentTime = 50.1;
    now = 100;
    expect(ringing.startsAt).toBeLessThan(50.1);
    silenceAll();
    /* The waiting star never sounds. */
    for (const o of waiting) expect(o.stopped!).toBeLessThan(o.started!);
    /* The master is at nothing by 30 ms, and what was sounding stops with it. */
    const fade = out.gain.calls.filter((k) => k[0] === "lin").at(-1)!;
    expect(fade[1]).toBe(0);
    expect(fade[2]! - 50.1).toBeLessThanOrEqual(0.03 + 1e-9);
    expect(SILENCE_S).toBeLessThanOrEqual(0.03);
    for (const o of rung) expect(o.stopped!).toBeLessThanOrEqual(50.1 + 0.05 + 1e-9);
    /* A later run of the same runner plays again; the next sound brings the master back as it starts. */
    const p = playSound("star-2")!;
    const back = out.gain.calls.at(-1)!;
    expect(back[0]).toBe("set");
    expect(back[1]).toBe(MASTER_OUT);
    expect(back[2]!).toBeGreaterThanOrEqual(50.1 + SILENCE_S - 1e-9);
    expect(back[2]!).toBeLessThanOrEqual(Math.max(p.startsAt, 50.1 + SILENCE_S) + 1e-9);
  });

  it("is safe before any tap, and with nothing playing", () => {
    expect(() => silenceAll()).not.toThrow();
    unlockSound();
    expect(() => silenceAll()).not.toThrow();
  });
});

describe("XP today's ticks on You", () => {
  it("are owed once per rise this phone has heard, and only when a sound could play", () => {
    expect(claimXpTicks(30, "2026-11-18")).toBe(false); // no tap yet: still owed
    unlockSound();
    expect(claimXpTicks(30, "2026-11-18")).toBe(true);
    expect(claimXpTicks(30, "2026-11-18")).toBe(false);
    expect(claimXpTicks(40, "2026-11-18")).toBe(true);
    soundOff();
    expect(claimXpTicks(50, "2026-11-18")).toBe(false);
  });
});
