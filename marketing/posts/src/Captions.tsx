import React, {useMemo} from 'react';
import {spring, useCurrentFrame} from 'remotion';
import type {Metrics} from './metrics';
import {CaptionWord, Timeline} from './timeline';
import {C, FPS, LAYOUT, TRACK, W} from './tokens';

// Burned-in captions, word by word on the take's own word starts, in the
// ad's grammar (marketing/video/src/Captions.tsx): a chunk is laid out
// whole before its first word shows, each word then arrives in place on
// its onset on a soft spring. Chunks sit in the lower safe box (x 300 to
// 780 centred on the frame, y 1104 to about 1240: one or two lines), so
// TikTok's and Reels' own caption and buttons never cover them. A number
// takes the accent ink, terracotta-700: the numbers are the product.

const SIZE = LAYOUT.captionSize;
const LH = 1.16;
const MAX_WORDS = 6;

type Chunk = {words: CaptionWord[]; rows: CaptionWord[][]; size: number; t0: number; t1: number};

const ends = (w: string) => /[.?!:]$/.test(w);
const soft = (w: string) => /,$/.test(w);

function chunk(tl: Timeline, m: Metrics): Chunk[] {
  const width = (ws: CaptionWord[], size: number) => m.width(ws.map((w) => w.text).join(' '), size, 700, TRACK);
  const fitsTwo = (ws: CaptionWord[]) => rowsOf(ws, SIZE).length <= 2;
  const rowsOf = (ws: CaptionWord[], size: number): CaptionWord[][] => {
    const rows: CaptionWord[][] = [];
    let cur: CaptionWord[] = [];
    for (const w of ws) {
      const next = [...cur, w];
      if (cur.length && width(next, size) > LAYOUT.captionMaxW) {
        rows.push(cur);
        cur = [w];
      } else cur = next;
    }
    if (cur.length) rows.push(cur);
    return rows;
  };
  // Phrases: cut at a sentence's end and at a pause the ear hears (over 0.6 s).
  const phrases: CaptionWord[][] = [];
  let cur: CaptionWord[] = [];
  tl.words.forEach((w, i) => {
    cur.push(w);
    const next = tl.words[i + 1];
    const gap = next ? next.t - (w.t + (w.end - w.start)) : Infinity;
    if (ends(w.text) || gap > 0.6 || !next) {
      phrases.push(cur);
      cur = [];
    }
  });
  // Chunks: each phrase cut where the cost is least: about four words a
  // chunk, a cut after a comma, never a word alone, never over two lines.
  const out: CaptionWord[][] = [];
  for (const ph of phrases) {
    const n = ph.length;
    const best: number[] = [0];
    const from: number[] = [0];
    for (let i = 1; i <= n; i++) {
      best[i] = Infinity;
      for (let j = Math.max(0, i - MAX_WORDS); j < i; j++) {
        const part = ph.slice(j, i);
        if (part.length > 1 && !fitsTwo(part)) continue;
        const len = part.length;
        let cost = 0.6 * (len - 4) ** 2 + (len === 1 && n > 1 ? 6 : 0);
        if (i < n && !soft(ph[i - 1].text)) cost += 2.5;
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
      out.push(ph.slice(j, i));
      j = i;
    }
  }

  return out.map((ws, n) => {
    let size = SIZE;
    // one long word (speakethos.com.) is fitted down, never broken
    for (const w of ws) size = Math.min(size, (SIZE * LAYOUT.captionMaxW) / Math.max(1, width([w], SIZE)));
    const rows = rowsOf(ws, size);
    const lastW = ws[ws.length - 1];
    const next = out[n + 1]?.[0];
    const tEnd = lastW.t + (lastW.end - lastW.start);
    const t1 = next ? (next.t - tEnd > 0.7 ? tEnd + 0.35 : next.t) : tEnd + 0.9;
    return {words: ws, rows, size, t0: ws[0].t, t1};
  });
}

export const Captions: React.FC<{tl: Timeline; metrics: Metrics}> = ({tl, metrics}) => {
  const frame = useCurrentFrame();
  const t = frame / FPS;
  const chunks = useMemo(() => chunk(tl, metrics), [tl, metrics]);
  const c = chunks.find((x) => t >= x.t0 - 1 / FPS / 2 && t < x.t1);
  if (!c) return null;
  const lh = c.size * LH;
  return (
    <div style={{position: 'absolute', left: 0, width: W, top: LAYOUT.captionTop, fontWeight: 700, fontSize: c.size, lineHeight: LH, letterSpacing: `${TRACK}em`}}>
      {c.rows.map((row, r) => (
        <div key={r} style={{height: lh, textAlign: 'center', whiteSpace: 'pre'}}>
          {row.map((w, j) => {
            const f = frame - Math.round(w.t * FPS);
            const shown = f >= 0;
            const s = shown ? spring({frame: f + 0.5, fps: FPS, from: 0.7, to: 1, config: {stiffness: 400, damping: 17, mass: 1}}) : 0.7;
            const opacity = shown ? Math.min(1, 0.35 + 0.5 * f) : 0;
            const rise = ((1 - s) / 0.3) * 7;
            const color = /\d/.test(w.text) ? C.terracotta700 : C.ink;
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
