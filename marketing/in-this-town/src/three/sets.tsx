import React from 'react';
import {rand} from '../anim';
import {PALETTE} from './materials';
import {Ball, Cyl, RBox, Roof, V3} from './prims';

// The town and its rooms. Built from the same toy blocks as the cast, laid
// out deterministically so every shot of the town is the same town.

const WALLS = ['#ff9f9f', '#ffd57a', '#8fd3ff', '#b6ef8c', '#d6a9ff', '#ffb6da', '#9ff0d6', '#ffc39a'];
const ROOFS = ['#e45b6b', '#4f86e8', '#8a5be0', '#ef9a3c', '#3fb08a', '#d64f9c'];

export const House: React.FC<{position?: V3; rotation?: number; w?: number; h?: number; d?: number; wall: string; roof: string; lit?: boolean}> = ({
  position = [0, 0, 0],
  rotation = 0,
  w = 5.5,
  h = 4.6,
  d = 5,
  wall,
  roof,
  lit,
}) => {
  const floors = Math.max(1, Math.round(h / 2.6));
  const win = lit ? '#ffe9a6' : '#bfe6ff';
  const winFinish = lit ? 'glow' : 'gloss';
  return (
    <group position={position} rotation={[0, rotation, 0]}>
      <RBox size={[w, h, d]} r={0.25} position={[0, h / 2, 0]} color={wall} finish="satin" />
      <Roof w={w + 0.5} h={2.0} d={d + 0.6} position={[0, h, 0]} color={roof} finish="gloss" />
      <RBox size={[1.1, 1.9, 0.2]} r={0.12} position={[0, 0.95, d / 2]} color="#8a5a3c" finish="gloss" />
      <Ball r={0.07} position={[0.35, 0.95, d / 2 + 0.12]} color={PALETTE.gold} finish="gold" shadow={false} />
      {Array.from({length: floors}).flatMap((_, f) =>
        [-1, 1].map((side) => (
          <group key={`${f}${side}`} position={[side * (w * 0.28), 1.3 + f * 2.3 + (f === 0 ? 0.6 : 0.6), d / 2]}>
            <RBox size={[1.15, 1.05, 0.16]} r={0.1} color="#ffffff" finish="satin" />
            <RBox size={[0.9, 0.82, 0.2]} r={0.08} color={win} finish={winFinish} shadow={false} />
          </group>
        )),
      )}
    </group>
  );
};

export const Tree: React.FC<{position?: V3; s?: number; tint?: string}> = ({position = [0, 0, 0], s = 1, tint = '#5cc86a'}) => (
  <group position={position} scale={s}>
    <Cyl rt={0.22} rb={0.3} h={1.6} position={[0, 0.8, 0]} color="#9a6a45" finish="satin" />
    <Ball r={1.15} position={[0, 2.3, 0]} color={tint} finish="gloss" />
    <Ball r={0.85} position={[0.45, 3.05, 0.1]} color={tint} finish="gloss" />
    <Ball r={0.7} position={[-0.5, 2.9, -0.2]} color={tint} finish="gloss" />
  </group>
);

export const Cloud: React.FC<{position?: V3; s?: number; color?: string}> = ({position = [0, 0, 0], s = 1, color = '#ffffff'}) => (
  <group position={position} scale={s}>
    <Ball r={1.3} color={color} finish="satin" shadow={false} />
    <Ball r={1.0} position={[1.4, -0.25, 0.2]} color={color} finish="satin" shadow={false} />
    <Ball r={1.05} position={[-1.4, -0.3, 0]} color={color} finish="satin" shadow={false} />
    <Ball r={0.8} position={[0.4, 0.75, 0.3]} color={color} finish="satin" shadow={false} />
  </group>
);

export const Lamp: React.FC<{position?: V3; on?: boolean}> = ({position = [0, 0, 0], on}) => (
  <group position={position}>
    <Cyl rt={0.09} h={4.2} position={[0, 2.1, 0]} color="#3d4466" finish="gloss" />
    <RBox size={[0.6, 0.5, 0.6]} r={0.15} position={[0, 4.35, 0]} color={on ? '#ffe6a3' : '#f3f6ff'} finish={on ? 'glow' : 'gloss'} />
  </group>
);

