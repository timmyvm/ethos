import React from 'react';
import {FONT} from './fonts';
import {clamp01, easeInOutCubic, easeOutCubic, lerp} from './motion';
import {C, EDGE, R, SHADOW} from './tokens';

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
  /** Seconds since it arrived (a first scene's drawing is already in on frame 0). */
  age: number;
};

const label = (size: number, weight = 500, color: string = C.stone500): React.CSSProperties => ({
  fontFamily: FONT,
  fontSize: size,
  fontWeight: weight,
  color,
  lineHeight: 1,
  letterSpacing: weight >= 700 ? '-0.005em' : '0',
  whiteSpace: 'pre',
});

/** d02: words a minute from 100 to 200, the 130 to 160 zone shaded, a marker. Natural size 840x330. */
const PaceAxis: React.FC<DrawProps> = ({w, h, props, prev, p, t}) => {
  const s = w / 840;
  const lo = 100;
  const hi = 200;
  const [b0, b1] = (props.band as [number, number]) ?? [130, 160];
  const x = (v: number) => (40 + ((v - lo) / (hi - lo)) * 760) * s;
  const axisY = 230 * s;
  const drawIn = props.drawIn ? easeOutCubic(clamp01(t / 0.8)) : 1;
  const marker = props.marker as number | undefined;
  const prevMarker = prev?.marker as number | undefined;
  const mv = marker === undefined ? undefined : prevMarker === undefined ? marker : lerp(prevMarker, marker, p);
  const drop = marker !== undefined && prevMarker === undefined ? easeOutCubic(clamp01(t / 0.45)) : 1;
  const inside = mv !== undefined && mv >= b0 && mv <= b1;
  const tag = props.tag as string | undefined;
  return (
    <svg width={w} height={h} style={{overflow: 'visible'}}>
      <rect x={x(b0)} y={axisY - 120 * s} width={(x(b1) - x(b0)) * drawIn} height={120 * s} rx={10 * s} fill="rgba(198, 113, 57, 0.14)" />
      <line x1={x(b0)} x2={x(b0)} y1={axisY - 120 * s} y2={axisY} stroke={C.terracotta500} strokeWidth={4 * s} opacity={drawIn} />
      <line x1={x(b1)} x2={x(b1)} y1={axisY - 120 * s} y2={axisY} stroke={C.terracotta500} strokeWidth={4 * s} opacity={drawIn} />
      <line x1={x(lo)} x2={lerp(x(lo), x(hi), drawIn)} y1={axisY} y2={axisY} stroke={C.ink} strokeWidth={6 * s} strokeLinecap="round" />
      {[lo, b0, b1, hi].map((v) => (
        <g key={v} opacity={clamp01(drawIn * 1.4 - (v - lo) / (hi - lo))}>
          <line x1={x(v)} x2={x(v)} y1={axisY} y2={axisY + 18 * s} stroke={C.ink} strokeWidth={4 * s} />
          <foreignObject x={x(v) - 80 * s} y={axisY + 30 * s} width={160 * s} height={60 * s}>
            <div style={{...label(38 * s, v === b0 || v === b1 ? 700 : 500, v === b0 || v === b1 ? C.terracotta700 : C.stone500), textAlign: 'center'}}>{v}</div>
          </foreignObject>
        </g>
      ))}
      {mv !== undefined ? (
        <g transform={`translate(${x(mv)}, ${lerp(-40 * s, 0, drop)})`} opacity={drop}>
          <line x1={0} x2={0} y1={axisY - 150 * s} y2={axisY - 14 * s} stroke={inside ? C.ink : C.terracotta700} strokeWidth={5 * s} />
          <circle cx={0} cy={axisY} r={16 * s} fill={inside ? C.ink : C.terracotta700} stroke="#fff" strokeWidth={5 * s} />
          {tag ? (
            <foreignObject x={-160 * s} y={axisY - 222 * s} width={320 * s} height={70 * s}>
              <div style={{...label(52 * s, 800, inside ? C.ink : C.terracotta700), textAlign: 'center'}}>{tag}</div>
            </foreignObject>
          ) : null}
        </g>
      ) : null}
      <foreignObject x={0} y={axisY + 92 * s} width={w} height={50 * s}>
        <div style={{...label(34 * s, 500, C.stone400), textAlign: 'center'}}>words a minute</div>
      </foreignObject>
    </svg>
  );
};

