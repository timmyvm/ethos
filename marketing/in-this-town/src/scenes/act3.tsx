import React from 'react';
import {AbsoluteFill} from 'remotion';
import {blink, bump, easeIn, easeInOut, lerp, out, pop, rand, seg, shake, smooth, talk} from '../anim';
import {FONT} from '../fonts';
import {Black, Flash, Shockwave, Sparkles, SpeedLines, Vignette} from '../overlays';
import {Dot} from '../three/Dot';
import {GoldDot, Letter, Phone, Ribbon} from '../three/fx';
import {MILO, Person} from '../three/Person';
import {Ball, RBox, V3} from '../three/prims';
import {Alley, Bedroom, nearRowOnly, Town} from '../three/sets';
import {Stage} from '../three/Stage';
import {at, spans} from '../timeline';
import {FOLK_A, FOLK_B, NEIGHBOUR, RAMBLER} from './cast';
import {camAt, mixLight, SceneFC, SKY, toScreen} from './common';
import {SwirlClouds, TangledSky} from './act2';

const SHOULDER: V3 = [1.12, 3.38, 0.1];

// ---------------------------------------------------------------------------
// 16. "But he didn't know one thing. I'd been practising."
export const S16: SceneFC = ({t}) => {
  const id = at(16, "I'd");
  const prac = at(16, 'practising');
  const k = smooth(t, id - 0.2, prac);
  const cam = camAt(t, [
    {t: 0, pos: [0.3, 3.8, 7.2], target: [0, 3.55, 0], fov: 38},
    {t: 4.3, pos: [0.1, 3.72, 3.7], target: [0, 3.62, 0], fov: 38},
  ]);
  return (
    <AbsoluteFill>
      <Stage cam={cam} light={mixLight('purple', 'sunset', k * 0.35)} sky={SKY.purple} fog={['#8f5fd6', 20, 110]} shadowSize={8}>
        <Town keep={nearRowOnly} />
        <TangledSky t={t} />
        <Person
          look={MILO}
          pose={{nod: lerp(0.18, -0.05, k), head: lerp(-0.25, 0, k)}}
          face={{mouth: k > 0.6 ? 'smile' : 'frown', brows: k > 0.5 ? 'determined' : 'worried', look: [0, lerp(-0.8, 0, k)], blink: blink(t, 30)}}
        />
      </Stage>
      <Vignette amount={0.45 - k * 0.15} color="30,0,60" />
    </AbsoluteFill>
  );
};

// ---------------------------------------------------------------------------
// 17. "Five minutes a day. Counting every um. Fourteen... six... two... zero."
const Counter: React.FC<{t: number; marks: {t: number; n: number}[]; countFrom: number; countTo: number}> = ({t, marks, countFrom, countTo}) => {
  if (t < countFrom) return null;
  let n = Math.min(14, Math.floor(seg(t, countFrom, countTo) * 14.99));
  let last = countFrom;
  for (const m of marks) {
    if (t >= m.t) {
      n = m.n;
      last = m.t;
    }
  }
  const p = t >= marks[0].t ? pop(t, last, 0.4) : 1;
  const zero = n === 0 && t >= marks[marks.length - 1].t;
  const appear = out(t, countFrom, countFrom + 0.3);
  return (
    <AbsoluteFill style={{alignItems: 'center', top: 170}}>
      <div
        style={{
          fontFamily: FONT,
          fontWeight: 900,
          fontSize: 300,
          lineHeight: 1,
          color: zero ? '#5fd6b0' : '#ffffff',
          WebkitTextStroke: '18px #1d1b2e',
          paintOrder: 'stroke fill',
          transform: `scale(${(0.6 + 0.4 * p) * appear}) rotate(${(1 - p) * -6}deg)`,
          textShadow: zero ? '0 0 60px rgba(95,214,176,0.9)' : '0 12px 0 rgba(0,0,0,0.25)',
        }}
      >
        {n}
      </div>
      <div style={{fontFamily: FONT, fontWeight: 800, fontSize: 64, color: '#ffffff', WebkitTextStroke: '10px #1d1b2e', paintOrder: 'stroke fill', opacity: appear, marginTop: 6}}>
        {n === 1 ? 'um' : 'ums'}
      </div>
    </AbsoluteFill>
  );
};

