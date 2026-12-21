import React from 'react';
import {Composition} from 'remotion';
import {Story} from './Story';
import {FPS, H, TOTAL_FRAMES, W} from './timeline';

export const Root: React.FC = () => (
  <>
    <Composition id="Ep1" component={Story} width={W} height={H} fps={FPS} durationInFrames={TOTAL_FRAMES} />
  </>
);
