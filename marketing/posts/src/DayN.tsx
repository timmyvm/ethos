import React, {useMemo} from 'react';
import {Audio, Sequence, staticFile} from 'remotion';
import {Beat, post, Post, VO} from './data';
import {PostStage} from './Post';
import {Direction, El, Scene} from './scene';
import {CaptionWord, Timeline} from './timeline';
import {C, FPS, W} from './tokens';

// The "Day N, measured" template (d08, d12, d16, d20, d24, d28). Timothy
// sends two iPhone screen recordings (the take, and Every number's Hear it
// back so the sound is in the file); Claude reads the numbers off them into
// marketing/launch/day-n/day-NN.json, Timothy confirms the list, and
// `npm run render:day -- d08` renders the post (README, "Day N").
//
// The type is the post's own (posts.json beats), its {placeholders}
// filled from that JSON. Fillers a minute is computed here, never typed:
// fillers / (seconds / 60) to one place, the formula the app's Since day
// one uses (lib/since-day-one.ts:82-85, :95-97). The sound is his take and
// nothing else (posts.json audio.policy): no voice, no bed. His beats are
// his own numbers, so no "Example numbers" line stands under them.

/** `hold`: the clip second to stop on (a stand-in clip that runs out before its beat does). */
export type Shot = {at: number; crop: [number, number, number, number]; src?: string; size?: [number, number]; hold?: number};

export type DayData = {
  n: number;
  account: 'series' | 'own';
  date?: string;
  topic: string;
  seconds: number;
  words?: number;
  fillers: number;
  first_filler: string;
  wpm: number;
  score: number;
  demos_line: string;
  cue: string;
  log_delta?: string;
  recordings?: number;
  d1: {seconds: number; score: number; fillers: number; wpm: number};
  media: {
    /** Public paths (the render script copies inbox/<day>/ to public/inbox/<day>/). */
    screen: string;
    /** Screen recording size in px (an iPhone records its screen at its own resolution). */
    size: [number, number];
    playback: string;
    /** Seconds into the playback recording where the take's 0:00 plays. */
    take_offset: number;
    /** The whole sentence beat 2 plays, take seconds. */
    excerpt: [number, number];
    shots: {record: Shot; wait: Shot; rows: Shot; score: Shot; bubble: Shot; log?: Shot};
  };
  /** His take's words (faster-whisper small.en on the playback), take seconds. */
  take_words?: {text: string; start: number; end: number}[];
  /** Peaks of the excerpt, 0 to 1, for the drawn wave. */
  wave?: number[];
};

export type DayNProps = {id: string; day: DayData; sample?: boolean};

/** Fillers a minute to one place, as the app's day-one card computes it. */
export const perMinute = (fillers: number, seconds: number) => (seconds > 0 ? Math.round((fillers / (seconds / 60)) * 10) / 10 : 0);

export function fill(text: string | null, d: DayData): string | null {
  if (!text) return text;
  const v: Record<string, string | number> = {
    fpm: perMinute(d.fillers, d.seconds).toFixed(1),
    d1_fpm: perMinute(d.d1.fillers, d.d1.seconds).toFixed(1),
    topic: d.topic,
    fillers: d.fillers,
    first_filler: d.first_filler,
    wpm: d.wpm,
    score: d.score,
    d1_score: d.d1.score,
    d1_wpm: d.d1.wpm,
    demos_line: d.demos_line,
    cue: d.cue,
    log_delta: d.log_delta ?? '',
    recordings: d.recordings ?? '',
  };
  const out = text.replace(/\{(\w+)\}/g, (m, k) => {
    if (!(k in v)) throw new Error(`Day N: no value for ${m}`);
    return String(v[k]);
  });
  return out.replace(/^Day \d+:/, `Day ${d.n}:`);
}

const LENGTH = 29;
export const dayNLength = (props: DayNProps) => {
  const p = post(props.id);
  return Math.max(LENGTH, p.beats![p.beats!.length - 1].t_end);
};

const shotEl = (key: string, s: Shot, screen: string, size: [number, number]): El => ({
  key,
  kind: 'card',
  src: s.src ?? screen,
  px: s.size ?? size,
  crop: {x: s.crop[0], y: s.crop[1], w: s.crop[2], h: s.crop[3]},
  video: {keys: [{at: 0, clip: s.at}], ...(s.hold !== undefined ? {holdFrame: Math.round(s.hold * FPS)} : {})},
});

