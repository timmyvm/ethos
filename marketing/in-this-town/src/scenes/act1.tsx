import React, {useLayoutEffect, useMemo} from 'react';
import {AbsoluteFill} from 'remotion';
import * as THREE from 'three';
import {blink, bump, clamp, easeIn, easeInOut, lerp, out, pop, rand, seg, shake, smooth, stride, talk} from '../anim';
import {DizzyStars, Flash, Sparkles, SpeedLines} from '../overlays';
import {Dot} from '../three/Dot';
import {Ribbon, Thumb, ThumbSwarm} from '../three/fx';
import {mat, PALETTE} from '../three/materials';
import {MILO, Person} from '../three/Person';
import {Ball, Cyl, RBox, Torus, V3} from '../three/prims';
import {Classroom, Cloud, nearRowOnly, Town} from '../three/sets';
import {Stage} from '../three/Stage';
import {at, spans} from '../timeline';
import {LIKER, NEIGHBOUR, PUPIL_A, PUPIL_B, PUPIL_C, RAMBLER, TEACHER} from './cast';
import {camAt, SceneFC, SKY, toScreen} from './common';

const Clouds: React.FC<{y?: number; z?: number; drift?: number}> = ({y = 22, z = -50, drift = 0}) => (
  <>
    <Cloud position={[-22 + drift, y, z]} s={2.2} />
    <Cloud position={[10 + drift, y + 4, z - 12]} s={2.8} />
    <Cloud position={[34 + drift, y - 2, z + 6]} s={1.8} />
    <Cloud position={[-48 + drift, y + 3, z - 6]} s={2.4} />
  </>
);

// A power-flier for the opening: small, horizontal, with a glowing trail.
const Flier: React.FC<{x: number; y: number; z: number; dir: 1 | -1; color: string; look: typeof MILO; t: number}> = ({x, y, z, dir, color, look, t}) => (
  <group position={[x, y, z]}>
    <group rotation={[0, 0, -dir * Math.PI / 2]} scale={0.8}>
      <Person look={look} pose={{armL: 3.0, armR: 3.0, legL: 0.15 * Math.sin(t * 9), legR: -0.15 * Math.sin(t * 9)}} face={{mouth: 'grin'}} position={[0, -2.2, 0]} />
    </group>
    {Array.from({length: 9}).map((_, i) => (
      <Ball key={i} r={0.42 - i * 0.04} position={[-dir * (1.6 + i * 0.75), 0, 0]} color={color} finish="glow" shadow={false} />
    ))}
  </group>
);

// ---------------------------------------------------------------------------
// 1. "In this town... the way you talk decides your superpower."
export const S01: SceneFC = ({t}) => {
  const cam = camAt(t, [
    {t: 0, pos: [0, 9.5, 38], target: [0, 5, -6], fov: 38},
    {t: 3.8, pos: [0, 6.6, 25], target: [0, 4.0, -4], fov: 38},
  ]);
  const sp = at(1, 'superpower');
  const [sx, sy] = toScreen(cam, [0, 3.6, 4]);
  return (
    <AbsoluteFill>
      <Stage cam={cam} sky={SKY.day} fog={['#e3f5ff', 50, 150]} shadowSize={26} shadowCenter={[0, 0, 0]}>
        <Town keep={(p) => p.z < 0 || Math.abs(p.x) > 9} />
        <Clouds drift={t * 0.8} />
        <Person look={MILO} position={[0, 0, 4]} pose={{armR: 2.7 + Math.sin(t * 9) * 0.25, armRz: 0.25}} face={{mouth: t > sp ? 'grin' : 'smile', blink: blink(t, 1)}} />
        <Flier x={-26 + t * 13} y={10.5} z={1} dir={1} color={PALETTE.mint} look={{...MILO, shirt: '#ffb347', pocket: '#f29a2e', hair: 'spiky', hairColor: '#3a2a1a'}} t={t} />
        <Flier x={24 - t * 12} y={14} z={-6} dir={-1} color="#ff8fd0" look={{...MILO, shirt: '#b58cff', pocket: '#9a70ee', hair: 'bob', hairColor: '#1d1414', skin: '#f2c9a4'}} t={t} />
        <Flier x={-12 + t * 9} y={21} z={-30} dir={1} color="#7ad7ff" look={{...MILO, shirt: '#ff6b6b', pocket: '#e85555', skin: '#d9a173'}} t={t} />
      </Stage>
      <Sparkles t={t} at={sp} x={sx} y={sy - 180} spread={300} />
    </AbsoluteFill>
  );
};

