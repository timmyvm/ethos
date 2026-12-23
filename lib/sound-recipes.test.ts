import { describe, expect, it } from "vitest";
import { readFileSync } from "node:fs";
import { DEFAULT_PREFS } from "./prefs";
import { CueRunner } from "./sound";
import {
  COIN_PINGS,
  COIN_STEP_MS,
  LOUDNESS_TARGET,
  NO_VARIATION,
  PAYOUT_LEAD_MS,
  PITCH,
  RECIPES,
  SAMPLE_SHAPE,
  SOUND_HITS,
  SOUND_IDS,
  SOUND_TIER,
  STAR_HIT_MS,
  STREAK_LAND_S,
  STREAK_SOUND,
  TICK_GAP_MS,
  VARIATION_LIMITS,
  VOICES,
  coinCues,
  countTicks,
  drawVariation,
  glanceCues,
  hitsMs,
  hostileWon,
  landMs,
  lastLandMs,
  proofLeads,
  recipe,
  recipeLength,
  seeded,
  streakTier,
  tickRecipe,
  topMoment,
  varyRecipe,
  withProof,
  xpTicksOwed,
  type GlanceClock,
  type GlanceWin,
  type Recipe,
  type SoundId,
  type StreakTier,
  type Variation,
} from "./sound-recipes";
import { repSource } from "./test-stubs/rep-source";

/**
 * The sound of winning (#505, the YAY wave), read as a score: nobody
 * building Ethos can hear a phone from here, so what makes the kit
 * musical and honest has to be true on paper. One key, instrument voices,
 * rising figures, the phone's band, bigger wins louder, coins only where
 * coins are credited, a beat for every hit, and nothing for a take that
 * won nothing. `scripts/sound-audition.mjs` checks the same kit by ear:
 * rendered through the real master and measured.
 */

const ALL = Object.keys(RECIPES) as Exclude<SoundId, "tick">[];

/** Where a pitch sits in the octave, 0 to 11 from C, by the nearest semitone. */
const pitchClass = (f: number) => (((Math.round(12 * Math.log2(f / 440)) + 9) % 12) + 12) % 12;
/** D major: D E F# G A B C#. */
const D_MAJOR = new Set([2, 4, 6, 7, 9, 11, 1]);
const cents = (a: number, b: number) => Math.abs(1200 * Math.log2(a / b));

const loudest = (r: Recipe) => r.notes.reduce((a, n) => (n.peak > a.peak ? n : a));

/**
 * A sound's loudness on paper: the loudest 400 ms of its notes, each
 * partial gain-weighted by the recipe and the note, weighted for the ear
 * (K-weighting's lift over 1 to 2.5 kHz) and for the master's shelf (down
 * over 4 to 8 kHz), each decaying as the player decays it. It leaves out
 * the room and the hiss, so it reads a little low; against the measured
 * ladder it tracks within about 2 dB, and it moves the way a render
 * moves when a gain, a pitch or a partial's balance moves.
 */
function weight(f: number): number {
  const up = f > 1000 ? Math.min(4, (4 * Math.log2(f / 1000)) / Math.log2(2.5)) : 0;
  const down = f > 4000 ? -Math.min(4, 4 * Math.log2(f / 4000)) : 0;
  return Math.pow(10, (up + down) / 20);
}
function paperLoudness(r: Recipe): number {
  const lift = 1 + (r.bright ?? 0);
  const partials = r.notes.flatMap((n) =>
    VOICES[n.voice].map((p) => ({
      top: n.at + n.attack,
      amp: r.gain * n.peak * p.gain * (p.ratio > 1 ? lift : 1) * weight(n.freq * p.ratio),
      rate: (4 * Math.LN10) / Math.max(0.012, n.decay * p.decay),
    }))
  );
  let best = 0;
  for (let t0 = 0; t0 < 1.6; t0 += 0.01) {
    let e = 0;
    for (const p of partials) {
      const from = Math.max(t0, p.top);
      const to = t0 + 0.4;
      if (to <= from) continue;
      e += (p.amp * p.amp * (Math.exp(-2 * p.rate * (from - p.top)) - Math.exp(-2 * p.rate * (to - p.top)))) / (2 * p.rate);
    }
    best = Math.max(best, e);
  }
  return 10 * Math.log10(best / 0.4);
}