export const DayNVideo: React.FC<DayNProps> = ({id, day, sample}) => {
  const base = post(id);
  if (base.format !== 'day_n') throw new Error(`${id} is not a Day N post`);
  const p: Post = useMemo(() => {
    const beats: Beat[] = base.beats!.map((b) => {
      const own = (b as Beat & {if_own_account?: Partial<Beat>}).if_own_account;
      const use = day.account === 'own' && own ? {...b, ...own} : b;
      return {...use, on_screen_text: fill(use.on_screen_text, day)};
    });
    return {...base, beats, sound: 'take'};
  }, [base, day]);

  const m = day.media;
  const dir: Direction = useMemo(() => {
    const beat4 = p.beats![3];
    const shot = (k: keyof DayData['media']['shots'], key: string) => shotEl(key, m.shots[k]!, m.screen, m.size);
    let fourth: Scene;
    if (beat4.visual === 'stage') fourth = {els: [], text: 'since', centreText: true};
    else if (JSON.stringify(beat4.visual).includes('Log tab')) fourth = {els: [shot('log', 'log')]};
    else fourth = {els: [shot('score', 'score')]};
    return {
      // review 1, M12: the recorder card names the topic, the rows card and the bubble say their own lines,
      // so those beats set none of them as type again
      scenes: [
        // the recorder and the wait under his wave are pictures that may run on into the bottom band;
        // the rows, the score and the bubble fit the payoff band (review 2, H1): crop them to what they say
        {els: [shot('record', 'record')], skipLines: [1], zone: 'band', align: 'top'},
        {els: [{key: 'wave', kind: 'draw', draw: 'wave', size: [840, 170], props: {peaks: day.wave ?? []}}, shot('wait', 'wait')], zone: 'band', align: 'top'},
        {els: [shot('rows', 'rows')], noType: true},
        fourth,
        {els: [shot('bubble', 'bubble')], noType: true},
        {els: [{key: 'pill', kind: 'pill'}], text: 'list'},
      ],
    };
  }, [p, m, day.wave]);

  // Beats on the plan's clock (29 s); his words captioned while his voice leads (beats 1 and 2).
  const starts = p.beats!.map((b) => b.t_start);
  const b2 = p.beats![1];
  const exFrom = m.excerpt[0];
  const exLen = Math.min(m.excerpt[1] - exFrom, b2.t_end - b2.t_start);
  const words: CaptionWord[] = [];
  (day.take_words ?? []).forEach((w, i) => {
    let t: number | null = null;
    if (w.start < starts[1] - 0.2) t = w.start;
    else if (w.start >= exFrom && w.end <= exFrom + exLen) t = b2.t_start + (w.start - exFrom);
    if (t !== null) words.push({i, text: w.text, start: w.start, end: w.end, t});
  });
  const end = dayNLength({id, day});
  const tl: Timeline = {starts: [...starts, end], end, runs: [], words, file: null, span: p.beats!.map(() => null)};

  const take = staticFile(m.playback);
  const at = (s: number) => Math.round(s * FPS);
  const b3 = p.beats![2];
  const sound = (
    <>
      <Sequence from={0} durationInFrames={at(starts[1])} layout="none">
        <Audio src={take} trimBefore={at(m.take_offset)} volume={(f) => Math.min(1, f / 4) * Math.min(1, (at(starts[1]) - f) / 6)} />
      </Sequence>
      <Sequence from={at(b2.t_start)} durationInFrames={at(exLen)} layout="none">
        <Audio src={take} trimBefore={at(m.take_offset + exFrom)} volume={(f) => Math.min(1, f / 4)} />
      </Sequence>
      <Sequence from={at(b3.t_start)} durationInFrames={at(b3.t_end - b3.t_start)} layout="none">
        <Audio
          src={take}
          trimBefore={at(m.take_offset + exFrom + exLen)}
          volume={(f) => 0.3 * Math.min(1, f / 6) * Math.min(1, (at(b3.t_end - b3.t_start) - f) / 20)}
        />
      </Sequence>
    </>
  );
  const overlay = sample ? (
    <div style={{position: 'absolute', left: 0, width: W, top: 150, textAlign: 'center', fontSize: 34, fontWeight: 700, color: C.terracotta700}}>
      Sample: stand-in screens and voice, never posted
    </div>
  ) : null;
  return <PostStage p={p} dir={dir} tl={tl} captions={words.length > 0} sound={sound} overlay={overlay} />;
};

/**
 * Studio's default and the template's look check: the ad's made-up account
 * (marketing/video/public/app/manifest.json story) standing in for
 * Timothy's recordings, the d01 voiceover standing in for his take. It is
 * labelled on every frame and never posted.
 */
export const SAMPLE_DAY: DayNProps = {
  id: 'd08',
  sample: true,
  day: {
    n: 8,
    account: 'series',
    topic: 'Whether everyone should go to university',
    seconds: 62,
    words: 150,
    fillers: 7,
    first_filler: '0:02',
    wpm: 145,
    score: 646,
    demos_line: '“um” 5 times, first ▶0:02',
    cue: 'Tomorrow: pause where “um” was.',
    d1: {seconds: 62, score: 646, fillers: 7, wpm: 145},
    media: {
      screen: 'app/r3/wait.mp4',
      size: [1170, 1560],
      playback: 'audio/vo/d01.m4a',
      take_offset: 0,
      excerpt: [2.6, 10.4],
      shots: {
        record: {src: 'app/b3-walk.mp4', size: [780, 1688], at: 4.2, crop: [0, 100, 780, 600]},
        // seven whole lines, ending in the gap above the eighth (posts review 3, L1): a transcript crop ends between lines, never through one
        wait: {at: 1.0, crop: [0, 30, 1170, 560], hold: 4.2},
        rows: {at: 1.0, crop: [0, 1000, 1170, 560], hold: 4.2},
        score: {src: 'app/r3/glance-land.mp4', size: [1170, 1650], at: 0, crop: [130, 50, 920, 590]},
        bubble: {src: 'app/r3/glance-land.mp4', size: [1170, 1650], at: 3.3, crop: [50, 768, 1070, 270]},
      },
    },
    take_words: VO.d01.words.map((w) => ({text: w.text, start: w.start, end: w.end})),
    wave: Array.from({length: 90}, (_, i) => 0.25 + 0.6 * Math.abs(Math.sin(i * 0.7) * Math.cos(i * 0.23))),
  },
};
