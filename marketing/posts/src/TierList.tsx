import React, {useMemo} from 'react';
import {AbsoluteFill, Img, staticFile, useCurrentFrame} from 'remotion';
import {Captions} from './Captions';
import {lines as splitLines, post, Post} from './data';
import {FONT} from './fonts';
import {useMetrics} from './metrics';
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
const REST: P = [820, 1478];
const WATCH: P = [906, 598];
/** h02's 2.0 s silence after "Finish the sentence.", in take seconds, measured energy to energy at -45 dBFS (launch scratch
 * hq02/r1/gap2.py on the round 2 edit, hq02/r2/take/h02.wav: 2.004 s; 1.992 s at -50). */
const TAKE_SILENCE: [number, number] = [29.398, 31.402];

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
type Lit = {tier: Tier; t0: number; t1: number};
/** A resting card pressed by the cursor: it swells to 1 + amp from t0 and is back to 1 by t1 (`rise`: seconds to the peak;
 * `origin`: where across the card it swells from, 0 left to 1 right, 0.5 if unset). */
type Poke = {card: CardId; t0: number; t1: number; amp: number; rise?: number; origin?: number};
/** A held card hovering over a row it will not land in: lifted a little more, its shadow deeper. */
type Lift = {card: CardId; t0: number; t1: number};
/** A card turned over quickly in hand to change what it says: `to` is the label after the turn (0 its own, 1 its `alt`). */
type Swap = {card: CardId; at: number; to: 0 | 1};
type NoteLine = {words: string[]; at: number[]};
/** A typed fix (or the C's source tag), right of its tile; `until`: erased then, for the line that replaces it; `x`: its
 * left edge where it is not NOTE_X. */
type Note = {tier: Tier; lines: NoteLine[]; until?: number; x?: number};

