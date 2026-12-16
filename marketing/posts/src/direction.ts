import {post} from './data';
import {Box, Direction, El} from './scene';
import {TONE} from './tokens';

// How each post's beats are shown: posts.json says what a beat shows in
// words ("clip", "draw"); this file is those words as numbers (which frames
// of a clip, which part of a picture, where a push goes). The words on
// screen are never here: they are read from posts.json.
//
// Source px of the captures: b3-walk is 780x1688 (2x of the 390x844
// screen, public/app, the ad's round 3 set of 16 Dec); public/app/r3 and
// public/app/cap are 3x (1170 wide), README "Captures".

// ---- the captures -------------------------------------------------------

const WALK = {src: 'app/b3-walk.mp4', px: [780, 1688] as [number, number]};
const card = (key: string, src: string, px: [number, number], more: Partial<El> = {}): El => ({key, kind: 'card', app: true, src, px, ...more});

const ROW_FILLERS = (more: Partial<El> = {}) => card('row-fillers', 'app/b4-row-fillers.png', [1022, 126], more);
const ROW_PACE = (more: Partial<El> = {}) => card('row-pace', 'app/b4-row-pace.png', [1022, 126], more);
const ROW_PAUSING = (more: Partial<El> = {}) => card('row-pausing', 'app/b4-row-pausing.png', [1038, 228], more);
const ROW_FILLER_CONTROL = (more: Partial<El> = {}) => card('row-fc', 'app/b6-row-filler-control.png', [920, 162], more);
const WARMUP = (more: Partial<El> = {}) => card('warmup', 'app/b7-warmup.png', [1098, 384], {maxW: 840, ...more});
/** Day 2's answer landing, crossing to its still before 1.40 s. */
const ANSWER = (more: Partial<El> = {}) =>
  card('answer', 'app/b7-answer-land.mp4', [1098, 890], {video: {keys: [{at: 0, clip: 0}], then: {src: 'app/b7-answer-demos.png', at: 1.3}}, ...more});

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
  // The clock runs from frame 0 (review 1, H1) and the last beat sweeps it back to a full 1:00, so the loop starts where it ends (L8).
  return {
    scenes: [
      {els: [draw('prompt', 'prompt', [840, 720], {prompt, ringAt: 0})], skipLines: [1]},
      {els: [draw('prompt', 'prompt', [840, 720], {prompt, ringAt: 0})], text: 'ask'},
      {els: [draw('prompt', 'prompt', [840, 720], {prompt, ringAt: 0, refillAt: 0.4}), PILL], text: 'ask'},
    ],
    // The cover carries the prompt as its type, so its picture is the clock alone.
    coverEls: [draw('prompt', 'prompt', [840, 720], {prompt, ringAt: 0, ringOnly: true, full: true})],
  };
}


// ---- review 1 (H1, M8): full-width screens, in motion on frame 0 --------
//
// Round 3's own screens of the 646 take at 3x (1170 wide), cut by
// launch/rv1fix/assets.sh, and this round's captures of the fixture build.
// Every crop is shown at 920 wide (x 80 to 1000) or wider; a region given
// in source px is the file's own, so rings land on the app's own pixels.

const R3_WAIT = {src: 'app/r3/wait.mp4', px: [1170, 1560] as [number, number]};
/** The wait's transcript (fillers underlined), and its rows: Transcribed, Fillers, Pace, Demos reads it. */
const WAIT_TEXT: Box = {x: 0, y: 0, w: 1170, h: 970};
const WAIT_ROWS: Box = {x: 0, y: 1000, w: 1170, h: 560};
/** The four fillers the transcript underlines (um, like, um, You know), file px. */
const WAIT_FILLERS: Box[] = [
  {x: 756, y: 72, w: 94, h: 52},
  {x: 612, y: 296, w: 98, h: 52},
  {x: 512, y: 452, w: 94, h: 52},
  {x: 172, y: 682, w: 252, h: 52},
];
/** From 0.17 s the words are fading in and the rows ticking: in motion on frame 0, never a blank card. Held at frame 128, before Saving lights (131) and the glance (152). */
const wait = (key: string, crop: Box, from = 0.17, more: Partial<El> = {}): El =>
  card(key, R3_WAIT.src, R3_WAIT.px, {crop, video: {keys: [{at: -0.02, clip: from}], holdFrame: 128}, ...more});