const DESK_PHONE: V3 = [1.6, 3.42, -3.05];

export const S17: SceneFC = ({t}) => {
  const counting = at(17, 'Counting');
  const n14 = at(17, 'Fourteen');
  const n6 = at(17, 'six');
  const n2 = at(17, 'two');
  const n0 = at(17, 'zero');
  // A cut on every number: wide, over the shoulder onto the phone, side
  // profile, down from above the desk, then a wide for the cheer.
  const shots = [
    {from: -1, cam: {pos: [6.4, 5.0, 3.4] as V3, target: [1.2, 3.2, -2.0] as V3, fov: 42}},
    {from: n14 - 0.08, cam: {pos: [3.9, 4.0, -1.0] as V3, target: [1.75, 3.5, -3.0] as V3, fov: 36}},
    {from: n6 - 0.08, cam: {pos: [6.8, 3.9, -2.3] as V3, target: [1.6, 3.55, -2.1] as V3, fov: 46}},
    {from: n2 - 0.08, cam: {pos: [1.7, 6.9, -3.5] as V3, target: [1.6, 3.6, -1.5] as V3, fov: 46}},
    {from: n0 - 0.08, cam: {pos: [5.8, 5.3, -4.5] as V3, target: [1.4, 3.9, -1.5] as V3, fov: 52}},
  ];
  const shot = [...shots].reverse().find((s) => t >= s.from)!;
  const push = Math.min(0.12, (t - Math.max(0, shot.from)) * 0.05);
  const cam = {...shot.cam, pos: shot.cam.pos.map((v, i) => lerp(v, shot.cam.target[i], push)) as V3};
  const cheer = smooth(t, n0, n0 + 0.3);
  const talking = t < n0 ? 0.25 + 0.55 * Math.abs(Math.sin(t * 10)) : 0;
  const bars = Array.from({length: 8}).map((_, i) => (t < n0 ? Math.abs(Math.sin(t * 9 + i * 1.3)) : 0.1));
  const [sx, sy] = [540, 420];
  return (
    <AbsoluteFill>
      <Stage cam={cam} light="night" sky={SKY.night} shadowSize={8} shadowCenter={[1.6, 0, -2]}>
        <Bedroom />
        <RBox size={[1.4, 0.3, 1.4]} r={0.1} position={[1.6, 1.4, -1.3]} color="#ff7aa8" finish="gloss" />
        <Person
          look={MILO}
          position={[1.6, -0.05, -1.3]}
          rotation={Math.PI}
          pose={{legL: 1.45, legR: 1.45, armL: 1.1 + cheer * 1.9, armR: 1.1 + cheer * 1.9, armLz: cheer * 0.5, armRz: cheer * 0.5, nod: -0.05}}
          face={{open: talking, mouth: cheer > 0.5 ? 'grin' : 'smile', brows: 'up', blink: blink(t, 31)}}
        />
        <Phone position={DESK_PHONE} rotation={[-0.12, 0.55, 0]} bars={bars} />
      </Stage>
      <Counter
        t={t}
        countFrom={counting}
        countTo={n14 - 0.2}
        marks={[
          {t: n14, n: 14},
          {t: n6, n: 6},
          {t: n2, n: 2},
          {t: n0, n: 0},
        ]}
      />
      <Sparkles t={t} at={n0} x={sx} y={sy} n={12} spread={340} seed={17} color="#b8ffe6" />
    </AbsoluteFill>
  );
};

