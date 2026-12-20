import React, {useMemo} from 'react';
import {AbsoluteFill, Img, staticFile, useCurrentFrame} from 'remotion';
import {Captions} from './Captions';
import {post, Post as PostT} from './data';
import {DIRECTION} from './direction';
import {DRAWS} from './draws';
import {FONT} from './fonts';
import {useMetrics} from './metrics';
import {arrive, clamp01, easeInOutCubic, leave, lerp} from './motion';
import {baseView, CardFrame, clampView, Media, Pill, project, TapDisc} from './parts';
import {Box, Cue, Direction, El, Layout, layoutScene, Ring as RingT, Scene, View} from './scene';
import {Sound} from './Sound';
import {Timeline, timeline, wordTime} from './timeline';
import {C, EDGE, FPS, groundOf, LAYOUT, SHADOW, Theme, themeOf, TONE, W} from './tokens';

/** `cover`: the still for the post's cover, drawn without captions. `cut: 'tiktok'`: the post's TikTok file (posts.json `tiktok_cut`). */
export type PostProps = {id: string; cover?: boolean; cut?: 'tiktok'};

const MOVE = 0.55; // s an element takes to move to its next place
/**
 * The end pill's arrival after its beat starts, when the picture under it is
 * moving down or "Example numbers" is moving under it: once both have landed,
 * so the pill never lands on top of either (posts review final, M1).
 */
const PILL_AFTER_MOVE = MOVE + 0.05;
/** Two crops of one capture with no line in common cross-dissolve over this long (posts review final, L5). */
const DISSOLVE = 0.45;

/** A cue as video seconds; `base` is the element's first scene start. */
export function cueTime(cue: Cue | undefined, base: number, tl: Timeline): number | null {
  if (cue === undefined) return null;
  if (typeof cue === 'number') return base + cue;
  if ('word' in cue) return wordTime(tl, cue.word, cue.n ?? 1) + (cue.dt ?? 0);
  return tl.starts[cue.scene] + (cue.dt ?? 0);
}

/** Whether the take, as this cut has it, says a cue's word (a TikTok cut drops the words after its end). */
function cueSaid(cue: Cue | null | undefined, tl: Timeline): boolean {
  if (!cue || typeof cue === 'number' || !('word' in cue)) return true;
  try {
    wordTime(tl, cue.word, cue.n ?? 1);
    return true;
  } catch {
    return false;
  }
}

const lerpBox = (a: Box, b: Box, p: number): Box => ({x: lerp(a.x, b.x, p), y: lerp(a.y, b.y, p), w: lerp(a.w, b.w, p), h: lerp(a.h, b.h, p)});

/** Clip seconds at video time t, from the element's keys: play at 1x, hold at a key, jump on a key. */
export function clipAt(el: El, t: number, base: number, tl: Timeline): number {
  const v = el.video!;
  const keys = v.keys.map((k) => ({T: cueTime(k.at, base, tl)!, c: k.clip}));
  let c = keys[0].c;
  for (let i = 0; i < keys.length; i++) {
    if (t < keys[i].T) break;
    const next = keys[i + 1];
    const run = keys[i].c + (t - keys[i].T);
    c = next && t < next.T ? Math.min(run, Math.max(next.c, keys[i].c)) : run;
  }
  if (v.holdFrame !== undefined) c = Math.min(c, v.holdFrame / FPS);
  return Math.max(0, c);
}

type Live = {el: El; prev?: El; box: Box; opacity: number; blur: number; scale: number; k: number; base: number; enterT: number};

export const PostVideo: React.FC<PostProps> = ({id, cover, cut}) => {
  const p: PostT = post(id);
  const dir = DIRECTION[id];
  if (!dir) throw new Error(`No direction for ${id} in src/direction.ts`);
  const tl = useMemo(() => timeline(p, cut === 'tiktok'), [p, cut]);
  const hold = useMemo(() => (dir.duckHold ?? []).map(([a, b]): [number, number] => [cueTime(a, 0, tl)!, cueTime(b, 0, tl)!]), [dir, tl]);
  return <PostStage p={p} dir={dir} tl={tl} captions={p.sound === 'vo'} cover={!!cover} sound={<Sound tl={tl} p={p} bed={dir.bed} hold={hold} />} />;
};

/**
 * The stage every video post stands on: the beats' type, the elements, the
 * Example numbers line, the captions and the sound. Day N uses it too, with
 * a post filled from Timothy's numbers (src/DayN.tsx).
 */
