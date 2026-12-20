import {lines, Post, URL_LINE} from './data';
import type {Metrics} from './metrics';
import {C, LAYOUT, TRACK, W} from './tokens';

// A post is a list of scenes, one per beat of posts.json. A scene is the
// beat's stage type (its on_screen_text, read from the file) over a stack of
// elements: real captures, drawings on the stage, the pill. An element that
// stands in two scenes in a row is one element: it moves to its new place
// instead of leaving and arriving again, and its clip plays on.

export type Box = {x: number; y: number; w: number; h: number};

/** When something happens: seconds from the element's first scene, a caption word, or a scene's start. */
export type Cue = number | {word: string; n?: number; dt?: number} | {scene: number; dt?: number};

/** Where a card looks inside its picture: a source point brought to the card's centre, and a zoom. */
export type View = {cx: number; cy: number; zoom: number};

export type ClipKey = {at: Cue; clip: number; tap?: [number, number]};
/**
 * A ring on a region of a capture; `mark` draws a highlighter wash on the words instead (no edge to cut a neighbour, review 2, L3).
 * `underline` draws the box itself as the transcript's filler mark, growing left to right in `color` (Fillers' tone by default),
 * as components/InteractiveTranscript.tsx draws it (posts review final, H1).
 */
export type Ring = {box: Box; at?: Cue; radius?: number; pad?: number; mark?: boolean; underline?: boolean; color?: string};

export type El = {
  key: string;
  kind: 'card' | 'phone' | 'draw' | 'fan' | 'pill' | 'icon';
  /** A real capture of the app. */
  app?: boolean;
  /** The capture's visible part shows a made-up result number (a score, a count, a time): its scene carries "Example numbers" (review 2, L4). */
  nums?: boolean;
  src?: string;
  /** Source size in px. */
  px?: [number, number];
  /** The region of the source the card shows (source px); the whole source by default. */
  crop?: Box;
  /**
   * `then`: once the clip reaches `at` (clip seconds), the card shows `src` instead: a still, or a clip that plays
   * on from its first frame and holds at `hold` (d04's glance landing running into Demos at rest, posts review final, H1).
   */
  video?: {keys: ClipKey[]; holdFrame?: number; then?: {src: string; at: number; hold?: number}};
  view?: View;
  /** Slow push inside the scene: the zoom grows by this much over the scene. */
  drift?: number;
  ring?: Ring;
  /** More rings, each arriving on its own cue and staying. */
  rings?: Ring[];
  /** Arrives rising from below, as a sheet does. */
  rise?: boolean;
  /** The crop moves to this box over the scene: a slow scroll down a screen. */
  scrollTo?: Box;
  /** Mask the picture's top and bottom edges, marks included (a scroll's edges, review 2, L1). */
  fade?: boolean | [number, number];
  arrow?: {to: [number, number]; at?: Cue};
  /** Corner radius in video px, for a crop that is itself a card (its own corners). */
  radius?: number;
  /** Taps on a still, at a point in source px. */
  taps?: {at: Cue; xy: [number, number]}[];
  /** The element arrives here (its first scene only); the scene start by default. */
  enter?: Cue;
  /** Width cap in video px. */
  maxW?: number;
  /** A drawing on the stage and its props. */
  draw?: string;
  props?: Record<string, unknown>;
  /** Natural size of a drawing or a fan. */
  size?: [number, number];
  /** Sources of a fan. */
  srcs?: string[];
  /**
   * A line of app text set from the capture's own pixels and re-broken at a
   * word space: each piece is a region of the source (`box`) placed at `at`
   * on a canvas of `canvas` source px, all at one scale, so a quote the app
   * sets on one 390 px line stands at 40 px or more (posts review 3, M2).
   * Rings take canvas px.
   */
  pieces?: {box: Box; at: [number, number]}[];
  canvas?: [number, number];
  /** Pieces only: each row of pieces (one `at` y) rises in on its own, from `at` seconds after the element's first scene, `step` apart (posts review final, H1). */
  rowsIn?: {at: number; step: number; dur?: number};
  /** A scroll whose end is set on whole lines: once it stops, its edge masks clear (posts review 3, L2). */
  settle?: boolean;
  /**
   * A light veil of the stage's white over a region of the capture (source px), with holes where the marks the
   * beat is about stand, so they read and the rest falls back; the capture itself is never repainted (h01's
   * Hear it back track: the pink filler ticks have no key in its crop, h01 review of 20 Dec). Fades in from `at`.
   */
  veil?: {box: Box; holes: Box[]; at?: Cue; opacity?: number};
};

