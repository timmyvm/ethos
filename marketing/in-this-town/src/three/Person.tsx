import React from 'react';
import {PALETTE} from './materials';
import {Ball, Cone, Cyl, RBox, Torus, V3} from './prims';

// A blocky toy person, about 4.4 units tall, feet at y = 0, facing +z.
// Everything that moves is a prop, so scenes stay pure functions of time.

export type Look = {
  skin: string;
  shirt: string;
  pants: string;
  shoes: string;
  sole?: string;
  hair?: 'messy' | 'bun' | 'cap' | 'bald' | 'bob' | 'spiky' | 'part';
  hairColor?: string;
  capColor?: string;
  hood?: boolean;
  pocket?: string;
  stripes?: string;
  glasses?: boolean;
  moustache?: string;
  collar?: string;
};

export type Pose = {
  armL?: number; // forward raise, radians (+ = forward / up)
  armR?: number;
  armLz?: number; // outward spread, radians
  armRz?: number;
  legL?: number;
  legR?: number;
  head?: number; // turn
  tilt?: number; // side tilt
  nod?: number; // + = chin down
  lean?: number; // + = forward
};

export type Mouth = 'smile' | 'grin' | 'open' | 'o' | 'flat' | 'frown' | 'shut';
export type Face = {
  mouth?: Mouth;
  open?: number; // lip flap 0..1; above 0 shows the open mouth
  blink?: number; // 1 = shut
  brows?: 'none' | 'up' | 'determined' | 'worried' | 'angry';
  look?: [number, number];
  eyes?: 'normal' | 'wide' | 'squint';
};

export type PersonProps = {
  look: Look;
  pose?: Pose;
  face?: Face;
  position?: V3;
  rotation?: number;
  scale?: number;
  squash?: number;
  children?: React.ReactNode; // attached to the right hand
  headChildren?: React.ReactNode;
};

export const MILO: Look = {
  skin: PALETTE.miloSkin,
  shirt: PALETTE.mint,
  pants: PALETTE.navy,
  shoes: PALETTE.white,
  sole: PALETTE.mintDark,
  hair: 'messy',
  hairColor: PALETTE.miloHair,
  hood: true,
  pocket: PALETTE.mintDark,
};

const LEG_H = 1.5;
const TORSO_H = 1.5;
const HEAD = {w: 1.25, h: 1.15, d: 1.12};
const FACE_Z = HEAD.d / 2;

export const MouthShape: React.FC<{mouth: Mouth; open: number; z?: number; y?: number}> = ({mouth, open, z: fz = FACE_Z, y = -0.25}) => {
  const z = fz + 0.005;
  const dark = '#3a1420';
  if (open > 0.02 || mouth === 'open') {
    const k = mouth === 'open' ? Math.max(open, 0.7) : open;
    return (
      <group position={[0, y, z]}>
        <Ball r={1} scale={[0.15, 0.04 + 0.12 * k, 0.03]} color={dark} finish="satin" shadow={false} />
        <Ball r={1} position={[0, -0.03 * k, 0.012]} scale={[0.08, 0.025 * k, 0.02]} color="#ff7a93" finish="satin" shadow={false} />
      </group>
    );
  }
  switch (mouth) {
    case 'smile':
      return <Torus r={0.15} tube={0.032} arc={Math.PI} position={[0, y + 0.05, z]} rotation={[0, 0, Math.PI]} color={dark} finish="satin" shadow={false} />;
    case 'frown':
      return <Torus r={0.13} tube={0.032} arc={Math.PI} position={[0, y - 0.07, z]} color={dark} finish="satin" shadow={false} />;
    case 'grin':
      return (
        <group position={[0, y + 0.01, z]}>
          <Ball r={1} scale={[0.2, 0.12, 0.03]} position={[0, -0.03, 0]} color={dark} finish="satin" shadow={false} />
          <RBox size={[0.3, 0.06, 0.02]} r={0.01} position={[0, 0.045, 0.018]} color="#ffffff" finish="satin" shadow={false} />
        </group>
      );
    case 'o':
      return <Ball r={1} scale={[0.07, 0.09, 0.03]} position={[0, y - 0.02, z]} color={dark} finish="satin" shadow={false} />;
    case 'flat':
    case 'shut':
      return <RBox size={[mouth === 'shut' ? 0.18 : 0.26, 0.045, 0.03]} r={0.02} position={[0, y, z]} color={dark} finish="satin" shadow={false} />;
  }
};