type Plan = {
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
  hook: string[];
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

  // the cues, all on the take's word starts (round 2 order: C, the riddle card left face down in A, C's reason, F, the
  // mirror's A fake-out into D, the hands' A fake-out into B, A turned over in place, F and back, the ask)
  const t = {
    C: on('C tier'),
    Cland: on('C tier') + 0.15,
    riddleA: on('A tier', 1),
    riddleTier: tl.words[idx('A tier', 1) + 1].t,
    nothing: on('nothing', 1),
    study: on('One classic study'),
    faster: on('faster talkers'),
    more: on('more credible'),
    cred: on('credible'),
    slowOnly: on('Slow down only'),
    picture: on('Picture them naked'),
    F: on('F tier', 1),
    better: on('Better'),
    mirror: on('Mirror practice'),
    D: on('D tier'),
    hear: on('hear you'),
    record: on('Record'),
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
    // the captions take over from here (the hook's own chunk ends on "The"), and the hook's type stands to the last
    // frame before the first caption frame, then cuts, with no crossfade under the captions
    hookOut: on('The A tier') - 1 / FPS,
    hookCut: Math.ceil(on('The A tier') * FPS - 1e-6) / FPS,
    end: tl.end,
  };

  const dial = C('dial');
  const pause = C('pause');
  const brief = C('briefs');
  const mirror = C('mirror');
  const hands = C('hands');
  // frame 0: the dial already in flight, lifted off its tray slot and moving up the board (review 2)
  const r = new Route(cursorFor([trayCenter(dial)[0], 1300], 0));
  const shakes: Shake[] = [];
  const holds: Hold[] = [];
  const lit: Lit[] = [];
  const pokes: Poke[] = [];
  const lifts: Lift[] = [];
  const swaps: Swap[] = [];
  const presses: number[] = [];
  /** Over A's empty right half, clear of the face-down card in A's slot: where a held card hovers when it tries for A. */
  const overA: P = [796, ROW_Y.A + ROW_H / 2 - 4];

  // 1. The hook: Slow down in flight from frame 0, up the board to hover over A by "slow" (A lights as it arrives),
  //    hesitating there (a tilt each way, a bob), then dragged down past B on the spoken C, landing 5 px low in C with
  //    the heavy settle as "C tier" stamps in.
  const aHover = cursorFor(rowCenter('A'), 1);
  const hover0 = on('slow');
  r.go(aHover, -0.2, hover0 + 0.05, 50, easeInOutSine);
  const drag0 = t.Cland - 0.31;
  shakes.push({t0: hover0 - 0.05, t1: drag0, amp: 1.5, bob: 9, tilt: 3});
  const cIn = slotCenter(dial);
  r.go(cursorFor([cIn[0], cIn[1] + 5], 1), drag0, t.Cland, 30, easeInOutCubic);
  holds.push({card: 'dial', t0: -10, t1: t.Cland, dest: 'slot', settle: 'heavy', scale: 1.1});
  lit.push({tier: 'A', t0: hover0 - 0.08, t1: drag0});
  lit.push({tier: 'C', t0: drag0 + 0.14, t1: t.Cland + 0.18});

  // 2. The riddle: the face-down card carried up and dropped into A on "tier?", and left there, face down, until "Pause
  //    for effect?" turns it over in place: A holds the open question for 22 s (review 2).
  const pauseTray = cursorFor(trayCenter(pause), 0);
  const pick1 = Math.max(t.Cland + 0.32, t.riddleA - 0.36);
  r.go(pauseTray, t.Cland + 0.06, pick1 - 0.03, 70);
  presses.push(pick1);
  const pauseIn = cursorFor(slotCenter(pause), 1);
  r.go(pauseIn, pick1 + 0.04, t.riddleTier, -110);
  holds.push({card: 'pause', t0: pick1, t1: t.riddleTier, dest: 'slot', settle: 'normal', flip: t.flip});
  lit.push({tier: 'A', t0: t.riddleA - 0.12, t1: t.riddleTier + 0.22});
  // the hand stays on it through "Two seconds of nothing." and taps it on "nothing"
  shakes.push({t0: t.riddleTier + 0.1, t1: t.nothing + 0.3, amp: 1.4});
  presses.push(t.nothing);
  pokes.push({card: 'pause', t0: t.nothing, t1: t.nothing + 0.32, amp: 0.05});

  // 3. C's reason, the hand on the dial from "One classic study": on "faster" it presses the tile, which pops to 1.25,
  //    and the needle slams to the fast end with the tick; it settles on "credible".
  const dialAt = cursorFor(slotCenter(dial), 1);
  r.go(dialAt, t.nothing + 0.34, t.study - 0.04, -60);
  presses.push(t.study);
  shakes.push({t0: t.study + 0.05, t1: t.more - 0.05, amp: 1.6});
  presses.push(t.faster);
  // it swells from a quarter across, so it covers neither C's letter on its left nor the typed tag on its right
  pokes.push({card: 'dial', t0: t.faster, t1: t.faster + 0.6, amp: 0.25, rise: 0.07, origin: 0.25});

  // 4. On "more credible" the hand fetches the briefs, so a card is in the air while C's fix types; it holds them low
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

  // 5. FAKE-OUT: on "Better" the hand takes the mirror and holds it low, rising slowly from the tray with its label still
  //    hidden, while F's fix types beside the briefs; on "Mirror" it swings up over A's empty half (A lit, lifted), and
  //    on the spoken D it is slammed down into D. Nothing placed is ever under it (review 2).
  const pickM = t.better + 0.34;
  r.go(cursorFor(trayCenter(mirror), 0), t.better - 0.02, pickM - 0.03, 50);
  presses.push(pickM);
  // along the empty slots, clear of the hands still in the tray
  r.go(lane(430), pickM + 0.05, t.mirror - 0.03, 20, easeInOutSine);
  shakes.push({t0: pickM + 0.15, t1: t.mirror, amp: 1.6, wobble: 5});
  const mirUp = t.mirror + 0.42;
  // bowed right, so the swing crosses the typed fixes rather than the tiles' names
  r.go(cursorFor(overA, 1), t.mirror - 0.02, mirUp, 170, easeInOutCubic);
  const mirDrop = t.D - 0.16;
  shakes.push({t0: mirUp, t1: mirDrop, amp: 1.5, bob: 6, tilt: 2.5});
  lifts.push({card: 'mirror', t0: mirUp - 0.15, t1: mirDrop});
  r.go(cursorFor(slotCenter(mirror), 1), mirDrop, t.D + 0.06, 20, easeInQuad);
  holds.push({card: 'mirror', t0: pickM, t1: t.D + 0.06, dest: 'slot', settle: 'slam'});
  lit.push({tier: 'A', t0: mirUp - 0.2, t1: mirDrop});
  lit.push({tier: 'D', t0: mirDrop + 0.06, t1: t.D + 0.3});
  // "a mirror can't hear you": a tap on the mirror
  shakes.push({t0: t.D + 0.3, t1: t.record - 0.05, amp: 1.2});
  presses.push(t.hear);
  pokes.push({card: 'mirror', t0: t.hear, t1: t.hear + 0.3, amp: 0.07});

  // 6. On "Record" the hand takes the hands and holds them low through D's fix; on "Talk with your hands?" they swing up
  //    over A's empty half (A?), and drop one row into B on the spoken B.
  const pickH = t.record + 0.34;
  r.go(cursorFor(trayCenter(hands), 0), t.record - 0.02, pickH - 0.03, -40);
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

  // 7. The face-down card is turned over where it lies on "Pause" (the swish), and pressed home in A on the spoken A with
  //    the tok and the app's ding.
  const pauseAt = cursorFor(slotCenter(pause), 1);
  r.go(pauseAt, t.count - 0.2, t.flip - 0.06, -50);
  presses.push(t.flip);
  shakes.push({t0: t.flip + 0.1, t1: t.mid - 0.05, amp: 1.2});
  presses.push(t.A);
  pokes.push({card: 'pause', t0: t.A, t1: t.A + 0.34, amp: 0.07, rise: 0.05});
  lit.push({tier: 'A', t0: t.A - 0.2, t1: t.A + 0.3});

  // 8. "Mid-sentence?": picked back up and taken down over F's right half, clear of the briefs, turned to read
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

  // 9. The silence: the cursor watches from beside the board; only its tremor, the count, the typed line and the bar move.
  r.go(WATCH, t.sent2 + 0.15, t.sent2 + 0.7, -40);
  shakes.push({t0: t.silence0 - 0.3, t1: t.silence1, amp: 1.6});

  // 10. The bridge: Hear it back pasted on "land?" (a press), each mark ringed with the hand resting on the card's track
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

  // 11. "Which one did I rank wrong?": on "rank" the hand picks Slow down, the hook's call, up out of C and lifts it
  //     toward A (A lit), hesitating, never dropped: the argument reopens over the loop back to frame 0's flight to A.
  r.go(dialAt, t.store + 0.55, t.rank - 0.03, -50);
  presses.push(t.rank);
  // 10 px right as it rises, so the lifted card clears C's letter
  r.go(cursorFor([cIn[0] + 10, cIn[1] - 16], 1), t.rank + 0.04, t.rank + 0.6, 0, easeOutCubic);
  shakes.push({t0: t.rank + 0.6, t1: t.end + 1, amp: 1.4, bob: 3, tilt: 2.5});
  lifts.push({card: 'dial', t0: t.rank, t1: t.end + 60});
  holds.push({card: 'dial', t0: t.rank, t1: t.end + 60, dest: 'slot', settle: 'normal', never: true});
  lit.push({tier: 'A', t0: t.rank + 0.2, t1: t.end + 60});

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
  for (const x of presses) sfx.push({src: 'audio/tier/tick.mp3', at: x - MP3, volume: 0.55});
  for (const h of holds) {
    if (h.never || h.t1 < 0 || h.t1 > tl.end) continue;
    if (h.dest === 'tray') sfx.push({src: 'audio/tier/tok.wav', at: h.t1, volume: 0.3});
    else sfx.push({src: h.card === 'briefs' ? 'audio/tier/tok-f.wav' : 'audio/tier/tok.wav', at: h.t1, volume: h.card === 'briefs' ? 0.75 : h.card === 'dial' || h.card === 'mirror' ? 0.7 : 0.6});
  }
  sfx.push({src: 'audio/tier/swish.wav', at: t.flip, volume: 1});
  sfx.push({src: 'audio/tier/swish.wav', at: f2In - 0.16, volume: 0.45});
  sfx.push({src: 'audio/tier/swish.wav', at: f2Out + 0.02, volume: 0.45});
  sfx.push({src: 'audio/tier/tok.wav', at: t.A, volume: 0.55});
  sfx.push({src: 'audio/tier/ding.mp3', at: t.A - MP3, volume: 0.5});
  sfx.push({src: 'audio/tier/tok.wav', at: t.paste, volume: 0.35});
  for (const c of COUNT) sfx.push({src: 'audio/tier/tick.mp3', at: s0 + c - MP3, volume: 0.08});

  const hook = beatLines(p, 'tier: hook');
  const card = beatLines(p, 'tier: cta');
  const question = beatLines(p, 'tier: ask');
  return {route: r, shakes, holds, lit, pokes, lifts, swaps, presses, notes, sfx, t, cards, hook, card, question};
}