// ---------------------------------------------------------------------------
// 18. "So I looked him in the eye... took a breath... and paused."
export const S18: SceneFC = ({t}) => {
  const breath = at(18, 'breath');
  const paused = at(18, 'paused');
  const shut = smooth(t, breath - 0.2, breath + 0.25) * (1 - smooth(t, paused - 0.45, paused - 0.1));
  const cam = camAt(t, [
    {t: 0, pos: [0, 3.74, 2.9], target: [0, 3.7, 0], fov: 32},
    {t: paused, pos: [0, 3.74, 2.3], target: [0, 3.7, 0], fov: 32},
    {t: 4.6, pos: [0, 3.74, 2.15], target: [0, 3.7, 0], fov: 32},
  ]);
  const beat = Math.max(bump(t, paused + 0.05, 0.25), bump(t, paused + 0.55, 0.25));
  return (
    <AbsoluteFill>
      <Stage cam={cam} light="purple" sky={SKY.purple} fog={['#8f5fd6', 10, 60]} shadowSize={6}>
        <Town keep={nearRowOnly} />
        <TangledSky t={t} />
        <Person look={MILO} pose={{nod: -0.03 + shut * 0.04}} squash={shut * 0.02} face={{mouth: 'flat', brows: 'determined', blink: Math.max(shut, blink(t, 32) * (1 - seg(t, paused - 0.5, 9)))}} />
      </Stage>
      <Vignette amount={0.55 + beat * 0.3} color="20,0,40" />
    </AbsoluteFill>
  );
};

// ---------------------------------------------------------------------------
// 19. "Your sentence is over."
export const S19: SceneFC = ({t}) => {
  const over = at(19, 'over');
  const cam = camAt(t, [
    {t: 0, pos: [0.9, 1.3, 7.4], target: [0, 4.1, 0], fov: 46},
    {t: 1.7, pos: [0.7, 1.1, 6.4], target: [0, 4.2, 0], fov: 46},
  ]);
  const s = shake(t, over, 0.5) * 0.12;
  const [mx, my] = toScreen(cam, [0, 3.5, 0]);
  const wind = Math.sin(t * 7) * 0.04;
  return (
    <AbsoluteFill>
      <Stage cam={{...cam, pos: [cam.pos[0] + s, cam.pos[1] + s, cam.pos[2]]}} light={mixLight('purple', 'sunset', seg(t, over, over + 0.4) * 0.5)} sky={SKY.purple} fog={['#8f5fd6', 20, 110]} shadowSize={8}>
        <Town keep={nearRowOnly} />
        <SwirlClouds t={t + 20} k={1} speed={0.4} />
        <group position={[0, 0, -18]} visible={t < over}>
          <Ribbon points={[[-30, 9, 0], [-14, 15, -3], [0, 8, 2], [14, 16, -2], [30, 10, 1]]} width={1.8} flow={t * 0.25} roll={Math.PI / 2} />
        </group>
        <Person
          look={MILO}
          pose={{tilt: wind, armL: -0.15, armR: -0.15, armLz: 0.2 + wind, armRz: 0.2 - wind, nod: -0.06}}
          face={{open: talk(t, spans(19)), mouth: 'flat', brows: 'determined', blink: 0}}
        />
      </Stage>
      <Flash t={t} at={over} dur={0.4} color="#ffffff" peak={0.75} />
      <Shockwave t={t} at={over} x={mx} y={my} />
    </AbsoluteFill>
  );
};

// ---------------------------------------------------------------------------
// 20. Dot: "Full stop!"
const IMPACT: V3 = [1.6, 5.6, 0];
const LETTERS = 'FULLSTOP!'.split('');

