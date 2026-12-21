import React from 'react';
import {AbsoluteFill, useCurrentFrame} from 'remotion';
import {clamp, easeOut, pop} from './anim';
import {FONT} from './fonts';
import {FPS, LINES} from './timeline';

// One word at a time, popping in on the frame it is spoken. Dot's catchphrase
// ("Full stop!") is one big yellow caption instead of two words.

type Cap = {text: string; s: number; e: number; kind: 'word' | 'catch' | 'whisper'};

const YELLOW = '#FFD43B';
const HOLD = 0.45; // how long a line's last word stays up after it is said
const GAP = 0.6; // a pause longer than this clears the screen

// Strip a word down to what is shown: no quotes, no trailing full stops,
// commas or ellipses. A question or exclamation mark stays.
const clean = (w: string) =>
  w
    .replace(/["“”]/g, '')
    .replace(/[.,…]+$/u, '')
    .replace(/^\[.*?\]$/, '');

const buildCaps = (): Cap[] => {
  const caps: Cap[] = [];
  for (const l of LINES) {
    const words = l.words.filter((w) => clean(w.w) !== '');
    if (l.speaker === 'D' && /full stop/i.test(l.text)) {
      caps.push({text: 'Full stop!', s: words[0].s, e: l.end + 0.35, kind: 'catch'});
      continue;
    }
    if (l.speaker === 'D') {
      // "Full... mmf!": the catchphrase cut off by the gag.
      words.forEach((w, i) => {
        const next = words[i + 1];
        caps.push({text: i === 0 ? 'Full…' : clean(w.w), s: w.s, e: next ? next.s : l.end + 0.35, kind: 'catch'});
      });
      continue;
    }
    words.forEach((w, i) => {
      const next = words[i + 1];
      const e = next && next.s - w.e < GAP ? next.s : w.e + (next ? 0.25 : HOLD);
      caps.push({text: clean(w.w), s: w.s, e, kind: l.speaker === 'X' ? 'whisper' : 'word'});
    });
  }
  // Never let one caption run into the next one's first frame.
  for (let i = 0; i < caps.length - 1; i++) caps[i].e = Math.min(caps[i].e, caps[i + 1].s);
  return caps;
};

export const CAPS = buildCaps();

const Word: React.FC<{cap: Cap; t: number}> = ({cap, t}) => {
  const p = pop(t, cap.s, cap.kind === 'catch' ? 0.4 : 0.22);
  const scale = 0.55 + 0.45 * p;
  const fade = clamp((cap.e - t) / 0.06);
  if (cap.kind === 'catch') {
    const size = cap.text.length > 6 ? 170 : 150;
    const wob = Math.sin((t - cap.s) * 9) * 1.5 * (1 - easeOut(clamp((t - cap.s) / 0.6)));
    return (
      <div
        style={{
          fontFamily: FONT,
          fontWeight: 900,
          fontSize: size,
          lineHeight: 1,
          color: YELLOW,
          WebkitTextStroke: '22px #000',
          paintOrder: 'stroke fill',
          whiteSpace: 'nowrap',
          transform: `rotate(${-4 + wob}deg) scale(${scale})`,
          opacity: fade,
          textShadow: '0 10px 0 rgba(0,0,0,0.35)',
        }}
      >
        {cap.text}
      </div>
    );
  }
  const size = Math.min(cap.kind === 'whisper' ? 100 : 118, 940 / (cap.text.length * 0.66));
  const shiver = cap.kind === 'whisper' ? Math.sin(t * 61) * 2 : 0;
  return (
    <div
      style={{
        fontFamily: FONT,
        fontWeight: 900,
        fontSize: size,
        lineHeight: 1,
        color: '#ffffff',
        WebkitTextStroke: '16px #000',
        paintOrder: 'stroke fill',
        whiteSpace: 'nowrap',
        transform: `translateX(${shiver}px) scale(${scale})`,
        opacity: fade,
        textShadow: '0 8px 0 rgba(0,0,0,0.3)',
      }}
    >
      {cap.text}
    </div>
  );
};

export const Captions: React.FC = () => {
  const t = useCurrentFrame() / FPS;
  const cap = CAPS.find((c) => t >= c.s && t < c.e);
  if (!cap) return null;
  return (
    <AbsoluteFill style={{alignItems: 'center', justifyContent: 'center', top: 1200 - 960, height: 1920}}>
      <Word key={`${cap.s}`} cap={cap} t={t} />
    </AbsoluteFill>
  );
};
