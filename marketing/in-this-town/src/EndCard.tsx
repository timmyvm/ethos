import React from 'react';
import {AbsoluteFill, useCurrentFrame} from 'remotion';
import {blink, clamp, out, pop} from './anim';
import {FONT} from './fonts';
import {Sparkles} from './overlays';
import {Dot} from './three/Dot';
import {MILO, Person} from './three/Person';
import {Stage} from './three/Stage';
import {FPS} from './timeline';

// "Follow for Episode 2": Milo waving, Dot bouncing on his shoulder.
export const EndCard: React.FC = () => {
  const t = useCurrentFrame() / FPS;
  const wave = Math.sin(t * 9) * 0.35;
  const hop = Math.abs(Math.sin(t * 5.5)) * 0.25;
  const inn = out(t, 0, 0.5);
  const l1 = pop(t, 0.15, 0.4);
  const l2 = pop(t, 0.45, 0.5);
  const url = clamp((t - 0.9) / 0.3);
  return (
    <AbsoluteFill style={{background: 'linear-gradient(180deg, #7b4dff 0%, #b06bff 55%, #5fd6b0 100%)'}}>
      <Stage cam={{pos: [0.4, 3.2, 10.5 - inn * 1.2], target: [0.3, 2.95, 0], fov: 42}} light="day" sky={['rgba(0,0,0,0)', 'rgba(0,0,0,0)']} shadowSize={6}>
        <Person
          look={MILO}
          position={[0, -0.6, 0]}
          pose={{armR: 2.9, armRz: -0.3 + wave, armL: 0.15, nod: -0.05}}
          face={{mouth: 'grin', brows: 'up', blink: blink(t, 50)}}
        />
        <Dot position={[1.12, 2.78 + hop, 0.1]} squash={hop > 0.2 ? 0 : -0.12} face={{mouth: 'smile', eyes: 'happy'}} />
      </Stage>
      <Sparkles t={t} at={0.5} x={540} y={420} n={12} spread={460} seed={90} />
      <AbsoluteFill style={{alignItems: 'center', top: 190}}>
        <div style={{fontFamily: FONT, fontWeight: 900, fontSize: 120, lineHeight: 1, color: '#fff', WebkitTextStroke: '16px #000', paintOrder: 'stroke fill', transform: `scale(${0.5 + 0.5 * l1})`, opacity: clamp(l1 * 3)}}>
          Follow for
        </div>
        <div
          style={{
            fontFamily: FONT,
            fontWeight: 900,
            fontSize: 190,
            lineHeight: 1.05,
            marginTop: 10,
            color: '#FFD43B',
            WebkitTextStroke: '24px #000',
            paintOrder: 'stroke fill',
            transform: `rotate(-4deg) scale(${0.5 + 0.5 * l2})`,
            opacity: clamp(l2 * 3),
            textShadow: '0 12px 0 rgba(0,0,0,0.35)',
          }}
        >
          Episode 2
        </div>
      </AbsoluteFill>
      <AbsoluteFill style={{alignItems: 'center', justifyContent: 'flex-end', paddingBottom: 120}}>
        <div style={{fontFamily: FONT, fontWeight: 800, fontSize: 50, color: '#fff', WebkitTextStroke: '8px #1d1b2e', paintOrder: 'stroke fill', opacity: url}}>speakethos.com</div>
      </AbsoluteFill>
    </AbsoluteFill>
  );
};
