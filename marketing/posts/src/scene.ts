import {lines, Post, URL_LINE} from './data';
import type {Metrics} from './metrics';
import {C, LAYOUT, W} from './tokens';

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
export type Ring = {box: Box; at?: Cue; radius?: number};

export type El = {
  key: string;
  kind: 'card' | 'phone' | 'draw' | 'fan' | 'pill' | 'icon';
  /** A real capture of the app: its scene carries "Example numbers". */
  app?: boolean;
  src?: string;
  /** Source size in px. */
  px?: [number, number];
  /** The region of the source the card shows (source px); the whole source by default. */
  crop?: Box;
  video?: {keys: ClipKey[]; holdFrame?: number; then?: {src: string; at: number}};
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
  arrow?: {to: [number, number]; at?: Cue};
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
};

export type LineStyle = {size: number; weight: number; color: string; track?: number; lh?: number; gapAfter?: number};
export type TextStyle = 'hook' | 'stage' | 'big' | 'list' | 'quote' | 'example' | 'quiet' | 'since' | 'ask';

export type Scene = {
  els: El[];
  /** The type style; 'hook' for the first scene, 'stage' after. */
  text?: TextStyle;
  /** Lines of on_screen_text this scene does not set as type (they are drawn instead). */
  skipLines?: number[];
  /** Stack the elements under the type (top) or centred in the room left (centre, the default). */
  align?: 'top' | 'centre';
  /** Centre the type itself in the stage when nothing else stands with it. */
  centreText?: boolean;
};

export type Direction = {scenes: Scene[]; cover?: number};

export function styleOf(kind: TextStyle, n: number, count: number): LineStyle {
  const ink = C.ink;
  switch (kind) {
    case 'hook':
      return {size: 70, weight: 700, color: ink, lh: 1.14, gapAfter: 20};
    case 'big':
      return n === 0
        ? {size: 128, weight: 800, color: C.terracotta700, track: -0.005, lh: 1.0, gapAfter: 22}
        : {size: 58, weight: 600, color: ink, lh: 1.15, gapAfter: 16};
    case 'list':
      return {size: 58, weight: 700, color: ink, lh: 1.15, gapAfter: 26};
    case 'quote':
      return n === 0 ? {size: 78, weight: 700, color: ink, lh: 1.14, gapAfter: 30} : {size: 40, weight: 500, color: C.stone400, lh: 1.2};
    case 'example':
      if (n === count - 1) return {size: 34, weight: 500, color: C.stone400, lh: 1.2};
      return n === 0 ? {size: 52, weight: 600, color: ink, lh: 1.18, gapAfter: 22} : {size: 64, weight: 700, color: C.terracotta700, lh: 1.12, gapAfter: 22};
    case 'ask':
      return {size: 54, weight: 700, color: ink, lh: 1.16, gapAfter: 18};
    case 'since':
      return n === 0 ? {size: 46, weight: 600, color: C.stone500, lh: 1.2, gapAfter: 30} : {size: 60, weight: 700, color: ink, lh: 1.15, gapAfter: 26};
    case 'quiet':
      return {size: 46, weight: 500, color: C.stone500, lh: 1.2, gapAfter: 14};
    case 'stage':
    default:
      return n === 0 ? {size: 62, weight: 700, color: ink, lh: 1.14, gapAfter: 22} : {size: 48, weight: 500, color: C.stone500, lh: 1.2, gapAfter: 14};
  }
}

export type TextRow = {text: string; x: number; y: number; w: number; style: LineStyle};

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
  if (el.kind === 'pill') return [430, 108];
  if (el.kind === 'icon') return [260, 260];
  if (el.kind === 'draw' || el.kind === 'fan') return el.size ?? [LAYOUT.stageMax, 400];
  const src = el.crop ? [el.crop.w, el.crop.h] : el.px!;
  if (el.kind === 'phone') {
    const bezel = 14;
    const h = 1000;
    const sw = ((h - 2 * bezel) * src[0]) / src[1];
    return [sw + 2 * bezel, h];
  }
  const w = Math.min(el.maxW ?? LAYOUT.cardMax, LAYOUT.stageMax);
  return [w, (w * src[1]) / src[0]];
}

export type Layout = {rows: TextRow[]; boxes: Record<string, Box>; textBottom: number};

export function layoutScene(p: Post, k: number, scene: Scene, m: Metrics, opts: {captions: boolean}): Layout {
  const beat = p.beats![k];
  const kind: TextStyle = scene.text ?? (k === 0 ? 'hook' : 'stage');
  const all = lines(beat.on_screen_text);
  const typeLines = all.filter((l, i) => l !== URL_LINE && !(scene.skipLines ?? []).includes(i));
  const rows: TextRow[] = [];
  let y = LAYOUT.textTop;
  typeLines.forEach((line, n) => {
    let style = styleOf(kind, n, typeLines.length);
    if (kind === 'big' && n === 0) {
      // the number line stands on one line: fitted down, never wrapped
      const w = m.width(line, style.size, style.weight, style.track ?? -0.012);
      if (w > LAYOUT.stageMax) style = {...style, size: Math.max(72, (style.size * LAYOUT.stageMax) / w)};
    }
    const lh = style.size * (style.lh ?? 1.15);
    for (const r of wrap(line, style, LAYOUT.stageMax, m)) {
      const w = m.width(r, style.size, style.weight, style.track ?? -0.012);
      rows.push({text: r, x: (W - w) / 2, y, w, style});
      y += lh;
    }
    y += n < typeLines.length - 1 ? style.gapAfter ?? 16 : 0;
  });
  const textBottom = rows.length ? y : LAYOUT.textTop;
  const bottom = opts.captions ? LAYOUT.zoneBottom : LAYOUT.zoneBottomSilent;

  const els = scene.els.filter((e) => e.kind !== 'pill');
  const pill = scene.els.find((e) => e.kind === 'pill');
  const zoneTop = rows.length ? textBottom + 44 : LAYOUT.textTop;
  const zoneH = bottom - zoneTop;
  const sizes = els.map(natural);
  const gaps = Math.max(0, els.length - 1) * LAYOUT.gap;
  const pillH = pill ? natural(pill)[1] + (els.length ? 34 : 0) : 0;
  const sum = sizes.reduce((a, s) => a + s[1], 0);
  const fit = sum > 0 ? Math.min(1, (zoneH - gaps - pillH) / sum) : 1;
  const total = sum * fit + gaps + pillH;
  let top = scene.align === 'top' ? zoneTop : zoneTop + Math.max(0, (zoneH - total) / 2);

  // Type alone on the stage, away from the hook's place: centre it in the stage.
  if (!els.length && scene.centreText && rows.length) {
    const block = textBottom - LAYOUT.textTop + (pill ? pillH + 40 : 0);
    const shift = Math.max(0, (bottom - LAYOUT.textTop - block) / 2);
    rows.forEach((r) => (r.y += shift));
    top = textBottom + shift + 40;
  }

  const boxes: Record<string, Box> = {};
  els.forEach((e, i) => {
    const [w, h] = [sizes[i][0] * fit, sizes[i][1] * fit];
    boxes[e.key] = {x: (W - w) / 2, y: top, w, h};
    top += h + LAYOUT.gap;
  });
  if (pill) {
    const [w, h] = natural(pill);
    const py = els.length ? top - LAYOUT.gap + 34 : top;
    boxes[pill.key] = {x: (W - w) / 2, y: py, w, h};
  }
  return {rows, boxes, textBottom};
}
