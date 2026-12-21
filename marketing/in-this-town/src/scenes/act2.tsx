import React from 'react';
import {AbsoluteFill} from 'remotion';
import {blink, bump, easeIn, lerp, out, pop, rand, seg, shake, smooth, talk} from '../anim';
import {Flash, Vignette} from '../overlays';
import {Dot} from '../three/Dot';
import {GoldDot, Ribbon, Sack} from '../three/fx';
import {MILO, Person} from '../three/Person';
import {RBox, V3} from '../three/prims';
import {RunOn} from '../three/RunOn';
import {Cloud, nearRowOnly, Town} from '../three/sets';
import {Stage} from '../three/Stage';
import {at, spans} from '../timeline';
import {camAt, mixColor, mixLight, mixSky, SceneFC, SKY} from './common';

const q = (k: number) => Math.round(k * 16) / 16;

/** A slow ring of clouds over town; `k` tints them from white to storm purple. */
export const SwirlClouds: React.FC<{t: number; k: number; center?: V3; radius?: number; speed?: number}> = ({t, k, center = [0, 26, -34], radius = 30, speed = 0.05}) => {
  const color = mixColor('#ffffff', '#7a4fc9', q(k));
  return (
    <group position={center} rotation={[0, t * speed, 0]}>
      {Array.from({length: 10}).map((_, i) => {
        const a = (i / 10) * Math.PI * 2;
        return <Cloud key={i} position={[Math.cos(a) * radius, Math.sin(i * 1.7) * 2.5, Math.sin(a) * radius]} s={2.2 + rand(i) * 1.2} color={color} />;
      })}
    </group>
  );
};

/** The town tied up: big ribbons across the sky behind a scene. */
export const TangledSky: React.FC<{t: number; z?: number}> = ({t, z = -18}) => (
  <group position={[0, 0, z]}>
    <Ribbon points={[[-30, 9, 0], [-14, 15, -3], [0, 8, 2], [14, 16, -2], [30, 10, 1]]} width={1.8} flow={t * 0.25} roll={Math.PI / 2} glow={0.8} />
    <Ribbon points={[[-28, 18, -6], [-10, 11, -2], [6, 19, -5], [26, 13, -2]]} width={1.5} flow={-t * 0.2} roll={Math.PI / 2} glow={0.8} />
  </group>
);

// ---------------------------------------------------------------------------
// 10. "Then one morning... the sky went purple."
export const S10: SceneFC = ({t}) => {
  const purple = at(10, 'purple');
  const k = smooth(t, purple - 0.1, purple + 0.5);
  const cam = camAt(t, [
    {t: 0, pos: [0, 24, 54], target: [0, 6, -12], fov: 40},
    {t: 3.0, pos: [0, 21, 46], target: [0, 6.5, -12], fov: 40},
  ]);
  return (
    <AbsoluteFill>
      <Stage cam={cam} light={mixLight('day', 'purple', k)} sky={mixSky(SKY.day, SKY.purple, k)} fog={[mixColor('#e3f5ff', '#8f5fd6', q(k)), 60, 170]} shadowSize={34}>
        <Town keep={(p) => p.z < 0 || Math.abs(p.x) > 10} />
        <SwirlClouds t={t} k={k} speed={0.05 + k * 0.25} />
        <group position={[0, 0, 4]}>
          <Person look={MILO} scale={1} pose={{head: k * 0.2, nod: -k * 0.4}} face={{mouth: k > 0.5 ? 'o' : 'smile', eyes: k > 0.5 ? 'wide' : 'normal'}} />
        </group>
      </Stage>
      <Flash t={t} at={purple} dur={0.5} color="#e9d2ff" peak={0.8} />
      <Vignette amount={0.35 * k} color="40,0,80" />
    </AbsoluteFill>
  );
};

