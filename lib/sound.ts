/**
 * Ethos's one sound kit (DECISIONS #505). Every sound the app makes goes
 * through here: one audio context for the whole app, one switch, one
 * master chain. What each sound is lives in `lib/sound-recipes.ts`; this
 * file only plays it.
 *
 * Synthesised, as the chime (#138) and the room's pops (#475) were:
 * nothing on the first paint, works offline. One recorded layer, `air`
 * (6.9 KB, lib/sound-samples.ts, made by docs/sound-src/air.py), lies
 * under the huge tier only: fetched when the browser is idle with Sound
 * on, decoded in a tap, and skipped, never waited for, until it is
 * there. Rendered offline by `scripts/sound-audition.mjs`, which writes
 * every sound to docs/sound-audition/ with its peak and loudness.
 *
 * Where a sound may play:
 *  - only with Sound on (Settings, Accessibility, Sound: `prefs.sound`,
 *    on by default). Reduced motion does not silence it; the switch does.
 *  - only after a tap: a phone plays nothing from an audio context no
 *    gesture started. The context is made inside a tap (`unlockSound`:
 *    Record, Hostile's record, the Settings switch, every tap of the
 *    introduction; and since the YAY wave any tap at all with Sound on,
 *    components/SoundUnlock.tsx `wakeSound`), and kept for the visit. A
 *    sound asked for before the first tap is dropped, never queued.
 *  - never over the person's own voice: while a take plays back (or any
 *    page <audio> or <video> sounds, lib/audio-session.ts `takePlaying`)
 *    nothing starts, and a take starting drops whatever was waiting,
 *    sound and haptic alike (`silenceAll`).
 *  - never past an iPhone's ring/silent switch. A sound asks for the
 *    "ambient" audio session (lib/audio-session.ts, iOS 16.4 on) when the
 *    session is the browser's own choice, which mixes with whatever else
 *    is playing and is silent with the switch on; Web Audio on an older
 *    iPhone follows the switch anyway. A take that is playing keeps its
 *    "playback" session, and the recorder says "auto" before it opens
 *    the mic.
 *  - never while a mic is open (#138): the envelope (lib/envelope.ts)
 *    scores every gap, and a sound through the speaker would be scored as
 *    one the speaker made. Every call site is a screen after the take,
 *    and Record's press calls `silenceAll` before the mic opens.
 *  - and asleep when idle (battery): with nothing sounding, waiting or
 *    held for `IDLE_S`, the context is suspended; the next tap or sound
 *    wakes it, and a moment due soon holds it awake (`holdAwake`).
 *
 * The chain, one per context: each sound has its own gain into the
 * master, and a send into a room (a convolver on an impulse generated
 * from a fixed seed, about a second and a half of soft, darkening
 * tail); the master runs through a high-pass at 140 Hz (a phone speaker
 * cannot move air below it and only distorts trying), a shelf down 4 dB
 * over 6 kHz (a phone speaker is shrill up there), a limiter, and last a
 * ceiling (`CEILING`) that bends anything over -1.5 dBFS into -0.5, so
 * no pile-up of sounds can ever clip.
 */

import { onTakePlaying, setAudioSession, takePlaying } from "./audio-session";
import { stopHaptics } from "./haptics";
import { readPrefs } from "./prefs";
import { SAMPLES } from "./sound-samples";
import {
  BRASS_FILTER,
  VOICES,
  drawVariation,
  recipe,
  recipeLength,
  seeded,
  varyRecipe,
  type Hiss,
  type Note,
  type Recipe,
  type SampleId,
  type SoundId,
  type Variation,
} from "./sound-recipes";

type AudioContextCtor = new () => AudioContext;

let ctx: AudioContext | null = null;

function ctor(): AudioContextCtor | undefined {
  if (typeof window === "undefined") return undefined;
  const w = window as unknown as { AudioContext?: AudioContextCtor; webkitAudioContext?: AudioContextCtor };
  return w.AudioContext ?? w.webkitAudioContext;
}

/** The app's context, if a tap has made one. */
export function soundContext(): AudioContext | null {
  return ctx && ctx.state !== "closed" ? ctx : null;
}

/**
 * Inside a tap: make the context if there is none, and while it is not
 * running play one silent sample (what an older iPhone needs before it
 * lets a context sound later) and wake it. Returns the
 * context, or null where there is no Web Audio (everything plays on,
 * mute). Cheap to call on every tap: an awake context is left alone.
 * The introduction's blips share it (lib/intro-sound.ts).
 */
export function unlockSound(): AudioContext | null {
  const c = wakeSound();
  /* Mix with whatever else is playing, and follow the silent switch,
     from the first sample (a recorder asks for "auto" again before its
     mic opens). */
  if (c) ambient();
  return c;
}

/**
 * `unlockSound` without the session: what the app-wide first tap does
 * (`installSoundUnlock`, components/SoundUnlock.tsx). Any tap may come
 * while a take is recording (Stop is a tap), and "ambient" has no
 * microphone, so a tap that did not ask for sound never changes the
 * phone's audio session; the first sound asks for it as it plays.
 */
export function wakeSound(): AudioContext | null {
  const c = makeSound();
  /* The silent sample and the wake ride on every tap until one takes,
     not only on the tap that made the context (wt-onboard's #501 review,
     399ea8f): what WebKit counts as the gesture is the tap's touchend. */
  if (c && c.state !== "running") {
    prime(c);
    waking = c;
    const up = () => {
      if (waking === c) waking = null;
    };
    void c.resume().then(() => {
      up();
      if (c.state === "running") idleSuspended = false;
    }, up);
  }
  if (c) {
    /* The layer's bytes, fetched once with Sound on, decoded on this
       context (plan.md 5.4). A failure leaves the recipes without it. */
    if (readPrefs().sound) void decodeSamples(c);
    armIdle();
  }
  return c;
}

