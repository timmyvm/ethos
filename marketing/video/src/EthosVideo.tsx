import React from 'react';
import {AbsoluteFill, Img, OffthreadVideo, Sequence, staticFile, useCurrentFrame} from 'remotion';
import {Captions} from './Captions';
import {FONT} from './fonts';
import {useMetrics} from './metrics';
import {arrive, clamp01, easeInOutCubic, easeOutCubic, inOut, leave, lerp, sheet} from './motion';
import {Card, Clip, frameAt, Shot, TapDisc} from './parts';
import {Sound} from './Sound';
import {beats, Beats, Ending, LEAD} from './timeline';
import {C, FPS, GROUND, PX, R, SAFE, SHADOW, W} from './tokens';

export type EthosProps = {ending: Ending};

// The nine beats of the format, in Ethos's own pictures. Times are
// voiceover seconds from src/timeline.ts; every picture is a real capture
// from public/app (see public/app/manifest.json for what each one is).

/** Where the three opening scenes stand: the icon, the footage card, the phone. */
type Rect = {x: number; y: number; w: number; h: number; r: number};
const ICON: Rect = {x: 390, y: 730, w: 300, h: 300, r: 300 * 0.2237};
const FOOTAGE: Rect = {x: 205, y: 270, w: 670, h: 1060, r: R.sheet};
const BEZEL = 14;
const SCREEN_W = 508; // the phone's screen, 390 CSS px wide
const SCREEN_K = SCREEN_W / 390; // video px per CSS px inside the phone
const SCREEN_H = 844 * SCREEN_K;
const PHONE: Rect = {
  x: 540 - SCREEN_W / 2 - BEZEL,
  y: 230,
  w: SCREEN_W + 2 * BEZEL,
  h: SCREEN_H + 2 * BEZEL,
  r: SCREEN_W * 0.12 + BEZEL,
};
/** A point on the phone's screen (CSS px of the 390x844 capture) in video px. */
const onScreen = (cx: number, cy: number) => ({x: PHONE.x + BEZEL + cx * SCREEN_K, y: PHONE.y + BEZEL + cy * SCREEN_K});

// Tap targets, from public/app/manifest.json (CSS px of the capture). Start
// is tapped on the button's right side, so its label stays readable while
// the voice says it (review D7); Record and Stop are round, tapped centre.
const START = onScreen(40 + 310 * 0.8, 468 + 48 / 2);
const RECORD = onScreen(146 + 98 / 2, 680 + 98 / 2);
const STOP = onScreen(147 + 96 / 2, 671 + 96 / 2);

/**
 * The push-in on "and answer today's topic": small enough that the topic
 * card (its top at about CSS y 74 on the recorder) stays under SAFE.top and
 * the phone's foot stays over the captions (review D6).
 */
const PUSH = {zoom: 1.08, lift: 4};

