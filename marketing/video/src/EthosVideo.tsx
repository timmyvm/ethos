import React from 'react';
import {AbsoluteFill, Img, OffthreadVideo, Sequence, staticFile, useCurrentFrame} from 'remotion';
import {Captions} from './Captions';
import {FONT} from './fonts';
import {useMetrics} from './metrics';
import {arrive, clamp01, easeInOutCubic, easeOutCubic, inOut, leave, lerp, sheet} from './motion';
import {Card, Clip, frameAt, Shot, TapDisc} from './parts';
import {Sound} from './Sound';
import {beats, Beats, Ending, LEAD} from './timeline';
import {C, FPS, GROUND, H, PX, R, SHADOW, W} from './tokens';

export type EthosProps = {ending: Ending};

// The nine beats of the format, in Ethos's own pictures. Times are
// voiceover seconds from src/timeline.ts; every picture is a real capture
// from public/app (see public/app/manifest.json for what each one is).

/** Rects the hero element travels through: the icon, the footage card, the phone. */
type Rect = {x: number; y: number; w: number; h: number; r: number};
const ICON: Rect = {x: 390, y: 730, w: 300, h: 300, r: 300 * 0.2237};
const FOOTAGE: Rect = {x: 205, y: 270, w: 670, h: 1060, r: R.sheet};
const BEZEL = 14;
const SCREEN_W = 508; // the phone's screen, 390 CSS px wide
const SCREEN_K = SCREEN_W / 390; // video px per CSS px inside the phone
const SCREEN_H = 844 * SCREEN_K;
const PHONE: Rect = {
  x: 540 - SCREEN_W / 2 - BEZEL,
  y: 242,
  w: SCREEN_W + 2 * BEZEL,
  h: SCREEN_H + 2 * BEZEL,
  r: SCREEN_W * 0.12 + BEZEL,
};
const lerpRect = (a: Rect, b: Rect, p: number): Rect => ({
  x: lerp(a.x, b.x, p),
  y: lerp(a.y, b.y, p),
  w: lerp(a.w, b.w, p),
  h: lerp(a.h, b.h, p),
  r: lerp(a.r, b.r, p),
});
/** A point on the phone's screen (CSS px of the 390x844 capture) in video px. */
const onScreen = (cx: number, cy: number) => ({x: PHONE.x + BEZEL + cx * SCREEN_K, y: PHONE.y + BEZEL + cy * SCREEN_K});

// Tap targets, from public/app/manifest.json (CSS px of the capture).
const START = onScreen(40 + 310 / 2, 468 + 48 / 2);
const RECORD = onScreen(146 + 98 / 2, 680 + 98 / 2);
const STOP = onScreen(147 + 96 / 2, 671 + 96 / 2);

export const EthosVideo: React.FC<EthosProps> = ({ending}) => {
  const frame = useCurrentFrame();
  const t = frame / FPS - LEAD;
  const b = beats(ending);
  const metrics = useMetrics();

  return (
    <AbsoluteFill style={{background: GROUND, fontFamily: FONT, color: C.ink}}>
      <Hero t={t} b={b} />
      <ClockChip t={t} b={b} />
      <TapDisc t={t} x={ICON.x + ICON.w / 2} y={ICON.y + ICON.h / 2} press={b.iconTap} />
      <TapDisc t={t} x={START.x} y={START.y} press={b.startPress} />
      <TapDisc t={t} x={RECORD.x} y={RECORD.y} press={b.recordPress} />
      <TapDisc t={t} x={STOP.x} y={STOP.y} press={b.stopPress} />
      <MeasureCards t={t} b={b} />
      <ScoreCard t={t} b={b} />
      <DemosMoment t={t} b={b} />
      <Tomorrow t={t} b={b} />
      <Offer t={t} b={b} />
      <EndCard t={t} b={b} ending={ending} />
      <ExampleLabel t={t} b={b} />
      {metrics ? <Captions ending={ending} endAt={b.end} metrics={metrics} /> : null}
      <Sound ending={ending} b={b} />
    </AbsoluteFill>
  );
};