export const S20: SceneFC = ({t}) => {
  const hit = at(20, 'stop');
  const k = seg(t, 0, hit);
  const start: V3 = [-1.4, 3.2, 2.2];
  const dot: V3 = t < hit ? [lerp(start[0], IMPACT[0], easeIn(k)), lerp(start[1], IMPACT[1], k) + Math.sin(Math.PI * k) * 1.4, lerp(start[2], IMPACT[2], k)] : [IMPACT[0] - 0.6, IMPACT[1] + 1.3 * out(t, hit, hit + 0.5) - 0.6 * seg(t, hit + 0.5, hit + 1.0), 0.4];
  const cam = camAt(t, [
    {t: 0, pos: [0, 5.2, 9], target: [0.2, 4.9, 0], fov: 42},
    {t: hit, pos: [0, 5.4, 10], target: [0.4, 5.0, 0], fov: 42},
    {t: hit + 0.8, pos: [0, 6.6, 15], target: [0.6, 5.0, 0], fov: 44},
  ]);
  const dt = t - hit;
  const [ix, iy] = toScreen(cam, IMPACT);
  return (
    <AbsoluteFill>
      <Stage cam={cam} light={mixLight('purple', 'sunset', seg(t, hit, hit + 0.5))} sky={SKY.purple} fog={['#8f5fd6', 25, 110]} shadowSize={10} shadowCenter={[0, 0, 0]}>
        <group position={[0, -1, -10]}>
          <Town keep={nearRowOnly} />
        </group>
        <SwirlClouds t={t + 24} k={1} speed={0.4} />
        {t < hit ? (
          <Ribbon points={[[-14, 9, -6], [-7, 4.6, -3], [-2, 7, -1], IMPACT]} width={0.9} flow={t * 0.5} roll={Math.PI / 2} />
        ) : null}
        <Dot position={dot} rotation={[0, 0, t < hit ? -k * 6 : 0]} squash={t < hit ? -0.15 : -bump(t, hit, 0.3) * 0.3} face={{mouth: 'shout', eyes: t < hit ? 'determined' : 'happy', open: talk(t, spans(20))}} />
        {dt > 0 && dt < 1.6
          ? LETTERS.map((ch, i) => {
              const a = (i / LETTERS.length) * Math.PI * 2 + 0.3;
              const v: V3 = [Math.cos(a) * (5 + rand(i) * 3), Math.sin(a) * (5 + rand(i * 2) * 3) + 3, 2 + rand(i * 3) * 3];
              return (
                <Letter
                  key={i}
                  ch={ch}
                  color={['#ffd43b', '#5fd6b0', '#ff8fb1', '#7ad7ff'][i % 4]}
                  position={[IMPACT[0] + v[0] * dt, IMPACT[1] + v[1] * dt - 5 * dt * dt, IMPACT[2] + v[2] * dt]}
                  rotation={[dt * 6 * rand(i), dt * 8, dt * 5]}
                  scale={1.6}
                />
              );
            })
          : null}
        {dt > 0 && dt < 1.6
          ? Array.from({length: 14}).map((_, i) => {
              const a = rand(i * 9) * Math.PI * 2;
              const sp = 4 + rand(i * 5) * 5;
              return <GoldDot key={`g${i}`} position={[IMPACT[0] + Math.cos(a) * sp * dt, IMPACT[1] + Math.sin(a) * sp * dt + 2 * dt - 4 * dt * dt, IMPACT[2] + rand(i) * 2 * dt]} s={1.1} />;
            })
          : null}
      </Stage>
      <Flash t={t} at={hit} dur={0.3} color="#fff6c2" peak={0.8} />
      <Shockwave t={t} at={hit} x={ix} y={iy} color="#ffd43b" />
    </AbsoluteFill>
  );
};

