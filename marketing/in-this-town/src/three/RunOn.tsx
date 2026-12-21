import React from 'react';
import {PALETTE} from './materials';
import {Brows, Eye, Face, MouthShape} from './Person';
import {Ball, Cyl, RBox, Torus, V3} from './prims';

// Lord Run-On: tall and lanky, about 7.2 units to the hat's top. Lavender
// skin, plum suit, a top hat with a gold band, a curly moustache and a cape.

export type RunOnPose = {
  armL?: number;
  armR?: number;
  armLz?: number;
  armRz?: number;
  head?: number;
  tilt?: number;
  lean?: number;
  cape?: number; // 0 = hanging, 1 = flared out behind
};

const LEG = 2.5;
const TORSO = 2.0;
const HEAD = {w: 1.12, h: 1.3, d: 1.0};

export const RUNON = {height: 7.2, headY: LEG + TORSO + HEAD.h / 2 + 0.05, mouthY: LEG + TORSO + HEAD.h / 2 + 0.05 - 0.3};

export const RunOn: React.FC<{position?: V3; rotation?: number; scale?: number; pose?: RunOnPose; face?: Face; children?: React.ReactNode}> = ({
  position = [0, 0, 0],
  rotation = 0,
  scale = 1,
  pose = {},
  face = {},
  children,
}) => {
  const flare = pose.cape ?? 0.3;
  const leg = (side: -1 | 1) => (
    <group position={[side * 0.32, LEG, 0]}>
      <RBox size={[0.46, LEG - 0.2, 0.5]} r={0.12} position={[0, -(LEG - 0.2) / 2, 0]} color={PALETTE.plumDark} finish="satin" />
      <RBox size={[0.56, 0.3, 0.92]} r={0.12} position={[0, -LEG + 0.15, 0.14]} color="#16101f" finish="gloss" />
    </group>
  );
  const arm = (side: -1 | 1, ang: number, spread: number, hand?: React.ReactNode) => (
    <group position={[side * 0.86, LEG + TORSO - 0.12, 0]} rotation={[-ang, 0, side * spread]}>
      <RBox size={[0.4, 1.7, 0.44]} r={0.12} position={[0, -0.8, 0]} color={PALETTE.plum} finish="satin" />
      <RBox size={[0.46, 0.14, 0.5]} r={0.05} position={[0, -1.6, 0]} color={PALETTE.gold} finish="gold" />
      <RBox size={[0.44, 0.44, 0.44]} r={0.16} position={[0, -1.9, 0]} color="#ffffff" finish="satin" />
      <group position={[0, -2.05, 0]}>{hand}</group>
    </group>
  );
  const fz = HEAD.d / 2;
  return (
    <group position={position} rotation={[0, rotation, 0]} scale={scale}>
      {leg(-1)}
      {leg(1)}
      <group position={[0, LEG, 0]} rotation={[pose.lean ?? 0, 0, 0]}>
        <group position={[0, -LEG, 0]}>
          {/* cape: two hinged panels so it can billow */}
          <group position={[0, LEG + TORSO - 0.05, -0.38]} rotation={[0.08 + flare * 0.55, 0, 0]}>
            <RBox size={[2.1, 2.2, 0.1]} r={0.05} position={[0, -1.1, 0]} color={PALETTE.plumDark} finish="satin" />
            <RBox size={[2.12, 0.14, 0.12]} r={0.05} position={[0, -2.15, 0]} color={PALETTE.gold} finish="gold" />
            <group position={[0, -2.2, 0]} rotation={[flare * 0.5, 0, 0]}>
              <RBox size={[2.3, 1.9, 0.1]} r={0.05} position={[0, -0.95, 0]} color={PALETTE.plumDark} finish="satin" />
              <RBox size={[2.32, 0.14, 0.12]} r={0.05} position={[0, -1.88, 0]} color={PALETTE.gold} finish="gold" />
            </group>
          </group>
          <RBox size={[1.36, TORSO, 0.72]} r={0.18} position={[0, LEG + TORSO / 2, 0]} color={PALETTE.plum} finish="satin" />
          {/* waistcoat, lapels, buttons */}
          <RBox size={[0.5, TORSO - 0.3, 0.06]} r={0.04} position={[0, LEG + TORSO / 2 + 0.05, 0.37]} color={PALETTE.lavender} finish="satin" />
          <RBox size={[0.18, 1.0, 0.06]} r={0.04} position={[-0.34, LEG + TORSO - 0.55, 0.39]} rotation={[0, 0, 0.3]} color={PALETTE.gold} finish="gold" />
          <RBox size={[0.18, 1.0, 0.06]} r={0.04} position={[0.34, LEG + TORSO - 0.55, 0.39]} rotation={[0, 0, -0.3]} color={PALETTE.gold} finish="gold" />
          {[0.35, 0.8, 1.25].map((y) => (
            <Ball key={y} r={0.06} position={[0, LEG + y, 0.41]} color={PALETTE.gold} finish="gold" shadow={false} />
          ))}
          {/* high collar */}
          <RBox size={[0.5, 0.9, 0.1]} r={0.04} position={[-0.62, LEG + TORSO + 0.25, -0.15]} rotation={[0, 0.5, 0.2]} color={PALETTE.plumDark} finish="satin" />
          <RBox size={[0.5, 0.9, 0.1]} r={0.04} position={[0.62, LEG + TORSO + 0.25, -0.15]} rotation={[0, -0.5, -0.2]} color={PALETTE.plumDark} finish="satin" />
          {arm(-1, pose.armL ?? 0, pose.armLz ?? 0.08)}
          {arm(1, pose.armR ?? 0, pose.armRz ?? 0.08, children)}
          <group position={[0, LEG + TORSO, 0]} rotation={[0, pose.head ?? 0, pose.tilt ?? 0]}>
            <group position={[0, HEAD.h / 2 + 0.05, 0]}>
              <RBox size={[HEAD.w, HEAD.h, HEAD.d]} r={0.28} color={PALETTE.lavender} finish="skin" />
              <Eye x={-0.24} face={{eyes: 'squint', ...face}} z={fz} y={0.14} />
              <Eye x={0.24} face={{eyes: 'squint', ...face}} z={fz} y={0.14} />
              <Brows kind={face.brows ?? 'angry'} z={fz} y0={0.04} />
              <MouthShape mouth={face.mouth ?? 'grin'} open={face.open ?? 0} z={fz} y={-0.36} />
              {/* curly moustache */}
              <group position={[0, -0.18, fz + 0.04]}>
                <RBox size={[0.5, 0.11, 0.08]} r={0.05} color="#2a1640" finish="gloss" shadow={false} />
                <Torus r={0.08} tube={0.035} arc={Math.PI * 1.25} position={[-0.3, 0.05, 0]} rotation={[0, 0, Math.PI * 1.05]} color="#2a1640" finish="gloss" shadow={false} />
                <Torus r={0.08} tube={0.035} arc={Math.PI * 1.25} position={[0.3, 0.05, 0]} rotation={[0, Math.PI, Math.PI * 1.05]} color="#2a1640" finish="gloss" shadow={false} />
              </group>
              {/* top hat */}
              <group position={[0, HEAD.h / 2, 0]} rotation={[0, 0, -0.08]}>
                <Cyl rt={0.86} h={0.08} position={[0, 0.04, 0]} color="#1c1028" finish="gloss" />
                <Cyl rt={0.52} rb={0.5} h={1.25} position={[0, 0.66, 0]} color="#1c1028" finish="gloss" />
                <Cyl rt={0.515} h={0.2} position={[0, 0.2, 0]} color={PALETTE.gold} finish="gold" />
              </group>
            </group>
          </group>
        </group>
      </group>
    </group>
  );
};
