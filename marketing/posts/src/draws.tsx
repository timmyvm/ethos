import React from 'react';
import {FONT} from './fonts';
import {clamp01, easeInOutCubic, easeOutCubic, lerp} from './motion';
import {C, EDGE, R, SHADOW, Theme, THEMES} from './tokens';

// Drawings on the stage, in the app's ink and accent and nothing else
// (posts.json assets.stage): a pace axis (d02), the Filler control line
// (d07), the score's two halves (d21), a topic card with a 1:00 ring
// (answer_this), seven recordings and their middle (d15). Every number a
// drawing shows is read from posts.json or is the formula the post states.

export type DrawProps = {
  w: number;
  h: number;
  props: Record<string, unknown>;
  prev?: Record<string, unknown>;
  /** 0 to 1 over the first 0.7 s of the scene, eased. */
  p: number;
  /** Seconds since the scene started, and its length. */
  t: number;
  len: number;
  /** Seconds since the drawing's first scene started. */
  since: number;
  /** Seconds since it arrived (a first scene's drawing starts on frame 0, review 1, H1). */
  age: number;
  /** The format's ground and inks. */
  theme?: Theme;
};

/** The drawing's inks on its format's ground: the dark ground takes the dark theme's (app/globals.css dark). */
const inks = (th: Theme = THEMES.walkthrough) => ({
  ink: th.ink,
  muted: th.muted,
  accent: th.accent,
  mark: C.terracotta500,
  track: th.dark ? 'rgba(242, 242, 242, 0.16)' : C.stone200,
  ground: th.dark ? '#151414' : '#ffffff',
  zone: th.dark ? 'rgba(230, 180, 140, 0.16)' : 'rgba(198, 113, 57, 0.14)',
  dim: th.dark ? 'rgba(242, 242, 242, 0.2)' : 'rgba(32, 30, 29, 0.18)',
});

const label = (size: number, weight = 500, color: string = C.stone500): React.CSSProperties => ({
  fontFamily: FONT,
  fontSize: size,
  fontWeight: weight,
  color,
  lineHeight: 1,
  letterSpacing: weight >= 700 ? '-0.005em' : '0',
  whiteSpace: 'pre',
});

/**
 * d02: words a minute from 100 to 200, the 130 to 160 zone shaded, a marker. Natural size 840x330 (840x410 with "Example").
 * The axis runs x 80 to 760, so 200's label ends by x 880 on the post (review 2, H1). `compact: 1` (840x290) is the end
 * card's form: the tag beside the marker, "Example" at 40 in the unit line's place, so under the pill it keeps about 700
 * wide instead of shrinking to 490 (posts review final, L3). It folds over the scene's first 0.7 s.
 */