// ---------------------------------------------------------------------------
// 21. "Zero ums. I didn't float... I flew."
export const S21: SceneFC = ({t}) => {
  const flew = at(21, 'flew');
  const rise = easeInOut(seg(t, 0, flew - 0.2));
  const go = seg(t, flew - 0.15, flew + 0.2);
  const dash = t > flew - 0.15 ? Math.pow(t - (flew - 0.15), 2) * 18 + (t - (flew - 0.15)) * 6 : 0;
  const y = 1.0 + rise * 5 + Math.sin(t * 2.5) * 0.12 + dash * 0.25;
  const x = dash;
  const lay = easeInOut(go);
  const base = camAt(t, [
    {t: 0, pos: [-1.5, 5.5, 18], target: [0, 5.0, 0], fov: 42},
    {t: flew - 0.15, pos: [-1.0, 7.5, 16], target: [0, 7.0, 0], fov: 42},
  ]);
  const f = smooth(t, flew - 0.15, flew + 0.35);
  const cam = {
    pos: [lerp(base.pos[0], x * 0.92 - 3, f), lerp(base.pos[1], y + 1.6, f), lerp(base.pos[2], 15, f)] as V3,
    target: [lerp(base.target[0], x * 0.92 + 0.6, f), lerp(base.target[1], y, f), lerp(base.target[2], 2, f)] as V3,
    fov: lerp(42, 48, f),
  };
  return (
    <AbsoluteFill>
      <Stage cam={cam} light="sunset" sky={SKY.sunset} fog={['#ffd2a6', 40, 140]} shadowSize={20}>
        <Town keep={nearRowOnly} />
        <group position={[x, y, 2]} rotation={[0, 0, -lay * Math.PI / 2]}>
          <Person
            look={MILO}
            position={[0, -2.2, 0]}
            pose={{armL: lerp(0.3, 3.0, lay), armR: lerp(0.3, 3.0, lay), armLz: lerp(0.6, 0.05, lay), armRz: lerp(0.6, 0.05, lay), legL: Math.sin(t * 3) * 0.1 * (1 - lay), legR: -Math.sin(t * 3) * 0.1 * (1 - lay)}}
            face={{mouth: lay > 0.5 ? 'grin' : 'smile', blink: blink(t, 33), brows: 'up'}}
          />
          <Dot position={[1.12, 1.18, 0.1]} scale={1} face={{mouth: lay > 0.5 ? 'shout' : 'smile', eyes: 'happy'}} />
        </group>
        {Array.from({length: 10}).map((_, i) => (
          <Ball key={i} r={0.35 - i * 0.03} position={[x - 2.6 - i * 0.9, y, 2]} color="#ffe39a" finish="glow" shadow={false} visible={lay > 0.5} />
        ))}
      </Stage>
      <SpeedLines t={t} from={flew - 0.05} to={9} dir={-1} opacity={0.6} />
    </AbsoluteFill>
  );
};

// ---------------------------------------------------------------------------
// 22. "The town got its full stops back."
const RAIN = Array.from({length: 40}).map((_, i) => ({x: (rand(i * 2.2) - 0.5) * 10, z: (rand(i * 3.7) - 0.5) * 6 + 1, t0: rand(i * 5.1) * 1.2}));

export const S22: SceneFC = ({t}) => {
  const back = at(22, 'back');
  const cam = camAt(t, [
    {t: 0, pos: [0, 5.4, 21], target: [0, 4.0, 0], fov: 42},
    {t: 2.0, pos: [0, 5.1, 19.5], target: [0, 3.9, 0], fov: 42},
  ]);
  const cheer = smooth(t, back - 0.2, back + 0.2);
  const folk: {look: typeof MILO; x: number; r: number}[] = [
    {look: FOLK_A, x: -3.1, r: 0.25},
    {look: NEIGHBOUR, x: -1.05, r: 0.08},
    {look: RAMBLER, x: 1.05, r: -0.08},
    {look: FOLK_B, x: 3.1, r: -0.25},
  ];
  return (
    <AbsoluteFill>
      <Stage cam={cam} light="sunset" sky={SKY.sunset} fog={['#ffd2a6', 40, 140]} shadowSize={16}>
        <Town keep={nearRowOnly} />
        {folk.map((f, i) => (
          <Person
            key={i}
            look={f.look}
            position={[f.x, bump(t, back + i * 0.06, 0.4) * 0.5, 1.5]}
            rotation={f.r}
            pose={{armL: 0.3 + cheer * 2.6, armR: 0.3 + cheer * 2.6, armLz: cheer * 0.3, armRz: cheer * 0.3, nod: -0.25}}
            face={{mouth: cheer > 0.5 ? 'grin' : 'smile', look: [0, 0.8], blink: blink(t, 40 + i)}}
          />
        ))}
        {RAIN.map((d, i) => {
          const k = seg(t, d.t0 - 0.4, d.t0 + 1.0);
          const y = lerp(18, 0.3, Math.min(1, easeIn(k)));
          const bounce = k >= 1 ? bump(t, d.t0 + 1.0, 0.35) * 0.8 : 0;
          return <GoldDot key={i} position={[d.x, y + bounce, d.z]} s={1.2} />;
        })}
      </Stage>
      <Sparkles t={t} at={back} x={540} y={760} n={14} spread={420} seed={22} />
    </AbsoluteFill>
  );
};

