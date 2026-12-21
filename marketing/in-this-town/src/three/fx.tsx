import React, {useEffect, useLayoutEffect, useMemo, useRef, useState} from 'react';
import {useDelayRender} from 'remotion';
import * as THREE from 'three';
import {PALETTE} from './materials';
import {Ball, RBox, roundBox, V3} from './prims';

// ---------------------------------------------------------------------------
// Canvas textures (words on the ribbon, confetti letters). Built once the
// Lexend face is loaded, cached by key, and the frame waits for them.

const texCache = new Map<string, Promise<THREE.CanvasTexture>>();

const makeTexture = (key: string, w: number, h: number, draw: (c: CanvasRenderingContext2D) => void) => {
  const hit = texCache.get(key);
  if (hit) return hit;
  const p = document.fonts.load('800 120px Lexend').then(() => {
    const canvas = document.createElement('canvas');
    canvas.width = w;
    canvas.height = h;
    const ctx = canvas.getContext('2d')!;
    draw(ctx);
    const tex = new THREE.CanvasTexture(canvas);
    tex.colorSpace = THREE.SRGBColorSpace;
    tex.wrapS = THREE.RepeatWrapping;
    tex.anisotropy = 4;
    return tex;
  });
  texCache.set(key, p);
  return p;
};

const useTexture = (key: string, w: number, h: number, draw: (c: CanvasRenderingContext2D) => void) => {
  const {delayRender, continueRender} = useDelayRender();
  const [tex, setTex] = useState<THREE.CanvasTexture | null>(null);
  const [handle] = useState(() => delayRender(`texture ${key}`));
  useEffect(() => {
    makeTexture(key, w, h, draw).then((t) => {
      setTex(t);
      continueRender(handle);
    });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [key]);
  return tex;
};

const drawRibbonWords = (text: string, bg: string, fg: string) => (ctx: CanvasRenderingContext2D) => {
  const {width: w, height: h} = ctx.canvas;
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, w, h);
  ctx.fillStyle = 'rgba(255,255,255,0.35)';
  ctx.fillRect(0, 6, w, 6);
  ctx.fillRect(0, h - 12, w, 6);
  ctx.font = `800 ${Math.round(h * 0.52)}px Lexend`;
  ctx.textBaseline = 'middle';
  ctx.fillStyle = fg;
  ctx.fillText(text, 24, h / 2 + 4);
};

// ---------------------------------------------------------------------------
// The run-on sentence: a flat glowing ribbon with words on it, following a
// curve. `grow` reveals it from the start, `flow` scrolls the words.

