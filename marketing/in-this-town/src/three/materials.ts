import * as THREE from 'three';

// Every surface in the show is one of a few toy finishes. Materials are
// cached by finish + colour, so a scene with forty blocks shares a handful
// of materials (and SwiftShader compiles a handful of programs).
export type Finish = 'gloss' | 'satin' | 'matte' | 'skin' | 'gold' | 'glow' | 'flat';

const cache = new Map<string, THREE.Material>();

export const mat = (color: string, finish: Finish = 'gloss'): THREE.Material => {
  const key = `${finish}:${color}`;
  const hit = cache.get(key);
  if (hit) return hit;
  let m: THREE.Material;
  switch (finish) {
    case 'gloss':
      m = new THREE.MeshPhysicalMaterial({color, roughness: 0.34, clearcoat: 1, clearcoatRoughness: 0.12});
      break;
    case 'satin':
      m = new THREE.MeshPhysicalMaterial({color, roughness: 0.55, clearcoat: 0.35, clearcoatRoughness: 0.4});
      break;
    case 'matte':
      m = new THREE.MeshStandardMaterial({color, roughness: 0.9});
      break;
    case 'skin':
      m = new THREE.MeshPhysicalMaterial({color, roughness: 0.42, clearcoat: 0.55, clearcoatRoughness: 0.25});
      break;
    case 'gold':
      m = new THREE.MeshPhysicalMaterial({
        color,
        metalness: 0.75,
        roughness: 0.22,
        clearcoat: 1,
        emissive: color,
        emissiveIntensity: 0.18,
      });
      break;
    case 'glow':
      m = new THREE.MeshStandardMaterial({color, emissive: color, emissiveIntensity: 1.6, roughness: 0.4});
      break;
    case 'flat':
      m = new THREE.MeshBasicMaterial({color, toneMapped: false});
      break;
  }
  cache.set(key, m);
  return m;
};

// A one-off material for anything that fades (the invisible teacher).
export const fadeMat = (color: string, opacity: number, finish: 'gloss' | 'skin' = 'gloss') =>
  new THREE.MeshPhysicalMaterial({
    color,
    roughness: finish === 'skin' ? 0.42 : 0.34,
    clearcoat: 1,
    transparent: true,
    opacity,
    depthWrite: opacity > 0.98,
  });

export const PALETTE = {
  ink: '#1d1b2e',
  white: '#fbfbff',
  // Milo
  miloSkin: '#9a6440',
  miloHair: '#2a1d17',
  mint: '#5fd6b0',
  mintDark: '#3fb592',
  navy: '#2c3a66',
  // Dot
  dot: '#141420',
  bow: '#ffd43b',
  cheek: '#ff8fb1',
  // Lord Run-On
  lavender: '#b9a3e8',
  plum: '#4b2a7a',
  plumDark: '#2e1850',
  gold: '#f5b821',
  ribbon: '#b55cff',
  // Town
  grass: '#7fd36b',
  road: '#5b6270',
  pavement: '#d9dce6',
};