// ---------------------------------------------------------------------------
// 23. Dot: "Full stop!" (happily)
export const S23: SceneFC = ({t}) => {
  const cam = {pos: [2.1, 3.85, 3.9] as V3, target: [0.95, 3.4, 0] as V3, fov: 38};
  const hop = Math.abs(Math.sin(t * 9)) * 0.12;
  return (
    <AbsoluteFill>
      <Stage cam={cam} light="sunset" sky={SKY.sunset} fog={['#ffd2a6', 20, 100]} shadowSize={6}>
        <Town keep={nearRowOnly} />
        <group rotation={[0, 0.3, 0]}>
          <Person look={MILO} pose={{head: 0.3}} face={{mouth: 'smile', look: [0.7, 0.2], blink: blink(t, 34)}} />
          <Dot position={[SHOULDER[0], SHOULDER[1] + hop, SHOULDER[2]]} rotation={[0, -0.1, 0]} squash={hop * 1.4 - 0.08} face={{mouth: 'shout', eyes: 'happy', open: talk(t, spans(23))}} />
        </group>
      </Stage>
    </AbsoluteFill>
  );
};

// ---------------------------------------------------------------------------
// 24. "Yes, Dot. Thank you."
export const S24: SceneFC = ({t}) => {
  const thank = at(24, 'Thank');
  const pat = smooth(t, thank - 0.35, thank) * (1 - smooth(t, thank + 0.7, thank + 1.0));
  const tap = pat > 0.9 ? Math.abs(Math.sin((t - thank) * 14)) * 0.12 : 0;
  const cam = {pos: [0.7, 3.6, 8.6] as V3, target: [0.45, 3.05, 0] as V3, fov: 40};
  return (
    <AbsoluteFill>
      <Stage cam={cam} light="sunset" sky={SKY.sunset} fog={['#ffd2a6', 25, 110]} shadowSize={8}>
        <Town keep={nearRowOnly} />
        <Person
          look={MILO}
          pose={{armR: pat * 2.75 + tap, armRz: pat * -0.25, head: 0.08}}
          face={{open: talk(t, spans(24)) * 0.7, mouth: 'flat', blink: 0.42, brows: 'none', look: [0, 0]}}
        />
        <Dot position={[SHOULDER[0] + 0.14, SHOULDER[1] - tap * 0.6, SHOULDER[2] + 0.18]} squash={-tap * 1.2} face={{mouth: 'smile', eyes: 'happy'}} />
      </Stage>
    </AbsoluteFill>
  );
};

// ---------------------------------------------------------------------------
// 25. "Then a voice behind me whispered..."
export const S25: SceneFC = ({t}) => {
  const wh = at(25, 'whispered');
  const turn = smooth(t, wh - 0.1, wh + 0.35);
  const cam = camAt(t, [
    {t: 0, pos: [0.5, 3.9, 10.5], target: [0, 3.4, -2], fov: 40},
    {t: 1.9, pos: [0.4, 3.8, 9.2], target: [0, 3.4, -2], fov: 40},
  ]);
  return (
    <AbsoluteFill>
      <Stage cam={cam} light="dusk" sky={SKY.dusk} fog={['#3a2f66', 18, 80]} shadowSize={12}>
        <Town keep={(p) => nearRowOnly(p) && Math.abs(p.x) > 7} lit />
        <Alley position={[0, 0, -3.4]} />
        <group position={[0, 0, 1.5]} rotation={[0, turn * 0.5, 0]}>
          <Person look={MILO} pose={{head: turn * 1.0}} face={{mouth: turn > 0.5 ? 'o' : 'smile', eyes: turn > 0.5 ? 'wide' : 'normal', brows: turn > 0.5 ? 'worried' : 'none', blink: blink(t, 35), look: [turn, 0]}} />
          <Dot position={SHOULDER} rotation={[0, turn * 1.2, 0]} face={{mouth: turn > 0.5 ? 'o' : 'smile', eyes: turn > 0.5 ? 'wide' : 'normal'}} />
        </group>
      </Stage>
      <Vignette amount={0.5} color="10,5,30" />
    </AbsoluteFill>
  );
};

