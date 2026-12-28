/**
 * How long the way in is up (components/Splash.tsx, components/SplashLift.tsx).
 *
 * It is seen whole or not at all. The line under the name takes the time the stylesheet
 * gives it (`splash-say`) from whenever it is first painted, and says itself when it is
 * done (`window.__said`), so no clock of ours can cut it short. Then it rests a moment,
 * so that a whole line is what was seen, and lifts.
 *
 * Somebody who has looked at nothing for `SPLASH_LATE_MS` has waited already: in a
 * browser's tab they are given the page and not this. A stylesheet a quarter of a
 * second behind still paints inside that, on a production build as on the dev server.
 * In an app that was opened it is the way in however long that took.
 *
 * The cap is how long the splash will wait for Today's numbers (#508) and the fonts:
 * past it, it lifts onto whatever is there. It sits under the CSS fallback (2.6 s) so
 * the two never race. Lifting takes `SPLASH_LIFT_MS`, and lib/walk-boot.ts, which lifts
 * it off a page the server drew, takes as long.
 */
export const SPLASH_LATE_MS = 700;
export const SPLASH_REST_MS = 120;
export const SPLASH_WAIT_CAP_MS = 2500;
export const SPLASH_LIFT_MS = 360;