export const PostStage: React.FC<{p: PostT; dir: Direction; tl: Timeline; captions: boolean; cover?: boolean; sound?: React.ReactNode; overlay?: React.ReactNode}> = ({
  p,
  dir,
  tl,
  captions,
  cover,
  sound,
  overlay,
}) => {
  const id = p.id;
  const frame = useCurrentFrame();
  const t = frame / FPS;
  const metrics = useMetrics();
  const scenes = useMemo(() => (cover && dir.coverEls ? [{...dir.scenes[0], els: dir.coverEls}, ...dir.scenes.slice(1)] : dir.scenes), [cover, dir]);
  if (scenes.length !== (p.beats ?? []).length) throw new Error(`${id}: ${scenes.length} scenes for ${(p.beats ?? []).length} beats`);
  const theme = themeOf(p.format);
  const layouts: Layout[] | null = useMemo(
    () =>
      metrics
        ? scenes.map((s, k) => {
            // a line cued on a word this cut does not say is not set (h01's "Link in bio" in the TikTok file)
            const drop = (s.lineAt ?? []).map((c, i) => (cueSaid(c, tl) ? -1 : i)).filter((i) => i >= 0);
            return layoutScene(p, k, s, metrics, {captions, cover, theme, drop});
          })
        : null,
    [metrics, scenes, p, captions, cover, theme, tl],
  );
  // the scene each element's run of scenes starts in
  const runStart = useMemo(() => {
    return scenes.map((s, k) => {
      const out: Record<string, number> = {};
      for (const e of s.els) {
        let j = k;
        while (j > 0 && scenes[j - 1].els.some((x) => x.key === e.key)) j--;
        out[e.key] = j;
      }
      return out;
    });
  }, [scenes]);

  // the caption words a beat's drawing or its own lines say instead, and when the captions before them must be gone
  const {skip, stops} = useMemo(() => {
    const out = new Set<number>();
    const at: number[] = [];
    scenes.forEach((sc, j) => {
      const sp = tl.span[j];
      if (!sc.noCaptions || !sp) return;
      const from = sc.noCaptions === true ? null : cueTime(sc.noCaptions.from, tl.starts[j], tl)!;
      for (let i = sp[0]; i <= sp[1]; i++) if (from === null || tl.words[i].t >= from - 0.01) out.add(i);
      at.push(from ?? tl.starts[j]);
    });
    return {skip: out, stops: at};
  }, [scenes, tl]);

  if (!metrics || !layouts) return <AbsoluteFill style={{background: groundOf(theme)}} />;

  const starts = tl.starts;
  const last = scenes.length - 1;
  let k = 0;
  while (k < last && t >= starts[k + 1]) k++;

  const has = (s: Scene | undefined, key: string) => !!s?.els.some((e) => e.key === key);
  const live: Live[] = [];

  // the scene before, leaving
  if (k > 0 && t < starts[k] + 0.14) {
    for (const el of scenes[k - 1].els) {
      if (has(scenes[k], el.key)) continue;
      const L = leave(t, starts[k] - 0.1);
      const base = starts[runStart[k - 1][el.key]];
      live.push({el, box: layouts[k - 1].boxes[el.key], opacity: L.opacity, blur: L.blur, scale: 1, k: k - 1, base, enterT: base});
    }
  }
  // this scene
  for (const el of scenes[k].els) {
    const prevEl = scenes[k - 1]?.els.find((e) => e.key === el.key);
    const base = starts[runStart[k][el.key]];
    const box = prevEl
      ? lerpBox(layouts[k - 1].boxes[el.key], layouts[k].boxes[el.key], easeInOutCubic((t - starts[k]) / MOVE))
      : layouts[k].boxes[el.key];
    let opacity = 1;
    let blur = 0;
    let scale = 1;
    let enterT = base;
    let rise = 0;
    if (!prevEl) {
      const cue = cueTime(el.enter, starts[k], tl);
      enterT = cue ?? (k === 0 ? -1 : starts[k]);
      // the end beat's pill arrives once the picture it stands over has moved down to make room, and once "Example numbers"
      // has moved under it, never on top of either (posts review 3; posts review final, M1)
      const making = scenes[k].els.some((e) => e.kind !== 'pill' && has(scenes[k - 1], e.key));
      const labelled = scenes[k].els.some((e) => e.kind !== 'pill' && e.nums);
      if (el.kind === 'pill' && el.enter === undefined && k > 0 && (making || labelled)) enterT = starts[k] + PILL_AFTER_MOVE;
      if (t < enterT) continue;
      const A = el.rise ? arrive(t, enterT, {dur: 0.42, blur: 6, scale: 1, rise: 380}) : arrive(t, enterT, {dur: 0.26, blur: 16, scale: 0.95});
      rise = A.dy;
      opacity = A.opacity;
      blur = A.blur;
      scale = A.scale;
    }
    if (k < last && !has(scenes[k + 1], el.key)) {
      const L = leave(t, starts[k + 1] - 0.1);
      opacity *= L.opacity;
      blur += L.blur;
    }
    live.push({el, prev: prevEl, box: rise ? {...box, y: box.y + rise} : box, opacity, blur, scale, k, base, enterT});
  }

  // "Example numbers" stands over a beat whose capture shows a made-up result number, and only there (review 2, L4).
  const app = (s: Scene | undefined) => !!s?.els.some((e) => e.nums);
  const exampleOn = app(scenes[k]);
  // A voiced post's hook is read first, then the captions take its place (review 1, H1).
  const hookEnd = captions && !cover ? Math.min(starts[1] ?? Infinity, LAYOUT.hookHold) : Infinity;

  return (
    <AbsoluteFill style={{background: groundOf(theme), fontFamily: FONT, color: theme.ink, overflow: 'hidden'}}>
      <StageText t={t} k={k} scenes={scenes} layouts={layouts} starts={starts} p={p} theme={theme} hookEnd={hookEnd} tl={tl} />
      {live.map((l) => (
        <Element key={`${l.el.key}-${l.k}`} l={l} t={t} tl={tl} scenes={scenes} starts={starts} theme={theme} />
      ))}
      <ExampleLabel t={t} k={k} on={exampleOn} wasOn={app(scenes[k - 1])} starts={starts} theme={theme} y={layouts[k].exampleY} wasY={layouts[k - 1]?.exampleY} />
      {captions && !cover ? <Captions tl={tl} metrics={metrics} from={hookEnd} theme={theme} skip={skip} stops={stops} /> : null}
      {sound}
      {overlay}
    </AbsoluteFill>
  );
};

