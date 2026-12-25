/**
 * One recording as a record of its own, small: its one groove, once round
 * (components/record/Groove.tsx). It is the newest groove on the big one
 * (components/record/Disc.tsx) seen by itself, so it says the same three things:
 * a gap is a pause, a white mark is an um, and its colour is the skill it was for.
 *
 * It is drawn as the line is, forty eight bars and no more: at this size two of
 * the record's own would be one smudge. Geometry only, on a grid 48 across.
 */

import { BARS, PER_RECORD, type Groove, type Hue } from "./record";

/** bars once round, the same as a line has slots (components/press/Line.tsx) */
export const PLACES = 48;
/** the middle of the groove, and how far a bar goes either side of it */
export const MID = 17.5;
export const REACH = 3.9;

/** The colours a groove is cut in, as the big record has them (components/record/record.css), whatever the theme: vinyl is the same in the dark. lib/groove.test.ts holds the two together. */
export const CUT: Record<Hue, string> = { pink: "#ff4d90", blue: "#4b86ff", amber: "#ffb02e", teal: "#19c2cf", violet: "#a672ff", cream: "#f3dcc3", gold: "#ffd84a" };
/**
 * Every record is pressed in a colour of its own (Disc.tsx): the vinyl, and the grooves nobody has
 * cut yet. None of them is a dark blue: that one is Midnight vinyl, and only the Shop has it.
 */
export const PRESSED: readonly (readonly [vinyl: string, ghost: string])[] = [["#2a2523", "#403937"], ["#12352c", "#244f42"], ["#3a1d4a", "#533265"], ["#4a1826", "#682c3c"], ["#0d3341", "#214d5e"], ["#3c2d18", "#57452b"]];
/**
 * The same as css, which is how a disc on a page has it: what they put on in the Shop, where the
 * page carries it (`--vinyl`, and `--ghost` for the grooves nobody has cut), and otherwise its own.
 */
const WORN = PRESSED.map(([vinyl, ghost]) => [`var(--vinyl, ${vinyl})`, `var(--ghost, ${ghost})`] as const);
/** The colours of the record that somebody's `n`th recording is on, counting from nought. */
export const pressedFor = (n: number) => WORN[Math.floor(Math.max(0, n) / PER_RECORD) % WORN.length];

export interface SmallGroove {
  /** a bar for everywhere they were talking */
  talk: string;
  /** a white one for every um */
  ums: string;
  /** a dot where they went quiet */
  quiet: string;
}

const c2 = (v: number) => Math.round(v * 100) / 100;

export function smallGroove(g: Pick<Groove, "bars" | "nicks">): SmallGroove {
  const out: SmallGroove = { talk: "", ums: "", quiet: "" };
  const each = BARS / PLACES;
  for (let i = 0; i < PLACES; i++) {
    const part = g.bars.slice(i * each, (i + 1) * each);
    const um = g.nicks.some((k) => Math.floor(k / each) === i);
    /* a pause shorter than one of these bars is still a gap */
    const quiet = !um && part.some((b) => !b);
    /* it starts at the top and goes the way a record is read */
    const at = ((i + 0.5) / PLACES) * 2 * Math.PI - Math.PI / 2;
    const [x, y] = [Math.cos(at), Math.sin(at)];
    const put = (r: number) => `${c2(24 + r * x)} ${c2(24 + r * y)}`;
    if (quiet) { out.quiet += `M${put(MID)}h.01`; continue; }
    const tall = REACH * (um ? 1 : Math.max(0.2, Math.min(0.94, Math.max(...part))));
    out[um ? "ums" : "talk"] += `M${put(MID - tall)}L${put(MID + tall)}`;
  }
  return out;
}
