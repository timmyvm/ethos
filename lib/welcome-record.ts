/**
 * What three months would look like, for the one screen that shows somebody a
 * record before they have one (app/welcome/pictures.tsx). It is a picture of a
 * record and not a promise about them: the pauses and the ums are the same all
 * the way through, so nothing on it says they will get better.
 */

import type { TraitId } from "@/content/traits";
import { BAND, PER_RECORD, grooveOf, onRecord, seeded, type Groove, type Hue } from "./record";

/** The skills in the order the app teaches them and the colour each is cut in (lib/life.ts SKILLS, held equal by the test): spelt here so the first screen anybody loads does not carry every lesson. */
export const CUT: readonly { id: TraitId; hue: Hue }[] = [
  { id: "fillers", hue: "pink" },
  { id: "pause", hue: "blue" },
  { id: "repairs", hue: "amber" },
  { id: "pace", hue: "teal" },
  { id: "range", hue: "violet" },
];

/** One recording somebody might make: a minute or so, a few held pauses, a few ums. */
function minuteOf(n: number, hue: Hue): Groove {
  const r = seeded(n + 5);
  const seconds = 42 + r() * 40;
  const phrases = 3 + Math.floor(r() * 3);
  const pauses = Array.from({ length: phrases - 1 }, (_, k) => ({ t: ((k + 1) / phrases + (r() - 0.5) * 0.12) * seconds, len: 1.2 + r() * 2.2 }));
  const ums = Array.from({ length: Math.floor(r() * 3.4) }, () => (0.02 + 0.95 * r()) * seconds);
  return grooveOf({ seconds, pauses, ums }, n + 101, hue);
}

/** The record that would be on after so many, and the gold ones behind it. `first` is the skill they named: nine of it come first, as they will. */
export function pretend(recordings: number, first: TraitId): { on: Groove[]; golds: Groove[][] } {
  const { gold, cut } = onRecord(recordings);
  const order = [CUT.find((k) => k.id === first)!, ...CUT.filter((k) => k.id !== first)];
  const record = (no: number, n: number) => Array.from({ length: n }, (_, i) => minuteOf(no * PER_RECORD + i, order[Math.floor(i / BAND)].hue));
  /* only the front one of the gold ones is seen whole, so the rest are the same one */
  const front = gold ? record(0, PER_RECORD) : [];
  return { on: record(gold, cut), golds: Array.from({ length: gold }, () => front) };
}

/**
 * The least any of them is cut for. One turns gold and the next is on it, dark, in the same
 * place: that is a flash, 300 across, and never more than three of them may come in a second
 * (WCAG 2.3.1). With the 110ms it goes gold in, this is 340 from one to the next. And a
 * record that was made in three frames was made for nobody.
 */
const SEEN_MS = 230;

/** How long each record takes to be cut where so many are made in front of somebody (app/welcome/InMonths.tsx): about a second and a half for all of them, `spent` of it on what is not cutting, and a little over two where there are six. Each is quicker than the one before until it is as quick as may be, and the last has its time again. */
export function cutTimes(records: number, spent: number): number[] {
  const share = Array.from({ length: records }, (_, k) => (k < records - 1 ? 0.72 ** k : 1));
  const all = 1300 + 60 * records - spent;
  return share.map((s) => Math.max(SEEN_MS, (all * s) / share.reduce((a, b) => a + b, 0)));
}