/**
 * The context and its whole chain, made and not woken. It is 20 to 80ms of
 * work on a phone, most of it the room, so it is done while nobody is waiting,
 * or behind the first press once that has been drawn (components/SoundUnlock.tsx),
 * and never in front of one: the first key anybody pressed went down that long
 * after their finger. The chain is made with it because its limiter starts
 * clamped and takes about half a second to let go.
 */
export function makeSound(): AudioContext | null {
  if (!soundContext()) {
    const C = ctor();
    try {
      ctx = C ? new C() : null;
    } catch {
      ctx = null;
    }
    if (ctx) {
      const c = ctx;
      listenForTakes();
      holdForStreams(c);
      /* Awake is when it answers, not when it was asked: later than the tap that woke
         it, and by itself where no tap is needed (the iPhone app). From then it may sleep. */
      c.addEventListener?.("statechange", () => {
        if (c === ctx) armIdle();
      });
    }
  }
  const c = soundContext();
  if (c) {
    try {
      master(c);
    } catch {}
  }
  return c;
}

/** One silent sample: what an older iPhone needs, inside a gesture, before a context may sound. */
function prime(c: AudioContext): void {
  try {
    const b = c.createBuffer(1, 1, c.sampleRate);
    const s = c.createBufferSource();
    s.buffer = b;
    s.connect(c.destination);
    s.start(0);
  } catch {}
}

/**
 * Close the context and forget it; the next tap makes a new one. The
 * introduction calls it as it is left (wt-onboard's `closeIntroSound`,
 * #501 review), so nothing holds the phone's audio awake on the screens
 * after it until a tap asks for sound again.
 */
export function closeSound(): void {
  const c = ctx;
  ctx = null;
  waking = null;
  clearIdle();
  idleSuspended = false;
  if (c && c.state !== "closed") void c.close().catch(() => {});
}

/**
 * Whether a sound may play now: Sound on (unless forced), no take of the
 * person's own playing (`takePlaying`: the kit never plays over their
 * voice), and a running context.
 */
function live(force: boolean): AudioContext | null {
  const c = soundContext();
  if (!c) return null;
  if (!force && !readPrefs().sound) return null;
  if (takePlaying()) return null;
  if (c.state !== "running") {
    /* A phone pauses a context it interrupted (a call, the lock screen);
       ask, but play nothing until it answers. */
    if (c.state === "suspended") void c.resume().catch(() => {});
    return null;
  }
  return c;
}

/** The one a tap has just asked to run, until it does. */
let waking: AudioContext | null = null;

/**
 * The context, asleep because the kit put it to sleep (`IDLE_S`), or not up yet from the
 * tap that is waking it, and not because the phone paused it. One made before anybody had
 * touched the page is "interrupted" in Safari and not "suspended", until that tap.
 */
function dozing(): AudioContext | null {
  const c = soundContext();
  return c && (waking === c ? c.state !== "running" : idleSuspended && c.state === "suspended") ? c : null;
}

/**
 * Whether a sound would play now (Sound on, a tap made the context, the
 * phone has not paused it, no take of the person's own playing). A
 * context the kit put to sleep counts: the next sound wakes it.
 */
export function canSound(): boolean {
  /* Asked first: `live` asks a suspended context to resume. */
  if (dozing()) return readPrefs().sound && !takePlaying();
  return live(false) !== null;
}

/* ------------------------------------------------------------------ */
/* The chain                                                           */
/* ------------------------------------------------------------------ */

/**
 * The master's level after the limiter. With the limiter's own make-up
 * gain (about +2.9 dB at its threshold) it sets how loud the kit is.
 *
 * Louder since Timothy's TestFlight read (14 Dec, on main's kit): "sounds
 * arent loud enough. very very quiet". The limiter came down from -3 to
 * -5 dBFS, MASTER_OUT from 0.89 to 0.88, and every recipe was retuned
 * onto a ladder about 4 to 5 dB higher (lib/sound-recipes.ts
 * LOUDNESS_TARGET): the huge tier at -9.0 LUFS-M, the big tops at -9.6,
 * the stars at -16.6, -15.6 and -14.1. The top of it is held by the
 * limiter with every true peak at -1.2 dBTP or lower; the bottom cannot
 * go further while the score still climbs to its top moment (three
 * stars in one 400 ms window add about 4 dB, and the top has to clear
 * them by a dB under the same ceiling).
 */
export const MASTER_OUT = 0.88;
/** The limiter: everything over -5 dBFS is held there (ratio 20, no knee). */
export const LIMIT = { threshold: -5, knee: 0, ratio: 20, attack: 0.001, release: 0.12 } as const;
/** The room: seconds of tail, and how fast it dies. */
const ROOM = { seconds: 1.5, decay: 4.6, seed: 505 } as const;

/**
 * The last stage, after the master's level: a ceiling. The limiter is a
 * Web Audio compressor (ratio 20 at most, with its own make-up gain), so
 * a pile of sounds started together still rises past it: eleven of the
 * kit's sounds at once rendered at +0.6 dBFS and ten payouts at +1.6
 * (the #505 review). Under `knee` the curve is the signal itself, so no
 * sound the app plays alone is touched (the loudest, the boss beaten,
 * peaks at 0.87 since the ladder went up); over it the curve bends into
 * `top`, -0.5 dBFS, and an input past full scale is held at the curve's
 * end. Nothing can clip.
 */
export const CEILING = { knee: 0.88, top: 0.944 } as const;

/** The ceiling's curve for a WaveShaper: odd length, so silence maps to silence. */
export function ceilingCurve(points = 2049): Float32Array<ArrayBuffer> {
  const n = points % 2 === 1 ? points : points + 1;
  const curve = new Float32Array(n);
  const span = CEILING.top - CEILING.knee;
  for (let i = 0; i < n; i++) {
    const x = (2 * i) / (n - 1) - 1;
    const a = Math.abs(x);
    const y = a <= CEILING.knee ? a : CEILING.knee + span * Math.tanh((a - CEILING.knee) / span);
    curve[i] = Math.sign(x) * y;
  }
  return curve;
}