/** A row of type with its numbers in the accent and a leading "POV:" in the format's tone. */
function richRow(text: string, base: string, theme: Theme): React.ReactNode {
  const parts = text.split(/(\s+)/);
  return parts.map((w, i) => {
    if (/^\s+$/.test(w) || !w) return w;
    if (i === 0 && w === 'POV:') return <span key={i} style={{color: theme.lead}}>{w}</span>;
    if (/\d/.test(w) && base !== theme.accent && base !== theme.muted) return <span key={i} style={{color: theme.accent}}>{w}</span>;
    return w;
  });
}

/** The beat's on_screen_text as type: the hook is on screen from frame 0; on a voiced post it leaves at `hookEnd` for the captions. */
const StageText: React.FC<{t: number; k: number; scenes: Scene[]; layouts: Layout[]; starts: number[]; p: PostT; theme: Theme; hookEnd: number; tl: Timeline}> = ({
  t,
  k,
  scenes,
  layouts,
  starts,
  p,
  theme,
  hookEnd,
  tl,
}) => {
  const beats = p.beats!;
  const textOf = (j: number) => layouts[j].rows.map((r) => r.text).join('|');
  const same = (a: number, b: number) => a >= 0 && b < beats.length && textOf(a) === textOf(b) && a !== 0 && b !== 0;
  const blocks: {j: number; style: React.CSSProperties}[] = [];
  const at = (j: number) => {
    // the first scene of a run of scenes with this same type
    let s = j;
    while (s > 0 && same(s - 1, j)) s--;
    let e = j;
    while (e < beats.length - 1 && same(e + 1, j)) e++;
    const t0 = s === 0 ? -1 : starts[s];
    let t1 = e === beats.length - 1 ? Infinity : starts[e + 1] - 0.1;
    if (j === 0) t1 = Math.min(t1, hookEnd - 0.1);
    const A = arrive(t, t0, {dur: 0.26, blur: 14, scale: 0.97});
    const L = leave(t, t1);
    const blur = A.blur + L.blur;
    return {opacity: A.opacity * L.opacity, transform: `translateY(${A.dy}px) scale(${A.scale})`, filter: blur > 0.05 ? `blur(${blur}px)` : undefined};
  };
  blocks.push({j: k, style: at(k)});
  if (k > 0 && !same(k - 1, k) && t < starts[k] + 0.14) blocks.push({j: k - 1, style: at(k - 1)});
  return (
    <>
      {blocks.map(({j, style}) => (
        <div key={j} style={{position: 'absolute', inset: 0, transformOrigin: '50% 38%', ...style}}>
          {layouts[j].rows.map((r, i) => {
            // a line on its own cue arrives then, in its place in the block (h01's instruction and end card)
            const cue = scenes[j].lineAt?.[r.line];
            const A = cue ? arrive(t, cueTime(cue, starts[j], tl)!, {dur: 0.26, blur: 14, scale: 0.97}) : null;
            if (A && A.opacity <= 0) return null;
            return (
              <div
                key={i}
                style={{
                  position: 'absolute',
                  left: 0,
                  width: W,
                  top: r.y,
                  textAlign: 'center',
                  fontSize: r.style.size,
                  fontWeight: r.style.weight,
                  lineHeight: r.style.lh ?? 1.15,
                  letterSpacing: `${r.style.track ?? -0.012}em`,
                  color: r.style.color,
                  whiteSpace: 'pre',
                  ...(A
                    ? {opacity: A.opacity, transform: `translateY(${A.dy}px) scale(${A.scale})`, transformOrigin: '50% 60%', filter: A.blur > 0.05 ? `blur(${A.blur}px)` : undefined}
                    : {}),
                }}
              >
                {richRow(r.text, r.style.color, theme)}
              </div>
            );
          })}
        </div>
      ))}
    </>
  );
};