describe("the kit is musical by construction", () => {
  it("plays every note in D major, the streak chime's key, so any two sounds that overlap agree", () => {
    for (const id of ALL) {
      for (const n of RECIPES[id].notes) expect(D_MAJOR.has(pitchClass(n.freq)), `${id} ${n.freq}Hz`).toBe(true);
    }
    for (let step = 0; step < 6; step++) expect(D_MAJOR.has(pitchClass(tickRecipe(step).notes[0].freq))).toBe(true);
  });

  it("keeps every fundamental in the band a phone speaker can say (290 to 3,000 Hz); a sampled layer is exempt", () => {
    for (const id of ALL) {
      for (const n of RECIPES[id].notes) {
        expect(n.freq, id).toBeGreaterThanOrEqual(290);
        expect(n.freq, id).toBeLessThanOrEqual(3000);
      }
    }
  });

  it("never falls: no glide goes down, and every sound's loudest note is at or above its first onset's lowest", () => {
    for (const id of ALL) {
      const r = RECIPES[id];
      for (const n of r.notes) expect(n.glide ?? 1, id).toBeGreaterThanOrEqual(1);
      const first = Math.min(...r.notes.map((n) => n.at));
      const floor = Math.min(...r.notes.filter((n) => n.at === first).map((n) => n.freq));
      expect(loudest(r).freq, id).toBeGreaterThanOrEqual(floor);
    }
  });

  it("strikes rather than switches: every note attacks inside 40 ms (best's reversed swell aside), and every sound is over inside 2.6 s", () => {
    for (const id of ALL) {
      const r = RECIPES[id];
      for (const n of r.notes) {
        expect(n.attack, id).toBeGreaterThan(0);
        if (n.env !== "reverse") expect(n.attack, id).toBeLessThanOrEqual(0.04);
        expect(n.decay, id).toBeGreaterThan(0);
      }
      expect(recipeLength(r), id).toBeLessThanOrEqual(2.6);
    }
  });

  it("swells only once: best's reversed bell, the beat before its strike, cut by the time the strike lands", () => {
    for (const id of ALL) {
      const reversed = RECIPES[id].notes.filter((n) => n.env === "reverse");
      if (id !== "best") expect(reversed, id).toEqual([]);
    }
    const [swell] = RECIPES.best.notes.filter((n) => n.env === "reverse");
    expect(swell.attack).toBeCloseTo(0.245, 6);
    expect(swell.at + swell.attack + swell.decay).toBeLessThanOrEqual(SOUND_HITS.best.land + 1e-9);
    expect(SOUND_HITS.best.land - (swell.at + swell.attack)).toBeCloseTo(0.015, 6);
  });

  it("builds every voice from partials whose higher members die first, as a struck bar or a bell does", () => {
    for (const [name, partials] of Object.entries(VOICES)) {
      expect(partials[0].ratio, name).toBe(1);
      for (const p of partials.slice(1)) if (p.ratio > 1) expect(p.decay, name).toBeLessThanOrEqual(1);
    }
    expect(VOICES.strike).toEqual([{ ratio: 1, gain: 1, wave: "sine", decay: 1 }]);
  });

  it("draws from one fixed seed, the same way every time", () => {
    const a = seeded(9);
    const b = seeded(9);
    expect([a(), a(), a()]).toEqual([b(), b(), b()]);
    const v = drawVariation(seeded(571));
    const w = drawVariation(seeded(571));
    expect([v.cents, v.bright, v.db("star-1"), v.db("boss")]).toEqual([w.cents, w.bright, w.db("star-1"), w.db("boss")]);
  });

  it("lists every sound once, and gives each a tier and a target", () => {
    expect(new Set(SOUND_IDS).size).toBe(SOUND_IDS.length);
    expect([...SOUND_IDS].sort()).toEqual([...ALL, "tick"].sort());
    expect(SOUND_IDS).toHaveLength(23);
    for (const id of SOUND_IDS) {
      expect(SOUND_TIER[id], id).toBeDefined();
      /* Under the glance's ceiling (scripts/sound-audition.mjs GLANCE_MAX, -8.5 since Timothy's 14 Dec read). */
      expect(LOUDNESS_TARGET[id], id).toBeLessThan(-8.5);
    }
  });
});

describe("coins sound only where coins are credited (honesty)", () => {
  it("keeps the coin voice in `coin` and `comeback` and nowhere else: no payout, no coins under a star, a round, a lesson, a boss or a streak", () => {
    for (const id of SOUND_IDS) {
      const coin = recipe(id).notes.some((n) => n.voice === "coin");
      expect(coin, id).toBe(id === "coin" || id === "comeback");
    }
    expect(SOUND_IDS).not.toContain("payout");
  });

  it("pings once a coin: one for `coin`, three identical pings 120 ms apart for `comeback`", () => {
    const loud = (r: Recipe) => r.notes.filter((n) => n.voice === "coin" && n.freq === PITCH.D7);
    expect(loud(RECIPES.coin)).toHaveLength(COIN_PINGS.coin!);
    const three = loud(RECIPES.comeback);
    expect(three).toHaveLength(COIN_PINGS.comeback!);
    expect(three.map((n) => Math.round(n.at * 1000))).toEqual([42, 162, 282]);
    expect(new Set(three.map((n) => n.peak)).size).toBe(1);
  });

  it("lays n pings for the n coins the ledger credited, the comeback's sound for three", () => {
    const pings = (cues: ReturnType<typeof coinCues>) => cues.reduce((a, c) => a + (COIN_PINGS[c.sound] ?? 0), 0);
    for (let n = 0; n <= 12; n++) expect(pings(coinCues(n, 1000)), `+${n}`).toBe(n);
    expect(coinCues(0, 1000)).toEqual([]);
    expect(coinCues(-2, 1000)).toEqual([]);
    expect(coinCues(1, 2410)).toEqual([{ sound: "coin", atMs: 2410, slot: "coin-1" }]);
    expect(coinCues(3, 1320)).toEqual([{ sound: "comeback", atMs: 1320, slot: "coins" }]);
    /* The header counts +1, +2, ... on each ping: 120 ms apart, whichever sound carries them. */
    const times = (n: number) => coinCues(n, 1000).flatMap(hitsMs);
    expect(times(3)).toEqual([1042, 1162, 1282]);
    expect(times(5)).toEqual([1042, 1162, 1282, 1402, 1522]);
    for (const n of [2, 3, 5]) {
      const t = times(n);
      for (let i = 1; i < t.length; i++) expect(t[i] - t[i - 1]).toBe(COIN_STEP_MS);
    }
  });
});