// ---------------------------------------------------------------------------
// 2. "Talk fast? Super speed. My neighbour's been running since Tuesday."
export const S02: SceneFC = ({t}) => {
  const tue = at(2, 'Tuesday');
  const hz = 3.4;
  const bob = Math.abs(Math.sin(t * hz * Math.PI)) * 0.28;
  const away = t > tue - 0.05 ? easeIn(seg(t, tue - 0.05, tue + 0.45)) * 30 : 0;
  const cam = {pos: [-1.8, 3.3, 12.8] as V3, target: [0.3, 2.9, 0] as V3, fov: 40};
  const camShake = shake(t, tue, 0.4) * 0.15;
  return (
    <AbsoluteFill>
      <Stage cam={{...cam, pos: [cam.pos[0], cam.pos[1] + camShake, cam.pos[2]]}} sky={SKY.day} fog={['#e3f5ff', 40, 120]} shadowSize={16}>
        <group position={[30 - t * 16, 0, 0]}>
          <Town keep={nearRowOnly} />
        </group>
        <Person
          look={NEIGHBOUR}
          position={[away, bob, 1.4]}
          rotation={Math.PI / 2 - 0.5}
          pose={{
            legL: stride(t, hz / 2, 1.0),
            legR: -stride(t, hz / 2, 1.0),
            armL: -stride(t, hz / 2, 1.1),
            armR: stride(t, hz / 2, 1.1),
            lean: 0.3,
            head: -0.35,
          }}
          face={{open: 0.35 + 0.55 * Math.abs(Math.sin(t * 15)), brows: 'up', blink: blink(t, 2)}}
        />
        {[0, 1, 2, 3].map((i) => {
          const k = (t * 1.3 + i * 0.27) % 1;
          return (
            <RBox
              key={i}
              size={[0.9, 0.04, 1.2]}
              r={0.02}
              position={[away - 1.8 - k * 7, 0.6 + Math.sin(k * 6 + i) * 1.2 + k * 2.2, 1.4 + (rand(i) - 0.5) * 2]}
              rotation={[t * 7 + i, t * 5 + i * 2, t * 4]}
              color="#f4f4ee"
              finish="satin"
            />
          );
        })}
      </Stage>
      <SpeedLines t={t} from={0} to={6} dir={-1} opacity={0.55} />
    </AbsoluteFill>
  );
};

