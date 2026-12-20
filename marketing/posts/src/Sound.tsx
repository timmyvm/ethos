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

/**
 * `bed`: the post's own cut of the bed and its chord onsets (h01's, re-cut on its bars so no chord starts in
 * either silence), and its fade in, seconds (0.25 by default; 0 when the file fades itself in and must sound
 * from frame 0, h01's pickup); `hold`: video spans where the bed stays ducked as if words were spoken (h01's silences).
 */
export type Sfx = {src: string; at: number; volume: number};

/**
 * `sfx`: one-shot sounds on the video clock (h02's pickup ticks, drop toks, the flip's swish and the A's ding), each a
 * file in public/ at its own linear volume. `levels`: the bed's open and ducked levels where a post wants them lower
 * than the house's (h02's, about 3 dB under, so the drops come through). `shape`: [video s, dB] keyframes multiplied
 * onto the bed, straight lines in dB between them and 0 dB outside them (h02's silence, where the held bar is kept flat
 * and quiet instead of decaying, review 2).
 */
export const Sound: React.FC<{
  tl: Timeline;
  p: Post;
  bed?: {src: string; onsets: number[]; fadeIn?: number};
  hold?: [number, number][];
  sfx?: Sfx[];
  levels?: {open: number; under: number};
  shape?: [number, number][];
}> = ({tl, p, bed: own, hold = [], sfx = [], levels, shape = []}) => {
  const {durationInFrames} = useVideoConfig();
  if (p.sound !== 'vo' || !tl.file) return null;
  const end = durationInFrames / FPS;
  // speech regions on the video clock, and the held spans, merged across gaps under 0.25 s
  const spans: [number, number][] = [...tl.words.map((w): [number, number] => [w.t, w.t + (w.end - w.start)]), ...hold].sort((x, y) => x[0] - y[0]);
  const regions: [number, number][] = [];
  for (const [a, b] of spans) {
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
  const lastOnset = (own?.onsets ?? bedOnsets.onsets).filter((o) => o > end - 1.0 && o < end).pop();
  const fadeEnd = lastOnset !== undefined ? lastOnset - 0.05 : end;
  const shaped = (t: number) => {
    if (!shape.length || t <= shape[0][0] || t >= shape[shape.length - 1][0]) return 1;
    const i = shape.findIndex((k) => k[0] > t);
    const [t0, d0] = shape[i - 1];
    const [t1, d1] = shape[i];
    return 10 ** ((d0 + ((d1 - d0) * (t - t0)) / (t1 - t0)) / 20);
  };
  const bed = (f: number) => {
    const t = f / FPS;
    const fin = own?.fadeIn ?? 0.25;
    const fadeIn = fin > 0 ? Math.min(1, t / fin) : 1;
    const fadeOut = Math.max(0, Math.min(1, (fadeEnd - t) / 0.8));
    const open = levels?.open ?? BED_OPEN;
    const under = levels?.under ?? BED_UNDER;
    return (open + (under - open) * duck(t)) * fadeIn * fadeOut * shaped(t);
  };
  return (
    <>
      {tl.runs.map((r, i) => (
        <Sequence key={i} from={Math.round(r.at * FPS)} durationInFrames={Math.max(1, Math.round((r.to - r.from) * FPS))} layout="none">
          <Audio src={staticFile(tl.file!)} trimBefore={Math.round(r.from * FPS)} trimAfter={Math.round(r.to * FPS)} />
        </Sequence>
      ))}
      <Audio src={staticFile(own?.src ?? 'audio/music-bed.flac')} volume={bed} />
      {sfx.map((s, i) => (
        <Sequence key={`sfx${i}`} from={Math.max(0, Math.round(s.at * FPS))} layout="none">
          <Audio src={staticFile(s.src)} volume={s.volume} />
        </Sequence>
      ))}
    </>
  );
};