describe("scaled to how big the win is", () => {
  it("climbs the D major triad a star at a time: D, F#, A", () => {
    expect(loudest(RECIPES["star-1"]).freq).toBe(PITCH.D5);
    expect(loudest(RECIPES["star-2"]).freq).toBe(PITCH["F#5"]);
    expect(loudest(RECIPES["star-3"]).freq).toBe(PITCH.A5);
  });

  it("makes each star louder than the last, gain-weighted on paper and on the measured ladder, the line under all of them", () => {
    const p = (id: SoundId) => paperLoudness(recipe(id));
    expect(p("line")).toBeLessThan(p("star-1"));
    expect(p("star-1")).toBeLessThan(p("star-2"));
    expect(p("star-2")).toBeLessThan(p("star-3"));
    const t = LOUDNESS_TARGET;
    expect(t["star-2"] - t["star-1"]).toBeGreaterThanOrEqual(1.0);
    expect(t["star-3"] - t["star-2"]).toBeGreaterThanOrEqual(1.0);
    expect(t["star-1"] - t.line).toBeGreaterThanOrEqual(2.5);
  });

  /* Within 3.5 dB since the ladder went up (Timothy, 14 Dec: "very very quiet"): the master's
     limiter now holds the top of it, which paper knows nothing of, so the loudest sounds read up
     to about 3 dB hot on paper and the quiet ones about 3 dB cool (the limiter's make-up gain).
     The audition holds every render to 0.5 dB. */
  it("tracks the measured ladder on paper, within 3.5 dB, so a recipe edited without a render cannot drift far unseen", () => {
    for (const id of SOUND_IDS) {
      if (recipe(id).layers) continue; // a layer's loudness is the sample's: the audition measures it
      expect(Math.abs(paperLoudness(recipe(id)) - LOUDNESS_TARGET[id]), id).toBeLessThan(3.5);
    }
  });

  it("puts every big or huge top moment over three stars, and the huge tier over the big", () => {
    const t = LOUDNESS_TARGET;
    for (const id of ["best", "lesson", "level", "boss", "mastered"] as const) expect(t[id], id).toBeGreaterThan(t.three);
    expect(Math.min(t.boss, t.mastered)).toBeGreaterThan(Math.max(t.best, t.lesson, t.level));
    expect(Math.min(t["streak-milestone"], t["streak-century"], t["streak-year"])).toBeGreaterThan(Math.max(t.streak, t["streak-best"]));
    expect(t["streak-milestone"]).toBeLessThan(t["streak-century"]);
    expect(t["streak-century"]).toBeLessThan(t["streak-year"]);
  });

  it("keeps the pact small: under every earned big or huge sound but the third star, which only ever arrives in a cluster", () => {
    for (const id of SOUND_IDS) {
      if ((SOUND_TIER[id] === "big" || SOUND_TIER[id] === "huge") && id !== "star-3") expect(LOUDNESS_TARGET.pact, id).toBeLessThan(LOUDNESS_TARGET[id]);
    }
    const voices = new Set(RECIPES.pact.notes.map((n) => n.voice));
    expect(voices.has("brass")).toBe(false);
    expect(new Set(RECIPES.pact.notes.map((n) => n.at))).toEqual(new Set([0]));
  });

  it("gives one star a warm, small sound: a mallet, a bell and the strike a phone can play, no noise, under a second", () => {
    const r = RECIPES["star-1"];
    expect(new Set(r.notes.map((n) => n.voice))).toEqual(new Set(["mallet", "bell", "strike"]));
    expect(r.hiss).toEqual([]);
    expect(recipeLength(r)).toBeLessThan(1);
    const strike = r.notes.find((n) => n.voice === "strike")!;
    expect(strike.freq).toBe(PITCH.D7);
    expect(RECIPES["star-2"].notes.find((n) => n.voice === "strike")!.freq).toBe(PITCH["F#7"]);
  });

  it("resolves three stars on a D major chord with no coin in it, short enough to clear the top moment", () => {
    const r = RECIPES.three;
    const chord = r.notes.filter((n) => n.voice === "brass" && n.at === 0).map((n) => pitchClass(n.freq));
    expect(new Set(chord)).toEqual(new Set([2, 6, 9]));
    expect(r.notes.some((n) => n.voice === "coin")).toBe(false);
    expect(recipeLength(r)).toBeLessThan(0.6);
    for (const n of r.notes.filter((n) => n.voice === "brass")) expect(n.at + n.attack + n.decay).toBeLessThan(PAYOUT_LEAD_MS / 1000);
  });

  it("finishes a lesson with a fanfare: two pickups on the fifth below, then the chord", () => {
    const r = RECIPES.lesson;
    const brass = r.notes.filter((n) => n.voice === "brass");
    expect(brass[0].freq).toBe(PITCH.A4);
    expect(brass[1].freq).toBe(PITCH.A4);
    const landing = brass.filter((n) => n.at === brass[2].at).map((n) => pitchClass(n.freq));
    expect(new Set(landing)).toEqual(new Set([2, 6, 9]));
  });

  it("lands the week's boss on a plagal cadence, and holds it longer than a lesson", () => {
    const brass = RECIPES.boss.notes.filter((n) => n.voice === "brass");
    const first = new Set(brass.filter((n) => n.at === 0).map((n) => pitchClass(n.freq)));
    expect(first).toEqual(new Set([7, 11, 2])); // G major
    const home = new Set(brass.filter((n) => n.at > 0).map((n) => pitchClass(n.freq)));
    expect(home).toEqual(new Set([2, 6, 9])); // D major
    expect(recipeLength(RECIPES.boss)).toBeGreaterThan(recipeLength(RECIPES.lesson));
  });

  it("masters on a suspended chord that resolves, its own motif, not the level's arpeggio", () => {
    const open = RECIPES.mastered.notes.filter((n) => n.at === 0).map((n) => pitchClass(n.freq));
    expect(new Set(open)).toEqual(new Set([2, 7, 9])); // D G A: the fourth suspended
    const resolve = RECIPES.mastered.notes.find((n) => n.at > 0)!;
    expect(pitchClass(resolve.freq)).toBe(6); // G falls a semitone to F#: the suspension resolving
    expect(Math.round(resolve.at * 1000)).toBe(160);
  });

  it("lights the streak's flame with noise before the chime, clicks the odometer as it lands, and changes shape from 7 up", () => {
    for (const tier of ["daily", "best", "milestone", "century", "year"] as const) {
      const r = RECIPES[STREAK_SOUND[tier] as Exclude<SoundId, "tick">];
      expect(r.hiss[0].at, tier).toBe(0);
      expect(r.hiss[0].to, tier).toBeGreaterThan(r.hiss[0].from);
      expect(r.notes.filter((n) => n.voice === "tick"), tier).toHaveLength(2);
      const run = r.notes.filter((n) => n.voice === "mallet");
      expect(run, tier).toHaveLength(tier === "daily" || tier === "best" ? 4 : 7);
    }
    expect(RECIPES["streak-year"].notes.some((n) => n.voice === "brass")).toBe(true);
    expect(RECIPES["streak-milestone"].notes.some((n) => n.voice === "brass")).toBe(false);
  });

  it("ticks light: XP's tick is the quietest, shortest sound, a little higher each step", () => {
    const t = tickRecipe(0);
    expect(recipeLength(t)).toBeLessThan(0.05);
    for (const id of ALL) {
      expect(LOUDNESS_TARGET.tick, id).toBeLessThan(LOUDNESS_TARGET[id]);
      expect(paperLoudness(t), id).toBeLessThan(paperLoudness(RECIPES[id]));
    }
    expect(tickRecipe(3).notes[0].freq).toBeGreaterThan(tickRecipe(0).notes[0].freq);
    expect(tickRecipe(40).notes[0].freq).toBe(tickRecipe(5).notes[0].freq);
  });
});