/**
 * Beats 1 to 4: one element the whole way. The icon arrives, is tapped,
 * opens into the footage (the app launching), and the footage card becomes
 * the phone, which then plays the real walk: Today, Start, Record, the take,
 * Stop and the wait.
 */
const Hero: React.FC<{t: number; b: Beats}> = ({t, b}) => {
  if (t > b.score + 0.3) return null;
  const inA = arrive(t, -LEAD, {dur: 0.27, blur: 22, scale: 0.92, rise: 0});
  const p1 = sheet(t - b.morph1);
  const p2 = sheet(t - b.morph2);
  let rect = lerpRect(ICON, FOOTAGE, p1);
  rect = lerpRect(rect, PHONE, p2);

  // the icon presses under the tap
  const press = t >= b.iconTap ? Math.max(0, 1 - Math.abs(t - b.iconTap - 0.06) / 0.12) : 0;
  // a slow drift on the footage, then the push-in on the take and back out
  const drift = t > b.morph1 && t < b.morph2 + 0.5 ? 0.03 * clamp01((t - b.morph1) / (b.morph2 - b.morph1)) * (1 - p2) : 0;
  const zoomIn = easeInOutCubic((t - b.pushIn) / 0.47) - easeInOutCubic((t - b.pullOut) / 0.27);
  const zoom = 1 + 0.22 * zoomIn;
  const lift = -124 * zoomIn;
  const L = leave(t, b.score - 0.05, {dur: 0.17, blur: 26});
  // beat 4: once the rows stand over it, the phone steps back as a ghost
  // (the reference's pop-out leaves the device behind, faded)
  const ghost = easeOutCubic((t - b.cardPausing) / 0.3);

  const bezel = BEZEL * p2;
  const iconOn = 1 - clamp01((t - b.morph1) / 0.13);
  const footageOn = clamp01((t - b.morph1) / 0.13) * (1 - clamp01((t - b.morph2) / 0.15));
  const screenOn = clamp01((t - b.morph2) / 0.15);
  const innerW = rect.w - 2 * bezel;
  const innerH = rect.h - 2 * bezel;
  const vidH = innerW * (844 / 390);
  const blur = inA.blur + L.blur + 5 * ghost;

  return (
    <div
      style={{
        position: 'absolute',
        left: rect.x,
        top: rect.y,
        width: rect.w,
        height: rect.h,
        borderRadius: rect.r,
        background: p2 > 0 ? C.ink : C.raised,
        boxShadow: p2 > 0.5 ? SHADOW.lifted : SHADOW.card,
        opacity: inA.opacity * L.opacity * (1 - 0.5 * ghost),
        filter: blur > 0.05 ? `blur(${blur}px)` : undefined,
        transform: `translateY(${lift}px) scale(${inA.scale * (1 - 0.06 * press) * (1 + drift) * zoom * (1 - 0.03 * ghost)})`,
        transformOrigin: '50% 50%',
      }}
    >
      <div
        style={{
          position: 'absolute',
          left: bezel,
          top: bezel,
          width: innerW,
          height: innerH,
          borderRadius: Math.max(0, rect.r - bezel),
          overflow: 'hidden',
          background: C.raised,
        }}
      >
        {iconOn > 0 ? (
          <Img src={staticFile('brand/icon-512.png')} style={{position: 'absolute', inset: 0, width: '100%', height: '100%', objectFit: 'cover', opacity: iconOn}} />
        ) : null}
        <Sequence from={frameAt(b.morph1 - 0.05)} durationInFrames={frameAt(b.morph2 + 0.2) - frameAt(b.morph1 - 0.05)} layout="none">
          <OffthreadVideo
            src={staticFile('broll/talk-kitchen.mp4')}
            muted
            style={{position: 'absolute', inset: 0, width: '100%', height: '100%', objectFit: 'cover', opacity: footageOn}}
          />
        </Sequence>
        <div style={{position: 'absolute', left: 0, top: 0, width: innerW, height: vidH, opacity: screenOn}}>
          <PhoneScreen t={t} b={b} w={innerW} h={vidH} />
        </div>
      </div>
    </div>
  );
};

