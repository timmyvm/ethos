import React, {useMemo} from 'react';
import {AbsoluteFill, Img, staticFile, useCurrentFrame} from 'remotion';
import {Captions} from './Captions';
import {lines as splitLines, post, Post} from './data';
import {FONT} from './fonts';
import {Metrics, useMetrics} from './metrics';
import {clamp01, easeInOutCubic, easeOutCubic, lerp} from './motion';
import {Sfx, Sound} from './Sound';
import {CaptionWord, Timeline, timeline} from './timeline';
import {FPS, H, themeOf, TRACK, W} from './tokens';

// h02 on: the tier list (posts.json format "tier"). A rough screen recording of someone making a tier list on a flat
// dark page: five rows A, B, C, D and F in our own report-card colours, a tray of paper cards under the line, and an
// arrow cursor that picks each card up, carries it on a curved, slightly shaky path and drops it into its row on the
// frame its tier word is said. Every move is cued on the take's own word starts (src/vo/h02.json), as the captions
// are. The words on screen come from posts.json (the hook, the tile labels, the typed fixes, the end card and the
// question); this file only places them.
//
// The hook (21 Dec 2026, launch scratch hq02/hookwork/pick.md, Timothy's triple hook): picture, type and voice say one
// thing inside 1.5 s. On frame 0 the mirror tile is mid-rip out of A, held big (1.3x), A's outline lit green, a ghost
// trailing it back toward its slot and the board jolting, under "Mirror practice?" and a DEMOTED rubber stamp; it falls
// one row per stressed syllable ("prac", "mo"), shaking between steps, and is slammed into D on the spoken D, where long
// cracks burst across the tile and leave five on it, D flashes and the stamp turns into "D TIER" (the first orange). Its
// review round 1 (hook review 1, the same day) keeps the frame moving after the payoff: the tile bounces twice as the hand
// presses it home on "tier", the stamp shakes, the type rises out in the silence before "a mirror", A's empty slot
// pulses green until the riddle card fills it, and the hand's sound rings bounce off the mirror on "can't" and "hear".
// Hook review 2: the hang over C shakes harder with D flinching in time, the mirror stays 1.15x in D until the captions,
// its cracks read at phone size, the hand rests on the paper, not the glass, and the type overlaps the first caption.
// The hook's own pose is `hookPose`, keyframed on the take's syllables (TAKE_HOOK); from `hook.until` on the mirror is an
// ordinary card resting in D, and from `hook.hand` the cursor is on its route.
//
// Safe zones (README): type stands in the top zone (y 270 to 530); the board stands x 120 to 900, y 560 to 1192, every
// readable glyph left of x 880 below y 840; the tray (y 1262 to 1438) shows pictures only, and a card's label shows
// only once it has risen above y 1215, so nothing readable is ever below y 1248. A held card never stands still over a
// placed one (review 2): it hovers over an empty part of a row (A's right half, F's right of the briefs) or low.

export type TierProps = {id: string; cover?: boolean; cut?: 'tiktok'};

type P = [number, number];
type Tier = 'A' | 'B' | 'C' | 'D' | 'F';
const TIERS: Tier[] = ['A', 'B', 'C', 'D', 'F'];

/** Our own report-card palette, A green down to F red (no tier-list site's). */
const GRADE: Record<Tier, string> = {A: '#6cc070', B: '#b8d65a', C: '#f3d54e', D: '#f2a046', F: '#e85a4f'};
const PAGE = '#121212'; // the dark theme's --color-ground
const INK = '#f2f2f2'; // the dark theme's --color-ink
const SLOT = '#1f1d1c';
const TRAY_BG = '#1b1a19';
const PAPER = '#f6f3ec';
const HATCH = '#d9d3c6';
const TILE_INK = '#201e1d';
const LETTER_INK = '#1b1a19';
/** Hear it back's between-sentences sage, the dark theme's sage-600 (app/globals.css), legible on the slot. */
const SAGE = '#98aa77';

const ROW_Y: Record<Tier, number> = {A: 560, B: 688, C: 816, D: 944, F: 1072};
const ROW_H = 120;
const BOARD_X0 = 120;
const BOARD_X1 = 900;
const LABEL_W = 100;
const SLOT_X0 = 224;
const TILE_W = 360;
const TILE_H = 104;
const TILE_X = 232;
/** A tile's label: Lexend 700, as big as the widest label allows in the 244 px right of the picture. */
const LABEL_SIZE = 36;
const LABEL_ROOM = TILE_W - 104 - 12;
const CARD = 132;
const NOTE_X = 622;
const NOTE_SIZE = 32;
const NOTE_LH = 36;
/** A typed fix ends by x 880 (README: nothing to read right of it below y 840). */
const NOTE_ROOM = 880 - 622;
const TRAY = {x0: 112, x1: 908, y0: 1262, y1: 1438};
const TRAY_X = [120, 282, 444, 606, 768];
const TRAY_CY = (TRAY.y0 + TRAY.y1) / 2;
/** A label shows only while its card's centre is above this (its glyphs then end above y 1248). */
const LABEL_LINE = 1215;
/** Below y 840 a held tile's label shows only while its last glyph ends by this x (README: nothing to read right of x 880
 * there); it fades over the 6 px past it. */
const RAIL_X = 876;
const WATCH: P = [906, 598];
/** h02's 2.0 s silence after "Finish the sentence.", in take seconds, measured energy to energy at -45 dBFS (launch scratch
 * hq02/r1/gap2.py on the hook's review 2 edit, public/audio/vo/h02.m4a from hq02/r5/take/build_take6.py, the hook read
 * 1.28x: 2.003 s; 1.992 s at -50). */
const TAKE_SILENCE: [number, number] = [30.003, 32.006];
/** The hook's syllables, in take seconds, read off the take's energy in 5 ms windows (launch scratch hq02/r4/wcheck/env.py
 * on build_take6.py's h02.wav, hq02/r5/take/envcmp.txt), since Whisper's word starts drift a frame either way between
 * edits of the same read: `prac` the p's release after its closure (0.29 to 0.35 s), `mo` the stressed vowel of "Demoted"
 * after its soft "de", `D` the D's release after its voice bar and closure (the vowel follows at once), `tier` the t's
 * release, `tierEnd` where "tier" falls under -40 dBFS. */
const TAKE_HOOK = {prac: 0.355, mo: 0.972, D: 1.587, tier: 1.791, tierEnd: 2.096};

type CardId = 'briefs' | 'dial' | 'mirror' | 'hands' | 'pause';
type Card = {id: CardId; tray: number; tier: Tier; tilt: number; dx: number; dy: number; label: string[]; alt?: string[]; picture: string; faceDown?: boolean};
/** Each card lands hand-placed: a fixed tilt and a few px off the grid. */
const PLACE: Record<CardId, {tray: number; tilt: number; dx: number; dy: number; faceDown?: boolean}> = {
  briefs: {tray: 0, tilt: 1.0, dx: 3, dy: -2},
  dial: {tray: 1, tilt: -0.8, dx: -2, dy: 3},
  mirror: {tray: 2, tilt: 0.7, dx: 2, dy: 2},
  hands: {tray: 3, tilt: -1.1, dx: -3, dy: -1},
  pause: {tray: 4, tilt: 0.6, dx: 4, dy: 2, faceDown: true},
};

const slotCenter = (c: Card): P => [TILE_X + TILE_W / 2 + c.dx, ROW_Y[c.tier] + ROW_H / 2 + c.dy];
const rowCenter = (tier: Tier): P => [TILE_X + TILE_W / 2, ROW_Y[tier] + ROW_H / 2];
const trayCenter = (c: Card): P => [TRAY_X[c.tray] + CARD / 2, TRAY_CY];
/** Where the cursor's tip holds a card, from its centre: the middle of a tray card, the picture's corner of a tile. */
const grabOff = (m: number): P => [lerp(-18, -128, m), lerp(12, 30, m)];
const cursorFor = (center: P, m: number): P => [center[0] + grabOff(m)[0], center[1] + grabOff(m)[1]];
/** A card's shape from its height on the page: a square in the tray, the labelled tile once above the line. */
const shapeAt = (cy: number) => clamp01((1330 - cy) / 130);

const easeOutQuad = (x: number) => 1 - (1 - clamp01(x)) ** 2;
const easeInQuad = (x: number) => clamp01(x) ** 2;
const easeInOutSine = (x: number) => -(Math.cos(Math.PI * clamp01(x)) - 1) / 2;

// ---------------------------------------------------------------------------------------------------------------
// The cursor's route: quadratic curves bent to one side (a hand never drags in a straight line), eased in and out.

type Seg = {t0: number; t1: number; a: P; b: P; bend: number; ease: (x: number) => number};

class Route {
  segs: Seg[] = [];
  last: P;
  constructor(readonly start: P) {
    this.last = start;
  }
  go(b: P, t0: number, t1: number, bend = 60, ease: (x: number) => number = easeInOutCubic) {
    const prev = this.segs[this.segs.length - 1];
    if (prev && t0 < prev.t1 - 1e-6) throw new Error(`h02 route: a move at ${t0.toFixed(2)} s starts before the last ends (${prev.t1.toFixed(2)} s)`);
    if (t1 <= t0) throw new Error(`h02 route: an empty move at ${t0.toFixed(2)} s`);
    this.segs.push({t0, t1, a: this.last, b, bend, ease});
    this.last = b;
    return this;
  }
  at(t: number): P {
    let p = this.start;
    for (const s of this.segs) {
      if (t < s.t0) return p;
      if (t <= s.t1) {
        const u = s.ease((t - s.t0) / (s.t1 - s.t0));
        const dx = s.b[0] - s.a[0];
        const dy = s.b[1] - s.a[1];
        const L = Math.hypot(dx, dy) || 1;
        const cx = (s.a[0] + s.b[0]) / 2 - (dy / L) * s.bend;
        const cy = (s.a[1] + s.b[1]) / 2 + (dx / L) * s.bend;
        return [(1 - u) ** 2 * s.a[0] + 2 * (1 - u) * u * cx + u * u * s.b[0], (1 - u) ** 2 * s.a[1] + 2 * (1 - u) * u * cy + u * u * s.b[1]];
      }
      p = s.b;
    }
    return p;
  }
}

/** The hand's unsteadiness over a span: a tremor (`amp` px), a slow sideways `wobble`, a vertical `bob` (px) and, for the
 * card in hand, a hesitating `tilt` (degrees each way). */
type Shake = {t0: number; t1: number; amp: number; wobble?: number; bob?: number; tilt?: number};
/** A card in hand from t0 to t1, then dropped (`slot`) or put back (`tray`); `scale`: how far it is lifted (1.05 if unset). */
type Hold = {card: CardId; t0: number; t1: number; dest: 'slot' | 'tray'; settle: 'slam' | 'heavy' | 'normal' | 'soft'; flip?: number; scale?: number; never?: boolean};
/** A row's outline lit from t0 to t1; `hz`: it flashes, between 30 and 100%, that many times a second; `breath`: instead
 * of holding, it swells once to that opacity and back over the span, 6 px wide (A's outline in the beat after "The A
 * tier?"). */
type Lit = {tier: Tier; t0: number; t1: number; hz?: number; breath?: number};
/** A resting card pressed by the cursor: it swells to 1 + amp from t0 and is back to 1 by t1 (`rise`: seconds to the peak;
 * `origin`: where across the card it swells from, 0 left to 1 right, 0.5 if unset; `rattle`: degrees it shakes either
 * way at 8 Hz, dying away by t1, as a sound ring hits it). */
type Poke = {card: CardId; t0: number; t1: number; amp: number; rise?: number; origin?: number; rattle?: number};
/** A held card hovering over a row it will not land in: lifted a little more, its shadow deeper. */
type Lift = {card: CardId; t0: number; t1: number};
/** A card turned over quickly in hand to change what it says: `to` is the label after the turn (0 its own, 1 its `alt`). */
type Swap = {card: CardId; at: number; to: 0 | 1};
type NoteLine = {words: string[]; at: number[]};
/** A typed fix (or the C's source tag), right of its tile; `until`: erased then, for the line that replaces it; `x`: its
 * left edge where it is not NOTE_X. */
type Note = {tier: Tier; lines: NoteLine[]; until?: number; x?: number};

/** The hook's beats (video seconds): `s1`, `s2` the frames the mirror lands a row lower (on "practice", on "Demoted"),
 * `slam` the frame it lands in D (the spoken D), `tier` the frame "tier" sounds (the hand presses it home: the tile's
 * first bounce, the stamp's shake), `hand` where the cursor lets go of it (the frame after the slam) and goes on its
 * route, off the cracked glass to the tile's label side (hook review 2), `exit` and `cut` the type's exit: it rises and
 * fades from the end of the bounces and is gone 2 frames after the first caption arrives (`caps`, "a mirror"), so the
 * two overlap and no frame is blank (hook review 2); `shrink` where the mirror, held at 1.15x in D since the slam,
 * starts easing to 1.0x, done on `caps`; `until` where its own pose hands over to the card resting in D (`caps`). */
type HookPlan = {s1: number; s2: number; slam: number; tier: number; hand: number; until: number; exit: number; cut: number; caps: number; shrink: number};
/** A voice's sound ring (hook review 1, "a mirror can't hear you"): from the cursor's tip at `at`, growing from 40 to 320
 * px, and bouncing off the mirror tile's top edge at y `wall`: what passes the edge comes back as the reflected arc. */
