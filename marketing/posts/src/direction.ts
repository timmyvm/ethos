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
//
// Posts review 2 (H1): every scene's stack fits the payoff band, y 884 to
// 1244, unless it is marked `zone: 'band'` (a picture with nothing to read
// below y 1248). So each crop below is cut to what its beat says: a row,
// a score, a bubble, a verdict, sized so its value ends by x 880 and its
// last line above y 1248. `nums` marks a capture whose visible part shows
// a made-up result number; only those beats carry "Example numbers" (L4).

const WALK = {src: 'app/b3-walk.mp4', px: [780, 1688] as [number, number]};
const card = (key: string, src: string, px: [number, number], more: Partial<El> = {}): El => ({key, kind: 'card', app: true, src, px, ...more});

/** The row cards are cut tight (their numbers stand 3% in from the right edge): 700 wide, so a value ends by x 870. */
const ROW_W = 700;
const ROW_FILLERS = (more: Partial<El> = {}) => card('row-fillers', 'app/b4-row-fillers.png', [1022, 126], {maxW: ROW_W, nums: true, ...more});
const ROW_PACE = (more: Partial<El> = {}) => card('row-pace', 'app/b4-row-pace.png', [1022, 126], {maxW: ROW_W, nums: true, ...more});
const ROW_PAUSING = (more: Partial<El> = {}) => card('row-pausing', 'app/b4-row-pausing.png', [1038, 228], {maxW: ROW_W, nums: true, ...more});
const ROW_FILLER_CONTROL = (more: Partial<El> = {}) => card('row-fc', 'app/b6-row-filler-control.png', [920, 162], {maxW: ROW_W, nums: true, ...more});
const ROW_PACE_SCORE = (more: Partial<El> = {}) => card('row-pace-score', 'app/r3/row-pace-score.png', [1002, 162], {maxW: ROW_W, nums: true, ...more});
const WARMUP = (more: Partial<El> = {}) => card('warmup', 'app/b7-warmup.png', [1098, 384], {maxW: 720, nums: true, ...more});
/** Day 2's answer landing, crossing to its still before 1.40 s: the bubble on top, Demos under it. */
const ANSWER = (more: Partial<El> = {}) =>
  card('answer', 'app/b7-answer-land.mp4', [1098, 890], {video: {keys: [{at: 0, clip: 0}], then: {src: 'app/b7-answer-demos.png', at: 1.3}}, nums: true, ...more});

const PILL: El = {key: 'pill', kind: 'pill'};
const draw = (key: string, name: string, size: [number, number], props: Record<string, unknown> = {}, more: Partial<El> = {}): El => ({key, kind: 'draw', draw: name, size, props, ...more});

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
  // The prompt card is the payoff and ends above y 1248 even under the pill; the clock under it is a picture ('band').
  return {
    scenes: [
      {els: [draw('prompt', 'prompt', [840, 670], {prompt, ringAt: 0})], skipLines: [1], zone: 'band', align: 'top'},
      {els: [draw('prompt', 'prompt', [840, 670], {prompt, ringAt: 0})], text: 'ask', zone: 'band', align: 'top'},
      {els: [draw('prompt', 'prompt', [840, 670], {prompt, ringAt: 0, refillAt: 0.4}), PILL], text: 'ask', zone: 'band'},
    ],
    // The cover carries the prompt as its type, so its picture is the clock alone.
    coverEls: [draw('prompt', 'prompt', [840, 670], {prompt, ringAt: 0, ringOnly: true, full: true})],
  };
}

// ---- the screens ---------------------------------------------------------
//
// Round 3's own screens of the 646 take at 3x (1170 wide), cut by
// launch/rv1fix/assets.sh, and the captures of the fixture build. A region
// given in source px is the file's own, so rings land on the app's pixels.