type Master = {
  input: GainNode;
  room: ConvolverNode;
  noise: AudioBuffer;
  born: number;
  /** The master's level stage: `silenceAll` fades it to nothing, the next sound brings it back. */
  out: GainNode;
  /** Set by `silenceAll`: the context time the master went quiet, until a sound brings it back. */
  quietAt: number | null;
  /** When the level comes back: the earliest sound laid since `silenceAll` (`comeBack`). */
  backAt: number | null;
};
/** The limiter's own settling: a sound asked for sooner waits for it. */
export const SETTLE_S = 0.5;
const masters = new WeakMap<BaseAudioContext, Master>();

/** The room's impulse: two channels of seeded noise, a soft onset, an exponential tail, darker as it dies. */
function roomImpulse(c: BaseAudioContext): AudioBuffer {
  const rate = c.sampleRate;
  const length = Math.round(ROOM.seconds * rate);
  const buf = c.createBuffer(2, length, rate);
  for (let ch = 0; ch < 2; ch++) {
    const rng = seeded(ROOM.seed + ch);
    const data = buf.getChannelData(ch);
    let lp = 0;
    for (let i = 0; i < length; i++) {
      const t = i / rate;
      /* A one-pole low-pass whose corner falls over the tail. */
      const a = 0.35 + 0.55 * (t / ROOM.seconds);
      lp = lp * a + (rng() * 2 - 1) * (1 - a);
      const env = Math.exp(-t * ROOM.decay) * (1 - Math.exp(-t * 180));
      data[i] = lp * env * 2.2;
    }
  }
  return buf;
}

/** One second of seeded white noise, for the hiss. */
function noiseBuffer(c: BaseAudioContext): AudioBuffer {
  const buf = c.createBuffer(1, c.sampleRate, c.sampleRate);
  const data = buf.getChannelData(0);
  const rng = seeded(ROOM.seed * 7);
  for (let i = 0; i < data.length; i++) data[i] = rng() * 2 - 1;
  return buf;
}

/** The context's master, built once: room, high-pass, shelf, limiter, out. */
export function master(c: BaseAudioContext): Master {
  const have = masters.get(c);
  if (have) return have;
  const input = c.createGain();
  const hp = c.createBiquadFilter();
  hp.type = "highpass";
  hp.frequency.value = 140;
  hp.Q.value = 0.7;
  const shelf = c.createBiquadFilter();
  shelf.type = "highshelf";
  shelf.frequency.value = 6000;
  shelf.gain.value = -4;
  const limit = c.createDynamicsCompressor();
  limit.threshold.value = LIMIT.threshold;
  limit.knee.value = LIMIT.knee;
  limit.ratio.value = LIMIT.ratio;
  limit.attack.value = LIMIT.attack;
  limit.release.value = LIMIT.release;
  const out = c.createGain();
  out.gain.value = MASTER_OUT;
  const ceiling = c.createWaveShaper();
  ceiling.curve = ceilingCurve();
  ceiling.oversample = "4x";
  input.connect(hp).connect(shelf).connect(limit).connect(out).connect(ceiling).connect(c.destination);
  const room = c.createConvolver();
  room.buffer = roomImpulse(c);
  const roomOut = c.createGain();
  roomOut.gain.value = 0.9;
  room.connect(roomOut).connect(input);
  const m: Master = { input, room, noise: noiseBuffer(c), born: c.currentTime, out, quietAt: null, backAt: null };
  masters.set(c, m);
  return m;
}

function panner(c: BaseAudioContext, pan: number | undefined, into: AudioNode): AudioNode {
  if (!pan || typeof (c as AudioContext).createStereoPanner !== "function") return into;
  const p = c.createStereoPanner();
  p.pan.value = Math.max(-1, Math.min(1, pan));
  p.connect(into);
  return p;
}

/** A partial's level: the upper partials take the score's balance (`Recipe.bright`). */
const partialGain = (p: { ratio: number; gain: number }, bright: number) => (p.ratio > 1 ? p.gain * (1 + bright) : p.gain);

function playNote(c: BaseAudioContext, n: Note, t0: number, into: AudioNode, stops: AudioScheduledSourceNode[], bright: number): void {
  if (n.env === "reverse") return playReversed(c, n, t0, into, stops, bright);
  const at = t0 + n.at;
  const top = at + n.attack;
  const end = top + n.decay;
  const out = panner(c, n.pan, into);
  let dest: AudioNode = out;
  if (n.voice === "brass") {
    /* The section's lip: the filter opens on the attack and settles. */
    const lp = c.createBiquadFilter();
    lp.type = "lowpass";
    lp.Q.value = 0.9;
    lp.frequency.setValueAtTime(n.freq * BRASS_FILTER.from, at);
    lp.frequency.linearRampToValueAtTime(n.freq * BRASS_FILTER.peak, top);
    lp.frequency.exponentialRampToValueAtTime(n.freq * BRASS_FILTER.settle, Math.min(end, top + 0.25));
    lp.connect(out);
    dest = lp;
  }
  for (const p of VOICES[n.voice]) {
    const g = c.createGain();
    const pEnd = top + Math.max(0.012, n.decay * p.decay);
    g.gain.setValueAtTime(0.0001, at);
    g.gain.linearRampToValueAtTime(n.peak * partialGain(p, bright), top);
    g.gain.exponentialRampToValueAtTime(0.0001, pEnd);
    const o = c.createOscillator();
    o.type = p.wave;
    const f = n.freq * p.ratio;
    /* A steady pitch is the oscillator's value, never an event on its
       clock: in Chromium a frequency set with setValueAtTime starts the
       wave at a phase that moves with the note's absolute start time,
       so two notes on one pitch (a ping on a landing's partial) summed
       louder or quieter each time a score began (the audition's phase
       gate; with .value the same renders hold to 0.0 dB). Only a glide
       needs the event its ramp starts from. */
    o.frequency.value = f;
    if (n.glide && n.glide !== 1) {
      o.frequency.setValueAtTime(f, at);
      o.frequency.exponentialRampToValueAtTime(f * n.glide, end);
    }
    if (p.detune) o.detune.value = p.detune;
    o.connect(g).connect(dest);
    o.start(at);
    o.stop(pEnd + 0.03);
    stops.push(o);
  }
}