/** `flat`: drawn without its shadow, over a copy of itself (a dissolve's outgoing crop). */
const Element: React.FC<{l: Live; t: number; tl: Timeline; scenes: Scene[]; starts: number[]; theme: Theme; flat?: boolean}> = ({l, t, tl, scenes, starts, theme, flat}) => {
  const {el, box} = l;
  const fx: React.CSSProperties = {
    opacity: l.opacity,
    filter: l.blur > 0.05 ? `blur(${l.blur}px)` : undefined,
    transform: `scale(${l.scale})`,
    transformOrigin: '50% 50%',
  };
  const sceneT = t - starts[l.k];
  const sceneLen = starts[l.k + 1] - starts[l.k];

  if (el.kind === 'pill') return <Pill box={box} style={fx} theme={theme} />;
  if (el.kind === 'icon') {
    return (
      <Img
        src={staticFile('brand/icon-512.png')}
        style={{position: 'absolute', left: box.x, top: box.y, width: box.w, height: box.h, borderRadius: box.w * 0.2237, boxShadow: SHADOW.card, ...fx}}
      />
    );
  }
  if (el.kind === 'draw') {
    const Draw = DRAWS[el.draw!];
    if (!Draw) throw new Error(`No drawing ${el.draw}`);
    const p = clamp01((t - starts[l.k]) / 0.7);
    return (
      <div style={{position: 'absolute', left: box.x, top: box.y, width: box.w, height: box.h, ...fx}}>
        <Draw
          w={box.w}
          h={box.h}
          props={el.props ?? {}}
          prev={l.prev?.props}
          p={easeInOutCubic(p)}
          t={sceneT}
          len={sceneLen}
          since={t - l.base}
          age={t - l.enterT}
          theme={theme}
          tl={tl}
          vt={t}
        />
      </div>
    );
  }
  if (el.kind === 'fan') {
    const srcs = el.srcs!;
    const cw = box.w * 0.62;
    const ch = (cw * 498) / 936;
    const step = (box.h - ch) / Math.max(1, srcs.length - 1);
    return (
      <div style={{position: 'absolute', left: box.x, top: box.y, width: box.w, height: box.h, opacity: l.opacity, filter: fx.filter}}>
        {srcs.map((src, i) => {
          const A = arrive(t, l.enterT + 0.14 * i, {dur: 0.3, blur: 14, scale: 0.94});
          const rot = 0;
          return (
            <div key={src} style={{opacity: A.opacity, filter: A.blur > 0.05 ? `blur(${A.blur}px)` : undefined}}>
              <CardFrame
                box={{x: (box.w - cw) / 2 + (i - (srcs.length - 1) / 2) * box.w * 0.07, y: i * step, w: cw, h: ch}}
                style={{transform: `translateY(${A.dy}px) rotate(${rot}deg) scale(${A.scale})`}}
              >
                <Img src={staticFile(src)} style={{width: '100%', height: '100%'}} />
              </CardFrame>
            </div>
          );
        })}
      </div>
    );
  }

  if (el.pieces && el.canvas) return <Pieces l={l} t={t} tl={tl} starts={starts} fx={fx} sceneT={sceneT} sceneLen={sceneLen} />;

  // a card or a phone: a capture under a view; a crop that changes between scenes moves too
  const prevEl = l.prev;
  if (el.scrollTo && el.crop) {
    const q = easeInOutCubic(clamp01((sceneT - 0.4) / Math.max(0.5, sceneLen - 0.9)));
    const a = el.crop;
    const b = el.scrollTo;
    const crop = {x: lerp(a.x, b.x, q), y: lerp(a.y, b.y, q), w: lerp(a.w, b.w, q), h: lerp(a.h, b.h, q)};
    // the top edge is masked once the scroll has carried a line under it; the bottom while there is more below.
    // A scroll set to stop on whole lines (`settle`) clears both once it is within 0.5% of its end (posts review 3, L2).
    const settled = el.settle ? 1 - clamp01((q - 0.995) / 0.005) : 1;
    const top = clamp01((crop.y - a.y) / 60) * settled;
    const bottom = (crop.y + crop.h < el.px![1] - 1 ? 1 : 0) * settled;
    return <Element l={{...l, el: {...el, crop, scrollTo: undefined, view: undefined, fade: [top, bottom]}, prev: undefined}} t={t} tl={tl} scenes={scenes} starts={starts} theme={theme} />;
  }
  if (prevEl?.crop && el.crop && JSON.stringify(prevEl.crop) !== JSON.stringify(el.crop)) {
    const a = prevEl.crop;
    const b = el.crop;
    if (a.y >= b.y + b.h || b.y >= a.y + a.h) {
      // Posts review final, L5: two crops with no line in common cross-dissolve in the moving card. A pan between them
      // slid half-cut lines through it, and whatever lay between them, an example number among them (d26), unlabelled.
      const q = easeInOutCubic(clamp01((t - starts[l.k]) / DISSOLVE));
      // while the card is still changing size it shows more than its crop: those edges are masked until it lands
      const m = 1 - clamp01((t - starts[l.k]) / MOVE);
      const next = <Element l={{...l, el: {...el, fade: m > 0 ? [m, m] : el.fade}, prev: undefined}} t={t} tl={tl} scenes={scenes} starts={starts} theme={theme} />;
      if (q >= 1) return next;
      const end = prevEl.drift ? {...baseView(prevEl), zoom: 1 + prevEl.drift} : prevEl.view;
      const keep = (r: RingT): RingT => ({...r, at: -1000});
      const mo = clamp01((t - starts[l.k]) / 0.12);
      const old: El = {...prevEl, view: end, drift: undefined, fade: [mo, mo], ring: prevEl.ring ? keep(prevEl.ring) : undefined, rings: prevEl.rings?.map(keep), taps: undefined};
      return (
        <>
          {next}
          <Element l={{...l, el: old, prev: undefined, opacity: l.opacity * (1 - q)}} t={t} tl={tl} scenes={scenes} starts={starts} theme={theme} flat />
        </>
      );
    }
    // a pan through lines the two crops share: its edges masked while it moves, as a scroll's are (posts review final, L5)
    const q = easeInOutCubic((t - starts[l.k]) / 0.75);
    const crop = {x: lerp(a.x, b.x, q), y: lerp(a.y, b.y, q), w: lerp(a.w, b.w, q), h: lerp(a.h, b.h, q)};
    const m = clamp01(Math.min(q, 1 - q) * 12);
    const fade: El['fade'] = m > 0 ? [m, m] : el.fade;
    return <Element l={{...l, el: {...el, crop, view: undefined, fade}, prev: {...prevEl, crop, view: undefined}}} t={t} tl={tl} scenes={scenes} starts={starts} theme={theme} />;
  }
  const viewOf = (e: El, atEnd: boolean): View => {
    const v = e.view ?? baseView(e);
    return atEnd && e.drift ? {...v, zoom: v.zoom * (1 + e.drift)} : v;
  };
  let v = viewOf(el, false);
  if (prevEl) {
    const a = viewOf(prevEl, true);
    const q = easeInOutCubic((t - starts[l.k]) / 0.75);
    v = {cx: lerp(a.cx, v.cx, q), cy: lerp(a.cy, v.cy, q), zoom: lerp(a.zoom, v.zoom, q)};
  }
  if (el.drift) v = {...v, zoom: v.zoom * (1 + el.drift * easeInOutCubic(clamp01(sceneT / sceneLen)))};
  v = clampView(el, v);
  const origin = project(el, box, v, 0, 0);
  const media: React.CSSProperties = {left: origin.x, top: origin.y, transformOrigin: '0 0', transform: `scale(${origin.k})`};
  let frameNo: number | null = null;
  let src = el.src!;
  if (el.video) {
    const c = clipAt(el, t, l.base, tl);
    frameNo = c * FPS;
    const then = el.video.then;
    if (then && c >= then.at) {
      // a still, or a clip that plays on from its first frame (posts review final, H1)
      src = then.src;
      frameNo = /\.png$|\.jpg$/.test(then.src) ? null : Math.min((c - then.at) * FPS, then.hold ?? Infinity);
    }
  }
  const inner = (
    <>
      <Media src={src} px={el.px!} frame={frameNo} style={media} />
      {el.veil ? <Veil el={el} box={box} v={v} t={t} at={cueTime(el.veil.at, starts[l.k], tl) ?? -1} /> : null}
      {[...(el.ring ? [el.ring] : []), ...(el.rings ?? [])].map((r, i) => (
        <Ring key={i} el={el} ring={r} box={box} v={v} t={t} at={cueTime(r.at, starts[l.k], tl) ?? starts[l.k] + 0.3} />
      ))}
    </>
  );
  const taps = [
    ...(el.video?.keys ?? []).filter((key) => key.tap).map((key) => ({at: key.at, xy: key.tap!})),
    ...(el.taps ?? []),
  ].map((tap, i) => {
    const press = cueTime(tap.at, l.base, tl)!;
    const pt = project(el, box, v, tap.xy[0], tap.xy[1]);
    return <TapDisc key={i} t={t} x={pt.x} y={pt.y} press={press} />;
  });
  if (el.kind === 'phone') {
    const bezel = 14;
    const r = box.w * 0.13;
    const screen = {x: bezel, y: bezel, w: box.w - 2 * bezel, h: box.h - 2 * bezel};
    return (
      <div
        style={{
          position: 'absolute',
          left: box.x,
          top: box.y,
          width: box.w,
          height: box.h,
          borderRadius: r,
          background: C.ink,
          boxShadow: SHADOW.lifted,
          ...fx,
        }}
      >
        <div style={{position: 'absolute', left: bezel, top: bezel, width: screen.w, height: screen.h, borderRadius: r - bezel, overflow: 'hidden', background: C.raised}}>
          <Media src={el.src!} px={el.px!} frame={frameNo} style={{left: 0, top: 0, transformOrigin: '0 0', transform: `scale(${screen.w / el.px![0]})`}} />
          {(el.video?.keys ?? [])
            .filter((key) => key.tap)
            .map((key, i) => {
              const press = cueTime(key.at, l.base, tl)!;
              const s = screen.w / el.px![0];
              return <TapDisc key={i} t={t} x={key.tap![0] * s} y={key.tap![1] * s} press={press} />;
            })}
        </div>
      </div>
    );
  }
  return (
    <div style={{position: 'absolute', left: 0, top: 0, width: W, height: '100%', ...fx, transformOrigin: `${box.x + box.w / 2}px ${box.y + box.h / 2}px`}}>
      <CardFrame box={box} radius={el.radius} style={flat ? {boxShadow: EDGE} : undefined}>
        <div style={{position: 'absolute', inset: 0, ...(el.fade ? fadeMask(el.fade === true ? [1, 1] : el.fade) : {})}}>{inner}</div>
        <div style={{position: 'absolute', inset: 0}}>{taps}</div>
      </CardFrame>
      {el.arrow ? (
        <div style={{position: 'absolute', left: box.x, top: box.y, width: box.w, height: box.h}}>
          <Arrow el={el} box={box} v={v} t={t} at={cueTime(el.arrow.at, starts[l.k], tl) ?? starts[l.k] + 0.3} />
        </div>
      ) : null}
    </div>
  );
};