export type LineStyle = {size: number; weight: number; color: string; track?: number; lh?: number; gapAfter?: number};
export type TextStyle = 'hook' | 'stage' | 'big' | 'list' | 'quote' | 'example' | 'quiet' | 'since' | 'ask' | 'note' | 'said' | 'card';

export type Scene = {
  els: El[];
  /** The type style; 'hook' for the first scene, 'stage' after (a note on a voiced post). */
  text?: TextStyle;
  /** Lines of on_screen_text this scene does not set as type (they are drawn instead, or the captions say them). */
  skipLines?: number[];
  /** Set none of the beat's lines: the caption or a card already says them (review 1, M12). */
  noType?: boolean;
  /** Stack the elements from the top of the picture band, or centred in it (the default). */
  align?: 'top' | 'centre';
  /**
   * 'safe' (the default): the stack fits the payoff band, y 884 to 1244, so
   * every number it shows is clear of both apps' buttons and caption block
   * (review 2, H1). 'band': a picture with nothing to read below y 1248
   * (Demos, a wave, the flame, the recorder) may run on to y 1880.
   * 'full': a beat whose captions step aside (`noCaptions`) and that sets
   * no type: its stack stands centred in y 360 to 1244, the text box and
   * the payoff band together, everything in it left of x 880 (h01's
   * before and after, where the drawn line is the caption).
   */
  zone?: 'safe' | 'band' | 'full';
  /** Space between the stack's elements, px (LAYOUT.gap by default). */
  gap?: number;
  /** Kept for old directions: type alone now stands where all type stands. */
  centreText?: boolean;
  /**
   * The burned captions step aside for this beat's words: a drawing on the stage is the caption (h01's before and
   * after), or the beat's own lines are, set as type where the captions stand. `{from}`: only the words from that
   * cue on (h01's instruction, captioned up to "finish" and typed from there). The caption before them leaves as
   * the scene (or the cue) starts, so the two never stand together.
   */
  noCaptions?: boolean | {from: Cue};
  /**
   * When each line of on_screen_text arrives (index as in the file; null or missing: with the scene). A line cued on
   * a word the cut does not say (h01's "Link in bio" in the TikTok file) is not set at all.
   */
  lineAt?: (Cue | null)[];
};

/**
 * `coverEls`: the first scene's pictures on the cover still, when its type already says what they say.
 * `bed`: a post's own cut of Ethos's bed and its chord onsets, in place of public/audio/music-bed.flac (h01).
 * `duckHold`: spans, from one cue to another, where the bed stays at its ducked level as if words were spoken
 * (h01's two 1.4 s silences, held alike so each is heard as silence).
 */
export type Direction = {scenes: Scene[]; cover?: number; coverEls?: El[]; bed?: {src: string; onsets: number[]; fadeIn?: number}; duckHold?: [Cue, Cue][]};