/**
 * The phone's screen: two real recordings cut on still moments so the taps
 * land on the words. The walk (b3-walk.mp4): Start tapped at 1.50 s of the
 * clip, Record at 3.83 s. The wait (b4-wait.mp4): Stop at 0.30 s, the words
 * and their numbers land at 2.83 s.
 */
const PhoneScreen: React.FC<{t: number; b: Beats; w: number; h: number}> = ({t, b, w, h}) => {
  // a cut a minute later in the take, softened by a three-frame blur
  const cutBlur = 6 * (1 - clamp01((t - b.waitIn) / 0.1));
  return (
    <>
      <Clip src="app/b3-walk.mp4" from={b.morph2} to={b.walkCut} clipAt={1.5 - (b.startPress - b.morph2)} w={w} h={h} />
      <Clip src="app/b3-walk.mp4" from={b.walkCut} to={b.waitIn + 0.15} clipAt={3.83 - (b.recordPress - b.walkCut)} w={w} h={h} />
      <Clip src="app/b4-wait.mp4" from={b.waitIn} to={b.waitCut} clipAt={0.3 - (b.stopPress - b.waitIn)} w={w} h={h} style={{filter: cutBlur > 0.05 ? `blur(${cutBlur}px)` : undefined}} />
      <Clip src="app/b4-wait.mp4" from={b.waitCut} to={b.score + 0.3} clipAt={2.83 - (b.wordsLand - b.waitCut)} w={w} h={h} />
    </>
  );
};

/** Beat 2: the recorder's real clock, ticking, as a callout off the footage's edge. */
const ClockChip: React.FC<{t: number; b: Beats}> = ({t, b}) => {
  const {style, visible} = inOut(t, b.clockChip, b.morph2 - 0.05, {dur: 0.12, blur: 10, scale: 0.94});
  if (!visible) return null;
  const s = 400 / 630;
  const w = 630 * s;
  const h = 170 * s;
  const pad = 18;
  return (
    <div style={{position: 'absolute', left: 935 - w - 2 * pad, top: 1110, width: w + 2 * pad, height: h + 2 * pad, ...style}}>
      <Card x={0} y={0} w={w + 2 * pad} h={h + 2 * pad}>
        <Clip src="app/b2-clock.mp4" from={b.clockChip - 0.1} to={b.morph2 + 0.2} clipAt={0.6} w={w} h={h} x={pad} y={pad} />
      </Card>
    </div>
  );
};

/** Beat 4: one real row per noun, lifted out over the phone as it says it. */
const MeasureCards: React.FC<{t: number; b: Beats}> = ({t, b}) => {
  const W_CARD = 864;
  const x = (W - W_CARD) / 2;
  const s = 0.74;
  const rows = [
    {src: 'app/b4-row-fillers.png', px: [1122, 126] as [number, number], at: b.cardFillers, y: 925},
    {src: 'app/b4-row-pausing.png', px: [1002, 162] as [number, number], at: b.cardPausing, y: 1062},
    {src: 'app/b4-row-pace.png', px: [1122, 126] as [number, number], at: b.cardPace, y: 1226},
  ];
  return (
    <>
      {rows.map((r, i) => {
        const {style, visible} = inOut(t, r.at, b.score - 0.08 + i * (2 / FPS), {dur: 0.22, blur: 12});
        if (!visible) return null;
        const w = r.px[0] * s;
        const h = r.px[1] * s;
        const padY = 14;
        return (
          <div key={r.src} style={{position: 'absolute', left: x, top: r.y, width: W_CARD, height: h + 2 * padY, ...style}}>
            <Card x={0} y={0} w={W_CARD} h={h + 2 * padY}>
              <Shot src={r.src} px={r.px} scale={s} x={(W_CARD - w) / 2} y={padY} />
            </Card>
          </div>
        );
      })}
    </>
  );
};

/** Beat 5's score card, which parks at the top for beat 6. */
const SCORE = {w: 909, pad: 24, s: 0.92, px: [936, 498] as [number, number]};
const scoreCardH = SCORE.px[1] * SCORE.s + 2 * SCORE.pad;