/**
 * A struck note played backwards (`env: "reverse"`, best's swell): the
 * fundamental rises from 18 dB under its top to the top over `attack`,
 * each upper partial comes in later and faster (a bell's decay, run the
 * other way), and the whole note is cut to silence over `decay`.
 */
function playReversed(c: BaseAudioContext, n: Note, t0: number, into: AudioNode, stops: AudioScheduledSourceNode[], bright: number): void {
  const at = t0 + n.at;
  const top = at + n.attack;
  const end = top + n.decay;
  const out = panner(c, n.pan, into);
  for (const p of VOICES[n.voice]) {
    const g = c.createGain();
    const peak = n.peak * partialGain(p, bright);
    const from = p.decay >= 1 ? at : top - n.attack * p.decay;
    g.gain.setValueAtTime(0.0001, from);
    if (p.decay >= 1) {
      g.gain.linearRampToValueAtTime(peak * REVERSE_FROM, from + 0.01);
      g.gain.exponentialRampToValueAtTime(peak, top);
    } else g.gain.exponentialRampToValueAtTime(peak, top);
    g.gain.linearRampToValueAtTime(0.0001, end);
    const o = c.createOscillator();
    o.type = p.wave;
    o.frequency.value = n.freq * p.ratio;
    if (p.detune) o.detune.value = p.detune;
    o.connect(g).connect(out);
    o.start(from);
    o.stop(end + 0.02);
    stops.push(o);
  }
}

/** Where a reversed note's fundamental starts its rise: 18 dB under its top. */
export const REVERSE_FROM = Math.pow(10, -18 / 20);

function playHiss(c: BaseAudioContext, h: Hiss, t0: number, noise: AudioBuffer, into: AudioNode, stops: AudioScheduledSourceNode[]): void {
  const at = t0 + h.at;
  const end = at + h.dur;
  const src = c.createBufferSource();
  src.buffer = noise;
  src.loop = true;
  const bp = c.createBiquadFilter();
  bp.type = "bandpass";
  bp.Q.value = h.q;
  bp.frequency.setValueAtTime(h.from, at);
  if (h.to !== h.from) bp.frequency.exponentialRampToValueAtTime(h.to, end);
  const g = c.createGain();
  g.gain.setValueAtTime(0.0001, at);
  g.gain.linearRampToValueAtTime(h.peak, at + h.attack);
  g.gain.exponentialRampToValueAtTime(0.0001, end);
  src.connect(bp).connect(g).connect(into);
  src.start(at, (h.at * 7919) % 0.9);
  src.stop(end + 0.03);
  stops.push(src);
}

/**
 * A sound laid on the clock: stop() fades it out in 40ms (one not yet
 * started never sounds); drop() silences it only if it has not started,
 * at once and whole, so a screen left mid-sound lets it ring out and a
 * cue replaced just before its time leaves no 40ms of itself behind.
 */
export type Playing = { stop: () => void; drop: () => void; startsAt: number; endsAt: number };

type RenderOptions = {
  /** Decoded layers by name; the player's own (`decodeSamples`) when left out. A layer not in it is skipped. */
  samples?: ReadonlyMap<SampleId, AudioBuffer>;
};

const dbGain = (db: number) => Math.pow(10, db / 20);

/**
 * Lay a recipe on any context, live or offline, at `t0` on its clock,
 * into its master. Used by `playSound` and by the offline renderer.
 *
 * A layer (`air` on the huge tier) plays through the recipe's level,
 * so the recipe's gain and the score's variation move it with the
 * notes, at its `gainDb` under it, with no room send: it carries a dry
 * room of its own. A layer whose buffer is not decoded yet is skipped,
 * never waited for: the recipe's own shimmer is the floor.
 */
export function renderRecipe(c: BaseAudioContext, r: Recipe, t0: number, opts: RenderOptions = {}): Playing {
  const m = master(c);
  /* After `silenceAll`, the level comes back with this sound, whoever laid it (the workbench lays its own). */
  comeBack(c, m, t0);
  const bus = c.createGain();
  bus.gain.value = r.gain;
  bus.connect(m.input);
  const levels: GainNode[] = [bus];
  if (r.wet > 0) {
    const send = c.createGain();
    send.gain.value = r.wet;
    bus.connect(send).connect(m.room);
  }
  const stops: AudioScheduledSourceNode[] = [];
  const bright = r.bright ?? 0;
  for (const n of r.notes) playNote(c, n, t0, bus, stops, bright);
  for (const h of r.hiss) playHiss(c, h, t0, m.noise, bus, stops);
  const have = opts.samples ?? samples;
  let dry: GainNode | null = null;
  for (const l of r.layers ?? []) {
    const buf = have.get(l.sample);
    if (!buf) continue;
    if (!dry) {
      dry = c.createGain();
      dry.gain.value = r.gain;
      dry.connect(m.input);
      levels.push(dry);
    }
    const src = c.createBufferSource();
    src.buffer = buf;
    if (l.cents) {
      /* The score's transposition, as its notes have it. */
      const det = (src as { detune?: AudioParam }).detune;
      if (det) det.value = l.cents;
      else src.playbackRate.value = Math.pow(2, l.cents / 1200);
    }
    const g = c.createGain();
    g.gain.value = dbGain(l.gainDb + (SAMPLES[l.sample]?.gainDb ?? 0));
    src.connect(g).connect(dry);
    src.start(t0 + l.at);
    stops.push(src);
  }
  const endsAt = t0 + recipeLength(r);
  let stopped = false;
  return {
    startsAt: t0,
    endsAt,
    drop() {
      const now = c.currentTime;
      if (stopped || now >= t0) return;
      /* Not started: its gain to nothing now, and every source stopped
         before its start, so not one sample of it sounds. A fade here
         (stop's 40ms) would let a sound due inside it start and be
         heard on the way down. */
      stopped = true;
      for (const g of levels) {
        try {
          g.gain.cancelScheduledValues(now);
          g.gain.setValueAtTime(0, now);
        } catch {}
      }
      for (const s of stops) {
        try {
          s.stop(now);
        } catch {}
      }
    },
    stop() {
      if (stopped) return;
      stopped = true;
      const now = c.currentTime;
      for (const g of levels) {
        try {
          g.gain.cancelScheduledValues(now);
          g.gain.setValueAtTime(g.gain.value, now);
          g.gain.linearRampToValueAtTime(0, now + 0.04);
        } catch {}
      }
      for (const s of stops) {
        try {
          s.stop(now + 0.05);
        } catch {}
      }
    },
  };
}