type Wave = {t0: number; at: P; wall: number};
/** A row lit for a moment: its slot filled (`fill`, alpha keys by frame from t) or its outline drawn (`line` px wide,
 * hard on from t0 to t1, fading over its last 0.08 s). */
type Flash = {tier: Tier; color: string; t0: number} & ({fill: [number, number][]} | {line: number; t1: number});

type Plan = {
  hook: HookPlan;
  flashes: Flash[];
  /** Video seconds the board jolts from, with its keys ([frame, dx, dy]). */
  jolts: {t0: number; keys: [number, number, number][]}[];
  /** A tap's ink ring, where the cursor's tip is at t. */
  rings: number[];
  waves: Wave[];
  route: Route;
  shakes: Shake[];
  holds: Hold[];
  lit: Lit[];
  pokes: Poke[];
  lifts: Lift[];
  swaps: Swap[];
  presses: number[];
  notes: Note[];
  sfx: Sfx[];
  t: Record<string, number>;
  cards: Card[];
  /** The hook's type: its line, the stamp, and what the stamp turns into on the slam (posts.json "tier: hook"). */
  hookType: string[];
  card: string[];
  question: string[];
};

/** Word lookups on the take: the n-th time a phrase is said, its start and its end (video seconds). */
function words(tl: Timeline) {
  const bare = (s: string) => s.toLowerCase().replace(/[^a-z0-9']/g, '');
  const toks = tl.words.map((w) => bare(w.text));
  const idx = (phrase: string, n = 1): number => {
    const want = phrase.split(/\s+/).map(bare);
    let seen = 0;
    for (let i = 0; i + want.length <= toks.length; i++) {
      if (want.every((x, j) => toks[i + j] === x) && ++seen === n) return i;
    }
    throw new Error(`h02: no "${phrase}" (${n}) in the take`);
  };
  const on = (phrase: string, n = 1) => tl.words[idx(phrase, n)].t;
  const off = (phrase: string, n = 1) => {
    const w = tl.words[idx(phrase, n) + phrase.split(/\s+/).length - 1];
    return w.t + (w.end - w.start);
  };
  return {idx, on, off};
}

/** A beat's on-screen lines, found by its draw note in posts.json ("tier: hook", "tier: C", ...). */
function beatLines(p: Post, draw: string): string[] {
  const b = (p.beats ?? []).find((x) => x.draw === draw);
  if (!b) throw new Error(`h02: no beat "${draw}" in posts.json`);
  return splitLines(b.on_screen_text);
}

function makePlan(p: Post, tl: Timeline): Plan {
  const {on, off, idx} = words(tl);
  const run = tl.runs[0];
  const vt = (take: number) => run.at + (take - run.from);
  const tiles = (p as Post & {tiles?: {id: CardId; label: string; label_alt?: string; picture: string; tier: Tier}[]}).tiles;
  if (!tiles || tiles.length !== 5) throw new Error('h02: posts.json needs its five tiles');
  const cards: Card[] = tiles.map((x) => ({...PLACE[x.id], id: x.id, tier: x.tier, label: splitLines(x.label), alt: x.label_alt ? splitLines(x.label_alt) : undefined, picture: x.picture}));
  const C = (id: CardId) => cards.find((c) => c.id === id)!;

  // the cues, all on the take's word starts (the new hook's order, 21 Dec: the mirror ripped out of A and slammed into
  // D, D's reason and fix, the riddle card into the mirror's hole in A, the dial's A fake-out into C, C's reason, F, the
  // hands' A fake-out into B, A turned over in place, F and back, the ask)
  const t = {
    practice: on('practice'),
    demoted: on('Demoted'),
    D: on('D tier'),
    hear: on('hear you'),
    you: tl.words[idx('hear you') + 1].t,
    record: on('Record'),
    play: on('play it back'),
    back: on('back'),
    riddleA: on('A tier', 1),
    riddleTier: tl.words[idx('A tier', 1) + 1].t,
    nothing: on('nothing', 1),
    told: on('Told'),
    slow: on('slow'),
    C: on('C tier'),
    Cland: on('C tier') + 0.06,
    study: on('One classic study'),
    faster: on('faster talkers'),
    more: on('more credible'),
    cred: on('credible'),
    slowOnly: on('Slow down only'),
    picture: on('Picture them naked'),
    F: on('F tier', 1),
    better: on('Better'),
    talk: on('Talk with'),
    B: on('B tier'),
    count: on('count'),
    flip: on('Pause for effect'),
    A: on('A tier', 2),
    mid: on('Mid-sentence'),
    F2: on('F tier', 2),
    F2off: off('F tier', 2),
    finish: on('Finish'),
    sent2: on('sentence', 2),
    silence0: vt(TAKE_SILENCE[0]),
    silence1: vt(TAKE_SILENCE[1]),
    next: on('Not sure'),
    paste: on('land'),
    ring1: on('marks'),
    ring2: on('long ones'),
    free: on('Free'),
    store: on('Store'),
    which: on('Which'),
    rank: on('rank'),
    // the captions take over from "a mirror" (the hook's words end on "D tier:"), its first frame `caps` (the first
    // frame at or after its start: until then Captions holds the hook's own "D tier:" page, which it never shows); the
    // hook's type rises and fades out in the silence before it and stands, nearly gone, over the captions' first 2
    // frames (hook review 2: the frame between them was blank, and the hook read as over)
    hookOut: on('a mirror') - 1 / FPS,
    caps: Math.ceil(on('a mirror') * FPS - 1e-6) / FPS,
    hookCut: (Math.ceil(on('a mirror') * FPS - 1e-6) + 2) / FPS,
    end: tl.end,
  };

  const dial = C('dial');
  const pause = C('pause');
  const brief = C('briefs');
  const mirror = C('mirror');
  const hands = C('hands');
  const shakes: Shake[] = [];
  const holds: Hold[] = [];
  const lit: Lit[] = [];
  const pokes: Poke[] = [];
  const lifts: Lift[] = [];
  const swaps: Swap[] = [];
  const presses: number[] = [];
  const flashes: Flash[] = [];
  const jolts: Plan['jolts'] = [];
  const rings: number[] = [];
  const waves: Wave[] = [];
  /** Over A's empty right half, clear of the face-down card in A's slot: where a held card hovers when it tries for A. */
  const overA: P = [796, ROW_Y.A + ROW_H / 2 - 4];

  // 1. The hook (hookPose): the mirror in hand from before frame 0, ripped out of A, a row lower on the stressed syllable
  //    of "practice" and on that of "Demoted", slammed into D on the frame the D sounds (TAKE_HOOK, read off the take).
  //    Each step lands on its frame with a jolt, the row's outline flashing and a soft tick. On frames 0 and 1 A's
  //    outline is lit green and a ghost of the tile trails it back toward its slot, so the still reads "torn out of A"
  //    (hook review 1; A's old ink fill read as a grey selected row; review 2: one ghost, not two, and none on the cover).
  const step = (x: number) => Math.round(x * FPS) / FPS;
  const slam = step(vt(TAKE_HOOK.D));
  const tierAt = step(vt(TAKE_HOOK.tier));
  // the bounces are done 12 frames after the slam (6 after "tier"); the type's exit starts there, while "tier" trails
  // off (it falls under -40 dBFS at TAKE_HOOK.tierEnd), and ends 2 frames after the first caption; the mirror holds
  // 1.15x in D until 6 frames before that caption and is at 1.0x as it arrives, where the resting card takes over
  const settled = Math.max(slam + 12 / FPS, tierAt + 6 / FPS);
  const hook: HookPlan = {
    s1: step(vt(TAKE_HOOK.prac)),
    s2: step(vt(TAKE_HOOK.mo)),
    slam,
    tier: tierAt,
    hand: slam + 1 / FPS,
    until: t.caps,
    exit: Math.min(settled, step(vt(TAKE_HOOK.tierEnd))),
    cut: t.hookCut,
    caps: t.caps,
    shrink: t.caps - 6 / FPS,
  };
  if (!(hook.s1 < hook.s2 && hook.s2 < slam - 12 / FPS && tierAt > slam + 4 / FPS && tierAt < slam + 9 / FPS && hook.exit > tierAt + 3 / FPS && hook.shrink > settled && hook.exit < t.hookCut - 6 / FPS)) {
    throw new Error(`h02: the hook's beats are out of order (${JSON.stringify(hook)})`);
  }
  holds.push({card: 'mirror', t0: -10, t1: hook.slam, dest: 'slot', settle: 'slam'});
  flashes.push({tier: 'A', color: GRADE.A, t0: 0, line: 6, t1: 2 / FPS + 0.05});
  flashes.push({tier: 'B', color: GRADE.B, t0: hook.s1, line: 6, t1: hook.s1 + 2 / FPS});
  flashes.push({tier: 'C', color: GRADE.C, t0: hook.s2, line: 6, t1: hook.s2 + 2 / FPS});
  flashes.push({tier: 'D', color: GRADE.D, t0: hook.slam, fill: [[0, 0.6], [4, 0]]});
  // D's outline holds from the slam until the type has gone (review 1: by 2.0 s the flash and the outline had faded and
  // the frame stood still under "tier"), and D fills again, softer, as the hand presses the mirror home on "tier"
  flashes.push({tier: 'D', color: GRADE.D, t0: hook.slam, line: 3, t1: t.hookCut});
  flashes.push({tier: 'D', color: GRADE.D, t0: hook.tier, fill: [[0, 0.3], [5, 0]]});
  jolts.push({t0: 0, keys: [[0, 12, -9], [1, -9, 7], [2, 6, -5], [3, -4, 3], [4, 2, -2], [5, -1, 1], [6, 0, 0]]});
  for (const s of [hook.s1, hook.s2]) jolts.push({t0: s, keys: [[0, 2, 5], [1, -1, -3], [2, 1, 2], [3, 0, -1], [4, 0, 0]]});
  jolts.push({t0: hook.slam, keys: [[0, 3, 10], [1, -2, -7], [2, 2, 5], [3, -1, -3], [4, 1, 2], [5, 0, -1], [6, 0, 0]]});

  // the cursor slams the mirror in by its picture corner, lets go on the next frame and slides off the cracked glass to
  // the tile's right third, the blank paper right of its label (hook review 2: resting on the glass from 1.9 s it hid
  // the crack the slam made), where it presses the tile home on "tier" and rests until it knocks on the glass on "mirror"
  const r = new Route(hookCursor(hook, hook.hand));
  const glass = cursorFor(slotCenter(mirror), 1);
  const paper: P = [slotCenter(mirror)[0] + 134, slotCenter(mirror)[1] + 24];

  // 2. D's reason and fix. On "tier" the hand presses the mirror home (the tile's first bounce, hookPose; the board gives
  //    3 px). It knocks on the glass on "mirror"; then it rises to hover over the tile and on "can't" and on "hear" sends
  //    an ink sound ring that bounces off the tile's top edge, the tile flinching as each one hits ("a mirror can't
  //    hear you", hook review 1: the picture was near still from 2.0 to 5.3 s). It comes back down after "you." and
  //    presses the mirror on "Record" while D's note types; on "play" it leaves for the tray and lifts the face-down
  //    card on "back".
  const mirrorW = tl.words[idx('a mirror') + 1].t;
  const cant = on("can't");
  presses.push(hook.tier);
  jolts.push({t0: hook.tier, keys: [[0, 1, 3], [1, -1, -2], [2, 0, 1], [3, 0, 0]]});
  r.go(paper, hook.hand + 0.001, hook.tier - 1 / FPS, 36, easeOutCubic);
  shakes.push({t0: hook.tier + 0.1, t1: mirrorW - 0.3, amp: 1.4});
  r.go(glass, mirrorW - 0.27, mirrorW - 0.01, -40, easeInOutCubic);
  presses.push(mirrorW);
  rings.push(mirrorW);
  pokes.push({card: 'mirror', t0: mirrorW, t1: mirrorW + 0.4, amp: 0.05, rattle: 1.5});
  const wall = slotCenter(mirror)[1] - TILE_H / 2;
  const hover: P = [glass[0] + 34, wall - 64];
  r.go(hover, mirrorW + 0.05, cant - 0.03, -30, easeInOutCubic);
  for (const [at, amp] of [[cant, 0.05], [t.hear, 0.07]] as const) {
    presses.push(at);
    // two rings 0.18 s apart, as a sound is drawn
    waves.push({t0: at, at: hover, wall}, {t0: at + 0.18, at: hover, wall});
    pokes.push({card: 'mirror', t0: at + 0.04, t1: at + 0.6, amp, rise: 0.06, rattle: 2});
    jolts.push({t0: step(at + 0.04), keys: [[0, 0, 3], [1, 0, -2], [2, 0, 1], [3, 0, 0]]});
  }
  shakes.push({t0: cant + 0.05, t1: t.record - 0.3, amp: 1.6, bob: 4});
  r.go(glass, Math.max(t.hear + 0.36, t.record - 0.22), t.record - 0.02, 40, easeInOutSine);
  presses.push(t.record);
  pokes.push({card: 'mirror', t0: t.record, t1: t.record + 0.3, amp: 0.06, rise: 0.06});

  // 3. The riddle: once it has pressed "Record" the hand leaves for the tray and lifts the face-down card by "minute",
  //    holds it low in the tray lane through "and play it back" while D's fix types, drifting left and wobbling (hook
  //    review 1: the frame was near still until the card moved at 5.4 s), then swoops it up into the mirror's dashed
  //    hole in A on "tier?", and leaves it there, face down, until "Pause for effect?" turns it over in place: A holds
  //    the open question.
  const minute = Math.min(on('minute'), t.record + 0.3);
  const pauseTray = cursorFor(trayCenter(pause), 0);
  r.go(pauseTray, t.record + 0.06, minute - 0.03, 70, easeInOutSine);
  presses.push(minute);
  // the lane 18 px higher than the briefs' (y 1222), so the card, 317 x 109 there, clears the tray cards' tops (y 1284)
  // and passes only over F's empty slot
  const pauseLane = (x: number): P => cursorFor([x, 1222], shapeAt(1222));
  const swoop = t.riddleA - 0.3;
  r.go(pauseLane(trayCenter(pause)[0] - 30), minute + 0.05, minute + 0.3, 20, easeOutQuad);
  r.go(pauseLane(trayCenter(pause)[0] - 250), minute + 0.3, swoop - 0.02, 16, (x) => x);
  shakes.push({t0: minute + 0.3, t1: swoop, amp: 1.6, wobble: 6, bob: 4});
  const pauseIn = cursorFor(slotCenter(pause), 1);
  r.go(pauseIn, swoop, t.riddleTier, -110);
  holds.push({card: 'pause', t0: minute, t1: t.riddleTier, dest: 'slot', settle: 'normal', flip: t.flip});
  lit.push({tier: 'A', t0: t.riddleA - 0.12, t1: t.riddleTier + 0.22});
  // in the beat after "The A tier?" A's outline breathes once more, from as its first lighting goes out to just after
  // "Two" (hook review 2: the picture stood nearly still there, the stillest stretch of the first 10 s)
  lit.push({tier: 'A', t0: t.riddleTier + 0.22, t1: on('Two') + 0.2, breath: 0.85});
  // the hand stays on it through "Two seconds of nothing." and taps it on "nothing"
  shakes.push({t0: t.riddleTier + 0.1, t1: t.nothing + 0.3, amp: 1.4});
  presses.push(t.nothing);
  pokes.push({card: 'pause', t0: t.nothing, t1: t.nothing + 0.32, amp: 0.05});

  // 4. "Told to slow down? C tier.": the old hook's fake-out, now in the body. On "Told" the dial is lifted from the
  //    tray and swung up over A's empty half by "slow" (A lit, lifted, a tilt each way), then dragged down into C on the
  //    spoken C, landing 5 px low with the heavy settle.
  r.go(cursorFor(trayCenter(dial), 0), t.nothing + 0.34, t.told - 0.03, 50);
  presses.push(t.told);
  const dialUp = t.slow + 0.12;
  r.go(cursorFor(overA, 1), t.told + 0.04, dialUp, 150, easeInOutCubic);
  const drag0 = t.C - 0.25;
  shakes.push({t0: dialUp, t1: drag0, amp: 1.5, bob: 7, tilt: 3});
  lifts.push({card: 'dial', t0: dialUp - 0.15, t1: drag0});
  lit.push({tier: 'A', t0: dialUp - 0.2, t1: drag0});
  const cIn = slotCenter(dial);
  r.go(cursorFor([cIn[0], cIn[1] + 5], 1), drag0, t.Cland, 30, easeInOutCubic);
  holds.push({card: 'dial', t0: t.told, t1: t.Cland, dest: 'slot', settle: 'heavy', scale: 1.1});
  lit.push({tier: 'C', t0: drag0 + 0.14, t1: t.Cland + 0.18});

  // 5. C's reason, the hand on the dial from "One classic study": on "faster" it presses the tile, which pops to 1.25,
  //    and the needle slams to the fast end with the tick; it settles on "credible".
  const dialAt = cursorFor(slotCenter(dial), 1);
  r.go(dialAt, t.Cland + 0.1, t.study - 0.04, -20);
  shakes.push({t0: t.Cland + 0.12, t1: t.study - 0.06, amp: 1.3});
  presses.push(t.study);
  shakes.push({t0: t.study + 0.05, t1: t.more - 0.05, amp: 1.6});
  presses.push(t.faster);
  // it swells from a quarter across, so it covers neither C's letter on its left nor the typed tag on its right
  pokes.push({card: 'dial', t0: t.faster, t1: t.faster + 0.6, amp: 0.25, rise: 0.07, origin: 0.25});

  // 6. On "more credible" the hand fetches the briefs, so a card is in the air while C's fix types; it holds them low
  //    in the tray lane with the label hidden (over B, a still read "Picture them naked: B tier", review 3), then on
  //    "Picture" they rise into view 30 px over F and are slammed in on the spoken F.
  const lane = (x: number): P => cursorFor([x, 1240], shapeAt(1240));
  const pickB = t.more + 0.34;
  r.go(cursorFor(trayCenter(brief), 0), t.more - 0.02, pickB - 0.03, 50);
  presses.push(pickB);
  r.go(lane(trayCenter(dial)[0]), pickB + 0.05, t.picture - 0.03, 20, easeInOutSine);
  shakes.push({t0: pickB + 0.15, t1: t.picture, amp: 1.6, wobble: 5});
  const atF = cursorFor(slotCenter(brief), 1);
  r.go([atF[0], atF[1] - 30], t.picture, t.F - 0.24, -70, easeOutQuad);
  shakes.push({t0: t.F - 0.24, t1: t.F - 0.08, amp: 1.5});
  r.go(atF, t.F - 0.08, t.F, 0, easeInQuad);
  holds.push({card: 'briefs', t0: pickB, t1: t.F, dest: 'slot', settle: 'slam'});
  lit.push({tier: 'F', t0: t.F - 0.45, t1: t.F + 0.12});

  // 7. On "Better" the hand takes the hands, the last card in the tray, and holds them low through F's fix; on "Talk
  //    with your hands?" they swing up over A's empty half (A?), and drop one row into B on the spoken B.
  const pickH = t.better + 0.34;
  r.go(cursorFor(trayCenter(hands), 0), t.better - 0.02, pickH - 0.03, -40);
  presses.push(pickH);
  r.go(lane(trayCenter(hands)[0] - 8), pickH + 0.05, t.talk - 0.03, -20, easeInOutSine);
  shakes.push({t0: pickH + 0.15, t1: t.talk, amp: 1.6, wobble: 5});
  const handsUp = t.talk + 0.4;
  r.go(cursorFor(overA, 1), t.talk - 0.02, handsUp, 150, easeInOutCubic);
  const handsDrop = t.B - 0.2;
  shakes.push({t0: handsUp, t1: handsDrop, amp: 1.5, bob: 5, tilt: 2});
  lifts.push({card: 'hands', t0: handsUp - 0.15, t1: handsDrop});
  r.go(cursorFor(slotCenter(hands), 1), handsDrop, t.B + 0.06, 40, easeInOutCubic);
  holds.push({card: 'hands', t0: pickH, t1: t.B + 0.06, dest: 'slot', settle: 'normal'});
  lit.push({tier: 'A', t0: handsUp - 0.2, t1: handsDrop});
  lit.push({tier: 'B', t0: handsDrop + 0.08, t1: t.B + 0.25});
  shakes.push({t0: t.B + 0.3, t1: t.count - 0.2, amp: 1.2});

  // 8. The face-down card is turned over where it lies on "Pause" (the swish), and pressed home in A on the spoken A with
  //    the tok and the app's ding.
  const pauseAt = cursorFor(slotCenter(pause), 1);
  r.go(pauseAt, t.count - 0.2, t.flip - 0.06, -50);
  presses.push(t.flip);
  shakes.push({t0: t.flip + 0.1, t1: t.mid - 0.05, amp: 1.2});
  presses.push(t.A);
  pokes.push({card: 'pause', t0: t.A, t1: t.A + 0.34, amp: 0.07, rise: 0.05});
  lit.push({tier: 'A', t0: t.A - 0.2, t1: t.A + 0.3});

  // 9. "Mid-sentence?": picked back up and taken down over F's right half, clear of the briefs, turned to read
  //    "Mid-sentence" on the way, held there lifted through the spoken F; on "Finish" turned back and carried up into A,
  //    landing on "sentence" with the tok (review 2: the label never says pause for effect in F).
  presses.push(t.mid);
  const overF2: P = [789, ROW_Y.F + ROW_H / 2 - 8];
  const f2In = Math.min(t.mid + 0.66, t.F2 - 0.25);
  r.go(cursorFor(overF2, 1), t.mid + 0.04, f2In, -120, easeInOutCubic);
  swaps.push({card: 'pause', at: f2In - 0.16, to: 1});
  const f2Out = t.F2off + 0.05;
  shakes.push({t0: f2In, t1: f2Out, amp: 1.6, bob: 4});
  lifts.push({card: 'pause', t0: f2In - 0.1, t1: f2Out});
  swaps.push({card: 'pause', at: f2Out + 0.02, to: 0});
  r.go(pauseIn, f2Out, t.sent2, 100, easeInOutCubic);
  holds.push({card: 'pause', t0: t.mid, t1: t.sent2, dest: 'slot', settle: 'normal'});
  lit.push({tier: 'F', t0: f2In - 0.2, t1: f2Out});
  lit.push({tier: 'A', t0: t.sent2 - 0.25, t1: t.sent2 + 0.15});

  // 10. The silence: the cursor watches from beside the board; only its tremor, the count, the typed line and the bar move.
  r.go(WATCH, t.sent2 + 0.15, t.sent2 + 0.7, -40);
  shakes.push({t0: t.silence0 - 0.3, t1: t.silence1, amp: 1.6});

  // 11. The bridge: Hear it back pasted on "land?" (a press), each mark ringed with the hand resting on the card's track
  //     beside it (above the F row's label, review 2), and thrown off on "Store", so the full board is back for the ask.
  const shotPt = (m: P): P => [SHOT_X + m[0] * SHOT_K, SHOT_Y + m[1] * SHOT_K];
  r.go([SHOT_X + SHOT_W / 2 + 40, SHOT_Y + SHOT_H / 2 + 10], t.paste - 0.45, t.paste - 0.03, 50);
  presses.push(t.paste);
  const sage = shotPt(MARK_SAGE);
  const grey = shotPt(MARK_GREY);
  r.go([sage[0] + 28, sage[1] + 26], t.ring1 - 0.3, t.ring1, -30);
  r.go([grey[0] + 26, grey[1] + 24], Math.max(t.ring1 + 0.32, t.ring2 - 0.3), t.ring2, 30);
  const grab: P = [560, 930];
  r.go(grab, t.store - 0.6, t.store - 0.04, 60);
  presses.push(t.store);
  r.go([566, 1660], t.store + 0.02, t.store + 0.47, 18, (x) => clamp01(x) ** 1.6);

  // 12. "Which one did I rank wrong?": on "rank" the hand picks the cracked mirror, the hook's call, up out of D and lifts
  //     it toward A (A lit), hesitating, never dropped: the argument reopens over the loop back to frame 0's rip out of A.
  r.go(glass, t.store + 0.55, t.rank - 0.03, -50);
  presses.push(t.rank);
  // 12 px up and lifted to about 1.14x (1.11, and the hover's 3%), tilting 4 degrees each way and shaking through the
  // last frame while A's outline flashes, so the loop's cut to frame 0 (the same tile at 1.3x, shaking, torn out of A)
  // reads as the same move (hook review 1: a 10 px lift at 1.0 barely moved on a phone). It asked for 1.2x, which hid
  // the D and the R of D's fix: at 1.14x, tilted, the tile spans about x 200 to 620, between the D's glyph and the fix.
  // Hook review 2: lifted 40 px it covered the lower 40% of the "Slow down" card in C for 1.2 s and read as heading for
  // C; at 12 px its top edge stands at y 935, under that card's bottom edge (y 931), and only its corners pass over it
  // at the ends of the tilt, so the tilt and the shake carry the "did I rank this wrong?".
  const mIn = slotCenter(mirror);
  r.go(cursorFor([mIn[0] - 5, mIn[1] - 12], 1), t.rank + 0.04, t.rank + 0.5, 0, easeOutCubic);
  shakes.push({t0: t.rank + 0.4, t1: t.end + 1, amp: 2, bob: 3, tilt: 4});
  lifts.push({card: 'mirror', t0: t.rank, t1: t.end + 60});
  holds.push({card: 'mirror', t0: t.rank, t1: t.end + 60, dest: 'slot', settle: 'normal', never: true, scale: 1.11});
  lit.push({tier: 'A', t0: t.rank + 0.2, t1: t.end + 60, hz: 3});

  // the typed fixes, each word on its own spoken word (posts.json beats' lines)
  const note = (tier: Tier, draw: string, cues: number[][], until?: number, x?: number): Note => {
    const ls = beatLines(p, draw);
    if (ls.length !== cues.length) throw new Error(`h02: ${draw} has ${ls.length} lines, ${cues.length} cue rows`);
    return {
      tier,
      until,
      x,
      lines: ls.map((l, i) => {
        const ws = l.split(' ');
        if (ws.length !== cues[i].length) throw new Error(`h02: "${l}" has ${ws.length} words, ${cues[i].length} cues`);
        return {words: ws, at: cues[i]};
      }),
    };
  };
  const s0 = t.silence0;
  const notes: Note[] = [
    // the C's source, typed on "One classic study" and replaced by the fix on "Slow down only"; set 48 px right of the
    // fixes so the dial's 1.25 pop on "faster" never touches it
    note('C', 'tier: C why', [[t.study, on('study')]], t.slowOnly - 0.02, NOTE_X + 48),
    note('C', 'tier: C', [
      [t.slowOnly, on('only'), on('for your main')],
      [on('main point'), on('point')],
    ]),
    note('F', 'tier: F', [
      [on('three'), on('friendly'), on('faces')],
      [on('a sentence each'), on('sentence'), on('each')],
    ]),
    note('D', 'tier: D', [
      [on('Record'), on('a minute'), on('minute')],
      [on('play it back'), on('it back'), on('back')],
    ]),
    note('B', 'tier: B', [[on('size'), on('direction')], [on('count')]]),
    // the silence is the line: "then 2 seconds" types as it starts
    note('A', 'tier: A', [
      [on('full stop'), on('stop')],
      [s0 + 0.05, s0 + 0.22, s0 + 0.34],
    ]),
  ];

  // sound: the app's tick on every pickup and tap, a mallet tok on every drop (F's a fourth lower), the flip's swish,
  // the tok and the app's ding as the A is pressed home (the only ding), and the tick, softly, under each count of the
  // silence so the quiet reads as meant
  const sfx: Sfx[] = [];
  const MP3 = 0.025; // the mp3s' encoder delay
  // (the press home on "tier" is silent: its tick fell on the t of "tier" and masked it, hook review 1's take check; the
  // slam's tok, thud and tink sound 6 frames before it)
  for (const x of presses) if (x !== hook.tier) sfx.push({src: 'audio/tier/tick.mp3', at: x - MP3, volume: 0.55});
  for (const h of holds) {
    if (h.never || h.t1 < 0 || h.t1 > tl.end) continue;
    if (h.dest === 'tray') sfx.push({src: 'audio/tier/tok.wav', at: h.t1, volume: 0.3});
    // the hook's slam into D has no tok (hook review 2: the tok, the thud, the tink and the bed's hit all fell on the
    // spoken D, and the mix's "D tier" was the hook's least clear words; the review asked for the tok at 0.45, but
    // faster-whisper on a rebuild of the mix, hq02/r5/sim/, put the mallet's attack on the D's release as the masker:
    // "D" 0.82 to 0.85 with it at 0.45, 0.83 to 0.86 even at 0.15, 0.86 to 0.89 without it, the voice alone 0.84 to
    // 0.87); the thud, the tink and the bed's hit carry the slam
    else if (h.card === 'mirror' && h.t1 === hook.slam) continue;
    else sfx.push({src: h.card === 'briefs' ? 'audio/tier/tok-f.wav' : 'audio/tier/tok.wav', at: h.t1, volume: h.card === 'briefs' ? 0.75 : h.card === 'dial' || h.card === 'mirror' ? 0.7 : 0.6});
  }
  sfx.push({src: 'audio/tier/swish.wav', at: t.flip, volume: 1});
  sfx.push({src: 'audio/tier/swish.wav', at: f2In - 0.16, volume: 0.45});
  sfx.push({src: 'audio/tier/swish.wav', at: f2Out + 0.02, volume: 0.45});
  sfx.push({src: 'audio/tier/tok.wav', at: t.A, volume: 0.55});
  sfx.push({src: 'audio/tier/ding.mp3', at: t.A - MP3, volume: 0.5});
  sfx.push({src: 'audio/tier/tok.wav', at: t.paste, volume: 0.35});
  for (const c of COUNT) sfx.push({src: 'audio/tier/tick.mp3', at: s0 + c - MP3, volume: 0.08});
  // the hook's sounds, made in numpy (hq02/r3/sfx/sfx2.py): a paper rip on frame 0 under the 2-frame lead (70 ms since
  // hook review 1, hq02/r4/sfx/rip70.py, so it is gone before the voice's M on frame 2), the app's tick
  // softly on each step, and on the slam, over the mirror's tok, a 70 Hz thud and the glass's tink
  sfx.push({src: 'audio/tier/rip.wav', at: 0, volume: 1.2});
  for (const s of [hook.s1, hook.s2]) sfx.push({src: 'audio/tier/tick.mp3', at: s - MP3, volume: 0.35});
  // (thud 0.35 and tink 0.3, from 0.6 and 0.5, with no tok and the bed's hit 5 dB down, H02_SLAM_BED: hook review 2,
  // so "D tier" comes through the slam; the picture and the D TIER stamp still land on the same frame)
  sfx.push({src: 'audio/tier/thud.wav', at: hook.slam, volume: 0.35});
  sfx.push({src: 'audio/tier/tink.wav', at: hook.slam + 0.01, volume: 0.3});

  const hookType = beatLines(p, 'tier: hook');
  if (hookType.length !== 3) throw new Error('h02: the hook beat needs its line, its stamp and the stamp it turns into');
  const card = beatLines(p, 'tier: cta');
  const question = beatLines(p, 'tier: ask');
  return {hook, flashes, jolts, rings, waves, route: r, shakes, holds, lit, pokes, lifts, swaps, presses, notes, sfx, t, cards, hookType, card, question};
}

/** When "1" and "2" count in the silence, seconds after it starts. */
const COUNT = [0.15, 1.0];

// ---------------------------------------------------------------------------------------------------------------
// The hook's own pose (hookwork/pick.md): the mirror in hand, held at 1.3x, from frame 0 to the slam into D, then its two
// bounces there, held at 1.15x until the captions arrive (hook review 2).

/** Where it is: mid-rip on frame 0, then hanging across A's lower edge, over B, over C (its bottom edge at y 938, above
 * D's row at 944, so it is never over D before the slam); D's slot is its own. */
const HOOK_AT: Record<'rip' | 'a' | 'b' | 'c', P> = {rip: [476, 636], a: [478, 662], b: [478, 750], c: [478, 870]};
const HOOK_SLOT: P = [TILE_X + TILE_W / 2 + PLACE.mirror.dx, ROW_Y.D + ROW_H / 2 + PLACE.mirror.dy];
/** Frames before the slam the wind-up starts: 0.3 s of rising tension over C (hook review 2: it was 4 frames, and the
 * hang before it read as idling at phone size). */
const WIND = 9;
/** The mirror's size in D from the slam until the captions (hook review 2: squashed to 1.0x on the slam, the payoff's
 * hero shrank, its label to about 13 px and its cracks to hairlines on a 390 px phone). */
const HOOK_D = 1.15;

type HookPose = {cx: number; cy: number; rot: number; scale: number; shadow: number; held: boolean};

function hookPose(H: HookPlan, t: number): HookPose {
  const f = t * FPS;
  const f1 = H.s1 * FPS;
  const f2 = H.s2 * FPS;
  const fL = H.slam * FPS;
  const fW = fL - WIND;
  // a row lower: a 2-frame fall ending on the step's frame 10 px past the row, back on the next frame
  const drop = (fs: number, from: number, to: number) =>
    f < fs - 2 ? from : f < fs ? lerp(from, to + 10, easeInQuad((f - (fs - 2)) / 2)) : f < fs + 1 ? lerp(to + 10, to, f - fs) : to;
  let y: number;
  if (f <= 3) y = lerp(HOOK_AT.rip[1], HOOK_AT.a[1], easeOutCubic(f / 3));
  else if (f < f2 - 2) y = drop(f1, HOOK_AT.a[1], HOOK_AT.b[1]);
  else if (f < fW) y = drop(f2, HOOK_AT.b[1], HOOK_AT.c[1]);
  // the wind-up: 20 px back up over the last 0.3 s, still shaking, then the slam, 2 frames into D's slot
  else if (f < fL - 2) y = lerp(HOOK_AT.c[1], HOOK_AT.c[1] - 20, easeInOutSine((f - fW) / (fL - 2 - fW)));
  else if (f < fL) y = lerp(HOOK_AT.c[1] - 20, HOOK_SLOT[1], easeInQuad((f - (fL - 2)) / 2));
  else y = HOOK_SLOT[1];
  let x = f <= 3 ? lerp(HOOK_AT.rip[0], HOOK_AT.a[0], easeOutCubic(f / 3)) : HOOK_AT.a[0];
  if (f >= fL - 2) x = lerp(HOOK_AT.c[0], HOOK_SLOT[0], easeInQuad(clamp01((f - (fL - 2)) / 2)));
  // between the steps it hangs and shakes: 10 px and 4 degrees at 4 Hz over A and B; over C (D or F?) 14 px and 6
  // degrees at 5 Hz through the wind-up (hook review 2: 10 px there read as idling), D's row dimming in time (hookDim)
  const band = (a: number, b: number) => clamp01(Math.min((f - a) / 2, (b - f) / 2));
  const ampAB = 10 * band(2, f1 - 2) + 10 * band(f1 + 1, f2 - 2);
  const tiltAB = 4 * band(2, f1 - 2) + 4 * band(f1 + 1, f2 - 2);
  const kC = band(f2 + 1, fL - 2);
  const w4 = 2 * Math.PI * 4 * t;
  const w5 = 2 * Math.PI * 5 * t;
  x += ampAB * Math.sin(w4 + 0.4) + 14 * kC * Math.sin(w5 + 0.4);
  y += (ampAB + 14 * kC) * 0.35 * Math.sin(2 * Math.PI * 5.3 * t + 1.1);
  let rot = (f <= 3 ? lerp(-6, -3, f / 3) : -3) + tiltAB * Math.sin(w4 + 1.3) + 6 * kC * Math.sin(w5 + 1.3);
  // the wind-up tilts it back 2 degrees as it rises
  if (f >= fW && f < fL - 2) rot += -2 * easeInOutSine((f - fW) / (fL - 2 - fW));
  else if (f >= fL - 2 && f < fL) rot = lerp(-5, 1.5, (f - (fL - 2)) / 2);
  else if (f >= fL) rot = lerp(1.5, PLACE.mirror.tilt, easeOutCubic(clamp01((f - fL) / 5)));
  // the slam: 1.3x on its way in, 1.1 on the frame it lands (so D's punched letter stays clear of it), 1.15 on the
  // next, held there in D (hook review 2); two
  // bounces as the hand presses it home on "tier" (1.06, 0.98, 1.0 of that over 8 frames, hook review 1: the frame went
  // still the moment the payoff landed); then from `shrink` it eases to 1.0x, there as the captions arrive
  const fT = H.tier * FPS;
  const big = keyed([[fL - 1, 1.3], [fL, 1.1], [fL + 1, HOOK_D]], f);
  const bounce = keyed([[fT - 2, 1], [fT, 1.06], [fT + 3, 0.98], [fT + 6, 1]], f);
  const down = lerp(1, 1 / HOOK_D, easeInOutSine((t - H.shrink) / (H.caps - H.shrink)));
  const scale = big * bounce * down;
  return {
    cx: x,
    cy: y,
    rot,
    scale,
    shadow: f < fL ? 1.6 : Math.max(0, 1 - (f - fL) / 3, (bounce - 1) * 12, (big * down - 1) * 2),
    held: f < fL,
  };
}

/** D's row dimmed (0 to 0.1, a black veil over its letter and slot) in time with the tile's shake over C: it flinches
 * as the tile swings toward it, and is never lit before the slam (hook review 2). */
function hookDim(H: HookPlan, t: number): number {
  const f = t * FPS;
  const k = clamp01(Math.min((f - (H.s2 * FPS + 1)) / 2, (H.slam * FPS - 2 - f) / 2));
  return k > 0 ? 0.1 * k * (0.5 + 0.5 * Math.sin(2 * Math.PI * 5 * t + 0.4)) : 0;
}

/** Where the mirror was `back` px ago along its yank: back from where it is to frame 0's rip, then on toward its slot in A;
 * and how far toward the slot that is (0 at the rip, 1 at the slot), for the ghosts on frames 0 and 1. */
const SLOT_A: P = [TILE_X + TILE_W / 2 + PLACE.mirror.dx, ROW_Y.A + ROW_H / 2 + PLACE.mirror.dy];
function yankBack(at: P, back: number): [number, number, number] {
  const path: P[] = [at, HOOK_AT.rip, SLOT_A];
  let left = back;
  for (let i = 0; i + 1 < path.length; i++) {
    const [a, b] = [path[i], path[i + 1]];
    const L = Math.hypot(b[0] - a[0], b[1] - a[1]);
    if (L >= left || i + 2 === path.length) {
      const u = L > 0 ? Math.min(1, left / L) : 0;
      const k = i === 0 ? 0 : u;
      return [lerp(a[0], b[0], u), lerp(a[1], b[1], u), k];
    }
    left -= L;
  }
  return [at[0], at[1], 0];
}

/** A sound ring's life, seconds: it grows evenly over the first 85%, fading from 60%. */
const WAVE_S = 0.6;

/** The cursor's tip on the held mirror's picture corner, turned and scaled with it. */
function hookCursor(H: HookPlan, t: number): P {
  const q = hookPose(H, t);
  const [gx, gy] = grabOff(1);
  const a = (q.rot * Math.PI) / 180;
  const x = gx * q.scale;
  const y = gy * q.scale;
  return [q.cx + x * Math.cos(a) - y * Math.sin(a), q.cy + x * Math.sin(a) + y * Math.cos(a)];
}

/** The mirror's cracks: none before the slam, burst over its first 2 frames, there for the rest of the video. */
const crackAt = (H: HookPlan, t: number) => clamp01(((t - H.slam) * FPS + 1) / 2);
/** The slam's burst of long cracks across the whole tile (hook review 1: the glass's own cracks are about 20 pt on a
 * phone): drawn with the lasting ones, held 3 frames, gone by the 6th, leaving the lasting cracks. */
const burstAt = (H: HookPlan, t: number) => {
  const f = (t - H.slam) * FPS;
  return f < -1 || f >= 6 ? 0 : keyed([[2, 1], [6, 0]], f);
};

// ---------------------------------------------------------------------------------------------------------------
// Where everything is at time t.

const env = (t: number, t0: number, t1: number, ramp = 0.12) => clamp01(Math.min((t - t0) / ramp, (t1 - t) / ramp));

function cursorAt(plan: Plan, t: number): P {
  if (t < plan.hook.hand) return hookCursor(plan.hook, t);
  const [x, y] = plan.route.at(t);
  let dx = 0;
  let dy = 0;
  for (const s of plan.shakes) {
    const e = env(t, s.t0, s.t1);
    if (e <= 0) continue;
    dx += e * s.amp * Math.sin(2 * Math.PI * 6 * t);
    dy += e * s.amp * 0.7 * Math.sin(2 * Math.PI * 6 * 1.31 * t + 1.7);
    if (s.wobble) dx += e * s.wobble * Math.sin(2 * Math.PI * 2.2 * (t - s.t0));
    if (s.bob) dy += e * s.bob * Math.sin(2 * Math.PI * 1.9 * (t - s.t0));
  }
  return [x + dx, y + dy];
}

/** The held card's hesitation: a slow tilt each way while a shake with `tilt` runs (degrees). */
function tiltAt(plan: Plan, t: number): number {
  let r = 0;
  for (const s of plan.shakes) {
    if (!s.tilt) continue;
    const e = env(t, s.t0, s.t1, 0.15);
    if (e > 0) r += e * s.tilt * Math.sin(2 * Math.PI * 1.6 * (t - s.t0) + 0.4);
  }
  return r;
}

/** `label`: how much of its label shows (0 to 1), before the rail check (TierStage knows the labels' widths); `alt`: 1
 * while the card reads its `alt` label (the pause card turned to "Mid-sentence" over F). */
type CardState = {cx: number; cy: number; m: number; face: number; flipX: number; scale: number; rot: number; held: boolean; shadow: number; label: number; alt: 0 | 1; origin?: number; cracked?: number; burst?: number};

/** A settle's scale over its first frames: [frame, scale] keys. */
const SETTLE: Record<Hold['settle'], [number, number][]> = {
  slam: [[0, 1.08], [2, 0.96], [4, 1]],
  heavy: [[0, 1.05], [2, 0.97], [4, 1]],
  normal: [[0, 1.05], [2, 0.98], [4, 1]],
  soft: [[0, 1.03], [3, 1]],
};
const keyed = (keys: [number, number][], f: number) => {
  if (f <= keys[0][0]) return keys[0][1];
  for (let i = 1; i < keys.length; i++) {
    if (f <= keys[i][0]) return lerp(keys[i - 1][1], keys[i][1], (f - keys[i - 1][0]) / (keys[i][0] - keys[i - 1][0]));
  }
  return keys[keys.length - 1][1];
};

function heldPose(plan: Plan, c: Card, h: Hold, t: number) {
  const [x, y] = cursorAt(plan, t);
  const m0 = shapeAt(y - 12);
  const m = shapeAt(y - lerp(12, 30, m0));
  const g = grabOff(m);
  return {cx: x - g[0], cy: y - g[1], m};
}

/** A quick turn in hand (0.18 s on the Y axis) changes the label at its middle. */
const SWAP_S = 0.18;

function cardAt(plan: Plan, c: Card, t: number): CardState {
  const s = cardPose(plan, c, t);
  // the mirror's glass cracks on the slam and stays cracked (frame 0's is whole, so the loop lands on a whole mirror)
  if (c.id === 'mirror') {
    s.cracked = crackAt(plan.hook, t);
    s.burst = burstAt(plan.hook, t);
  }
  return s;
}

function cardPose(plan: Plan, c: Card, t: number): CardState {
  // the hook: the mirror's own keyframed pose until it rests in D
  if (c.id === 'mirror' && t < plan.hook.until) {
    const q = hookPose(plan.hook, t);
    return {cx: q.cx, cy: q.cy, m: 1, face: 1, flipX: 1, scale: q.scale, rot: q.rot, held: q.held, shadow: q.shadow, label: 1, alt: 0};
  }
  const hs = plan.holds.filter((h) => h.card === c.id && h.t0 <= t);
  const h = hs[hs.length - 1];
  const faceDown = !!c.faceDown;
  // the face: the last card shows its back until its turn-over (a 0.25 s flip on the Y axis)
  const flip = plan.holds.find((x) => x.card === c.id && x.flip !== undefined)?.flip;
  let face = faceDown ? 0 : 1;
  let flipX = 1;
  if (faceDown && flip !== undefined && t >= flip) {
    const q = clamp01((t - flip) / 0.25);
    face = q >= 0.5 ? 1 : 0;
    flipX = Math.max(0.03, Math.abs(Math.cos(Math.PI * q)));
  }
  // a label swap: the card turns quickly in hand and reads its other label from the turn's middle
  let alt: 0 | 1 = 0;
  for (const sw of plan.swaps) {
    if (sw.card !== c.id || t < sw.at) continue;
    const q = clamp01((t - sw.at) / SWAP_S);
    if (q >= 0.5) alt = sw.to;
    if (q < 1) flipX = Math.min(flipX, Math.max(0.03, Math.abs(Math.cos(Math.PI * q))));
  }
  if (!h) {
    const [cx, cy] = trayCenter(c);
    return {cx, cy, m: 0, face, flipX, scale: 1, rot: 0, held: false, shadow: 0, label: 0, alt};
  }
  if (t <= h.t1) {
    const pose = heldPose(plan, c, h, t);
    const a = heldPose(plan, c, h, t - 1 / 60);
    const b = heldPose(plan, c, h, t + 1 / 60);
    const vx = (b.cx - a.cx) * 30;
    const lift = clamp01((t - h.t0) / 0.12);
    // hovering over a row it will not land in: lifted a little more, its shadow deeper
    const hover = Math.max(0, ...plan.lifts.filter((l) => l.card === c.id).map((l) => env(t, l.t0, l.t1, 0.15)));
    // a label reads only once the card has risen above the floor (the rail check is TierStage's)
    const label = face >= 1 ? clamp01((LABEL_LINE - pose.cy) / 40) * clamp01((pose.m - 0.6) / 0.4) : 0;
    return {
      ...pose,
      face,
      flipX,
      scale: lerp(1, h.scale ?? 1.05, lift) * (1 + 0.03 * hover),
      rot: 3 * Math.tanh(vx / 420) + tiltAt(plan, t),
      held: true,
      shadow: lift * (1 + 0.6 * hover),
      label,
      alt,
    };
  }
  // dropped: at its slot (or back in the tray), settling on its own small tilt
  const end = heldPose(plan, c, h, h.t1);
  const endPrev = heldPose(plan, c, h, h.t1 - 1 / 30);
  const vx = (end.cx - endPrev.cx) * 30;
  const f = (t - h.t1) * FPS;
  const [cx, cy] = h.dest === 'slot' ? slotCenter(c) : trayCenter(c);
  const restRot = h.dest === 'slot' ? c.tilt : 0;
  const k = easeOutCubic(clamp01(f / 5));
  const m = h.dest === 'slot' ? 1 : 0;
  // a press on a resting card: it swells and settles back (the dial's pop on "faster", the mirror on "hear")
  const poke = plan.pokes
    .filter((x) => x.card === c.id && t >= x.t0 && t <= x.t1)
    .reduce((acc, x) => acc + x.amp * Math.min(easeOutCubic(clamp01((t - x.t0) / (x.rise ?? 0.1))), 1 - easeInOutSine((t - (x.t1 - 0.25)) / 0.25)), 0);
  const origin = plan.pokes.find((x) => x.card === c.id && t >= x.t0 && t <= x.t1 && x.origin !== undefined)?.origin;
  return {
    cx: lerp(end.cx, cx, k),
    cy: lerp(end.cy, cy, k),
    m,
    face,
    flipX,
    scale: keyed(SETTLE[h.settle], f) * (1 + poke),
    rot:
      lerp(3 * Math.tanh(vx / 420), restRot, easeOutCubic(clamp01(f / 5))) +
      plan.pokes
        .filter((x) => x.card === c.id && x.rattle && t >= x.t0 && t <= x.t1)
        .reduce((acc, x) => acc + x.rattle! * (1 - (t - x.t0) / (x.t1 - x.t0)) ** 0.6 * Math.sin(2 * Math.PI * 8 * (t - x.t0)), 0),
    held: false,
    shadow: Math.max(1 - clamp01(f / 3), poke > 0.1 ? poke * 2 : 0),
    label: h.dest === 'slot' && face >= 1 ? 1 : 0,
    alt,
    origin,
  };
}

// ---------------------------------------------------------------------------------------------------------------
// Drawing.

const Dial: React.FC<{size: number; angle: number}> = ({size, angle}) => {
  const a = (angle * Math.PI) / 180;
  return (
    <svg width={size} height={size} viewBox="0 0 100 100" style={{display: 'block'}}>
      <path d="M 14 70 A 36 36 0 0 1 86 70" fill="none" stroke="#8a8580" strokeWidth={9} strokeLinecap="round" />
      <line x1={50} y1={70} x2={50 + 33 * Math.sin(a)} y2={70 - 33 * Math.cos(a)} stroke={TILE_INK} strokeWidth={6.5} strokeLinecap="round" />
      <circle cx={50} cy={70} r={7} fill={TILE_INK} />
    </svg>
  );
};

/** The dial's needle: pinned fast from frame 0 while it flies to A, middle once it lands in C, slammed to the fast end
 * on "faster" (past it and back, with the pop and the tick) until "credible", slow on "Slow down only", middle after
 * "point". */
function needle(plan: Plan, tl: Timeline, t: number): number {
  const {off} = words(tl);
  const T = plan.t;
  const keys: [number, number][] = [
    [-1, 72],
    [T.Cland + 0.05, 72],
    [T.Cland + 0.45, 0],
    [T.faster - 0.01, 0],
    [T.faster + 0.07, 94],
    [T.faster + 0.17, 80],
    [T.faster + 0.27, 86],
    [T.cred, 86],
    [T.cred + 0.35, 0],
    [T.slowOnly - 0.05, 0],
    [T.slowOnly + 0.35, -72],
    [off('main point') + 0.15, -72],
    [off('main point') + 0.6, 0],
  ];
  let a = keys[0][1];
  for (let i = 1; i < keys.length; i++) {
    const [t0, a0] = keys[i - 1];
    const [t1, a1] = keys[i];
    if (t >= t1) a = a1;
    else if (t > t0) {
      a = lerp(a0, a1, easeInOutCubic((t - t0) / (t1 - t0)));
      break;
    } else break;
  }
  return a;
}

const Picture: React.FC<{c: Card; size: number; angle: number}> = ({c, size, angle}) =>
  c.id === 'dial' ? (
    <Dial size={size} angle={angle} />
  ) : (
    <Img src={staticFile(c.picture)} style={{width: size, height: size, objectFit: 'contain', display: 'block'}} />
  );

/** The pause card's "Mid-sentence" label, in a red that reads on the paper (F's red, darkened). */
const ALT_INK = '#c4392d';

const CardView: React.FC<{c: Card; s: CardState; angle: number; labelSize: number}> = ({c, s, angle, labelSize}) => {
  const w = lerp(CARD, TILE_W, s.m);
  const h = lerp(CARD, TILE_H, s.m);
  const pic = lerp(92, 76, s.m);
  const picLeft = lerp((w - pic) / 2, 14, s.m);
  const k = Math.min(s.shadow, 1.6);
  const shadow = k > 0 ? `0 ${12 * k}px ${28 * k}px rgba(0,0,0,${Math.min(0.62, 0.45 * k)}), 0 2px 0 rgba(0,0,0,0.35)` : '0 2px 0 rgba(0,0,0,0.35)';
  const back = s.face < 1;
  const label = s.alt && c.alt ? c.alt : c.label;
  return (
    <div
      style={{
        position: 'absolute',
        left: s.cx - w / 2,
        top: s.cy - h / 2,
        width: w,
        height: h,
        borderRadius: 10,
        boxSizing: 'border-box',
        border: '2px solid rgba(0,0,0,0.27)',
        background: back ? `repeating-linear-gradient(45deg, ${HATCH} 0px, ${HATCH} 7px, ${PAPER} 7px, ${PAPER} 16px)` : PAPER,
        boxShadow: shadow,
        transform: `rotate(${s.rot}deg) scale(${s.scale * 1}) scaleX(${s.flipX})`,
        transformOrigin: `${(s.origin ?? 0.5) * 100}% 50%`,
        overflow: 'hidden',
      }}
    >
      {back ? null : (
        <>
          <div style={{position: 'absolute', left: picLeft - 2, top: (h - pic) / 2 - 2, width: pic, height: pic, display: 'flex', alignItems: 'center', justifyContent: 'center'}}>
            <Picture c={c} size={pic} angle={angle} />
            {s.cracked ? <Cracks size={pic} p={s.cracked} /> : null}
          </div>
          {s.label > 0 ? (
            <div
              style={{
                position: 'absolute',
                left: 104 - 2,
                top: 0,
                height: h - 4,
                display: 'flex',
                flexDirection: 'column',
                justifyContent: 'center',
                fontFamily: FONT,
                fontWeight: 700,
                fontSize: labelSize,
                lineHeight: 1.04,
                letterSpacing: `${TRACK}em`,
                color: s.alt && c.alt ? ALT_INK : TILE_INK,
                whiteSpace: 'pre',
                opacity: s.label,
              }}
            >
              {label.map((l, i) => (
                <div key={i}>{l}</div>
              ))}
            </div>
          ) : null}
          {s.burst ? <Burst w={w} h={h} p={s.cracked ?? 1} a={s.burst} /> : null}
        </>
      )}
    </div>
  );
};

/** The mirror's glass (public/tier/mirror.png, 90 x 120, drawn contained in its square: the glass is the oval x 13 to 76,
 * y 20 to 103 of the file, so x 17.7 to 57.6, y 12.7 to 65.2 of a 76 box). Five cracks run from the cursor's corner near
 * its foot, white over a dark edge so they read on the pale glass and the paper; `p` 0 to 1 draws them. They are drawn
 * at twice their first size (hook review 1: inside the glass they were about 20 pt on a phone and read as nothing), so
 * they run out of the glass across the frame and the tile's paper, short of the label at x 102 of the tile. They are
 * 5.5 px white over a 1 px dark edge (hook review 2: at 4.5 px they were 1 px hairlines on a 390 px phone). */
const CRACK_AT: P = [35, 56];
const CRACKS: P[][] = [
  [[27, 41], [21, 22]],
  [[38, 37], [41, 12]],
  [[47, 44], [57, 31]],
  [[50, 58], [60, 63]],
  [[25, 60], [16, 51]],
].map((k) => k.map(([x, y]) => [CRACK_AT[0] + 2 * (x - CRACK_AT[0]), CRACK_AT[1] + 2 * (y - CRACK_AT[1])] as P));
const CRACK_EDGE = 'rgba(24,30,40,0.7)';
const Cracks: React.FC<{size: number; p: number}> = ({size, p}) => {
  const pts = (k: P[]) => [CRACK_AT, ...k].map((q) => q.join(',')).join(' ');
  return (
    <svg width={size} height={size} viewBox="0 0 76 76" style={{position: 'absolute', left: 0, top: 0, overflow: 'visible'}}>
      <g fill="none" strokeLinecap="round" strokeLinejoin="round">
        {CRACKS.map((k, i) => (
          <polyline key={`d${i}`} points={pts(k)} stroke={CRACK_EDGE} strokeWidth={7.5} pathLength={1} strokeDasharray={1} strokeDashoffset={1 - p} />
        ))}
        {CRACKS.map((k, i) => (
          <polyline key={`w${i}`} points={pts(k)} stroke="#ffffff" strokeWidth={5.5} pathLength={1} strokeDasharray={1} strokeDashoffset={1 - p} />
        ))}
      </g>
    </svg>
  );
};

/** The slam's burst (hook review 1): long cracks, 4 px white with a 1 px dark edge, run from the cursor's corner across
 * the whole tile, label and all, 150 to 300 px each with short branches; in the tile's own pixels (360 x 104), drawn
 * over the label, `p` how much of them is drawn and `a` their opacity (burstAt). */
const BURST_AT: P = [47, 68];
const BURST: P[][] = [
  [BURST_AT, [98, 56], [150, 61], [205, 44], [262, 50], [318, 30]],
  [BURST_AT, [92, 80], [146, 76], [196, 92], [248, 88], [284, 104]],
  [BURST_AT, [70, 40], [118, 30], [160, 12], [196, 0]],
  [BURST_AT, [24, 46], [8, 20], [0, 8]],
  [BURST_AT, [30, 88], [14, 104]],
  [[205, 44], [226, 20], [240, 2]],
  [[150, 61], [176, 74], [190, 70]],
  [[262, 50], [290, 64], [312, 60]],
];
const Burst: React.FC<{w: number; h: number; p: number; a: number}> = ({w, h, p, a}) => (
  <svg width={w} height={h} viewBox={`0 0 ${TILE_W} ${TILE_H}`} style={{position: 'absolute', left: -2, top: -2, opacity: a}}>
    <g fill="none" strokeLinecap="round" strokeLinejoin="round">
      {BURST.map((k, i) => (
        <polyline key={`d${i}`} points={k.map((q) => q.join(',')).join(' ')} stroke={CRACK_EDGE} strokeWidth={6} pathLength={1} strokeDasharray={1} strokeDashoffset={1 - p} />
      ))}
      {BURST.map((k, i) => (
        <polyline key={`w${i}`} points={k.map((q) => q.join(',')).join(' ')} stroke="#ffffff" strokeWidth={4} pathLength={1} strokeDasharray={1} strokeDashoffset={1 - p} />
      ))}
    </g>
  </svg>
);

const Cursor: React.FC<{x: number; y: number; press: number}> = ({x, y, press}) => (
  <svg
    width={64}
    height={76}
    viewBox="-6 -6 64 76"
    style={{position: 'absolute', left: x - 6, top: y - 6, transform: `scale(${press})`, transformOrigin: '6px 6px', filter: 'drop-shadow(0 2px 2px rgba(0,0,0,0.45))', overflow: 'visible'}}
  >
    <path d="M0 0 L0 47 L11.5 36 L19.5 55 L28 51.5 L20 33 L35 33 Z" fill="#000" stroke="#fff" strokeWidth={4} strokeLinejoin="round" />
  </svg>
);

/** A hand-drawn ring: an ellipse with a little wobble in its radius, drawn on over `dur` from its start. */
const Ring: React.FC<{cx: number; cy: number; rx: number; ry: number; p: number; seed: number}> = ({cx, cy, rx, ry, p, seed}) => {
  const pts: string[] = [];
  const N = 48;
  for (let i = 0; i <= N + 5; i++) {
    const a = -Math.PI / 2 + (i / N) * Math.PI * 2 * 1.08;
    const k = 1 + 0.06 * Math.sin(a * 3 + seed) + 0.03 * Math.sin(a * 5 + seed * 2);
    pts.push(`${(cx + rx * k * Math.cos(a)).toFixed(1)},${(cy + ry * k * Math.sin(a)).toFixed(1)}`);
  }
  return (
    <polyline
      points={pts.join(' ')}
      fill="none"
      stroke={GRADE.F}
      strokeWidth={6}
      strokeLinecap="round"
      strokeLinejoin="round"
      pathLength={1}
      strokeDasharray={1}
      strokeDashoffset={1 - p}
    />
  );
};

/** Hear it back, from the fixture build's capture, cropped to its title, legend and track (no chips, so no number). */
const HEAR = {src: 'app/cap/sheet-hear.jpg', w: 1086, h: 948, crop: {x: 40, y: 40, w: 1010, h: 330}};
const SHOT_W = 720;
const SHOT_K = SHOT_W / HEAR.crop.w;
const SHOT_H = HEAR.crop.h * SHOT_K;
const SHOT_X = 160;
const SHOT_Y = 826;
/** The marks in the capture's own pixels: a sage between-sentences mark two thirds along, and the grey mid-sentence one. */
const MARK_SAGE: P = [647 - HEAR.crop.x, 300 - HEAR.crop.y];
const MARK_GREY: P = [439 - HEAR.crop.x, 300 - HEAR.crop.y];

function typed(line: NoteLine, t: number): {text: string; typing: boolean} {
  let out = '';
  let typing = false;
  line.words.forEach((w, i) => {
    const t0 = line.at[i];
    if (t < t0) return;
    const per = Math.min(0.045, 0.28 / w.length);
    const n = Math.min(w.length, Math.floor((t - t0) / per) + 1);
    if (n < w.length) typing = true;
    out += (i > 0 ? ' ' : '') + w.slice(0, n);
  });
  return {text: out, typing};
}

export const TierListVideo: React.FC<TierProps> = ({id, cover, cut}) => {
  const p = post(id);
  // one take serves both files: the TikTok cut only changes the end card's last line
  const tl = useMemo(() => timeline(p, false), [p]);
  const plan = useMemo(() => makePlan(p, tl), [p, tl]);
  const hold = useMemo((): [number, number][] => [[plan.t.silence0, plan.t.silence1]], [plan]);
  return (
    <TierStage p={p} tl={tl} plan={plan} cover={!!cover} cut={cut}>
      <Sound tl={tl} p={p} bed={{src: 'audio/h02-bed.flac', onsets: H02_BED_ONSETS, fadeIn: 0}} hold={hold} sfx={plan.sfx} levels={{open: 0.35, under: 0.19}} shape={H02_BED_SHAPE} />
    </TierStage>
  );
};

/** Caption pages never end on these here, and never split "give three friendly faces" or "when they show" (round 1:
 * "B tier, when", "Finish the sentence, then" and "give three / friendly faces" were split pages that flickered). */
const SMALL_H02 = ['when', 'then'];
const GLUE_H02 = [
  ['give', 'three', 'friendly', 'faces'],
  ['when', 'they', 'show'],
];

/** h02's bed: public/audio/h02-bed.flac (launch scratch hq02/r5/bed/build_bed6.py: build_bed4.py's cut moved with the
 * hook's D slam, now frame 50 since the hook is read 1.28x), its chord onsets (launch/rv1fix/onsets.py on build_bed4.py's
 * file, plus the 0.07 s and then -0.033 s moves; the script's 10 ms grid reads a moved file's soft attacks differently,
 * not the music). */
const H02_BED_ONSETS = [0.15, 1.63, 2.98, 4.24, 5.0, 6.85, 7.52, 8.13, 9.46, 12.07, 13.22, 14.67, 15.29, 17.28, 19.89, 22.5, 25.11, 27.06, 29.68, 32.23, 34.89, 37.5, 40.29];

/** The slam's bed (hook review 2): the bed's first chord hits on the slam (1.667 s), from -28 to -9 dBFS, over the spoken
 * D, with the tok, the thud and the tink, and decays across "tier": the voice's payoff was the hook's least clear words
 * (faster-whisper on the mix: "D" 0.74, "tier" 0.40). The bed is 5 dB down from 1.64 s, before the hit, so its attack
 * keeps its shape, through "tier" and the gap after it, and back to 0 dB by 2.55 s under "a mirror" (the voice duck holds
 * it there) rather than by 2.22, which swelled it in the gap; [video s, dB], straight lines in dB between. */
const H02_SLAM_BED: [number, number][] = [
  [1.597, 0], [1.642, -5], [2.217, -5], [2.55, 0],
];

/** The silence's bed (review 2): the held D, which attacks under "sentence." just before the silence and decays about
 * 20 dB across it, held flat at about 6 dB under its old average instead (-32 dBFS in the master), from just after its
 * attack until just before G under "Not sure where" ([video s, dB], hq02/r5/bed/envelope4.py on h02-bed.flac, the hook's
 * review 2: envelope3.py's keys 1 frame earlier with the bed). The room goes quiet but never dead. */
const H02_SILENCE_BED: [number, number][] = [
  [29.71, 0], [29.77, -15.9], [29.85, -14.5], [29.93, -13.1], [30.01, -12.4], [30.09, -11.7], [30.17, -11], [30.25, -10.1], [30.33, -9.3],
  [30.41, -8.5], [30.49, -7.5], [30.57, -6.1], [30.65, -4.8], [30.73, -3.6], [30.81, -2.4], [30.89, -1.2], [30.97, -0.6], [31.05, 0.6],
  [31.13, 1.1], [31.21, 1.5], [31.29, 1.6], [31.37, 2], [31.45, 2.2], [31.53, 2.7], [31.61, 3.2], [31.69, 3.2], [31.77, 3.2], [31.85, 3.8],
  [31.93, 4.7], [32.01, 5.1], [32.09, 6], [32.17, 5.6], [32.21, 5.6], [32.25, 0],
];
const H02_BED_SHAPE = [...H02_SLAM_BED, ...H02_SILENCE_BED];

const TierStage: React.FC<{p: Post; tl: Timeline; plan: Plan; cover: boolean; cut?: 'tiktok'; children: React.ReactNode}> = ({p, tl, plan, cover, cut, children}) => {
  const frame = useCurrentFrame();
  // the cover is frame 0's picture settled: the mirror mid-rip under the hook's type, without the jolt or the flash
  const t = cover ? 0 : frame / FPS;
  const metrics = useMetrics();
  const theme = themeOf(p.format);
  const T = plan.t;
  const skip = useMemo(() => {
    const from = words(tl).idx('Free');
    return new Set(tl.words.filter((w) => w.i >= from).map((w) => w.i));
  }, [tl]);
  const colorOf = useMemo(() => {
    const letter = (s: string) => /^[ABCDF]$/.test(s.replace(/[^A-Za-z]/g, '')) && s.replace(/[^A-Za-z]/g, '').length === 1;
    const isTier = (s: string) => /^tier/i.test(s);
    return (w: CaptionWord): string | undefined => {
      const prev = tl.words[w.i - 1];
      const next = tl.words[w.i + 1];
      if (letter(w.text) && next && isTier(next.text)) return GRADE[w.text.replace(/[^A-Za-z]/g, '') as Tier];
      if (isTier(w.text) && prev && letter(prev.text)) return GRADE[prev.text.replace(/[^A-Za-z]/g, '') as Tier];
      return undefined;
    };
  }, [tl]);
  if (!metrics) return <AbsoluteFill style={{background: PAGE}} />;
  // the labels and the typed fixes at their sizes, fitted down only if the widest would pass its room
  const widest = (ls: string[], size: number, weight: number, track: number) => Math.max(...ls.map((l) => metrics.width(l, size, weight, track)));
  const sizes = {
    label: Math.min(LABEL_SIZE, (LABEL_SIZE * LABEL_ROOM) / widest(plan.cards.flatMap((c) => [...c.label, ...(c.alt ?? [])]), LABEL_SIZE, 700, TRACK)),
    note: Math.min(NOTE_SIZE, (NOTE_SIZE * NOTE_ROOM) / widest(plan.notes.flatMap((n) => n.lines.map((l) => l.words.join(' '))), NOTE_SIZE, 600, -0.005)),
  };

  // the board shakes 2 px as the briefs slam in, and jolts in the hook: 12 px on frame 0's rip, 5 px on each step, 10 px
  // on the slam (the type above it stays still)
  const sh = (t - T.F) / 0.24;
  const shake: P = sh > 0 && sh < 1 ? [2 * Math.sin(2 * Math.PI * 4.5 * sh) * (1 - sh), 2 * Math.cos(2 * Math.PI * 3.7 * sh) * (1 - sh)] : [0, 0];
  if (!cover) {
    for (const j of plan.jolts) {
      const f = Math.round((t - j.t0) * FPS);
      const k = j.keys.find((x) => x[0] === f);
      if (k) {
        shake[0] += k[1];
        shake[1] += k[2];
      }
    }
  }
  const angle = needle(plan, tl, t);
  // below y 840 a held card's label shows only while its last glyph ends by RAIL_X (its real width, scaled with the card)
  const states = plan.cards.map((c) => {
    const s = cardAt(plan, c, t);
    if (s.held && s.label > 0 && s.cy + 45 > 840) {
      const lw = widest(s.alt && c.alt ? c.alt : c.label, sizes.label, 700, TRACK);
      const end = s.cx + s.scale * (-lerp(CARD, TILE_W, s.m) / 2 + 104 + lw);
      s.label *= clamp01((RAIL_X + 6 - end) / 6);
    }
    return {c, s};
  });
  const resting = states.filter((x) => !x.s.held);
  const held = states.filter((x) => x.s.held);
  // the tray is empty once every card has been taken from it once: it fades out 0.4 s after the last first pickup
  const emptied = Math.max(...plan.cards.map((c) => Math.min(...plan.holds.filter((h) => h.card === c.id).map((h) => h.t0))));
  const trayOpacity = 1 - clamp01((t - (emptied + 0.6)) / 0.4);
  const cursor = cursorAt(plan, t);
  const press = plan.presses.some((x) => t >= x && t < x + 3 / FPS) ? 0.9 : 1;

  // the screenshot: pasted on "land?", thrown off on "Store" so the whole board is back before the question
  const pasteK = clamp01((t - T.paste) / (4 / FPS));
  const shotScale = t < T.paste ? 0 : lerp(1.04, 1, pasteK);
  const thrown = T.store;
  const dragDy = t > thrown ? cursorAt(plan, Math.min(t, thrown + 0.45))[1] - cursorAt(plan, thrown)[1] + Math.max(0, t - (thrown + 0.45)) * 1400 : 0;
  const dragDx = t > thrown ? cursorAt(plan, Math.min(t, thrown + 0.45))[0] - cursorAt(plan, thrown)[0] : 0;
  const shotOpacity = t < T.paste ? 0 : 1 - clamp01((t - (thrown + 0.38)) / 0.14);

  // the hook's type: "Mirror practice?" over the DEMOTED stamp from frame 0, the stamp turning into "D TIER" on the slam;
  // it is gone 2 frames after the first caption word ("a mirror") arrives, faded nearly out over them, so no frame
  // between the two is blank (hook review 2)
  const hookOn = cover || t < T.hookCut - 1e-6;
  const cardLine3 = cut === 'tiktok' ? (p.tiktok_cut?.card_line ?? plan.card[3]) : plan.card[2];

  const s0 = T.silence0;
  // the count stands only in the silence, gone before the next caption word arrives
  const count = t >= s0 + 0.15 && t < Math.min(T.silence1, T.next - 0.06) ? (t >= s0 + 1.0 ? '2' : '1') : null;
  const countAt = count === '2' ? s0 + 1.0 : s0 + 0.15;
  const countPop = easeOutCubic(clamp01((t - countAt) / 0.14));
  const bar = 258 * clamp01((t - s0) / 2.0);

  const typeStyle = (size: number, weight: number): React.CSSProperties => ({
    fontFamily: FONT,
    fontSize: size,
    fontWeight: weight,
    letterSpacing: `${TRACK}em`,
    lineHeight: 1.12,
    textAlign: 'center',
    whiteSpace: 'pre',
  });

  return (
    <AbsoluteFill style={{background: PAGE, fontFamily: FONT, color: INK}}>
      {/* the top zone: the hook, then the captions, the count through the silence, then the end card and the question */}
      {hookOn ? <HookType t={t} plan={plan} metrics={metrics} cover={cover} /> : null}
      {!cover ? (
        <Captions tl={tl} metrics={metrics} from={T.hookOut} theme={theme} skip={skip} stops={[s0 + 0.08, T.free - 0.02]} bottom={530} size={72} colorOf={colorOf} small={SMALL_H02} glue={GLUE_H02} pair={0.45} firm={T.caps} />
      ) : null}
      {count ? (
        <div style={{position: 'absolute', left: 0, width: W, bottom: H - 530, ...typeStyle(160, 800), lineHeight: 1, color: GRADE.A, transform: `scale(${lerp(0.7, 1, countPop)})`, transformOrigin: '50% 80%', opacity: countPop}}>
          {count}
        </div>
      ) : null}
      {t >= T.free - 0.05 ? (
        <EndCard t={t} t0={T.free - 0.05} lines={[plan.card[0], plan.card[1], cardLine3]} step={easeInOutCubic(clamp01((t - (T.which - 0.22)) / 0.25))} />
      ) : null}
      {t >= T.which ? (
        // the ask is the end's biggest line (review 2): the captions' size class, two lines, under the card stepped down
        // (the card steps up out of its way first, so the two never cross)
        <div
          style={{
            position: 'absolute',
            left: 0,
            width: W,
            bottom: H - ASK_BOTTOM,
            ...typeStyle(ASK_SIZE, 800),
            lineHeight: ASK_LH,
            color: INK,
            opacity: easeOutCubic(clamp01((t - T.which) / 0.15)),
            transform: `translateY(${(1 - easeOutCubic(clamp01((t - T.which) / 0.2))) * 14}px)`,
          }}
        >
          {plan.question.map((l, i) => (
            <div key={i}>{l}</div>
          ))}
        </div>
      ) : null}

      {/* the board, the tray and the hands on them, shaken together */}
      <div style={{position: 'absolute', left: 0, top: 0, width: W, height: H, transform: `translate(${shake[0]}px, ${shake[1]}px)`}}>
        {TIERS.map((tier) => {
          const y = ROW_Y[tier];
          const outline = Math.max(
            0,
            ...plan.lit.filter((l) => l.tier === tier && l.breath === undefined).map((l) => env(t, l.t0, l.t1, 0.08) * (l.hz ? 0.65 + 0.35 * Math.cos(2 * Math.PI * l.hz * (t - l.t0)) : 1)),
          );
          // a breath is drawn 6 px wide, as the hook's flashes are (3 px is a hairline on a phone)
          const breath = Math.max(
            0,
            ...plan.lit
              .filter((l) => l.tier === tier && l.breath !== undefined && t > l.t0 && t < l.t1)
              .map((l) => l.breath! * (0.5 - 0.5 * Math.cos((2 * Math.PI * (t - l.t0)) / (l.t1 - l.t0)))),
          );
          // D flinches as the tile shakes over C before the slam (hookDim)
          const dim = tier === 'D' && !cover ? hookDim(plan.hook, t) : 0;
          let pulse = tier === 'A' && t > T.riddleA && t < T.riddleA + 0.3 ? 1 + 0.08 * Math.sin((Math.PI * (t - T.riddleA)) / 0.3) : 1;
          // D's letter punches as the mirror is slammed in
          if (tier === 'D' && !cover && t >= plan.hook.slam - 1e-6 && t < plan.hook.slam + 0.25) pulse = keyed([[0, 1.18], [1, 1.25], [6, 1]], (t - plan.hook.slam) * FPS);
          // the hook's flashes: a slot filled for a few frames (A's ink on the rip, D's orange on the slam), an outline
          // drawn hard for a step (B, C) or held a moment (D)
          const fills: {a: number; color: string}[] = [];
          const lines: {a: number; w: number; color: string}[] = [];
          // the cover is frame 0 settled: A's green outline stays on it (the rip out of A), the jolt and the fills do not
          if (cover && tier === 'A') lines.push({a: 1, w: 6, color: GRADE.A});
          if (!cover) {
            if (breath > 0.001) lines.push({a: breath, w: 6, color: GRADE[tier]});
            for (const fl of plan.flashes) {
              if (fl.tier !== tier || t < fl.t0 - 1e-6) continue;
              if ('fill' in fl) {
                const a = keyed(fl.fill, (t - fl.t0) * FPS);
                if (a > 0.001) fills.push({a, color: fl.color});
              } else if (t < fl.t1) lines.push({a: clamp01((fl.t1 - t) / 0.08), w: fl.line, color: fl.color});
            }
          }
          return (
            <React.Fragment key={tier}>
              <div style={{position: 'absolute', left: SLOT_X0, top: y, width: BOARD_X1 - SLOT_X0, height: ROW_H, background: SLOT, borderRadius: 3}} />
              {fills.map((x, i) => (
                <div key={`f${i}`} style={{position: 'absolute', left: SLOT_X0, top: y, width: BOARD_X1 - SLOT_X0, height: ROW_H, background: x.color, opacity: x.a, borderRadius: 3}} />
              ))}
              {/* where the mirror sat in A, until the face-down card drops into its place (hook review 1: the 2 px grey
                  dashes vanished at phone size): ink at 35% while it is torn out and falls, then from the slam A's
                  green, pulsing 35 to 100% at 1.5 Hz, so with the sound off the frame reads "in D, and A is still empty" */}
              {tier === 'A' && t < T.riddleTier ? (
                <div
                  style={{
                    position: 'absolute',
                    left: TILE_X + 2,
                    top: y + ROW_H / 2 - TILE_H / 2,
                    width: TILE_W,
                    height: TILE_H,
                    border: `3px dashed ${!cover && t >= plan.hook.slam - 1e-6 ? GRADE.A : INK}`,
                    opacity: !cover && t >= plan.hook.slam - 1e-6 ? 0.675 - 0.325 * Math.cos(2 * Math.PI * 1.5 * (t - plan.hook.slam)) : 0.35,
                    borderRadius: 10,
                    boxSizing: 'border-box',
                  }}
                />
              ) : null}
              <div
                style={{
                  position: 'absolute',
                  left: BOARD_X0,
                  top: y,
                  width: LABEL_W,
                  height: ROW_H,
                  background: GRADE[tier],
                  borderRadius: 3,
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  transform: `scale(${pulse})`,
                }}
              >
                <span style={{fontFamily: FONT, fontWeight: 800, fontSize: 72, lineHeight: 1, color: LETTER_INK, marginTop: -4}}>{tier}</span>
              </div>
              {dim > 0 ? <div style={{position: 'absolute', left: BOARD_X0, top: y, width: BOARD_X1 - BOARD_X0, height: ROW_H, background: '#000', opacity: dim, borderRadius: 3}} /> : null}
              {outline > 0 ? (
                <div style={{position: 'absolute', left: BOARD_X0 - 3, top: y - 3, width: BOARD_X1 - BOARD_X0 + 6, height: ROW_H + 6, border: `3px solid ${GRADE[tier]}`, borderRadius: 5, boxSizing: 'border-box', opacity: outline}} />
              ) : null}
              {lines.map((x, i) => (
                <div key={`l${i}`} style={{position: 'absolute', left: BOARD_X0 - x.w, top: y - x.w, width: BOARD_X1 - BOARD_X0 + 2 * x.w, height: ROW_H + 2 * x.w, border: `${x.w}px solid ${x.color}`, borderRadius: 5, boxSizing: 'border-box', opacity: x.a}} />
              ))}
            </React.Fragment>
          );
        })}
        {/* the typed fixes, right of each tile */}
        {plan.notes.map((n) => {
          if (n.until !== undefined && t >= n.until) return null;
          const cy = ROW_Y[n.tier] + ROW_H / 2 + (n.tier === 'A' ? -6 : 0);
          const top = cy - (n.lines.length * NOTE_LH) / 2;
          return n.lines.map((l, i) => {
            const {text, typing} = typed(l, t);
            if (!text) return null;
            const caret = typing && Math.floor(t * 4) % 2 === 0;
            return (
              <div key={`${n.tier}${i}`} style={{position: 'absolute', left: n.x ?? NOTE_X, top: top + i * NOTE_LH, height: NOTE_LH, fontFamily: FONT, fontWeight: 600, fontSize: sizes.note, lineHeight: `${NOTE_LH}px`, color: GRADE[n.tier], whiteSpace: 'pre', letterSpacing: '-0.005em'}}>
                {text}
                {caret ? <span style={{display: 'inline-block', width: 3, height: 30, marginLeft: 2, background: GRADE[n.tier], verticalAlign: '-5px'}} /> : null}
              </div>
            );
          });
        })}
        {/* the two seconds, as a bar under the A's fix */}
        {t >= s0 ? <div style={{position: 'absolute', left: NOTE_X, top: ROW_Y.A + ROW_H / 2 - 6 + NOTE_LH + 9, width: bar, height: 6, borderRadius: 3, background: SAGE}} /> : null}

        {/* the tray: a gap stays where each card was taken, so it reads as what is left; once the last card has left
            it fades away, so 17 s of empty slots do not sit under the board (review 3) */}
        <div style={{opacity: trayOpacity}}>
          <div style={{position: 'absolute', left: TRAY.x0, top: TRAY.y0, width: TRAY.x1 - TRAY.x0, height: TRAY.y1 - TRAY.y0, background: TRAY_BG, borderRadius: 8}} />
          {TRAY_X.map((x, i) => (
            <div key={i} style={{position: 'absolute', left: x, top: TRAY_CY - CARD / 2, width: CARD, height: CARD, borderRadius: 10, border: '2px dashed rgba(242,242,242,0.10)', boxSizing: 'border-box'}} />
          ))}
        </div>
        {resting.map(({c, s}) => (
          <CardView key={c.id} c={c} s={s} angle={angle} labelSize={sizes.label} />
        ))}

        {/* Hear it back, pasted like a screenshot */}
        {t >= T.paste ? (
          <div
            style={{
              position: 'absolute',
              left: SHOT_X + dragDx,
              top: SHOT_Y + dragDy,
              width: SHOT_W,
              height: SHOT_H,
              borderRadius: 12,
              overflow: 'hidden',
              background: '#fdfdfd',
              boxShadow: '0 10px 30px rgba(0,0,0,0.55), 0 0 0 2px rgba(0,0,0,0.25)',
              transform: `rotate(-1.5deg) scale(${shotScale})`,
              opacity: shotOpacity,
            }}
          >
            <Img
              src={staticFile(HEAR.src)}
              style={{position: 'absolute', left: -HEAR.crop.x * SHOT_K, top: -HEAR.crop.y * SHOT_K, width: HEAR.w * SHOT_K, height: HEAR.h * SHOT_K}}
            />
            <svg width={SHOT_W} height={SHOT_H} style={{position: 'absolute', left: 0, top: 0, overflow: 'visible'}}>
              {t >= T.ring1 ? <Ring cx={MARK_SAGE[0] * SHOT_K} cy={MARK_SAGE[1] * SHOT_K} rx={30} ry={52} p={clamp01((t - T.ring1) / 0.3)} seed={1.3} /> : null}
              {t >= T.ring2 ? <Ring cx={MARK_GREY[0] * SHOT_K} cy={MARK_GREY[1] * SHOT_K} rx={28} ry={50} p={clamp01((t - T.ring2) / 0.3)} seed={4.1} /> : null}
            </svg>
          </div>
        ) : null}

        {/* frames 0 and 1: a ghost of the mirror 30 px back along its yank out of A's slot, at 25%, so the start shows which
            way it is going (hook review 1); one, not two, and none on the cover, where a still has no motion to explain it
            (hook review 2: at 390 px the two read as a grey smudge) */}
        {!cover && frame <= 1
          ? held
              .filter((x) => x.c.id === 'mirror')
              .map(({c, s}) => {
                const [gx, gy, k] = yankBack([s.cx, s.cy], 30);
                return (
                  <div key="ghost" style={{opacity: 0.25}}>
                    <CardView c={c} s={{...s, cx: gx, cy: gy, rot: lerp(s.rot, PLACE.mirror.tilt, k), shadow: 0, cracked: 0}} angle={angle} labelSize={sizes.label} />
                  </div>
                );
              })
          : null}
        {held.map(({c, s}) => (
          <CardView key={c.id} c={c} s={s} angle={angle} labelSize={sizes.label} />
        ))}
        {/* the voice's sound rings ("can't", "hear"): what passes the tile's top edge comes back off it as the reflected
            arc, from the cursor's image under the edge */}
        {plan.waves.map((wv, i) => {
          const u = (t - wv.t0) / WAVE_S;
          if (cover || u < 0 || u >= 1) return null;
          const rr = lerp(20, 160, clamp01(u / 0.85));
          const a = 1 - clamp01((u - 0.6) / 0.4);
          const [x, y] = wv.at;
          return (
            <svg key={`w${i}`} width={W} height={H} style={{position: 'absolute', left: 0, top: 0, opacity: a}}>
              <defs>
                <clipPath id={`wave${i}`}>
                  <rect x={0} y={0} width={W} height={wv.wall} />
                </clipPath>
              </defs>
              <g clipPath={`url(#wave${i})`} fill="none" stroke={INK} strokeWidth={3}>
                <circle cx={x} cy={y} r={rr} />
                <circle cx={x} cy={2 * wv.wall - y} r={rr} />
              </g>
            </svg>
          );
        })}
        {/* a tap's ink ring on the glass ("hear", "you") */}
        {plan.rings.map((r0, i) => {
          const u = (t - r0) / 0.32;
          if (cover || u < 0 || u >= 1) return null;
          const [x, y] = cursorAt(plan, r0);
          const d = lerp(40, 140, easeOutCubic(u));
          return <div key={`r${i}`} style={{position: 'absolute', left: x - d / 2, top: y - d / 2, width: d, height: d, borderRadius: '50%', border: `3px solid ${INK}`, boxSizing: 'border-box', opacity: 1 - u}} />;
        })}
        <Cursor x={cursor[0]} y={cursor[1]} press={press} />
      </div>
      {children}
    </AbsoluteFill>
  );
};

/** The ask: 66 px, two lines, its last line ending at y 540, clear of A's outline at y 557. */
const ASK_SIZE = 66;
const ASK_LH = 1.04;
const ASK_BOTTOM = 540;

/** The end card from "Free": its three lines at [50, 66, 40] px ending at y 446; on "Which" (`step` 0 to 1) they step down
 * to [34, 46, 30] and rise to end 8 px above the ask, so the card stands in y 270 to 395 over the ask. */
const EndCard: React.FC<{t: number; t0: number; lines: string[]; step: number}> = ({t, t0, lines, step}) => {
  const full: [number, number][] = [
    [50, 700],
    [66, 800],
    [40, 700],
  ];
  const small = [34, 46, 30];
  const bottom = lerp(446, ASK_BOTTOM - 2 * ASK_SIZE * ASK_LH - 8, step);
  return (
    <div style={{position: 'absolute', left: 0, width: W, bottom: H - bottom, display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 2}}>
      {lines.map((l, i) => {
        const k = easeOutCubic(clamp01((t - (t0 + i * 0.08)) / 0.22));
        return (
          <div
            key={i}
            style={{
              fontFamily: FONT,
              fontSize: lerp(full[i][0], small[i], step),
              fontWeight: full[i][1],
              lineHeight: 1.1,
              letterSpacing: `${TRACK}em`,
              color: i === 2 ? 'rgba(242,242,242,0.78)' : INK,
              whiteSpace: 'pre',
              opacity: k,
              transform: `translateY(${(1 - k) * 10}px)`,
            }}
          >
            {l}
          </div>
        );
      })}
    </div>
  );
};

/** The hook's type (hookwork/pick.md, measured there in Lexend 800 for the 260 px top zone): "Mirror practice?" at 88 px,
 * its highest glyph at y 272, still; under it a rubber stamp, 132 px capitals in a 6 px border (radius 10, padding 22 by 14),
 * turned -2.5 degrees, its turned box ending at y 530. The stamp is ink, not red (red is F on this board): DEMOTED is
 * punched in on frames 0, 2 and 4 (1.12, 0.97, 1.0), re-punched on "Demoted" (1.0, 1.1, 1.0), and on the slam frame it
 * becomes "D TIER" in D's orange about the same centre, punched again: the first orange in the video. */
const HOOK_LINE = 88;
/** The line's cap top; its i dots and question mark stand 9 px higher, so its first glyph is at y 272 (measured on the render). */
const HOOK_TOP = 281;
const STAMP = {size: 132, border: 6, padX: 22, padY: 14, tilt: -2.5, bottom: 530};
const HookType: React.FC<{t: number; plan: Plan; metrics: Metrics; cover: boolean}> = ({t, plan, metrics, cover}) => {
  const H = plan.hook;
  const [line, before, after] = plan.hookType;
  const swapped = !cover && t >= H.slam - 1e-6;
  const word = swapped ? after : before;
  const color = swapped ? GRADE.D : INK;
  let k = 1;
  // on "tier" the stamp shakes 6 px for 3 frames as the hand presses the tile home, then drifts up to 1.03 until the
  // type's exit, which lifts it on to 1.1 while the line and the stamp rise 56 px and fade (hook review 1: the switch
  // fills the silence after "tier" instead of following it), still there at 25% and 13% on the first caption's first 2
  // frames and gone on the third (hook review 2: the frame between them was blank)
  let jx = 0;
  let jy = 0;
  let rise = 0;
  let fade = 1;
  if (!cover) {
    if (swapped) k = keyed([[0, 1.12], [2, 0.97], [4, 1]], (t - H.slam) * FPS);
    else if (t >= H.s2 - 1e-6) k = keyed([[0, 1], [2, 1.1], [4, 1]], (t - H.s2) * FPS);
    else k = keyed([[0, 1.12], [2, 0.97], [4, 1]], t * FPS);
    const fT = Math.round((t - H.tier) * FPS);
    const shake: Record<number, [number, number]> = {0: [6, -2], 1: [-6, 2], 2: [3, -1]};
    if (shake[fT]) [jx, jy] = shake[fT];
    const drift0 = H.tier + 3 / FPS;
    if (t > drift0) k *= 1 + 0.03 * easeInOutSine((t - drift0) / (H.exit - drift0));
    const e = easeInQuad(clamp01((t - H.exit) / (H.cut - H.exit)));
    k *= 1 + 0.07 * e;
    rise = -56 * e;
    fade = 1 - e;
  }
  const box = (w: string) => {
    const tw = metrics.width(w, STAMP.size, 800, TRACK);
    return {tw, w: tw + 2 * (STAMP.padX + STAMP.border), h: metrics.capRatio * STAMP.size + 2 * (STAMP.padY + STAMP.border)};
  };
  // the centre is set by the first stamp's turned box, so the swap stamps over the same place
  const b0 = box(before);
  const a = (Math.abs(STAMP.tilt) * Math.PI) / 180;
  const cy = STAMP.bottom - (b0.w * Math.sin(a) + b0.h * Math.cos(a)) / 2;
  const b = box(word);
  return (
    <>
      <div
        style={{
          position: 'absolute',
          left: 0,
          width: W,
          top: HOOK_TOP - metrics.capTop * HOOK_LINE,
          fontFamily: FONT,
          fontWeight: 800,
          fontSize: HOOK_LINE,
          lineHeight: 1,
          letterSpacing: `${TRACK}em`,
          textAlign: 'center',
          whiteSpace: 'pre',
          color: INK,
          opacity: fade,
          transform: `translateY(${rise}px)`,
        }}
      >
        {line}
      </div>
      <div
        style={{
          position: 'absolute',
          left: W / 2 - b.w / 2,
          top: cy - b.h / 2,
          width: b.w,
          height: b.h,
          border: `${STAMP.border}px solid ${color}`,
          borderRadius: 10,
          boxSizing: 'border-box',
          transform: `translate(${jx}px, ${jy + rise}px) rotate(${STAMP.tilt}deg) scale(${k})`,
          transformOrigin: '50% 50%',
          opacity: fade,
        }}
      >
        <div
          style={{
            position: 'absolute',
            left: STAMP.padX,
            top: STAMP.padY - metrics.capTop * STAMP.size,
            fontFamily: FONT,
            fontWeight: 800,
            fontSize: STAMP.size,
            lineHeight: 1,
            letterSpacing: `${TRACK}em`,
            whiteSpace: 'pre',
            color,
          }}
        >
          {word}
        </div>
      </div>
    </>
  );
};