/** d07: Filler control against fillers a minute, 100 at 0 falling straight to 0 at 8. Natural size 840x480. */
const FillerLine: React.FC<DrawProps> = ({w, h, props, t, len}) => {
  const s = Math.min(w / 840, h / 480);
  const ox = (w - 840 * s) / 2;
  const X = (v: number) => ox + (120 + (v / 8) * 660) * s;
  const Y = (v: number) => (40 + ((100 - v) / 100) * 330) * s;
  const drawIn = props.drawIn ? easeInOutCubic(clamp01(t / 1.2)) : 1;
  const hl = props.highlight ? easeInOutCubic(clamp01((t - 0.2) / Math.max(0.8, Math.min(2.2, len - 0.6)))) : props.lit ? 1 : 0;
  const point = props.point as [number, number] | undefined;
  const drop = point ? easeOutCubic(clamp01((t - ((props.pointAt as number) ?? 0.2)) / 0.45)) : 0;
  const x1 = lerp(X(0), X(8), drawIn);
  const y1 = lerp(Y(100), Y(0), drawIn);
  return (
    <svg width={w} height={h} style={{overflow: 'visible'}}>
      <line x1={X(0)} x2={X(8)} y1={Y(0)} y2={Y(0)} stroke={C.stone200} strokeWidth={4 * s} />
      <line x1={X(0)} x2={X(0)} y1={Y(0)} y2={Y(100)} stroke={C.stone200} strokeWidth={4 * s} />
      {[0, 2, 4, 6, 8].map((v) => (
        <foreignObject key={v} x={X(v) - 50 * s} y={Y(0) + 16 * s} width={100 * s} height={50 * s}>
          <div style={{...label(36 * s), textAlign: 'center'}}>{v}</div>
        </foreignObject>
      ))}
      {[100, 0].map((v) => (
        <foreignObject key={v} x={X(0) - 120 * s} y={Y(v) - 20 * s} width={100 * s} height={50 * s}>
          <div style={{...label(36 * s), textAlign: 'right'}}>{v}</div>
        </foreignObject>
      ))}
      <line x1={X(0)} y1={Y(100)} x2={x1} y2={y1} stroke={C.ink} strokeWidth={9 * s} strokeLinecap="round" />
      {hl > 0 ? (
        <line x1={X(0)} y1={Y(100)} x2={lerp(X(0), X(8), hl)} y2={lerp(Y(100), Y(0), hl)} stroke={C.terracotta500} strokeWidth={13 * s} strokeLinecap="round" />
      ) : null}
      {point ? (
        <g opacity={drop} transform={`translate(${X(point[0])}, ${Y(point[1]) - (1 - drop) * 50 * s})`}>
          <line x1={0} x2={0} y1={0} y2={Y(0) - Y(point[1])} stroke={C.terracotta700} strokeWidth={4 * s} strokeDasharray={`${10 * s} ${8 * s}`} />
          <circle cx={0} cy={0} r={20 * s} fill={C.terracotta700} stroke="#fff" strokeWidth={6 * s} />
          <foreignObject x={-240 * s} y={-96 * s} width={260 * s} height={70 * s}>
            <div style={{...label(56 * s, 800, C.terracotta700), textAlign: 'right'}}>{String(point[1])}</div>
          </foreignObject>
        </g>
      ) : null}
      <foreignObject x={X(0)} y={Y(0) + 74 * s} width={X(8) - X(0)} height={50 * s}>
        <div style={{...label(34 * s, 500, C.stone400), textAlign: 'center'}}>fillers a minute</div>
      </foreignObject>
    </svg>
  );
};

type Row = [string, number];