type Plot = {x: number; z: number; w: number; h: number; d: number; wall: string; roof: string; rot: number};

const plots: Plot[] = (() => {
  const out: Plot[] = [];
  let i = 0;
  for (const z of [-8, 8, -26, 26, -44]) {
    for (let x = -60; x <= 60; x += 8.5) {
      i += 1;
      const r = rand(i * 3.1);
      out.push({
        x: x + (rand(i * 1.7) - 0.5) * 1.2,
        z: z + (rand(i * 2.3) - 0.5) * 1.0,
        w: 5 + r * 1.4,
        h: 3.6 + Math.floor(rand(i * 5.9) * 3) * 2.3,
        d: 4.6 + rand(i * 7.7) * 0.8,
        wall: WALLS[Math.floor(rand(i * 9.1) * WALLS.length)],
        roof: ROOFS[Math.floor(rand(i * 4.4) * ROOFS.length)],
        rot: z > 0 ? Math.PI : 0,
      });
    }
  }
  return out;
})();

/**
 * The town: a main street along x (z = 0), house rows facing it on both sides
 * and rows behind. `keep` filters plots (street-level shots drop the near row).
 */
export const Town: React.FC<{
  keep?: (p: {x: number; z: number}) => boolean;
  lit?: boolean;
  ground?: string;
  trees?: boolean;
}> = ({keep = () => true, lit, ground = PALETTE.grass, trees = true}) => (
  <group>
    <RBox size={[260, 0.4, 260]} r={0.1} position={[0, -0.2, 0]} color={ground} finish="satin" />
    <RBox size={[260, 0.06, 5.4]} r={0.02} position={[0, 0.03, 0]} color={PALETTE.road} finish="satin" />
    {Array.from({length: 26}).map((_, i) => (
      <RBox key={i} size={[1.6, 0.04, 0.22]} r={0.02} position={[-100 + i * 8, 0.08, 0]} color="#f4f1e6" finish="satin" shadow={false} />
    ))}
    <RBox size={[260, 0.22, 2.2]} r={0.08} position={[0, 0.11, -3.8]} color={PALETTE.pavement} finish="satin" />
    <RBox size={[260, 0.22, 2.2]} r={0.08} position={[0, 0.11, 3.8]} color={PALETTE.pavement} finish="satin" />
    {plots.filter(keep).map((p, i) => (
      <House key={i} position={[p.x, 0, p.z + (p.z > 0 ? 1.5 : -1.5)]} rotation={p.rot} w={p.w} h={p.h} d={p.d} wall={p.wall} roof={p.roof} lit={lit} />
    ))}
    {trees
      ? plots
          .filter((p, i) => i % 2 === 0 && keep({x: p.x + 4.2, z: p.z}))
          .map((p, i) => <Tree key={`t${i}`} position={[p.x + 4.25, 0, p.z > 0 ? 5.6 : -5.6]} s={0.8 + rand(i) * 0.25} />)
      : null}
  </group>
);

export const nearRowOnly = (p: {x: number; z: number}) => p.z < 0;

