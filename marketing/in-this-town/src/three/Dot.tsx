import React from 'react';
import {PALETTE} from './materials';
import {Ball, RBox, Torus, V3} from './prims';

// Dot: a living full stop. A glossy black ball with big sparkly eyes,
// pink cheeks and a yellow bow. Radius 0.42 (Milo's head is 1.25 wide).

export type DotFace = {
  mouth?: 'smile' | 'shout' | 'o' | 'mmf' | 'flat';
  open?: number;
  blink?: number;
  eyes?: 'normal' | 'wide' | 'happy' | 'determined';
  look?: [number, number];
};

export const DOT_R = 0.42;

const DotEye: React.FC<{x: number; f: DotFace}> = ({x, f}) => {
  const z = 0.36;
  const y = 0.06;
  if (f.eyes === 'happy') {
    return <Torus r={0.085} tube={0.026} arc={Math.PI} position={[x, y - 0.02, z + 0.03]} color="#ffffff" finish="flat" shadow={false} />;
  }
  const wide = f.eyes === 'wide' ? 1.25 : 1;
  const b = f.blink ?? 0;
  const sy = Math.max(0.1, 1 - b);
  const [lx, ly] = f.look ?? [0, 0];
  return (
    <group position={[x, y, z]}>
      <Ball r={1} scale={[0.125 * wide, 0.15 * wide * sy, 0.07]} color="#ffffff" finish="gloss" shadow={false} />
      <Ball r={1} position={[lx * 0.03, ly * 0.03 - 0.01, 0.04]} scale={[0.085 * wide, 0.11 * wide * sy, 0.05]} color="#16121f" finish="gloss" shadow={false} />
      {b < 0.5 ? (
        <>
          <Ball r={0.034 * wide} position={[0.03 + lx * 0.03, 0.04 * wide, 0.09]} color="#ffffff" finish="flat" shadow={false} />
          <Ball r={0.016 * wide} position={[-0.03 + lx * 0.03, -0.035 * wide, 0.09]} color="#ffffff" finish="flat" shadow={false} />
        </>
      ) : null}
      {f.eyes === 'determined' ? (
        <RBox size={[0.2, 0.05, 0.04]} r={0.02} position={[0, 0.16, 0.06]} rotation={[0, 0, x < 0 ? -0.45 : 0.45]} color="#ffffff" finish="flat" shadow={false} />
      ) : null}
    </group>
  );
};

const DotMouth: React.FC<{f: DotFace}> = ({f}) => {
  const z = 0.395;
  const y = -0.13;
  const open = f.open ?? 0;
  if (f.mouth === 'shout' || open > 0.02) {
    const k = f.mouth === 'shout' ? Math.max(open, 0.75) : open;
    return (
      <group position={[0, y - 0.02, z - 0.01]}>
        <Ball r={1} scale={[0.1, 0.03 + 0.09 * k, 0.03]} color="#ff4f7a" finish="gloss" shadow={false} />
        <Ball r={1} position={[0, -0.02 * k, 0.01]} scale={[0.055, 0.025 * k, 0.025]} color="#ffb3c6" finish="gloss" shadow={false} />
      </group>
    );
  }
  switch (f.mouth) {
    case 'o':
      return <Ball r={1} scale={[0.045, 0.055, 0.03]} position={[0, y, z - 0.01]} color="#ff4f7a" finish="gloss" shadow={false} />;
    case 'mmf':
      return <RBox size={[0.12, 0.035, 0.03]} r={0.015} position={[0, y, z - 0.01]} color="#ff4f7a" finish="gloss" shadow={false} />;
    case 'flat':
      return <RBox size={[0.09, 0.025, 0.03]} r={0.012} position={[0, y, z - 0.01]} color="#ffffff" finish="flat" shadow={false} />;
    default:
      return <Torus r={0.05} tube={0.016} arc={Math.PI} position={[0, y + 0.02, z - 0.01]} rotation={[0, 0, Math.PI]} color="#ffffff" finish="flat" shadow={false} />;
  }
};

export const Dot: React.FC<{
  position?: V3;
  rotation?: V3;
  scale?: number;
  squash?: number; // + = tall, - = flat
  face?: DotFace;
  glow?: boolean;
}> = ({position = [0, 0, 0], rotation = [0, 0, 0], scale = 1, squash = 0, face = {}, glow}) => {
  const sy = 1 + squash;
  const sxz = 1 - squash * 0.5;
  return (
    <group position={position} rotation={rotation} scale={[scale * sxz, scale * sy, scale * sxz]}>
      <Ball r={DOT_R} seg={48} color={PALETTE.dot} finish="gloss" />
      {glow ? <pointLight color="#fff2b0" intensity={3} distance={4} /> : null}
      <DotEye x={-0.15} f={face} />
      <DotEye x={0.15} f={face} />
      <Ball r={1} position={[-0.25, -0.08, 0.31]} scale={[0.075, 0.045, 0.03]} rotation={[0, -0.6, 0]} color={PALETTE.cheek} finish="satin" shadow={false} />
      <Ball r={1} position={[0.25, -0.08, 0.31]} scale={[0.075, 0.045, 0.03]} rotation={[0, 0.6, 0]} color={PALETTE.cheek} finish="satin" shadow={false} />
      <DotMouth f={face} />
      <group position={[0.13, 0.36, 0.14]} rotation={[0.35, 0, -0.35]}>
        <Ball r={1} position={[-0.12, 0, 0]} scale={[0.13, 0.085, 0.07]} rotation={[0, 0, 0.35]} color={PALETTE.bow} finish="gloss" />
        <Ball r={1} position={[0.12, 0, 0]} scale={[0.13, 0.085, 0.07]} rotation={[0, 0, -0.35]} color={PALETTE.bow} finish="gloss" />
        <Ball r={0.055} color={PALETTE.bow} finish="gloss" />
      </group>
    </group>
  );
};