/** Sizes in video px (review 1, H1: the hook at 90 to 110 px in the middle third). `ink`, `muted`, `accent` come from the format's theme. */
export function styleOf(kind: TextStyle, n: number, count: number, th: {ink: string; muted: string; accent: string} = {ink: C.ink, muted: C.stone400, accent: C.terracotta700}): LineStyle {
  const ink = th.ink;
  switch (kind) {
    case 'hook':
      return n === 0 ? {size: 100, weight: 800, color: ink, lh: 1.06, gapAfter: 26} : {size: 50, weight: 600, color: th.muted, lh: 1.2, gapAfter: 12};
    case 'big':
      return n === 0
        ? {size: 168, weight: 800, color: th.accent, track: -0.005, lh: 1.0, gapAfter: 18}
        : {size: 62, weight: 700, color: ink, lh: 1.12, gapAfter: 14};
    case 'list':
      return {size: 76, weight: 800, color: ink, lh: 1.1, gapAfter: 26};
    case 'quote':
      return n === 0 ? {size: 96, weight: 800, color: ink, lh: 1.06, gapAfter: 26} : {size: 50, weight: 600, color: th.muted, lh: 1.2};
    case 'example':
      if (n === count - 1) return {size: 38, weight: 500, color: th.muted, lh: 1.2};
      return n === 0 ? {size: 50, weight: 600, color: ink, lh: 1.18, gapAfter: 16} : {size: 72, weight: 800, color: th.accent, lh: 1.08, gapAfter: 14};
    case 'ask':
      return {size: 80, weight: 800, color: ink, lh: 1.08, gapAfter: 18};
    case 'since':
      return n === 0 ? {size: 50, weight: 600, color: th.muted, lh: 1.2, gapAfter: 26} : {size: 72, weight: 800, color: ink, lh: 1.1, gapAfter: 22};
    case 'quiet':
      return {size: 50, weight: 500, color: th.muted, lh: 1.2, gapAfter: 14};
    case 'note':
      return n === 0 ? {size: 56, weight: 700, color: ink, lh: 1.14, gapAfter: 14} : {size: 48, weight: 500, color: th.muted, lh: 1.2, gapAfter: 12};
    case 'said':
      // a beat's lines in the captions' own place and grammar, where the captions step aside for them (h01's instruction)
      return {size: LAYOUT.captionSize, weight: 800, color: ink, lh: 1.1, track: TRACK, gapAfter: 0};
    case 'card':
      // an end card with no captions: the name to search, the call to action at the captions' size, the link line small (h01)
      if (n === 0) return {size: 56, weight: 700, color: ink, lh: 1.14, gapAfter: 16};
      if (n === 1) return {size: LAYOUT.captionSize, weight: 800, color: ink, lh: 1.1, track: TRACK, gapAfter: 12};
      return {size: 46, weight: 600, color: th.muted, lh: 1.2};
    case 'stage':
    default:
      return n === 0 ? {size: 86, weight: 800, color: ink, lh: 1.08, gapAfter: 22} : {size: 54, weight: 600, color: th.muted, lh: 1.18, gapAfter: 14};
  }
}

/** `line`: the row's line of on_screen_text (index as in the file), for a line that arrives on its own cue. */
export type TextRow = {text: string; x: number; y: number; w: number; style: LineStyle; line: number};

/** Wrap at a width on Lexend's measured advance, the rows balanced so no word stands alone. */
export function wrap(text: string, style: LineStyle, maxW: number, m: Metrics): string[] {
  const rows = greedy(text, style, maxW, m);
  if (rows.length < 2) return rows;
  let lo = maxW * 0.4;
  let hi = maxW;
  for (let i = 0; i < 18; i++) {
    const mid = (lo + hi) / 2;
    if (greedy(text, style, mid, m).length > rows.length) lo = mid;
    else hi = mid;
  }
  return greedy(text, style, hi + 1, m);
}

function greedy(text: string, style: LineStyle, maxW: number, m: Metrics): string[] {
  const words = text.split(' ');
  const rows: string[] = [];
  let cur = '';
  for (const w of words) {
    const next = cur ? `${cur} ${w}` : w;
    if (cur && m.width(next, style.size, style.weight, style.track ?? -0.012) > maxW) {
      rows.push(cur);
      cur = w;
    } else cur = next;
  }
  if (cur) rows.push(cur);
  return rows;
}