/** A bright classroom: back wall with a chalkboard, windows on the left. */
export const Classroom: React.FC<{ceiling?: boolean; desks?: boolean}> = ({ceiling, desks = true}) => (
  <group>
    <RBox size={[22, 0.4, 22]} r={0.1} position={[0, -0.2, 0]} color="#e2ac74" finish="satin" />
    {Array.from({length: 11}).map((_, i) => (
      <RBox key={i} size={[0.05, 0.02, 22]} r={0.01} position={[-10 + i * 2, 0.01, 0]} color="#c98f57" finish="satin" shadow={false} />
    ))}
    <RBox size={[22, 10, 0.4]} r={0.1} position={[0, 5, -8]} color="#ffe7b8" finish="satin" />
    <RBox size={[0.4, 10, 22]} r={0.1} position={[-9, 5, 0]} color="#ffd9a1" finish="satin" />
    <RBox size={[0.4, 10, 22]} r={0.1} position={[9, 5, 0]} color="#ffd9a1" finish="satin" />
    {ceiling ? (
      <group>
        <RBox size={[22, 0.4, 22]} r={0.1} position={[0, 9.2, 0]} color="#cfd8ea" finish="satin" />
        {[-4, 0, 4].flatMap((x) => [-4, 2].map((z) => <RBox key={`${x}${z}`} size={[2.4, 0.12, 1.0]} r={0.05} position={[x, 8.98, z]} color="#fffbe8" finish="glow" shadow={false} />))}
      </group>
    ) : null}
    {/* chalkboard */}
    <RBox size={[9.4, 4.0, 0.3]} r={0.12} position={[0, 4.6, -7.7]} color="#a8723f" finish="gloss" />
    <RBox size={[8.8, 3.4, 0.32]} r={0.08} position={[0, 4.6, -7.66]} color="#2f6150" finish="satin" />
    <RBox size={[8.8, 0.18, 0.5]} r={0.06} position={[0, 2.8, -7.5]} color="#a8723f" finish="gloss" />
    {/* windows */}
    {[-4, 2].map((z) => (
      <group key={z} position={[-8.75, 4.8, z]}>
        <RBox size={[0.2, 3.2, 3.2]} r={0.1} color="#ffffff" finish="satin" />
        <RBox size={[0.24, 2.8, 2.8]} r={0.08} color="#a9dcff" finish="gloss" shadow={false} />
      </group>
    ))}
    {/* clock */}
    <Cyl rt={0.55} h={0.12} position={[5.6, 7.6, -7.7]} rotation={[Math.PI / 2, 0, 0]} color="#ffffff" finish="gloss" />
    <RBox size={[0.06, 0.4, 0.05]} r={0.02} position={[5.6, 7.75, -7.6]} color="#222" finish="satin" shadow={false} />
    {/* teacher desk */}
    <group position={[4.2, 0, -5.2]}>
      <RBox size={[3.2, 0.25, 1.6]} r={0.08} position={[0, 2.2, 0]} color="#c27a45" finish="gloss" />
      <RBox size={[3.0, 1.9, 0.12]} r={0.05} position={[0, 1.15, 0.62]} color="#a8622f" finish="gloss" />
      {[-1.4, 1.4].map((x) => (
        <RBox key={x} size={[0.2, 2.1, 1.4]} r={0.06} position={[x, 1.05, 0]} color="#a8622f" finish="gloss" />
      ))}
      <Ball r={0.32} position={[1.0, 2.62, 0.1]} color="#ff6b6b" finish="gloss" />
      <Cyl rt={0.03} h={0.2} position={[1.0, 2.98, 0.1]} color="#7a4a2a" finish="satin" />
    </group>
    {desks
      ? [-4.6, 0, 4.6].flatMap((x) =>
          [-1.2, 2.6].map((z) => (
            <group key={`${x}${z}`} position={[x, 0, z]}>
              <RBox size={[2.4, 0.2, 1.5]} r={0.07} position={[0, 2.0, 0]} color="#f3c48c" finish="gloss" />
              {[-1, 1].flatMap((sx) => [-1, 1].map((sz) => <Cyl key={`${sx}${sz}`} rt={0.07} h={2.0} position={[sx * 1.0, 1.0, sz * 0.6]} color="#7a86a8" finish="gloss" />))}
            </group>
          )),
        )
      : null}
  </group>
);

