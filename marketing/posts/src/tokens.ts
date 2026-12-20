// Ethos's look, read off the app (light theme), copied from the ad's
// marketing/video/src/tokens.ts (16 Dec) so this project never imports from
// a folder another round is still editing. Every value names its source.

export const W = 1080;
export const H = 1920;
export const FPS = 30;

/** Video px per CSS px of the app at 390 wide: the app's sizes, scaled. */
export const PX = W / 390;

/** app/globals.css, the light theme's roles. */
export const C = {
  ground: '#ffffff', // --color-ground (plain since #289)
  surface: '#f4f4f4', // --color-surface
  raised: '#ffffff', // --color-raised
  // The captures' white as Chromium encoded it (253): a card holding a
  // capture takes it, so no lighter rectangle shows round the picture.
  capture: '#fdfdfd',
  ink: '#201e1d', // --color-ink
  stone400: 'rgba(32, 30, 29, 0.66)', // --color-stone-400
  stone500: 'rgba(32, 30, 29, 0.72)', // --color-stone-500
  stone200: 'rgba(32, 30, 29, 0.12)', // a hairline track, the app's bar track at this scale
  cardEdge: 'rgba(32, 30, 29, 0.09)', // --color-card-edge
  terracotta500: '#c67139', // --color-terracotta-500: a moment's mark, the focus ring
  terracotta700: '#8f4d24', // --color-terracotta-700: accent TEXT, 7:1 on white
  sage600: '#6b7a51', // --color-sage-600: earned, and only earned
  amber: '#e0a81e', // the earned star's gold (DESIGN.md 2, --color-amber)
};

/**
 * The five traits' tones (app/globals.css [data-trait], light): the transcript
 * underlines a filler in Fillers' tone and waves a vague word in Variety's
 * (components/InteractiveTranscript.tsx; .tw[data-word-mark]).
 */
export const TONE = {
  pause: '#2f5fe0',
  fillers: '#d62f68',
  repairs: '#b06f00',
  pace: '#0d8457',
  range: '#7048e6',
};

/** app/globals.css --radius-card 16 and --radius-sheet 20, scaled. */
export const R = {
  card: 16 * PX,
  sheet: 20 * PX,
};

/** app/globals.css --shadow-2 and --shadow-3 (light), scaled by PX. */
export const SHADOW = {
  card: `0 ${2 * PX}px ${4 * PX}px rgba(0, 0, 0, 0.06), 0 ${14 * PX}px ${32 * PX}px rgba(0, 0, 0, 0.12)`,
  lifted: `0 ${4 * PX}px ${8 * PX}px rgba(0, 0, 0, 0.08), 0 ${24 * PX}px ${48 * PX}px rgba(0, 0, 0, 0.16)`,
};

/** A card's 1px hairline in the app, at video scale. */
export const EDGE = `inset 0 0 0 2px ${C.cardEdge}`;

/** The stage: plain white, falling to the surface step at the corners (the ad's GROUND). */
export const GROUND = `radial-gradient(ellipse 78% 62% at 50% 40%, ${C.ground} 0%, ${C.ground} 38%, ${C.surface} 100%)`;

/** DESIGN.md 3: heavy letters tracked no tighter than -0.012em, numbers -0.005em. */
export const TRACK = -0.012;

/**
 * Where type and anything a viewer must read may stand on a 1080x1920 post
 * (launch/research.md section 4, the stricter of TikTok's template and
 * Meta's Reels margins; posts.json `safe`): in TEXT above y 840 and, below
 * it, left of TikTok's right rail (x 900 to 1080 from y 840) and above
 * `floor`, where both apps draw the username and caption. Posts review 2
 * (H1): a beat's payoff (a score, a row's value, a verdict, a rule) lands
 * in x 120 to 900, y 884 to 1248, its last glyph by x 880 (`readRight`).
 * Only a picture with nothing to read (Demos, a wave, the flame, the
 * recorder) may run on into the bottom band.
 */
export const SAFE = {
  text: {x0: 120, x1: 960, y0: 270, y1: 840},
  lower: {x0: 120, x1: 780, y0: 840, y1: 1248},
  floor: 1248,
  pictureRight: 900,
  readRight: 880,
};

/**
 * The layout every video post shares (review 1, H1; review 2, H1): the type
 * stands big in the middle third, bottom-anchored at `typeBottom` inside the
 * text box; the app's own screens stand under it, 750 wide and centred
 * (x 165 to 915), so a right-aligned value in a full-width capture ends by
 * x 880. A scene's stack fits the payoff band, y 884 to 1244 (`safeBottom`),
 * unless the scene is marked `zone: 'band'`: a picture with nothing to read
 * that may run on to y 1880. On a voiced post the captions take the type's
 * place once the hook has been read.
 */