const R3_WAIT = {src: 'app/r3/wait.mp4', px: [1170, 1560] as [number, number]};
/** The wait's transcript, its first seven lines (um, like and um underlined): 750x359 on the post. */
const WAIT_TEXT: Box = {x: 0, y: 30, w: 1170, h: 560};
/** The wait's rows: Sent, Transcribed 150 words, Fillers 7, first at 0:02, Pace 145 words a minute, Demos reads it. 740 wide, so "0:02" ends by x 872. */
const WAIT_ROWS: Box = {x: 0, y: 1000, w: 1170, h: 560};
/** The three fillers in WAIT_TEXT, each word and its underline and nothing else: a ring there would cut the commas either side (review 2, L3), so they take the highlighter mark. */
const WAIT_FILLERS: Box[] = [
  {x: 762, y: 68, w: 84, h: 56},
  {x: 617, y: 292, w: 93, h: 60},
  {x: 517, y: 448, w: 84, h: 56},
];
/** From 0.17 s the words are fading in and the rows ticking: in motion on frame 0, never a blank card. Held at frame 128, before Saving lights (131) and the glance (152). */
const wait = (key: string, crop: Box, from = 0.17, more: Partial<El> = {}): El =>
  card(key, R3_WAIT.src, R3_WAIT.px, {crop, video: {keys: [{at: -0.02, clip: from}], holdFrame: 128}, ...more});

const R3_GLANCE = {src: 'app/r3/glance-land.mp4', px: [1170, 1650] as [number, number]};
/** The glance's score block: the three stars and their goals, the count to 646, "16 under your line". 920x600, 558x364 on the post; 50 px over the stars, so a star's ring stands clear of the card's top (review 2, L3). */
const G_FULL: Box = {x: 130, y: 30, w: 920, h: 600};
/** The count and its line alone: 646 /1000, the notch, "16 under your line". The end card. */
const G_NUM: Box = {x: 230, y: 300, w: 720, h: 330};
/** Demos's bubble alone: "um" 5 times, first 0:02 / Tomorrow: pause where "um" was. */
const G_BUBBLE: Box = {x: 50, y: 768, w: 1070, h: 270};
/** The three star icons (file px): a ring round the star, clear of the goals under it and beside it (review 2, L3). */
const G_STAR: Box[] = [
  {x: 244, y: 80, w: 108, h: 108},
  {x: 532, y: 90, w: 108, h: 108},
  {x: 820, y: 80, w: 108, h: 108},
];
const G_NOTCH: [number, number] = [578, 520];
const G_LINE: Box = {x: 350, y: 548, w: 480, h: 64};
/** The count lands by 1.0 s and the bubble by 1.7 s; held at its last frame (101). */
const glance = (key: string, crop: Box, from = 0, more: Partial<El> = {}): El =>
  card(key, R3_GLANCE.src, R3_GLANCE.px, {crop, video: {keys: [{at: -0.02, clip: from}], holdFrame: 101}, nums: true, ...more});

const R3_IDLE = {src: 'app/r3/glance-idle.mp4', px: [1170, 1650] as [number, number]};
/** Demos's bubble and Demos under it, at rest and breathing (5 s, played once and held): the bubble in the payoff band, Demos in the bottom band. */
const IDLE_DEMOS: Box = {x: 0, y: 740, w: 1170, h: 900};
/** The 0:02 chip's own outline (742 to 950, 840 to 905): the ring sits on it, its stroke 9 px clear of "first" (posts review 3, L7). */
const IDLE_CHIP: Box = {x: 745, y: 843, w: 202, h: 59};
const IDLE_CUE: Box = {x: 165, y: 912, w: 840, h: 70};
const idle = (more: Partial<El> = {}): El => card('demos', R3_IDLE.src, R3_IDLE.px, {crop: IDLE_DEMOS, video: {keys: [{at: -0.02, clip: 0}], holdFrame: 149}, nums: true, ...more});

/** Today's card at 3x, cut to the topic and Start (the eyebrow and Another topic left out, so the topic stands above y 1248). Inside the blue card's edges (x 60 to 1109), so no white shows at either side (posts review 3, L4). */
const TODAY_X = {x: 62, w: 1046};
const TODAY = (more: Partial<El> = {}) => card('today', 'app/r3/today.jpg', [1170, 1300], {crop: {...TODAY_X, y: 340, h: 770}, ...more});
const TODAY_START: [number, number] = [890, 1000];

