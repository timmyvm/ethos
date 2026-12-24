/** A line is this many slots across, whatever it is a line of (components/press/Line.tsx). */
export const SLOTS = 48;

/** A sentence, for a line that is not a recording: phrases with a breath between them. In a plain file, so that what the server draws can have it too (components/Splash.tsx). */
export const SENTENCE: readonly number[] = Array.from({ length: SLOTS }, (_, i) => ([10, 11, 21, 22, 23, 34, 35, 43].includes(i) ? 0 : 0.26 + 0.44 * Math.abs(Math.sin(i * 1.7)) + 0.3 * Math.abs(Math.sin(i * 0.63 + 1))));