const PaceAxis: React.FC<DrawProps> = ({w, h, props, prev, p, t, theme}) => {
  const K = inks(theme);
  const s = w / 840;
  const lo = 100;
  const hi = 200;
  const [b0, b1] = (props.band as [number, number]) ?? [130, 160];
  const x = (v: number) => (80 + ((v - lo) / (hi - lo)) * 680) * s;
  const cmp = lerp((prev?.compact as number) ?? 0, (props.compact as number) ?? 0, prev ? p : 1);
  const axisY = lerp(230, 150, cmp) * s;
  const drawIn = props.drawIn ? easeOutCubic(clamp01(t / 0.8)) : 1;
  const marker = props.marker as number | undefined;
  const prevMarker = prev?.marker as number | undefined;
  const mv = marker === undefined ? undefined : prevMarker === undefined ? marker : lerp(prevMarker, marker, p);
  const drop = marker !== undefined && prevMarker === undefined ? easeOutCubic(clamp01(t / 0.45)) : 1;
  const inside = mv !== undefined && mv >= b0 && mv <= b1;
  const tag = props.tag as string | undefined;
  return (
    <svg width={w} height={h} style={{overflow: 'visible'}}>
      <rect x={x(b0)} y={axisY - 120 * s} width={(x(b1) - x(b0)) * drawIn} height={120 * s} rx={10 * s} fill={K.zone} />
      <line x1={x(b0)} x2={x(b0)} y1={axisY - 120 * s} y2={axisY} stroke={K.mark} strokeWidth={4 * s} opacity={drawIn} />
      <line x1={x(b1)} x2={x(b1)} y1={axisY - 120 * s} y2={axisY} stroke={K.mark} strokeWidth={4 * s} opacity={drawIn} />
      <line x1={x(lo)} x2={lerp(x(lo), x(hi), drawIn)} y1={axisY} y2={axisY} stroke={K.ink} strokeWidth={6 * s} strokeLinecap="round" />
      {[lo, b0, b1, hi].map((v) => (
        <g key={v} opacity={clamp01((drawIn - ((v - lo) / (hi - lo)) * 0.6) / 0.4)}>
          <line x1={x(v)} x2={x(v)} y1={axisY} y2={axisY + 18 * s} stroke={K.ink} strokeWidth={4 * s} />
          <foreignObject x={x(v) - 80 * s} y={axisY + 30 * s} width={160 * s} height={60 * s}>
            <div style={{...label(40 * s, v === b0 || v === b1 ? 800 : 600, v === b0 || v === b1 ? K.accent : K.ink), textAlign: 'center'}}>{v}</div>
          </foreignObject>
        </g>
      ))}
      {mv !== undefined ? (
        <g transform={`translate(${x(mv)}, ${lerp(-40 * s, 0, drop)})`} opacity={drop}>
          <line x1={0} x2={0} y1={axisY - 150 * s} y2={axisY - 14 * s} stroke={inside ? K.ink : K.accent} strokeWidth={5 * s} />
          <circle cx={0} cy={axisY} r={16 * s} fill={inside ? K.ink : K.accent} stroke={K.ground} strokeWidth={5 * s} />
          {tag ? (
            <foreignObject x={(lerp(0, 76, cmp) - 160) * s} y={axisY - lerp(222, 146, cmp) * s} width={320 * s} height={70 * s}>
              <div style={{...label(56 * s, 800, inside ? K.ink : K.accent), textAlign: 'center'}}>{tag}</div>
            </foreignObject>
          ) : null}
        </g>
      ) : null}
      {cmp < 1 ? (
        <foreignObject x={0} y={axisY + 92 * s} width={w} height={50 * s} opacity={1 - cmp}>
          <div style={{...label(36 * s, 600, K.muted), textAlign: 'center'}}>words a minute</div>
        </foreignObject>
      ) : null}
      {props.example ? (
        <foreignObject x={0} y={axisY + lerp(146, 92, cmp) * s} width={w} height={56 * s}>
          <div style={{...label(lerp(34, 40, cmp) * s, 500, K.muted), textAlign: 'center'}}>Example</div>
        </foreignObject>
      ) : null}
    </svg>
  );
};

/**
 * d07: Filler control against fillers a minute, 100 at 0 falling straight
 * to 0 at 8. Drawn on an 840 grid, natural size 840x420; any height: the
 * plot takes what the axis labels leave, so a short box (under a row card,
 * review 2, H1) gives a flatter line. The axis ends at x 730, so its "8"
 * ends by x 880 on the post.
 */