export const Eye: React.FC<{x: number; face: Face; z?: number; y?: number}> = ({x, face, z = FACE_Z, y = 0.08}) => {
  const b = face.blink ?? 0;
  const wide = face.eyes === 'wide' ? 1.3 : 1;
  const squint = face.eyes === 'squint' ? 0.45 : 1;
  const sy = 0.13 * wide * squint * Math.max(0.08, 1 - b);
  const [lx, ly] = face.look ?? [0, 0];
  return (
    <group position={[x + lx * 0.05, y + ly * 0.04, z + 0.01]}>
      <Ball r={1} scale={[0.085 * wide, sy, 0.04]} color="#111018" finish="gloss" shadow={false} />
      {b < 0.5 ? <Ball r={0.032 * wide} position={[0.03, 0.05 * wide * squint, 0.03]} color="#ffffff" finish="flat" shadow={false} /> : null}
    </group>
  );
};

export const Brows: React.FC<{kind: Face['brows']; z?: number; y0?: number}> = ({kind, z = FACE_Z, y0 = 0}) => {
  if (!kind || kind === 'none') return null;
  const tilt = kind === 'determined' || kind === 'angry' ? (kind === 'angry' ? 0.5 : 0.32) : kind === 'worried' ? -0.35 : 0;
  const y = y0 + (kind === 'up' ? 0.36 : 0.3);
  return (
    <>
      <RBox size={[0.24, 0.055, 0.04]} r={0.02} position={[-0.24, y, z + 0.01]} rotation={[0, 0, -tilt]} color="#1d1414" finish="satin" shadow={false} />
      <RBox size={[0.24, 0.055, 0.04]} r={0.02} position={[0.24, y, z + 0.01]} rotation={[0, 0, tilt]} color="#1d1414" finish="satin" shadow={false} />
    </>
  );
};