const ScoreCard: React.FC<{t: number; b: Beats}> = ({t, b}) => {
  if (t < b.score || t > b.day2 + 0.3) return null;
  const A = arrive(t, b.score, {dur: 0.25, blur: 16});
  const L = leave(t, b.day2, {dur: 0.16, blur: 24});
  const p = sheet(t - b.park);
  const restY = 812;
  const parkScale = 0.44;
  const parkY = 250 + (scoreCardH * parkScale) / 2;
  const cy = lerp(restY, parkY, p);
  const scale = lerp(1, parkScale, p) * A.scale;
  const blur = A.blur + L.blur;
  const cw = SCORE.px[0] * SCORE.s;
  const ch = SCORE.px[1] * SCORE.s;
  const clipFrom = b.score + 0.05;
  return (
    <div
      style={{
        position: 'absolute',
        left: (W - SCORE.w) / 2,
        top: cy - scoreCardH / 2 + A.dy,
        width: SCORE.w,
        height: scoreCardH,
        opacity: A.opacity * L.opacity,
        transform: `scale(${scale})`,
        filter: blur > 0.05 ? `blur(${blur}px)` : undefined,
      }}
    >
      <Card x={0} y={0} w={SCORE.w} h={scoreCardH} radius={R.sheet}>
        <Shot src="app/b5-score-core.png" px={SCORE.px} scale={SCORE.s} x={(SCORE.w - cw) / 2} y={SCORE.pad} />
        <Clip src="app/b5-score-land.mp4" from={clipFrom} to={clipFrom + 3.3} clipAt={0} w={cw} h={ch} x={(SCORE.w - cw) / 2} y={SCORE.pad} />
      </Card>
    </div>
  );
};

/** Demos's card: his line with its moment and the cue for tomorrow (a real capture). */
const DEMOS = {w: 829, pad: 30, s: 0.7, px: [1098, 890] as [number, number]};
const demosH = DEMOS.px[1] * DEMOS.s + 2 * DEMOS.pad;

const DemosMoment: React.FC<{t: number; b: Beats}> = ({t, b}) => {
  const card = inOut(t, b.demos, b.day2, {dur: 0.26, blur: 16});
  const row = inOut(t, b.oneThing, b.day2 + 2 / FPS, {dur: 0.22, blur: 12});
  const x = (W - DEMOS.w) / 2;
  const y = 498;
  const cw = DEMOS.px[0] * DEMOS.s;
  // the terracotta ring: Ethos's mark for a moment, around the line's count and time
  const ringP = easeOutCubic((t - b.number) / 0.3);
  const rs = 0.74;
  const rowW = 1002 * rs;
  const rowH = 162 * rs;
  return (
    <>
      {card.visible ? (
        <div style={{position: 'absolute', left: x, top: y, width: DEMOS.w, height: demosH, ...card.style}}>
          <Card x={0} y={0} w={DEMOS.w} h={demosH} radius={R.sheet}>
            <Clip src="app/b6-demos-idle.mp4" from={b.demos - 0.05} to={b.day2 + 0.3} clipAt={0} w={cw} h={DEMOS.px[1] * DEMOS.s} x={DEMOS.pad} y={DEMOS.pad} />
          </Card>
          {t > b.number ? (
            <div
              style={{
                position: 'absolute',
                left: DEMOS.pad + 56 * 2.1 - 10,
                top: DEMOS.pad + 10 * 2.1 - 6,
                width: (318 - 56) * 2.1 + 20,
                height: (48 - 10) * 2.1 + 12,
                borderRadius: 999,
                boxShadow: `0 0 0 ${5 * ringP}px ${C.terracotta500}`,
                opacity: ringP,
                transform: `scale(${lerp(1.08, 1, ringP)})`,
              }}
            />
          ) : null}
        </div>
      ) : null}
      {row.visible ? (
        <div style={{position: 'absolute', left: x, top: y + demosH + 22, width: DEMOS.w, height: rowH + 24, ...row.style}}>
          <Card x={0} y={0} w={DEMOS.w} h={rowH + 24}>
            <Shot src="app/b6-row-filler-control.png" px={[1002, 162]} scale={rs} x={(DEMOS.w - rowW) / 2} y={12} />
          </Card>
        </div>
      ) : null}
    </>
  );
};