/** The walk's recorder at 2x: clock, tip, wave, Demos listening (b3-walk, recording from 3.83 s; from 4.15 the topic card has settled above the crop). A picture: the clock on top, the wave and Demos under it. */
const RECORDER: Box = {x: 0, y: 440, w: 780, h: 860};
const recorder = (from = 4.15, more: Partial<El> = {}): El => card('recorder', WALK.src, WALK.px, {crop: RECORDER, video: {keys: [{at: -0.02, clip: from}]}, ...more});

/** Q&A's listening screen, full width from 0,990 of the 3x frame (qa-cut.mp4, qa-lines.mp4): the whole wave (bars from x 60, y 66), 44 px clear of the top (about 30 on the post), the bubble and Demos (posts review 3, M3). */
const QA_WHOLE: Box = {x: 22, y: 22, w: 1126, h: 938};

/** Every number at 3x: Demos's read (it quotes the take) and Hear it back's chips. */
const EVERY = {src: 'app/r3/every-number.jpg', px: [1170, 2532] as [number, number]};
const EVERY_CHIPS: Box = {x: 60, y: 1615, w: 1050, h: 500};
const HEAR_FIRST: Box = {x: 114, y: 1648, w: 278, h: 124};
const YOUR_SCORES = {src: 'app/r3/your-scores.jpg', px: [1170, 2181] as [number, number]};
/** One judged row: Structure, Okay, 64. */
const JUDGED_ROW: Box = {x: 60, y: 1415, w: 1050, h: 165};

/**
 * The quotes that are a post's proof (posts review 3, M2), set from the
 * capture's own pixels: each line cut at a word space (the word runs read off
 * the file) and stacked, so the app's glyphs stand at 40 px or more on the post.
 * Canvas and boxes in the file's px.
 */
const quote = (key: string, src: string, px: [number, number], canvas: [number, number], pieces: El['pieces'], more: Partial<El> = {}): El =>
  card(key, src, px, {canvas, pieces, ...more});
/** d21: Demos's read, "What went well" over "Held the pause before / 'they pick a course'." (every-number.jpg: 63 to 449 at 517; 67 to 540 and 557 to 979 at 599). */
const READ_QUOTE = (more: Partial<El> = {}) =>
  quote(
    'read',
    EVERY.src,
    EVERY.px,
    [569, 240],
    [
      {box: {x: 51, y: 505, w: 410, h: 62}, at: [36, 22]},
      {box: {x: 55, y: 588, w: 497, h: 64}, at: [36, 96]},
      {box: {x: 545, y: 588, w: 446, h: 64}, at: [36, 156]},
    ],
    {maxW: 580, ...more},
  );
/** d23: the verdict's first row, "Held the claim" and 74 over "“teams lose the hallway / conversation”" (hostile-verdict.jpg: 114 to 500 and 973 to 1056 at 660; 112 to 564 and 578 to 840 at 762). */
const VERDICT_QUOTE = (more: Partial<El> = {}) =>
  quote(
    'verdict',
    'app/cap/hostile-verdict.jpg',
    [1170, 2532],
    [624, 259],
    [
      {box: {x: 100, y: 648, w: 412, h: 89}, at: [36, 22]},
      {box: {x: 960, y: 648, w: 110, h: 89}, at: [478, 22]},
      {box: {x: 100, y: 750, w: 476, h: 60}, at: [36, 121]},
      {box: {x: 566, y: 750, w: 286, h: 60}, at: [54, 179]},
    ],
    {nums: true, ...more},
  );
/** d30: "Unsure beats wrong" over its rule in three lines (boss-rule.jpg: 67 to 610 at 1355; 157 to 569, 585 to 1035 at 1471; 158 to 579 at 1528). */
const RULE_QUOTE = (more: Partial<El> = {}) =>
  quote(
    'rule',
    'app/cap/boss-rule.jpg',
    [1170, 2532],
    [624, 309],
    [
      {box: {x: 55, y: 1340, w: 570, h: 75}, at: [24, 22]},
      {box: {x: 145, y: 1460, w: 432, h: 60}, at: [117, 113]},
      {box: {x: 576, y: 1460, w: 471, h: 60}, at: [120, 170]},
      {box: {x: 146, y: 1520, w: 446, h: 60}, at: [117, 227]},
    ],
    more,
  );

