import React from 'react';
import {Audio, Sequence, staticFile, useVideoConfig} from 'remotion';
import type {Post} from './data';
import {Timeline} from './timeline';
import bedOnsets from './bed-onsets.json';
import {FPS} from './tokens';

// The mix, as the ad makes it (marketing/video/src/Sound.tsx): the voice on
// top, Ethos's own bed under it and ducked further while words are spoken.
// scripts/master.sh then sets the whole mix to -14 LUFS with true peaks at
// or under -1.5 dBTP. A silent post (sound "bed") renders with no music at
// all: Timothy adds the sound in the app (README, "Silent posts"), and the
// render script also writes a copy with the bed for when he would rather not.

const BED_OPEN = 0.5; // about -6 dB: between sentences and at the ends
const BED_UNDER = 0.27; // about -11 dB: under the voice
const ATTACK = 0.12;
const RELEASE = 0.4;

export const Sound: React.FC<{tl: Timeline; p: Post}> = ({tl, p}) => {
  const {durationInFrames} = useVideoConfig();
  if (p.sound !== 'vo' || !tl.file) return null;
  const end = durationInFrames / FPS;
  // speech regions on the video clock, merged across gaps under 0.25 s
  const regions: [number, number][] = [];
  for (const w of tl.words) {
    const a = w.t;
    const b = w.t + (w.end - w.start);
    const lastR = regions[regions.length - 1];
    if (lastR && a - lastR[1] < 0.25) lastR[1] = Math.max(lastR[1], b);
    else regions.push([a, b]);
  }
  const duck = (t: number) => {
    let d = 0;
    for (const [s, e] of regions) {
      if (t >= s && t <= e) return 1;
      if (t < s && s - t < ATTACK) d = Math.max(d, 1 - (s - t) / ATTACK);
      if (t > e && t - e < RELEASE) d = Math.max(d, 1 - (t - e) / RELEASE);
    }
    return d;
  };
  // The bed ends on a fade, before a chord that would start in the last second and be cut (review 1, L5).
  const lastOnset = bedOnsets.onsets.filter((o) => o > end - 1.0 && o < end).pop();
  const fadeEnd = lastOnset !== undefined ? lastOnset - 0.05 : end;
  const bed = (f: number) => {
    const t = f / FPS;
    const fadeIn = Math.min(1, t / 0.25);
    const fadeOut = Math.max(0, Math.min(1, (fadeEnd - t) / 0.8));
    return (BED_OPEN + (BED_UNDER - BED_OPEN) * duck(t)) * fadeIn * fadeOut;
  };
  return (
    <>
      {tl.runs.map((r, i) => (
        <Sequence key={i} from={Math.round(r.at * FPS)} durationInFrames={Math.max(1, Math.round((r.to - r.from) * FPS))} layout="none">
          <Audio src={staticFile(tl.file!)} trimBefore={Math.round(r.from * FPS)} trimAfter={Math.round(r.to * FPS)} />
        </Sequence>
      ))}
      <Audio src={staticFile('audio/music-bed.flac')} volume={bed} />
    </>
  );
};
