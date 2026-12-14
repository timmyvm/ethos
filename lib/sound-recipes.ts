/**
 * The sound of winning (DECISIONS #505), as a score: every sound Ethos
 * makes, written down as notes, so it can be read, tested and rendered
 * the same way every time. Nothing here touches Web Audio; `lib/sound.ts`
 * plays these, and `scripts/sound-audition.mjs` renders them to files.
 *
 * Timothy, 18 Nov: "play these sounds, but give them the dopamine ...
 * you completed a lesson ... your sound effect, bang." And 14 Dec: "I need
 * haptics on every YAY moment. on streak. on stars." The arousal of a real
 * win, scaled to how big the win is, from a warm single note for one star
 * to a struck chord with air over it for the rarest days. The line #140
 * drew stays where it was: a sound means something was earned, so a take
 * with no star is silent and nothing ever plays on a loss.
 *
 * The YAY wave (plan.md, sections 1 and 5) set the palette this file
 * holds: 23 sounds on one loudness ladder, rendered through the real
 * master and measured. Three rules came with it:
 *  - a coin sounds only where the ledger credits a coin, one ping a coin
 *    (`coin`, `comeback`, `coinCues`). Three stars resolve on a chord
 *    (`three`) with no coin in it; the payout's sixteen coins are gone;
 *  - the glance climbs: the stars sit under their tier because they always
 *    arrive as a cluster, and every big or huge top moment lands over them;
 *  - every sound has a hit, and the hit is where its frame and its haptic
 *    land (`SOUND_HITS`).
 *
 * Built so it cannot sound wrong without being heard:
 *  - one key, D major, the key the streak chime was already in, so any
 *    two sounds that overlap are consonant;
 *  - instrument-like voices (DECISIONS #139: earcon research says
 *    instrument timbres beat raw tones): each note is a stack of sine or
 *    triangle partials, the higher ones dying faster, as a struck bar or
 *    a bell does;
 *  - every pitch rises or lands on the tonic: falling pitch reads as
 *    failure, and failure has no sound;
 *  - fundamentals from 290 Hz up, the band a phone speaker can say;
 *  - one deterministic random source (a fixed seed), so anything drawn is
 *    the same on every phone and in every test.
 */

/** A note's tone colour: partials as ratios of the fundamental. */
export type Voice = "mallet" | "bell" | "glass" | "coin" | "brass" | "pad" | "tick" | "sweep" | "strike";

export type Partial = {
  /** Frequency as a multiple of the note's. */
  ratio: number;
  /** Level against the fundamental. */
  gain: number;
  wave: "sine" | "triangle" | "sawtooth";
  /** This partial's decay as a share of the note's: higher partials die first. */
  decay: number;
  /** Cents off pitch: a dead-on oscillator reads synthetic (#139). */
  detune?: number;
};

export const VOICES: Record<Voice, readonly Partial[]> = {
  /** A struck wooden bar: warm, short. One star. */
  mallet: [
    { ratio: 1, gain: 1, wave: "triangle", decay: 1, detune: 3 },
    { ratio: 2, gain: 0.22, wave: "sine", decay: 0.55 },
    { ratio: 4, gain: 0.07, wave: "sine", decay: 0.2 },
  ],
  /** A small bell: clear, with a slightly stretched top. */
  bell: [
    { ratio: 1, gain: 1, wave: "sine", decay: 1 },
    { ratio: 2, gain: 0.42, wave: "sine", decay: 0.75 },
    { ratio: 3, gain: 0.16, wave: "sine", decay: 0.5, detune: 4 },
    { ratio: 4.2, gain: 0.08, wave: "sine", decay: 0.3 },
  ],
  /** A glass bell: the bell with more air on top. The third star, the landings. */
  glass: [
    { ratio: 1, gain: 1, wave: "sine", decay: 1 },
    { ratio: 2, gain: 0.5, wave: "sine", decay: 0.8 },
    { ratio: 3, gain: 0.24, wave: "sine", decay: 0.55, detune: 3 },
    { ratio: 4.2, gain: 0.13, wave: "sine", decay: 0.35 },
    { ratio: 5.4, gain: 0.06, wave: "sine", decay: 0.22 },
  ],
  /** A coin: a bright ping, every harmonic, gone in a breath. Only where a coin is credited. */
  coin: [
    { ratio: 1, gain: 1, wave: "sine", decay: 1 },
    { ratio: 2, gain: 0.5, wave: "sine", decay: 0.7 },
    { ratio: 3, gain: 0.3, wave: "sine", decay: 0.5 },
    { ratio: 4, gain: 0.16, wave: "sine", decay: 0.35 },
    { ratio: 5, gain: 0.08, wave: "sine", decay: 0.25 },
  ],
  /** Two saws a few cents apart under a closing filter: a brass section's stab. */
  brass: [
    { ratio: 1, gain: 1, wave: "sawtooth", decay: 1, detune: -6 },
    { ratio: 1, gain: 0.8, wave: "sawtooth", decay: 1, detune: 6 },
    { ratio: 2, gain: 0.18, wave: "triangle", decay: 0.8 },
  ],
  /** A soft chord bed: detuned triangles, slow in. */
  pad: [
    { ratio: 1, gain: 1, wave: "triangle", decay: 1, detune: -5 },
    { ratio: 1, gain: 0.7, wave: "triangle", decay: 1, detune: 5 },
    { ratio: 2, gain: 0.25, wave: "sine", decay: 0.8 },
  ],
  /** A counter's click: one bright blip. */
  tick: [
    { ratio: 1, gain: 1, wave: "triangle", decay: 1 },
    { ratio: 2, gain: 0.25, wave: "sine", decay: 0.6 },
  ],
  /** A rising sweep: a sine and its octave, gliding. */
  sweep: [
    { ratio: 1, gain: 1, wave: "sine", decay: 1 },
    { ratio: 2, gain: 0.3, wave: "sine", decay: 0.6 },
  ],
  /**
   * One sine: the marimba's bright strike partial, the energy a phone
   * speaker can play. Under star 1 and star 2 it cut their loss on a
   * phone from 8.0 and 4.4 dB to 2.7 and 3.0 (plan.md section 1).
   */
  strike: [{ ratio: 1, gain: 1, wave: "sine", decay: 1 }],
};