// ---------------------------------------------------------------------------
// 11. "Lord Run-On. He has never finished a sentence."
const ROOF_Y = 7.5;
export const S11: SceneFC = ({t}) => {
  const name = at(11, 'Run-On');
  const spread = pop(t, name - 0.05, 0.6);
  const cam = camAt(t, [
    {t: 0, pos: [0.4, 4.6, 9.4], target: [0, 11.2, -1], fov: 50},
    {t: 3.4, pos: [0.2, 5.0, 8.4], target: [0, 11.4, -1], fov: 50},
  ]);
  const mouth: V3 = [0.05, ROOF_Y + 4.9, -0.5];
  return (
    <AbsoluteFill>
      <Stage cam={cam} light="purple" sky={SKY.purple} fog={['#8f5fd6', 40, 140]} shadowSize={14} shadowCenter={[0, ROOF_Y, -1]}>
        <group position={[0, 0, -14]}>
          <Town keep={nearRowOnly} lit />
        </group>
        <SwirlClouds t={t + 4} k={1} center={[0, 30, -30]} speed={0.3} />
        <group position={[0, 0, -1]}>
          <RBox size={[9, ROOF_Y, 7]} r={0.3} position={[0, ROOF_Y / 2, 0]} color="#ffb6da" finish="satin" />
          <RBox size={[9.6, 0.5, 7.6]} r={0.15} position={[0, ROOF_Y, 0]} color="#e45b9c" finish="gloss" />
          {[-2.6, 0, 2.6].flatMap((x) =>
            [2.2, 5.0].map((y) => <RBox key={`${x}${y}`} size={[1.3, 1.3, 0.2]} r={0.1} position={[x, y, 3.55]} color="#ffe9a6" finish="glow" shadow={false} />),
          )}
        </group>
        <RunOn
          position={[0, ROOF_Y + 0.25, -1]}
          pose={{armL: 0.4 + spread * 1.6, armR: 0.4 + spread * 1.6, armLz: 0.2 + spread * 0.7, armRz: 0.2 + spread * 0.7, cape: 0.55 + Math.sin(t * 3) * 0.2 + spread * 0.25, head: Math.sin(t * 1.5) * 0.15}}
          face={{open: 0.3 + 0.5 * Math.abs(Math.sin(t * 11)), blink: blink(t, 20)}}
        />
        <Ribbon
          points={[mouth, [1.5, ROOF_Y + 4.75, -0.35], [3.5, ROOF_Y + 5.2, 0.4], [4.6, ROOF_Y + 7.4, 0.2], [2.6, ROOF_Y + 9.6, -1.6], [-1.8, ROOF_Y + 10.4, -2.4], [-5.4, ROOF_Y + 8.4, -1.0], [-8.4, ROOF_Y + 11.6, -3.0]]}
          width={0.62}
          grow={0.2 + out(t, 0, 1.6) * 0.8}
          flow={t * 0.8}
          roll={Math.PI / 2}
        />
      </Stage>
      <Flash t={t} at={name} dur={0.35} color="#c77dff" peak={0.6} />
      <Vignette amount={0.45} color="30,0,60" />
    </AbsoluteFill>
  );
};

// ---------------------------------------------------------------------------
// 12. "He stole every full stop in town... and the whole town got tangled in one giant sentence."
const BIG_KNOT: V3[] = Array.from({length: 22}).map((_, i) => {
  const a = i * 0.95;
  const r = 30 - i * 0.6;
  return [Math.cos(a) * r, 3 + (i % 4) * 2.6 + i * 0.25, Math.sin(a) * r * 0.55 - 14];
});

const DOT_SOURCES: V3[] = Array.from({length: 14}).map((_, i) => [(rand(i * 3) - 0.5) * 26, 2 + rand(i * 5) * 9, -6 - rand(i * 7) * 8]);

export const S12: SceneFC = ({t}) => {
  const stole = at(12, 'stole');
  const whole = at(12, 'and');
  const tangled = at(12, 'tangled');
  const cut = whole - 0.04;
  if (t < cut) {
    const cam = camAt(t, [
      {t: 0, pos: [1.2, 4.8, 13.5], target: [0, 4.3, 0], fov: 42},
      {t: cut, pos: [0.6, 4.6, 12.2], target: [0, 4.3, 0], fov: 42},
    ]);
    const sack: V3 = [1.55, 1.6, 0.9];
    return (
      <AbsoluteFill>
        <Stage cam={cam} light="purple" sky={SKY.purple} fog={['#8f5fd6', 30, 120]} shadowSize={12}>
          <Town keep={nearRowOnly} />
          <SwirlClouds t={t + 7} k={1} speed={0.3} />
          <RunOn
            position={[-0.4, 0, 0]}
            rotation={0.25}
            pose={{armR: 0.55, armRz: 0.25, armL: 0.6 + bump(t, stole, 0.6) * 1.4, armLz: 0.5, cape: 0.4 + Math.sin(t * 3) * 0.15}}
            face={{mouth: 'grin', open: 0.25 * Math.abs(Math.sin(t * 10)), blink: blink(t, 21)}}
          />
          <Sack position={sack} s={1 + bump(t, stole + 1.4, 0.3) * 0.12} />
          {DOT_SOURCES.map((p, i) => {
            const t0 = stole + i * 0.08;
            const k = seg(t, t0, t0 + 0.9);
            if (k >= 1) return null;
            const e = easeIn(k);
            const pos: V3 = [lerp(p[0], sack[0], e), lerp(p[1], sack[1] + 1, e) + Math.sin(Math.PI * k) * 2, lerp(p[2], sack[2], e)];
            return <GoldDot key={i} position={pos} s={1.3} />;
          })}
        </Stage>
        <Vignette amount={0.35} color="30,0,60" />
      </AbsoluteFill>
    );
  }
  const u = t - cut;
  const cam = camAt(u, [
    {t: 0, pos: [0, 34, 66], target: [0, 4, -14], fov: 42},
    {t: 3.4, pos: [0, 29, 56], target: [0, 5, -14], fov: 42},
  ]);
  const creak = shake(t, tangled, 0.6, 9) * 0.2;
  return (
    <AbsoluteFill>
      <Stage cam={{...cam, pos: [cam.pos[0] + creak, cam.pos[1], cam.pos[2]]}} light="purple" sky={SKY.purple} fog={['#8f5fd6', 70, 190]} shadowSize={40} shadowCenter={[0, 0, -12]}>
        <Town />
        <SwirlClouds t={t + 7} k={1} speed={0.3} />
        <Ribbon points={BIG_KNOT} width={2.6} grow={out(t, cut, tangled + 0.25)} flow={t * 0.35} roll={Math.PI / 2} segments={400} glow={1.1} />
      </Stage>
      <Vignette amount={0.4} color="30,0,60" />
    </AbsoluteFill>
  );
};

