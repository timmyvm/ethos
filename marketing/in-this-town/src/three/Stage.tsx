import {useThree} from '@react-three/fiber';
import {ThreeCanvas} from '@remotion/three';
import React, {useLayoutEffect, useMemo} from 'react';
import {AbsoluteFill} from 'remotion';
import * as THREE from 'three';
import {RoomEnvironment} from 'three/examples/jsm/environments/RoomEnvironment.js';
import {H, W} from '../timeline';
import {V3} from './prims';

export type Cam = {pos: V3; target: V3; fov?: number; roll?: number};

export type Light = {
  hemi: [string, string, number];
  key: [string, number, V3];
  fill: [string, number, V3];
  env: number;
};

export const LIGHTS = {
  day: {hemi: ['#e4f3ff', '#a7d98a', 1.5], key: ['#fff0d6', 2.7, [6, 12, 9]], fill: ['#bcd8ff', 0.7, [-9, 5, 7]], env: 0.55},
  room: {hemi: ['#fff8ee', '#d8c4a6', 1.5], key: ['#fff3df', 2.2, [5, 11, 8]], fill: ['#d6e6ff', 0.6, [-8, 5, 7]], env: 0.6},
  purple: {hemi: ['#d2b3ff', '#4a3478', 1.2], key: ['#efd9ff', 2.0, [6, 12, 9]], fill: ['#ff8ad8', 0.7, [-9, 5, 7]], env: 0.45},
  sunset: {hemi: ['#ffd9bd', '#8f78c0', 1.25], key: ['#ffb36e', 2.8, [-9, 7, 8]], fill: ['#b9a2ff', 0.8, [9, 4, 6]], env: 0.5},
  night: {hemi: ['#7d8ed6', '#2c2648', 0.7], key: ['#a9bbff', 0.9, [-6, 10, 6]], fill: ['#ffcf8a', 0.3, [8, 4, 6]], env: 0.3},
  dusk: {hemi: ['#9a8be0', '#2b2447', 0.8], key: ['#ffb08a', 1.4, [-10, 5, 6]], fill: ['#7385ff', 0.6, [9, 4, 6]], env: 0.35},
  dark: {hemi: ['#3a3360', '#0b0a14', 0.25], key: ['#7f72c8', 0.35, [-6, 8, 6]], fill: ['#000000', 0, [0, 1, 0]], env: 0.12},
} satisfies Record<string, Light>;

export type LightName = keyof typeof LIGHTS;

const Setup: React.FC<{cam: Cam; light: Light}> = ({cam, light}) => {
  const {gl, scene, camera} = useThree();
  const env = useMemo(() => {
    const pmrem = new THREE.PMREMGenerator(gl);
    const tex = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
    pmrem.dispose();
    return tex;
  }, [gl]);
  useLayoutEffect(() => {
    gl.toneMapping = THREE.NeutralToneMapping;
    gl.toneMappingExposure = 1.0;
    gl.shadowMap.enabled = true;
    gl.shadowMap.type = THREE.PCFShadowMap;
    scene.environment = env;
    scene.environmentIntensity = light.env;
  }, [gl, scene, env, light.env]);
  useLayoutEffect(() => {
    const c = camera as THREE.PerspectiveCamera;
    c.fov = cam.fov ?? 40;
    c.near = 0.1;
    c.far = 400;
    c.position.set(...cam.pos);
    c.up.set(0, 1, 0);
    c.lookAt(...cam.target);
    if (cam.roll) c.rotateZ(cam.roll);
    c.updateProjectionMatrix();
  });
  return null;
};

const KeyLight: React.FC<{light: Light; center: V3; size: number}> = ({light, center, size}) => {
  const target = useMemo(() => new THREE.Object3D(), []);
  const [color, intensity, dir] = light.key;
  const len = Math.hypot(...dir);
  const pos: V3 = [center[0] + (dir[0] / len) * 40, center[1] + (dir[1] / len) * 40, center[2] + (dir[2] / len) * 40];
  return (
    <>
      <primitive object={target} position={center} />
      <directionalLight
        color={color}
        intensity={intensity}
        position={pos}
        target={target}
        castShadow
        shadow-mapSize={[2048, 2048]}
        shadow-camera-left={-size}
        shadow-camera-right={size}
        shadow-camera-top={size}
        shadow-camera-bottom={-size}
        shadow-camera-near={1}
        shadow-camera-far={100}
        shadow-bias={-0.0004}
        shadow-normalBias={0.03}
        shadow-radius={5}
      />
    </>
  );
};

export type StageProps = {
  cam: Cam;
  light?: LightName | Light;
  sky?: [string, string];
  fog?: [string, number, number];
  shadowCenter?: V3;
  shadowSize?: number;
  children: React.ReactNode;
};

/** One 3D shot: a sky gradient behind a transparent WebGL canvas. */
export const Stage: React.FC<StageProps> = ({cam, light = 'day', sky = ['#7cc8ff', '#dff3ff'], fog, shadowCenter = [0, 0, 0], shadowSize = 14, children}) => {
  const l: Light = typeof light === 'string' ? LIGHTS[light] : light;
  return (
    <AbsoluteFill style={{background: `linear-gradient(180deg, ${sky[0]} 0%, ${sky[1]} 100%)`}}>
      <ThreeCanvas width={W} height={H} dpr={1} gl={{antialias: true, alpha: true, preserveDrawingBuffer: true}} shadows>
        <Setup cam={cam} light={l} />
        {fog ? <fog attach="fog" args={fog} /> : null}
        <hemisphereLight args={[l.hemi[0], l.hemi[1], l.hemi[2]]} />
        <KeyLight light={l} center={shadowCenter} size={shadowSize} />
        {l.fill[1] > 0 ? <directionalLight color={l.fill[0]} intensity={l.fill[1]} position={l.fill[2]} /> : null}
        {children}
      </ThreeCanvas>
    </AbsoluteFill>
  );
};