/** Ask for the ambient session, unless a take is playing ("playback") or nothing can be asked. */
function ambient(): void {
  const session = (typeof navigator === "undefined" ? undefined : (navigator as { audioSession?: { type?: string } }).audioSession) ?? null;
  if (session && session.type === "auto") setAudioSession("ambient");
}

type PlayOptions = {
  /** A tick's step: each one a little higher. */
  step?: number;
  /** The audition page: plays with Sound off (it is a button that says Play). Still needs the tap. */
  force?: boolean;
  /** Seconds from now, on the audio clock: a moment's later cues land on time whatever the page is doing. */
  delayS?: number;
  /**
   * The score's variation (plan.md section 4): one transposition and
   * one balance for every cue in a moment, a small gain for each sound.
   * A moment's runner passes its own; a sound played alone draws one.
   */
  vary?: Variation;
};

/**
 * Play a sound now, if one may play. Returns a handle to stop it, or null
 * when nothing played (Sound off, no tap yet, the phone paused audio, a
 * take of the person's own playing).
 */
export function playSound(id: SoundId, opts: PlayOptions = {}): Playing | null {
  const vary = opts.vary ?? drawVariation();
  const sleeping = dozing();
  if (sleeping && (opts.force || readPrefs().sound) && !takePlaying()) return onWake(sleeping, id, { ...opts, vary });
  const c = live(!!opts.force);
  if (!c) return null;
  try {
    ambient();
    /* A sound timed to something on screen leaves early by the output's
       own lag, so it reaches the ear with the frame it belongs to. */
    const lag = Math.min(0.15, (c.baseLatency || 0) + ((c as { outputLatency?: number }).outputLatency || 0));
    const delay = Math.max(0, (opts.delayS ?? 0) - (opts.delayS ? lag : 0));
    const m = master(c);
    /* A tick is under the limiter whatever state that is in, and half a second after the press it belongs to it is a mistake. */
    const t0 = Math.max(c.currentTime + 0.01, id === "tick" ? 0 : m.born + SETTLE_S) + delay;
    const p = renderRecipe(c, varyRecipe(recipe(id, opts.step ?? 0), id, vary), t0);
    for (const q of sounding) if (q.endsAt <= c.currentTime) sounding.delete(q);
    sounding.add(p);
    armIdle();
    return p;
  } catch {
    return null;
  }
}

/**
 * After `silenceAll`, the master's level comes back as the earliest sound
 * laid since starts, never before the fade is done: a sound laid after a
 * later one (a moment's cues need not arrive in time order) pulls the
 * return earlier, so it is not played into a master still at nothing.
 */
function comeBack(c: BaseAudioContext, m: Master, t0: number): void {
  if (m.quietAt === null) return;
  if (m.backAt !== null && c.currentTime >= m.backAt) {
    m.quietAt = null;
    m.backAt = null;
    return;
  }
  const back = Math.max(t0, m.quietAt + SILENCE_S);
  if (m.backAt !== null && m.backAt <= back) return;
  try {
    m.out.gain.cancelScheduledValues(back);
    m.out.gain.setValueAtTime(MASTER_OUT, back);
  } catch {}
  m.backAt = back;
}

/**
 * A sound asked for while the kit has the context asleep (`IDLE_S`): the
 * context is woken and the sound laid once it runs, as late as the wake
 * took. A long analysis after Stop does not lose the score to an idle
 * context (plan.md section 4, battery), and the first press of a visit has
 * its own sound. If the phone will not wake it outside a tap, nothing
 * plays: not then, and not at the next tap, when it is about nothing.
 */
function onWake(c: AudioContext, id: SoundId, opts: PlayOptions): Playing {
  const askedAt = realNow();
  let inner: Playing | null = null;
  let off = false;
  const due = c.currentTime + 0.01 + (opts.delayS ?? 0);
  const handle: Playing = {
    startsAt: due,
    endsAt: due + recipeLength(recipe(id, opts.step ?? 0)),
    drop() {
      off = true;
      inner?.drop();
    },
    stop() {
      off = true;
      inner?.stop();
    },
  };
  sounding.add(handle);
  void c.resume().then(
    () => {
      sounding.delete(handle);
      if (off || c.state !== "running") return;
      idleSuspended = false;
      const late = (realNow() - askedAt) / 1000;
      if (late > (opts.delayS ?? 0) + TOO_LATE_S) return;
      inner = playSound(id, { ...opts, delayS: Math.max(0, (opts.delayS ?? 0) - late) });
    },
    () => {
      sounding.delete(handle);
    }
  );
  return handle;
}

/* Every sound laid on the live context that may still sound: `silenceAll` reaches each. */
const sounding = new Set<Playing>();
/** A sound this far behind what it was for is about nothing any more. */
const TOO_LATE_S = 1;
/* Every moment's runner with cues still waiting. */
const runners = new Set<CueRunner>();

/** How long `silenceAll` takes to bring the master to nothing. */
export const SILENCE_S = 0.025;

