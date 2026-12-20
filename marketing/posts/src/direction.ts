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
const WARMUP_SRC = {src: 'app/b7-warmup.png', px: [1098, 384] as [number, number]};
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
  // The clock runs from frame 0 (review 1, H1) and keeps counting under the end card: a sweep back to 1:00 there read as a jump (posts review final, L8).
  // The prompt card is the payoff and ends above y 1248 even under the pill; the clock under it is a picture ('band').
  return {
    scenes: [
      {els: [draw('prompt', 'prompt', [840, 670], {prompt, ringAt: 0})], skipLines: [1], zone: 'band', align: 'top'},
      {els: [draw('prompt', 'prompt', [840, 670], {prompt, ringAt: 0})], text: 'ask', zone: 'band', align: 'top'},
      {els: [draw('prompt', 'prompt', [840, 670], {prompt, ringAt: 0}), PILL], text: 'ask', zone: 'band'},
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
/**
 * d04's opener (posts review final, H1): the glance landing from frame 38, Demos already in and his bubble about to
 * pop in (41 to 48), on to its last frame (101), then Demos at rest breathing on from glance-idle's first frame.
 */
const landing = (): El =>
  card('demos', R3_GLANCE.src, R3_GLANCE.px, {crop: IDLE_DEMOS, video: {keys: [{at: -0.02, clip: 38 / 30}], then: {src: R3_IDLE.src, at: 100 / 30, hold: 149}}, nums: true});

/** Today's card at 3x, cut to the topic and Start (the eyebrow and Another topic left out, so the topic stands above y 1248). Inside the blue card's edges (x 60 to 1109), so no white shows at either side (posts review 3, L4). */
const TODAY_X = {x: 62, w: 1046};
const TODAY = (more: Partial<El> = {}) => card('today', 'app/r3/today.jpg', [1170, 1300], {crop: {...TODAY_X, y: 340, h: 770}, ...more});
/**
 * The topic and Start alone: from 55 px over "Whether" (405) to 31 px under the button (934 to 1077), so the
 * card fits the payoff band whole and Start, which the caption names, ends above y 1248 (posts review final, M3).
 */
const TODAY_TOPIC_START: Box = {...TODAY_X, y: 350, h: 758};
/** On the label "Start" (530 to 641, 989 to 1020), not the button's end. */
const TODAY_START: [number, number] = [585, 1005];

/** The walk's recorder at 2x: clock, tip, wave, Demos listening (b3-walk, recording from 3.83 s; from 4.15 the topic card has settled above the crop). A picture: the clock on top, the wave and Demos under it. */
const RECORDER: Box = {x: 0, y: 440, w: 780, h: 860};
const recorder = (from = 4.15, more: Partial<El> = {}): El => card('recorder', WALK.src, WALK.px, {crop: RECORDER, video: {keys: [{at: -0.02, clip: from}]}, ...more});

/** Q&A's listening screen, full width from 0,990 of the 3x frame (qa-cut.mp4, qa-lines.mp4): the whole wave (bars from x 60, y 66), 44 px clear of the top (about 30 on the post), the bubble and Demos (posts review 3, M3). */
const QA_WHOLE: Box = {x: 22, y: 22, w: 1126, h: 938};

/** Every number at 3x: Demos's read (it quotes the take) and Hear it back's chips. */
const EVERY = {src: 'app/r3/every-number.jpg', px: [1170, 2532] as [number, number]};
/** Hear it back's seven chips alone, inside the card's own edges (63 and 1104): chips 114 to 992, 1644 to 2087 (posts review final, H1). */
const CHIPS_TIGHT: Box = {x: 74, y: 1612, w: 958, h: 506};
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
/** The bubble and its whole tail (it ends at 1238, Demos's ears start at 1270), so no stub of the tail is cut at the edge (posts review 3, L7); 12 px of room under the tail's tip (posts review final, L10). */
const RB_BUBBLE: Box = {x: 50, y: 958, w: 1070, h: 310};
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

/**
 * The warm-up's head and the sentence it quotes, "Pause where “um” was" over
 * "“So my take on university is ‖ it / depends what you want from it.”", set
 * from the card's own pixels at about 46 px (posts review final, M2: the
 * whole card at 720 wide set them at 30). No result number, so no "Example
 * numbers" (b7-warmup.png rows: head 94 to 132 at 28 to 606; quote 178 to
 * 222 at 26 to 762, 241 to 285 at 26 to 728; the pause mark 666 to 692).
 */
const WARM_QUOTE = (more: Partial<El> = {}) =>
  quote(
    'warm',
    WARMUP_SRC.src,
    WARMUP_SRC.px,
    [824, 250],
    [
      {box: {x: 18, y: 86, w: 598, h: 54}, at: [36, 22]},
      {box: {x: 16, y: 170, w: 756, h: 60}, at: [34, 106]},
      {box: {x: 16, y: 234, w: 722, h: 58}, at: [34, 170]},
    ],
    more,
  );
/** The warm-up's pause mark in WARM_QUOTE's canvas px. */
const WARM_PAUSE: Box = {x: 682, y: 114, w: 26, h: 32};

/**
 * d01's opener (posts review final, H1): the take's first sentence from the
 * wait's own still (wait-words.jpg, frame 128 of wait.mp4), re-broken at word
 * spaces into three rows at about 53 px, "um" cut above its underline so the
 * mark can draw itself (line 1: So 62, university 438 to 680, is, 700 to 747,
 * um 765 to 843 over its mark at 114 to 121, it 876 to 905; line 2: depends
 * 62, what 288 to 409, you 427, it. to 851).
 */
const OPENING_WORDS = (more: Partial<El> = {}) =>
  quote(
    'opening',
    'app/r3/wait-words.jpg',
    [1170, 1560],
    [714, 272],
    [
      {box: {x: 50, y: 56, w: 642, h: 68}, at: [36, 22]},
      {box: {x: 692, y: 56, w: 64, h: 68}, at: [40, 102]},
      {box: {x: 758, y: 56, w: 88, h: 56}, at: [106, 102]},
      {box: {x: 846, y: 56, w: 66, h: 68}, at: [194, 102]},
      {box: {x: 50, y: 133, w: 371, h: 68}, at: [262, 102]},
      {box: {x: 415, y: 133, w: 448, h: 68}, at: [36, 182]},
    ],
    more,
  );
/** "um"'s own mark in OPENING_WORDS's canvas px (765 to 843 at 114 to 121 in the file). */
const OPENING_UM: Box = {x: 113, y: 160, w: 78, h: 8};

/**
 * d19: Your scores' three rows, each its name, band word, score and bar, from
 * the capture's own pixels, stacked without Pausing's open line, so the band
 * words the caption names stand about 714 wide instead of 573 (posts review
 * final, L6; sheet-scores.jpg rows: 283 to 349, 468 to 534, 595 to 661).
 */
const SCORE_ROWS = (more: Partial<El> = {}) =>
  quote(
    'scores',
    'app/cap/sheet-scores.jpg',
    [784, 1226],
    [680, 341],
    [
      {box: {x: 60, y: 272, w: 660, h: 85}, at: [10, 18]},
      {box: {x: 60, y: 457, w: 660, h: 85}, at: [10, 128]},
      {box: {x: 60, y: 584, w: 660, h: 85}, at: [10, 238]},
    ],
    {nums: true, ...more},
  );

/**
 * d03: the wait's own Fillers row, its tick and name (56 to 280) and its value "7, first at 0:02" (807 to 1109,
 * 1220 to 1264 in wait-words.jpg) set side by side at about 53 px instead of 31 across the full row (posts review final, H1).
 */
const FILLERS_COUNT = (more: Partial<El> = {}) =>
  quote(
    'count',
    'app/r3/wait-words.jpg',
    [1170, 1560],
    [678, 112],
    [
      {box: {x: 56, y: 1206, w: 224, h: 72}, at: [30, 20]},
      {box: {x: 796, y: 1206, w: 324, h: 72}, at: [324, 20]},
    ],
    {nums: true, ...more},
  );
/** "7, first at 0:02" in FILLERS_COUNT's canvas px. */
const FILLERS_VALUE: Box = {x: 331, y: 30, w: 310, h: 52};

/** d30: the recording screen's "Notes are gone. 90 seconds, from memory.", cut under the topic's blue card (posts review 3, L5); 880 wide, so "memory." ends by x 865 on the post. */
const BOSS_NOTES_GONE: Box = {x: 30, y: 1180, w: 880, h: 228};

// ---- h01: stop pausing mid-sentence (the high-quality series) -----------
//
// Hear it back on the ad's round 1 Every number sheet (cap/sheet-hear.jpg,
// 1086x948, the made-up account's 124-word take). Rows of the file: the title
// and the filler key 65 to 101, the legend 141 to 176, the play button and
// track 234 to 365 (the track 252 to 347), the chips from 402. The legend:
// the sage swatch 72 to 107 and "between sentences" 122 to 484; the grey
// swatch 522 to 557 and "mid-sentence" 573 to 827. The track's marks: the
// playhead 240 to 245, sage 261 to 266 (a pink tick at 267), grey 435 to
// 443, sage 642 to 653 and 807 to 818, seven pink filler ticks.

const HEAR = {src: 'app/cap/sheet-hear.jpg', px: [1086, 948] as [number, number]};
/** From the gap over the legend (it starts at 141, the filler key ends at 101) to the gap under the track (365; the chips start at 402), inside the card's edges (23, 1062): no filler key, no chip, so no example number. */
const HEAR_TRACK: Box = {x: 40, y: 120, w: 1006, h: 264};
/** A capsule round each mark, taller than the track (252 to 347) so it reads as a ring on the mark and never as the playhead beside the first. */
const MARK = (x0: number, x1: number): Box => ({x: x0 - 1, y: 238, w: x1 - x0 + 3, h: 124});
/** Tight (pad 0): the first sage mark stands 15 px (file) right of the playhead, so its ring keeps about 6 px (video) clear of it. */
const HEAR_RINGS = [
  {box: MARK(261, 266), at: {word: 'Green', dt: -0.08}, radius: 999, pad: 0},
  {box: MARK(642, 653), at: {word: 'Green', dt: 0.22}, radius: 999, pad: 0},
  {box: MARK(807, 818), at: {word: 'Green', dt: 0.52}, radius: 999, pad: 0},
  {box: MARK(435, 443), at: {word: 'grey', dt: -0.08}, radius: 999, pad: 0},
];
/**
 * The track (x 246 to 846, y 252 to 348) veiled in the stage's white from "marks" on, holes cut on the four marks the
 * voice names (sage 261 to 266, grey 435 to 443, sage 642 to 653 and 807 to 818): the seven pink filler ticks, whose
 * key the crop leaves out, fall back, and the grey mark, nearly the track's own sand, reads (h01 review of 20 Dec).
 */
const HEAR_VEIL = {
  box: {x: 246, y: 252, w: 600, h: 96},
  holes: [
    {x: 261, y: 252, w: 6, h: 96},
    {x: 435, y: 252, w: 9, h: 96},
    {x: 642, y: 252, w: 12, h: 96},
    {x: 807, y: 252, w: 12, h: 96},
  ],
  at: {word: 'marks', dt: -0.1},
  opacity: 0.55,
};
/** 730 wide, so the clock's "0:00" (1011 in the file) ends by x 880 on the post, as a right-aligned value must (README, "Width"). */
const hearTrack = (more: Partial<El> = {}): El => card('hear', HEAR.src, HEAR.px, {crop: HEAR_TRACK, rings: HEAR_RINGS, veil: HEAR_VEIL, maxW: 730, ...more});
/** The legend's own pixels: a swatch and its words, set at about 56 px (the file's 41 px type, about 1.4x). */
const legend = (key: string, box: Box, width: number, more: Partial<El> = {}): El =>
  quote(key, HEAR.src, HEAR.px, [box.w + 24, box.h + 24], [{box, at: [12, 12]}], {maxW: width, ...more});
const BETWEEN: Box = {x: 64, y: 134, w: 428, h: 50};
const MID: Box = {x: 514, y: 134, w: 322, h: 50};
/** h01's line (src/draws.tsx PauseLine), one element from the hook to the instruction, so it moves rather than leaves. */
const pauseLine = (stage: string, h: number, props: Record<string, unknown> = {}): El => draw('line', 'pauseLine', [840, h], {stage, ...props});

/** h01's bed: public/audio/h01-bed.flac (launch scratch hq01/build_bed.py) and its chord onsets (rv1fix/onsets.py on that file). */
const H01_BED = {
  src: 'audio/h01-bed.flac',
  // the file opens on its own pickup (bar 3's sustained G, faded in over 30 ms), so the bed sounds from frame 0
  fadeIn: 0,
  onsets: [0.52, 1.85, 3.09, 3.85, 5.65, 8.31, 9.52, 10.92, 13.52, 16.13, 18.74, 21.35, 22.01, 23.96, 26.57, 29.17, 30.66, 31.79],
};

export const DIRECTION: Record<string, Direction> = {
  h01: {
    scenes: [
      // the hook: the sentence stops at "one", the band in the mid-sentence stone growing after it from frame 0 and its
      // tenths counting 0.2s to 1.4s as the hook is said; the line near the size it keeps later, the hook's type over it
      {els: [pauseLine('stall', 240, {size: 80})]},
      // "thing" lands on "Take", its stop drops on "stop.", the band slides past it and turns sage; then the legend's own sage key
      {els: [pauseLine('land', 240, {size: 80}), legend('key', BETWEEN, 520, {enter: {word: 'stop.', n: 2, dt: 0.5}})], gap: 34},
      // the before and the after: the line is the caption, so the captions step aside and the stack stands in the text box and band
      {els: [legend('label-mid', MID, 470), pauseLine('before', 385, {beat: 2, size: 88})], noType: true, noCaptions: true, zone: 'full', gap: 44},
      {els: [legend('label-between', BETWEEN, 620), pauseLine('after', 385, {beat: 3, size: 88})], noType: true, noCaptions: true, zone: 'full', gap: 44},
      // the two rows stacked on "one", their two 1.4s labels the only note (the beat sets no line of its own)
      {els: [pauseLine('both', 300, {size: 80})]},
      // the instruction: captioned up to "finish", then its two lines typed where the captions stand, each on its word
      {
        els: [pauseLine('count', 196, {size: 78})],
        text: 'said',
        noCaptions: {from: {word: 'finish', dt: -0.08}},
        lineAt: [{word: 'finish', dt: -0.08}, {word: 'count', dt: -0.08}],
      },
      // the app itself: three sage marks ringed on "Green ones score", the grey one on "grey ones cost you"
      {els: [hearTrack()]},
      // the end card: the listing's name, "Free on the App Store" at the captions' size and, on Instagram, "Link in bio",
      // each on its word and held to the last frame (no captions: they would say the same twice); the pill over the track
      {els: [hearTrack(), PILL], text: 'card', noCaptions: true, lineAt: [null, {word: 'free', dt: -0.08}, {word: 'Link', dt: -0.08}]},
    ],
    bed: H01_BED,
    // the bed holds its ducked level through both silences, as if words were spoken, so the two are heard alike
    duckHold: [
      [{word: 'one', n: 1}, {word: 'thing.', n: 1}],
      [{word: 'thing.', n: 2}, {word: 'The', n: 2}],
    ],
  },

  d01: {
    scenes: [
      // posts review final, H1: the underline is the hero. The take's first sentence at about 53 px, its rows rising in
      // from frame 0, the "um" mark drawing itself under the word at 0.3 s; the rows come with the next beat
      {els: [OPENING_WORDS({enter: -0.18, rise: true, drift: 0.04, rowsIn: {at: -0.15, step: 0.12}, ring: {box: OPENING_UM, at: 0.3, underline: true}})]},
      {els: [ROW_FILLERS(), ROW_PAUSING({enter: {word: 'pauses', dt: -0.1}}), ROW_PACE({enter: {word: 'pace', dt: -0.1}})], gap: 14},
      {els: [glance('score', G_FULL)]},
      // posts review final, M3: the topic and Start, which the caption names and the tap lands on, both in the payoff band
      {els: [TODAY({crop: TODAY_TOPIC_START, taps: [{at: {word: 'Start', dt: 0.05}, xy: TODAY_START}]})]},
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
      // the post ends on its answer: the 170 marker under the pill, the line held above the caption. Posts review final, L3:
      // the drawing folds to its compact form (the tag beside the marker, "Example" in the unit's place), so it keeps about 700 wide
      {els: [draw('pace', 'pace', [840, 290], {marker: 170, tag: '170', example: true, compact: 1}), PILL]},
    ],
  },

  d03: {
    scenes: [
      // posts review final, H1: the hook says "timestamped", so frame 0 is Hear it back's chips, one a filler with its second,
      // the first ringed at 0.4 s (never d01's opener again; the cover follows)
      {els: [card('hear', EVERY.src, EVERY.px, {crop: CHIPS_TIGHT, ...FIRST, ring: {box: HEAR_FIRST, at: 0.4, radius: 999, pad: 0}, nums: true})]},
      {els: [wait('words', WAIT_TEXT, 0.3, {rings: WAIT_FILLERS.map((box, i) => ({box, at: 0.3 + 0.35 * i, pad: 2, mark: true}))})]},
      // the wait's own count, "Fillers 7, first at 0:02", its value ringed
      {els: [FILLERS_COUNT({ring: {box: FILLERS_VALUE, at: 0.35, radius: 999, pad: 8}})]},
      // posts review final, M2: the sentence the end line names, at about 46 px under the pill
      {els: [WARM_QUOTE(), PILL]},
    ],
  },

  d04: {
    scenes: [
      // review 1, H1: Demos is on screen when his line is; his bubble in the payoff band, Demos under it
      // posts review final, H1: frame 0 is the bubble popping in over Demos, never the held frame
      {els: [landing()], text: 'quote', zone: 'band', align: 'top'},
      {els: [recorder(4.2)], zone: 'band', align: 'top'},
      {els: [idle({drift: 0.06, ring: {box: IDLE_CHIP, at: {word: 'moment', dt: -0.1}, pad: 0}})], zone: 'band', align: 'top'},
      // posts review final, L10: 4 px tighter, clear of the chip above and the bubble's edge below
      {els: [idle({ring: {box: IDLE_CUE, at: {word: 'tomorrow.', dt: -0.2}, radius: 30, pad: 4}})], zone: 'band', align: 'top'},
      {els: [idle(), PILL], zone: 'band'},
    ],
  },

  d05: answerThis('d05'),
  d13: answerThis('d13'),
  d22: answerThis('d22'),

  d06: {
    scenes: [
      // posts review final, M2: the hook names the warm-up, so frame 0 is the warm-up, its sentence at about 46 px (the cover too)
      {els: [WARM_QUOTE({...FIRST, ring: {box: WARM_PAUSE, at: 0.5, radius: 12, pad: 6, mark: true}})]},
      // the score counts up as Ethos picks; the lowest measure's row lands under it on "the measure that scored lowest"
      {els: [glance('glance', G_NUM, 0, {maxW: 520}), ROW_FILLER_CONTROL({enter: {word: 'measure', dt: -0.1}})], gap: 18},
      // the warm-up again, the pause marked on "pause marked"
      {els: [WARM_QUOTE({ring: {box: WARM_PAUSE, at: {word: 'pause', dt: -0.1}, radius: 12, pad: 6, mark: true}})]},
      {els: [ANSWER()], zone: 'band', align: 'top'},
      {els: [ANSWER(), PILL], zone: 'band'},
    ],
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
      // posts review final, L4: the halves draw themselves from frame 0
      {els: [draw('split', 'split', [840, 100], {leftLabel: '500 counted', rightLabel: '500 judged', left: weights('d21', 1), right: weights('d21', 2), drawIn: true})]},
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
      // posts review final, L6: the three rows stacked at about 714 wide, each band word ringed 8 px clear on its own word
      {
        els: [
          SCORE_ROWS({
            rings: [
              {box: {x: 424, y: 30, w: 94, h: 31}, at: {word: 'Strong,'}, radius: 999, pad: 8},
              {box: {x: 444, y: 247, w: 76, h: 33}, at: {word: 'Okay,'}, radius: 999, pad: 8},
              {box: {x: 345, y: 136, w: 174, h: 30}, at: {word: 'Work'}, radius: 999, pad: 8},
            ],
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
      // posts review final, L7: 38 px over "Question 1 of 2" (188) and 36 under "AI-generated question" (906 to 944), Demos's ears (1028) left out
      {els: [card('question', 'app/cap/hostile-question.jpg', [1170, 2532], {crop: {x: 30, y: 150, w: 1110, h: 830}})]},
      // posts review 3, M2: the verdict's first row and the words it quotes, re-broken so the quote stands at 40 px or more
      {els: [VERDICT_QUOTE()]},
      {els: [VERDICT_QUOTE(), PILL]},
    ],
  },

  d26: {
    scenes: [
      {els: [card('lesson', 'app/cap/lesson.jpg', [1170, 2532], {crop: {x: 0, y: 90, w: 1170, h: 990}, ...FIRST})], zone: 'band', align: 'top'},
      // the view pans down the lesson to its three practices
      // posts review final, L1: it ends in the white gap above "No notes" (2139 to 2151), under the third practice's badge and fill (to 2138)
      {els: [card('lesson', 'app/cap/lesson.jpg', [1170, 2532], {crop: {x: 0, y: 1556, w: 1170, h: 589}})], noType: true},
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