/** The one-star take's glance (Run it back), cut below the screen's title so no tail of it shows (review 2, L2). */
const RUNBACK = {src: 'app/cap/runback.jpg', px: [1170, 2532] as [number, number]};
const RB_SCORE: Box = {x: 130, y: 240, w: 920, h: 590};
const RB_STARS: Box = {x: 150, y: 250, w: 880, h: 240};
const RB_NUM: Box = {x: 230, y: 490, w: 720, h: 330};
/** The bubble and its whole tail (it ends at 1238, Demos's ears start at 1270), so no stub of the tail is cut at the edge (posts review 3, L7). */
const RB_BUBBLE: Box = {x: 50, y: 958, w: 1070, h: 298};
const RB_WAY: Box = {x: 0, y: 1980, w: 1170, h: 500};
/** "1 slip away" and its star, the ring 30 px (file) clear of "Under 4 slips" (review 2, L3). */
const RB_AWAY: Box = {x: 466, y: 282, w: 238, h: 178};
const RB_BUTTON: Box = {x: 70, y: 2204, w: 1046, h: 144};

/** The streak moment rolling 6 to 7: the flame (a picture), "7 days running", the week strip and the freeze, each with room round it (review 2, L3). One element, panned between them. */
const STREAK = {src: 'app/cap/streak.mp4', px: [1170, 2280] as [number, number]};
const ST_FLAME: Box = {x: 200, y: 110, w: 770, h: 860};
const ST_SEVEN: Box = {x: 120, y: 1000, w: 930, h: 660};
const ST_WEEK: Box = {x: 0, y: 1720, w: 1170, h: 460};
const streak = (crop: Box, more: Partial<El> = {}): El => card('streak', STREAK.src, STREAK.px, {crop, video: {keys: [{at: -0.02, clip: 0}], holdFrame: 64}, ...more});

/** A still in a first beat drifts in from frame 0 (review 1, H1): nothing stands still on the first frame. */
const FIRST = {enter: -0.18, rise: true, drift: 0.05} as const;

/** d30: the recording screen's "Notes are gone. 90 seconds, from memory.", cut under the topic's blue card (posts review 3, L5); 880 wide, so "memory." ends by x 865 on the post. */
const BOSS_NOTES_GONE: Box = {x: 30, y: 1180, w: 880, h: 228};