// ---------------------------------------------------------------------------
// Chalk that writes on its own.
const Scribble: React.FC<{points: V3[]; grow: number}> = ({points, grow}) => {
  const geom = useMemo(() => {
    const c = new THREE.CatmullRomCurve3(points.map((p) => new THREE.Vector3(...p)));
    return new THREE.TubeGeometry(c, 200, 0.045, 6, false);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  useLayoutEffect(() => {
    geom.setDrawRange(0, Math.floor(200 * clamp(grow)) * 6 * 6);
  });
  return <mesh geometry={geom} material={mat('#f6f6ee', 'matte')} />;
};

const SCRIBBLE: V3[] = Array.from({length: 26}).map((_, i) => {
  const row = i > 13 ? 1 : 0;
  const x = -1.4 + (i - row * 14) * 0.36;
  const y = 5.4 - row * 1.2 + Math.sin(i * 1.9) * 0.4 + Math.cos(i * 3.1) * 0.18;
  return [x, y, -7.45];
});

const Seated: React.FC<{look: typeof MILO; position: V3; nod?: number; head?: number}> = ({look, position, nod = 0, head = 0}) => (
  <group position={position} rotation={[0, Math.PI, 0]}>
    <RBox size={[1.6, 0.25, 1.4]} r={0.08} position={[0, 1.3, 0.2]} color="#7a86a8" finish="gloss" />
    <Person look={look} position={[0, -0.05, 0]} pose={{legL: 1.45, legR: 1.45, armL: 0.9, armR: 0.9, nod, head}} />
  </group>
);

// 3. "Mumble? You turn invisible. Nobody's seen our maths teacher in three years... we still get homework."
export const S03: SceneFC = ({t}) => {
  const inv = at(3, 'invisible');
  const hw = at(3, 'homework');
  const gone = 1 - easeIn(seg(t, inv, inv + 0.16));
  const cam = camAt(t, [
    {t: 0, pos: [1.6, 6.2, 7.2], target: [2.9, 3.5, -5.5], fov: 44},
    {t: 5.8, pos: [1.2, 6.0, 6.4], target: [2.4, 3.4, -5.0], fov: 44},
  ]);
  const puff = seg(t, inv, inv + 0.5);
  const mugY = 2.45 + out(t, inv + 0.6, inv + 1.6) * 1.5 + Math.sin(t * 2) * 0.08;
  const sip = bump(t, inv + 2.2, 1.4) * 1.0;
  const slump = smooth(t, hw + 0.05, hw + 0.35);
  const [px, py] = toScreen(cam, [4.2, 4.2, -6.6]);
  return (
    <AbsoluteFill>
      <Stage cam={cam} light="room" sky={['#ffe7b8', '#ffe7b8']} shadowSize={12} shadowCenter={[0, 0, -2]}>
        <Classroom />
        {gone > 0.01 ? (
          <Person
            look={TEACHER}
            position={[4.2, 0, -6.6]}
            scale={gone}
            pose={{armL: 0.5, armR: 0.5, nod: 0.15}}
            face={{open: talk(t, [{s: 0.15, e: 0.9}], 6) * 0.35, mouth: 'flat', blink: 0.35}}
          />
        ) : null}
        {puff > 0 && puff < 1
          ? [0, 1, 2, 3, 4, 5].map((i) => (
              <Ball key={i} r={0.6 * Math.sin(Math.PI * puff)} position={[4.2 + Math.cos(i) * puff * 1.4, 3.0 + Math.sin(i * 2) * puff * 1.2, -6.2]} color="#ffffff" finish="satin" shadow={false} />
            ))
          : null}
        {/* the floating mug */}
        <group position={[3.2, mugY, -4.9]} rotation={[sip, 0, sip * 0.4]}>
          <Cyl rt={0.26} h={0.5} color="#ff8fb1" finish="gloss" />
          <Torus r={0.15} tube={0.05} position={[0.3, 0, 0]} rotation={[0, 0, 0]} color="#ff8fb1" finish="gloss" />
        </group>
        <Scribble points={SCRIBBLE} grow={seg(t, inv + 0.4, hw - 0.3)} />
        {(() => {
          const k = seg(t, inv + 0.4, hw - 0.3);
          const i = Math.min(SCRIBBLE.length - 1, Math.floor(k * (SCRIBBLE.length - 1)));
          const p = SCRIBBLE[i];
          return <Cyl rt={0.07} h={0.5} position={[p[0] + 0.1, p[1] + 0.2, -7.3]} rotation={[0.3, 0, -0.5]} color="#ffffff" finish="satin" />;
        })()}
        {[-4.6, 0, 4.6].map((x, i) => {
          const drop = 1 - easeIn(seg(t, hw - 0.28 + i * 0.05, hw + i * 0.05));
          const sq = bump(t, hw + i * 0.05, 0.25) * 0.4;
          return (
            <group key={x} position={[x + 0.2, 2.1 + drop * 7, -1.2]} scale={[1 + sq * 0.3, 1 - sq, 1 + sq * 0.3]}>
              {[0, 1, 2, 3, 4].map((k) => (
                <RBox key={k} size={[1.1, 0.14, 0.8]} r={0.03} position={[(rand(k + i) - 0.5) * 0.12, 0.07 + k * 0.15, 0]} rotation={[0, (rand(k * 3 + i) - 0.5) * 0.3, 0]} color="#fbfbf6" finish="satin" />
              ))}
            </group>
          );
        })}
        <Seated look={PUPIL_A} position={[-4.6, 0, 0.1]} nod={slump * 0.5} />
        <Seated look={PUPIL_B} position={[-4.6, 0, 3.9]} nod={slump * 0.55} head={0.1} />
      </Stage>
      <Sparkles t={t} at={inv} x={px} y={py - 120} n={7} spread={200} color="#ffffff" seed={3} />
    </AbsoluteFill>
  );
};

// ---------------------------------------------------------------------------
// 4. "Say "like" too much... and you shoot thumbs-ups. Like... everywhere."
const swarm = (() => {
  const items: {x: number; z: number; y: number; t0: number; r: V3; s: number}[] = [];
  for (let i = 0; i < 620; i++) {
    const x = (rand(i * 1.3) - 0.5) * 34;
    const z = (rand(i * 2.7) - 0.5) * 16 - 1;
    const h = 3.0 * Math.exp(-(x * x) / 180 - (z * z) / 70) + 0.6;
    items.push({x, z, y: h * (0.55 + 0.45 * rand(i * 4.1)), t0: rand(i * 5.3), r: [rand(i) * 6, rand(i * 7) * 6, rand(i * 9) * 6], s: 1.2 + rand(i * 11) * 0.5});
  }
  return items;
})();

export const S04: SceneFC = ({t}) => {
  const like1 = at(4, 'like');
  const shoot = at(4, 'thumbs-ups');
  const like2 = at(4, 'like', 2);
  const every = at(4, 'everywhere');
  const cam = camAt(t, [
    {t: 0, pos: [0, 3.5, 10], target: [0, 3.0, 0], fov: 40},
    {t: every - 0.25, pos: [0, 3.7, 9.4], target: [0, 3.0, 0], fov: 40},
    {t: every + 0.45, pos: [0, 12.5, 31], target: [0, 1.5, -1], fov: 44},
  ]);
  const aim = smooth(t, shoot - 0.25, shoot);
  const shots: {t0: number; v: V3; spin: number}[] = Array.from({length: 18}).map((_, i) => ({
    t0: (i < 9 ? shoot : like2) + (i % 9) * 0.04,
    v: [(rand(i * 3) - 0.5) * 9, 4 + rand(i * 5) * 5, 5 + rand(i * 7) * 7],
    spin: 4 + rand(i) * 6,
  }));
  const fallItems = swarm
    .map((it) => {
      const start = every - 0.7 + it.t0 * 0.9;
      const k = seg(t, start, start + 0.55);
      if (k <= 0) return null;
      const y = lerp(it.y + 18, it.y, easeIn(k));
      return {p: [it.x, y, it.z] as V3, r: it.r, s: it.s};
    })
    .filter((v): v is {p: V3; r: V3; s: number} => v !== null);
  const talking = talk(t, [
    {s: like1, e: like1 + 0.3},
    {s: like2, e: like2 + 0.35},
  ]);
  return (
    <AbsoluteFill>
      <Stage cam={cam} sky={SKY.day} fog={['#e3f5ff', 45, 140]} shadowSize={22}>
        <Town keep={nearRowOnly} />
        <Person
          look={LIKER}
          position={[0, 0, 1]}
          pose={{armL: aim * 1.45, armR: aim * 1.45, armLz: 0.1, armRz: 0.1, nod: -0.05}}
          face={{open: talking, mouth: t > every ? 'o' : 'grin', eyes: t > every ? 'wide' : 'normal', blink: blink(t, 4)}}
        />
        {shots.map((s, i) => {
          const dt = t - s.t0;
          if (dt <= 0 || dt > 2.5) return null;
          const p: V3 = [(i % 2 ? 1.1 : -1.1) + s.v[0] * dt, 2.6 + s.v[1] * dt - 6 * dt * dt, 2.2 + s.v[2] * dt];
          return <Thumb key={i} position={p} rotation={[dt * s.spin, dt * s.spin * 0.7, 0]} scale={0.9} />;
        })}
        {fallItems.length ? <ThumbSwarm items={fallItems} /> : null}
      </Stage>
    </AbsoluteFill>
  );
};

// ---------------------------------------------------------------------------
// 5. "Me? I say "um." And every "um" lifts me one inch off the ground.
export const S05: SceneFC = ({t}) => {
  const um1 = at(5, 'um');
  const um2 = at(5, 'um', 2);
  const inch = at(5, 'inch');
  const lift = 0.3 * pop(t, um1) + 0.3 * pop(t, um2) + 0.38 * pop(t, inch, 0.6) + (t > um1 ? Math.sin(t * 2.6) * 0.04 : 0);
  const cam = camAt(t, [
    {t: 0, pos: [0.6, 0.4, 5.0], target: [0, 0.35, 1.2], fov: 40},
    {t: um1 + 0.6, pos: [0.6, 0.6, 5.0], target: [0, 0.55, 1.2], fov: 40},
    {t: um2 - 0.35, pos: [0, 3.5, 10.4], target: [0, 2.6, 1.2], fov: 40},
  ]);
  const wobble = shake(t, inch, 0.7, 6) * 0.12;
  return (
    <AbsoluteFill>
      <Stage cam={cam} sky={SKY.day} fog={['#e3f5ff', 40, 130]} shadowSize={12}>
        <Town keep={nearRowOnly} />
        <Person
          look={MILO}
          position={[0, lift, 1.2]}
          squash={bump(t, inch, 0.3) * 0.08 - bump(t, inch - 0.12, 0.15) * 0.05}
          pose={{armLz: 0.15 + seg(t, um1, um1 + 0.3) * 0.35 + wobble, armRz: 0.15 + seg(t, um1, um1 + 0.3) * 0.35 - wobble, tilt: wobble, legL: -wobble, legR: wobble}}
          face={{mouth: t > um1 ? 'smile' : 'smile', brows: t > um2 ? 'worried' : 'up', blink: blink(t, 5), look: [0, t > um2 ? -0.6 : 0]}}
        />
      </Stage>
    </AbsoluteFill>
  );
};

// ---------------------------------------------------------------------------
// 6. "Last week, I gave a class speech... from the ceiling."
export const S06: SceneFC = ({t}) => {
  const speech = at(6, 'speech');
  const ceiling = at(6, 'ceiling');
  const rise = easeInOut(seg(t, speech - 0.2, ceiling));
  const y = rise * 4.55;
  const hit = bump(t, ceiling, 0.28);
  const cam = camAt(t, [
    {t: 0, pos: [0, 3.6, 5.2], target: [0, 4.0, -4.5], fov: 52},
    {t: ceiling, pos: [0, 2.9, 4.4], target: [0, 6.7, -4.5], fov: 54},
  ]);
  const s = shake(t, ceiling, 0.5) * 0.12;
  const [hx, hy] = toScreen(cam, [0, 8.4, -4.5]);
  const card = <RBox size={[0.7, 0.5, 0.05]} r={0.03} position={[0, -0.2, 0.3]} rotation={[-1.2, 0, 0]} color="#ffffff" finish="satin" />;
  return (
    <AbsoluteFill>
      <Stage cam={{...cam, pos: [cam.pos[0] + s, cam.pos[1], cam.pos[2]]}} light="room" sky={['#fff3dc', '#fff3dc']} shadowSize={12} shadowCenter={[0, 0, -2]}>
        <Classroom ceiling />
        <Person
          look={MILO}
          position={[0, y, -4.5]}
          squash={-hit * 0.18}
          pose={{armR: 1.25, armL: 0.6 + rise * 0.8, armLz: rise * 0.5, nod: rise * -0.1}}
          face={{open: talk(t, spans(6)) * 0.6, mouth: t > ceiling ? 'o' : 'smile', eyes: t > ceiling ? 'wide' : 'normal', brows: rise > 0.3 ? 'worried' : 'up', blink: blink(t, 6)}}
        >
          {card}
        </Person>
        <Seated look={PUPIL_A} position={[-4.6, 0, 0.1]} nod={-0.5 * rise} />
        <Seated look={PUPIL_B} position={[-4.6, 0, 3.9]} nod={-0.55 * rise} />
        <Seated look={PUPIL_C} position={[4.6, 0, 0.1]} nod={-0.5 * rise} />
      </Stage>
      <DizzyStars t={t} from={ceiling + 0.05} to={ceiling + 3} x={hx} y={hy + 40} r={150} />
    </AbsoluteFill>
  );
};

// ---------------------------------------------------------------------------
// 7. "This is Dot. She's a full stop. A real one."
const shoulderDot: V3 = [1.12, 3.38, 0.1];

export const S07: SceneFC = ({t}) => {
  const dot = at(7, 'Dot');
  const real = at(7, 'real');
  const cam = camAt(t, [
    {t: 0, pos: [2.0, 4.1, 6.4], target: [0.65, 3.4, 0], fov: 38},
    {t: 3.6, pos: [1.8, 4.0, 5.6], target: [0.7, 3.4, 0], fov: 38},
  ]);
  const p = pop(t, dot, 0.5);
  const spin = smooth(t, real - 0.1, real + 0.45) * Math.PI * 2;
  const dotWorld: V3 = [Math.cos(0.35) * shoulderDot[0] + Math.sin(0.35) * shoulderDot[2], shoulderDot[1], -Math.sin(0.35) * shoulderDot[0] + Math.cos(0.35) * shoulderDot[2]];
  const [dx, dy] = toScreen(cam, dotWorld);
  return (
    <AbsoluteFill>
      <Stage cam={cam} sky={SKY.day} fog={['#e3f5ff', 25, 90]} shadowSize={8}>
        <Town keep={nearRowOnly} />
        <group rotation={[0, 0.35, 0]}>
          <Person look={MILO} pose={{head: 0.35 * seg(t, dot, dot + 0.4), tilt: -0.08}} face={{mouth: 'smile', blink: blink(t, 7), look: [0.6, 0.2]}} />
          {p > 0.001 ? (
            <Dot position={[shoulderDot[0], shoulderDot[1] + Math.sin(t * 3) * 0.03, shoulderDot[2]]} rotation={[0, -0.35 + spin, 0]} scale={p} squash={bump(t, dot, 0.25) * 0.2} face={{mouth: 'smile', blink: blink(t + 0.7, 8), look: [-0.4, 0]}} />
          ) : null}
        </group>
      </Stage>
      <Sparkles t={t} at={dot} x={dx} y={dy} n={6} spread={160} seed={7} />
      <Sparkles t={t} at={real} x={dx} y={dy} n={10} spread={240} seed={9} />
    </AbsoluteFill>
  );
};

// ---------------------------------------------------------------------------
// 8. "When someone won't stop talking... she does this."
const RAMBLE: V3[] = [
  [-0.55, 3.37, 0.62],
  [-1.2, 3.05, 1.3],
  [-2.1, 3.45, 1.7],
  [-3.0, 2.85, 1.4],
  [-3.9, 3.5, 0.7],
  [-4.8, 2.9, 0.0],
  [-5.8, 3.7, -0.8],
];

export const S08: SceneFC = ({t}) => {
  const does = at(8, 'does');
  const cam = camAt(t, [
    {t: 0, pos: [-0.5, 3.7, 10.2], target: [-0.3, 3.1, 0], fov: 42},
    {t: 3.4, pos: [-0.2, 3.7, 9.4], target: [-0.1, 3.2, 0], fov: 42},
  ]);
  return (
    <AbsoluteFill>
      <Stage cam={cam} sky={SKY.day} fog={['#e3f5ff', 30, 110]} shadowSize={10}>
        <Town keep={nearRowOnly} />
        <Person
          look={RAMBLER}
          position={[-0.6, 0, 0]}
          rotation={0.15}
          pose={{armL: 0.6 + Math.sin(t * 7) * 0.4, armR: 0.8 + Math.cos(t * 6) * 0.5, armLz: 0.3, armRz: 0.3}}
          face={{open: 0.3 + 0.6 * Math.abs(Math.sin(t * 13)), brows: 'up', blink: blink(t, 10)}}
        />
        <Ribbon points={RAMBLE} width={0.46} grow={0.25 + seg(t, 0, 3.0) * 0.75} flow={t * 0.9} text="blah blah and also blah and so basically" color="#8c95b3" glow={0.35} />
        <Dot
          position={[1.15, 3.9 + Math.sin(t * 3) * 0.08, 1.3]}
          rotation={[0, -0.35, 0]}
          squash={-smooth(t, does, does + 0.5) * 0.18}
          face={{mouth: t > does ? 'flat' : 'smile', eyes: t > does ? 'determined' : 'normal', blink: blink(t, 11), look: [-0.8, 0]}}
        />
      </Stage>
    </AbsoluteFill>
  );
};

// ---------------------------------------------------------------------------
// 9. Dot: "Full stop!"
export const S09: SceneFC = ({t}) => {
  const hit = at(9, 'stop');
  const k = seg(t, hit - 0.33, hit);
  const from: V3 = [2.6, 6.8, 0.4];
  const to: V3 = [-0.55, 4.72, 0.05];
  const dotPos: V3 = t < hit ? [lerp(from[0], to[0], k), lerp(from[1], to[1], k) + Math.sin(Math.PI * k) * 1.2, lerp(from[2], to[2], k)] : to;
  const cam = {pos: [-0.3, 4.35, 5.6] as V3, target: [-0.45, 3.95, 0] as V3, fov: 38};
  const s = shake(t, hit, 0.35) * 0.08;
  const after = t >= hit;
  const [hx, hy] = toScreen(cam, [-0.55, 4.3, 0]);
  const fall = seg(t, hit, hit + 0.6);
  return (
    <AbsoluteFill>
      <Stage cam={{...cam, pos: [cam.pos[0] + s, cam.pos[1] + s, cam.pos[2]]}} sky={SKY.day} fog={['#e3f5ff', 25, 90]} shadowSize={8}>
        <Town keep={nearRowOnly} />
        <Person
          look={RAMBLER}
          position={[-0.6, 0, 0]}
          rotation={0.15}
          squash={-bump(t, hit, 0.25) * 0.08}
          pose={{armL: after ? 0.2 : 0.6 + Math.sin(t * 7) * 0.4, armR: after ? 0.2 : 0.8, armLz: 0.3, armRz: 0.3}}
          face={after ? {mouth: 'shut', eyes: 'wide', brows: 'up'} : {open: 0.3 + 0.6 * Math.abs(Math.sin(t * 13)), brows: 'up'}}
        />
        {fall < 1 ? (
          <group position={[0, -fall * 4, 0]}>
            <Ribbon points={RAMBLE} width={0.46} grow={1} flow={after ? hit * 0.9 : t * 0.9} text="blah blah and also blah and so basically" color="#8c95b3" glow={0.35} />
          </group>
        ) : null}
        <Dot position={dotPos} rotation={[0, -0.2, 0]} squash={after ? -bump(t, hit, 0.3) * 0.35 : 0.15 * k} face={{mouth: 'shout', eyes: after ? 'happy' : 'determined', open: talk(t, spans(9))}} />
      </Stage>
      <Flash t={t} at={hit} dur={0.18} peak={0.35} />
      <DizzyStars t={t} from={hit + 0.05} to={hit + 3} x={hx} y={hy} r={170} />
    </AbsoluteFill>
  );
};