// ---------------------------------------------------------------------------
// 26. The boss: "So, um... like... you know?"
export const S26: SceneFC = ({t}) => {
  const um = at(26, 'um');
  const like = at(26, 'like');
  const know = at(26, 'know');
  const cam = camAt(t, [
    {t: 0, pos: [0, 0, 8.5], target: [0, 0, 0], fov: 36},
    {t: 4.0, pos: [0, 0, 6.2], target: [0, 0, 0], fov: 36},
  ]);
  const open = seg(t, 0.15, 0.6);
  const squint = Math.max(bump(t, um, 0.5), bump(t, like, 0.5) * 0.6);
  const flare = pop(t, know, 0.5);
  const sy = Math.max(0.05, open * (1 - squint * 0.7) * (1 + flare * 0.25) * (1 - blink(t, 36)));
  const tilt = smooth(t, like - 0.2, like + 0.3) * 0.18;
  return (
    <AbsoluteFill>
      <Stage cam={cam} light="dark" sky={['#05040b', '#120c24']} shadowSize={6}>
        <group rotation={[0, 0, tilt]}>
          <RBox size={[4.6, 4.2, 3.4]} r={1.2} position={[0, 0, -1.9]} color="#0a0714" finish="matte" />
          {[-1, 1].map((sd) => (
            <group key={sd} position={[sd * 0.95, 0.15, 0]} rotation={[0, 0, sd * -0.18]}>
              <Ball r={1} scale={[0.5 * (1 + flare * 0.2), 0.28 * sy * 1.6, 0.1]} color="#ffe66b" finish="glow" shadow={false} />
              <Ball r={1} position={[0, 0, 0.05]} scale={[0.09, 0.22 * sy * 1.6, 0.08]} color="#1a0f05" finish="gloss" shadow={false} />
            </group>
          ))}
          <pointLight color="#ffe66b" intensity={4 + flare * 6} distance={6} position={[0, 0.2, 1]} />
        </group>
      </Stage>
      <Vignette amount={0.7} color="0,0,0" />
      <Flash t={t} at={know} dur={0.25} color="#ffe66b" peak={0.25} />
    </AbsoluteFill>
  );
};

// ---------------------------------------------------------------------------
// 27. "Lord Run-On... has a boss."
export const S27: SceneFC = ({t}) => {
  const ro = at(27, 'Run-On');
  const boss = at(27, 'boss');
  const cam = camAt(t, [
    {t: 0, pos: [0.7, 3.8, 7.0], target: [0.55, 3.4, 0], fov: 40},
    {t: ro, pos: [0.65, 3.75, 6.2], target: [0.55, 3.45, 0], fov: 40},
    {t: ro + 0.15, pos: [0.6, 3.7, 4.6], target: [0.55, 3.45, 0], fov: 40},
    {t: boss, pos: [0.55, 3.68, 4.0], target: [0.55, 3.45, 0], fov: 40},
  ]);
  const s = shake(t, ro, 0.35) * 0.06;
  return (
    <AbsoluteFill>
      <Stage cam={{...cam, pos: [cam.pos[0] + s, cam.pos[1], cam.pos[2]]}} light="dusk" sky={SKY.dusk} fog={['#3a2f66', 18, 80]} shadowSize={8}>
        <Town keep={nearRowOnly} lit />
        <Person look={MILO} pose={{head: 0.1}} face={{mouth: 'o', eyes: 'wide', brows: 'worried', look: [0, 0]}} />
        <Dot position={SHOULDER} squash={0.1} face={{mouth: 'o', eyes: 'wide'}} />
      </Stage>
      <Vignette amount={0.5} color="10,5,30" />
      {t >= boss + 0.06 ? <Black /> : null}
    </AbsoluteFill>
  );
};