export const EthosVideo: React.FC<EthosProps> = ({ending}) => {
  const frame = useCurrentFrame();
  const t = frame / FPS - LEAD;
  const b = beats(ending);
  const metrics = useMetrics();

  return (
    <AbsoluteFill style={{background: GROUND, fontFamily: FONT, color: C.ink}}>
      <Icon t={t} b={b} />
      <Footage t={t} b={b} />
      <Phone t={t} b={b} />
      <TapDisc t={t} x={START.x} y={START.y} press={b.startPress} />
      <TapDisc t={t} x={RECORD.x} y={RECORD.y} press={b.recordPress} />
      <TapDisc t={t} x={STOP.x} y={STOP.y} press={b.stopPress} gone={b.waitFilled} />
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
 * Beat 1: the icon, alone, on "Meet Ethos". It is not tapped and opens
 * nothing. Its arrival starts 0.2 s before the first frame, so frame 0 is
 * the icon settled (98% of the way, under half a pixel of blur), not a
 * blank stage: TikTok and Reels take the first frame as the default cover,
 * and the reference opens on its icon already drawn (review 3, R3-4).
 */
const ICON_EARLY = 0.2;

const Icon: React.FC<{t: number; b: Beats}> = ({t, b}) => {
  if (t > b.footageIn + 0.2) return null;
  const A = arrive(t, -LEAD - ICON_EARLY, {dur: 0.27, blur: 22, scale: 0.92, rise: 0});
  const L = leave(t, b.footageIn - 0.08, {dur: 0.16, blur: 24});
  const blur = A.blur + L.blur;
  return (
    <Img
      src={staticFile('brand/icon-512.png')}
      style={{
        position: 'absolute',
        left: ICON.x,
        top: ICON.y,
        width: ICON.w,
        height: ICON.h,
        borderRadius: ICON.r,
        boxShadow: SHADOW.card,
        opacity: A.opacity * L.opacity,
        filter: blur > 0.05 ? `blur(${blur}px)` : undefined,
        transform: `scale(${A.scale})`,
      }}
    />
  );
};

/**
 * Beat 2: the world outside the app, a person talking to a propped phone,
 * as its own scene with nothing of the app on it (review D5). It leaves in
 * a blur before the phone comes, so no face ever shows inside the bezel.
 */
const Footage: React.FC<{t: number; b: Beats}> = ({t, b}) => {
  const from = b.footageIn;
  const to = b.phoneIn - 0.1;
  if (t < from || t > to + 0.2) return null;
  const A = arrive(t, from, {dur: 0.27, blur: 22, scale: 0.94, rise: 0});
  const L = leave(t, to, {dur: 0.16, blur: 26});
  const blur = A.blur + L.blur;
  // a slow push on the footage itself while it holds
  const drift = 1 + 0.04 * clamp01((t - from) / (to - from));
  return (
    <div
      style={{
        position: 'absolute',
        left: FOOTAGE.x,
        top: FOOTAGE.y,
        width: FOOTAGE.w,
        height: FOOTAGE.h,
        borderRadius: FOOTAGE.r,
        overflow: 'hidden',
        background: C.ink,
        boxShadow: SHADOW.card,
        opacity: A.opacity * L.opacity,
        filter: blur > 0.05 ? `blur(${blur}px)` : undefined,
        transform: `scale(${A.scale})`,
      }}
    >
      <Sequence from={frameAt(from)} durationInFrames={frameAt(to + 0.2) - frameAt(from)} layout="none">
        <OffthreadVideo
          src={staticFile('broll/talk-kitchen.mp4')}
          muted
          style={{position: 'absolute', inset: 0, width: '100%', height: '100%', objectFit: 'cover', transform: `scale(${drift})`}}
        />
      </Sequence>
    </div>
  );
};

/**
 * Beats 3 and 4: the phone, which plays the real walk (Today, Start, Record,
 * the take, Stop and the wait), pushes in on the topic, and steps back as a
 * ghost once the rows stand over it.
 */
const Phone: React.FC<{t: number; b: Beats}> = ({t, b}) => {
  if (t < b.phoneIn || t > b.score + 0.3) return null;
  const A = arrive(t, b.phoneIn + 0.02, {dur: 0.3, blur: 22, scale: 0.94, rise: 0});
  const L = leave(t, b.score - 0.05, {dur: 0.17, blur: 26});
  const zoomIn = easeInOutCubic((t - b.pushIn) / 0.47) - easeInOutCubic((t - b.pullOut) / 0.27);
  const zoom = 1 + (PUSH.zoom - 1) * zoomIn;
  const lift = PUSH.lift * zoomIn;
  // the reference's pop-out leaves the device behind, faded: far enough back
  // that its bezel does not show between the cards (review D9)
  const ghost = easeOutCubic((t - b.cardPausing) / 0.3);
  const blur = A.blur + L.blur + 14 * ghost;
  const innerW = PHONE.w - 2 * BEZEL;
  const innerH = PHONE.h - 2 * BEZEL;
  return (
    <div
      style={{
        position: 'absolute',
        left: PHONE.x,
        top: PHONE.y,
        width: PHONE.w,
        height: PHONE.h,
        borderRadius: PHONE.r,
        background: C.ink,
        boxShadow: SHADOW.lifted,
        opacity: A.opacity * L.opacity * (1 - 0.88 * ghost),
        filter: blur > 0.05 ? `blur(${blur}px)` : undefined,
        transform: `translateY(${lift}px) scale(${A.scale * zoom * (1 - 0.07 * ghost)})`,
        transformOrigin: '50% 50%',
      }}
    >
      <div
        style={{
          position: 'absolute',
          left: BEZEL,
          top: BEZEL,
          width: innerW,
          height: innerH,
          borderRadius: PHONE.r - BEZEL,
          overflow: 'hidden',
          background: C.raised,
        }}
      >
        <PhoneScreen t={t} b={b} w={innerW} h={innerW * (844 / 390)} />
      </div>
    </div>
  );
};

/**
 * The phone's screen: two real recordings cut on still moments so the taps
 * land on the words. The walk (b3-walk.mp4): Start tapped on its frame 45,
 * Record on 115. Each tap's own frame is the stepped camera's in-between:
 * the new screen's final layout, drawn once before its transition's first
 * frame (46, 116), so on screen it flickered the finished layout for a frame
 * (review 2, D1). Neither is ever shown: the phone holds the frame before
 * the tap (44, 114) until the tap's frame, which is the transition's first.
 * The wait (b4-wait.mp4): its frame 8 is the last with Stop on screen (the
 * app blanks it on frame 9, then draws the wait a stage at a time); the
 * words land on frame 85 and are fully in by 89.
 */
const WALK_START_TAP = 45;
const WALK_RECORD_TAP = 115;
const WAIT_LAST_STOP_FRAME = 8;
const WAIT_FILLED_FRAME = 87;

const PhoneScreen: React.FC<{t: number; b: Beats; w: number; h: number}> = ({t, b, w, h}) => {
  // a cut a minute later in the take, softened by a three-frame blur
  const cutBlur = 6 * (1 - clamp01((t - b.waitIn) / 0.1));
  // Stop, then straight to the wait already filled, on the same blur
  const fillBlur = 6 * (1 - clamp01((t - b.waitFilled) / 0.1));
  const fIn = frameAt(b.waitIn);
  const fFilled = frameAt(b.waitFilled);
  const stopClipAt = (WAIT_LAST_STOP_FRAME - (fFilled - 1 - fIn)) / FPS;
  // the walk in four pieces: up to each tap (its last frame the one before
  // the tap's), then from the transition's first frame on the tap's frame
  const fPhone = frameAt(b.phoneIn);
  const fStart = frameAt(b.startPress);
  const fCut = frameAt(b.walkCut);
  const fRecord = frameAt(b.recordPress);
  return (
    <>
      <Clip src="app/b3-walk.mp4" from={b.phoneIn} to={b.startPress} clipAt={(WALK_START_TAP - (fStart - fPhone)) / FPS} w={w} h={h} />
      <Clip src="app/b3-walk.mp4" from={b.startPress} to={b.walkCut} clipAt={(WALK_START_TAP + 1) / FPS} w={w} h={h} />
      <Clip src="app/b3-walk.mp4" from={b.walkCut} to={b.recordPress} clipAt={(WALK_RECORD_TAP - (fRecord - fCut)) / FPS} w={w} h={h} />
      <Clip src="app/b3-walk.mp4" from={b.recordPress} to={b.waitIn} clipAt={(WALK_RECORD_TAP + 1) / FPS} w={w} h={h} />
      <Clip src="app/b4-wait.mp4" from={b.waitIn} to={b.waitFilled} clipAt={stopClipAt} w={w} h={h} style={{filter: cutBlur > 0.05 ? `blur(${cutBlur}px)` : undefined}} />
      <Clip src="app/b4-wait.mp4" from={b.waitFilled} to={b.score + 0.3} clipAt={WAIT_FILLED_FRAME / FPS} w={w} h={h} style={{filter: fillBlur > 0.05 ? `blur(${fillBlur}px)` : undefined}} />
    </>
  );
};

/**
 * Beat 4: one real row per noun, lifted out over the phone as it says it.
 * Fillers and Pace are the wait's own rows; Pausing is the Every number row
 * with its own measured line ("3 pauses between sentences."), cropped short
 * of its chevron so no control shows (review D9). One card style for all
 * three: the same width and padding, the three labels on one left edge and
 * the three values on one right edge, so they read as a set (review 3,
 * R3-2). The wait's rows put a label's first ink 960 capture px from its
 * value's last (320 CSS px at 390); the Every number sheet is narrower, its
 * rows capped at 354 CSS px, so its widest row, on a 430 px phone (iPhone
 * 15 Pro Max; manifest b4-row-pausing.png), puts 930 there, and Pausing is
 * drawn 3% larger (960 / 930) so its number ends where theirs do. At 390
 * its row put 812 there, and Pausing ended 110 px short of the others.
 * The wait's rows are cropped after their check mark (review 2, D5): in the
 * wait a check says a stage is done, but lifted into a card in a list it
 * reads as "passed", and fillers are this take's weakest trait. Pausing
 * keeps its trait dot, hung in the margin to the left of the labels.
 */
const MEASURE = {w: 864, s: 0.74, padY: 16, gap: 18, top: 866, inset: 84};
/** Capture px from a label's first ink to its value's last, on the wait's rows. */
const WAIT_SPAN = 985 - 25;
const MEASURE_ROWS = [
  // px: the capture's size; label: x of its label's first ink; end: x of its value's last ink (capture px)
  {src: 'app/b4-row-fillers.png', px: [1022, 126] as [number, number], label: 25, end: 985, beat: 'cardFillers' as const},
  {src: 'app/b4-row-pausing.png', px: [1038, 228] as [number, number], label: 80, end: 1010, beat: 'cardPausing' as const},
  {src: 'app/b4-row-pace.png', px: [1022, 126] as [number, number], label: 25, end: 985, beat: 'cardPace' as const},
];

const MeasureCards: React.FC<{t: number; b: Beats}> = ({t, b}) => {
  const x = (W - MEASURE.w) / 2;
  let y = MEASURE.top;
  return (
    <>
      {MEASURE_ROWS.map((r, i) => {
        // every row's label to value spans what the wait's rows span
        const s = MEASURE.s * (WAIT_SPAN / (r.end - r.label));
        const h = r.px[1] * s + 2 * MEASURE.padY;
        const top = y;
        y += h + MEASURE.gap;
        const {style, visible} = inOut(t, b[r.beat], b.score - 0.08 + i * (2 / FPS), {dur: 0.22, blur: 12});
        if (!visible) return null;
        return (
          <div key={r.src} style={{position: 'absolute', left: x, top, width: MEASURE.w, height: h, ...style}}>
            <Card x={0} y={0} w={MEASURE.w} h={h}>
              <Shot src={r.src} px={r.px} scale={s} x={MEASURE.inset - r.label * s} y={MEASURE.padY} />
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
  // parked, the card's top edge stays under the platforms' header (SAFE.top)
  const parkScale = 0.4;
  const parkY = SAFE.top + 12 + (scoreCardH * parkScale) / 2;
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
  const y = 500;
  const cw = DEMOS.px[0] * DEMOS.s;
  // The terracotta ring: Ethos's mark for a moment, round the line's count
  // and its time chip. Its box is the capture's own (b6-demos-idle.mp4 at
  // 1098x890, 3x of CSS): line 1 from x 184 (the open quote) to 915 (the
  // chip's right edge), y 83 to 151 (the chip). Padded 16 px at the sides,
  // so the open quote and the chip's end have air (review 3, R3-7: at 8 the
  // ring all but touched the quote), 9 above and 6 below, so with its 4 px
  // stroke drawn outside the box its lower edge stays 9 px over line 2 (its
  // cap tops at y 170) and its upper one well inside the bubble (its top at
  // y 25). Its corners are rounder than a pill's ends so the open quote,
  // high on the line, keeps its clearance. Capture px to video px is
  // DEMOS.s (CSS px times 2.1). Review D10.
  const ringP = easeOutCubic((t - b.number) / 0.3);
  const RING = {x0: 184, x1: 915, y0: 83, y1: 151, padX: 16, padTop: 9, padBottom: 6, radius: 30, stroke: 4};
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
                left: DEMOS.pad + (RING.x0 - RING.padX) * DEMOS.s,
                top: DEMOS.pad + (RING.y0 - RING.padTop) * DEMOS.s,
                width: (RING.x1 - RING.x0 + 2 * RING.padX) * DEMOS.s,
                height: (RING.y1 - RING.y0 + RING.padTop + RING.padBottom) * DEMOS.s,
                borderRadius: RING.radius * DEMOS.s,
                boxShadow: `0 0 0 ${RING.stroke * ringP}px ${C.terracotta500}`,
                opacity: ringP,
                transform: `scale(${lerp(1.04, 1, ringP)})`,
              }}
            />
          ) : null}
        </div>
      ) : null}
      {row.visible ? (
        <div style={{position: 'absolute', left: x, top: y + demosH + 22, width: DEMOS.w, height: rowH + 24, ...row.style}}>
          <Card x={0} y={0} w={DEMOS.w} h={rowH + 24}>
            {/* the row as the sheet draws it, 1002 px wide, cropped at 920 short of its chevron */}
            <Shot src="app/b6-row-filler-control.png" px={[920, 162]} scale={rs} x={(DEMOS.w - rowW) / 2} y={12} />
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
  // Alone, the warm-up stands where the pair's middle will be, not at the
  // top over 1000 px of white (review 2, D10); it rises to its place on the
  // sheet spring just before his answer comes in under it, far enough ahead
  // (0.2 s, 89% of the way) that the two never overlap.
  const aloneTop = (top + ansY + demosH) / 2 - warmCardH / 2;
  const warmTop = lerp(aloneTop, top, sheet(t - (b.answer - 0.2)));
  const cw = DEMOS.px[0] * DEMOS.s;
  const ch = DEMOS.px[1] * DEMOS.s;
  // The clip's bubble lands 0.40 s in (b7-answer-land.mp4 starts 1.0 s into
  // the capture), and at 1.40 s of the clip the app hands Demos over to his
  // idle clip, which drops him for a few frames. The clip plays from 0.25 s,
  // so 1.40 s of it is clipFrom + 1.15: the still is fully in by clipFrom +
  // 1.03 (clip time 1.28) and the clip ends at clipFrom + 1.1 (1.35), so
  // one of the two always shows him whole (review D2).
  const CLIP_AT = 0.25;
  const HANDOVER = 1.4;
  const clipFrom = b.answer - 0.02;
  const stillAt = clipFrom + 0.93;
  const clipTo = clipFrom + (HANDOVER - CLIP_AT) - 0.05;
  const stillOn = clamp01((t - stillAt) / 0.1);
  return (
    <>
      {warm.visible ? (
        <div style={{position: 'absolute', left: (W - 831) / 2, top: warmTop, width: 831, height: warmCardH, ...warm.style}}>
          <Card x={0} y={0} w={831} h={warmCardH}>
            <Shot src="app/b7-warmup.png" px={[1098, 384]} scale={ws} x={(831 - wW) / 2} y={20} />
          </Card>
        </div>
      ) : null}
      {ans.visible ? (
        <div style={{position: 'absolute', left: (W - DEMOS.w) / 2, top: ansY, width: DEMOS.w, height: demosH, ...ans.style}}>
          <Card x={0} y={0} w={DEMOS.w} h={demosH} radius={R.sheet}>
            <Clip src="app/b7-answer-land.mp4" from={clipFrom} to={clipTo} clipAt={CLIP_AT} w={cw} h={ch} x={DEMOS.pad} y={DEMOS.pad} />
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
    {src: 'app/b5-score-core.png', cx: 522, cy: 456, rot: -3},
    {src: 'app/b8-card-one-star.png', cx: 560, cy: 804, rot: 2.5},
    {src: 'app/b8-card-three-star.png', cx: 528, cy: 1152, rot: -1.5},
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
 * (app/(marketing)/about/page.tsx: "Example numbers: ..."). A quiet line
 * under the pictures and over the captions, while numbers are on screen:
 * clear of the platforms' header, where it would be covered (review D4),
 * and of their caption band (SAFE.bottom).
 */
const EXAMPLE_TOP = 1380;

const ExampleLabel: React.FC<{t: number; b: Beats}> = ({t, b}) => {
  const a = clamp01((t - b.waitFilled) / 0.25) * (1 - clamp01((t - b.end) / 0.16));
  if (a <= 0) return null;
  return (
    <div
      style={{
        position: 'absolute',
        left: 0,
        width: W,
        top: EXAMPLE_TOP,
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