/** Brass closes its filter as a player's lip does: wide at the attack, settling. */
export const BRASS_FILTER = { from: 2.2, peak: 5, settle: 2.6 } as const;

export type Note = {
  /** Seconds from the sound's start. */
  at: number;
  /** Hz. */
  freq: number;
  /** Gain at the top, before the sound's own gain. */
  peak: number;
  /** Seconds from the top to silence (-80 dB); for a reversed note, the cut. */
  decay: number;
  /** Seconds to the top. Struck notes are 6ms; a pad is slower; a reversed note swells over it. */
  attack: number;
  voice: Voice;
  /** The pitch's end as a multiple of its start, over the note. */
  glide?: number;
  /** -1 left to 1 right. */
  pan?: number;
  /**
   * "reverse": a struck note played backwards, the beat before a strike
   * (best's swell, the one swell in the kit). Its fundamental rises
   * exponentially +18 dB over `attack` to `peak`, the upper partials come
   * in later and faster, as a bell's decay would run backwards, and the
   * whole note is cut to silence over `decay`. Played by `lib/sound.ts`.
   */
  env?: "reverse";
};

/** Filtered noise: the flame catching, the shimmer over a landing. */
export type Hiss = {
  at: number;
  /** Seconds, attack included. */
  dur: number;
  peak: number;
  /** The band's centre, Hz, swept from `from` to `to` over the hiss. */
  from: number;
  to: number;
  q: number;
  attack: number;
};

/** The one sampled layer (`lib/sound-samples.ts` holds its file and licence). */
export type SampleId = "air";

/**
 * A sample laid under a recipe: `air` on the huge tier. It plays through
 * the recipe's own bus (so the recipe's gain and the per-glance gain move
 * it with the notes) at `gainDb` under it, with no room send. A layer
 * whose buffer is not decoded yet is skipped, never waited for: the
 * recipe's own shimmer is the floor.
 */
export type Layer = {
  sample: SampleId;
  /** Seconds from the sound's start: 10 ms before the land it brightens. */
  at: number;
  gainDb: number;
  /** Cents, set by `varyRecipe` from the glance's transposition (the buffer source's `detune`). */
  cents?: number;
};

export type Recipe = {
  /** The whole sound's level. */
  gain: number;
  /** How much goes to the room (a generated reverb). */
  wet: number;
  notes: readonly Note[];
  hiss: readonly Hiss[];
  layers?: readonly Layer[];
  /**
   * The upper partials' balance, set only by `varyRecipe`: every partial
   * above the fundamental is played at (1 + bright) times its level.
   */
  bright?: number;
};

/**
 * What a sample is, as far as the score needs to know: how long it rings
 * (for `recipeLength`) and every tone in it (the phase rule: a layer's
 * tones stay 25 cents from every partial sounding with it, plan.md
 * section 1). `air` is docs/sound-src/air.py run whole: three glass pings
 * on E7, B7 and F#8 inside its first 95 ms, each with the glass ratios
 * 1, 2.76 and 5.4 (a partial over 21.5 kHz is left out), over a band of
 * 6 to 12 kHz hiss, 0.5 s.
 */
export const SAMPLE_SHAPE: Record<SampleId, { seconds: number; tones: readonly number[] }> = {
  air: {
    seconds: 0.5,
    tones: [2637.02, 2637.02 * 2.76, 2637.02 * 5.4, 3951.07, 3951.07 * 2.76, 3951.07 * 5.4, 5919.91, 5919.91 * 2.76],
  },
};

/** Every sound in the kit, by the moment it belongs to. */
export type SoundId =
  | "star-1"
  | "star-2"
  | "star-3"
  | "line"
  | "three"
  | "round"
  | "record"
  | "best"
  | "lesson"
  | "level"
  | "boss"
  | "mastered"
  | "coin"
  | "comeback"
  | "ding"
  | "close"
  | "pact"
  | "streak"
  | "streak-best"
  | "streak-milestone"
  | "streak-century"
  | "streak-year"
  | "tick";

/** Equal temperament, A4 = 440. The notes the kit uses, all in D major. */
export const PITCH = {
  D4: 293.66,
  "F#4": 369.99,
  G4: 392.0,
  A4: 440.0,
  B4: 493.88,
  D5: 587.33,
  E5: 659.26,
  "F#5": 739.99,
  G5: 783.99,
  A5: 880.0,
  B5: 987.77,
  D6: 1174.66,
  E6: 1318.51,
  "F#6": 1479.98,
  G6: 1567.98,
  A6: 1760.0,
  B6: 1975.53,
  D7: 2349.32,
  E7: 2637.02,
  "F#7": 2959.96,
} as const;

