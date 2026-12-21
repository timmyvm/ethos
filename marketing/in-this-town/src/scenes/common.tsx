import React from 'react';
import {useCurrentFrame} from 'remotion';
import * as THREE from 'three';
import {clamp, easeInOut, lerp, mix3} from '../anim';
import {V3} from '../three/prims';
import {Cam, Light, LIGHTS, LightName} from '../three/Stage';
import {FPS} from '../timeline';

export type SceneProps = {t: number};
export type SceneFC = React.FC<SceneProps>;

/** Turns a scene's local frame into seconds for the scene body. */
export const Clocked: React.FC<{scene: SceneFC}> = ({scene: S}) => {
  const frame = useCurrentFrame();
  return <S t={frame / FPS} />;
};

export type CamKey = {t: number; pos: V3; target: V3; fov?: number; roll?: number};

/** Camera from eased keyframes. */
export const camAt = (t: number, keys: CamKey[]): Cam => {
  if (t <= keys[0].t) return keys[0];
  for (let i = 0; i < keys.length - 1; i++) {
    const a = keys[i];
    const b = keys[i + 1];
    if (t <= b.t) {
      const k = easeInOut(clamp((t - a.t) / (b.t - a.t)));
      return {
        pos: mix3(a.pos, b.pos, k),
        target: mix3(a.target, b.target, k),
        fov: lerp(a.fov ?? 40, b.fov ?? 40, k),
        roll: lerp(a.roll ?? 0, b.roll ?? 0, k),
      };
    }
  }
  return keys[keys.length - 1];
};

const ca = new THREE.Color();
const cb = new THREE.Color();
export const mixColor = (a: string, b: string, k: number) => '#' + ca.set(a).lerp(cb.set(b), clamp(k)).getHexString();

export const mixLight = (a: LightName, b: LightName, k: number): Light => {
  const A: Light = LIGHTS[a];
  const B: Light = LIGHTS[b];
  return {
    hemi: [mixColor(A.hemi[0], B.hemi[0], k), mixColor(A.hemi[1], B.hemi[1], k), lerp(A.hemi[2], B.hemi[2], k)],
    key: [mixColor(A.key[0], B.key[0], k), lerp(A.key[1], B.key[1], k), mix3(A.key[2], B.key[2], k)],
    fill: [mixColor(A.fill[0], B.fill[0], k), lerp(A.fill[1], B.fill[1], k), mix3(A.fill[2], B.fill[2], k)],
    env: lerp(A.env, B.env, k),
  };
};

export const SKY = {
  day: ['#63bdff', '#e3f5ff'] as [string, string],
  purple: ['#3b1d6e', '#c77dff'] as [string, string],
  sunset: ['#ff8a5c', '#ffd9a0'] as [string, string],
  dusk: ['#1f1a45', '#7a5aa8'] as [string, string],
  night: ['#0d1030', '#2a2f6a'] as [string, string],
};

export const mixSky = (a: [string, string], b: [string, string], k: number): [string, string] => [mixColor(a[0], b[0], k), mixColor(a[1], b[1], k)];

const proj = new THREE.PerspectiveCamera(40, 1080 / 1920, 0.1, 400);
const pv = new THREE.Vector3();
/** Where a world point lands on screen (1080x1920 px) for a camera. */
export const toScreen = (cam: {pos: V3; target: V3; fov?: number; roll?: number}, p: V3): [number, number] => {
  proj.fov = cam.fov ?? 40;
  proj.position.set(...cam.pos);
  proj.up.set(0, 1, 0);
  proj.lookAt(...cam.target);
  if (cam.roll) proj.rotateZ(cam.roll);
  proj.updateProjectionMatrix();
  proj.updateMatrixWorld();
  pv.set(...p).project(proj);
  return [(pv.x * 0.5 + 0.5) * 1080, (1 - (pv.y * 0.5 + 0.5)) * 1920];
};
