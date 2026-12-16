import {post} from './data';
import {Box, Direction, El} from './scene';
import {TONE} from './tokens';

// How each post's beats are shown: posts.json says what a beat shows in
// words ("clip", "draw"); this file is those words as numbers (which frames
// of a clip, which part of a picture, where a push goes). The words on
// screen are never here: they are read from posts.json.
//
// Source px of the captures (public/app, copied from marketing/video/public/
// app, the ad's round 3 set of 16 Dec): b3-walk and b4-wait are 780x1688
// (2x of the 390x844 screen); the stills are 3x crops.

const FPS = 30;

// ---- the captures -------------------------------------------------------

const WALK = {src: 'app/b3-walk.mp4', px: [780, 1688] as [number, number]};
/** b3-walk taps, centres in source px (manifest tap boxes x2; Start pressed at 80% across, as the ad does). */
const TAP_START: [number, number] = [2 * (40 + 310 * 0.8), 2 * (468 + 24)];
const TAP_RECORD: [number, number] = [2 * (146 + 49), 2 * (680 + 49)];

const WAIT = {src: 'app/b4-wait.mp4', px: [780, 1688] as [number, number]};
/** The wait's transcript: lines 1 to 6 (both ums and the like), and 1 to 9 (to "You know"). */
const T6: Box = {x: 8, y: 588, w: 764, h: 342};
const T9: Box = {x: 8, y: 588, w: 764, h: 492};
/** The lines with the first two ums and the like, for the push (d03). */
const T_UMS: Box = {x: 8, y: 588, w: 764, h: 342};
/** Words are fully in from frame 92; "Saving" lights at 211, so never past 200 (posts.json assets). */
const WAIT_IN = 92;
const WAIT_HOLD = 200;

const card = (key: string, src: string, px: [number, number], more: Partial<El> = {}): El => ({key, kind: 'card', app: true, src, px, ...more});

const ROW_FILLERS = (more: Partial<El> = {}) => card('row-fillers', 'app/b4-row-fillers.png', [1022, 126], more);
const ROW_PACE = (more: Partial<El> = {}) => card('row-pace', 'app/b4-row-pace.png', [1022, 126], more);
const ROW_PAUSING = (more: Partial<El> = {}) => card('row-pausing', 'app/b4-row-pausing.png', [1038, 228], more);
const ROW_FILLER_CONTROL = (more: Partial<El> = {}) => card('row-fc', 'app/b6-row-filler-control.png', [920, 162], more);
const SCORE = (more: Partial<El> = {}) => card('score', 'app/b5-score-core.png', [936, 498], more);
/** The score's landing (3.4 s): stars stamp at about 0.95 s, the count lands by about 3.2 s. `from` skips into it. */
const SCORE_LAND = (more: Partial<El> = {}, from = 0) =>
  card('score-land', 'app/b5-score-land.mp4', [936, 498], {video: {keys: [{at: -0.3, clip: from}], holdFrame: 101}, ...more});
const ONE_STAR = (more: Partial<El> = {}) => card('one-star', 'app/b8-card-one-star.png', [936, 498], more);
const THREE_STAR = (more: Partial<El> = {}) => card('three-star', 'app/b8-card-three-star.png', [936, 498], more);
const WARMUP = (more: Partial<El> = {}) => card('warmup', 'app/b7-warmup.png', [1098, 384], {maxW: 840, ...more});
/** Demos's result: plays once, then holds its last frame (149); never loops (the seam jumps). */
const DEMOS = (more: Partial<El> = {}) =>
  card('demos', 'app/b6-demos-idle.mp4', [1098, 890], {video: {keys: [{at: 0, clip: 0}], holdFrame: 149}, ...more});
/** Day 2's answer landing, crossing to its still before 1.40 s. */
const ANSWER = (more: Partial<El> = {}) =>
  card('answer', 'app/b7-answer-land.mp4', [1098, 890], {video: {keys: [{at: 0, clip: 0}], then: {src: 'app/b7-answer-demos.png', at: 1.3}}, ...more});