/** A fixed-seed source (mulberry32): the same draw on every phone. */
export function seeded(seed: number): () => number {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

type More = { attack?: number; glide?: number; pan?: number; env?: "reverse" };
const ATTACK: { [V in Voice]?: number } = { pad: 0.035, brass: 0.014, strike: 0.002 };
const note = (voice: Voice, freq: number, at: number, peak: number, decay: number, more: More = {}): Note => ({
  voice,
  freq,
  at,
  peak,
  decay,
  attack: more.attack ?? ATTACK[voice] ?? 0.006,
  ...(more.glide ? { glide: more.glide } : {}),
  ...(more.pan !== undefined ? { pan: more.pan } : {}),
  ...(more.env ? { env: more.env } : {}),
});

const chord = (voice: Voice, freqs: number[], at: number, peak: number, decay: number): Note[] =>
  freqs.map((f) => note(voice, f, at, peak, decay));

const SHIMMER = (at: number, dur: number, peak: number): Hiss => ({ at, dur, peak, from: 6500, to: 8500, q: 1.1, attack: 0.08 });

/**
 * Two glass pings on chord tones, -10 dB under the landing: the tail a
 * coin cascade used to be, with no coin in it (no coin was paid).
 */
const PINGS = (at: number, landPeak: number): Note[] => [
  note("glass", PITCH.A6, at, landPeak * 0.316, 0.15),
  note("glass", PITCH.D7, at + 0.04, landPeak * 0.25, 0.15),
];

/** The gap between two credited coins' pings, and between a comeback's three. */
export const COIN_STEP_MS = 120;
/** One coin: the kit's coin grammar, the note then its fourth 42 ms on, the second the louder. */
const COIN = (at: number, peak: number): Note[] => [note("coin", PITCH.A6, at, peak * 0.7, 0.06), note("coin", PITCH.D7, at + 0.042, peak, 0.22)];

/** The streak's figures: the chime #139 calibrated, its landing note the count's roll (#226). */
const STREAK_FIGURE = [
  { freq: PITCH.D5, at: 0, peak: 0.28, decay: 0.25 },
  { freq: PITCH["F#5"], at: 0.09, peak: 0.3, decay: 0.25 },
  { freq: PITCH.A5, at: 0.18, peak: 0.33, decay: 0.25 },
  { freq: PITCH.D6, at: 0.32, peak: 0.46, decay: 0.6 },
];
const MILESTONE_FIGURE = [
  { freq: PITCH.D5, at: 0, peak: 0.2, decay: 0.2 },
  { freq: PITCH["F#5"], at: 0.065, peak: 0.22, decay: 0.2 },
  { freq: PITCH.A5, at: 0.13, peak: 0.24, decay: 0.2 },
  { freq: PITCH.D6, at: 0.195, peak: 0.26, decay: 0.22 },
  { freq: PITCH["F#6"], at: 0.26, peak: 0.27, decay: 0.22 },
  { freq: PITCH.A6, at: 0.325, peak: 0.28, decay: 0.25 },
  { freq: PITCH.D7, at: 0.39, peak: 0.34, decay: 0.75 },
];

/** The flame catches first; the chime comes in over it. */
const STREAK_LEAD_S = 0.06;

/**
 * Where each streak sound lands, in seconds from its start: the count
 * rolls on it (lib/streak-moment.ts `momentTimeline`), as it did on the
 * chime's landing note (#226). One length for every tier from 7 up.
 */
export const STREAK_LAND_S = {
  daily: STREAK_LEAD_S + STREAK_FIGURE[STREAK_FIGURE.length - 1].at,
  milestone: STREAK_LEAD_S + MILESTONE_FIGURE[MILESTONE_FIGURE.length - 1].at,
} as const;

/**
 * A counter's click, a step up D major's scale each time so a run of
 * them climbs, from A6 to F#7 and holding there. 9.4 dB over the #505
 * tick, which sat 17 dB under the window a tick is heard in (plan.md
 * section 1: -26.0 LUFS-M, solo, through the master).
 */
export const TICK_SCALE = [1760.0, 1975.53, 2217.46, 2349.32, 2637.02, 2959.96] as const;
export function tickRecipe(step = 0): Recipe {
  const freq = TICK_SCALE[Math.max(0, Math.min(TICK_SCALE.length - 1, Math.floor(step)))];
  return { gain: 3.542, wet: 0.04, notes: [note("tick", freq, 0, 0.2, 0.035, { attack: 0.001 })], hiss: [] };
}

/** The flame catching: a breath of noise swept up, three sparks in it. */
const IGNITE: Hiss[] = [
  { at: 0, dur: 0.42, peak: 0.16, from: 380, to: 2600, q: 0.8, attack: 0.07 },
  { at: 0.05, dur: 0.03, peak: 0.06, from: 3600, to: 3600, q: 5, attack: 0.002 },
  { at: 0.11, dur: 0.03, peak: 0.05, from: 4200, to: 4200, q: 5, attack: 0.002 },
  { at: 0.17, dur: 0.03, peak: 0.045, from: 3900, to: 3900, q: 5, attack: 0.002 },
];

/** The streak's tiers, as the day's count earns them (`streakTier`). */
export type StreakTier = "daily" | "best" | "milestone" | "century" | "year";

/**
 * The streak's sound at each tier. The daily chime is the one decided
 * (#139, #226); a best run doubles its landing on glass; from 7 up the
 * figure is a seven-note run to D7 with a chord and two pings (a new
 * shape, not just louder); 50, 100 and 200 add `air` at the roll; a year
 * adds brass on the roll. No coin in any of them: the day's coin is heard
 * where its number is shown, on the glance's header.
 */
function streak(tier: StreakTier, gain: number): Recipe {
  const big = tier !== "daily" && tier !== "best";
  const figure = big ? MILESTONE_FIGURE : STREAK_FIGURE;
  const land = big ? STREAK_LAND_S.milestone : STREAK_LAND_S.daily;
  const notes: Note[] = [
    ...figure.map((n) => note("mallet", n.freq, STREAK_LEAD_S + n.at, n.peak, n.decay)),
    /* The odometer's two clicks: the place turning, and settling. */
    note("tick", TICK_SCALE[3], land, 0.12, 0.035, { attack: 0.001 }),
    note("tick", TICK_SCALE[4], land + 0.2, 0.1, 0.035, { attack: 0.001 }),
  ];
  if (tier === "best") notes.push(note("glass", PITCH.D6, land, 0.22, 0.9), note("glass", PITCH.A6, land + 0.03, 0.12, 0.7));
  if (big) notes.push(...chord("pad", [PITCH.D5, PITCH["F#5"], PITCH.A5], land, 0.07, 1.2), ...PINGS(land + 0.08, 0.34));
  if (tier === "year") notes.push(...chord("brass", [PITCH.D5, PITCH["F#5"], PITCH.A5], land, 0.1, 1.1));
  const layers: Layer[] = tier === "century" || tier === "year" ? [{ sample: "air", at: land - 0.01, gainDb: -6 }] : [];
  return {
    gain,
    wet: 0.2,
    notes,
    hiss: [...IGNITE, ...(big || tier === "best" ? [SHIMMER(land, tier === "best" ? 0.5 : 1, 0.03)] : [])],
    ...(layers.length ? { layers } : {}),
  };
}

/**
 * The sounds. Each recipe's gain was tuned until the sound alone, through
 * the master, sat on its target (`LOUDNESS_TARGET`); the audition holds
 * every one of them there.
 */
export const RECIPES: Record<Exclude<SoundId, "tick">, Recipe> = {
  /** One star: a warm mallet D5, a bell over it, and the strike a phone can play. A real answer, said. */
  "star-1": {
    gain: 0.715,
    wet: 0.14,
    notes: [note("mallet", PITCH.D5, 0, 0.5, 0.55), note("bell", PITCH.A5, 0.004, 0.09, 0.35), note("strike", PITCH.D7, 0, 0.33, 0.35)],
    hiss: [],
  },
  /** Two stars: the third of the chord, a bell now, its strike on F#7. */
  "star-2": {
    gain: 0.83,
    wet: 0.18,
    notes: [note("bell", PITCH["F#5"], 0, 0.48, 0.6), note("mallet", PITCH.D5, 0, 0.14, 0.4), note("strike", PITCH["F#7"], 0, 0.29, 0.3)],
    hiss: [],
  },
  /** Three stars: the fifth on glass, its octave, and two glass pings. No coin: none was paid. */
  "star-3": {
    gain: 0.792,
    wet: 0.24,
    notes: [note("glass", PITCH.A5, 0, 0.44, 0.8), note("bell", PITCH.D6, 0.012, 0.18, 0.6), ...PINGS(0.05, 0.44)],
    hiss: [],
  },
  /**
   * The turn (#537): the count passing your line. One new note, the
   * sixth on glass with its fifth above, outside the stars' triad so it
   * never sounds like a star, 2.5 dB under star 1, and only on a take
   * that beat its line. It lands on the tonic when star 1 follows.
   */
  line: {
    gain: 0.512,
    wet: 0.2,
    notes: [note("glass", PITCH.B5, 0, 0.42, 0.7), note("bell", PITCH.E6, 0.01, 0.1, 0.45)],
    hiss: [],
  },
  /**
   * Three stars resolved: a D major chord (pad, brass, glass on top), two
   * glass pings and a short shimmer, 0.46 s. It replaced the payout: no
   * coin was paid for a third star, so no coin sounds (plan.md 0.2).
   */
  three: {
    gain: 1.923,
    wet: 0.2,
    notes: [
      ...chord("pad", [PITCH.D4, PITCH["F#4"], PITCH.A4], 0, 0.09, 0.5),
      ...chord("brass", [PITCH.D5, PITCH["F#5"], PITCH.A5], 0, 0.13, 0.42),
      note("glass", PITCH.D6, 0, 0.28, 0.5),
      ...PINGS(0.06, 0.28),
    ],
    hiss: [SHIMMER(0.02, 0.4, 0.04)],
  },
  /** A round won (a game's, Hostile's claim held, a swap proved, a first): ding, DING, two glass pings. */
  round: {
    gain: 1.187,
    wet: 0.22,
    notes: [note("bell", PITCH.A5, 0, 0.3, 0.35), note("glass", PITCH.D6, 0.1, 0.34, 0.9), ...PINGS(0.18, 0.34)],
    hiss: [],
  },
  /** A trait record, a game's best round: the record's bells without best's swell. */
  record: {
    gain: 1.228,
    wet: 0.24,
    notes: [note("glass", PITCH.D6, 0, 0.3, 0.8), note("glass", PITCH.A6, 0.03, 0.18, 0.7), note("bell", PITCH["F#6"], 0.08, 0.14, 0.6)],
    hiss: [SHIMMER(0, 0.5, 0.02)],
  },
  /**
   * A new best: a reversed glass D6 swelling +18 dB over 245 ms and cut
   * 15 ms before the strike, then the strike at 260 ms and the answer
   * 80 ms on. The swell is the beat before; the strike is the land.
   */
  best: {
    gain: 1.478,
    wet: 0.3,
    notes: [
      note("glass", PITCH.D6, 0, 0.14, 0.015, { attack: 0.245, env: "reverse" }),
      note("glass", PITCH.D6, 0.26, 0.3, 1.2),
      note("glass", PITCH.A6, 0.29, 0.18, 1.0),
      note("bell", PITCH["F#6"], 0.34, 0.14, 0.8),
    ],
    hiss: [SHIMMER(0.25, 0.6, 0.03)],
  },
  /** A lesson done: ta-ta-daaa. Two pickups on the fifth below, then the chord and two pings. */
  lesson: {
    gain: 2.446,
    wet: 0.25,
    notes: [
      note("brass", PITCH.A4, 0, 0.2, 0.12),
      note("brass", PITCH.A4, 0.11, 0.2, 0.12),
      ...chord("brass", [PITCH.D5, PITCH["F#5"], PITCH.A5], 0.22, 0.14, 1.1),
      note("pad", PITCH.D4, 0.22, 0.1, 1.2),
      note("glass", PITCH.D6, 0.22, 0.24, 1.1),
      ...PINGS(0.32, 0.24),
    ],
    hiss: [],
  },
  /** A level reached: the triad run up on bells at 80 ms steps, landing on glass D7 with air over it. The kit's only arpeggio. */
  level: {
    gain: 1.243,
    wet: 0.24,
    notes: [
      note("bell", PITCH.D6, 0, 0.24, 0.35),
      note("bell", PITCH["F#6"], 0.08, 0.24, 0.35),
      note("bell", PITCH.A6, 0.16, 0.26, 0.35),
      note("glass", PITCH.D7, 0.24, 0.26, 1.1),
      ...chord("pad", [PITCH.D5, PITCH.A5], 0.24, 0.1, 1.0),
    ],
    hiss: [SHIMMER(0.23, 0.8, 0.03)],
  },
  /**
   * The week's boss beaten: the plagal cadence (G major, then home to
   * D), the oldest "it is finished" in music, glass pings for the second
   * strike, and `air` on the home chord.
   */
  boss: {
    gain: 2.781,
    wet: 0.3,
    notes: [
      note("mallet", PITCH.D4, 0, 0.3, 0.4),
      ...chord("brass", [PITCH.G4, PITCH.B4, PITCH.D5], 0, 0.11, 0.26),
      ...chord("brass", [PITCH.D5, PITCH["F#5"], PITCH.A5], 0.24, 0.1, 1.4),
      ...chord("pad", [PITCH.D4, PITCH["F#4"], PITCH.A4], 0.24, 0.07, 1.6),
      note("glass", PITCH.D6, 0.24, 0.22, 1.5),
      ...PINGS(0.33, 0.22),
    ],
    hiss: [SHIMMER(0.28, 0.9, 0.025)],
    layers: [{ sample: "air", at: 0.23, gainDb: -5 }],
  },
  /**
   * A game mastered, a unit done: a suspended glass chord (D, G, A), the
   * G resolving to F# at 160 ms, D7 and the pad landing at 255 with
   * `air`, and a glass A6 for the second strike. Its own motif, not the
   * level's arpeggio.
   */
  mastered: {
    gain: 1.528,
    wet: 0.28,
    notes: [
      note("glass", PITCH.D6, 0, 0.2, 0.5),
      note("glass", PITCH.G6, 0, 0.16, 0.17),
      note("glass", PITCH.A6, 0, 0.13, 0.5),
      note("glass", PITCH["F#6"], 0.16, 0.2, 0.8),
      note("glass", PITCH.D7, 0.255, 0.26, 1.1),
      ...chord("pad", [PITCH.D5, PITCH["F#5"], PITCH.A5], 0.255, 0.07, 1.0),
      note("glass", PITCH.A6, 0.345, 0.1, 0.2),
    ],
    hiss: [SHIMMER(0.25, 0.7, 0.02)],
    layers: [{ sample: "air", at: 0.245, gainDb: -6 }],
  },
  /** One coin credited (the header's +1): A6, then D7 a fourth up, 42 ms on. */
  coin: { gain: 1.969, wet: 0.12, notes: COIN(0, 0.22), hiss: [] },
  /** A comeback: three coins credited (the header's +3), three identical pings 120 ms apart, counted. */
  comeback: {
    gain: 1.546,
    wet: 0.12,
    notes: [...COIN(0, 0.22), ...COIN(COIN_STEP_MS / 1000, 0.22), ...COIN((2 * COIN_STEP_MS) / 1000, 0.22)],
    hiss: [],
  },
  /** A trait's ring rising, a badge landing, a better line said: one glass D6 with its octave. A ding, not a tune. */
  ding: { gain: 1.071, wet: 0.18, notes: [note("glass", PITCH.D6, 0, 0.3, 0.9), note("glass", PITCH.D7, 0, 0.075, 0.6)], hiss: [] },
  /** A ring closing live: the sixth up to the tonic. */
  close: { gain: 0.953, wet: 0.18, notes: [note("glass", PITCH.B5, 0, 0.26, 0.5), note("glass", PITCH.D6, 0.06, 0.3, 0.7)], hiss: [] },
  /** The pact's promise: one soft D major landing, no brass, no pickups. A promise, nothing earned yet. */
  pact: {
    gain: 0.899,
    wet: 0.22,
    notes: [note("glass", PITCH.D6, 0, 0.26, 1.0), note("mallet", PITCH.D5, 0, 0.3, 0.6), ...chord("pad", [PITCH.D4, PITCH["F#4"], PITCH.A4], 0, 0.06, 0.9)],
    hiss: [],
  },
  /** The flame catching, the chime climbing to the count's roll, the odometer's clicks. */
  streak: streak("daily", 1.696),
  /** A run longer than any before it: the daily figure, its landing doubled on glass. */
  "streak-best": streak("best", 1.427),
  /** 7, 14 and 30 days: the seven-note run to D7, a chord, two pings. */
  "streak-milestone": streak("milestone", 1.619),
  /** 50, 100 and 200 days: the milestone with `air` at the roll. */
  "streak-century": streak("century", 1.715),
  /** 365 days and each year after: the century with brass on the roll. */
  "streak-year": streak("year", 1.858),
};

/** Every sound id, in the ladder's order (quietest tier first). */
export const SOUND_IDS: readonly SoundId[] = [
  "tick",
  "line",
  "star-1",
  "coin",
  "close",
  "pact",
  "star-2",
  "ding",
  "comeback",
  "record",
  "round",
  "star-3",
  "three",
  "streak",
  "streak-best",
  "best",
  "lesson",
  "level",
  "streak-milestone",
  "streak-century",
  "boss",
  "mastered",
  "streak-year",
];

/** A sound's notes: a recipe, or a tick at its step. */
export function recipe(id: SoundId, step = 0): Recipe {
  return id === "tick" ? tickRecipe(step) : RECIPES[id];
}

/** Seconds from a sound's start to its last silence, a layer's ring included. */
export function recipeLength(r: Recipe): number {
  const notes = r.notes.map((n) => n.at + n.attack + n.decay);
  const hiss = r.hiss.map((h) => h.at + h.dur);
  const layers = (r.layers ?? []).map((l) => l.at + SAMPLE_SHAPE[l.sample].seconds);
  return Math.max(0, ...notes, ...hiss, ...layers);
}

/* ------------------------------------------------------------------ */
/* The ladder                                                          */
/* ------------------------------------------------------------------ */

/** How big a win a sound says. The stars sit 3 dB under their tier: they always arrive as a cluster. */
export type SoundTier = "count" | "small" | "medium" | "big" | "huge";

export const SOUND_TIER: Record<SoundId, SoundTier> = {
  tick: "count",
  line: "small",
  "star-1": "small",
  coin: "small",
  close: "small",
  pact: "small",
  "star-2": "medium",
  ding: "medium",
  comeback: "medium",
  record: "medium",
  round: "medium",
  "star-3": "big",
  three: "big",
  streak: "big",
  "streak-best": "big",
  best: "big",
  lesson: "big",
  level: "big",
  "streak-milestone": "huge",
  "streak-century": "huge",
  boss: "huge",
  mastered: "huge",
  "streak-year": "huge",
};

/**
 * Each sound's loudness, as the ladder sets it: momentary max (LUFS-M,
 * the loudest 400 ms), the sound alone, through the master
 * (`lib/sound.ts` `master()`), rendered in Chromium's Web Audio. The
 * recipe gains above were tuned onto these, and `scripts/sound-audition.mjs`
 * fails a render more than 0.5 dB off its line.
 *
 * Raised about 4 to 5 dB over the plan's ladder on Timothy's TestFlight
 * read (14 Dec: "sounds arent loud enough. very very quiet"), its order
 * and its rules kept: the huge tier at -9.0 (the most the limiter holds
 * under -1 dBTP), the big tops at -9.6, the stars 3 dB and more under
 * their tiers so three of them in one window still leave the top moment
 * a dB to climb, the line 2.5 dB under star 1, the pact under three.
 */
export const LOUDNESS_TARGET: Record<SoundId, number> = {
  tick: -23.6,
  line: -19.1,
  "star-1": -16.6,
  coin: -15.1,
  close: -14.6,
  pact: -14.1,
  "star-2": -15.6,
  ding: -13.1,
  comeback: -12.4,
  record: -11.9,
  round: -11.4,
  "star-3": -14.1,
  three: -13.6,
  streak: -10.9,
  "streak-best": -10.5,
  best: -9.6,
  lesson: -9.6,
  level: -9.6,
  "streak-milestone": -9.5,
  "streak-century": -9.2,
  boss: -9.0,
  mastered: -9.0,
  "streak-year": -9.0,
};

/* ------------------------------------------------------------------ */
/* Where each sound hits                                               */
/* ------------------------------------------------------------------ */

/**
 * Every beat a sound has, in seconds from its start (`hits`, a note's
 * onset), and the one its frame and its haptic land on (`land`). A
 * native haptic's transient is the hit plus the note's attack; a stamp
 * reaches 1.0 on it; the Delta, the earned line and Demos's pose wait
 * for it. Beats are 80 ms apart at least, the haptic budget's floor.
 */
export const SOUND_HITS: Record<SoundId, { hits: readonly number[]; land: number }> = {
  "star-1": { hits: [0], land: 0 },
  "star-2": { hits: [0], land: 0 },
  "star-3": { hits: [0, 0.09], land: 0 },
  line: { hits: [0], land: 0 },
  three: { hits: [0], land: 0 },
  round: { hits: [0, 0.1], land: 0.1 },
  record: { hits: [0, 0.08], land: 0 },
  best: { hits: [0.26, 0.34], land: 0.26 },
  lesson: { hits: [0, 0.11, 0.22], land: 0.22 },
  level: { hits: [0, 0.08, 0.16, 0.24], land: 0.24 },
  boss: { hits: [0, 0.24, 0.33], land: 0.24 },
  mastered: { hits: [0, 0.16, 0.255, 0.345], land: 0.255 },
  coin: { hits: [0.042], land: 0.042 },
  comeback: { hits: [0.042, 0.162, 0.282], land: 0.282 },
  ding: { hits: [0], land: 0 },
  close: { hits: [0.06], land: 0.06 },
  pact: { hits: [0], land: 0 },
  streak: { hits: [0.06, 0.15, 0.24, STREAK_LAND_S.daily, STREAK_LAND_S.daily + 0.2], land: STREAK_LAND_S.daily },
  "streak-best": { hits: [0.06, 0.15, 0.24, STREAK_LAND_S.daily, STREAK_LAND_S.daily + 0.2], land: STREAK_LAND_S.daily },
  "streak-milestone": { hits: [0.06, 0.19, 0.32, STREAK_LAND_S.milestone, STREAK_LAND_S.milestone + 0.08, STREAK_LAND_S.milestone + 0.2], land: STREAK_LAND_S.milestone },
  "streak-century": { hits: [0.06, 0.19, 0.32, STREAK_LAND_S.milestone, STREAK_LAND_S.milestone + 0.08, STREAK_LAND_S.milestone + 0.2], land: STREAK_LAND_S.milestone },
  "streak-year": { hits: [0.06, 0.19, 0.32, STREAK_LAND_S.milestone, STREAK_LAND_S.milestone + 0.08, STREAK_LAND_S.milestone + 0.2], land: STREAK_LAND_S.milestone },
  tick: { hits: [0], land: 0 },
};

/* ------------------------------------------------------------------ */
/* Which moment plays which sound                                      */
/* ------------------------------------------------------------------ */

/** A sound at a time, in ms from the moment's first frame. */
export type Cue = {
  sound: SoundId;
  atMs: number;
  /** The cue's place, so a later read replaces it rather than adding one (see `CueRunner`). */
  slot: string;
  /** A tick's step. */
  step?: number;
};

/** When a cue lands (its sound's `land`), ms from the moment's first frame. */
export function landMs(c: Cue): number {
  return c.atMs + Math.round(SOUND_HITS[c.sound].land * 1000);
}

/** Every beat a cue has, ms from the moment's first frame (a comeback's three pings, a level's four bells). */
export function hitsMs(c: Cue): number[] {
  return SOUND_HITS[c.sound].hits.map((h) => c.atMs + Math.round(h * 1000));
}

/**
 * The last land of a moment's cues: Demos's line comes 240 ms after it,
 * a credited coin 300 ms after it. Null when nothing sounds.
 */
export function lastLandMs(cues: readonly Cue[]): number | null {
  return cues.length ? Math.max(...cues.map(landMs)) : null;
}

/** How many coin pings each coin sound holds: the number the header counts on them. */
export const COIN_PINGS: { [S in SoundId]?: number } = { coin: 1, comeback: 3 };

/**
 * The coins the ledger just credited, one ping a coin, 120 ms apart from
 * `atMs`: the header's "+N" counts on them. Three are the comeback's
 * sound (its haptic is the comeback's three taps); any other count is
 * that many single coins. Nothing for none. A coin sounds only here and
 * in the comeback: no other sound in the kit has the coin voice.
 */
export function coinCues(n: number, atMs: number): Cue[] {
  const count = Number.isFinite(n) ? Math.max(0, Math.floor(n)) : 0;
  if (count === 3) return [{ sound: "comeback", atMs, slot: "coins" }];
  return Array.from({ length: count }, (_, k) => ({ sound: "coin" as const, atMs: atMs + k * COIN_STEP_MS, slot: `coin-${k + 1}` }));
}

/** The days the streak changes shape: fixed and public, never drawn. */
export const STREAK_MILESTONES = [7, 14, 30] as const;
export const STREAK_CENTURIES = [50, 100, 200] as const;
export const STREAK_YEAR = 365;

/**
 * The streak's tier on the day its count lands on `to`. A year (365 and
 * every multiple) outranks a century (50, 100, 200), which outranks a
 * milestone (7, 14, 30); a milestone outranks a best run on the same day,
 * and a best run (`best`: the count just passed the longest earlier run,
 * worked out by lib/streak-moment.ts) outranks the daily chime.
 */
export function streakTier(to: number, o: { best: boolean }): StreakTier {
  const day = Math.floor(to);
  if (day >= STREAK_YEAR && day % STREAK_YEAR === 0) return "year";
  if ((STREAK_CENTURIES as readonly number[]).includes(day)) return "century";
  if ((STREAK_MILESTONES as readonly number[]).includes(day)) return "milestone";
  if (o.best) return "best";
  return "daily";
}

/** The streak's sound at each tier. */
export const STREAK_SOUND: Record<StreakTier, SoundId> = {
  daily: "streak",
  best: "streak-best",
  milestone: "streak-milestone",
  century: "streak-century",
  year: "streak-year",
};

/** What a take won, as the glance knows it. */
export type GlanceWin = {
  /** 0 to 3 (#504). 0 is a take with no real answer: silent. */
  stars: number;
  /** A lesson's last practice, its three practices done (`lessonDone`). */
  lessonDone?: boolean;
  /** A level reached: a trait's (#498) or a game's ladder rung (#419). */
  level?: boolean;
  /** A personal best (`personalBests`). */
  best?: boolean;
  /** A trait's record broken, or a game's best round yet. */
  record?: boolean;
  /** A game round won (`roundReveal(...).win`). */
  roundWon?: boolean;
  /**
   * The week's boss, beaten: this boss's Ethos over your most recent
   * earlier boss's, whenever it was, or the first boss ever with a star.
   * A boss that did not beat the last one plays its stars only.
   */
  boss?: boolean;
  /** A game mastered (three days at level 3 with three stars). */
  mastered?: boolean;
  /** The take finished a unit's last lesson. */
  unit?: boolean;
  /** The day's first recording after a day without one: the header's +3 (`coinCues`). */
  comeback?: boolean;
  /**
   * Say it better's proof token is on the glance (#509): a saved swap's
   * better phrase said in this take. It plays `round` under every bigger
   * moment.
   */
  proof?: boolean;
  /** A first on the glance (#538, lib/firsts.ts): the round's sound, once, under every bigger moment. */
  first?: boolean;
};

/** The glance's clock, from RepResult. */
export type GlanceClock = {
  /** When the first star starts to land. */
  landAfter: number;
  /** Between two stars. */
  starStep: number;
  /** One star's landing (`--duration-max`). */
  starMs: number;
  /** Reduced motion: the stars stand still, so their sounds run from the first frame. */
  reduced: boolean;
  /** When the count passes your line (#537, lib/turn.ts), from the glance's first frame; null when it never does. */
  crossAt?: number | null;
};

/** A star's stamp reaches 1.0 on its slot 110 ms in (scale 1.5 to 1.0, ease-in): its ding and its tap land there. */
export const STAR_HIT_MS = 110;
/** After `three`'s chord, the take's own moment comes in. The name is kept; it is now three's lead. */
export const PAYOUT_LEAD_MS = 450;

/**
 * The one sound that answers what the take won beyond its stars, the
 * rarest first: the boss beaten, a game mastered or a unit done, a
 * level, a lesson, a best, a record, then the hand won (a round, a swap
 * proved, a first), then a comeback. One, so two fanfares never talk over
 * each other. The haptic follows the same pick.
 */
export function topMoment(win: GlanceWin): SoundId | null {
  if (win.stars <= 0) return null;
  if (win.boss) return "boss";
  if (win.mastered || win.unit) return "mastered";
  if (win.level) return "level";
  if (win.lessonDone) return "lesson";
  if (win.best) return "best";
  if (win.record) return "record";
  if (win.proof || win.roundWon || win.first) return "round";
  if (win.comeback) return "comeback";
  return null;
}

/**
 * The glance's win with its proof (the #509 review): a swap proved claims
 * the take's top moment only once the take's other rewards are worked
 * out. A level-up and a best are read after the stored row lands, often
 * after the stars; a proof that took the top slot from the first frame
 * played the hand won there, and the level-up that landed a beat later
 * found its slot played (a slot never plays twice), so the bigger moment
 * went silent and Demos cheered the smaller one. Until the rewards are
 * in, the proof claims nothing; once they are, the slot goes to the
 * biggest, at its time or at once if that has passed (`CueRunner`).
 */
export function withProof<W extends Omit<GlanceWin, "proof" | "stars">>(win: W, proved: boolean, rewardsIn: boolean): W & { proof: boolean } {
  return { ...win, proof: proved && rewardsIn };
}

/**
 * The proof is the take's own moment (#509): it is on the glance and its
 * sound is the top one (nothing rarer owns the glance), so its sound
 * plays and Demos cheers as the token lands. Where a bigger moment owns
 * the glance the token still lands, quietly.
 */
export function proofLeads(win: GlanceWin): boolean {
  return !!win.proof && topMoment(win) === "round";
}

/**
 * The glance's sounds, on its clock: a ding as each star's stamp hits
 * (rising, the third the biggest), `three` once all three have, then the
 * take's biggest moment, 450 ms after `three` or at stars done. Nothing
 * for a take with no star: it won nothing, and a sound would say it had.
 *
 * A comeback plays here only when it is the top moment; otherwise its
 * coins, like the day's coin, come from `coinCues` at the glance's last
 * land + 300 ms, when the ledger has credited them.
 */
export function glanceCues(win: GlanceWin, clock: GlanceClock): Cue[] {
  const stars = Math.max(0, Math.min(3, Math.round(win.stars)));
  if (stars === 0) return [];
  const land = clock.reduced ? 0 : clock.landAfter;
  const out: Cue[] = [];
  /* The turn's one note, as the count passes your line (#537). */
  if (clock.crossAt != null) out.push({ sound: "line", atMs: clock.reduced ? 0 : clock.crossAt, slot: "line" });
  for (let k = 0; k < stars; k++) {
    out.push({ sound: `star-${k + 1}` as SoundId, atMs: land + k * clock.starStep + STAR_HIT_MS, slot: `star-${k + 1}` });
  }
  const done = land + (stars - 1) * clock.starStep + clock.starMs;
  if (stars === 3) out.push({ sound: "three", atMs: done, slot: "three" });
  const top = topMoment(win);
  if (top) out.push({ sound: top, atMs: done + (stars === 3 ? PAYOUT_LEAD_MS : 0), slot: "top" });
  return out;
}

/** The shortest gap between two of a count's ticks. */
export const TICK_GAP_MS = 75;

/**
 * A count's ticks: one as the shown number passes a step, on CountUp's
 * ease-out (1 - (1 - t)^3), the last as it lands, at least 75 ms apart
 * (so at most `durationMs / 75` of them, and never more than `max`). A
 * step that would come inside 75 ms of the last tick, or of the landing,
 * stays silent. None for a count that does not climb.
 */
export function countTicks(from: number, to: number, durationMs: number, max = 12): Cue[] {
  const span = Math.floor(to) - Math.ceil(from);
  if (!(to > from) || span < 0) return [];
  const n = Math.max(1, Math.min(max, span + 1));
  const times: number[] = [];
  for (let k = 1; k <= n; k++) times.push(Math.round((1 - Math.cbrt(1 - k / n)) * durationMs));
  const landing = times[times.length - 1];
  const kept: number[] = [];
  for (const t of times.slice(0, -1)) {
    const prev = kept.length ? kept[kept.length - 1] : -Infinity;
    if (t - prev >= TICK_GAP_MS && landing - t >= TICK_GAP_MS) kept.push(t);
  }
  kept.push(landing);
  return kept.map((atMs, i) => ({ sound: "tick", atMs, slot: `tick-${i + 1}`, step: i }));
}

/**
 * Whether XP today's count is owed its ticks: only a number that went
 * up since this phone last heard it today. Opening You is not a win;
 * coming back to it with ten more XP is.
 */
export function xpTicksOwed(today: number, day: string, heard: { day: string; xp: number } | null): boolean {
  if (!(today > 0)) return false;
  if (!heard || heard.day !== day) return true;
  return today > heard.xp;
}

/** A Hostile round is won when the claim held: "Held the claim" at the Strong band (70, `STRONG_AT`). */
export const HOSTILE_WIN_AT = 70;
export function hostileWon(held: number | null | undefined): boolean {
  return typeof held === "number" && held >= HOSTILE_WIN_AT;
}

/* ------------------------------------------------------------------ */
/* Variation: so the hundredth star is not a recording                 */
/* ------------------------------------------------------------------ */

/**
 * One glance's variation. Every cue in a glance shares one transposition
 * (`cents`, `air` included through its buffer source's detune) and one
 * upper-partial balance (`bright`); each sound gets its own small gain
 * (`db`). Timing never varies.
 *
 * The limits were set by ear, through the master (scripts/sound-audition.mjs,
 * the corners): at the plan's 0.2 dB a sound and 8% balance, star 3 at its
 * quietest played 0.1 dB under star 2 at its loudest, and on a phone the
 * line came within 0.4 dB of star 1. Six cents alone move star 3 by a
 * quarter of a dB, because its pings beat against its own partials. The
 * transposition is the variation an ear can hear, so it keeps its 6 cents;
 * the gain and the balance, which mostly move loudness, are halved. The
 * corners now hold star 3 0.3 dB over star 2, star 2 1.3 over star 1, and
 * the line 2.0 under star 1 (0.8 on a phone).
 */
export type Variation = {
  /** Cents, one for the whole glance: within +-6. */
  cents: number;
  /** dB for each sound: within +-0.1. */
  db: (id: SoundId) => number;
  /** The upper partials' balance, one for the glance: within +-0.04. */
  bright: number;
};

export const VARIATION_LIMITS = { cents: 6, db: 0.1, bright: 0.04 } as const;

/** No variation: what the audition renders by default and what a test expects. */
export const NO_VARIATION: Variation = { cents: 0, db: () => 0, bright: 0 };

/**
 * Draw one glance's variation from `rand` (uniform on [0, 1)): a fixed
 * seed gives the same draw every time. Pure; the player draws one per
 * glance and applies it with `varyRecipe`.
 */
export function drawVariation(rand: () => number = Math.random): Variation {
  const span = (limit: number) => Math.round((rand() * 2 - 1) * limit * 1000) / 1000;
  const cents = span(VARIATION_LIMITS.cents);
  const bright = span(VARIATION_LIMITS.bright);
  const table = new Map<SoundId, number>(SOUND_IDS.map((id) => [id, span(VARIATION_LIMITS.db)]));
  return { cents, bright, db: (id) => table.get(id) ?? 0 };
}

/**
 * A recipe as this glance plays it: every note transposed by the glance's
 * cents, the sound's gain moved by its dB, the upper partials' balance
 * set, and each layer told the cents for its detune. The notes' times are
 * untouched. Out-of-range values are held at the limits.
 */
export function varyRecipe(r: Recipe, id: SoundId, v: Variation): Recipe {
  const clamp = (x: number, limit: number) => Math.max(-limit, Math.min(limit, Number.isFinite(x) ? x : 0));
  const cents = clamp(v.cents, VARIATION_LIMITS.cents);
  const db = clamp(v.db(id), VARIATION_LIMITS.db);
  const bright = clamp(v.bright, VARIATION_LIMITS.bright);
  const ratio = Math.pow(2, cents / 1200);
  return {
    ...r,
    gain: r.gain * Math.pow(10, db / 20),
    notes: r.notes.map((n) => ({ ...n, freq: n.freq * ratio })),
    ...(r.layers && cents ? { layers: r.layers.map((l) => ({ ...l, cents })) } : {}),
    ...(bright ? { bright } : {}),
  };
}
