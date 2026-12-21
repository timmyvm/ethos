import React from 'react';
import * as THREE from 'three';
import {RoundedBoxGeometry} from 'three/examples/jsm/geometries/RoundedBoxGeometry.js';
import {Finish, mat} from './materials';

export type V3 = [number, number, number];

// Geometry is cached by its arguments: a town of identical windows shares one.
const geo = new Map<string, THREE.BufferGeometry>();
const cached = (key: string, make: () => THREE.BufferGeometry) => {
  const hit = geo.get(key);
  if (hit) return hit;
  const g = make();
  geo.set(key, g);
  return g;
};

export const roundBox = (w: number, h: number, d: number, r: number) =>
  cached(`rb:${w}:${h}:${d}:${r}`, () => new RoundedBoxGeometry(w, h, d, 3, Math.min(r, w / 2, h / 2, d / 2) * 0.999));
export const sphere = (seg = 32) => cached(`sp:${seg}`, () => new THREE.SphereGeometry(1, seg, Math.round(seg * 0.75)));
export const cylinder = (rt: number, rb: number, h: number, seg = 28) =>
  cached(`cy:${rt}:${rb}:${h}:${seg}`, () => new THREE.CylinderGeometry(rt, rb, h, seg));
export const torus = (r: number, tube: number, arc = Math.PI * 2) =>
  cached(`to:${r}:${tube}:${arc}`, () => new THREE.TorusGeometry(r, tube, 12, 32, arc));
export const cone = (r: number, h: number, seg = 24) => cached(`co:${r}:${h}:${seg}`, () => new THREE.ConeGeometry(r, h, seg));
// A gabled roof: a triangular prism, ridge along x.
export const prism = (w: number, h: number, d: number) =>
  cached(`pr:${w}:${h}:${d}`, () => {
    const s = new THREE.Shape();
    s.moveTo(-d / 2, 0);
    s.lineTo(d / 2, 0);
    s.lineTo(0, h);
    s.lineTo(-d / 2, 0);
    const g = new THREE.ExtrudeGeometry(s, {depth: w, bevelEnabled: true, bevelSize: 0.08, bevelThickness: 0.08, bevelSegments: 2});
    g.translate(0, 0, -w / 2);
    g.rotateY(Math.PI / 2);
    return g;
  });

type Common = {
  position?: V3;
  rotation?: V3;
  scale?: number | V3;
  color?: string;
  finish?: Finish;
  material?: THREE.Material;
  shadow?: boolean;
  visible?: boolean;
};

const meshProps = ({position, rotation, scale, shadow = true, visible = true}: Common) => ({
  position,
  rotation,
  scale,
  castShadow: shadow,
  receiveShadow: shadow,
  visible,
});

export const RBox: React.FC<Common & {size: V3; r?: number}> = (p) => {
  const [w, h, d] = p.size;
  const r = p.r ?? Math.min(w, h, d) * 0.22;
  return <mesh {...meshProps(p)} geometry={roundBox(w, h, d, r)} material={p.material ?? mat(p.color ?? '#fff', p.finish)} />;
};

export const Ball: React.FC<Common & {r?: number; seg?: number}> = (p) => {
  const r = p.r ?? 0.5;
  const s = p.scale;
  const scale: V3 = typeof s === 'number' ? [r * s, r * s, r * s] : s ? [r * s[0], r * s[1], r * s[2]] : [r, r, r];
  return <mesh {...meshProps(p)} scale={scale} geometry={sphere(p.seg ?? 32)} material={p.material ?? mat(p.color ?? '#fff', p.finish)} />;
};

export const Cyl: React.FC<Common & {rt: number; rb?: number; h: number; seg?: number}> = (p) => (
  <mesh {...meshProps(p)} geometry={cylinder(p.rt, p.rb ?? p.rt, p.h, p.seg)} material={p.material ?? mat(p.color ?? '#fff', p.finish)} />
);

export const Torus: React.FC<Common & {r: number; tube: number; arc?: number}> = (p) => (
  <mesh {...meshProps(p)} geometry={torus(p.r, p.tube, p.arc)} material={p.material ?? mat(p.color ?? '#fff', p.finish)} />
);

export const Cone: React.FC<Common & {r: number; h: number}> = (p) => (
  <mesh {...meshProps(p)} geometry={cone(p.r, p.h)} material={p.material ?? mat(p.color ?? '#fff', p.finish)} />
);

export const Roof: React.FC<Common & {w: number; h: number; d: number}> = (p) => (
  <mesh {...meshProps(p)} geometry={prism(p.w, p.h, p.d)} material={p.material ?? mat(p.color ?? '#fff', p.finish)} />
);