const Hair: React.FC<{look: Look}> = ({look}) => {
  const c = look.hairColor ?? '#2a1d17';
  const top = HEAD.h / 2;
  switch (look.hair) {
    case 'messy':
      return (
        <group>
          <RBox size={[1.34, 0.34, 1.22]} r={0.14} position={[0, top + 0.06, -0.02]} color={c} finish="satin" />
          <RBox size={[1.34, 0.8, 0.3]} r={0.12} position={[0, top - 0.3, -0.46]} color={c} finish="satin" />
          <RBox size={[0.42, 0.26, 0.3]} r={0.1} position={[-0.32, top - 0.02, 0.47]} rotation={[0.2, 0, 0.25]} color={c} finish="satin" />
          <RBox size={[0.46, 0.24, 0.3]} r={0.1} position={[0.16, top - 0.04, 0.5]} rotation={[0.25, 0, -0.15]} color={c} finish="satin" />
          <RBox size={[0.3, 0.3, 0.3]} r={0.1} position={[0.32, top + 0.24, 0.12]} rotation={[0.3, 0.4, -0.5]} color={c} finish="satin" />
          <RBox size={[0.28, 0.32, 0.28]} r={0.1} position={[-0.18, top + 0.26, -0.18]} rotation={[-0.3, 0.2, 0.45]} color={c} finish="satin" />
          <RBox size={[0.24, 0.28, 0.24]} r={0.09} position={[0.05, top + 0.28, 0.32]} rotation={[0.6, 0, 0.1]} color={c} finish="satin" />
        </group>
      );
    case 'bun':
      return (
        <group>
          <RBox size={[1.32, 0.3, 1.2]} r={0.14} position={[0, top + 0.04, -0.02]} color={c} finish="satin" />
          <RBox size={[1.32, 0.7, 0.28]} r={0.12} position={[0, top - 0.26, -0.46]} color={c} finish="satin" />
          <Ball r={0.33} position={[0, top + 0.32, -0.2]} color={c} finish="satin" />
        </group>
      );
    case 'bob':
      return (
        <group>
          <RBox size={[1.36, 0.32, 1.24]} r={0.14} position={[0, top + 0.05, -0.02]} color={c} finish="satin" />
          <RBox size={[0.2, 0.9, 1.1]} r={0.08} position={[-0.68, top - 0.36, -0.04]} color={c} finish="satin" />
          <RBox size={[0.2, 0.9, 1.1]} r={0.08} position={[0.68, top - 0.36, -0.04]} color={c} finish="satin" />
          <RBox size={[1.36, 0.95, 0.24]} r={0.1} position={[0, top - 0.38, -0.5]} color={c} finish="satin" />
          <RBox size={[1.1, 0.2, 0.2]} r={0.08} position={[0, top - 0.06, 0.52]} color={c} finish="satin" />
        </group>
      );
    case 'spiky':
      return (
        <group>
          <RBox size={[1.32, 0.28, 1.2]} r={0.12} position={[0, top + 0.03, -0.02]} color={c} finish="satin" />
          {[-0.4, -0.13, 0.14, 0.4].map((x, i) => (
            <Cone key={i} r={0.2} h={0.42} position={[x, top + 0.34, 0.1 - i * 0.05]} rotation={[0.3, 0, -x * 0.6]} color={c} finish="satin" />
          ))}
        </group>
      );
    case 'part':
      return (
        <group>
          <RBox size={[1.34, 0.3, 1.22]} r={0.14} position={[0, top + 0.04, -0.02]} color={c} finish="satin" />
          <RBox size={[0.7, 0.22, 0.3]} r={0.1} position={[0.28, top - 0.02, 0.48]} rotation={[0.15, 0, -0.12]} color={c} finish="satin" />
          <RBox size={[1.34, 0.6, 0.28]} r={0.12} position={[0, top - 0.24, -0.46]} color={c} finish="satin" />
        </group>
      );
    case 'cap': {
      const cc = look.capColor ?? '#3b6cff';
      return (
        <group>
          <RBox size={[1.36, 0.42, 1.24]} r={0.18} position={[0, top + 0.08, -0.02]} color={cc} finish="gloss" />
          <RBox size={[0.86, 0.07, 0.5]} r={0.03} position={[0, top - 0.02, -0.78]} color={cc} finish="gloss" />
          <Ball r={0.07} position={[0, top + 0.3, 0]} color={cc} finish="gloss" />
        </group>
      );
    }
    default:
      return null;
  }
};