/**
 * Everything off, now (Record's press, plan 5.1; a take of the person's
 * own starting to play; a route change; the page hidden): every cue
 * still waiting called off for good, the master faded to nothing within
 * 30 ms (what is sounding stops with it, what has not started never
 * does), and every haptic stopped (`stopHaptics`). The next sound brings
 * the level back as it starts. Safe with no context, and before any tap.
 */
export function silenceAll(): void {
  for (const r of [...runners]) r.drop();
  const c = soundContext();
  const m = c ? masters.get(c) : undefined;
  if (c && m) {
    const now = c.currentTime;
    try {
      m.out.gain.cancelScheduledValues(now);
      m.out.gain.setValueAtTime(m.out.gain.value, now);
      m.out.gain.linearRampToValueAtTime(0, now + SILENCE_S);
      m.quietAt = now;
      m.backAt = null;
    } catch {}
  }
  for (const p of sounding) {
    if (c && p.endsAt <= c.currentTime) continue;
    if (!c || p.startsAt > c.currentTime) p.drop();
    else p.stop();
  }
  sounding.clear();
  try {
    stopHaptics();
  } catch {}
  armIdle();
}

/* ------------------------------------------------------------------ */
/* Battery: an idle context sleeps                                     */
/* ------------------------------------------------------------------ */

/**
 * A running context renders silence for as long as it runs. With nothing
 * sounding, waiting or held for this long, the kit suspends it; the next
 * tap wakes it (`wakeSound`), and so does the next sound (`onWake`).
 */
export const IDLE_S = 10;
let idleTimer: ReturnType<typeof setTimeout> | null = null;
let idleSuspended = false;
let holds = 0;

function clearIdle(): void {
  if (idleTimer !== null) clearTimeout(idleTimer);
  idleTimer = null;
}

function armIdle(): void {
  clearIdle();
  const c = soundContext();
  if (!c || c.state !== "running" || holds > 0 || typeof setTimeout === "undefined") return;
  let busy = 0;
  for (const p of sounding) busy = Math.max(busy, p.endsAt - c.currentTime);
  idleTimer = setTimeout(idleCheck, Math.ceil((busy + IDLE_S) * 1000));
}

function idleCheck(): void {
  idleTimer = null;
  const c = soundContext();
  if (!c || c.state !== "running" || holds > 0) return;
  for (const p of sounding) if (p.endsAt > c.currentTime) return armIdle();
  /* The introduction lends the context to its room (pops under Demos's
     words, the mic's level) and closes it when it is left: it never sleeps there. */
  if (typeof location !== "undefined" && /^\/welcome(\/|$)/.test(location.pathname)) return armIdle();
  idleSuspended = true;
  void c.suspend().catch(() => {
    idleSuspended = false;
  });
}

/**
 * A mic read through the kit's context (the introduction's room measures
 * its level here, lib/room-media.ts) holds it awake for as long as any of
 * the stream's audio tracks is live: a context asleep would stop reading.
 * A stopped track fires no event, so the hold looks every two seconds.
 */
function holdForStreams(c: AudioContext): void {
  const make = typeof c.createMediaStreamSource === "function" ? c.createMediaStreamSource.bind(c) : null;
  if (!make) return;
  try {
    c.createMediaStreamSource = (stream: MediaStream) => {
      const node = make(stream);
      try {
        const tracks = typeof stream.getAudioTracks === "function" ? stream.getAudioTracks() : [];
        if (tracks.some((t) => t.readyState === "live")) {
          const release = holdAwake();
          const look = setInterval(() => {
            if (tracks.every((t) => t.readyState !== "live") || soundContext() !== c) {
              clearInterval(look);
              release();
            }
          }, 2000);
        }
      } catch {}
      return node;
    };
  } catch {}
}

/**
 * Keep the context awake until the returned release is called: from
 * Stop's press to the score's last cue (WP5), while a streak moment is
 * open (WP6). A resume outside a tap is not promised on an iPhone, so a
 * moment that will sound soon holds rather than relies on `onWake`.
 */
export function holdAwake(): () => void {
  holds += 1;
  clearIdle();
  let done = false;
  return () => {
    if (done) return;
    done = true;
    holds = Math.max(0, holds - 1);
    armIdle();
  };
}

/* ------------------------------------------------------------------ */
/* The layer: fetched with Sound on, decoded in the tap                */
/* ------------------------------------------------------------------ */

/** Decoded layers, trimmed, for every context the kit plays on. */
const samples = new Map<SampleId, AudioBuffer>();
/** Each layer's bytes, fetched once a visit (the service worker keeps them, cache-first). */
const sampleBytes = new Map<SampleId, Promise<ArrayBuffer | null>>();
const decoding = new WeakMap<BaseAudioContext, Promise<void>>();

/** Where a layer starts: its first sample over -60 dBFS, less 2 ms, so its hit is where `Layer.at` says. */
const ONSET_FLOOR = Math.pow(10, -60 / 20);
export const ONSET_LEAD_S = 0.002;

/**
 * The bytes of every layer, fetched when the browser is idle (Today, the
 * recorder; components/SoundUnlock.tsx) or at the latest in the unlock
 * tap, and only with Sound on: Sound off downloads nothing.
 */
export function prefetchSamples(): Promise<void> {
  if (!readPrefs().sound || typeof fetch !== "function") return Promise.resolve();
  const all: Promise<ArrayBuffer | null>[] = [];
  for (const [id, s] of Object.entries(SAMPLES) as [SampleId, (typeof SAMPLES)[SampleId]][]) {
    let p = sampleBytes.get(id);
    if (!p) {
      p = fetch(s.url)
        .then((res) => (res.ok ? res.arrayBuffer() : null))
        .catch(() => null)
        .then((bytes) => {
          /* A failure is forgotten, so a later tap may try again. */
          if (!bytes) sampleBytes.delete(id);
          return bytes;
        });
      sampleBytes.set(id, p);
    }
    all.push(p);
  }
  return Promise.all(all).then(() => {});
}