/** Regions of the stills (source px), measured on grids of each file. */
const SCORE_STAR: Box[] = [
  {x: 58, y: 34, w: 262, h: 214},
  {x: 330, y: 34, w: 290, h: 214},
  {x: 628, y: 34, w: 270, h: 214},
];
const SCORE_NOTCH: [number, number] = [465, 482];
const ONE_STAR_AWAY: Box = {x: 345, y: 168, w: 245, h: 66};
const DEMOS_BUBBLE = {cx: 552, cy: 150};
const DEMOS_CHIP: Box = {x: 712, y: 92, w: 204, h: 62};

const PILL: El = {key: 'pill', kind: 'pill'};
const draw = (key: string, name: string, size: [number, number], props: Record<string, unknown> = {}): El => ({key, kind: 'draw', draw: name, size, props});

/** d21's halves, read off the beat's own `draw` words ("Pausing 150, Filler control 100, ..."). */
function weights(id: string, beat: number): [string, number][] {
  const d = post(id).beats![beat].draw ?? '';
  const list = d.replace(/^.*lists\s+/, '');
  return list.split(', ').map((s) => {
    const m = s.match(/^(.*\S)\s+(\d+)$/);
    if (!m) throw new Error(`${id} beat ${beat}: cannot read "${s}"`);
    return [m[1], Number(m[2])];
  });
}

/** d26's five trait names, the beat's own lines after the first. */
const chipNames = (id: string, beat: number) => (post(id).beats![beat].on_screen_text ?? '').split(' | ').slice(1);

/** The answer_this prompt as the post sets it: line 2 of beat 1. */
const promptOf = (id: string) => (post(id).beats![0].on_screen_text ?? '').split(' | ')[1];

function answerThis(id: string): Direction {
  const prompt = promptOf(id);
  return {
    scenes: [
      {els: [draw('prompt', 'prompt', [840, 300], {prompt})], skipLines: [1]},
      {els: [draw('prompt', 'prompt', [840, 600], {prompt, ringAt: 3})], text: 'ask', align: 'top'},
      {els: [draw('prompt', 'prompt', [840, 600], {prompt, ringAt: 3}), PILL], text: 'ask', align: 'top'},
    ],
  };
}

/** d23's claim card without the sliver of Demos above it. */
const CLAIM: Box = {x: 0, y: 36, w: 1086, h: 744};