/** When "1" and "2" count in the silence, seconds after it starts. */
const COUNT = [0.15, 1.0];

// ---------------------------------------------------------------------------------------------------------------
// Where everything is at time t.

const env = (t: number, t0: number, t1: number, ramp = 0.12) => clamp01(Math.min((t - t0) / ramp, (t1 - t) / ramp));

function cursorAt(plan: Plan, t: number): P {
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
type CardState = {cx: number; cy: number; m: number; face: number; flipX: number; scale: number; rot: number; held: boolean; shadow: number; label: number; alt: 0 | 1; origin?: number};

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
    rot: lerp(3 * Math.tanh(vx / 420), restRot, easeOutCubic(clamp01(f / 5))),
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
        </>
      )}
    </div>
  );
};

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
      <Sound tl={tl} p={p} bed={{src: 'audio/h02-bed.flac', onsets: H02_BED_ONSETS, fadeIn: 0}} hold={hold} sfx={plan.sfx} levels={{open: 0.35, under: 0.19}} shape={H02_SILENCE_BED} />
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

/** h02's bed: public/audio/h02-bed.flac (launch scratch hq02/r2/bed/build_bed3.py), its chord onsets (rv1fix/onsets.py on that file). */
const H02_BED_ONSETS = [0.15, 1.3, 2.67, 3.91, 4.67, 6.51, 7.2, 7.85, 9.12, 11.73, 13.02, 14.34, 15.27, 16.93, 19.56, 22.17, 23.52, 24.78, 26.73, 29.34, 31.89, 34.56, 35.91, 37.17, 40.01];