/** Size of an element at full width, before the stack fits it into the room. */
export function natural(el: El): [number, number] {
  if (el.kind === 'pill') return [520, 110];
  if (el.kind === 'icon') return [260, 260];
  if (el.kind === 'draw' || el.kind === 'fan') {
    // drawings are drawn on an 840 grid and stand at the pictures' width at most
    const [w, h] = el.size ?? [840, 400];
    const k = Math.min(1, (el.maxW ?? LAYOUT.picMax) / w);
    return [w * k, h * k];
  }
  if (el.pieces && el.canvas) {
    const w = Math.min(el.maxW ?? LAYOUT.picMax, LAYOUT.picMax);
    return [w, (w * el.canvas[1]) / el.canvas[0]];
  }
  const src = el.crop ? [el.crop.w, el.crop.h] : el.px!;
  if (el.kind === 'phone') {
    const bezel = 14;
    const h = 1000;
    const sw = ((h - 2 * bezel) * src[0]) / src[1];
    return [sw + 2 * bezel, h];
  }
  const w = Math.min(el.maxW ?? LAYOUT.picMax, LAYOUT.picMax);
  return [w, (w * src[1]) / src[0]];
}

/** `exampleY`: where this scene's "Example numbers" line stands (posts review 3, L6). */
export type Layout = {rows: TextRow[]; boxes: Record<string, Box>; textBottom: number; exampleY: number};

/** On a voiced post a beat's own lines are a note over the captions: the note ends here, the captions take the rest. */
const NOTE_BOTTOM = LAYOUT.typeBottom - 200;
/** A 'full' scene's stack stands from here (inside the text box, under the apps' top bars) to the payoff band's foot. */
const FULL_TOP = 360;

