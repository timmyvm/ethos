import data from './ep1-timeline.json';

// Everything is timed from the voiceover's own words (ep1-timeline.json:
// each line's start and end and every word's start and end, in seconds,
// measured with Whisper on the assembled take).

export const W = 1080;
export const H = 1920;
export const FPS = 30;

export type Word = {w: string; s: number; e: number};
export type Line = {line: number; speaker: 'M' | 'D' | 'V' | 'X'; text: string; start: number; end: number; words: Word[]};

export const LINES = data.lines as Line[];
export const VO_END = LINES[LINES.length - 1].end;
export const END_CARD_AT = VO_END + 0.35;
export const END_CARD_SECONDS = 3.6;
export const TOTAL_FRAMES = Math.ceil((END_CARD_AT + END_CARD_SECONDS) * FPS);

const norm = (t: string) => t.toLowerCase().replace(/[^a-z0-9']/g, '');

export const line = (n: number): Line => {
  const l = LINES.find((x) => x.line === n);
  if (!l) throw new Error(`No line ${n}`);
  return l;
};

// A word of a line by its text (the nth time it is said in that line).
// A cue that names a word the line does not hold stops the render.
export const word = (n: number, w: string, nth = 1): Word => {
  const hits = line(n).words.filter((x) => norm(x.w) === norm(w));
  const hit = hits[nth - 1];
  if (!hit) throw new Error(`Line ${n} has no "${w}" #${nth}: ${line(n).text}`);
  return hit;
};

export const sec = (t: number) => Math.round(t * FPS);

// Scenes: one per line. A scene cuts in a beat before its line starts, so
// the picture lands with the first word, and runs until the next cut.
export const LEAD = 0.12;
export const sceneStart = (n: number) => (n === 1 ? 0 : line(n).start - LEAD);
export const sceneEnd = (n: number) => (n === LINES.length ? END_CARD_AT : sceneStart(n + 1));

/** A word's time inside its scene (seconds since the scene's first frame). */
export const at = (n: number, w: string, nth = 1, edge: 's' | 'e' = 's') => word(n, w, nth)[edge] - sceneStart(n);

/** Every spoken word of a line, in scene time, for lip flap. */
export const spans = (n: number) => line(n).words.map((x) => ({s: x.s - sceneStart(n), e: x.e - sceneStart(n)}));
