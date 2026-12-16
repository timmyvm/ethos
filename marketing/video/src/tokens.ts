// Ethos's look, read off the app (light theme). Every value here names where
// it came from, so a change in the app can be carried over by hand.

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
  cardEdge: 'rgba(32, 30, 29, 0.09)', // --color-card-edge
  terracotta500: '#c67139', // --color-terracotta-500: a moment's mark, the focus ring
  terracotta700: '#8f4d24', // --color-terracotta-700: "accent TEXT" (app/globals.css), 7:1 on white
  sage600: '#6b7a51', // --color-sage-600: earned, and only earned
};

/** app/globals.css --radius-card 16 and --radius-sheet 20, scaled. */
export const R = {
  card: 16 * PX,
  sheet: 20 * PX,
};

/**
 * app/globals.css --shadow-2 and --shadow-3 (light), scaled by PX. shadow-2
 * is a floating card, shadow-3 the one lifted thing (the phone).
 */
export const SHADOW = {
  card: `0 ${2 * PX}px ${4 * PX}px rgba(0, 0, 0, 0.06), 0 ${14 * PX}px ${32 * PX}px rgba(0, 0, 0, 0.12)`,
  lifted: `0 ${4 * PX}px ${8 * PX}px rgba(0, 0, 0, 0.08), 0 ${24 * PX}px ${48 * PX}px rgba(0, 0, 0, 0.16)`,
};

/** A card's 1px hairline in the app, at video scale. */
export const EDGE = `inset 0 0 0 2px ${C.cardEdge}`;

/**
 * The stage. DESIGN.md and STATE.md "Visual system": the ground is plain
 * white since #289 and cards are told apart by shadow and hairline. The
 * corners fall to the surface step (#f4f4f4) so a white card still has a
 * ground to cast on; no tint, no colour of its own.
 */
export const GROUND = `radial-gradient(ellipse 78% 62% at 50% 40%, ${C.ground} 0%, ${C.ground} 38%, ${C.surface} 100%)`;

/**
 * Where things may stand. TikTok and Reels draw their own caption and
 * buttons over the bottom 20%, a button rail over the right 12%, and their
 * header (Following / For You, Reels) over the top 14%, which the Reels ad
 * guides keep free of text: nothing that must be read goes there, and every
 * disclosure and payload stands below SAFE.top (review D4, D6).
 */
export const SAFE = {
  top: H * 0.14, // 269
  right: W * 0.88, // 950
  bottom: H * 0.8, // 1536
  bandTop: H * 0.115, // the visual band, as the reference measured it
  bandBottom: H * 0.72,
};