const R3_GLANCE = {src: 'app/r3/glance-land.mp4', px: [1170, 1650] as [number, number]};
/** The glance's score block: stars and their goals, the count to 646, the line under it. */
const GLANCE_SCORE: Box = {x: 0, y: 20, w: 1170, h: 630};
/** The score and Demos's bubble ("um" 5 times, first 0:02 / Tomorrow: pause where "um" was.). */
const GLANCE_BUBBLE: Box = {x: 0, y: 20, w: 1170, h: 1040};
/** Star regions (icon and goal) in the glance, file px. */
const G_STAR: Box[] = [
  {x: 186, y: 72, w: 224, h: 200},
  {x: 440, y: 72, w: 286, h: 200},
  {x: 742, y: 72, w: 268, h: 200},
];
const G_NOTCH: [number, number] = [578, 520];
const G_LINE: Box = {x: 350, y: 548, w: 480, h: 64};
/** The count lands by 1.0 s and the bubble by 1.7 s; held at its last frame (101). */
const glance = (key: string, crop: Box, from = 0, more: Partial<El> = {}): El =>
  card(key, R3_GLANCE.src, R3_GLANCE.px, {crop, video: {keys: [{at: -0.02, clip: from}], holdFrame: 101}, ...more});

const R3_IDLE = {src: 'app/r3/glance-idle.mp4', px: [1170, 1650] as [number, number]};
/** Demos's bubble and Demos under it, at rest and breathing (5 s, played once and held). */
const IDLE_DEMOS: Box = {x: 0, y: 740, w: 1170, h: 900};
const IDLE_CHIP: Box = {x: 754, y: 834, w: 192, h: 64};
const IDLE_CUE: Box = {x: 165, y: 912, w: 840, h: 70};
const idle = (more: Partial<El> = {}): El => card('demos', R3_IDLE.src, R3_IDLE.px, {crop: IDLE_DEMOS, video: {keys: [{at: -0.02, clip: 0}], holdFrame: 149}, ...more});

/** Today's card at 3x: the topic and Start (its centre, file px). */
const TODAY = (more: Partial<El> = {}) => card('today', 'app/r3/today.jpg', [1170, 1300], {crop: {x: 62, y: 22, w: 1086, h: 1242}, radius: 62, ...more});
const TODAY_START: [number, number] = [890, 1000];

/** The walk's recorder at 2x: clock, tip, wave, Demos listening (b3-walk, recording from 3.83 s; from 4.15 the topic card has settled above the crop). */
const RECORDER: Box = {x: 0, y: 440, w: 780, h: 860};
const recorder = (from = 4.15, more: Partial<El> = {}): El => card('recorder', WALK.src, WALK.px, {crop: RECORDER, video: {keys: [{at: -0.02, clip: from}]}, ...more});

/** Every number at 3x: Demos's read (it quotes the take) and Hear it back's chips. */
const EVERY = {src: 'app/r3/every-number.jpg', px: [1170, 2532] as [number, number]};
const EVERY_READ: Box = {x: 0, y: 220, w: 1170, h: 440};
const EVERY_HEAR: Box = {x: 0, y: 1250, w: 1170, h: 880};
const HEAR_FIRST: Box = {x: 112, y: 1652, w: 290, h: 116};
const YOUR_SCORES = {src: 'app/r3/your-scores.jpg', px: [1170, 2181] as [number, number]};
const JUDGED: Box = {x: 0, y: 1400, w: 1170, h: 600};