export const DIRECTION: Record<string, Direction> = {
  d01: {
    scenes: [
      // the hook's ums, underlined; the rows come with the next beat
      {els: [wait('words', WAIT_TEXT)]},
      {els: [ROW_FILLERS(), ROW_PAUSING({enter: {word: 'pauses', dt: -0.1}}), ROW_PACE({enter: {word: 'pace', dt: -0.1}})], gap: 14},
      {els: [glance('score', G_FULL)]},
      // posts review 3, L4: 750 wide as in d09, the topic above y 1248 and Start, which the caption names, under it
      {els: [TODAY({crop: {...TODAY_X, y: 390, h: 720}, taps: [{at: {word: 'Start', dt: 0.05}, xy: TODAY_START}]})], zone: 'band', align: 'top'},
      {els: [recorder()], zone: 'band'},
      // review 1, H3: one card under the allowance line, never three takes in a row
      {els: [glance('score-end', G_NUM, 3.3)]},
      {els: [glance('score-end', G_NUM, 3.3), PILL]},
    ],
  },

  d02: {
    scenes: [
      {els: [draw('pace', 'pace', [840, 330], {drawIn: true})]},
      {els: [draw('pace', 'pace', [840, 330], {})]},
      // the app's own row says the 90
      {els: [ROW_PACE_SCORE()]},
      {els: [draw('pace', 'pace', [840, 410], {marker: 145, tag: '145', example: true})], noType: true},
      // posts review 3, M1: one line of type, the answer ("170: Pace 70 before the +10"), over the caption; "Example" under the axis
      {els: [draw('pace', 'pace', [840, 410], {marker: 170, tag: '170', example: true})]},
      // the post ends on its answer: the 170 marker under the pill, the line held above the caption
      {els: [draw('pace', 'pace', [840, 410], {marker: 170, tag: '170', example: true}), PILL]},
    ],
  },

  d03: {
    scenes: [
      {els: [wait('words', WAIT_TEXT)]},
      {els: [wait('words', WAIT_TEXT, 0, {rings: WAIT_FILLERS.map((box, i) => ({box, at: 0.3 + 0.35 * i, pad: 2, mark: true}))})]},
      // review 1, M6: the timestamps, one chip a filler
      {els: [card('hear', EVERY.src, EVERY.px, {crop: EVERY_CHIPS, ring: {box: HEAR_FIRST, at: 0.5, radius: 999, pad: 0}, nums: true})]},
      {els: [WARMUP(), PILL]},
    ],
  },

  d04: {
    scenes: [
      // review 1, H1: Demos is on screen when his line is; his bubble in the payoff band, Demos under it
      {els: [idle()], text: 'quote', zone: 'band', align: 'top'},
      {els: [recorder(4.2)], zone: 'band', align: 'top'},
      {els: [idle({drift: 0.06, ring: {box: IDLE_CHIP, at: {word: 'moment', dt: -0.1}, pad: 0}})], zone: 'band', align: 'top'},
      {els: [idle({ring: {box: IDLE_CUE, at: {word: 'tomorrow.', dt: -0.2}, radius: 30, pad: 8}})], zone: 'band', align: 'top'},
      {els: [idle(), PILL], zone: 'band'},
    ],
  },

  d05: answerThis('d05'),
  d13: answerThis('d13'),
  d22: answerThis('d22'),

  d06: {
    scenes: [
      {els: [glance('glance', G_FULL)]},
      // the bubble names the ums; the lowest row lands under it on "lowest"
      {els: [glance('glance', G_BUBBLE, 0, {maxW: 720}), ROW_FILLER_CONTROL({enter: {word: 'lowest.', dt: -0.1}})], gap: 16},
      {els: [WARMUP()]},
      {els: [ANSWER()], zone: 'band', align: 'top'},
      {els: [ANSWER(), PILL], zone: 'band'},
    ],
    // posts review 3, M4: the cover's hook is the warm-up ("your sentence, minus the um"), so the cover shows that card
    coverEls: [WARMUP()],
  },

  d07: {
    scenes: [
      {els: [draw('line', 'fillerLine', [840, 420], {drawIn: true})]},
      {els: [draw('line', 'fillerLine', [840, 420], {highlight: true})]},
      {els: [draw('line', 'fillerLine', [840, 420], {lit: true})], noType: true},
      // the app's row says 15, and the line drops its point on 6.8
      {els: [ROW_FILLER_CONTROL({enter: {scene: 3, dt: 0.45}}), draw('line', 'fillerLine', [840, 250], {lit: true, point: [6.8, 15], pointAt: 1.6})], noType: true, gap: 16},
      {els: [ROW_FILLER_CONTROL(), PILL]},
    ],
  },

  d09: {
    scenes: [
      // review 1, M7: the recorder, full width, the clock running from frame 0
      {els: [recorder()], zone: 'band', align: 'top'},
      // the topic is this beat's payoff, above y 1248; Start may run on into the band (d01 too, posts review 3, L4)
      {els: [TODAY({drift: 0.04, crop: {...TODAY_X, y: 370, h: 900}})], zone: 'band', align: 'top'},
      {els: [wait('rows', WAIT_ROWS, 0, {maxW: 740, nums: true})]},
      {els: [glance('score', G_NUM, 3.3), PILL]},
    ],
  },

  d11: {
    scenes: [
      // posts review 3, M4: the hook is the take's own first line, "Every recording can earn three stars", over the stars stamping;
      // "Under 4 slips on a 62 second recording" waits for star three's beat, where the card says it
      {els: [glance('score', G_FULL)]},
      {els: [glance('score', G_FULL, 0, {ring: {box: G_STAR[0], radius: 999, pad: 8}})]},
      {els: [glance('score', G_FULL, 0, {ring: {box: G_STAR[1], radius: 999, pad: 8}})]},
      {els: [glance('score', G_FULL, 0, {ring: {box: G_STAR[2], radius: 999, pad: 8}})]},
      {els: [wait('words', WAIT_TEXT, 1.0)], noType: true},
      {els: [card('one-star', RUNBACK.src, RUNBACK.px, {crop: RB_SCORE, ring: {box: RB_AWAY, at: {word: 'one', n: 1, dt: 0}, radius: 40, pad: 6}, nums: true})]},
      // review 1, H3: the post ends on the 646 card, never on a different take's three stars
      {els: [glance('score', G_NUM, 3.3), PILL]},
    ],
  },

  d15: {
    scenes: [
      {els: [draw('seven', 'seven', [840, 440], {scores: [640, 662, 701, 615, 688, 650, 671]})]},
      {els: [glance('score', G_NUM, 0.6, {arrow: {to: G_NOTCH, at: {word: 'notch', dt: -0.05}}})]},
      // review 1, M5: the screen's own "by how much"
      {els: [glance('score', G_NUM, 0.6, {ring: {box: G_LINE, at: {word: 'much.', dt: -0.3}, radius: 999, pad: 10}})], noType: true},
      {els: [glance('score', G_NUM, 0.6), PILL]},
    ],
  },

  d17: {
    scenes: [
      {els: [card('rb', RUNBACK.src, RUNBACK.px, {crop: RB_SCORE, ...FIRST, ring: {box: RB_AWAY, at: 0.5, radius: 40, pad: 6}, nums: true})]},
      // the view pans down to Demos's bubble: the slips it counted
      {els: [card('rb', RUNBACK.src, RUNBACK.px, {crop: RB_BUBBLE, nums: true})]},
      // review 1, M13: the button itself
      {els: [card('rb-way', RUNBACK.src, RUNBACK.px, {crop: RB_WAY, ring: {box: RB_BUTTON, at: 0.5, radius: 999}})]},
      {els: [card('rb', RUNBACK.src, RUNBACK.px, {crop: RB_STARS, maxW: 700, ring: {box: RB_AWAY, at: -10, radius: 40, pad: 6}, nums: true}), PILL]},
    ],
  },

  d21: {
    scenes: [
      {els: [draw('split', 'split', [840, 100], {leftLabel: '500 counted', rightLabel: '500 judged', left: weights('d21', 1), right: weights('d21', 2)})]},
      // review 1, M3: the weights alone; no card with a second number for Pausing
      {els: [draw('split', 'split', [840, 412], {leftLabel: '500 counted', rightLabel: '500 judged', left: weights('d21', 1), right: weights('d21', 2), showLeft: true})], noType: true},
      {
        els: [draw('split', 'split', [840, 412], {leftLabel: '500 counted', rightLabel: '500 judged', left: weights('d21', 1), right: weights('d21', 2), showLeft: true, showRight: true, dimLeft: true})],
        noType: true,
      },
      // review 1, M12: the caption says it; the picture shows a judged score and a read that quotes the take.
      // Posts review 3, M2: the read is its quote alone, re-broken from the capture's pixels, the quoted words marked on "quote"
      {
        els: [
          card('judged', YOUR_SCORES.src, YOUR_SCORES.px, {crop: JUDGED_ROW, maxW: 640, nums: true}),
          READ_QUOTE({ring: {box: {x: 46, y: 164, w: 420, h: 48}, at: {word: 'quote', dt: -0.1}, pad: 4, mark: true}}),
        ],
        noType: true,
        gap: 16,
      },
      {els: [draw('split', 'split', [840, 100], {leftLabel: '500 counted', rightLabel: '500 judged', left: weights('d21', 1), right: weights('d21', 2)}), PILL]},
    ],
  },

  // ---- posts with screens captured for them (public/app/cap, README "Captures") ----

  d14: {
    // Q&A's screens carry no result number, so no "Example numbers" (review 2, L4); Demos and the wave may use the bottom band
    scenes: [
      // listening at 0:10, then "Says who?" pops in at 0.4 s (Math.random pinned, posts.json d14)
      {els: [card('qa', 'app/cap/qa-cut.mp4', [1170, 970], {video: {keys: [{at: -0.02, clip: 0}], holdFrame: 118}})], zone: 'band', align: 'top'},
      // posts review 3, M3: the whole wave shows, 30 px under the card's top (its bars run y 66 to 425), never cut off by the edge
      {els: [card('qa', 'app/cap/qa-cut.mp4', [1170, 970], {crop: QA_WHOLE, video: {keys: [{at: -0.02, clip: 0}], holdFrame: 118}})], zone: 'band', align: 'top'},
      // review 1, M13: the three cut-ins in Demos's own bubble, a second each (qa-lines.mp4 is cut from the same region as qa-cut.mp4)
      {els: [card('lines', 'app/cap/qa-lines.mp4', [1170, 970], {crop: QA_WHOLE, video: {keys: [{at: 0, clip: 0}], holdFrame: 118}})], zone: 'band', align: 'top'},
      {els: [card('after', 'app/cap/qa-after.jpg', [1170, 970])], zone: 'band', align: 'top'},
      {els: [card('top', 'app/cap/qa-top.jpg', [1170, 780]), PILL], noType: true, zone: 'band'},
    ],
  },

  d19: {
    scenes: [
      // posts review 2, M2: the hook is every um to the second, so frame 0 is Hear it back's chips
      {els: [card('hear', 'app/cap/sheet-hear.jpg', [1086, 948], {crop: {x: 40, y: 385, w: 960, h: 470}, ...FIRST, nums: true})]},
      // the marked transcript, scrolled to the vague "really"; the mask takes the marks with the words (review 2, L1).
      // Posts review 3: both ends are set in the gaps between lines (30 to 540, 855 to 1365 of the file's rows), so once the scroll
      // stops its masks clear and every line shows whole (L2); a transcript carries no "Example numbers" (L6)
      {els: [card('words', 'app/cap/sheet-words.jpg', [1170, 1410], {crop: {x: 0, y: 30, w: 1170, h: 510}, scrollTo: {x: 0, y: 855, w: 1170, h: 510}, settle: true})]},
      {
        els: [
          card('scores', 'app/cap/sheet-scores.jpg', [784, 1226], {
            crop: {x: 30, y: 255, w: 700, h: 440},
            rings: [
              {box: {x: 478, y: 284, w: 104, h: 46}, at: {word: 'Strong,'}, radius: 999, pad: 6},
              {box: {x: 488, y: 598, w: 94, h: 46}, at: {word: 'Okay,'}, radius: 999, pad: 6},
              {box: {x: 393, y: 470, w: 189, h: 46}, at: {word: 'Work'}, radius: 999, pad: 6},
            ],
            nums: true,
          }),
        ],
      },
      {els: [card('hear', 'app/cap/sheet-hear.jpg', [1086, 948], {crop: {x: 40, y: 385, w: 960, h: 470}, ring: {box: {x: 72, y: 408, w: 274, h: 124}, at: {word: 'moment.', dt: -0.2}, pad: 0}, nums: true})]},
      {els: [card('hear', 'app/cap/sheet-hear.jpg', [1086, 948], {crop: {x: 40, y: 390, w: 960, h: 160}, nums: true}), PILL]},
    ],
  },

  d23: {
    scenes: [
      // review 1, M12: the hook is the claim, so the first picture is Hostile's door and Demos, not the claim card
      // from 34 px under "Practice": the drift's 5% push keeps the "Hostile Q&A" eyebrow (189 to 221) inside the card (posts review 3, look loop)
      {els: [card('lobby', 'app/cap/hostile-claim.jpg', [1170, 2532], {crop: {x: 0, y: 120, w: 1170, h: 1170}, ...FIRST})], zone: 'band', align: 'top'},
      {
        els: [
          // from the claim card's own top line (1531): Demos's feet end at 1530, so none of them shows (posts review 3, L3)
          card('claim', 'app/cap/hostile-claim.jpg', [1170, 2532], {
            crop: {x: 30, y: 1531, w: 1100, h: 744},
            ring: {box: {x: 52, y: 2112, w: 252, h: 140}, at: {word: '60'}, radius: 40, pad: 4},
          }),
        ],
      },
      // review 1, M2: the question with its header, padding round every edge
      {els: [card('question', 'app/cap/hostile-question.jpg', [1170, 2532], {crop: {x: 30, y: 170, w: 1110, h: 790}})]},
      // posts review 3, M2: the verdict's first row and the words it quotes, re-broken so the quote stands at 40 px or more
      {els: [VERDICT_QUOTE()]},
      {els: [VERDICT_QUOTE(), PILL]},
    ],
  },

  d26: {
    scenes: [
      {els: [card('lesson', 'app/cap/lesson.jpg', [1170, 2532], {crop: {x: 0, y: 90, w: 1170, h: 990}, ...FIRST})], zone: 'band', align: 'top'},
      // the view pans down the lesson to its three practices
      // posts review 3, L1: it ends in the gap above "No notes" (2116 to 2151), so no line is cut at the edge
      {els: [card('lesson', 'app/cap/lesson.jpg', [1170, 2532], {crop: {x: 0, y: 1556, w: 1170, h: 578}})], noType: true},
      {
        // review 2, M1: the chips have their own row, 24 px under the label, the list 28 px under them
        els: [
          // the five chips wrap to three rows: the box holds all three, so none rises into the label
          draw('chips', 'chips', [840, 260], {names: chipNames('d26', 2), tones: [TONE.pause, TONE.fillers, TONE.repairs, TONE.pace, TONE.range]}),
          // from the gap above "Pausing" to "Variety" standing whole
          card('list', 'app/cap/lessons-list.jpg', [1170, 5733], {crop: {x: 0, y: 1105, w: 1170, h: 900}, scrollTo: {x: 0, y: 4560, w: 1170, h: 900}, nums: true}),
        ],
        noType: true,
        zone: 'band',
        align: 'top',
      },
      {els: [card('lesson', 'app/cap/lesson.jpg', [1170, 2532], {crop: {x: 0, y: 90, w: 1170, h: 990}}), PILL], noType: true, zone: 'band'},
    ],
  },

  d27: {
    scenes: [
      // review 1, H2: recaptured on a Sunday, so the week strip lights all seven. The flame lights on frame 8 (a picture, 'band');
      // the view then pans down to "7 days running", the week and the freeze, each in the payoff band (review 2, H1)
      {els: [streak(ST_FLAME)], zone: 'band', align: 'top'},
      {els: [streak(ST_SEVEN, {nums: true})]},
      {els: [streak(ST_WEEK, {nums: true})]},
      {els: [streak(ST_FLAME), PILL], zone: 'band'},
    ],
  },

  d30: {
    // the Weekly boss's own screens: a topic, a clock and a rule, no result number (review 2, L4)
    scenes: [
      // the reading clock ticks at 0.4 s, then once a second: Demos and the clock, inside the blue card
      {els: [card('read', 'app/cap/boss-read.mp4', [1170, 1080], {crop: {x: 76, y: 470, w: 1028, h: 572}, video: {keys: [{at: -0.02, clip: 0}], holdFrame: 239}})]},
      {els: [card('notes', 'app/cap/boss-read-full.jpg', [1170, 2532], {crop: {x: 0, y: 700, w: 1170, h: 560}, scrollTo: {x: 0, y: 1255, w: 1170, h: 560}})], noType: true},
      // posts review 3, L5: under the topic's blue card (it ends at 1130), never through it: "Notes are gone. 90 seconds, from memory." (62 to 847, 1224 to 1363)
      {els: [card('speak', 'app/cap/boss-speak.jpg', [1170, 2532], {crop: BOSS_NOTES_GONE})], noType: true},
      // review 1, M12: the rule once, in the app's own words; the caption reads it. Posts review 3, M2: re-broken from the capture's pixels at 40 px or more
      {els: [RULE_QUOTE()], noType: true},
      {els: [card('speak', 'app/cap/boss-speak.jpg', [1170, 2532], {crop: BOSS_NOTES_GONE}), PILL], noType: true},
    ],
  },
};
