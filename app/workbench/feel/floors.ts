import { layerOf, seeded, type Layer } from "@/lib/floor";
import type { Stretch } from "@/components/floor/Floor";

/** The five skills in the order the app teaches them (content/lessons.ts), with the names people read. */
export const SKILLS = [
  { id: "fillers", name: "Fillers", hue: "pink" },
  { id: "pause", name: "Pausing", hue: "blue" },
  { id: "repairs", name: "Sentence restarts", hue: "amber" },
  { id: "pace", name: "Pace", hue: "leaf" },
  { id: "range", name: "Variety", hue: "violet" },
] as const;
/** Their fifteen lessons, three to a skill, as content/lessons.ts has them. */
export const LESSONS: Record<(typeof SKILLS)[number]["id"], { title: string; line: string }[]> = {
  fillers: [
    { title: "Your first sentence", line: "Plan your first sentence. Most ums happen in the first five seconds." },
    { title: "The closed mouth", line: "Close your mouth between sentences. An open mouth says um on its own." },
    { title: "The word you overuse", line: "Everyone overuses one word, often \"basically\" or \"literally\". The recording finds yours." },
  ],
  pause: [
    { title: "Finish, then go quiet", line: "Finish your sentence, then stay silent for a second or two." },
    { title: "Pause between sentences", line: "Pause at the end of a sentence, not in the middle." },
    { title: "The two-second pause", line: "Hold a two-second pause, then hear how calm it sounds." },
  ],
  repairs: [
    { title: "Finish it anyway", line: "Finish the sentence you started, even if a better one comes to mind." },
    { title: "Know how it ends", line: "Know where your sentence ends before you start it." },
    { title: "Fix it after", line: "Said it wrong? Finish, then fix it in a new sentence." },
  ],
  pace: [
    { title: "Let it sink in", line: "Give your main point a second to sink in before you move on." },
    { title: "Slow your main point", line: "Slow down only for the sentence that matters most." },
    { title: "Change speed once", line: "Change your speed at least once. One speed the whole time sounds memorised." },
  ],
  range: [
    { title: "Name it once", line: "Say \"my new phone\" once, then just \"it\"." },
    { title: "The actual thing", line: "Name the actual thing: \"my charger\", not \"that thing\"." },
    { title: "Same idea, new words", line: "Coming back to an idea? Say it in new words." },
  ],
};
const NINE = 9;
export const ALL = SKILLS.length * NINE;
/* After the first forty five the floor is laid by the month, so there is always a next band and the colours stay in calm stripes. Acted from a start on 1 January. */
const MONTHS = [["March", 24, 31], ["April", 27, 30], ["May", 26, 31], ["June", 28, 30], ["July", 25, 31], ["August", 29, 31], ["September", 26, 30], ["October", 29, 31], ["November", 28, 30], ["December", 24, 31]] as const;

/** An acted life of recordings, so the floor can be seen on any day: fewer ums as it goes, a boss a week. For the prototype only; the real one is laid from `reps`. */
export function acted(total: number): Layer[] {
  const later = MONTHS.flatMap(([, n], m) => Array.from({ length: n }, (_, k) => ({ skill: m % SKILLS.length, shade: (k / n) * NINE })));
  return Array.from({ length: total }, (_, i) => {
    const r = seeded(i + 5);
    const seconds = 42 + r() * 40;
    const phrases = 4 + Math.floor(r() * 3);
    const pauses = Array.from({ length: phrases - 1 }, (_, k) => ({ t: ((k + 1) / phrases + (r() - 0.5) * 0.08) * seconds, len: 0.6 + r() * 1.7 }));
    const ums = Array.from({ length: Math.max(0, Math.round(7 * Math.exp(-i / 16) + (r() - 0.62) * 2.6)) }, () => (0.04 + 0.92 * r()) * seconds);
    const band = i < ALL ? { skill: Math.floor(i / NINE), shade: i % NINE } : later[(i - ALL) % later.length];
    return layerOf({ seconds, pauses, ums, ...band, seam: i > 5 && i % 7 === 6 }, i + 101);
  });
}

/** Which layers belong together: a skill's nine, and once the five are laid, a month's. */
export function stretchesOf(total: number): Stretch[] {
  if (total <= ALL) return SKILLS.map((k, i) => ({ ...k, from: Math.min(total, i * NINE), to: Math.min(total, (i + 1) * NINE), of: NINE }));
  let at = ALL;
  return MONTHS.flatMap(([name, n, days], m) => {
    const from = at;
    at += n;
    if (from >= total) return [];
    const to = Math.min(total, at);
    /* a month that is over has nothing left in it, whatever was missed */
    return [{ id: name, name, hue: SKILLS[m % SKILLS.length].hue, from, to, of: to === total ? days : to - from, open: to === total }];
  });
}