export const Person: React.FC<PersonProps> = ({look, pose = {}, face = {}, position = [0, 0, 0], rotation = 0, scale = 1, squash = 0, children, headChildren}) => {
  const sleeve = look.shirt;
  const sy = 1 + squash;
  const sxz = 1 - squash * 0.5;
  const leg = (side: -1 | 1, ang: number) => (
    <group position={[side * 0.38, LEG_H, 0]} rotation={[-ang, 0, 0]}>
      <RBox size={[0.72, LEG_H - 0.2, 0.74]} r={0.14} position={[0, -(LEG_H - 0.2) / 2, 0]} color={look.pants} finish="satin" />
      {look.stripes ? <RBox size={[0.06, LEG_H - 0.3, 0.2]} r={0.02} position={[side * 0.37, -(LEG_H - 0.2) / 2, 0]} color={look.stripes} finish="satin" /> : null}
      <RBox size={[0.78, 0.34, 0.98]} r={0.13} position={[0, -LEG_H + 0.17, 0.1]} color={look.shoes} finish="gloss" />
      {look.sole ? <RBox size={[0.8, 0.09, 1.0]} r={0.04} position={[0, -LEG_H + 0.045, 0.1]} color={look.sole} finish="gloss" /> : null}
    </group>
  );
  const arm = (side: -1 | 1, ang: number, spread: number, hand?: React.ReactNode) => (
    <group position={[side * 1.06, 2.92, 0]} rotation={[-ang, 0, side * spread]}>
      <RBox size={[0.58, 1.12, 0.64]} r={0.14} position={[0, -0.5, 0]} color={sleeve} finish="satin" />
      {look.stripes ? <RBox size={[0.06, 1.0, 0.2]} r={0.02} position={[side * 0.29, -0.5, 0]} color={look.stripes} finish="satin" /> : null}
      <RBox size={[0.5, 0.42, 0.56]} r={0.14} position={[0, -1.22, 0]} color={look.skin} finish="skin" />
      <group position={[0, -1.36, 0]}>{hand}</group>
    </group>
  );
  return (
    <group position={position} rotation={[0, rotation, 0]} scale={[scale * sxz, scale * sy, scale * sxz]}>
      {leg(-1, pose.legL ?? 0)}
      {leg(1, pose.legR ?? 0)}
      <group position={[0, LEG_H, 0]} rotation={[pose.lean ?? 0, 0, 0]}>
        <group position={[0, -LEG_H, 0]}>
          <RBox size={[1.52, TORSO_H + 0.06, 0.84]} r={0.2} position={[0, LEG_H + TORSO_H / 2, 0]} color={look.shirt} finish="satin" />
          {look.pocket ? <RBox size={[0.92, 0.42, 0.08]} r={0.04} position={[0, LEG_H + 0.42, 0.42]} color={look.pocket} finish="satin" /> : null}
          {look.collar ? <RBox size={[0.7, 0.16, 0.1]} r={0.04} position={[0, LEG_H + TORSO_H - 0.06, 0.42]} color={look.collar} finish="satin" /> : null}
          {look.hood ? (
            <>
              <RBox size={[1.3, 0.5, 0.5]} r={0.2} position={[0, LEG_H + TORSO_H + 0.02, -0.38]} color={look.pocket ?? look.shirt} finish="satin" />
              <Cyl rt={0.03} h={0.46} position={[-0.2, LEG_H + TORSO_H - 0.24, 0.43]} color="#ffffff" finish="satin" />
              <Cyl rt={0.03} h={0.46} position={[0.2, LEG_H + TORSO_H - 0.24, 0.43]} color="#ffffff" finish="satin" />
            </>
          ) : null}
          {arm(-1, pose.armL ?? 0, pose.armLz ?? 0.06)}
          {arm(1, pose.armR ?? 0, pose.armRz ?? 0.06, children)}
          <group position={[0, LEG_H + TORSO_H, 0]} rotation={[pose.nod ?? 0, pose.head ?? 0, pose.tilt ?? 0]}>
            <group position={[0, HEAD.h / 2 + 0.04, 0]}>
              <RBox size={[HEAD.w, HEAD.h, HEAD.d]} r={0.3} color={look.skin} finish="skin" />
              <Hair look={look} />
              <Eye x={-0.24} face={face} />
              <Eye x={0.24} face={face} />
              <Brows kind={face.brows} />
              <MouthShape mouth={face.mouth ?? 'smile'} open={face.open ?? 0} />
              {look.glasses ? (
                <group position={[0, 0.08, FACE_Z + 0.06]}>
                  <Torus r={0.15} tube={0.025} position={[-0.24, 0, 0]} color="#2a2a33" finish="gloss" shadow={false} />
                  <Torus r={0.15} tube={0.025} position={[0.24, 0, 0]} color="#2a2a33" finish="gloss" shadow={false} />
                  <RBox size={[0.18, 0.04, 0.03]} r={0.015} color="#2a2a33" finish="gloss" shadow={false} />
                </group>
              ) : null}
              {look.moustache ? <RBox size={[0.42, 0.1, 0.06]} r={0.04} position={[0, -0.12, FACE_Z + 0.02]} color={look.moustache} finish="satin" shadow={false} /> : null}
              {headChildren}
            </group>
          </group>
        </group>
      </group>
    </group>
  );
};

// Re-exported for scenes that need a world-space hand or head position.
export const PERSON = {LEG_H, TORSO_H, HEAD, headY: LEG_H + TORSO_H + HEAD.h / 2 + 0.04, shoulderY: 2.92, height: 4.4};