/** A layer cut to its onset (`ONSET_FLOOR`, `ONSET_LEAD_S`). The same buffer when there is nothing to cut. */
export function trimOnset(c: BaseAudioContext, buf: AudioBuffer): AudioBuffer {
  let first = buf.length;
  for (let ch = 0; ch < buf.numberOfChannels; ch++) {
    const d = buf.getChannelData(ch);
    for (let i = 0; i < Math.min(d.length, first); i++) {
      if (Math.abs(d[i]) > ONSET_FLOOR) {
        first = i;
        break;
      }
    }
  }
  if (first >= buf.length) return buf;
  const from = Math.max(0, first - Math.round(ONSET_LEAD_S * buf.sampleRate));
  if (from === 0) return buf;
  const out = c.createBuffer(buf.numberOfChannels, buf.length - from, buf.sampleRate);
  for (let ch = 0; ch < buf.numberOfChannels; ch++) out.getChannelData(ch).set(buf.getChannelData(ch).subarray(from));
  return out;
}

/** decodeAudioData in both its shapes: a promise, and an older iPhone's callbacks. */
function decode(c: BaseAudioContext, bytes: ArrayBuffer): Promise<AudioBuffer> {
  return new Promise((resolve, reject) => {
    try {
      const p = c.decodeAudioData(bytes, resolve, reject) as Promise<AudioBuffer> | undefined;
      if (p && typeof p.then === "function") p.then(resolve, reject);
    } catch (e) {
      reject(e);
    }
  });
}

/**
 * Decode every fetched layer on this context, once. A fetch or a decode
 * that fails (offline, the service worker's page in place of the file)
 * leaves the layer out: its recipes play without it.
 */
export function decodeSamples(c: BaseAudioContext): Promise<void> {
  const have = decoding.get(c);
  if (have) return have;
  const run = prefetchSamples()
    .then(() =>
      Promise.all(
        [...sampleBytes].map(async ([id, p]) => {
          if (samples.has(id)) return;
          const bytes = await p;
          if (!bytes) return;
          try {
            /* A copy: decoding detaches the bytes, and a new context decodes them again. */
            samples.set(id, trimOnset(c, await decode(c, bytes.slice(0))));
          } catch {}
        })
      )
    )
    .then(() => {
      /* Something was missing: the next tap tries again. */
      if (samples.size < Object.keys(SAMPLES).length) decoding.delete(c);
    });
  decoding.set(c, run);
  return run;
}

/** Whether a layer is decoded and will sound with its recipe. */
export function sampleReady(id: SampleId): boolean {
  return samples.has(id);
}

/* ------------------------------------------------------------------ */
/* A take of the person's own playing                                  */
/* ------------------------------------------------------------------ */

let takeWatch: (() => void) | null = null;
/** A take of the person's own starting to play: whatever the kit has waiting is dropped, sound and haptic alike. */
function listenForTakes(): void {
  if (!takeWatch) takeWatch = onTakePlaying(() => silenceAll());
}

/**
 * The introduction's blips (lib/intro-sound.ts on wt-onboard), on the
 * kit's context and switch. Same shape as its `Blip`, so at merge its
 * `play` becomes this.
 */
type Blip = {
  type: "sine" | "triangle";
  freq: number;
  endFreq: number;
  peak: number;
  attackS: number;
  decayS: number;
  at: number;
};
const BLIP_LOWPASS_HZ = 2600;

export function playBlips(blips: readonly Blip[]): void {
  const c = live(false);
  if (!c) return;
  try {
    for (const b of blips) {
      const at = c.currentTime + 0.005 + b.at;
      const end = at + b.attackS + b.decayS;
      const g = c.createGain();
      g.gain.setValueAtTime(0.0001, at);
      g.gain.linearRampToValueAtTime(b.peak, at + b.attackS);
      g.gain.exponentialRampToValueAtTime(0.0001, end);
      const lp = c.createBiquadFilter();
      lp.type = "lowpass";
      lp.frequency.value = BLIP_LOWPASS_HZ;
      const o = c.createOscillator();
      o.type = b.type;
      o.frequency.setValueAtTime(b.freq, at);
      if (b.endFreq !== b.freq) o.frequency.exponentialRampToValueAtTime(b.endFreq, end);
      /* The blips were tuned straight to the speaker; they keep that. */
      o.connect(g).connect(lp).connect(c.destination);
      o.start(at);
      o.stop(end + 0.03);
    }
  } catch {}
}

/* ------------------------------------------------------------------ */
/* A record under a finger                                             */
/* ------------------------------------------------------------------ */

/**
 * The scratch: a band of noise that is as high and as loud as the record is fast.
 * Its middle is at 700 Hz and 1400 more for every turn a second, 3500 at the most, and
 * a fifth lower on the way back, which is what makes rubbing one to and fro say two
 * things. As it runs down after it was let go of it wavers a little, as a deck does.
 */
export const SCRATCH = {
  base: 700, perTurn: 1400, top: 3500, back: 0.8, q: 1.7,
  /** as loud as it gets, and how many turns a second that takes */
  loudest: 0.52, atTurns: 2.2,
  /** with nothing said for this long the finger stands still, and `fall` is how fast it goes then: gone inside 40 ms of it */
  stillMs: 22, fall: 0.0045,
  under: 1 / 3,
} as const;

/** Where the band is and how loud, for a record going `turns` a second (signed), with `wow` of the waver in it, -1 to 1. */
export function scratchAt(turns: number, wow = 0): { hz: number; gain: number } {
  const fast = Math.abs(turns);
  const hz = Math.min(SCRATCH.top, SCRATCH.base + SCRATCH.perTurn * fast) * (turns < 0 ? SCRATCH.back : 1) * (1 + 0.07 * wow);
  return { hz, gain: fast < 0.02 ? 0 : SCRATCH.loudest * Math.min(1, fast / SCRATCH.atTurns) ** 0.75 };
}

export interface Scratch {
  /** how fast it goes round now, in turns a second, as often as that is known. It stops by itself when nobody says. */
  at(turns: number, wow?: number): void;
  stop(): void;
}