/*
 * One motif per family (plan.md, feel #8): a sound you know means one
 * thing. A family is the streak's five tiers, the coins, or any other
 * single sound; the stars are a family of their own and are left out.
 * A motif is the first three onsets, each the set of pitch classes that
 * start together (15 ms), a leading hiss counting as an onset of its own.
 */
type Onset = { at: number; pcs: string };
function motif(r: Recipe): Onset[] {
  const events: { at: number; pc: string }[] = r.notes.map((n) => ({ at: n.at, pc: String(pitchClass(n.freq)) }));
  const firstNote = Math.min(...r.notes.map((n) => n.at));
  const lead = r.hiss.filter((h) => h.at < firstNote - 0.015);
  if (lead.length) events.push({ at: Math.min(...lead.map((h) => h.at)), pc: "noise" });
  events.sort((a, b) => a.at - b.at);
  const onsets: { at: number; pcs: Set<string> }[] = [];
  for (const e of events) {
    const last = onsets[onsets.length - 1];
    if (last && e.at - last.at <= 0.015) last.pcs.add(e.pc);
    else onsets.push({ at: e.at, pcs: new Set([e.pc]) });
  }
  return onsets.slice(0, 3).map((o) => ({ at: o.at, pcs: [...o.pcs].sort().join(",") }));
}
const family = (id: SoundId) => (id.startsWith("streak") ? "streak" : id === "coin" || id === "comeback" ? "coin" : id);
function sameMotif(a: Onset[], b: Onset[]): boolean {
  if (a.length !== b.length) return false;
  if (a.some((o, i) => o.pcs !== b[i].pcs)) return false;
  for (let i = 1; i < a.length; i++) {
    const sa = a[i].at - a[i - 1].at;
    const sb = b[i].at - b[i - 1].at;
    if (Math.abs(sa - sb) > 0.3 * Math.max(sa, sb)) return false;
  }
  return true;
}

describe("one motif per family", () => {
  const ids = SOUND_IDS.filter((id) => !id.startsWith("star-"));

  it("gives no two sounds from different families the same opening: pitch classes in order, steps within 30%", () => {
    const clashes: string[] = [];
    for (let i = 0; i < ids.length; i++) {
      for (let j = i + 1; j < ids.length; j++) {
        if (family(ids[i]) === family(ids[j])) continue;
        if (sameMotif(motif(recipe(ids[i])), motif(recipe(ids[j])))) clashes.push(`${ids[i]} ~ ${ids[j]}`);
      }
    }
    expect(clashes).toEqual([]);
  });

  it("catches the clashes it was written for", () => {
    /* `rise` (A5 to D6, 75 ms) was round's opening (100 ms); the streak's chime against level's arpeggio passes on its hiss. */
    const rise: Recipe = { gain: 1, wet: 0, hiss: [], notes: [{ voice: "glass", freq: PITCH.A5, at: 0, peak: 0.3, decay: 0.5, attack: 0.006 }, { voice: "glass", freq: PITCH.D6, at: 0.075, peak: 0.3, decay: 0.5, attack: 0.006 }, { voice: "glass", freq: PITCH.A6, at: 0.15, peak: 0.1, decay: 0.2, attack: 0.006 }] };
    expect(sameMotif(motif(rise), motif(RECIPES.round))).toBe(true);
    expect(motif(RECIPES.streak)[0].pcs).toBe("noise");
    expect(sameMotif(motif(RECIPES.streak), motif(RECIPES.level))).toBe(false);
  });
});