export function layoutScene(
  p: Post,
  k: number,
  scene: Scene,
  m: Metrics,
  opts: {captions: boolean; cover?: boolean; theme?: {ink: string; muted: string; accent: string}; drop?: number[]},
): Layout {
  const beat = p.beats![k];
  let kind: TextStyle = scene.text ?? (k === 0 ? 'hook' : 'stage');
  const all = lines(beat.on_screen_text);
  // `drop`: lines cued on a word this cut does not say (h01's "Link in bio" in the TikTok file)
  const keep = all.map((l, i) => i).filter((i) => !scene.noType && all[i] !== URL_LINE && !(scene.skipLines ?? []).includes(i) && !(opts.drop ?? []).includes(i));
  let typeLines = keep.map((i) => all[i]);
  let lineIdx = keep;
  // The cover carries the post's cover text as its hook (review 1, M9).
  if (opts.cover && k === 0) {
    // a hook that is the cover text keeps its own second line, which tells what the picture shows (d11)
    typeLines = typeLines[0] === p.cover_text ? typeLines : [p.cover_text];
    lineIdx = typeLines.map((_, i) => i);
    kind = 'hook';
  }
  // A voiced post's later lines stand as a note above the captions.
  // (a beat with no voice of its own, d14's cut-ins, keeps its type full size: no caption stands under it)
  // (a beat whose captions step aside sets its lines where the captions stand: they are its captions, h01)
  const note = opts.captions && k > 0 && !opts.cover && !!beat.vo && !scene.noCaptions;
  if (note && (kind === 'stage' || kind === 'quiet' || kind === 'list' || kind === 'ask')) kind = 'note';
  const rows: TextRow[] = [];
  let y = 0;
  typeLines.forEach((line, n) => {
    let style = styleOf(kind, n, typeLines.length, opts.theme);
    if ((kind === 'big' || kind === 'hook') && n === 0) {
      // the number line stands on one line: fitted down, never wrapped; a hook keeps 90 px at least
      const w = m.width(line, style.size, style.weight, style.track ?? -0.012);
      if (kind === 'big' && w > LAYOUT.stageMax) style = {...style, size: Math.max(96, (style.size * LAYOUT.stageMax) / w)};
      if (kind === 'hook' && wrap(line, style, LAYOUT.stageMax, m).length > 3) style = {...style, size: 90};
    }
    // an end card's call to action stands on one line, fitted down, never broken after a small word (h01)
    if (kind === 'card' && n === 1) {
      const w = m.width(line, style.size, style.weight, style.track ?? -0.012);
      if (w > LAYOUT.stageMax) style = {...style, size: Math.floor((style.size * LAYOUT.stageMax) / w)};
    }
    const lh = style.size * (style.lh ?? 1.15);
    for (const r of wrap(line, style, LAYOUT.stageMax, m)) {
      const w = m.width(r, style.size, style.weight, style.track ?? -0.012);
      rows.push({text: r, x: (W - w) / 2, y, w, style, line: lineIdx[n]});
      y += lh;
    }
    y += n < typeLines.length - 1 ? style.gapAfter ?? 16 : 0;
  });
  // The block is bottom-anchored: its last line ends at the type line, in the middle third.
  const bottom = note ? NOTE_BOTTOM : LAYOUT.typeBottom;
  const shift = Math.max(LAYOUT.textTop, bottom - y);
  rows.forEach((r) => (r.y += shift));
  const textBottom = rows.length ? shift + y : LAYOUT.typeBottom;

  const els = scene.els.filter((e) => e.kind !== 'pill');
  const pill = scene.els.find((e) => e.kind === 'pill');
  // The stack: the pill first (an end beat), then the pictures, fitted
  // into the payoff band, or the whole picture band for a 'band' scene.
  const band = scene.zone === 'band';
  const full = scene.zone === 'full';
  // an end beat whose picture shows example numbers: the label stands under the pill, over the card it labels (posts review 3, L6)
  const labelled = !!pill && els.some((e) => e.nums);
  const zoneTop = pill ? (labelled ? LAYOUT.pillTopLabelled : LAYOUT.pillTop) : full ? FULL_TOP : LAYOUT.picTop;
  const zoneBottom = band ? LAYOUT.picBottom : LAYOUT.safeBottom;
  const zoneH = zoneBottom - zoneTop;
  const gap = scene.gap ?? LAYOUT.gap;
  const sizes = els.map(natural);
  const gaps = Math.max(0, els.length - 1) * gap;
  const pillGap = labelled ? 2 * LAYOUT.exampleGap + 34 : 18;
  const pillH = pill ? natural(pill)[1] + (els.length ? pillGap : 0) : 0;
  const sum = sizes.reduce((a, s) => a + s[1], 0);
  const fit = sum > 0 ? Math.min(1, (zoneH - gaps - pillH) / sum) : 1;
  const total = sum * fit + gaps + pillH;
  // A small stack centres: a 'safe' one in the payoff band, a 'band' one in its calmer part. An end beat's pill stays at its line.
  const room = band ? LAYOUT.picCalm - zoneTop : zoneH;
  let top = scene.align === 'top' || pill || total >= room ? zoneTop : zoneTop + (room - total) / 2;

  const boxes: Record<string, Box> = {};
  let exampleY: number = LAYOUT.exampleY;
  if (pill) {
    const [w, h] = natural(pill);
    boxes[pill.key] = {x: (W - w) / 2, y: top, w, h};
    if (labelled) exampleY = top + h + LAYOUT.exampleGap;
    top += h + (els.length ? pillGap : 0);
  }
  els.forEach((e, i) => {
    const [w, h] = [sizes[i][0] * fit, sizes[i][1] * fit];
    boxes[e.key] = {x: (W - w) / 2, y: top, w, h};
    top += h + gap;
  });
  return {rows, boxes, textBottom, exampleY};
}
