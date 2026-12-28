import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import {
  CEILING,
  CueRunner,
  IDLE_S,
  LIMIT,
  MASTER_OUT,
  ONSET_LEAD_S,
  REVERSE_FROM,
  SETTLE_S,
  SILENCE_S,
  canSound,
  ceilingCurve,
  closeSound,
  decodeSamples,
  holdAwake,
  makeSound,
  playBlips,
  playSound,
  renderRecipe,
  resetSoundForTests,
  sampleReady,
  silenceAll,
  soundContext,
  trimOnset,
  unlockSound,
  wakeSound,
} from "./sound";
import * as Kit from "./sound";
import { resetAudioSessionForTests, setAudioSession } from "./audio-session";
import { NO_VARIATION, RECIPES, VARIATION_LIMITS, VOICES, recipe, type Cue, type Variation } from "./sound-recipes";
import { SAMPLES } from "./sound-samples";
import { installSoundUnlock, loadKit, resetSoundUnlockForTests } from "../components/SoundUnlock";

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
  setTargetAtTime(v: number, t: number, k: number) {
    this.calls.push(["to", v, t]);
    this.k = k;
  }
  k = 0;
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
type Buf = { numberOfChannels: number; length: number; sampleRate: number; getChannelData: (c: number) => Float32Array };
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
  suspends = 0;
  hears: Record<string, () => void> = {};
  addEventListener(kind: string, fn: () => void) {
    this.hears[kind] = fn;
  }
  resume() {
    this.resumes++;
    if (this.wakes) this.state = "running";
    return Promise.resolve();
  }
  suspend() {
    this.suspends++;
    this.state = "suspended";
    return Promise.resolve();
  }
  /* What a phone decodes: the bytes are a length; the buffer is that many samples of silence, then a click. */
  decoded: Buf | null = null;
  decodeAudioData(bytes: ArrayBuffer) {
    const b = this.createBuffer(1, bytes.byteLength, this.sampleRate);
    b.getChannelData(0)[100] = 0.5;
    this.decoded = b;
    return Promise.resolve(b);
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
  createBuffer(channels: number, length: number, sampleRate = this.sampleRate): Buf {
    const data = Array.from({ length: channels }, () => new Float32Array(length));
    return { numberOfChannels: channels, length, sampleRate, getChannelData: (c: number) => data[c] };
  }
  createBufferSource() {
    return Object.assign(new Source("buffer", this), { buffer: null as unknown, loop: false, detune: new Param(), playbackRate: new Param() });
  }
  createOscillator() {
    return Object.assign(new Source("osc", this), { type: "", frequency: new Param(), detune: new Param() });
  }
  createMediaStreamSource() {
    return new Node("mic", this);
  }
  of(kind: string) {
    return this.nodes.filter((n) => n.kind === kind);
  }
}

const store = new Map<string, string>();
let session: { type: string } | undefined;

/* The layer's bytes, as the site serves them; counted, so Sound off can be seen to fetch nothing. */
let fetches: string[] = [];
let serve: (url: string) => Promise<{ ok: boolean; arrayBuffer: () => Promise<ArrayBuffer> }>;

beforeEach(() => {
  resetSoundForTests();
  resetAudioSessionForTests();
  resetSoundUnlockForTests();
  FakeContext.made = 0;
  store.clear();
  session = { type: "auto" };
  fetches = [];
  serve = () => Promise.resolve({ ok: true, arrayBuffer: () => Promise.resolve(new ArrayBuffer(400)) });
  vi.stubGlobal("fetch", (url: string) => {
    fetches.push(url);
    return serve(url);
  });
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
  vi.useRealTimers();
  vi.unstubAllGlobals();
});