/**
 * A quote set from the capture's own pixels (posts review 3, M2): each piece
 * is a region of the capture, a line cut at a word space, placed on a canvas
 * in source px and drawn at the card's one scale, so the app's own glyphs
 * stand at 40 px or more. Rings and marks take canvas px.
 */
const Pieces: React.FC<{l: Live; t: number; tl: Timeline; starts: number[]; fx: React.CSSProperties; sceneT: number; sceneLen: number}> = ({l, t, tl, starts, fx, sceneT, sceneLen}) => {
  const {el, box} = l;
  const [cw, ch] = el.canvas!;
  const k = box.w / cw;
  const flat: El = {...el, px: [cw, ch], crop: {x: 0, y: 0, w: cw, h: ch}};
  const v = baseView(flat);
  // the rows of pieces (one `at` y each), which may rise in one after another from frame 0 (posts review final, H1)
  const rows = [...new Set(el.pieces!.map((piece) => piece.at[1]))].sort((a, b) => a - b);
  const rowFx = (y: number): React.CSSProperties => {
    if (!el.rowsIn) return {};
    const A = arrive(t, l.base + el.rowsIn.at + el.rowsIn.step * rows.indexOf(y), {dur: el.rowsIn.dur ?? 0.36, blur: 8, scale: 1, rise: 30});
    return {opacity: A.opacity, transform: `translateY(${A.dy}px)`, filter: A.blur > 0.05 ? `blur(${A.blur}px)` : undefined};
  };
  // a slow push over the scene, as a still's drift is
  const zoom = el.drift ? 1 + el.drift * easeInOutCubic(clamp01(sceneT / sceneLen)) : 1;
  return (
    <div style={{position: 'absolute', left: 0, top: 0, width: W, height: '100%', ...fx, transformOrigin: `${box.x + box.w / 2}px ${box.y + box.h / 2}px`}}>
      <CardFrame box={box} radius={el.radius}>
        <div style={{position: 'absolute', inset: 0, transform: zoom !== 1 ? `scale(${zoom})` : undefined, transformOrigin: '50% 50%'}}>
          {el.pieces!.map((piece, i) => (
            <div
              key={i}
              style={{position: 'absolute', left: piece.at[0] * k, top: piece.at[1] * k, width: piece.box.w * k, height: piece.box.h * k, overflow: 'hidden', ...rowFx(piece.at[1])}}
            >
              <Img
                src={staticFile(el.src!)}
                style={{position: 'absolute', left: -piece.box.x * k, top: -piece.box.y * k, width: el.px![0] * k, height: el.px![1] * k, maxWidth: 'none'}}
              />
            </div>
          ))}
          {[...(el.ring ? [el.ring] : []), ...(el.rings ?? [])].map((r, i) => (
            <Ring key={i} el={flat} ring={r} box={box} v={v} t={t} at={cueTime(r.at, starts[l.k], tl) ?? starts[l.k] + 0.3} />
          ))}
        </div>
      </CardFrame>
    </div>
  );
};