/**
 * Starts one, or null where nothing may sound: Sound off, no tap yet, a mic open, a
 * recording of theirs playing. `under` is for a record that is being played while it is
 * turned: then it is laid under the voice, at a third.
 */
export function startScratch({ under = false }: { under?: boolean } = {}): Scratch | null {
  if (typeof document !== "undefined" && document.querySelector("[data-live]")) return null;
  const c = under ? (readPrefs().sound ? soundContext() : null) : live(false);
  if (!c || c.state !== "running") return null;
  try {
    const m = master(c);
    comeBack(c, m, c.currentTime);
    if (!under) ambient();
    const src = c.createBufferSource();
    src.buffer = m.noise;
    src.loop = true;
    const band = c.createBiquadFilter();
    band.type = "bandpass";
    band.Q.value = SCRATCH.q;
    band.frequency.value = SCRATCH.base;
    const g = c.createGain();
    g.gain.value = 0;
    src.connect(band).connect(g).connect(m.input);
    src.start();
    const awake = holdAwake();
    let over = false;
    const stop = () => {
      if (over) return;
      over = true;
      sounding.delete(handle);
      const now = c.currentTime;
      try {
        g.gain.cancelScheduledValues(now);
        g.gain.setTargetAtTime(0, now, SCRATCH.fall);
        src.stop(now + 0.06);
      } catch {}
      awake();
    };
    /* `silenceAll` reaches it as it does every other sound */
    const handle: Playing = { startsAt: c.currentTime, endsAt: c.currentTime + 3600, stop, drop: stop };
    sounding.add(handle);
    return {
      at(turns, wow = 0) {
        if (over) return;
        const now = c.currentTime;
        const { hz, gain } = scratchAt(turns, wow);
        try {
          band.frequency.cancelScheduledValues(now);
          band.frequency.setTargetAtTime(hz, now, 0.008);
          g.gain.cancelScheduledValues(now);
          g.gain.setTargetAtTime(gain * (under ? SCRATCH.under : 1), now, 0.007);
          g.gain.setTargetAtTime(0, now + SCRATCH.stillMs / 1000, SCRATCH.fall);
        } catch {}
      },
      stop,
    };
  } catch {
    return null;
  }
}

/* ------------------------------------------------------------------ */
/* Cues on a moment's clock                                            */
/* ------------------------------------------------------------------ */

type CueLike = { sound: SoundId; atMs: number; slot: string; step?: number };
/** Lays one cue on its clock, `delayMs` from now, with the moment's variation; returns its cancel. */
type Schedule = (c: CueLike, delayMs: number, vary: Variation) => () => void;

/*
 * On the audio clock, all at once: a star's ding lands with its star
 * even when the page is busy drawing the score (a timer would wait for
 * the main thread; the audio thread does not). A cancelled sound that has
 * not started never does.
 */
const onAudioClock: Schedule = (c, delayMs, vary) => {
  const p = playSound(c.sound, { step: c.step, delayS: delayMs / 1000, vary });
  return () => p?.drop();
};
const realNow = () => (typeof performance !== "undefined" ? performance.now() : Date.now());

/**
 * Plays a moment's cues on its clock, from when it starts. A later read
 * that changes the cues (a level-up worked out after the stored row
 * lands) replaces what has not played yet, slot by slot: a slot already
 * played never plays again, a slot still waiting takes its new sound,
 * and a slot new to the list plays at its time, or at once if that has
 * passed.
 */
export class CueRunner {
  private start: number | null = null;
  private waiting = new Map<string, { key: string; atMs: number; cancel: () => void }>();
  private played = new Set<string>();
  /** One variation for the whole moment (plan.md section 4): its cues share a transposition and a balance. */
  readonly vary: Variation;
  constructor(
    private schedule: Schedule = onAudioClock,
    private now: () => number = realNow,
    vary?: Variation
  ) {
    this.vary = vary ?? drawVariation();
  }

  private elapsed(): number {
    if (this.start === null) this.start = this.now();
    return this.now() - this.start;
  }

  /** Slots whose time has come have played: they are no longer anyone's to replace. */
  private settle(elapsed: number): void {
    for (const [slot, w] of this.waiting) {
      if (w.atMs <= elapsed) {
        this.waiting.delete(slot);
        this.played.add(slot);
      }
    }
  }

  run(cues: readonly CueLike[]): void {
    runners.add(this);
    const elapsed = this.elapsed();
    this.settle(elapsed);
    const keyOf = (c: CueLike) => `${c.sound}@${c.atMs}`;
    const want = new Map(cues.map((c) => [c.slot, c] as const));
    for (const [slot, w] of this.waiting) {
      const next = want.get(slot);
      if (!next || keyOf(next) !== w.key) {
        w.cancel();
        this.waiting.delete(slot);
      }
    }
    for (const c of cues) {
      if (this.played.has(c.slot) || this.waiting.has(c.slot)) continue;
      const delay = Math.max(0, c.atMs - elapsed);
      this.waiting.set(c.slot, { key: keyOf(c), atMs: elapsed + delay, cancel: this.schedule(c, delay, this.vary) });
    }
  }

  /** Leaving the moment: whatever has not started never will; what is sounding rings out. */
  cancel(): void {
    this.settle(this.elapsed());
    for (const w of this.waiting.values()) w.cancel();
    this.waiting.clear();
    runners.delete(this);
  }

  /**
   * `silenceAll`: whatever is waiting is called off for good. A later run
   * with the same slots (the stored row landing after a take was played
   * over the score) does not bring them back.
   */
  drop(): void {
    this.settle(this.elapsed());
    for (const [slot, w] of this.waiting) {
      w.cancel();
      this.played.add(slot);
    }
    this.waiting.clear();
    runners.delete(this);
  }
}

/** Tests only. */
export function resetSoundForTests(): void {
  ctx = null;
  sounding.clear();
  runners.clear();
  clearIdle();
  idleSuspended = false;
  holds = 0;
  samples.clear();
  sampleBytes.clear();
  takeWatch?.();
  takeWatch = null;
}
