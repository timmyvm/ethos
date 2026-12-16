import React, {useMemo} from 'react';
import {spring, useCurrentFrame} from 'remotion';
import {FONT} from './fonts';
import {C, FPS, H, SAFE, W} from './tokens';
import {Ending, LEAD, lineTimes, lineWords} from './timeline';
import type {Metrics} from './metrics';

// Captions as typography (the reference's grammar, measured): the whole line
// is laid out and centred before its first word shows; each word then
// arrives in place on its spoken onset, on a soft spring (overshoot about
// 6%, settled in about 270 ms), the first from its centre and the rest from
// their left edge; lines cut hard, one frame of nothing between them. One
// size, fitted down only when a line is wider than the column.

const CAP_TOP = H * 0.754; // top of the capitals, whatever the size
const CAP_HEIGHT = H * 0.029; // full size: 2.9% of the height
const MAX_WIDTH = (SAFE.right - W / 2) * 2; // centred, clear of the right rail: 820
const TRACK = -0.012; // DESIGN.md: heavy letters tracked no tighter than -0.012em

export const Captions: React.FC<{ending: Ending; endAt: number; metrics: Metrics}> = ({ending, endAt, metrics}) => {
  const frame = useCurrentFrame();
  const t = frame / FPS - LEAD;
  const lines = useMemo(() => lineTimes(ending, endAt), [ending, endAt]);
  const line = lines.find((l) => t >= l.t0 && t < l.t1);
  if (!line) return null;

  const words = lineWords(ending, line);
  const text = words.map((w) => w.text).join(' ');
  const full = CAP_HEIGHT / metrics.capRatio;
  const width = metrics.width(text, full, 700, TRACK);
  const size = width > MAX_WIDTH ? (full * MAX_WIDTH) / width : full;
  const top = CAP_TOP - metrics.capTop * size;

  return (
    <div
      style={{
        position: 'absolute',
        left: 0,
        width: W,
        top,
        textAlign: 'center',
        fontFamily: FONT,
        fontWeight: 700,
        fontSize: size,
        lineHeight: 1,
        letterSpacing: `${TRACK}em`,
        whiteSpace: 'pre',
        color: C.ink,
      }}
    >
      {words.map((w, k) => {
        const f = frame - Math.round((w.t + LEAD) * FPS);
        const shown = f >= 0;
        // stiffness 400, damping 17, mass 1: the reference's fitted spring
        const s = shown ? spring({frame: f + 0.5, fps: FPS, from: 0.7, to: 1, config: {stiffness: 400, damping: 17, mass: 1}}) : 0.7;
        const opacity = shown ? Math.min(1, 0.35 + 0.5 * f) : 0;
        const rise = ((1 - s) / 0.3) * H * 0.0035;
        const color = line.sage?.includes(w.i) ? C.sage600 : line.accent?.includes(w.i) ? C.terracotta700 : C.ink;
        return (
          <React.Fragment key={w.i}>
            {k > 0 ? ' ' : null}
            <span
              style={{
                display: 'inline-block',
                color,
                opacity,
                transform: `translateY(${rise}px) scale(${s})`,
                // A word after the first grows from its left edge, into the
                // space the next word has not taken yet: from its centre, a
                // long word's overshoot (about 1.06) reached back into the
                // space before it ("it measures", review 2, D8).
                transformOrigin: k === 0 ? '50% 60%' : '0% 60%',
              }}
            >
              {w.text}
            </span>
          </React.Fragment>
        );
      })}
    </div>
  );
};
