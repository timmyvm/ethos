import React from 'react';
import {Audio, Sequence, staticFile, useVideoConfig} from 'remotion';
import {frameAt} from './parts';
import {Beats, Ending, LEAD, VO_FILE, WORDS} from './timeline';
import {FPS} from './tokens';

// The mix: the voice on top, the bed under it and ducked further while
// words are spoken, two of the app's own sounds at moments (docs/
// sound-audition: the app's synth, nothing licensed). scripts/master.sh
// then sets the whole mix to -14 LUFS with true peaks at or under -1.5 dBTP.
// The voice and the bed are FLAC, sample for sample the WAVs they were made as.

const BED_OPEN = 0.5; // about -6 dB: between sentences and at the ends
const BED_UNDER = 0.27; // about -11 dB: under the voice
const ATTACK = 0.12; // s the bed takes to duck before a word
const RELEASE = 0.4; // s it takes to come back after one

/** Speech regions: words merged across gaps shorter than a quarter second. */
function speech(ending: Ending) {
  const regions: [number, number][] = [];
  for (const w of WORDS[ending]) {
    const last = regions[regions.length - 1];
    if (last && w.start - last[1] < 0.25) last[1] = Math.max(last[1], w.end);
    else regions.push([w.start, w.end]);
  }
  return regions;
}

/** 1 while a word is spoken, easing to 0 over ATTACK before and RELEASE after. */
function duck(t: number, regions: [number, number][]) {
  let d = 0;
  for (const [s, e] of regions) {
    if (t >= s && t <= e) return 1;
    if (t < s && s - t < ATTACK) d = Math.max(d, 1 - (s - t) / ATTACK);
    if (t > e && t - e < RELEASE) d = Math.max(d, 1 - (t - e) / RELEASE);
  }
  return d;
}

export const Sound: React.FC<{ending: Ending; b: Beats}> = ({ending, b}) => {
  const {durationInFrames} = useVideoConfig();
  const regions = speech(ending);
  const end = durationInFrames / FPS;
  const bed = (f: number) => {
    const t = f / FPS - LEAD;
    const d = duck(t, regions);
    const fadeIn = Math.min(1, (f / FPS) / 0.25);
    const fadeOut = Math.max(0, Math.min(1, (end - f / FPS) / 0.8));
    return (BED_OPEN + (BED_UNDER - BED_OPEN) * d) * fadeIn * fadeOut;
  };
  const tick = 0.32;
  return (
    <>
      <Sequence from={frameAt(0)} layout="none">
        <Audio src={staticFile(VO_FILE[ending])} />
      </Sequence>
      <Audio src={staticFile('audio/music-bed.flac')} volume={bed} />
      {[b.startPress, b.recordPress, b.stopPress].map((at) => (
        <Sequence key={at} from={frameAt(at - 0.03)} durationInFrames={24} layout="none">
          <Audio src={staticFile('audio/sfx/tick.mp3')} volume={tick} />
        </Sequence>
      ))}
      {/* glance-2.mp3 is the app's two-star landing: its first hit (0.46 s in)
          on the first star's stamp (0.95 s into b5-score-land.mp4) */}
      <Sequence from={frameAt(b.score + 0.05 + 0.95 - 0.46)} durationInFrames={75} layout="none">
        <Audio src={staticFile('audio/sfx/glance-2.mp3')} volume={0.42} />
      </Sequence>
    </>
  );
};
