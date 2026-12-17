import React from 'react';
import {Freeze, Img, OffthreadVideo, staticFile} from 'remotion';
import {FONT} from './fonts';
import {Box, El, View} from './scene';
import {C, EDGE, FPS, R, SHADOW, Theme, THEMES} from './tokens';

/** The view that shows a card's whole crop. */
export function baseView(el: El): View {
  const c = el.crop ?? {x: 0, y: 0, w: el.px![0], h: el.px![1]};
  return {cx: c.x + c.w / 2, cy: c.y + c.h / 2, zoom: 1};
}

/** A view kept inside the crop, so a push never shows past the picture's edge. */
export function clampView(el: El, v: View): View {
  const c = el.crop ?? {x: 0, y: 0, w: el.px![0], h: el.px![1]};
  const z = Math.max(1, v.zoom);
  const hw = c.w / (2 * z);
  const hh = c.h / (2 * z);
  return {cx: Math.min(Math.max(v.cx, c.x + hw), c.x + c.w - hw), cy: Math.min(Math.max(v.cy, c.y + hh), c.y + c.h - hh), zoom: z};
}

/** Source px to px inside the card's box, under a view. */
export function project(el: El, box: Box, v: View, sx: number, sy: number) {
  const c = el.crop ?? {x: 0, y: 0, w: el.px![0], h: el.px![1]};
  const k = (box.w / c.w) * v.zoom;
  return {x: (sx - v.cx) * k + box.w / 2, y: (sy - v.cy) * k + box.h / 2, k};
}

/** The picture inside a card: a still, or a clip held at one frame per video frame. */
export const Media: React.FC<{src: string; px: [number, number]; frame: number | null; style: React.CSSProperties}> = ({src, px, frame, style}) => {
  const s: React.CSSProperties = {position: 'absolute', width: px[0], height: px[1], ...style};
  if (frame === null || /\.png$|\.jpg$/.test(src)) return <Img src={staticFile(src)} style={s} />;
  return (
    <Freeze frame={Math.max(0, Math.round(frame))}>
      <OffthreadVideo src={staticFile(src)} muted style={s} />
    </Freeze>
  );
};

/** A card as the app draws one (`.card`): white, radius 16, hairline, a soft shadow on the white ground. */
export const CardFrame: React.FC<{box: Box; radius?: number; style?: React.CSSProperties; children?: React.ReactNode}> = ({box, radius, style, children}) => (
  <div
    style={{
      position: 'absolute',
      left: box.x,
      top: box.y,
      width: box.w,
      height: box.h,
      borderRadius: radius ?? Math.min(R.card, box.h * 0.22),
      background: C.capture,
      boxShadow: `${SHADOW.card}, ${EDGE}`,
      overflow: 'hidden',
      ...style,
    }}
  >
    {children}
  </div>
);

/**
 * The ink pill the ad ends on: speakethos.com. It stands in the picture band,
 * so it keeps to the lower box (x 120 to 780): 46 px type, about 460 wide.
 * On the dark ground it turns light.
 */
export const Pill: React.FC<{box: Box; style?: React.CSSProperties; theme?: Theme}> = ({box, style, theme = THEMES.walkthrough}) => (
  <div
    style={{
      position: 'absolute',
      left: box.x - 60,
      width: box.w + 120,
      top: box.y,
      height: box.h,
      display: 'flex',
      justifyContent: 'center',
      alignItems: 'center',
      ...style,
    }}
  >
    <div
      style={{
        background: theme.pill,
        color: theme.pillInk,
        borderRadius: 999,
        padding: '32px 46px',
        fontFamily: FONT,
        fontWeight: 700,
        fontSize: 46,
        lineHeight: 1,
        letterSpacing: '-0.005em',
        boxShadow: SHADOW.card,
      }}
    >
      speakethos.com
    </div>
  </div>
);

/**
 * The tap the ad draws (marketing/video/src/parts.tsx): a translucent white
 * disc with a thin ring on the target, pressing in, gone by the frame the
 * next screen is drawn on.
 */
export const TapDisc: React.FC<{t: number; x: number; y: number; press: number}> = ({t, x, y, press}) => {
  const appear = press - 0.36;
  const left = Math.round(press * FPS) - Math.round(t * FPS);
  if (t < appear || left <= 0) return null;
  const a = Math.min(1, (t - appear) / 0.1);
  const down = Math.max(0, 1 - Math.abs(t - (press - 0.13)) / 0.08);
  const out = Math.min(1, left / 4);
  const scale = (1.15 - 0.15 * a) * (1 - 0.16 * down);
  const d = 76;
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
