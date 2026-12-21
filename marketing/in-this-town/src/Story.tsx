import React from 'react';
import {AbsoluteFill, Audio, Sequence, staticFile} from 'remotion';
import {Captions} from './Captions';
import {EndCard} from './EndCard';
import {S01, S02, S03, S04, S05, S06, S07, S08, S09} from './scenes/act1';
import {S10, S11, S12, S13, S14, S15} from './scenes/act2';
import {S16, S17, S18, S19, S20, S21, S22, S23, S24, S25, S26, S27} from './scenes/act3';
import {Clocked, SceneFC} from './scenes/common';
import {END_CARD_AT, LINES, sceneEnd, sceneStart, sec, TOTAL_FRAMES} from './timeline';

export const SCENES: Record<number, SceneFC> = {1: S01, 2: S02, 3: S03, 4: S04, 5: S05, 6: S06, 7: S07, 8: S08, 9: S09, 10: S10, 11: S11, 12: S12, 13: S13, 14: S14, 15: S15,
  16: S16, 17: S17, 18: S18, 19: S19, 20: S20, 21: S21, 22: S22, 23: S23, 24: S24, 25: S25, 26: S26, 27: S27,
};

export const Story: React.FC = () => (
  <AbsoluteFill style={{background: '#000'}}>
    {LINES.map(({line: n}) => {
      const S = SCENES[n];
      if (!S) return null;
      const from = sec(sceneStart(n));
      return (
        <Sequence key={n} from={from} durationInFrames={sec(sceneEnd(n)) - from} name={`Scene ${n}`}>
          <Clocked scene={S} />
        </Sequence>
      );
    })}
    <Sequence from={sec(END_CARD_AT)} durationInFrames={TOTAL_FRAMES - sec(END_CARD_AT)} name="End card">
      <EndCard />
    </Sequence>
    <Captions />
    <Audio src={staticFile('audio/ep1-vo.flac')} />
    <Audio src={staticFile('media/music/bed.wav')} />
  </AbsoluteFill>
);