/** Milo's room at night: a desk, a lamp, a bed, a moon in the window. */
export const Bedroom: React.FC = () => (
  <group>
    <RBox size={[20, 0.4, 20]} r={0.1} position={[0, -0.2, 0]} color="#5a4a8a" finish="satin" />
    <RBox size={[20, 10, 0.4]} r={0.1} position={[0, 5, -6]} color="#3d4c94" finish="satin" />
    <RBox size={[0.4, 10, 20]} r={0.1} position={[-7, 5, 0]} color="#34428a" finish="satin" />
    {/* window + moon */}
    <group position={[-2.6, 5.6, -5.75]}>
      <RBox size={[3.4, 3.4, 0.2]} r={0.12} color="#e9e4ff" finish="satin" />
      <RBox size={[3.0, 3.0, 0.24]} r={0.08} color="#1b1f4d" finish="satin" shadow={false} />
      <Ball r={0.55} position={[0.6, 0.6, 0.2]} color="#fff3b8" finish="glow" shadow={false} />
      {[[-0.9, 0.8], [-0.5, -0.7], [0.9, -0.5], [-1.1, -0.1]].map(([x, y], i) => (
        <Ball key={i} r={0.05} position={[x, y, 0.2]} color="#ffffff" finish="glow" shadow={false} />
      ))}
    </group>
    {/* poster */}
    <RBox size={[1.8, 2.4, 0.1]} r={0.06} position={[3.6, 6.0, -5.75]} color="#ff9fc3" finish="satin" />
    <RBox size={[1.2, 0.3, 0.12]} r={0.05} position={[3.6, 6.6, -5.7]} color="#ffffff" finish="satin" />
    {/* bed */}
    <group position={[-4.2, 0, -2.6]}>
      <RBox size={[3.2, 1.2, 5.2]} r={0.25} position={[0, 0.6, 0]} color="#7a5634" finish="gloss" />
      <RBox size={[3.1, 0.6, 5.0]} r={0.25} position={[0, 1.45, 0]} color={PALETTE.mint} finish="satin" />
      <RBox size={[2.2, 0.55, 1.1]} r={0.25} position={[0, 1.95, -1.8]} color="#ffffff" finish="satin" />
    </group>
    {/* desk */}
    <group position={[1.6, 0, -3.6]}>
      <RBox size={[4.6, 0.22, 2.0]} r={0.08} position={[0, 2.3, 0]} color="#e0a96a" finish="gloss" />
      {[-2.1, 2.1].map((x) => (
        <RBox key={x} size={[0.22, 2.3, 1.8]} r={0.06} position={[x, 1.15, 0]} color="#c78f52" finish="gloss" />
      ))}
      {/* lamp */}
      <group position={[1.6, 2.41, -0.4]}>
        <Cyl rt={0.35} h={0.12} position={[0, 0.06, 0]} color="#ff7aa8" finish="gloss" />
        <Cyl rt={0.06} h={1.1} position={[0, 0.6, 0]} color="#ff7aa8" finish="gloss" />
        <Cyl rt={0.2} rb={0.45} h={0.5} position={[0, 1.25, 0.05]} color="#ffe39a" finish="glow" />
        <pointLight color="#ffc978" intensity={14} distance={12} decay={1.6} position={[0, 1.0, 0.3]} />
      </group>
    </group>
  </group>
);

/** Brick walls for the dusk alley behind Milo. */
export const Alley: React.FC<{position?: V3}> = ({position = [0, 0, 0]}) => (
  <group position={position}>
    {[-1, 1].map((side) => (
      <group key={side} position={[side * 3.4, 0, -6]}>
        <RBox size={[2.6, 9, 14]} r={0.15} position={[0, 4.5, 0]} color="#7a4a5a" finish="satin" />
        {Array.from({length: 7}).flatMap((_, row) =>
          [0, 1, 2].map((col) => (
            <RBox
              key={`${row}${col}`}
              size={[0.1, 0.5, 1.6]}
              r={0.04}
              position={[-side * 1.32, 0.8 + row * 1.15, -4 + col * 3 + (row % 2) * 1.4]}
              color="#5e3646"
              finish="satin"
              shadow={false}
            />
          )),
        )}
      </group>
    ))}
    <RBox size={[4.6, 9, 0.6]} r={0.1} position={[0, 4.5, -12.5]} color="#140f22" finish="matte" />
  </group>
);