/** The one-star take's glance (Run it back): stars, 610, 52 under the line; Demos's bubble; the way on. */
const RUNBACK = {src: 'app/cap/runback.jpg', px: [1170, 2532] as [number, number]};
const RB_SCORE: Box = {x: 0, y: 90, w: 1170, h: 740};
const RB_BUBBLE: Box = {x: 0, y: 90, w: 1170, h: 1150};
const RB_WAY: Box = {x: 0, y: 1980, w: 1170, h: 500};
const RB_AWAY: Box = {x: 470, y: 270, w: 250, h: 195};
const RB_BUTTON: Box = {x: 70, y: 2204, w: 1046, h: 144};

/** A still in a first beat drifts in from frame 0 (review 1, H1): nothing stands still on the first frame. */
const FIRST = {enter: -0.18, rise: true, drift: 0.05} as const;

export const DIRECTION: Record<string, Direction> = {
  d01: {
    scenes: [
      {els: [wait('words', WAIT_TEXT), ROW_FILLERS({enter: {word: 'fillers', dt: -0.1}})]},
      {els: [ROW_FILLERS(), ROW_PAUSING({enter: {word: 'pauses', dt: -0.1}}), ROW_PACE({enter: {word: 'pace', dt: -0.1}})]},
      {els: [glance('score', GLANCE_SCORE)]},
      {els: [TODAY({taps: [{at: {word: 'Start', dt: 0.05}, xy: TODAY_START}]})]},
      {els: [recorder()]},
      // review 1, H3: one card under the allowance line, never three takes in a row
      {els: [glance('score-end', GLANCE_SCORE, 3.3)]},
      {els: [glance('score-end', GLANCE_SCORE, 3.3), PILL]},
    ],
  },

  d02: {
    scenes: [
      {els: [draw('pace', 'pace', [840, 330], {drawIn: true})], text: 'big'},
      {els: [draw('pace', 'pace', [840, 330], {})]},
      {els: [card('row-pace-score', 'app/r3/row-pace-score.png', [1002, 162], {enter: {word: '90,', dt: -0.15}}), draw('pace', 'pace', [840, 380], {marker: 145, tag: '145', example: true})]},
      {els: [draw('pace', 'pace', [840, 380], {marker: 145, tag: '145', example: true})], noType: true},
      {els: [draw('pace', 'pace', [840, 380], {marker: 170, tag: '170'})], text: 'example'},
      {els: [draw('pace', 'pace', [840, 380], {marker: 145, tag: '145', example: true}), PILL]},
    ],
  },

  d03: {
    scenes: [
      {els: [wait('words', WAIT_TEXT)]},
      {els: [wait('words', WAIT_TEXT, 0, {rings: WAIT_FILLERS.map((box, i) => ({box, at: 0.3 + 0.35 * i, radius: 999, pad: 8}))})]},
      // review 1, M6: the timestamps, one chip a filler
      {els: [card('hear', EVERY.src, EVERY.px, {crop: EVERY_HEAR, ring: {box: HEAR_FIRST, at: 0.5, radius: 999}})]},
      {els: [WARMUP({maxW: 920}), PILL]},
    ],
  },

  d04: {
    scenes: [
      // review 1, H1: Demos is on screen when his line is
      {els: [idle()], text: 'quote'},
      {els: [recorder(4.2)]},
      {els: [idle({drift: 0.06, ring: {box: IDLE_CHIP, at: {word: 'moment', dt: -0.1}, pad: 10}})]},
      {els: [idle({ring: {box: IDLE_CUE, at: {word: 'tomorrow.', dt: -0.2}, radius: 30, pad: 8}})]},
      {els: [idle(), PILL]},
    ],
  },

  d05: answerThis('d05'),
  d13: answerThis('d13'),
  d22: answerThis('d22'),

  d06: {
    scenes: [
      {els: [glance('glance', GLANCE_SCORE)]},
      {els: [glance('glance', GLANCE_BUBBLE), ROW_FILLER_CONTROL({maxW: 920, enter: {word: 'lowest.', dt: -0.1}})]},
      {els: [WARMUP({maxW: 920})]},
      {els: [ANSWER({maxW: 920})]},
      {els: [ANSWER({maxW: 920}), PILL]},
    ],
  },

  d07: {
    scenes: [
      {els: [draw('line', 'fillerLine', [840, 480], {drawIn: true})], text: 'big'},
      {els: [draw('line', 'fillerLine', [840, 480], {highlight: true})]},
      {els: [draw('line', 'fillerLine', [840, 480], {lit: true})], noType: true},
      {
        els: [ROW_FILLERS({maxW: 920}), ROW_FILLER_CONTROL({maxW: 920}), draw('line', 'fillerLine', [840, 420], {lit: true, point: [6.8, 15], pointAt: 1.6})],
        noType: true,
      },
      {els: [draw('line', 'fillerLine', [840, 480], {lit: true}), PILL]},
    ],
  },

  d09: {
    scenes: [
      // review 1, M7: the recorder, full width, the clock running from frame 0
      {els: [recorder()]},
      {els: [TODAY({drift: 0.04})]},
      {els: [wait('rows', WAIT_ROWS, 0)]},
      {els: [glance('score', GLANCE_SCORE, 3.3), PILL]},
    ],
  },

  d11: {
    scenes: [
      // review 1, M11: frame 0 carries "under 4 slips on a 62 second recording" with the card that says it
      {els: [glance('score', GLANCE_SCORE, 0, {ring: {box: G_STAR[2], at: 1.2, radius: 40, pad: 4}})]},
      {els: [glance('score', GLANCE_SCORE, 0, {ring: {box: G_STAR[0], radius: 40, pad: 4}})]},
      {els: [glance('score', GLANCE_SCORE, 0, {ring: {box: G_STAR[1], radius: 40, pad: 4}})]},
      {els: [glance('score', GLANCE_SCORE, 0, {ring: {box: G_STAR[2], radius: 40, pad: 4}})]},
      {els: [wait('words', WAIT_TEXT, 1.0)], noType: true},
      {els: [card('one-star', RUNBACK.src, RUNBACK.px, {crop: RB_SCORE, ring: {box: RB_AWAY, at: {word: 'one', n: 1, dt: 0}, radius: 40}})]},
      // review 1, H3: the post ends on the 646 card, never on a different take's three stars
      {els: [glance('score', GLANCE_SCORE, 3.3), PILL]},
    ],
  },

  d15: {
    scenes: [
      {els: [draw('seven', 'seven', [840, 440], {scores: [640, 662, 701, 615, 688, 650, 671]})]},
      {els: [glance('score', GLANCE_SCORE, 0.6, {arrow: {to: G_NOTCH, at: {word: 'notch', dt: -0.05}}})]},
      // review 1, M5: the screen's own "by how much"
      {els: [glance('score', GLANCE_SCORE, 0.6, {ring: {box: G_LINE, at: {word: 'much.', dt: -0.3}, radius: 999}})], noType: true},
      {els: [glance('score', GLANCE_SCORE, 0.6), PILL]},
    ],
  },

  d17: {
    scenes: [
      {els: [card('rb', RUNBACK.src, RUNBACK.px, {crop: RB_SCORE, ...FIRST, ring: {box: RB_AWAY, at: 0.5, radius: 40}})]},
      {els: [card('rb', RUNBACK.src, RUNBACK.px, {crop: RB_BUBBLE, ring: {box: RB_AWAY, at: -10, radius: 40}})]},
      // review 1, M13: the button itself
      {els: [card('rb-way', RUNBACK.src, RUNBACK.px, {crop: RB_WAY, ring: {box: RB_BUTTON, at: 0.5, radius: 999}})]},
      {els: [card('rb', RUNBACK.src, RUNBACK.px, {crop: RB_SCORE}), PILL]},
    ],
  },

  d21: {
    scenes: [
      {els: [draw('split', 'split', [840, 170], {leftLabel: '500 counted', rightLabel: '500 judged', left: weights('d21', 1), right: weights('d21', 2)})]},
      // review 1, M3: the weights alone; no card with a second number for Pausing
      {els: [draw('split', 'split', [840, 560], {leftLabel: '500 counted', rightLabel: '500 judged', left: weights('d21', 1), right: weights('d21', 2), showLeft: true})], noType: true},
      {
        els: [draw('split', 'split', [840, 560], {leftLabel: '500 counted', rightLabel: '500 judged', left: weights('d21', 1), right: weights('d21', 2), showLeft: true, showRight: true, dimLeft: true})],
        noType: true,
      },
      // review 1, M12: the caption says it; the picture shows judged scores and a read that quotes the take
      {els: [card('judged', YOUR_SCORES.src, YOUR_SCORES.px, {crop: JUDGED}), card('read', EVERY.src, EVERY.px, {crop: EVERY_READ})], noType: true},
      {els: [draw('split', 'split', [840, 560], {leftLabel: '500 counted', rightLabel: '500 judged', left: weights('d21', 1), right: weights('d21', 2), showLeft: true, showRight: true}), PILL]},
    ],
  },

  // ---- posts with screens captured for them (public/app/cap, README "Captures") ----

  d14: {
    scenes: [
      // listening at 0:10, then "Says who?" pops in at 0.4 s (Math.random pinned, posts.json d14)
      {els: [card('qa', 'app/cap/qa-cut.mp4', [1170, 970], {video: {keys: [{at: -0.02, clip: 0}], holdFrame: 118}})]},
      {els: [card('qa', 'app/cap/qa-cut.mp4', [1170, 970], {crop: {x: 150, y: 290, w: 870, h: 680}, video: {keys: [{at: -0.02, clip: 0}], holdFrame: 118}})]},
      // review 1, M13: the three cut-ins in Demos's own bubble, a second each
      {els: [card('lines', 'app/cap/qa-lines.mp4', [870, 690], {video: {keys: [{at: 0, clip: 0}], holdFrame: 118}})]},
      {els: [card('after', 'app/cap/qa-after.jpg', [1170, 970])]},
      {els: [card('top', 'app/cap/qa-top.jpg', [1170, 780]), PILL], noType: true},
    ],
  },

  d19: {
    scenes: [
      // review 1, M8: the marked transcript under the hook from frame 0
      {els: [card('words', 'app/cap/sheet-words.jpg', [1170, 1410], {crop: {x: 0, y: 0, w: 1170, h: 1100}, ...FIRST, fade: true})]},
      {els: [card('words', 'app/cap/sheet-words.jpg', [1170, 1410], {crop: {x: 0, y: 0, w: 1170, h: 1100}, scrollTo: {x: 0, y: 310, w: 1170, h: 1100}})]},
      {
        els: [
          card('scores', 'app/cap/sheet-scores.jpg', [784, 1226], {
            crop: {x: 0, y: 220, w: 784, h: 560},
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
      // review 1, M12: the hook is the claim, so the first picture is Hostile's door and Demos, not the claim card
      {els: [card('lobby', 'app/cap/hostile-claim.jpg', [1170, 2532], {crop: {x: 0, y: 170, w: 1170, h: 1120}, ...FIRST})]},
      {
        els: [
          card('claim', 'app/cap/hostile-claim.jpg', [1170, 2532], {
            crop: {x: 0, y: 1532, w: 1170, h: 760},
            ring: {box: {x: 60, y: 2110, w: 250, h: 150}, at: {word: '60'}, radius: 40},
          }),
        ],
      },
      // review 1, M2: recropped with the header inside the picture, padding round every edge
      {els: [card('question', 'app/cap/hostile-question.jpg', [1170, 2532], {crop: {x: 0, y: 150, w: 1170, h: 840}})]},
      {els: [card('verdict', 'app/cap/hostile-verdict.jpg', [1170, 2532], {crop: {x: 0, y: 480, w: 1170, h: 1120}})]},
      {els: [card('verdict', 'app/cap/hostile-verdict.jpg', [1170, 2532], {crop: {x: 0, y: 480, w: 1170, h: 1120}}), PILL]},
    ],
  },

  d26: {
    scenes: [
      {els: [card('lesson', 'app/cap/lesson.jpg', [1170, 2532], {crop: {x: 0, y: 90, w: 1170, h: 990}, ...FIRST})]},
      {els: [card('lesson', 'app/cap/lesson.jpg', [1170, 2532], {crop: {x: 0, y: 1150, w: 1170, h: 1130}})], noType: true},
      {
        els: [
          draw('chips', 'chips', [840, 190], {names: chipNames('d26', 2), tones: [TONE.pause, TONE.fillers, TONE.repairs, TONE.pace, TONE.range]}),
          card('list', 'app/cap/lessons-list.jpg', [1170, 5733], {crop: {x: 0, y: 1150, w: 1170, h: 960}, scrollTo: {x: 0, y: 4380, w: 1170, h: 960}}),
        ],
        noType: true,
      },
      {els: [card('lesson', 'app/cap/lesson.jpg', [1170, 2532], {crop: {x: 0, y: 90, w: 1170, h: 990}}), PILL], noType: true},
    ],
  },

  d27: {
    scenes: [
      // review 1, H2: recaptured on a Sunday, so the week strip lights all seven
      {els: [card('streak', 'app/cap/streak.mp4', [1170, 2280], {crop: {x: 0, y: 150, w: 1170, h: 1290}, video: {keys: [{at: -0.02, clip: 0}], holdFrame: 64}})]},
      {els: [card('week', 'app/cap/streak.mp4', [1170, 2280], {crop: {x: 0, y: 1720, w: 1170, h: 460}, video: {keys: [{at: 0, clip: 2.1}], holdFrame: 64}})]},
      {els: [card('freeze', 'app/cap/streak.mp4', [1170, 2280], {crop: {x: 300, y: 2020, w: 570, h: 160}, maxW: 760, video: {keys: [{at: 0, clip: 2.1}], holdFrame: 64}})]},
      {els: [card('streak', 'app/cap/streak.mp4', [1170, 2280], {crop: {x: 0, y: 150, w: 1170, h: 1290}, video: {keys: [{at: 0, clip: 2.1}], holdFrame: 64}}), PILL]},
    ],
  },

  d30: {
    scenes: [
      // the reading clock ticks at 0.4 s, then once a second
      {els: [card('read', 'app/cap/boss-read.mp4', [1170, 1080], {crop: {x: 0, y: 100, w: 1170, h: 980}, video: {keys: [{at: -0.02, clip: 0}], holdFrame: 239}})]},
      {els: [card('notes', 'app/cap/boss-read-full.jpg', [1170, 2532], {crop: {x: 0, y: 170, w: 1170, h: 1000}, scrollTo: {x: 0, y: 1160, w: 1170, h: 1000}})], noType: true},
      {els: [card('speak', 'app/cap/boss-speak.jpg', [1170, 2532], {crop: {x: 0, y: 940, w: 1170, h: 560}})], noType: true},
      // review 1, M12: the rule once, in the app's own words; the caption reads it
      {
        els: [
          card('rule', 'app/cap/boss-rule.jpg', [1170, 2532], {crop: {x: 0, y: 1140, w: 1170, h: 460}, ring: {box: {x: 150, y: 1462, w: 930, h: 116}, at: 0.4, radius: 30, pad: 10}}),
        ],
        noType: true,
      },
      {els: [card('speak', 'app/cap/boss-speak.jpg', [1170, 2532], {crop: {x: 0, y: 940, w: 1170, h: 560}}), PILL], noType: true},
    ],
  },
};