/** Beat 7: the next day's warm-up on yesterday's cue, then his answer, the count in sage. */
const Tomorrow: React.FC<{t: number; b: Beats}> = ({t, b}) => {
  const warm = inOut(t, b.warmup, b.offer, {dur: 0.24, blur: 14});
  const ans = inOut(t, b.answer, b.offer + 2 / FPS, {dur: 0.26, blur: 16});
  const ws = 0.72;
  const wW = 1098 * ws;
  const wH = 384 * ws;
  const warmCardH = wH + 40;
  const top = 290;
  const ansY = top + warmCardH + 24;
  const cw = DEMOS.px[0] * DEMOS.s;
  const ch = DEMOS.px[1] * DEMOS.s;
  // the clip's bubble lands 0.40 s in (b7-answer-land.mp4 starts 1.0 s into
  // the capture); its idle clip hands over at 1.40 s, so the still takes over first
  const clipFrom = b.answer - 0.02;
  const stillAt = clipFrom + 1.15;
  const stillOn = clamp01((t - stillAt) / 0.1);
  return (
    <>
      {warm.visible ? (
        <div style={{position: 'absolute', left: (W - 831) / 2, top, width: 831, height: warmCardH, ...warm.style}}>
          <Card x={0} y={0} w={831} h={warmCardH}>
            <Shot src="app/b7-warmup.png" px={[1098, 384]} scale={ws} x={(831 - wW) / 2} y={20} />
          </Card>
        </div>
      ) : null}
      {ans.visible ? (
        <div style={{position: 'absolute', left: (W - DEMOS.w) / 2, top: ansY, width: DEMOS.w, height: demosH, ...ans.style}}>
          <Card x={0} y={0} w={DEMOS.w} h={demosH} radius={R.sheet}>
            <Clip src="app/b7-answer-land.mp4" from={clipFrom} to={stillAt + 0.12} clipAt={0.25} w={cw} h={ch} x={DEMOS.pad} y={DEMOS.pad} />
            {stillOn > 0 ? (
              <Shot src="app/b7-answer-demos.png" px={[1098, 891]} scale={DEMOS.s} x={DEMOS.pad} y={DEMOS.pad} style={{opacity: stillOn}} />
            ) : null}
          </Card>
        </div>
      ) : null}
    </>
  );
};

/** Beat 8: three real score cards, dealt one per word. */
const Offer: React.FC<{t: number; b: Beats}> = ({t, b}) => {
  if (t < b.offer || t > b.end + 0.3) return null;
  const s = 0.56;
  const cw = 936 * s;
  const ch = 498 * s;
  const pad = 22;
  const w = cw + 2 * pad;
  const h = ch + 2 * pad;
  const cards = [
    {src: 'app/b5-score-core.png', cx: 522, cy: 440, rot: -3},
    {src: 'app/b8-card-one-star.png', cx: 560, cy: 790, rot: 2.5},
    {src: 'app/b8-card-three-star.png', cx: 528, cy: 1140, rot: -1.5},
  ];
  const settle = easeOutCubic((t - (b.end - 0.25)) / 0.25);
  const groupScale = 1 - 0.04 * settle;
  const L = leave(t, b.end, {dur: 0.17, blur: 26});
  return (
    <div style={{position: 'absolute', inset: 0, opacity: L.opacity, filter: L.blur > 0.05 ? `blur(${L.blur}px)` : undefined, transform: `scale(${groupScale})`}}>
      {cards.map((c, i) => {
        const at = b.deal[i];
        if (t < at) return null;
        const p = sheet(t - at);
        const a = arrive(t, at, {dur: 0.22, blur: 14, scale: 0.94, rise: 0});
        const dy = 110 * (1 - p);
        const rot = c.rot * p;
        return (
          <div
            key={c.src}
            style={{
              position: 'absolute',
              left: c.cx - w / 2,
              top: c.cy - h / 2 + dy,
              width: w,
              height: h,
              opacity: a.opacity,
              filter: a.blur > 0.05 ? `blur(${a.blur}px)` : undefined,
              transform: `rotate(${rot}deg) scale(${a.scale})`,
            }}
          >
            <Card x={0} y={0} w={w} h={h} radius={R.sheet}>
              <Shot src={c.src} px={[936, 498]} scale={s} x={pad} y={pad} />
            </Card>
          </div>
        );
      })}
    </div>
  );
};