/** d21: the score's 1000 as two halves, each with its parts. Natural size 840x500. */
const ScoreSplit: React.FC<DrawProps> = ({w, props, t, age}) => {
  const s = w / 840;
  const half = (w - 14 * s) / 2;
  const barH = 112 * s;
  const left = (props.left as Row[]) ?? [];
  const right = (props.right as Row[]) ?? [];
  const showL = !!props.showLeft;
  const showR = !!props.showRight;
  const dimL = !!props.dimLeft;
  const grow = easeOutCubic(clamp01(age / 0.6));
  const list = (rows: Row[], x0: number, on: boolean, dim: boolean) => (
    <div style={{position: 'absolute', left: x0, top: barH + 34 * s, width: half}}>
      {rows.map(([name, n], i) => {
        const a = on ? easeOutCubic(clamp01((t - 0.15 - i * 0.12) / 0.3)) : 0;
        return (
          <div
            key={name}
            style={{
              display: 'flex',
              justifyContent: 'space-between',
              alignItems: 'baseline',
              padding: `${12 * s}px ${10 * s}px`,
              borderBottom: `${2 * s}px solid ${C.stone200}`,
              opacity: a * (dim ? 0.42 : 1),
              transform: `translateY(${(1 - a) * 14 * s}px)`,
            }}
          >
            <span style={label(34 * s, 500, C.ink)}>{name}</span>
            <span style={label(36 * s, 800, C.ink)}>{n}</span>
          </div>
        );
      })}
    </div>
  );
  const bar = (x0: number, fill: string, text: string, dim: boolean) => (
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
        opacity: dim ? 0.42 : 1,
        transform: `scaleX(${grow})`,
        transformOrigin: x0 === 0 ? '100% 50%' : '0% 50%',
        boxShadow: SHADOW.card,
      }}
    >
      <span style={label(46 * s, 700, '#ffffff')}>{text}</span>
    </div>
  );
  return (
    <div style={{position: 'absolute', inset: 0}}>
      {bar(0, C.ink, (props.leftLabel as string) ?? '', dimL)}
      {bar(half + 14 * s, C.terracotta700, (props.rightLabel as string) ?? '', false)}
      {list(left, 0, showL, dimL)}
      {list(right, half + 14 * s, showR, false)}
    </div>
  );
};

/** answer_this: the topic on a card, and a 1:00 ring that runs down. Natural size 840x700. */
const PromptCard: React.FC<DrawProps> = ({w, props, since}) => {
  const s = w / 840;
  const ringAt = props.ringAt as number | undefined;
  const cardH = 300 * s;
  const elapsed = ringAt === undefined ? 0 : Math.max(0, since - ringAt);
  const left = Math.max(0, 60 - elapsed);
  const shown = Math.ceil(left - 1e-6);
  const ringIn = ringAt === undefined ? 0 : easeOutCubic(clamp01(elapsed / 0.35));
  const d = 240 * s;
  const r = d / 2 - 12 * s;
  const circ = 2 * Math.PI * r;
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
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'center',
          padding: `0 ${56 * s}px`,
          boxSizing: 'border-box',
        }}
      >
        <div style={{fontFamily: FONT, fontSize: 60 * s, fontWeight: 700, lineHeight: 1.16, letterSpacing: '-0.012em', color: C.ink, textAlign: 'center'}}>
          {props.prompt as string}
        </div>
      </div>
      {ringAt !== undefined ? (
        <div style={{position: 'absolute', left: (w - d) / 2, top: cardH + 50 * s, width: d, height: d, opacity: ringIn, transform: `scale(${lerp(0.9, 1, ringIn)})`}}>
          <svg width={d} height={d}>
            <circle cx={d / 2} cy={d / 2} r={r} fill="none" stroke={C.stone200} strokeWidth={14 * s} />
            <circle
              cx={d / 2}
              cy={d / 2}
              r={r}
              fill="none"
              stroke={C.terracotta500}
              strokeWidth={14 * s}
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
              ...label(78 * s, 800, C.ink),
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
const SevenBars: React.FC<DrawProps> = ({w, h, props, age}) => {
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
  const gap = (w - 120 * s - scores.length * bw) / (scores.length - 1);
  const lineIn = easeOutCubic(clamp01((age - 0.9) / 0.5));
  return (
    <div style={{position: 'absolute', inset: 0}}>
      <svg width={w} height={h} style={{overflow: 'visible'}}>
        {scores.map((v, i) => {
          const a = easeOutCubic(clamp01((age - 0.1 - i * 0.08) / 0.4));
          const x = 60 * s + i * (bw + gap);
          const y = lerp(base, Y(v), a);
          return <rect key={i} x={x} y={y} width={bw} height={base - y} rx={14 * s} fill={v === line ? C.ink : 'rgba(32, 30, 29, 0.18)'} />;
        })}
        <line x1={30 * s} x2={lerp(30 * s, w - 30 * s, lineIn)} y1={Y(line)} y2={Y(line)} stroke={C.terracotta500} strokeWidth={6 * s} strokeDasharray={`${18 * s} ${12 * s}`} />
      </svg>
      <div style={{position: 'absolute', right: 30 * s, top: Y(line) - 64 * s, ...label(40 * s, 700, C.terracotta700), opacity: lineIn}}>your line</div>
      <div style={{position: 'absolute', left: 0, width: w, top: base + 28 * s, textAlign: 'center', ...label(32 * s, 500, C.stone400)}}>Example</div>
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

/** d26: the five things Ethos counts, each after its tone's square, as the lessons list heads them. Natural size 840x170. */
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