const FillerLine: React.FC<DrawProps> = ({w, h, props, t, len, theme}) => {
  const K = inks(theme);
  const s = w / 840;
  const X = (v: number) => (110 + (v / 8) * 620) * s;
  const top = 34 * s;
  const base = h - 118 * s;
  const Y = (v: number) => top + ((100 - v) / 100) * (base - top);
  const drawIn = props.drawIn ? easeInOutCubic(clamp01(t / 1.2)) : 1;
  const hl = props.highlight ? easeInOutCubic(clamp01((t - 0.2) / Math.max(0.8, Math.min(2.2, len - 0.6)))) : props.lit ? 1 : 0;
  const point = props.point as [number, number] | undefined;
  const drop = point ? easeOutCubic(clamp01((t - ((props.pointAt as number) ?? 0.2)) / 0.45)) : 0;
  const x1 = lerp(X(0), X(8), drawIn);
  const y1 = lerp(Y(100), Y(0), drawIn);
  return (
    <svg width={w} height={h} style={{overflow: 'visible'}}>
      <line x1={X(0)} x2={X(8)} y1={Y(0)} y2={Y(0)} stroke={K.track} strokeWidth={4 * s} />
      <line x1={X(0)} x2={X(0)} y1={Y(0)} y2={Y(100)} stroke={K.track} strokeWidth={4 * s} />
      {[0, 2, 4, 6, 8].map((v) => (
        <foreignObject key={v} x={X(v) - 50 * s} y={Y(0) + 16 * s} width={100 * s} height={50 * s}>
          <div style={{...label(38 * s, 600, K.muted), textAlign: 'center'}}>{v}</div>
        </foreignObject>
      ))}
      {[100, 0].map((v) => (
        <foreignObject key={v} x={X(0) - 120 * s} y={Y(v) - 20 * s} width={100 * s} height={50 * s}>
          <div style={{...label(38 * s, 600, K.muted), textAlign: 'right'}}>{v}</div>
        </foreignObject>
      ))}
      <line x1={X(0)} y1={Y(100)} x2={x1} y2={y1} stroke={K.ink} strokeWidth={9 * s} strokeLinecap="round" />
      {hl > 0 ? (
        <line x1={X(0)} y1={Y(100)} x2={lerp(X(0), X(8), hl)} y2={lerp(Y(100), Y(0), hl)} stroke={K.mark} strokeWidth={13 * s} strokeLinecap="round" />
      ) : null}
      {point ? (
        <g opacity={drop} transform={`translate(${X(point[0])}, ${Y(point[1]) - (1 - drop) * 50 * s})`}>
          <line x1={0} x2={0} y1={0} y2={Y(0) - Y(point[1])} stroke={K.accent} strokeWidth={4 * s} strokeDasharray={`${10 * s} ${8 * s}`} />
          <circle cx={0} cy={0} r={20 * s} fill={K.accent} stroke={K.ground} strokeWidth={6 * s} />
          <foreignObject x={-240 * s} y={-96 * s} width={260 * s} height={70 * s}>
            <div style={{...label(60 * s, 800, K.accent), textAlign: 'right'}}>{String(point[1])}</div>
          </foreignObject>
        </g>
      ) : null}
      <foreignObject x={X(0)} y={Y(0) + 74 * s} width={X(8) - X(0)} height={50 * s}>
        <div style={{...label(36 * s, 600, K.muted), textAlign: 'center'}}>fillers a minute</div>
      </foreignObject>
    </svg>
  );
};

type Row = [string, number];

/**
 * d21: the score's 1000 as two halves, each with its parts. Natural size
 * 840x412 with both lists, 840x100 for the bars alone. The judged
 * column's numbers stand 40 in from the drawing's edge, so they end by
 * x 880 on the post (review 2, H1).
 */
const ScoreSplit: React.FC<DrawProps> = ({w, props, prev, p, t, age, theme}) => {
  const K = inks(theme);
  const s = w / 840;
  const half = (w - 14 * s) / 2;
  const barH = 100 * s;
  const left = (props.left as Row[]) ?? [];
  const right = (props.right as Row[]) ?? [];
  const showL = !!props.showLeft;
  const showR = !!props.showRight;
  const dimL = !!props.dimLeft;
  // posts review final, L4: on the first beat the halves draw themselves from frame 0 (the left from 0, the right from 0.2 s)
  const grow = (i: number) => (props.drawIn ? easeOutCubic(clamp01((t + 0.1 - 0.2 * i) / 0.7)) : easeOutCubic(clamp01(age / 0.6)));
  // a dim that comes in with its scene fades over the scene's first 0.7 s
  const dimAmt = dimL ? (prev?.dimLeft ? 1 : p) : 0;
  const list = (rows: Row[], x0: number, on: boolean, was: boolean, dim: number, inset: number) => (
    <div style={{position: 'absolute', left: x0, top: barH + 22 * s, width: half}}>
      {rows.map(([name, n], i) => {
        // a column already drawn in the scene before stays put across the cut, never retyped (posts review final, L4)
        const a = on ? (was ? 1 : easeOutCubic(clamp01((t - 0.15 - i * 0.12) / 0.3))) : 0;
        return (
          <div
            key={name}
            style={{
              display: 'flex',
              justifyContent: 'space-between',
              alignItems: 'baseline',
              padding: `${9 * s}px ${inset * s}px ${9 * s}px ${14 * s}px`,
              borderBottom: `${2 * s}px solid ${K.track}`,
              opacity: a * (1 - 0.58 * dim),
              transform: `translateY(${(1 - a) * 14 * s}px)`,
            }}
          >
            <span style={label(36 * s, 500, K.ink)}>{name}</span>
            <span style={label(38 * s, 800, K.ink)}>{n}</span>
          </div>
        );
      })}
    </div>
  );
  const bar = (x0: number, fill: string, text: string, dim: number, g: number) => (
    <div
      style={{
        position: 'absolute',
        left: x0,
        top: 0,
        width: half,
        height: barH,
        borderRadius: R.card * 0.6 * s,
        background: fill,
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center',
        opacity: 1 - 0.58 * dim,
        transform: `scaleX(${g})`,
        transformOrigin: x0 === 0 ? '100% 50%' : '0% 50%',
        boxShadow: SHADOW.card,
      }}
    >
      {/* the label shows once the bar has mostly grown, never squeezed by it */}
      <span style={{...label(50 * s, 800, '#ffffff'), opacity: clamp01((g - 0.7) / 0.3)}}>{text}</span>
    </div>
  );
  return (
    <div style={{position: 'absolute', inset: 0}}>
      {bar(0, theme?.dark ? '#3a3735' : C.ink, (props.leftLabel as string) ?? '', dimAmt, grow(0))}
      {bar(half + 14 * s, C.terracotta700, (props.rightLabel as string) ?? '', 0, grow(1))}
      {list(left, 0, showL, !!prev?.showLeft, dimAmt, 14)}
      {list(right, half + 14 * s, showR, !!prev?.showRight, 0, 40)}
    </div>
  );
};

