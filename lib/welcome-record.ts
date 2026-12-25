/**
 * What a full record would look like, for the one screen that shows somebody a
 * record before they have one (app/welcome/Minutes.tsx). It is a picture of a
 * record and not a promise about them: the pauses and the ums are the same all
 * the way through, so nothing on it says they will get better.
 */

import type { TraitId } from "@/content/traits";
import { BAND, PER_RECORD, grooveOf, seeded, type Groove, type Hue } from "./record";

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

/** A record of theirs with everything on it that it has room for. `first` is the skill they named: nine of it come first, as they will. */
export function aRecord(first: TraitId): Groove[] {
  const order = [CUT.find((k) => k.id === first)!, ...CUT.filter((k) => k.id !== first)];
  return Array.from({ length: PER_RECORD }, (_, i) => minuteOf(i, order[Math.floor(i / BAND)].hue));
}