export const DIRECTION: Record<string, Direction> = {
  d01: {
    scenes: [
      {els: [card('wait', WAIT.src, WAIT.px, {crop: T6, video: {keys: [{at: -1, clip: WAIT_IN / FPS}], holdFrame: WAIT_HOLD}}), ROW_FILLERS({enter: {word: 'fillers', dt: -0.1}})]},
      {
        els: [
          card('wait', WAIT.src, WAIT.px, {crop: T6, video: {keys: [{at: -1, clip: WAIT_IN / FPS}], holdFrame: WAIT_HOLD}}),
          ROW_FILLERS(),
          ROW_PAUSING({enter: {word: 'pauses', dt: -0.1}}),
          ROW_PACE({enter: {word: 'pace', dt: -0.1}}),
        ],
      },
      {els: [SCORE_LAND({}, 1.0)]},
      {
        els: [
          {
            key: 'walk',
            kind: 'phone',
            app: true,
            ...WALK,
            video: {
              keys: [
                {at: 0, clip: 0},
                {at: {word: 'Start', dt: 0.05}, clip: 1.47, tap: TAP_START},
                {at: {word: 'Record', dt: 0.05}, clip: 3.8, tap: TAP_RECORD},
              ],
            },
          },
        ],
      },
      {
        els: [
          {
            key: 'walk',
            kind: 'phone',
            app: true,
            ...WALK,
            video: {
              keys: [
                {at: 0, clip: 0},
                {at: {word: 'Start', dt: 0.05}, clip: 1.47, tap: TAP_START},
                {at: {word: 'Record', dt: 0.05}, clip: 3.8, tap: TAP_RECORD},
              ],
            },
          },
        ],
      },
      {els: [{key: 'fan', kind: 'fan', app: true, size: [840, 820], srcs: ['app/b8-card-one-star.png', 'app/b5-score-core.png', 'app/b8-card-three-star.png']}]},
      {els: [{key: 'fan', kind: 'fan', app: true, size: [840, 820], srcs: ['app/b8-card-one-star.png', 'app/b5-score-core.png', 'app/b8-card-three-star.png']}, PILL]},
    ],
  },

  d02: {
    scenes: [
      {els: [], text: 'big'},
      {els: [draw('pace', 'pace', [840, 330], {drawIn: true})]},
      {els: [ROW_PACE(), draw('pace', 'pace', [840, 330], {marker: 145, tag: '145'})]},
      {els: [draw('pace', 'pace', [840, 330], {marker: 145, tag: '145'})]},
      {els: [draw('pace', 'pace', [840, 330], {marker: 170, tag: '170'})], text: 'example'},
      {els: [draw('pace', 'pace', [840, 330], {marker: 145, tag: '145'}), PILL]},
    ],
  },

  d03: {
    scenes: [
      {els: [card('wait', WAIT.src, WAIT.px, {crop: T9, video: {keys: [{at: -1, clip: WAIT_IN / FPS}], holdFrame: WAIT_HOLD}})]},
      {
        els: [
          card('wait', WAIT.src, WAIT.px, {crop: T_UMS, maxW: 840, video: {keys: [{at: -1, clip: WAIT_IN / FPS}], holdFrame: WAIT_HOLD}}),
        ],
      },
      {els: [card('wait', WAIT.src, WAIT.px, {crop: T_UMS, maxW: 840, video: {keys: [{at: -1, clip: WAIT_IN / FPS}], holdFrame: WAIT_HOLD}}), ROW_FILLERS({maxW: 840})]},
      {els: [WARMUP({maxW: 840}), PILL]},
    ],
  },

  d04: {
    scenes: [
      {els: [], text: 'quote'},
      {els: [{key: 'walk', kind: 'phone', app: true, ...WALK, video: {keys: [{at: 0, clip: 4.2}]}}]},
      {els: [DEMOS({maxW: 840, view: {cx: DEMOS_BUBBLE.cx, cy: 420, zoom: 1}, drift: 0.12, ring: {box: DEMOS_CHIP, at: {word: 'moment', dt: -0.1}}})]},
      {els: [DEMOS({maxW: 840, view: {cx: DEMOS_BUBBLE.cx, cy: 300, zoom: 1.12}, ring: {box: DEMOS_CHIP, at: -10}})]},
      {els: [DEMOS({maxW: 840, view: {cx: DEMOS_BUBBLE.cx, cy: 300, zoom: 1.12}}), PILL]},
    ],
  },

  d05: answerThis('d05'),
  d13: answerThis('d13'),
  d22: answerThis('d22'),

  d06: {
    scenes: [
      {els: [SCORE_LAND({}, 1.7)]},
      {els: [DEMOS(), ROW_FILLER_CONTROL({enter: {word: 'lowest.', dt: -0.1}})]},
      {els: [WARMUP()]},
      {els: [ANSWER()]},
      {els: [ANSWER(), PILL]},
    ],
  },

  d07: {
    scenes: [
      {els: [], text: 'big'},
      {els: [draw('line', 'fillerLine', [840, 480], {drawIn: true})]},
      {els: [draw('line', 'fillerLine', [840, 480], {highlight: true})]},
      {
        els: [
          ROW_FILLERS(),
          ROW_FILLER_CONTROL(),
          draw('line', 'fillerLine', [840, 400], {lit: true, point: [6.8, 15], pointAt: 1.6}),
        ],
      },
      {els: [draw('line', 'fillerLine', [840, 480], {lit: true}), PILL]},
    ],
  },

  d09: {
    scenes: [0, 1, 2]
      .map(() => ({
        els: [
          {
            key: 'walk',
            kind: 'phone' as const,
            app: true,
            ...WALK,
            // hold Today 3 s; then 0.3 to 3.3 s (Start tapped, ready); then 3.6 to 6.6 s (Record tapped, clock running)
            video: {
              keys: [
                {at: 0, clip: 0},
                {at: 3, clip: 0},
                {at: 3, clip: 0.3},
                {at: 4.17, clip: 1.47, tap: TAP_START},
                {at: 6, clip: 3.6},
                {at: 6.2, clip: 3.8, tap: TAP_RECORD},
              ],
            },
          } as El,
        ],
      }))
      .concat([{els: [SCORE(), PILL]}]),
  },

  d11: {
    scenes: [
      {els: [SCORE()]},
      {els: [SCORE({maxW: 840, ring: {box: SCORE_STAR[0], radius: 34}})]},
      {els: [SCORE({maxW: 840, ring: {box: SCORE_STAR[1], radius: 34}})]},
      {els: [SCORE({maxW: 840, ring: {box: SCORE_STAR[2], radius: 34}})]},
      {els: [], centreText: true},
      {els: [ONE_STAR({ring: {box: ONE_STAR_AWAY, at: {word: 'one', n: 1, dt: 0}}})]},
      {els: [THREE_STAR(), PILL]},
    ],
  },

  d15: {
    scenes: [
      {els: [draw('seven', 'seven', [840, 400], {scores: [640, 662, 701, 615, 688, 650, 671]})]},
      {els: [SCORE_LAND({arrow: {to: SCORE_NOTCH, at: {word: 'notch', dt: -0.05}}})]},
      {els: [], text: 'list', centreText: true},
      {els: [SCORE_LAND(), PILL]},
    ],
  },

  d17: {
    scenes: [
      {els: [ONE_STAR()]},
      {els: [ONE_STAR({maxW: 840, ring: {box: ONE_STAR_AWAY, at: 0.4}})]},
      {els: [], centreText: true},
      {els: [ONE_STAR(), PILL]},
    ],
  },

  d21: {
    scenes: [
      {
        els: [
          draw('split', 'split', [840, 140], {
            leftLabel: '500 counted',
            rightLabel: '500 judged',
            left: weights('d21', 1),
            right: weights('d21', 2),
          }),
        ],
      },
      {
        els: [
          draw('split', 'split', [840, 470], {leftLabel: '500 counted', rightLabel: '500 judged', left: weights('d21', 1), right: weights('d21', 2), showLeft: true}),
          ROW_PAUSING({maxW: 620, enter: {word: 'pausing,', dt: -0.1}}),
        ],
      },
      {
        els: [
          draw('split', 'split', [840, 470], {
            leftLabel: '500 counted',
            rightLabel: '500 judged',
            left: weights('d21', 1),
            right: weights('d21', 2),
            showLeft: true,
            showRight: true,
            dimLeft: true,
          }),
        ],
      },
      {els: [], centreText: true},
      {
        els: [
          draw('split', 'split', [840, 470], {leftLabel: '500 counted', rightLabel: '500 judged', left: weights('d21', 1), right: weights('d21', 2), showLeft: true, showRight: true}),
          PILL,
        ],
      },
    ],
  },
    // ---- posts with screens captured for them (public/app/cap, README "Captures") ----

  d14: {
    scenes: [
      {els: [card('qa-top', 'app/cap/qa-top.jpg', [1086, 720])]},
      // listening, then the bubble lands: "Says who?" (Math.random pinned, posts.json d14)
      {els: [card('qa-cut', 'app/cap/qa-cut.mp4', [620, 660], {maxW: 620, video: {keys: [{at: 0, clip: 0}]}})]},
      {els: [], text: 'list', centreText: true},
      {els: [card('qa-after', 'app/cap/qa-after.jpg', [728, 1206], {crop: {x: 0, y: 250, w: 728, h: 956}})]},
      {els: [PILL], centreText: true},
    ],
  },

  d19: {
    scenes: [
      {els: [card('sheet', 'app/cap/sheet-top.jpg', [784, 1548], {crop: {x: 0, y: 0, w: 784, h: 900}, rise: true})]},
      {els: [card('words', 'app/cap/sheet-words.jpg', [1170, 1410], {maxW: 840, crop: {x: 0, y: 0, w: 1170, h: 840}, scrollTo: {x: 0, y: 560, w: 1170, h: 840}})]},
      {
        els: [
          card('scores', 'app/cap/sheet-scores.jpg', [784, 1226], {
            crop: {x: 0, y: 220, w: 784, h: 560},
            maxW: 840,
            rings: [
              {box: {x: 478, y: 284, w: 104, h: 46}, at: {word: 'Strong,'}, radius: 999},
              {box: {x: 488, y: 598, w: 94, h: 46}, at: {word: 'Okay,'}, radius: 999},
              {box: {x: 393, y: 470, w: 189, h: 46}, at: {word: 'Work'}, radius: 999},
            ],
          }),
        ],
      },
      {els: [card('hear', 'app/cap/sheet-hear.jpg', [1086, 948], {ring: {box: {x: 72, y: 402, w: 276, h: 128}, at: {word: 'moment.', dt: -0.2}}})]},
      {els: [card('hear', 'app/cap/sheet-hear.jpg', [1086, 948]), PILL]},
    ],
  },

  d23: {
    scenes: [
      {els: [card('claim', 'app/cap/hostile-claim.jpg', [1086, 780], {crop: CLAIM})]},
      {els: [card('claim', 'app/cap/hostile-claim.jpg', [1086, 780], {crop: CLAIM, maxW: 840, ring: {box: {x: 26, y: 578, w: 250, h: 162}, at: {word: '60'}, radius: 40}})]},
      {els: [card('question', 'app/cap/hostile-question.jpg', [728, 1286], {crop: {x: 0, y: 0, w: 728, h: 1000}})]},
      {els: [card('verdict', 'app/cap/hostile-verdict.jpg', [728, 965])]},
      {els: [card('verdict', 'app/cap/hostile-verdict.jpg', [728, 965]), PILL]},
    ],
  },

  d26: {
    scenes: [
      {els: [card('lesson-top', 'app/cap/lesson-top.jpg', [784, 663])]},
      {els: [card('lesson-body', 'app/cap/lesson-body.jpg', [728, 1005])]},
      {
        els: [
          draw('chips', 'chips', [840, 190], {names: chipNames('d26', 2), tones: [TONE.pause, TONE.fillers, TONE.repairs, TONE.pace, TONE.range]}),
          card('list', 'app/cap/lessons-list.jpg', [784, 2211], {crop: {x: 0, y: 0, w: 784, h: 620}, scrollTo: {x: 0, y: 1560, w: 784, h: 620}}),
        ],
        skipLines: [1, 2, 3, 4, 5],
      },
      {els: [card('lesson-top', 'app/cap/lesson-top.jpg', [784, 663]), PILL]},
    ],
  },

  d27: {
    scenes: [
      {els: [card('streak', 'app/cap/streak.mp4', [780, 1400], {video: {keys: [{at: 0.1, clip: 0}], holdFrame: 64}})]},
      {els: [card('streak', 'app/cap/streak.mp4', [780, 1400], {maxW: 840, crop: {x: 0, y: 1050, w: 780, h: 350}, video: {keys: [{at: 0.1, clip: 0}], holdFrame: 64}})]},
      {els: [], centreText: true},
      {els: [card('streak-end', 'app/cap/streak.mp4', [780, 1400], {crop: {x: 0, y: 0, w: 780, h: 1400}, video: {keys: [{at: 0, clip: 2.1}], holdFrame: 64}}), PILL]},
    ],
  },

  d30: {
    scenes: [
      {els: [card('read', 'app/cap/boss-read.mp4', [780, 1120], {crop: {x: 0, y: 0, w: 780, h: 700}, maxW: 840, video: {keys: [{at: 0, clip: 0}], holdFrame: 239}})]},
      {els: [card('read', 'app/cap/boss-read.mp4', [780, 1120], {crop: {x: 0, y: 0, w: 780, h: 1120}, video: {keys: [{at: 0, clip: 0}], holdFrame: 239}})]},
      {els: [card('speak', 'app/cap/boss-speak.jpg', [784, 945], {crop: {x: 0, y: 260, w: 784, h: 685}})]},
      {els: [card('rule', 'app/cap/boss-rule.jpg', [1086, 450], {maxW: 840})]},
      {els: [card('speak', 'app/cap/boss-speak.jpg', [784, 945]), PILL]},
    ],
  },
};