describe("a layer brightens the huge tier, in phase with nothing", () => {
  it("lays `air` on the huge landings only, 10 ms before each land, under the notes", () => {
    for (const id of SOUND_IDS) {
      const layers = recipe(id).layers ?? [];
      if (["boss", "mastered", "streak-century", "streak-year"].includes(id)) {
        expect(layers, id).toHaveLength(1);
        expect(SOUND_TIER[id], id).toBe("huge");
        expect(layers[0].sample).toBe("air");
        expect(SOUND_HITS[id].land - layers[0].at, id).toBeCloseTo(0.01, 6);
        expect(layers[0].gainDb, id).toBeLessThanOrEqual(-5);
      } else expect(layers, id).toEqual([]);
    }
    expect(recipeLength(RECIPES.mastered)).toBeGreaterThanOrEqual(RECIPES.mastered.layers![0].at + SAMPLE_SHAPE.air.seconds);
  });

  /*
   * The phase finding (plan.md section 1): a sample and an oscillator on
   * the same pitch sum at a phase that moves with the cue's start time,
   * so the first `air` swung mastered by 2.3 dB. Every tone in a layer
   * stays 25 cents from every partial still sounding within 50 ms of the
   * layer (its pings ring through its first 95 ms). A partial sounds for
   * its own share of its note's decay: the milestone run's F#6 has a
   * fourth harmonic on F#8, gone 70 ms before the century's `air`.
   */
  it("keeps every tone in a layer 25 cents from every partial sounding within 50 ms of it", () => {
    const near: string[] = [];
    for (const id of SOUND_IDS) {
      const r = recipe(id);
      for (const l of r.layers ?? []) {
        const from = l.at - 0.05;
        const to = l.at + 0.095 + 0.05;
        for (const n of r.notes) {
          for (const p of VOICES[n.voice]) {
            /* A partial sounds from its note's onset until it has decayed away, on its own share of the decay. */
            if (n.at > to || n.at + n.attack + Math.max(0.012, n.decay * p.decay) < from) continue;
            const f = n.freq * p.ratio * Math.pow(2, (p.detune ?? 0) / 1200);
            for (const tone of SAMPLE_SHAPE[l.sample].tones) if (cents(tone, f) < 25) near.push(`${id}: ${tone.toFixed(0)} Hz against ${f.toFixed(0)} Hz`);
          }
        }
      }
    }
    expect(near).toEqual([]);
  });

  it("would have caught the first `air`, whose pings sat on D7, F#7, A7 and D8", () => {
    const first = [PITCH.D7, PITCH["F#7"], PITCH.A6 * 2, PITCH.D7 * 2];
    const glassD7 = VOICES.glass.map((p) => PITCH.D7 * p.ratio);
    expect(first.some((tone) => glassD7.some((f) => cents(tone, f) < 25))).toBe(true);
  });
});

describe("every hit has a frame (SOUND_HITS)", () => {
  it("puts every beat on a note's onset, ascending, at least 80 ms apart, the land among them", () => {
    for (const id of SOUND_IDS) {
      const { hits, land } = SOUND_HITS[id];
      const onsets = recipe(id).notes.filter((n) => n.env !== "reverse").map((n) => n.at);
      for (const h of hits) expect(onsets.some((o) => Math.abs(o - h) <= 0.005), `${id} ${h}`).toBe(true);
      for (let i = 1; i < hits.length; i++) expect(hits[i] - hits[i - 1], id).toBeGreaterThanOrEqual(0.08 - 1e-9);
      expect(hits.some((h) => Math.abs(h - land) < 1e-9), id).toBe(true);
    }
  });

  it("lands each sound where the choreography put it", () => {
    const land: Record<SoundId, number> = {
      "star-1": 0, "star-2": 0, "star-3": 0, line: 0, three: 0, round: 0.1, record: 0, best: 0.26, lesson: 0.22, level: 0.24,
      boss: 0.24, mastered: 0.255, coin: 0.042, comeback: 0.282, ding: 0, close: 0.06, pact: 0, streak: 0.38, "streak-best": 0.38,
      "streak-milestone": 0.45, "streak-century": 0.45, "streak-year": 0.45, tick: 0,
    };
    for (const id of SOUND_IDS) expect(SOUND_HITS[id].land, id).toBeCloseTo(land[id], 6);
  });

  it("lands every streak tier at 0.38 or 0.45 s, where the count rolls", () => {
    for (const tier of ["daily", "best", "milestone", "century", "year"] as const) {
      const at = SOUND_HITS[STREAK_SOUND[tier]].land;
      expect(at, tier).toBeCloseTo(tier === "daily" || tier === "best" ? STREAK_LAND_S.daily : STREAK_LAND_S.milestone, 9);
      expect([0.38, 0.45].some((s) => Math.abs(s - at) < 1e-9), tier).toBe(true);
    }
  });

  it("gives a cue's land and beats on the moment's clock, and the last land of a glance", () => {
    expect(landMs({ sound: "best", atMs: 1890, slot: "top" })).toBe(2150);
    expect(hitsMs({ sound: "level", atMs: 1000, slot: "top" })).toEqual([1000, 1080, 1160, 1240]);
    const cues = glanceCues({ stars: 3, lessonDone: true }, { landAfter: 900, starStep: 120, starMs: 300, reduced: false });
    expect(lastLandMs(cues)).toBe(1440 + 450 + 220);
    expect(lastLandMs(glanceCues({ stars: 1 }, { landAfter: 900, starStep: 120, starMs: 300, reduced: false }))).toBe(1010);
    expect(lastLandMs([])).toBeNull();
  });
});

describe("the streak's tiers, on fixed public days", () => {
  it("names each day's tier: 7, 14, 30 a milestone; 50, 100, 200 a century; 365 and each year after; a best run otherwise; the daily chime", () => {
    const tier = (to: number, best = false) => streakTier(to, { best });
    expect([1, 2, 6, 8, 13, 29, 31, 49, 99, 300, 364, 366].map((d) => tier(d))).toEqual(Array(12).fill("daily"));
    expect([7, 14, 30].map((d) => tier(d))).toEqual(["milestone", "milestone", "milestone"]);
    expect([50, 100, 200].map((d) => tier(d))).toEqual(["century", "century", "century"]);
    expect([365, 730, 1095].map((d) => tier(d))).toEqual(["year", "year", "year"]);
    expect(tier(13, true)).toBe("best");
    /* A milestone outranks a best run on the same day. */
    expect(tier(7, true)).toBe("milestone");
    expect(tier(100, true)).toBe("century");
    expect(tier(365, true)).toBe("year");
    expect(tier(0)).toBe("daily");
  });

  it("never draws a tier: the same day gives the same tier, every time", () => {
    const tiers = new Set<StreakTier>();
    for (let i = 0; i < 50; i++) tiers.add(streakTier(14, { best: false }));
    expect([...tiers]).toEqual(["milestone"]);
  });
});

const CLOCK: GlanceClock = { landAfter: 900, starStep: 120, starMs: 300, reduced: false };