/**
 * A scrolling crop is masked at its top and bottom, the capture and its marks
 * (rings, underlines, waves) together: clear for the card's first 10 px, as
 * its padding is, then rising to full over 48 px, most of a line, so a line
 * half out of the crop is gone, never cut mid-glyph with its mark still
 * showing (review 2, L1). `[top, bottom]` scale each edge: the top comes in
 * as the scroll starts, so the first lines stand whole until they move.
 */
const EDGE_CLEAR = 10;
const EDGE_RAMP = 48;
function fadeMask([top, bottom]: [number, number]): React.CSSProperties {
  const a = EDGE_CLEAR * top;
  const b = (EDGE_CLEAR + EDGE_RAMP) * top;
  const c = (EDGE_CLEAR + EDGE_RAMP) * bottom;
  const d = EDGE_CLEAR * bottom;
  const mask = `linear-gradient(to bottom, transparent 0, transparent ${a}px, #000 ${b}px, #000 calc(100% - ${c}px), transparent calc(100% - ${d}px), transparent 100%)`;
  return {WebkitMaskImage: mask, maskImage: mask};
}

/**
 * A veil of the stage's white over a region of a capture, holes cut where the marks the beat is about stand
 * (h01's Hear it back: the pink filler ticks fall back, the green and grey pause marks read). Even-odd fill, so
 * each hole is the mark's own pixels and the capture is never repainted.
 */
