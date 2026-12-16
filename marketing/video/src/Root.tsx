import React from 'react';
import {Composition} from 'remotion';
import {EthosProps, EthosVideo} from './EthosVideo';
import {durationSeconds} from './timeline';
import {FPS, H, W} from './tokens';
import './fonts';

// Two cuts of one video. EthosNow ends on speakethos.com and can run today.
// EthosStore ends on the App Store: only once 1.0.0 is live, and only in
// Australia while the app is Australia-only (README.md, "Two cuts of one
// composition").
export const RemotionRoot: React.FC = () => (
  <>
    <Composition
      id="EthosNow"
      component={EthosVideo}
      width={W}
      height={H}
      fps={FPS}
      durationInFrames={Math.ceil(durationSeconds('now') * FPS)}
      defaultProps={{ending: 'now'} satisfies EthosProps}
    />
    <Composition
      id="EthosStore"
      component={EthosVideo}
      width={W}
      height={H}
      fps={FPS}
      durationInFrames={Math.ceil(durationSeconds('store') * FPS)}
      defaultProps={{ending: 'store'} satisfies EthosProps}
    />
  </>
);