describe("which moment plays which sound (the glance)", () => {
  it("plays nothing for a take with no star, whatever else it was: no sound says it won", () => {
    expect(glanceCues({ stars: 0 }, CLOCK)).toEqual([]);
    expect(glanceCues({ stars: 0, boss: true, best: true, mastered: true, comeback: true }, { ...CLOCK, crossAt: 400 })).toEqual([]);
    expect(topMoment({ stars: 0, lessonDone: true })).toBeNull();
    expect(topMoment({ stars: 0, comeback: true })).toBeNull();
  });

  it("dings as each star's stamp hits, 120 ms apart, 110 ms into its landing", () => {
    expect(STAR_HIT_MS).toBe(110);
    expect(glanceCues({ stars: 1 }, CLOCK)).toEqual([{ sound: "star-1", atMs: 1010, slot: "star-1" }]);
    expect(glanceCues({ stars: 2 }, CLOCK).map((c) => [c.sound, c.atMs])).toEqual([
      ["star-1", 1010],
      ["star-2", 1130],
    ]);
  });

  it("resolves on `three` once the third star has landed, never a payout", () => {
    const cues = glanceCues({ stars: 3 }, CLOCK);
    expect(cues.map((c) => c.sound)).toEqual(["star-1", "star-2", "star-3", "three"]);
    expect(cues[3]).toEqual({ sound: "three", atMs: 900 + 2 * 120 + 300, slot: "three" });
  });

  it("follows the stars with the take's biggest moment, 450 ms after `three` when there is one", () => {
    expect(PAYOUT_LEAD_MS).toBe(450);
    expect(glanceCues({ stars: 2, lessonDone: true }, CLOCK).at(-1)).toEqual({ sound: "lesson", atMs: 900 + 120 + 300, slot: "top" });
    const three = glanceCues({ stars: 3, lessonDone: true }, CLOCK);
    expect(three.map((c) => c.sound)).toEqual(["star-1", "star-2", "star-3", "three", "lesson"]);
    expect(three[4].atMs - three[3].atMs).toBe(PAYOUT_LEAD_MS);
    expect(three[4].atMs).toBe(1890);
  });

  it("names one moment, the rarest: boss beaten, mastered or a unit, level, lesson, best, record, the hand won, comeback", () => {
    const order: [Partial<GlanceWin>, SoundId][] = [
      [{ boss: true }, "boss"],
      [{ mastered: true }, "mastered"],
      [{ unit: true }, "mastered"],
      [{ level: true }, "level"],
      [{ lessonDone: true }, "lesson"],
      [{ best: true }, "best"],
      [{ record: true }, "record"],
      [{ roundWon: true }, "round"],
      [{ comeback: true }, "comeback"],
    ];
    /* Each flag wins against every flag below it. */
    for (let i = 0; i < order.length; i++) {
      const win = Object.assign({ stars: 2 }, ...order.slice(i).map(([w]) => w)) as GlanceWin;
      expect(topMoment(win), JSON.stringify(win)).toBe(order[i][1]);
    }
    expect(topMoment({ stars: 2, proof: true, comeback: true })).toBe("round");
    expect(topMoment({ stars: 2, first: true, record: true })).toBe("record");
    expect(topMoment({ stars: 3 })).toBeNull();
    const all = Object.assign({ stars: 2 }, ...order.map(([w]) => w)) as GlanceWin;
    expect(glanceCues(all, CLOCK).filter((c) => c.slot === "top")).toEqual([{ sound: "boss", atMs: 1320, slot: "top" }]);
  });

  it("plays a comeback in the top slot only when nothing rarer owns it", () => {
    expect(glanceCues({ stars: 2, comeback: true }, CLOCK).at(-1)).toEqual({ sound: "comeback", atMs: 1320, slot: "top" });
    const cues = glanceCues({ stars: 2, comeback: true, best: true }, CLOCK);
    expect(cues.some((c) => c.sound === "comeback")).toBe(false);
    /* Its coins come after the glance's last land, from coinCues, when the ledger has credited them. */
    expect(coinCues(3, lastLandMs(cues)! + 300)).toEqual([{ sound: "comeback", atMs: 1320 + 260 + 300, slot: "coins" }]);
  });

  it("keeps every sound under reduced motion, from the first frame: the switch silences, motion does not", () => {
    const cues = glanceCues({ stars: 3, best: true }, { ...CLOCK, reduced: true, crossAt: 429 });
    expect(cues.map((c) => c.sound)).toEqual(["line", "star-1", "star-2", "star-3", "three", "best"]);
    expect(cues.map((c) => c.atMs)).toEqual([0, 110, 230, 350, 540, 990]);
  });
});

describe("XP counting up", () => {
  it("ticks as the shown number passes a step, on the count's ease-out, at least 75 ms apart, the last as it lands", () => {
    const ticks = countTicks(25.4, 31, 300);
    expect(ticks.at(-1)!.atMs).toBe(300);
    expect(ticks.length).toBeLessThanOrEqual(Math.floor(300 / TICK_GAP_MS));
    expect(ticks.map((t) => t.step)).toEqual(ticks.map((_, i) => i));
    for (let i = 1; i < ticks.length; i++) expect(ticks[i].atMs - ticks[i - 1].atMs).toBeGreaterThanOrEqual(TICK_GAP_MS);
    /* Every tick but the landing is a step of the shown number (1 - (1 - t)^3 crossing k/6). */
    const steps = Array.from({ length: 6 }, (_, k) => Math.round((1 - Math.cbrt(1 - (k + 1) / 6)) * 300));
    for (const t of ticks) expect(steps).toContain(t.atMs);
    expect(ticks.length).toBeGreaterThanOrEqual(2);
  });

  it("holds the floor on a long count, and never ticks a count that does not climb", () => {
    const long = countTicks(0, 1000, 600);
    expect(long.length).toBeLessThanOrEqual(Math.min(12, Math.floor(600 / TICK_GAP_MS)));
    for (let i = 1; i < long.length; i++) expect(long[i].atMs - long[i - 1].atMs).toBeGreaterThanOrEqual(TICK_GAP_MS);
    expect(long.at(-1)!.atMs).toBe(600);
    expect(countTicks(10, 10, 300)).toEqual([]);
    expect(countTicks(10, 8, 300)).toEqual([]);
    expect(countTicks(10, 10.5, 300)).toEqual([{ sound: "tick", atMs: 300, slot: "tick-1", step: 0 }]);
    expect(countTicks(10, 11, 300).map((t) => t.atMs)).toEqual([62, 300]);
  });

  it("ticks only XP this phone has not heard yet today: opening You is not a win", () => {
    expect(xpTicksOwed(30, "2026-11-18", null)).toBe(true);
    expect(xpTicksOwed(30, "2026-11-18", { day: "2026-11-18", xp: 30 })).toBe(false);
    expect(xpTicksOwed(40, "2026-11-18", { day: "2026-11-18", xp: 30 })).toBe(true);
    expect(xpTicksOwed(10, "2026-11-19", { day: "2026-11-18", xp: 30 })).toBe(true);
    expect(xpTicksOwed(0, "2026-11-18", null)).toBe(false);
  });
});