/**
 * Beat 9: the icon, the wordmark as the splash draws it (Lexend 800,
 * uppercase, 0.02em; components/Splash.tsx), then the way in: an ink pill
 * with the address (NOW), or Apple's own badge, unaltered (STORE).
 */
const EndCard: React.FC<{t: number; b: Beats; ending: Ending}> = ({t, b, ending}) => {
  if (t < b.end) return null;
  const icon = arrive(t, b.end + 0.03, {dur: 0.27, blur: 22, scale: 0.92, rise: 0});
  const word = arrive(t, b.end + 0.33, {dur: 0.25, blur: 16, scale: 0.94, rise: 0});
  const cta = arrive(t, b.cta, {dur: 0.25, blur: 16, scale: 0.94, rise: 0});
  const fx = (a: ReturnType<typeof arrive>): React.CSSProperties => ({
    opacity: a.opacity,
    filter: a.blur > 0.05 ? `blur(${a.blur}px)` : undefined,
    transform: `scale(${a.scale})`,
  });
  const iconSize = 290;
  return (
    <>
      <Img
        src={staticFile('brand/icon-512.png')}
        style={{
          position: 'absolute',
          left: (W - iconSize) / 2,
          top: 620,
          width: iconSize,
          height: iconSize,
          borderRadius: iconSize * 0.2237,
          boxShadow: SHADOW.card,
          ...fx(icon),
        }}
      />
      <div
        style={{
          position: 'absolute',
          left: 0,
          width: W,
          top: 968,
          textAlign: 'center',
          fontWeight: 800,
          fontSize: 112,
          lineHeight: 1,
          letterSpacing: '0.02em',
          textTransform: 'uppercase',
          color: C.ink,
          ...fx(word),
        }}
      >
        ethos
      </div>
      {ending === 'now' ? (
        <div style={{position: 'absolute', left: 0, width: W, top: 1130, display: 'flex', justifyContent: 'center', ...fx(cta)}}>
          <div
            style={{
              background: C.ink,
              color: '#ffffff',
              borderRadius: 999,
              padding: '26px 56px',
              fontWeight: 600,
              fontSize: 46,
              lineHeight: 1,
              letterSpacing: '-0.005em',
            }}
          >
            speakethos.com
          </div>
        </div>
      ) : (
        <div style={{position: 'absolute', left: 0, width: W, top: 1124, display: 'flex', justifyContent: 'center', ...fx(cta)}}>
          <Img src={staticFile('brand/app-store-badge.svg')} style={{height: 128, width: (128 * 119.66407) / 40}} />
        </div>
      )}
    </>
  );
};

/**
 * The numbers are a made-up account's, as About says of its own sample
 * (app/(marketing)/about/page.tsx: "Example numbers: ..."). Quiet, above
 * the band, while numbers are on screen.
 */
const ExampleLabel: React.FC<{t: number; b: Beats}> = ({t, b}) => {
  const a = clamp01((t - b.wordsLand) / 0.25) * (1 - clamp01((t - b.end) / 0.16));
  if (a <= 0) return null;
  return (
    <div
      style={{
        position: 'absolute',
        left: 0,
        width: W,
        top: H * 0.097,
        textAlign: 'center',
        fontWeight: 500,
        fontSize: 13 * PX,
        lineHeight: 1,
        color: C.stone400,
        opacity: a,
      }}
    >
      Example numbers
    </div>
  );
};
