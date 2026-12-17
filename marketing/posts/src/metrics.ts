import {useEffect, useState} from 'react';
import {continueRender, delayRender} from 'remotion';
import {fontsReady} from './fonts';

/** Lexend's measured proportions, read from the loaded font in the page. */
export type Metrics = {
  /** Cap height as a fraction of the font size. */
  capRatio: number;
  /** Where the top of the capitals sits below a line-height-1 box's top, in em. */
  capTop: number;
  /** Width of a run of text at a size, weight and tracking (em). */
  width: (text: string, size: number, weight: number, trackEm: number) => number;
};

const FALLBACK: Metrics = {capRatio: 0.7, capTop: 0.18, width: (s, size) => s.length * size * 0.6};

function measure(): Metrics {
  const canvas = document.createElement('canvas');
  const ctx = canvas.getContext('2d');
  if (!ctx) return FALLBACK;
  const probe = 200;
  ctx.font = `700 ${probe}px Lexend`;
  const m = ctx.measureText('H');
  const asc = m.fontBoundingBoxAscent;
  const desc = m.fontBoundingBoxDescent;
  const cap = m.actualBoundingBoxAscent;
  const baseline = (probe - (asc + desc)) / 2 + asc;
  return {
    capRatio: cap / probe,
    capTop: (baseline - cap) / probe,
    width: (text, size, weight, trackEm) => {
      ctx.font = `${weight} ${size}px Lexend`;
      return ctx.measureText(text).width + text.length * trackEm * size;
    },
  };
}

/**
 * Holds the render until Lexend is in, then measures it with a canvas, so
 * captions fit and align on the real glyphs rather than a guess.
 */
export function useMetrics(): Metrics | null {
  const [handle] = useState(() => delayRender('Measuring Lexend'));
  const [metrics, setMetrics] = useState<Metrics | null>(null);
  useEffect(() => {
    fontsReady
      .then(() => document.fonts.ready)
      .then(() => setMetrics(measure()))
      .catch(() => setMetrics(FALLBACK));
  }, []);
  useEffect(() => {
    if (metrics) continueRender(handle);
  }, [metrics, handle]);
  return metrics;
}