/** The silence's bed (review 2): the held D, which attacks just before the silence and decays about 20 dB across it,
 * held flat at about 6 dB under its old average instead (-32 dBFS in the master), from just after "sentence." until just before G under "Not sure
 * where" ([video s, dB], hq02/r2/bed/envelope.py on h02-bed.flac). The room goes quiet but never dead. */
const H02_SILENCE_BED: [number, number][] = [
  [29.36, 0], [29.42, -14.6], [29.5, -15], [29.58, -13.5], [29.66, -12.5], [29.74, -12], [29.82, -11.4], [29.9, -10.4], [29.98, -9.5],
  [30.06, -8.7], [30.14, -7.9], [30.22, -6.6], [30.3, -5.1], [30.38, -4], [30.46, -2.7], [30.54, -1.5], [30.62, -0.7], [30.7, 0.3],
  [30.78, 1.1], [30.86, 1.3], [30.94, 1.8], [31.02, 1.7], [31.1, 2], [31.18, 2.5], [31.26, 3.1], [31.34, 3.2], [31.42, 3.1], [31.5, 3.5],
  [31.58, 4.4], [31.66, 4.7], [31.74, 5.8], [31.88, 5.8], [31.93, 0],
];

const TierStage: React.FC<{p: Post; tl: Timeline; plan: Plan; cover: boolean; cut?: 'tiktok'; children: React.ReactNode}> = ({p, tl, plan, cover, cut, children}) => {
  const frame = useCurrentFrame();
  const t = frame / FPS;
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

  // the board shakes 2 px as the briefs slam in
  const sh = (t - T.F) / 0.24;
  const shake: P = sh > 0 && sh < 1 ? [2 * Math.sin(2 * Math.PI * 4.5 * sh) * (1 - sh), 2 * Math.cos(2 * Math.PI * 3.7 * sh) * (1 - sh)] : [0, 0];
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
  const cursor = cover ? REST : cursorAt(plan, t);
  const press = plan.presses.some((x) => t >= x && t < x + 3 / FPS) ? 0.9 : 1;

  // the screenshot: pasted on "land?", thrown off on "Store" so the whole board is back before the question
  const pasteK = clamp01((t - T.paste) / (4 / FPS));
  const shotScale = t < T.paste ? 0 : lerp(1.04, 1, pasteK);
  const thrown = T.store;
  const dragDy = t > thrown ? cursorAt(plan, Math.min(t, thrown + 0.45))[1] - cursorAt(plan, thrown)[1] + Math.max(0, t - (thrown + 0.45)) * 1400 : 0;
  const dragDx = t > thrown ? cursorAt(plan, Math.min(t, thrown + 0.45))[0] - cursorAt(plan, thrown)[0] : 0;
  const shotOpacity = t < T.paste ? 0 : 1 - clamp01((t - (thrown + 0.38)) / 0.14);

  // the hook: "Told to slow down?" alone from frame 0, its verdict's line kept empty until "C tier" stamps in on the
  // frame the dial lands; it cuts on the frame before the first caption word, with no crossfade under the captions
  const hookOn = cover || t < T.hookCut - 1e-6;
  const stampF = (t - T.Cland) * FPS;
  const stamped = cover || stampF >= 0;
  const stamp = cover ? 1 : keyed([[0, 1.28], [2, 0.96], [4, 1]], stampF);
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
      {hookOn ? (
        <div style={{position: 'absolute', left: 0, width: W, bottom: H - 530, display: 'flex', flexDirection: 'column', alignItems: 'center'}}>
          <div style={{...typeStyle(76, 800), color: INK}}>{plan.hook[0]}</div>
          <div style={{...typeStyle(110, 800), color: GRADE.C, lineHeight: 1.02, opacity: stamped ? 1 : 0, transform: `scale(${stamp})`}}>{plan.hook[1]}</div>
        </div>
      ) : null}
      {!cover ? (
        <Captions tl={tl} metrics={metrics} from={T.hookOut} theme={theme} skip={skip} stops={[s0 + 0.08, T.free - 0.02]} bottom={530} size={72} colorOf={colorOf} small={SMALL_H02} glue={GLUE_H02} pair={0.45} />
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
          const outline = Math.max(0, ...plan.lit.filter((l) => l.tier === tier).map((l) => env(t, l.t0, l.t1, 0.08)));
          const pulse = tier === 'A' && t > T.riddleA && t < T.riddleA + 0.3 ? 1 + 0.08 * Math.sin((Math.PI * (t - T.riddleA)) / 0.3) : 1;
          return (
            <React.Fragment key={tier}>
              <div style={{position: 'absolute', left: SLOT_X0, top: y, width: BOARD_X1 - SLOT_X0, height: ROW_H, background: SLOT, borderRadius: 3}} />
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
              {outline > 0 ? (
                <div style={{position: 'absolute', left: BOARD_X0 - 3, top: y - 3, width: BOARD_X1 - BOARD_X0 + 6, height: ROW_H + 6, border: `3px solid ${GRADE[tier]}`, borderRadius: 5, boxSizing: 'border-box', opacity: outline}} />
              ) : null}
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

        {held.map(({c, s}) => (
          <CardView key={c.id} c={c} s={s} angle={angle} labelSize={sizes.label} />
        ))}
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