const Veil: React.FC<{el: El; box: Box; v: View; t: number; at: number}> = ({el, box, v, t, at}) => {
  const V = el.veil!;
  const q = easeInOutCubic(clamp01((t - at) / 0.35));
  if (q <= 0) return null;
  const rect = (r: Box) => {
    const a = project(el, box, v, r.x, r.y);
    const b = project(el, box, v, r.x + r.w, r.y + r.h);
    return `M${a.x},${a.y}H${b.x}V${b.y}H${a.x}Z`;
  };
  return (
    <svg style={{position: 'absolute', left: 0, top: 0, width: box.w, height: box.h, overflow: 'visible', pointerEvents: 'none'}}>
      <path d={[V.box, ...V.holes].map(rect).join('')} fill="#ffffff" fillOpacity={(V.opacity ?? 0.55) * q} fillRule="evenodd" />
    </svg>
  );
};

/** A ring on a region of a card: the app's moment mark, terracotta-500. */
const Ring: React.FC<{el: El; ring: RingT; box: Box; v: View; t: number; at: number}> = ({el, ring, box, v, t, at}) => {
  if (t < at) return null;
  const r = ring.box;
  const a = project(el, box, v, r.x, r.y);
  const b = project(el, box, v, r.x + r.w, r.y + r.h);
  const q = clamp01((t - at) / 0.3);
  const s = lerp(1.12, 1, easeInOutCubic(q));
  const pad = ring.pad ?? 14;
  if (ring.underline) {
    // the transcript's own filler mark, drawn left to right under the word (posts review final, H1)
    const d = easeInOutCubic(clamp01((t - at) / 0.4));
    return (
      <div
        style={{
          position: 'absolute',
          left: a.x,
          top: a.y,
          width: b.x - a.x,
          height: b.y - a.y,
          borderRadius: (b.y - a.y) * 0.3,
          background: ring.color ?? TONE.fillers,
          transform: `scaleX(${d})`,
          transformOrigin: '0% 50%',
        }}
      />
    );
  }
  if (ring.mark) {
    // a highlighter wash on the words themselves: multiplied, so the ink stays black
    return (
      <div
        style={{
          position: 'absolute',
          left: a.x - pad,
          top: a.y - pad,
          width: b.x - a.x + 2 * pad,
          height: b.y - a.y + 2 * pad,
          borderRadius: 10,
          background: 'rgba(198, 113, 57, 0.30)',
          mixBlendMode: 'multiply',
          opacity: q,
          transform: `scaleX(${lerp(0.4, 1, easeInOutCubic(q))})`,
          transformOrigin: '0% 50%',
        }}
      />
    );
  }
  return (
    <div
      style={{
        position: 'absolute',
        left: a.x - pad,
        top: a.y - pad,
        width: b.x - a.x + 2 * pad,
        height: b.y - a.y + 2 * pad,
        borderRadius: ring.radius ?? 999,
        boxShadow: `0 0 0 5px ${C.terracotta500}`,
        opacity: q,
        transform: `scale(${s})`,
      }}
    />
  );
};

