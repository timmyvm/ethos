import React from 'react';
import {Img, OffthreadVideo, Sequence, staticFile} from 'remotion';
import {C, EDGE, FPS, R, SHADOW} from './tokens';
import {LEAD} from './timeline';

/** Composition frame for a voiceover time. */
export const frameAt = (t: number) => Math.round((t + LEAD) * FPS);

/**
 * A card, as the app draws one (`.card`): white, radius 16, its hairline,
 * and a soft shadow so it stands on the white ground.
 */
export const Card: React.FC<{
  x: number;
  y: number;
  w: number;
  h: number;
  radius?: number;
  fill?: string;
  style?: React.CSSProperties;
  children?: React.ReactNode;
}> = ({x, y, w, h, radius = R.card, fill = C.capture, style, children}) => (
  <div
    style={{
      position: 'absolute',
      left: x,
      top: y,
      width: w,
      height: h,
      borderRadius: radius,
      background: fill,
      boxShadow: `${SHADOW.card}, ${EDGE}`,
      overflow: 'hidden',
      ...style,
    }}
  >
    {children}
  </div>
);

/** A real capture, placed at a scale of its own pixels. */
export const Shot: React.FC<{src: string; px: [number, number]; scale: number; x?: number; y?: number; style?: React.CSSProperties}> = ({
  src,
  px,
  scale,
  x = 0,
  y = 0,
  style,
}) => (
  <Img
    src={staticFile(src)}
    style={{position: 'absolute', left: x, top: y, width: px[0] * scale, height: px[1] * scale, ...style}}
  />
);

/**
 * A real screen recording, played from `clipAt` seconds of the clip at
 * voiceover time `from`, until `to`.
 */
export const Clip: React.FC<{
  src: string;
  from: number;
  to: number;
  clipAt: number;
  w: number;
  h: number;
  x?: number;
  y?: number;
  style?: React.CSSProperties;
}> = ({src, from, to, clipAt, w, h, x = 0, y = 0, style}) => {
  const f0 = frameAt(from);
  const dur = Math.max(1, frameAt(to) - f0);
  return (
    <Sequence from={f0} durationInFrames={dur} layout="none">
      <OffthreadVideo
        src={staticFile(src)}
        muted
        trimBefore={Math.max(0, Math.round(clipAt * FPS))}
        style={{position: 'absolute', left: x, top: y, width: w, height: h, ...style}}
      />
    </Sequence>
  );
};

/**
 * The tap the reference draws: a translucent white disc with a thin ring,
 * held on the target, pressing on the action.
 */
export const TapDisc: React.FC<{t: number; x: number; y: number; press: number}> = ({t, x, y, press}) => {
  const appear = press - 0.28;
  if (t < appear || t > press + 0.45) return null;
  const a = Math.min(1, (t - appear) / 0.1);
  const down = t >= press ? Math.max(0, 1 - Math.abs(t - press - 0.07) / 0.12) : 0;
  const out = t > press + 0.22 ? Math.max(0, 1 - (t - press - 0.22) / 0.2) : 1;
  const scale = (1.15 - 0.15 * a) * (1 - 0.16 * down);
  const d = 84;
  return (
    <div
      style={{
        position: 'absolute',
        left: x - d / 2,
        top: y - d / 2,
        width: d,
        height: d,
        borderRadius: d,
        background: 'rgba(255, 255, 255, 0.42)',
        boxShadow: '0 0 0 3px rgba(255, 255, 255, 0.95), 0 6px 18px rgba(0, 0, 0, 0.22)',
        opacity: a * out,
        transform: `scale(${scale})`,
      }}
    />
  );
};
