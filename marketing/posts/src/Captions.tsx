import React, {useMemo} from 'react';
import {spring, useCurrentFrame} from 'remotion';
import type {Metrics} from './metrics';
import {CaptionWord, Timeline} from './timeline';
import {FPS, LAYOUT, Theme, TRACK, W} from './tokens';

// Burned-in captions, word by word on the take's own word starts, in the
// ad's grammar (marketing/video/src/Captions.tsx): a chunk is laid out
// whole before its first word shows, each word then arrives in place on
// its onset on a soft spring. Since review 1 (H1) they are the post's big
// type: once the hook has been read they stand in its place, bottom-
// anchored at the type line in the middle third, centred in the text box
// (x 120 to 960), two lines at most. A number takes the accent: the
// numbers are the product.
//
// Breaks fall at phrase edges (review 1, L9): never inside a name the app
// prints ("Every number", "Work on this"), never straight after a small
// word ("or", "to", "the"), by preference after a comma or a full stop.

const SIZE = LAYOUT.captionSize;
const LH = 1.1;
const MAX_WORDS = 6;

type Chunk = {words: CaptionWord[]; rows: CaptionWord[][]; size: number; t0: number; t1: number};

const ends = (w: string) => /[.?!:]$/.test(w);
const soft = (w: string) => /[,;]$/.test(w);
const bare = (w: string) => w.toLowerCase().replace(/[^a-z0-9&']/g, '');

/** Words a line or a chunk never ends on. */
const SMALL = new Set(['a', 'an', 'the', 'to', 'of', 'or', 'and', 'with', 'your', 'at', 'for', 'in', 'on', 'by', 'than', 'it', 'is', 'from', 'that', 'each', 'every', 'one', 'out', 'he', 'you', 'if', 'as', 'be', 'can', 'its']);

/** Runs the app prints as one name, or that read as one unit: never split. */
const GLUE: string[][] = [
  ['every', 'number'],
  ['work', 'on', 'this'],
  ['filler', 'control'],
  ['run', 'it', 'back'],
  ['weekly', 'boss'],
  ['hostile', 'q&a'],
  ['q&a', 'game'],
  ['sentence', 'restarts'],
  ['sentence', 'restart'],
  ['closed', 'mouth'],
  ['jevons', 'paradox'],
  ['red', 'panda'],
  ['play', 'back'],
  ['words', 'a', 'minute'],
  ['a', 'minute'],
  ['out', 'of'],
  ['scored', 'recordings'],
  ['two', 'stars'],
  ['three', 'stars'],
  ['your', 'line'],
  ['pace', 'zone'],
  ['24', 'hours'],
  // a verb and its object: never a page that opens on "it out of 1000." (posts review final, L10)
  ['scores', 'it'],
];

/** Extra words a post's captions never end a line or a page on, and extra runs never split (h02's `small`, `glue`). */
type Rules = {small?: Set<string>; glue?: string[][]};

/** glued[i]: word i and word i+1 belong together. */
function glueOf(ws: CaptionWord[], extra: string[][] = []): boolean[] {
  const b = ws.map((w) => bare(w.text));
  const out = ws.map(() => false);
  for (const g of [...GLUE, ...extra]) {
    for (let i = 0; i + g.length <= b.length; i++) {
      if (g.every((x, j) => b[i + j] === x)) for (let j = 0; j < g.length - 1; j++) out[i + j] = true;
    }
  }
  // a number and its unit ("62 seconds", "130 to 160")
  for (let i = 0; i < b.length - 1; i++) {
    if (/^\d/.test(b[i]) && !soft(ws[i].text) && !ends(ws[i].text)) out[i] = true;
  }
  return out;
}

/** Cost of a break after word i (a chunk's or a line's). */
function breakCost(ws: CaptionWord[], glued: boolean[], i: number, small?: Set<string>): number {
  const w = ws[i].text;
  if (ends(w)) return 0;
  if (glued[i]) return 60;
  let c = soft(w) ? 0.3 : 2.5;
  if (SMALL.has(bare(w)) || small?.has(bare(w))) c += 6;
  return c;
}

function chunk(tl: Timeline, m: Metrics, skip?: Set<number>, SIZE = LAYOUT.captionSize, rules: Rules = {}): Chunk[] {
  const said = skip?.size ? tl.words.filter((w) => !skip.has(w.i)) : tl.words;
  const width = (ws: CaptionWord[], size: number) => m.width(ws.map((w) => w.text).join(' '), size, 800, TRACK);
  /** The best two rows (or one) for a chunk: balanced, broken at a phrase edge. */
  const rowsOf = (ws: CaptionWord[], glued: boolean[], off: number, size: number): CaptionWord[][] | null => {
    if (width(ws, size) <= LAYOUT.captionMaxW) return [ws];
    let best: CaptionWord[][] | null = null;
    let bestCost = Infinity;
    for (let i = 1; i < ws.length; i++) {
      const a = ws.slice(0, i);
      const b = ws.slice(i);
      const wa = width(a, size);
      const wb = width(b, size);
      if (wa > LAYOUT.captionMaxW || wb > LAYOUT.captionMaxW) continue;
      const cost = breakCost(ws, glued.slice(off), i - 1, rules.small) * 40 + Math.abs(wa - wb) / 10;
      if (cost < bestCost) {
        bestCost = cost;
        best = [a, b];
      }
    }
    return best;
  };
  // Phrases: cut at a sentence's end and at a pause the ear hears (over 0.6 s).
  const phrases: CaptionWord[][] = [];
  let cur: CaptionWord[] = [];
  said.forEach((w, i) => {
    cur.push(w);
    const next = said[i + 1];
    const gap = next ? next.t - (w.t + (w.end - w.start)) : Infinity;
    if (ends(w.text) || gap > 0.6 || !next) {
      phrases.push(cur);
      cur = [];
    }
  });
  // Chunks: each phrase cut where the cost is least: about four words a
  // chunk, at a phrase edge, never a word alone, never over two lines.
  const out: {ws: CaptionWord[]; rows: CaptionWord[][]}[] = [];
  for (const ph of phrases) {
    const n = ph.length;
    const glued = glueOf(ph, rules.glue);
    const best: number[] = [0];
    const from: number[] = [0];
    const rowsAt: (CaptionWord[][] | null)[][] = [];
    for (let i = 1; i <= n; i++) {
      best[i] = Infinity;
      rowsAt[i] = [];
      for (let j = Math.max(0, i - MAX_WORDS); j < i; j++) {
        const part = ph.slice(j, i);
        const rows = rowsOf(part, glued, j, SIZE);
        rowsAt[i][j] = rows;
        if (!rows && part.length > 1) continue;
        const len = part.length;
        let cost = 0.6 * (len - 4) ** 2 + (len === 1 && n > 1 ? 6 : 0);
        if (i < n) cost += breakCost(ph, glued, i - 1, rules.small);
        if (best[j] + cost < best[i]) {
          best[i] = best[j] + cost;
          from[i] = j;
        }
      }
    }
    const cuts: number[] = [];
    for (let i = n; i > 0; i = from[i]) cuts.unshift(i);
    let j = 0;
    for (const i of cuts) {
      const ws = ph.slice(j, i);
      out.push({ws, rows: rowsAt[i][j] ?? [ws]});
      j = i;
    }
  }

  return out.map(({ws, rows}, n) => {
    let size = SIZE;
    // one long word (speakethos.com.) is fitted down, never broken
    for (const w of ws) size = Math.min(size, (SIZE * LAYOUT.captionMaxW) / Math.max(1, width([w], SIZE)));
    const lastW = ws[ws.length - 1];
    const next = out[n + 1]?.ws[0];
    const tEnd = lastW.t + (lastW.end - lastW.start);
    const t1 = next ? (next.t - tEnd > 0.7 ? tEnd + 0.35 : next.t) : tEnd + 0.9;
    return {words: ws, rows, size, t0: ws[0].t, t1};
  });
}

/**
 * `skip`: caption words (take indices) a drawing on the stage or the beat's own lines say instead (a scene's
 * `noCaptions`, h01's before and after, instruction and end card). `stops`: when those take over, so a chunk said
 * before one is gone by then, never standing with the drawing or the lines that replace it. `bottom` and `size`: where
 * the last line ends and the type's size (h02's tier list sets them in the top zone, 72 px, ending at y 530);
 * `colorOf`: a word's own colour (h02's tier letters in their row's colour), else the ink or a number's accent.
 * `small` and `glue`: a post's own additions to SMALL and GLUE (h02, round 1: never a page ending on "when" or "then",
 * never "three" apart from "friendly faces"), kept per post so the other posts' reviewed pages never move.
 * `pair`: a line never stands on one word while the rest of it is still to come (h02, review 2: "of", "for", "Mirror",
 * "and", "Talk" flashed alone): a line's second word arrives with its first when it is said within `pair` seconds of
 * it. Off unless a post sets it. `firm`: words that arrive on or before this video second's frame come in at full
 * opacity on their first frame instead of from 35% (h02, hook review 2: "a mirror" faded in from grey after the hook's
 * orange stamp and read as the hook ending). Off unless a post sets it.
 */
export const Captions: React.FC<{
  tl: Timeline;
  metrics: Metrics;
  from: number;
  theme: Theme;
  skip?: Set<number>;
  stops?: number[];
  bottom?: number;
  size?: number;
  colorOf?: (w: CaptionWord) => string | undefined;
  small?: string[];
  glue?: string[][];
  pair?: number;
  firm?: number;
}> = ({tl, metrics, from, theme, skip, stops = [], bottom = LAYOUT.typeBottom, size = LAYOUT.captionSize, colorOf, small, glue, pair, firm}) => {
  const frame = useCurrentFrame();
  const t = frame / FPS;
  const chunks = useMemo(() => chunk(tl, metrics, skip, size, {small: small ? new Set(small) : undefined, glue}), [tl, metrics, skip, size, small, glue]);
  if (t < from) return null;
  const until = (x: Chunk) => Math.min(x.t1, ...stops.filter((s) => s > x.t0));
  const c = chunks.find((x) => t >= x.t0 - 1 / FPS / 2 && t < until(x));
  if (!c || until(c) <= from) return null;
  // a chunk said whole while the hook stood is the hook's: it never comes back after it as a caption (h01 review of 20 Dec)
  const lastW = c.words[c.words.length - 1];
  if (c.t0 < from && lastW.t + (lastW.end - lastW.start) <= from) return null;
  const lh = c.size * LH;
  const top = bottom - c.rows.length * lh;
  // A chunk already under way when the hook leaves comes in whole, with one arrival.
  const late = c.t0 < from;
  const fIn = late ? Math.min(1, (t - from) / 0.2) : 1;
  return (
    <div
      style={{
        position: 'absolute',
        left: 0,
        width: W,
        top,
        fontWeight: 800,
        fontSize: c.size,
        lineHeight: LH,
        letterSpacing: `${TRACK}em`,
        opacity: fIn,
        filter: fIn < 1 ? `blur(${(1 - fIn) * 10}px)` : undefined,
      }}
    >
      {c.rows.map((row, r) => (
        <div key={r} style={{height: lh, textAlign: 'center', whiteSpace: 'pre'}}>
          {row.map((w, j) => {
            // a line's second word comes in with its first when it follows within `pair` seconds
            const at = pair !== undefined && j === 1 && w.t - row[0].t <= pair ? row[0].t : w.t;
            const f = frame - Math.round(at * FPS);
            const shown = f >= 0;
            const s = shown ? spring({frame: f + 0.5, fps: FPS, from: 0.7, to: 1, config: {stiffness: 400, damping: 17, mass: 1}}) : 0.7;
            const opacity = shown ? (firm !== undefined && Math.round(at * FPS) <= Math.round(firm * FPS) ? 1 : Math.min(1, 0.35 + 0.5 * f)) : 0;
            const rise = ((1 - s) / 0.3) * 8;
            const color = colorOf?.(w) ?? (/\d/.test(w.text) ? theme.accent : theme.ink);
            return (
              <React.Fragment key={w.i}>
                {j > 0 ? ' ' : null}
                <span
                  style={{
                    display: 'inline-block',
                    color,
                    opacity,
                    transform: `translateY(${rise}px) scale(${s})`,
                    transformOrigin: j === 0 ? '50% 60%' : '0% 60%',
                  }}
                >
                  {w.text}
                </span>
              </React.Fragment>
            );
          })}
        </div>
      ))}
    </div>
  );
};
