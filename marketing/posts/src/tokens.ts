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
 * Where things may stand on a 1080x1920 post (launch/research.md section 4,
 * the stricter of TikTok's template and Meta's Reels margins; posts.json
 * `safe`). Every line of type stays in TEXT above y 840 and in LOWER below
 * it; nothing that matters goes under y 1248. Pictures may reach x 900
 * below y 840: TikTok's 180 px rail measured from the frame's edge
 * (DECISIONS proposal, see README "Safe zones").
 */
export const SAFE = {
  text: {x0: 120, x1: 960, y0: 270, y1: 840},
  lower: {x0: 120, x1: 780, y0: 840, y1: 1248},
  floor: 1248,
  pictureRight: 900,
};

/** The layout every video post shares. */
export const LAYOUT = {
  /** Top of the first line of stage type (the hook from frame 0). */
  textTop: 300,
  /** Pictures stand between the type and this line (a voiced post; a silent one has no captions under it). */
  zoneBottom: 1030,
  zoneBottomSilent: 1172,
  /** The widest app capture: x 180 to 900, centred. */
  cardMax: 720,
  /** The widest stage drawing: the text box, x 120 to 960. */
  stageMax: 840,
  gap: 26,
  /** "Example numbers": one place on every post, the foot of the lower box. */
  exampleY: 1204,
  /** Burned-in captions: centred in x 300 to 780 (the lower box, centred on the frame). */
  captionTop: 1060,
  captionMaxW: 480,
  captionSize: 56,
};