const stripGeometry = (curve: THREE.Curve<THREE.Vector3>, segments: number, width: number, repeat: number, twist = 0, roll = 0) => {
  const frames = curve.computeFrenetFrames(segments, false);
  const pos: number[] = [];
  const uv: number[] = [];
  const idx: number[] = [];
  const p = new THREE.Vector3();
  const side = new THREE.Vector3();
  for (let i = 0; i <= segments; i++) {
    const k = i / segments;
    curve.getPointAt(k, p);
    const a = roll + twist * k;
    side.copy(frames.normals[i]).multiplyScalar(Math.cos(a)).addScaledVector(frames.binormals[i], Math.sin(a));
    pos.push(p.x + side.x * width * 0.5, p.y + side.y * width * 0.5, p.z + side.z * width * 0.5);
    pos.push(p.x - side.x * width * 0.5, p.y - side.y * width * 0.5, p.z - side.z * width * 0.5);
    uv.push(k * repeat, 1, k * repeat, 0);
    if (i < segments) {
      const b = i * 2;
      idx.push(b, b + 1, b + 2, b + 1, b + 3, b + 2);
    }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  g.setIndex(idx);
  g.computeVertexNormals();
  return g;
};

export const Ribbon: React.FC<{
  points: V3[];
  width?: number;
  grow?: number; // 0..1 revealed from the start
  tail?: number; // 0..1 hidden from the start (the sentence ending)
  flow?: number; // texture scroll
  text?: string;
  color?: string;
  twist?: number;
  roll?: number;
  segments?: number;
  glow?: number;
}> = ({points, width = 0.7, grow = 1, tail = 0, flow = 0, text = 'and then... and then... and then...', color = PALETTE.ribbon, twist = 0, roll = 0, segments = 240, glow = 0.9}) => {
  const tex = useTexture(`ribbon:${text}:${color}`, 1536, 128, drawRibbonWords(text, color, '#ffffff'));
  const key = points.map((p) => p.join(',')).join(';');
  const {geom, length} = useMemo(() => {
    const curve = new THREE.CatmullRomCurve3(points.map((p) => new THREE.Vector3(...p)), false, 'centripetal');
    const len = curve.getLength();
    return {geom: stripGeometry(curve, segments, width, len / (width * 10), twist, roll), length: len};
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [key, width, twist, roll, segments]);
  const material = useMemo(() => {
    const m = new THREE.MeshStandardMaterial({
      color: '#ffffff',
      emissive: color,
      emissiveIntensity: glow,
      roughness: 0.35,
      side: THREE.DoubleSide,
    });
    return m;
  }, [color, glow]);
  useLayoutEffect(() => {
    if (tex && material.map !== tex) {
      const t = tex.clone();
      t.needsUpdate = true;
      material.map = t;
      material.emissiveMap = t;
      material.needsUpdate = true;
    }
    if (material.map) material.map.offset.x = -flow;
    const n = geom.index!.count / 6;
    const a = Math.floor(n * Math.min(tail, grow));
    const b = Math.floor(n * grow);
    geom.setDrawRange(a * 6, Math.max(0, b - a) * 6);
  });
  void length;
  if (!tex) return null;
  return <mesh geometry={geom} material={material} castShadow />;
};

// ---------------------------------------------------------------------------

/** A glossy yellow thumbs-up, about 1 unit tall. */
export const Thumb: React.FC<{position?: V3; rotation?: V3; scale?: number}> = ({position, rotation, scale = 1}) => (
  <group position={position} rotation={rotation} scale={scale}>
    <RBox size={[0.62, 0.5, 0.5]} r={0.17} color="#ffd43b" finish="gloss" />
    <RBox size={[0.2, 0.46, 0.22]} r={0.09} position={[-0.17, 0.42, 0.04]} rotation={[0, 0, 0.12]} color="#ffd43b" finish="gloss" />
    <RBox size={[0.12, 0.38, 0.4]} r={0.05} position={[0.34, -0.02, 0]} color="#ffc21a" finish="gloss" />
  </group>
);

/** Hundreds of thumbs in two draw calls, for the avalanche. */
export const ThumbSwarm: React.FC<{items: {p: V3; r: V3; s: number}[]}> = ({items}) => {
  const fist = useRef<THREE.InstancedMesh>(null);
  const thumb = useRef<THREE.InstancedMesh>(null);
  const mats = useMemo(
    () => [
      new THREE.MeshPhysicalMaterial({color: '#ffd43b', roughness: 0.34, clearcoat: 1, clearcoatRoughness: 0.12}),
      new THREE.MeshPhysicalMaterial({color: '#ffd43b', roughness: 0.34, clearcoat: 1, clearcoatRoughness: 0.12}),
    ],
    [],
  );
  const n = items.length;
  useLayoutEffect(() => {
    const m = new THREE.Matrix4();
    const off = new THREE.Matrix4();
    const q = new THREE.Quaternion();
    const e = new THREE.Euler();
    items.forEach((it, i) => {
      e.set(...it.r);
      q.setFromEuler(e);
      m.compose(new THREE.Vector3(...it.p), q, new THREE.Vector3(it.s, it.s, it.s));
      fist.current!.setMatrixAt(i, m);
      off.makeTranslation(-0.17, 0.42, 0.04);
      thumb.current!.setMatrixAt(i, m.clone().multiply(off));
    });
    fist.current!.instanceMatrix.needsUpdate = true;
    thumb.current!.instanceMatrix.needsUpdate = true;
  });
  return (
    <>
      <instancedMesh ref={fist} args={[roundBox(0.62, 0.5, 0.5, 0.17), mats[0], n]} castShadow receiveShadow />
      <instancedMesh ref={thumb} args={[roundBox(0.2, 0.46, 0.22, 0.09), mats[1], n]} castShadow receiveShadow />
    </>
  );
};

/** A stolen full stop: a little gold ball. */
export const GoldDot: React.FC<{position?: V3; s?: number}> = ({position, s = 1}) => (
  <Ball r={0.22 * s} position={position} color={PALETTE.gold} finish="gold" />
);

/** A letter tile for the confetti burst. */
export const Letter: React.FC<{ch: string; position?: V3; rotation?: V3; scale?: number; color?: string}> = ({ch, position, rotation, scale = 1, color = '#ffd43b'}) => {
  const tex = useTexture(`letter:${ch}:${color}`, 128, 128, (ctx) => {
    ctx.clearRect(0, 0, 128, 128);
    ctx.fillStyle = color;
    ctx.beginPath();
    ctx.roundRect(4, 4, 120, 120, 26);
    ctx.fill();
    ctx.fillStyle = '#1d1b2e';
    ctx.font = '800 88px Lexend';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(ch, 64, 70);
  });
  const material = useMemo(() => (tex ? new THREE.MeshStandardMaterial({map: tex, transparent: true, side: THREE.DoubleSide, roughness: 0.4}) : null), [tex]);
  if (!material) return null;
  return (
    <mesh position={position} rotation={rotation} scale={scale} material={material}>
      <planeGeometry args={[0.7, 0.7]} />
    </mesh>
  );
};

/** The town's stolen full stops, in a sack. */
export const Sack: React.FC<{position?: V3; s?: number}> = ({position, s = 1}) => (
  <group position={position} scale={s}>
    <Ball r={1} scale={[0.75, 0.85, 0.7]} color="#8a6a4a" finish="satin" />
    <RBox size={[0.5, 0.18, 0.5]} r={0.08} position={[0, 0.78, 0]} color={PALETTE.gold} finish="gold" />
    <Ball r={0.3} position={[0, 1.0, 0]} color="#8a6a4a" finish="satin" />
  </group>
);

/** A phone on a little stand, screen glowing. */
export const Phone: React.FC<{position?: V3; rotation?: V3; bars?: number[]}> = ({position, rotation, bars = []}) => (
  <group position={position} rotation={rotation}>
    <RBox size={[0.9, 1.7, 0.1]} r={0.05} color="#1b1b26" finish="gloss" />
    <RBox size={[0.78, 1.52, 0.04]} r={0.03} position={[0, 0, 0.04]} color="#173a33" finish="satin" shadow={false} />
    {bars.map((h, i) => (
      <RBox key={i} size={[0.07, 0.05 + h * 0.5, 0.02]} r={0.02} position={[-0.28 + i * 0.08, 0, 0.07]} color={PALETTE.mint} finish="glow" shadow={false} />
    ))}
    <RBox size={[0.5, 0.06, 0.5]} r={0.02} position={[0, -0.88, 0.16]} color="#444a66" finish="gloss" />
  </group>
);