// ---------------------------------------------------------------------------
// 13. Run-On: "And then I'll take the last little dot, and then, and then, and then..."
const SPIRAL: V3[] = Array.from({length: 40}).map((_, i) => {
  const k = i / 39;
  const a = i * 0.6;
  const r = 0.1 + k * 1.1;
  return [0.05 + k * 4.2 + Math.cos(a) * r, 4.9 - k * 1.6 + Math.sin(a) * r, 0.6 + k * 5.0];
});

export const S13: SceneFC = ({t}) => {
  const dot = at(13, 'dot');
  const cam = camAt(t, [
    {t: 0, pos: [-0.6, 3.0, 9.6], target: [0.3, 5.0, 0], fov: 46},
    {t: 6.0, pos: [-0.4, 3.3, 8.2], target: [0.3, 5.1, 0], fov: 46},
  ]);
  const pinch = smooth(t, dot - 0.4, dot) * (1 - smooth(t, dot + 0.9, dot + 1.3));
  return (
    <AbsoluteFill>
      <Stage cam={cam} light="purple" sky={SKY.purple} fog={['#8f5fd6', 30, 120]} shadowSize={10}>
        <Town keep={nearRowOnly} />
        <SwirlClouds t={t + 11} k={1} speed={0.3} />
        <RunOn
          pose={{
            armR: 0.7 + Math.sin(t * 3.1) * 0.5 + pinch * 1.6,
            armRz: 0.3,
            armL: 0.8 + Math.cos(t * 2.6) * 0.5,
            armLz: 0.45,
            head: Math.sin(t * 1.7) * 0.18,
            tilt: Math.sin(t * 2.3) * 0.08,
            cape: 0.45 + Math.sin(t * 2.5) * 0.2,
          }}
          face={{open: talk(t, spans(13), 8), mouth: 'grin', blink: blink(t, 22)}}
        >
          {pinch > 0.05 ? <GoldDot position={[0, -0.25, 0.2]} s={0.8} /> : null}
        </RunOn>
        <Ribbon points={SPIRAL} width={0.5} grow={seg(t, 0.3, 5.6)} flow={t * 0.9} />
      </Stage>
      <Vignette amount={0.4} color="30,0,60" />
    </AbsoluteFill>
  );
};

// ---------------------------------------------------------------------------
// The lasso: a few turns around Dot, trailing off to the right.
const lasso = (turns = 2.4, r = 0.5, y0 = -0.32, y1 = 0.26, tail: V3 = [7, 1.5, 1]): V3[] => {
  const pts: V3[] = [tail, [tail[0] * 0.55, tail[1] * 0.6 + 0.4, tail[2] * 0.6]];
  const n = Math.round(turns * 14);
  for (let i = 0; i <= n; i++) {
    const a = (i / 14) * Math.PI * 2;
    pts.push([Math.cos(a) * r, lerp(y0, y1, i / n), Math.sin(a) * r]);
  }
  return pts;
};
const LASSO = lasso();