/*
 * Variation (plan.md section 4): one transposition and one balance per
 * glance, a small gain per sound, so the hundredth star is not a
 * recording, and never so much that a bigger win plays quieter than a
 * smaller one. The measured ladder plus what each corner moves on paper.
 */
describe("variation never reorders the ladder", () => {
  /** Every corner of the box, and a thousand draws inside it. */
  function variations(): Variation[] {
    const out: Variation[] = [];
    for (const c of [-1, 1]) for (const b of [-1, 1]) for (const d of [-1, 1]) {
      out.push({ cents: c * VARIATION_LIMITS.cents, bright: b * VARIATION_LIMITS.bright, db: () => d * VARIATION_LIMITS.db });
    }
    const rand = seeded(2026);
    for (let i = 0; i < 24; i++) out.push(drawVariation(rand));
    return out;
  }
  const nominal = new Map<SoundId, number>();
  const played = (id: SoundId, v: Variation) => {
    if (!nominal.has(id)) nominal.set(id, paperLoudness(recipe(id)));
    return LOUDNESS_TARGET[id] + paperLoudness(varyRecipe(recipe(id), id, v)) - nominal.get(id)!;
  };
  const range = (ids: SoundId[], vs: Variation[]) => {
    const all = ids.flatMap((id) => vs.map((v) => played(id, v)));
    return { min: Math.min(...all), max: Math.max(...all) };
  };

  it("draws inside its limits: cents within 6, gain within 0.1 dB a sound, balance within 4%", () => {
    const rand = seeded(7);
    for (let i = 0; i < 500; i++) {
      const v = drawVariation(rand);
      expect(Math.abs(v.cents)).toBeLessThanOrEqual(VARIATION_LIMITS.cents);
      expect(Math.abs(v.bright)).toBeLessThanOrEqual(VARIATION_LIMITS.bright);
      for (const id of SOUND_IDS) expect(Math.abs(v.db(id))).toBeLessThanOrEqual(VARIATION_LIMITS.db);
    }
  });

  it("moves pitch, gain and balance only: never a note's time, and the layer follows the transposition", () => {
    const v: Variation = { cents: 6, bright: 0.04, db: () => 0.1 };
    for (const id of SOUND_IDS) {
      const r = recipe(id);
      const w = varyRecipe(r, id, v);
      expect(w.notes.map((n) => n.at), id).toEqual(r.notes.map((n) => n.at));
      expect(w.hiss, id).toEqual(r.hiss);
      expect(w.gain / r.gain).toBeCloseTo(Math.pow(10, 0.1 / 20), 9);
      for (let i = 0; i < r.notes.length; i++) expect(cents(w.notes[i].freq, r.notes[i].freq)).toBeCloseTo(6, 6);
      for (const l of w.layers ?? []) expect(l.cents).toBe(6);
      expect(w.bright).toBe(0.04);
    }
    expect(varyRecipe(RECIPES.boss, "boss", NO_VARIATION)).toEqual(RECIPES.boss);
    const wild: Variation = { cents: 40, bright: 1, db: () => 3 };
    const held = varyRecipe(RECIPES["star-1"], "star-1", wild);
    expect(held.gain / RECIPES["star-1"].gain).toBeCloseTo(Math.pow(10, 0.1 / 20), 9);
    expect(held.bright).toBe(0.04);
  });

  it("plays the quietest of each star louder than the loudest of the star before it, the line under star 1 by 1.9 dB or more", () => {
    const vs = variations();
    const ladder: SoundId[] = ["line", "star-1", "star-2", "star-3"];
    for (let i = 1; i < ladder.length; i++) {
      const lower = range([ladder[i - 1]], vs);
      const upper = range([ladder[i]], vs);
      expect(upper.min, `${ladder[i]} over ${ladder[i - 1]}`).toBeGreaterThan(lower.max);
    }
    /* The gain alone leaves 2.3 dB; the balance lifts the line's glass more than star 1's strike (rendered: 2.0). */
    expect(range(["star-1"], vs).min - range(["line"], vs).max).toBeGreaterThanOrEqual(1.9);
  });

  it("keeps the huge tier over the big, for the glance's tops and for the streak", () => {
    const vs = variations();
    expect(range(["boss", "mastered"], vs).min).toBeGreaterThan(range(["best", "lesson", "level"], vs).max);
    expect(range(["streak-milestone", "streak-century", "streak-year"], vs).min).toBeGreaterThan(range(["streak", "streak-best"], vs).max);
  });
});

describe("Hostile Q&A and the setting", () => {
  it("wins a Hostile round when the claim held at the Strong band (70)", () => {
    expect(hostileWon(70)).toBe(true);
    expect(hostileWon(69)).toBe(false);
    expect(hostileWon(null)).toBe(false);
  });

  it("ships with Sound on", () => {
    expect(DEFAULT_PREFS.sound).toBe(true);
  });
});