/** Every promise the kit chained, run. */
const settle = async () => {
  for (let i = 0; i < 10; i++) await Promise.resolve();
};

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

  it("plays nothing through a context the phone paused, and asks it to wake", async () => {
    unlockSound();
    /* it woke, and then the phone paused it */
    await Promise.resolve();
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

/* ------------------------------------------------------------------ */
/* The YAY wave's player (plan.md 5.2, WP2; tests 5.5)                 */
/* ------------------------------------------------------------------ */

type Osc = Source & { frequency: Param; detune: Param; outs: Node[] };
type Gain = Node & { gain: Param };
const oscsOf = (c: FakeContext, from: number) => c.of("osc").slice(from) as Osc[];
const gainOf = (o: Node) => o.outs[0] as Gain;

describe("a steady pitch is the oscillator's value (the phase gate)", () => {
  it("sets every partial's frequency as its value, never as an event on its clock", () => {
    const c = unlockSound() as unknown as FakeContext;
    const before = c.of("osc").length;
    playSound("star-3", { vary: NO_VARIATION });
    const oscs = oscsOf(c, before);
    const want = RECIPES["star-3"].notes.flatMap((n) => VOICES[n.voice].map((p) => n.freq * p.ratio));
    expect(oscs.map((o) => o.frequency.value)).toEqual(want);
    for (const o of oscs) expect(o.frequency.calls).toEqual([]);
  });
});

describe('env "reverse": best\'s swell', () => {
  it("rises from 18 dB under its top over its attack, the upper partials later, then is cut", () => {
    const c = unlockSound() as unknown as FakeContext;
    const swell = { voice: "glass" as const, freq: 1174.66, at: 0, peak: 0.2, decay: 0.015, attack: 0.245, env: "reverse" as const };
    const before = c.of("osc").length;
    const p = renderRecipe(c as unknown as BaseAudioContext, { gain: 1, wet: 0, notes: [swell], hiss: [] }, 20);
    const oscs = oscsOf(c, before);
    expect(oscs).toHaveLength(VOICES.glass.length);
    const top = 20 + swell.attack;
    oscs.forEach((o, i) => {
      const part = VOICES.glass[i];
      const peak = swell.peak * part.gain;
      const g = gainOf(o).gain.calls;
      const from = part.decay >= 1 ? 20 : top - swell.attack * part.decay;
      expect(o.started).toBeCloseTo(from, 9);
      expect(g[0]).toEqual(["set", 0.0001, from]);
      if (part.decay >= 1) expect(g[1][0]).toBe("lin"), expect(g[1][1]).toBeCloseTo(peak * REVERSE_FROM, 9);
      const rise = g.find((k) => k[0] === "exp")!;
      expect(rise[1]).toBeCloseTo(peak, 9);
      expect(rise[2]).toBeCloseTo(top, 9);
      expect(g.at(-1)![0]).toBe("lin");
      expect(g.at(-1)![2]).toBeCloseTo(top + swell.decay, 9);
      expect(o.frequency.value).toBeCloseTo(swell.freq * part.ratio, 6);
    });
    /* The upper partials come in later than the fundamental. */
    expect(Math.min(...oscs.slice(1).map((o) => o.started!))).toBeGreaterThan(oscs[0].started!);
    expect(REVERSE_FROM).toBeCloseTo(Math.pow(10, -18 / 20), 9);
    expect(p.endsAt).toBeCloseTo(top + swell.decay, 9);
  });

  it("plays in best, the one recipe that has it", () => {
    const c = unlockSound() as unknown as FakeContext;
    const before = c.of("osc").length;
    playSound("best", { vary: NO_VARIATION });
    const starts = oscsOf(c, before).map((o) => o.started!);
    const t0 = Math.min(...starts);
    /* The swell's fundamental starts with the sound; its strike lands at 0.26. */
    expect(starts.some((t) => Math.abs(t - t0) < 1e-9)).toBe(true);
    expect(RECIPES.best.notes.filter((n) => n.env === "reverse")).toHaveLength(1);
  });
});

describe("the upper partials' balance (Recipe.bright)", () => {
  it("scales every partial above the fundamental, and leaves the fundamental alone", () => {
    const c = unlockSound() as unknown as FakeContext;
    const note = { voice: "glass" as const, freq: 1174.66, at: 0, peak: 0.5, decay: 0.3, attack: 0.006 };
    const peaks = (bright: number) => {
      const before = c.of("osc").length;
      renderRecipe(c as unknown as BaseAudioContext, { gain: 1, wet: 0, notes: [note], hiss: [], bright }, 20);
      return oscsOf(c, before).map((o) => gainOf(o).gain.calls.find((k) => k[0] === "lin")![1]);
    };
    const plain = peaks(0);
    const up = peaks(0.04);
    expect(up[0]).toBeCloseTo(plain[0], 12);
    for (let i = 1; i < plain.length; i++) expect(up[i] / plain[i]).toBeCloseTo(1.04, 9);
  });
});

describe("the glance's variation (plan.md section 4)", () => {
  it("transposes every note by the moment's cents and moves the sound's gain by its dB, never its timing", () => {
    const c = unlockSound() as unknown as FakeContext;
    const vary: Variation = { cents: 6, db: () => 0.1, bright: 0 };
    const before = c.of("osc").length;
    const gainsBefore = c.of("gain").length;
    const p = playSound("star-1", { vary })!;
    const oscs = oscsOf(c, before);
    const want = RECIPES["star-1"].notes.flatMap((n) => VOICES[n.voice].map((q) => n.freq * q.ratio * Math.pow(2, 6 / 1200)));
    oscs.forEach((o, i) => expect(o.frequency.value).toBeCloseTo(want[i], 6));
    const bus = c.of("gain")[gainsBefore] as Gain;
    expect(bus.gain.value).toBeCloseTo(RECIPES["star-1"].gain * Math.pow(10, 0.1 / 20), 9);
    const plain = playSound("star-1", { vary: NO_VARIATION })!;
    expect(p.endsAt - p.startsAt).toBeCloseTo(plain.endsAt - plain.startsAt, 9);
  });

  it("stays inside its limits when a sound plays alone and draws its own", () => {
    const c = unlockSound() as unknown as FakeContext;
    for (let k = 0; k < 40; k++) {
      const before = c.of("osc").length;
      const gainsBefore = c.of("gain").length;
      playSound("ding");
      const f0 = oscsOf(c, before)[0].frequency.value;
      const cents = 1200 * Math.log2(f0 / RECIPES.ding.notes[0].freq);
      expect(Math.abs(cents)).toBeLessThanOrEqual(VARIATION_LIMITS.cents + 1e-6);
      const db = 20 * Math.log10((c.of("gain")[gainsBefore] as Gain).gain.value / RECIPES.ding.gain);
      expect(Math.abs(db)).toBeLessThanOrEqual(VARIATION_LIMITS.db + 1e-6);
    }
  });

  it("is one draw for a whole moment: every cue a runner lays shares it", () => {
    const got: Variation[] = [];
    const r = new CueRunner((_q, _d, vary) => {
      got.push(vary);
      return () => {};
    }, () => 0);
    r.run([
      { sound: "star-1", atMs: 100, slot: "star-1" },
      { sound: "star-2", atMs: 220, slot: "star-2" },
      { sound: "three", atMs: 500, slot: "three" },
    ]);
    expect(got).toHaveLength(3);
    expect(new Set(got).size).toBe(1);
    expect(got[0]).toBe(r.vary);
    expect(Math.abs(r.vary.cents)).toBeLessThanOrEqual(VARIATION_LIMITS.cents);
  });
});

describe("the layer: air, fetched, decoded, trimmed, laid", () => {
  it("cuts a layer to its first sample over -60 dBFS, less 2 ms", () => {
    const c = new FakeContext();
    const b = c.createBuffer(1, 1000, 4000);
    b.getChannelData(0)[300] = 0.25;
    const t = trimOnset(c as unknown as BaseAudioContext, b as unknown as AudioBuffer) as unknown as Buf;
    const lead = Math.round(ONSET_LEAD_S * 4000);
    expect(t.length).toBe(1000 - (300 - lead));
    expect(t.getChannelData(0)[lead]).toBe(0.25);
    /* Nothing to cut: the same buffer. */
    const quiet = c.createBuffer(1, 10, 4000);
    quiet.getChannelData(0)[0] = 0.5;
    expect(trimOnset(c as unknown as BaseAudioContext, quiet as unknown as AudioBuffer)).toBe(quiet);
  });

  it("fetches the layer once with Sound on, decodes it on the context in the tap, trimmed", async () => {
    const c = unlockSound() as unknown as FakeContext;
    await settle();
    expect(fetches).toEqual([SAMPLES.air.url]);
    expect(sampleReady("air")).toBe(true);
    unlockSound();
    await settle();
    expect(fetches).toHaveLength(1);
    expect(c.decoded).not.toBeNull();
  });

  it("fetches nothing with Sound off", async () => {
    soundOff();
    unlockSound();
    await settle();
    expect(fetches).toEqual([]);
    expect(sampleReady("air")).toBe(false);
  });

  it("leaves the layer out when the fetch fails or the file is not served, and tries again on a later tap", async () => {
    serve = () => Promise.resolve({ ok: false, arrayBuffer: () => Promise.resolve(new ArrayBuffer(0)) });
    unlockSound();
    await settle();
    expect(sampleReady("air")).toBe(false);
    serve = () => Promise.reject(new Error("offline"));
    unlockSound();
    await settle();
    expect(sampleReady("air")).toBe(false);
    serve = () => Promise.resolve({ ok: true, arrayBuffer: () => Promise.resolve(new ArrayBuffer(400)) });
    unlockSound();
    await settle();
    expect(sampleReady("air")).toBe(true);
  });

  it("skips a layer whose buffer is not ready, and never waits for it", () => {
    serve = () => new Promise(() => {});
    const c = unlockSound() as unknown as FakeContext;
    const layers = () => c.of("buffer").filter((b) => !(b as unknown as { loop: boolean }).loop && (b as Source).started !== 0);
    const before = layers().length;
    const p = playSound("boss", { vary: NO_VARIATION });
    expect(p).not.toBeNull();
    /* The hiss's noise loops; a layer does not, and none was laid. */
    expect(c.of("buffer").some((b) => (b as unknown as { loop: boolean }).loop)).toBe(true);
    expect(layers().length).toBe(before);
  });

  it("lays a ready layer through the recipe's level, at its gainDb and its time, with the glance's cents, and no room send", async () => {
    const c = unlockSound() as unknown as FakeContext;
    await settle();
    const buffersBefore = c.of("buffer").length;
    const vary: Variation = { cents: -4, db: () => 0, bright: 0 };
    const p = playSound("boss", { vary })!;
    const [src] = c.of("buffer").slice(buffersBefore).filter((b) => !(b as unknown as { loop: boolean }).loop) as (Source & { buffer: Buf; detune: Param; outs: Node[] })[];
    const layer = recipe("boss").layers![0];
    expect(src.buffer).toBeDefined();
    expect(src.started).toBeCloseTo(p.startsAt + layer.at, 9);
    expect(src.detune.value).toBe(-4);
    const g = src.outs[0] as Gain;
    expect(g.gain.value).toBeCloseTo(Math.pow(10, (layer.gainDb + SAMPLES.air.gainDb) / 20), 9);
    const dry = g.outs[0] as Gain;
    expect(dry.gain.value).toBeCloseTo(RECIPES.boss.gain, 9);
    /* Into the master's input, and nowhere else: not the room. */
    expect(dry.outs).toHaveLength(1);
    expect(dry.outs[0].kind).toBe("gain");
    expect(c.of("convolver").some((r) => r === (dry.outs[0] as Node))).toBe(false);
    /* Dropped before it starts: not one sample of it. */
    p.drop();
    expect(src.stopped!).toBeLessThanOrEqual(src.started!);
  });

  it("renders a layer from the samples it is handed (the audition's own decode)", () => {
    const c = new FakeContext();
    const air = c.createBuffer(1, 100, 4000) as unknown as AudioBuffer;
    renderRecipe(c as unknown as BaseAudioContext, { gain: 1, wet: 0.2, notes: [], hiss: [], layers: [{ sample: "air", at: 0.1, gainDb: 0 }] }, 5, { samples: new Map([["air", air]]) });
    const [src] = c.of("buffer") as (Source & { buffer: unknown })[];
    expect(src.buffer).toBe(air);
    expect(src.started).toBeCloseTo(5.1, 9);
  });
});

describe("a take of the person's own playing: the kit drops its cues", () => {
  it("starts nothing while a take plays back, and plays again once it stops", () => {
    unlockSound();
    setAudioSession("playback");
    expect(playSound("star-1")).toBeNull();
    expect(canSound()).toBe(false);
    setAudioSession("auto");
    expect(playSound("star-1")).not.toBeNull();
  });

  it("drops every waiting cue, sound and haptic alike, when the take starts, for good", () => {
    const c = unlockSound() as unknown as FakeContext;
    c.currentTime = 70;
    let now = 0;
    const r = new CueRunner(undefined, () => now);
    const before = c.of("osc").length;
    r.run([{ sound: "three", atMs: 1500, slot: "three" }]);
    const waiting = oscsOf(c, before);
    now = 100;
    setAudioSession("playback");
    for (const o of waiting) expect(o.stopped!).toBeLessThan(o.started!);
    setAudioSession("auto");
    /* The glance re-reads with the same slot: it was dropped, not paused. */
    const after = c.of("osc").length;
    r.run([{ sound: "three", atMs: 1500, slot: "three" }]);
    expect(c.of("osc").length).toBe(after);
  });

  it("hears any page <audio> or <video> that starts to sound, and never a muted one", () => {
    const listeners: ((e: Event) => void)[] = [];
    const media: { paused: boolean; ended: boolean; muted: boolean; volume: number }[] = [];
    vi.stubGlobal("document", {
      addEventListener: (_k: string, fn: (e: Event) => void) => listeners.push(fn),
      removeEventListener: () => {},
      querySelectorAll: () => media,
    });
    resetAudioSessionForTests();
    resetSoundForTests();
    const c = unlockSound() as unknown as FakeContext;
    c.currentTime = 80;
    const before = c.of("osc").length;
    playSound("star-2", { delayS: 1 });
    const waiting = oscsOf(c, before);
    const selfView = { paused: false, ended: false, muted: true, volume: 1 };
    media.push(selfView);
    for (const fn of listeners) fn({ target: selfView } as unknown as Event);
    for (const o of waiting) expect(o.stopped!).toBeGreaterThan(o.started!);
    expect(playSound("star-1")).not.toBeNull();
    const card = { paused: false, ended: false, muted: false, volume: 1 };
    media.push(card);
    for (const fn of listeners) fn({ target: card } as unknown as Event);
    for (const o of waiting) expect(o.stopped!).toBeLessThan(o.started!);
    expect(playSound("star-1")).toBeNull();
    card.paused = true;
    expect(playSound("star-1")).not.toBeNull();
  });
});

describe("silenceAll calls off what waits for good, and the level comes back with the earliest new sound", () => {
  it("brings the master back at the earliest sound laid since, whatever order they are laid in", () => {
    const c = unlockSound() as unknown as FakeContext;
    c.currentTime = 90;
    const [shaper] = c.of("shaper");
    const out = (c.of("gain") as unknown as { gain: Param; outs: unknown[] }[]).find((g) => g.outs[0] === shaper)!;
    silenceAll();
    const late = playSound("star-3", { delayS: 1.2 })!;
    const early = playSound("star-1", { delayS: 0.4 })!;
    expect(early.startsAt).toBeLessThan(late.startsAt);
    const backs = out.gain.calls.filter((k) => k[0] === "set" && k[1] === MASTER_OUT);
    expect(backs.at(-1)![2]).toBeCloseTo(early.startsAt, 9);
    /* The later return was called off: the earlier one stands alone. */
    const cancel = out.gain.calls.filter((k) => k[0] === "cancel").at(-1)!;
    expect(cancel[2]).toBeCloseTo(early.startsAt, 9);
  });
});

describe("battery: an idle context sleeps, and wakes for the next tap or sound", () => {
  it(`suspends after ${IDLE_S} s with nothing sounding, waiting or held, and the next tap wakes it`, async () => {
    vi.useFakeTimers();
    const c = unlockSound() as unknown as FakeContext;
    vi.advanceTimersByTime(IDLE_S * 1000 - 100);
    expect(c.suspends).toBe(0);
    vi.advanceTimersByTime(200);
    expect(c.suspends).toBe(1);
    expect(c.state).toBe("suspended");
    const resumes = c.resumes;
    wakeSound();
    expect(c.resumes).toBe(resumes + 1);
    expect(c.state).toBe("running");
  });

  it("one that wakes later than it was asked, or by itself with no tap (the iPhone app), sleeps too", () => {
    vi.useFakeTimers();
    const c = makeSound() as unknown as FakeContext;
    expect(c.state).toBe("suspended");
    c.state = "running";
    c.hears.statechange();
    vi.advanceTimersByTime(IDLE_S * 1000 + 100);
    expect(c.suspends).toBe(1);
  });

  /* The first press of a visit: made while nobody was waiting, it is asleep until this tap, and the tap has a sound. */
  const asleep = () => {
    const c = makeSound() as unknown as FakeContext;
    const ups: (() => void)[] = [];
    c.resume = () => new Promise<void>((done) => { ups.push(done); });
    return { c, up: async () => { c.state = "running"; ups.splice(0).forEach((f) => f()); await Promise.resolve(); await Promise.resolve(); } };
  };
  it("the tap that wakes it keeps its own sound, as late as the wake took and no later", async () => {
    const { c, up } = asleep();
    /* what Safari calls one that was made before anybody had touched the page */
    (c as { state: string }).state = "interrupted";
    wakeSound();
    const before = c.of("osc").length;
    expect(playSound("tick")).not.toBeNull();
    expect(c.of("osc")).toHaveLength(before);
    await up();
    const laid = c.of("osc").slice(before) as Source[];
    expect(laid.length).toBeGreaterThan(0);
    /* not half a second on, with the limiter */
    expect(laid[0].started!).toBeLessThan(c.currentTime + 0.05);
  });

  it("and one it would not wake for is not played at the next tap", async () => {
    vi.useFakeTimers({ toFake: ["setTimeout", "clearTimeout", "Date", "performance"] });
    const { c, up } = asleep();
    wakeSound();
    const before = c.of("osc").length;
    playSound("tick");
    vi.advanceTimersByTime(4000);
    await up();
    expect(c.of("osc")).toHaveLength(before);
  });

  it("waits for a sound still ringing or waiting on the clock", () => {
    vi.useFakeTimers();
    const c = unlockSound() as unknown as FakeContext;
    c.currentTime = 100;
    const p = playSound("streak-year", { delayS: 3 })!;
    const busy = p.endsAt - c.currentTime;
    vi.advanceTimersByTime((busy + IDLE_S) * 1000 - 200);
    expect(c.suspends).toBe(0);
    c.currentTime = p.endsAt + IDLE_S;
    vi.advanceTimersByTime(400);
    expect(c.suspends).toBe(1);
  });

  it("never sleeps while held (Stop's press to the glance's last cue, a streak moment open)", () => {
    vi.useFakeTimers();
    const c = unlockSound() as unknown as FakeContext;
    const release = holdAwake();
    vi.advanceTimersByTime(60_000);
    expect(c.suspends).toBe(0);
    release();
    release();
    vi.advanceTimersByTime(IDLE_S * 1000 + 100);
    expect(c.suspends).toBe(1);
  });

  it("never sleeps while a mic read through it is live (the introduction's room), nor on the introduction", () => {
    vi.useFakeTimers();
    const c = unlockSound() as unknown as FakeContext & { createMediaStreamSource: (s: unknown) => unknown };
    const track = { readyState: "live" };
    c.createMediaStreamSource({ getAudioTracks: () => [track] });
    vi.advanceTimersByTime(60_000);
    expect(c.suspends).toBe(0);
    track.readyState = "ended";
    vi.advanceTimersByTime(2_000 + IDLE_S * 1000 + 100);
    expect(c.suspends).toBe(1);
    wakeSound();
    vi.stubGlobal("location", { pathname: "/welcome" });
    vi.advanceTimersByTime(60_000);
    expect(c.suspends).toBe(1);
  });

  it("plays a glance after a 20 s analysis: the sleeping context is woken and the cues laid on it", async () => {
    vi.useFakeTimers();
    const c = unlockSound() as unknown as FakeContext;
    vi.advanceTimersByTime(20_000);
    expect(c.state).toBe("suspended");
    expect(canSound()).toBe(true);
    const before = c.of("osc").length;
    let now = 0;
    const r = new CueRunner(undefined, () => now);
    r.run([
      { sound: "star-1", atMs: 1010, slot: "star-1" },
      { sound: "star-2", atMs: 1130, slot: "star-2" },
    ]);
    expect(c.state).toBe("running");
    await settle();
    const oscs = oscsOf(c, before);
    const partials = (id: "star-1" | "star-2") => RECIPES[id].notes.reduce((a, n) => a + VOICES[n.voice].length, 0);
    expect(oscs).toHaveLength(partials("star-1") + partials("star-2"));
  });

  it("plays nothing when the phone will not wake it outside a tap", async () => {
    vi.useFakeTimers();
    const c = unlockSound() as unknown as FakeContext;
    vi.advanceTimersByTime(20_000);
    c.wakes = false;
    const before = c.of("osc").length;
    const p = playSound("star-1");
    expect(p).not.toBeNull();
    await settle();
    expect(c.of("osc").length).toBe(before);
    /* And Record's press calls it off before the phone answers. */
    c.wakes = true;
    const q = playSound("three")!;
    silenceAll();
    await settle();
    expect(c.of("osc").length).toBe(before);
    expect(q).toBeDefined();
  });
});

describe("a record under a finger", () => {
  const { SCRATCH, scratchAt, startScratch } = Kit;
  type Gained = Node & { gain: Param };
  /** the scratch's own level: what the last source that was started runs into, past its filter */
  const level = (c: FakeContext) => ((c.of("buffer").at(-1)!.outs[0] as Node).outs[0] as Gained).gain;

  it("is as high as it is fast, up to a top, and lower on the way back", () => {
    expect(scratchAt(1).hz).toBe(2100);
    expect(scratchAt(0.5).hz).toBe(1400);
    expect(scratchAt(9).hz).toBe(3500);
    expect(scratchAt(-1).hz).toBeCloseTo(2100 * SCRATCH.back);
    expect(scratchAt(0).gain).toBe(0);
    expect(scratchAt(2).gain).toBeGreaterThan(scratchAt(0.5).gain);
    expect(scratchAt(9).gain).toBe(SCRATCH.loudest);
  });
  it("is gone within 40 ms of the finger standing still, though nobody says that it does", () => {
    const c = unlockSound() as unknown as FakeContext;
    startScratch()!.at(1.5);
    const [, up, down] = level(c).calls;
    expect(up[0]).toBe("to");
    expect(up[1]).toBeGreaterThan(0.1);
    expect(down.slice(0, 2)).toEqual(["to", 0]);
    /* the time it starts to fall, and four times its constant: under 2% of what it was */
    expect((down[2]! - c.currentTime) * 1000 + level(c).k * 4 * 1000).toBeLessThanOrEqual(40.001);
  });
  it("makes none with Sound off, before a tap, with a mic open or over a voice, and lies at a third under one that is being turned", () => {
    expect(startScratch()).toBeNull();
    const c = unlockSound() as unknown as FakeContext;
    soundOff();
    expect(startScratch()).toBeNull();
    expect(startScratch({ under: true })).toBeNull();
    store.clear();
    vi.stubGlobal("document", { querySelector: (q: string) => (q === "[data-live]" ? {} : null), querySelectorAll: () => [], addEventListener: () => {} });
    expect(startScratch()).toBeNull();
    vi.stubGlobal("document", { querySelector: () => null, querySelectorAll: () => [{ paused: false, ended: false, muted: false, volume: 1 }], addEventListener: () => {} });
    expect(startScratch()).toBeNull();
    startScratch({ under: true })!.at(9);
    expect(level(c).calls.find(([k]) => k === "to")![1]).toBeCloseTo(SCRATCH.loudest / 3);
    vi.unstubAllGlobals();
  });
  it("stops with everything else, and lets the context sleep again", () => {
    const c = unlockSound() as unknown as FakeContext;
    const it = startScratch()!;
    it.at(1);
    const src = c.of("buffer").at(-1) as Source;
    expect(src.stopped).toBeNull();
    silenceAll();
    expect(src.stopped).not.toBeNull();
    const calls = level(c).calls.length;
    it.at(3);
    expect(level(c).calls).toHaveLength(calls);
  });
});

describe("the app-wide first tap (components/SoundUnlock.tsx)", () => {
  function fakeWin() {
    const on = new Map<string, ((e?: unknown) => void)[]>();
    const add = (k: string, fn: (e?: unknown) => void) => on.set(k, [...(on.get(k) ?? []), fn]);
    const rem = (k: string, fn: (e?: unknown) => void) => on.set(k, (on.get(k) ?? []).filter((f) => f !== fn));
    return {
      on,
      fire: (k: string) => (on.get(k) ?? []).forEach((f) => f({ type: k })),
      win: { addEventListener: add, removeEventListener: rem } as unknown as Window,
      doc: { addEventListener: add, removeEventListener: rem, visibilityState: "visible" as DocumentVisibilityState } as unknown as Document & { visibilityState: DocumentVisibilityState },
    };
  }

  it("wakes the context on a tap with Sound on, in the capture phase, and never changes the session", async () => {
    const w = fakeWin();
    await loadKit(() => Promise.resolve(Kit));
    const off = installSoundUnlock(w.win, w.doc);
    expect(soundContext()).toBeNull();
    /* A finger going down is answered first (24 Dec: the first key anybody pressed went down 35 to 82ms after it). */
    w.fire("pointerdown");
    expect(soundContext()).toBeNull();
    await new Promise((r) => setTimeout(r, 10));
    const made = soundContext() as unknown as FakeContext;
    expect(made).not.toBeNull();
    expect(made.of("compressor")).toHaveLength(1);
    expect(made.resumes).toBe(0);
    w.fire("touchend");
    expect(made.state).toBe("running");
    expect(FakeContext.made).toBe(1);
    expect(session?.type).toBe("auto");
    off();
    expect([...w.on.values()].every((l) => l.length === 0)).toBe(true);
  });

  it("makes nothing and fetches nothing with Sound off", async () => {
    soundOff();
    const w = fakeWin();
    await loadKit(() => Promise.resolve(Kit));
    installSoundUnlock(w.win, w.doc);
    w.fire("click");
    await settle();
    expect(soundContext()).toBeNull();
    expect(fetches).toEqual([]);
  });

  it("loads the kit on a first tap that comes before it, so the same tap's click wakes it", async () => {
    const w = fakeWin();
    let loads = 0;
    installSoundUnlock(w.win, w.doc, () => {
      loads++;
      return loadKit(() => Promise.resolve(Kit));
    });
    w.fire("pointerdown");
    expect(loads).toBe(1);
    expect(soundContext()).toBeNull();
    await settle();
    w.fire("click");
    expect(soundContext()).not.toBeNull();
  });

  it("silences everything when the page goes hidden", async () => {
    const w = fakeWin();
    await loadKit(() => Promise.resolve(Kit));
    installSoundUnlock(w.win, w.doc);
    w.fire("click");
    const c = soundContext() as unknown as FakeContext;
    c.currentTime = 30;
    const before = c.of("osc").length;
    playSound("lesson", { delayS: 1 });
    w.fire("visibilitychange");
    expect(oscsOf(c, before).every((o) => o.stopped! > o.started!)).toBe(true);
    (w.doc as { visibilityState: DocumentVisibilityState }).visibilityState = "hidden";
    w.fire("visibilitychange");
    for (const o of oscsOf(c, before)) expect(o.stopped!).toBeLessThan(o.started!);
  });
});

describe("decodeSamples", () => {
  it("decodes once per context", async () => {
    const c = new FakeContext();
    await decodeSamples(c as unknown as BaseAudioContext);
    const first = c.decoded;
    await decodeSamples(c as unknown as BaseAudioContext);
    expect(c.decoded).toBe(first);
    expect(fetches).toHaveLength(1);
  });
});