// 14. "He grabbed Dot. The last full stop."
export const S14: SceneFC = ({t}) => {
  const grab = at(14, 'grabbed');
  const yank = easeIn(seg(t, grab + 0.35, grab + 0.95));
  const dotHome: V3 = [1.12, 3.38, 0.1];
  const dotPos: V3 = [dotHome[0] + yank * 9, dotHome[1] + yank * 2.5, dotHome[2]];
  const cam = {pos: [0.8, 4.0, 9.4] as V3, target: [0.6, 3.1, 0] as V3, fov: 40};
  const s = shake(t, grab, 0.35) * 0.1;
  const shocked = t > grab;
  return (
    <AbsoluteFill>
      <Stage cam={{...cam, pos: [cam.pos[0] + s, cam.pos[1], cam.pos[2]]}} light="purple" sky={SKY.purple} fog={['#8f5fd6', 30, 120]} shadowSize={10}>
        <Town keep={nearRowOnly} />
        <TangledSky t={t} />
        <Person
          look={MILO}
          pose={{armR: shocked ? 1.2 + yank * 0.6 : 0, armRz: shocked ? 0.5 : 0.06, head: shocked ? 0.4 : 0.2}}
          face={{mouth: shocked ? 'o' : 'smile', eyes: shocked ? 'wide' : 'normal', brows: shocked ? 'worried' : 'up', blink: blink(t, 23), look: [0.8, 0.2]}}
        />
        <group position={dotPos}>
          <Dot rotation={[0, -0.3, yank * 0.8]} squash={-bump(t, grab, 0.25) * 0.2} face={{mouth: shocked ? 'o' : 'smile', eyes: shocked ? 'wide' : 'normal'}} />
          <Ribbon points={LASSO} width={0.18} grow={out(t, grab - 0.22, grab + 0.08)} flow={t} roll={Math.PI / 2} text="and then and then and then" />
        </group>
      </Stage>
      <Flash t={t} at={grab} dur={0.2} color="#e3c2ff" peak={0.45} />
      <Vignette amount={0.35} color="30,0,60" />
    </AbsoluteFill>
  );
};

// ---------------------------------------------------------------------------
// 15. Dot: "Full... mmf!"
const hug = (y: number) => Math.sqrt(Math.max(0.01, 0.42 * 0.42 - y * y)) + 0.035;
const WRAP: V3[] = (() => {
  const pts: V3[] = [[4, -3, -2], [1.6, -1.2, -0.6]];
  for (let i = 0; i <= 28; i++) {
    const a = (i / 14) * Math.PI * 2;
    const y = -0.36 + (i / 28) * 0.12;
    pts.push([Math.cos(a) * hug(y), y, Math.sin(a) * hug(y)]);
  }
  return pts;
})();
const GAG: V3[] = Array.from({length: 15}).map((_, i) => {
  const a = -0.5 + (i / 14) * Math.PI * 2;
  return [Math.sin(a) * hug(-0.13), -0.13, Math.cos(a) * hug(-0.13)];
});

export const S15: SceneFC = ({t}) => {
  const full = at(15, 'Full');
  const gag = Math.max(full + 0.3, at(15, 'mmf') + 0.05);
  const gagged = smooth(t, gag - 0.12, gag + 0.05);
  const cam = {pos: [0, 5.25, 2.7] as V3, target: [0, 5.0, 0] as V3, fov: 40};
  return (
    <AbsoluteFill>
      <Stage cam={cam} light="purple" sky={SKY.purple} fog={['#8f5fd6', 20, 90]} shadowSize={6} shadowCenter={[0, 5, 0]}>
        <group position={[0, -2, -14]}>
          <Town keep={nearRowOnly} />
        </group>
        <SwirlClouds t={t + 15} k={1} speed={0.3} />
        <group position={[Math.sin(t * 17) * 0.03, 5 + Math.sin(t * 3) * 0.05, 0]} rotation={[0, 0, Math.sin(t * 13) * 0.06]}>
          <Dot face={{mouth: gagged > 0.5 ? 'mmf' : 'shout', open: gagged > 0.5 ? 0 : talk(t, [{s: full, e: gag}], 7), eyes: 'wide', look: [0, 0.3]}} />
          <Ribbon points={WRAP} width={0.17} flow={t * 0.5} roll={Math.PI / 2} text="and then and then and then" />
          {gagged > 0.01 ? (
            <group scale={[1, 1, 1]} position={[0, (1 - gagged) * 0.4, 0]}>
              <Ribbon points={GAG} width={0.14} flow={t * 0.5} roll={Math.PI / 2} text="and then and then" />
            </group>
          ) : null}
        </group>
      </Stage>
      <Vignette amount={0.35} color="30,0,60" />
    </AbsoluteFill>
  );
};