/** answer_this: the topic on a card, and a 1:00 ring that runs down. Natural size 840x670: the card 280, so under an end beat's pill the prompt still ends above y 1248 (review 2, H1). */
const PromptCard: React.FC<DrawProps> = ({w, props, since}) => {
  const s = w / 840;
  const ringAt = props.ringAt as number | undefined;
  const cardH = 280 * s;
  // `full`: the cover's clock, a full 1:00 at rest
  const elapsed = ringAt === undefined || props.full ? 0 : Math.max(0, since - ringAt);
  // it keeps counting under the end card: a sweep back to 1:00 there read as the clock jumping (posts review final, L8)
  const left = Math.max(0, 60 - elapsed);
  const shown = Math.min(60, Math.ceil(left - 1e-6));
  const ringIn = ringAt === undefined ? 0 : ringAt <= 0 || props.full ? 1 : easeOutCubic(clamp01(elapsed / 0.35));
  const d = 320 * s;
  const r = d / 2 - 14 * s;
  const circ = 2 * Math.PI * r;
  const ringOnly = !!props.ringOnly;
  const ringTop = ringOnly ? 40 * s : cardH + 60 * s;
  return (
    <div style={{position: 'absolute', inset: 0}}>
      <div
        style={{
          position: 'absolute',
          left: 0,
          top: 0,
          width: w,
          height: cardH,
          borderRadius: R.card * s,
          background: C.raised,
          boxShadow: `${SHADOW.card}, ${EDGE}`,
          display: ringOnly ? 'none' : 'flex',
          alignItems: 'center',
          justifyContent: 'center',
          padding: `0 ${56 * s}px`,
          boxSizing: 'border-box',
        }}
      >
        <div style={{fontFamily: FONT, fontSize: 60 * s, fontWeight: 800, lineHeight: 1.1, letterSpacing: '-0.012em', color: C.ink, textAlign: 'center'}}>
          {props.prompt as string}
        </div>
      </div>
      {ringAt !== undefined ? (
        <div style={{position: 'absolute', left: (w - d) / 2, top: ringTop, width: d, height: d, opacity: ringIn, transform: `scale(${lerp(0.9, 1, ringIn)})`}}>
          <svg width={d} height={d}>
            <circle cx={d / 2} cy={d / 2} r={r} fill="none" stroke={C.stone200} strokeWidth={18 * s} />
            <circle
              cx={d / 2}
              cy={d / 2}
              r={r}
              fill="none"
              stroke={C.terracotta500}
              strokeWidth={18 * s}
              strokeLinecap="round"
              strokeDasharray={`${circ} ${circ}`}
              strokeDashoffset={circ * (1 - left / 60)}
              transform={`rotate(-90 ${d / 2} ${d / 2})`}
            />
          </svg>
          <div
            style={{
              position: 'absolute',
              inset: 0,
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              ...label(96 * s, 800, C.ink),
              fontVariantNumeric: 'tabular-nums',
            }}
          >
            {`${Math.floor(shown / 60)}:${String(shown % 60).padStart(2, '0')}`}
          </div>
        </div>
      ) : null}
    </div>
  );
};

