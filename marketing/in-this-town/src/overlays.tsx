import React from 'react';
import {AbsoluteFill} from 'remotion';
import {bump, clamp, easeOut, rand, seg} from './anim';

// 2D effects drawn over the 3D picture, all in 1080x1920 screen pixels.

const star = (r: number) => {
  const k = r * 0.22;
  return `M0 ${-r} Q${k} ${-k} ${r} 0 Q${k} ${k} 0 ${r} Q${-k} ${k} ${-r} 0 Q${-k} ${-k} 0 ${-r}Z`;
};

/** A burst of four-point sparkles from (x, y), starting at `at`. */
export const Sparkles: React.FC<{t: number; at: number; x: number; y: number; n?: number; spread?: number; color?: string; seed?: number}> = ({
  t,
  at,
  x,
  y,
  n = 9,
  spread = 260,
  color = '#fff6c2',
  seed = 1,
}) => {
  const k = (t - at) / 0.9;
  if (k <= 0 || k >= 1) return null;
  return (
    <AbsoluteFill>
      <svg width={1080} height={1920} style={{position: 'absolute'}}>
        {Array.from({length: n}).map((_, i) => {
          const a = (i / n) * Math.PI * 2 + rand(seed + i) * 0.6;
          const d = spread * (0.45 + 0.55 * rand(seed * 3 + i)) * easeOut(clamp(k * 1.4));
          const s = (24 + 30 * rand(seed * 7 + i)) * Math.sin(Math.PI * clamp(k * 1.1));
          return <path key={i} d={star(Math.max(0.1, s))} transform={`translate(${x + Math.cos(a) * d} ${y + Math.sin(a) * d}) rotate(${k * 90})`} fill={color} opacity={0.95} />;
        })}
        <path d={star(90 * bump(t, at, 0.35))} transform={`translate(${x} ${y})`} fill="#ffffff" />
      </svg>
    </AbsoluteFill>
  );
};

/** Dizzy stars circling a point (after a bonk). */
export const DizzyStars: React.FC<{t: number; from: number; to: number; x: number; y: number; r?: number}> = ({t, from, to, x, y, r = 120}) => {
  if (t < from || t > to) return null;
  const k = t - from;
  return (
    <AbsoluteFill>
      <svg width={1080} height={1920} style={{position: 'absolute'}}>
        {[0, 1, 2, 3].map((i) => {
          const a = k * 5 + (i * Math.PI) / 2;
          const sx = x + Math.cos(a) * r;
          const sy = y + Math.sin(a) * r * 0.32;
          return <path key={i} d={star(26)} transform={`translate(${sx} ${sy})`} fill="#ffd43b" stroke="#1d1b2e" strokeWidth={4} />;
        })}
      </svg>
    </AbsoluteFill>
  );
};

/** Horizontal speed streaks. dir 1 = moving right. */
export const SpeedLines: React.FC<{t: number; from: number; to: number; dir?: 1 | -1; opacity?: number}> = ({t, from, to, dir = -1, opacity = 0.7}) => {
  if (t < from || t > to) return null;
  const fade = Math.min(seg(t, from, from + 0.15), 1 - seg(t, to - 0.15, to));
  return (
    <AbsoluteFill style={{opacity: fade * opacity}}>
      <svg width={1080} height={1920} style={{position: 'absolute'}}>
        {Array.from({length: 16}).map((_, i) => {
          const y = 120 + rand(i * 2.1) * 1680;
          const len = 220 + rand(i * 3.3) * 380;
          const speed = 2600 + rand(i * 5.7) * 1600;
          const x = ((((t * speed + rand(i) * 2000) % 2400) + 2400) % 2400) - 600;
          const xx = dir === 1 ? x : 1080 - x;
          return <rect key={i} x={xx - len / 2} y={y} width={len} height={6 + rand(i * 9) * 6} rx={4} fill="#ffffff" />;
        })}
      </svg>
    </AbsoluteFill>
  );
};

/** A full-frame flash. */
export const Flash: React.FC<{t: number; at: number; dur?: number; color?: string; peak?: number}> = ({t, at, dur = 0.35, color = '#ffffff', peak = 0.85}) => {
  const k = (t - at) / dur;
  if (k <= 0 || k >= 1) return null;
  return <AbsoluteFill style={{background: color, opacity: peak * (1 - k) * (1 - k)}} />;
};

/** An expanding ring from (x, y). */
export const Shockwave: React.FC<{t: number; at: number; x: number; y: number; color?: string}> = ({t, at, x, y, color = '#ffffff'}) => {
  const k = (t - at) / 0.6;
  if (k <= 0 || k >= 1) return null;
  const r = 60 + easeOut(k) * 900;
  return (
    <AbsoluteFill>
      <svg width={1080} height={1920} style={{position: 'absolute'}}>
        <circle cx={x} cy={y} r={r} fill="none" stroke={color} strokeWidth={40 * (1 - k)} opacity={1 - k} />
      </svg>
    </AbsoluteFill>
  );
};

/** Darkened edges. `amount` 0..1. */
export const Vignette: React.FC<{amount?: number; color?: string}> = ({amount = 0.5, color = '0,0,0'}) => (
  <AbsoluteFill style={{background: `radial-gradient(ellipse at 50% 42%, rgba(${color},0) 42%, rgba(${color},${amount}) 100%)`}} />
);

export const Black: React.FC<{opacity?: number}> = ({opacity = 1}) => <AbsoluteFill style={{background: '#000', opacity}} />;