export const LAYOUT = {
  /** Top of the text box: nothing typed above it. */
  textTop: 300,
  /** The type block's last line ends here (inside the text box, y 270 to 840). */
  typeBottom: 800,
  /** Pictures stand from here. */
  picTop: 884,
  /** A scene's stack ends here: the payoff band, above SAFE.floor (review 2, H1). */
  safeBottom: 1244,
  /** A `band` scene's picture may run on to here (nothing to read below SAFE.floor). */
  picBottom: 1880,
  /** The calmer part of the band: a small `band` stack centres in it. */
  picCalm: 1500,
  /** A picture's width: an app capture or a stage drawing, x 165 to 915 (review 2, H1). */
  picMax: 750,
  /** The type's measure: the text box, x 120 to 960. */
  stageMax: 840,
  gap: 28,
  /** On an end beat the pill stands here, the picture under it (review 2, H1). */
  pillTop: 876,
  /**
   * An end beat whose picture carries "Example numbers" lifts the pill to here
   * and sets the label between the pill and the picture, so it labels the
   * card rather than the address (posts review 3, L6); the picture keeps its
   * 240 px above y 1244.
   */
  pillTopLabelled: 836,
  /** "Example numbers": between the type and the picture, or under the pill on an end beat. */
  exampleY: 826,
  /** The label's gap to the pill above it and the picture below it on an end beat. */
  exampleGap: 12,
  /** Burned-in captions: in the type's place, centred, two lines at most. */
  captionMaxW: 840,
  captionSize: 78,
  /** The hook leaves for the captions by this second at the latest. */
  hookHold: 3.0,
};

/**
 * Each format stands on its own ground, in the app's tones (review 1, H1):
 * the walkthrough on the app's white, one number on the dark theme's
 * ground (app/globals.css dark --color-ground #121212, --color-ink
 * #f2f2f2, --color-terracotta-700 #e6b48c), and the three "pop" washes the
 * app keeps for illustration (app/globals.css --pop-sky-wash, --pop-sun-wash,
 * --pop-mint-wash): POV on sky, Answer this on sun, Demos's moments on mint,
 * the room the app gives him.
 */
export type Theme = {
  name: string;
  /** The stage's fill: a soft radial from `centre` to `edge`. */
  centre: string;
  edge: string;
  ink: string;
  /** Secondary type: notes, "Example numbers". */
  muted: string;
  /** Numbers in type and captions. */
  accent: string;
  /** A word the format leads with ("POV:"), in the tone's own ink. */
  lead: string;
  /** The pill's fill and type. */
  pill: string;
  pillInk: string;
  dark: boolean;
};

const light = {ink: C.ink, muted: C.stone400, accent: C.terracotta700, pill: C.ink, pillInk: '#ffffff', dark: false};

export const THEMES: Record<string, Theme> = {
  walkthrough: {name: 'white', centre: C.ground, edge: C.surface, lead: C.ink, ...light},
  day_n: {name: 'white', centre: C.ground, edge: C.surface, lead: C.ink, ...light},
  // h01 on: one move, heard, on the walkthrough's white (the app's own ground)
  tip: {name: 'white', centre: C.ground, edge: C.surface, lead: C.ink, ...light},
  pov: {name: 'sky', centre: '#e9f6fd', edge: '#cde9f8', lead: '#1d6e9e', ...light},
  answer_this: {name: 'sun', centre: '#fff6dc', edge: '#ffe7a3', lead: '#9a6400', ...light},
  demos_moment: {name: 'mint', centre: '#e7f8f1', edge: '#c6ecdf', lead: '#177a62', ...light},
  // h02 on: a tier list, screen-recorded: the dark theme's ground, flat (no radial), and its ink
  tier: {
    name: 'tier',
    centre: '#121212',
    edge: '#121212',
    ink: '#f2f2f2',
    muted: 'rgba(242, 242, 242, 0.62)',
    accent: '#e6b48c',
    lead: '#e6b48c',
    pill: '#f2f2f2',
    pillInk: C.ink,
    dark: true,
  },
  one_number: {
    name: 'dark',
    centre: '#1f1d1c',
    edge: '#121212',
    ink: '#f2f2f2',
    muted: 'rgba(242, 242, 242, 0.62)',
    accent: '#e6b48c',
    lead: '#e6b48c',
    pill: '#f2f2f2',
    pillInk: C.ink,
    dark: true,
  },
};

export const themeOf = (format: string): Theme => THEMES[format] ?? THEMES.walkthrough;
export const groundOf = (th: Theme) => `radial-gradient(ellipse 80% 64% at 50% 42%, ${th.centre} 0%, ${th.centre} 34%, ${th.edge} 100%)`;