/** d15: seven recordings' scores and the middle one, "your line". Natural size 840x430. */
const SevenBars: React.FC<DrawProps> = ({w, h, props, age, theme}) => {
  const K = inks(theme);
  const s = w / 840;
  const scores = (props.scores as number[]) ?? [];
  const sorted = [...scores].sort((a, b) => a - b);
  const line = sorted[Math.floor(sorted.length / 2)];
  const lo = 520;
  const hi = 740;
  const top = 40 * s;
  const base = 330 * s;
  const Y = (v: number) => lerp(base, top, (v - lo) / (hi - lo));
  const bw = 74 * s;
  const gap = (w - 160 * s - scores.length * bw) / (scores.length - 1);
  const lineIn = easeOutCubic(clamp01((age - 0.9) / 0.5));
  return (
    <div style={{position: 'absolute', inset: 0}}>
      <svg width={w} height={h} style={{overflow: 'visible'}}>
        {scores.map((v, i) => {
          const a = easeOutCubic(clamp01((age - 0.1 - i * 0.08) / 0.4));
          const x = 80 * s + i * (bw + gap);
          const y = lerp(base, Y(v), a);
          return <rect key={i} x={x} y={y} width={bw} height={base - y} rx={14 * s} fill={v === line ? K.ink : K.dim} />;
        })}
        <line x1={50 * s} x2={lerp(50 * s, w - 50 * s, lineIn)} y1={Y(line)} y2={Y(line)} stroke={K.mark} strokeWidth={6 * s} strokeDasharray={`${18 * s} ${12 * s}`} />
      </svg>
      <div style={{position: 'absolute', right: 64 * s, top: Y(line) - 64 * s, ...label(44 * s, 800, K.accent), opacity: lineIn}}>your line</div>
      <div style={{position: 'absolute', left: 0, width: w, top: base + 28 * s, textAlign: 'center', ...label(34 * s, 500, K.muted)}}>Example</div>
    </div>
  );
};

/** Day N: his take's excerpt as a wave, played left to right over the beat. Natural size 840x170. */
const Wave: React.FC<DrawProps> = ({w, h, props, t, len}) => {
  const peaks = (props.peaks as number[]) ?? [];
  if (!peaks.length) return null;
  const bw = w / peaks.length;
  const head = clamp01(t / Math.max(0.1, len - 0.3));
  return (
    <svg width={w} height={h}>
      {peaks.map((v, i) => {
        const bh = Math.max(6, v * h * 0.92);
        const played = i / peaks.length <= head;
        return <rect key={i} x={i * bw + bw * 0.18} y={(h - bh) / 2} width={bw * 0.64} height={bh} rx={bw * 0.3} fill={played ? C.ink : 'rgba(32, 30, 29, 0.2)'} />;
      })}
    </svg>
  );
};

/** d26: the five things Ethos counts, each after its tone's square, as the lessons list heads them. They wrap to three rows: natural size 840x260 holds them all (review 2, M1). */
const Chips: React.FC<DrawProps> = ({w, props, age}) => {
  const s = w / 840;
  const names = (props.names as string[]) ?? [];
  const tones = (props.tones as string[]) ?? [];
  return (
    <div style={{position: 'absolute', inset: 0, display: 'flex', flexWrap: 'wrap', justifyContent: 'center', alignContent: 'center', gap: `${18 * s}px ${16 * s}px`}}>
      {names.map((n, i) => {
        const a = easeOutCubic(clamp01((age - 0.15 - i * 0.1) / 0.3));
        return (
          <div
            key={n}
            style={{
              display: 'flex',
              alignItems: 'center',
              gap: 14 * s,
              padding: `${16 * s}px ${26 * s}px`,
              borderRadius: 999,
              background: C.raised,
              boxShadow: `${SHADOW.card}, ${EDGE}`,
              opacity: a,
              transform: `translateY(${(1 - a) * 16 * s}px)`,
            }}
          >
            <div style={{width: 20 * s, height: 20 * s, borderRadius: 6 * s, background: tones[i]}} />
            <span style={label(40 * s, 700, C.ink)}>{n}</span>
          </div>
        );
      })}
    </div>
  );
};

export const DRAWS: Record<string, React.FC<DrawProps>> = {
  chips: Chips,
  wave: Wave,
  pace: PaceAxis,
  fillerLine: FillerLine,
  split: ScoreSplit,
  prompt: PromptCard,
  seven: SevenBars,
};