/** An arrow from below to a point on a card (d15's notch). */
const Arrow: React.FC<{el: El; box: Box; v: View; t: number; at: number}> = ({el, box, v, t, at}) => {
  if (t < at) return null;
  const pt = project(el, box, v, el.arrow!.to[0], el.arrow!.to[1]);
  const q = easeInOutCubic(clamp01((t - at) / 0.35));
  const len = 70;
  return (
    <svg style={{position: 'absolute', left: 0, top: 0, width: box.w, height: box.h, overflow: 'visible', opacity: q}}>
      <g transform={`translate(${pt.x}, ${pt.y + 14 + (1 - q) * 30})`} stroke={C.terracotta500} strokeWidth={8} strokeLinecap="round" strokeLinejoin="round" fill="none">
        <line x1={0} y1={len} x2={0} y2={0} />
        <polyline points={`-20,22 0,0 20,22`} />
      </g>
    </svg>
  );
};

/** "Example numbers": one place, caption size, muted, for every beat whose capture shows a made-up result number (posts.json look.example_rule, review 2, L4). */
const ExampleLabel: React.FC<{t: number; k: number; on: boolean; wasOn: boolean; starts: number[]; theme: Theme; y: number; wasY?: number}> = ({
  t,
  k,
  on,
  wasOn,
  starts,
  theme,
  y,
  wasY,
}) => {
  let a: number;
  if (on) a = k === 0 || wasOn ? 1 : clamp01((t - starts[k]) / 0.25);
  else a = wasOn ? 1 - clamp01((t - starts[k] + 0.1) / 0.2) : 0;
  if (a <= 0) return null;
  // On an end beat it moves under the pill with the card it labels (posts review 3, L6); leaving, it stays where it stood.
  const top = !on ? wasY ?? y : wasOn && wasY !== undefined ? lerp(wasY, y, easeInOutCubic(clamp01((t - starts[k]) / MOVE))) : y;
  return (
    <div
      style={{
        position: 'absolute',
        left: 0,
        width: W,
        top,
        textAlign: 'center',
        fontWeight: 500,
        fontSize: 34,
        lineHeight: 1,
        color: theme.muted,
        opacity: a,
      }}
    >
      Example numbers
    </div>
  );
};