/* Say it better's proof token (#509): the hand won, under every bigger moment. */
describe("a swap proved (#509)", () => {
  it("plays the round's hand won, and every rarer moment outranks it", () => {
    expect(topMoment({ stars: 2, proof: true })).toBe("round");
    expect(topMoment({ stars: 2, proof: true, level: true })).toBe("level");
    expect(topMoment({ stars: 2, proof: true, lessonDone: true })).toBe("lesson");
    expect(topMoment({ stars: 2, proof: true, best: true })).toBe("best");
    expect(topMoment({ stars: 2, proof: true, record: true })).toBe("record");
    expect(topMoment({ stars: 2, proof: true, boss: true })).toBe("boss");
    expect(topMoment({ stars: 2, proof: true, unit: true })).toBe("mastered");
    // A take with no star plays nothing, the proof included.
    expect(topMoment({ stars: 0, proof: true })).toBeNull();
  });
  it("is one sound: on three stars the hand won comes in after three's chord, once", () => {
    const cues = glanceCues({ stars: 3, proof: true }, { landAfter: 640, starStep: 120, starMs: 380, reduced: false });
    expect(cues.filter((c) => c.slot === "top")).toEqual([{ sound: "round", atMs: 640 + 240 + 380 + PAYOUT_LEAD_MS, slot: "top" }]);
  });
  it("leads (Demos cheers it) only where its sound is the top one", () => {
    expect(proofLeads({ stars: 2, proof: true })).toBe(true);
    expect(proofLeads({ stars: 2, proof: true, roundWon: true })).toBe(true);
    expect(proofLeads({ stars: 2, proof: true, comeback: true })).toBe(true);
    for (const bigger of [{ level: true }, { lessonDone: true }, { best: true }, { boss: true }, { record: true }, { mastered: true }, { unit: true }]) {
      expect(proofLeads({ stars: 2, proof: true, ...bigger }), JSON.stringify(bigger)).toBe(false);
    }
    expect(proofLeads({ stars: 0, proof: true })).toBe(false);
    expect(proofLeads({ stars: 2 })).toBe(false);
    for (const win of [{ stars: 1, proof: true }, { stars: 3, proof: true, best: true }, { stars: 2, proof: true, level: true }]) {
      if (proofLeads(win)) expect(topMoment(win)).toBe("round");
    }
  });
});

/*
 * The #509 review: a level-up and a best are worked out after the stored
 * row lands, often after the stars. The proof took the top slot from the
 * first frame, so on a slow read its hand won played there, and the
 * level-up that landed a beat later found its slot played (a slot never
 * plays twice): the bigger moment went silent and Demos cheered the
 * smaller one (probe: Pace crossing to 3 with the reads held 2.5 s, the
 * round at 913 ms and no fanfare; without the proof the fanfare at 2476).
 */
describe("a swap proved waits for the take's other rewards (#509 review)", () => {
  const clock = { landAfter: 600, starStep: 120, starMs: 300, reduced: false };
  /* Every cue on a fake clock: which sounds played, in order. */
  function glance(early: Parameters<typeof glanceCues>[0], late: Parameters<typeof glanceCues>[0], lateAt: number) {
    let now = 0;
    const timers: { at: number; fn: () => void; live: boolean }[] = [];
    const played: string[] = [];
    const r = new CueRunner(
      (c, delay) => {
        const t = { at: now + delay, fn: () => void played.push(c.sound), live: true };
        timers.push(t);
        return () => void (t.live = false);
      },
      () => now
    );
    const advance = (to: number) => {
      for (const t of timers.sort((a, b) => a.at - b.at)) if (t.live && t.at <= to) (t.live = false), t.fn();
      now = to;
    };
    r.run(glanceCues(early, clock));
    advance(lateAt);
    r.run(glanceCues(late, clock));
    advance(lateAt + 5000);
    return played;
  }
  const base = { stars: 2, lessonDone: false, best: false, roundWon: false, boss: false };

  it("a level-up read after the stars still plays its fanfare, the proof's hand won never in its place", () => {
    // The stars' moment is at 600 + 120 + 300: the level-up's read lands at 2500.
    const before = withProof({ ...base, level: false }, true, false);
    const after = withProof({ ...base, level: true }, true, true);
    expect(glance(before, after, 2500)).toEqual(["star-1", "star-2", "level"]);
    // What it did: the proof claimed the slot from the first frame.
    expect(glance({ ...base, level: false, proof: true }, { ...base, level: true, proof: true }, 2500)).toEqual(["star-1", "star-2", "round"]);
  });

  it("plays the hand won once the rewards are in and nothing bigger came, at its time or at once if that has passed", () => {
    expect(glance(withProof({ ...base, level: false }, true, true), withProof({ ...base, level: false }, true, true), 100)).toEqual(["star-1", "star-2", "round"]);
    expect(glance(withProof({ ...base, level: false }, true, false), withProof({ ...base, level: false }, true, true), 2500)).toEqual(["star-1", "star-2", "round"]);
    // No proof: nothing claims the slot.
    expect(withProof({ ...base, level: false }, false, true).proof).toBe(false);
  });

  it("is what the glance sounds and Demos cheers: the results pass the gated win to both", () => {
    const page = repSource();
    const results = page.slice(page.indexOf("function Results("));
    expect(results).toMatch(/const win = withProof\(sounds, !!token, rewardsIn\)/);
    expect(results).toMatch(/proofLeads\(\{ \.\.\.win, stars: result\.metrics\.stars \}\)/);
    expect(results).toMatch(/sounds=\{win\}/);
    // The screen says when they are in: after the level-up is worked out, or when its read fails.
    expect(page).toMatch(/setLevelUp\([\s\S]{0,600}?\n\s*\}\n\s*setRewardsIn\(true\);/);
    expect(page).toMatch(/\.catch\(\(\) => \{[\s\S]{0,200}?setRewardsIn\(true\)/);
  });
});
