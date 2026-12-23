import { BAND, PER_RECORD, grooveOf, onRecord, seeded, type Groove, type Hue } from "@/lib/record";

/** The five skills in the order the app teaches them (content/lessons.ts), with the names people read, and the colour each one is cut in. */
export const SKILLS = [
  { id: "fillers", name: "Fillers", hue: "pink" },
  { id: "pause", name: "Pausing", hue: "blue" },
  { id: "repairs", name: "Restarts", hue: "amber" },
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

export type SkillId = (typeof SKILLS)[number]["id"];
/** What they said they notice, and the skill it is: that one comes first, and the rest in the order the app teaches them. */
export const FOCUS: { [pain: string]: SkillId } = { fillers: "fillers", rushing: "pace", trailing: "repairs", freezing: "pause", flat: "range", rambling: "repairs" };
export const orderFrom = (first?: SkillId): readonly SkillId[] => [...new Set([first ?? "fillers", ...SKILLS.map((k) => k.id)])];
/** What a recording is for, counting from nought: nine at a time of each skill, and on every record after the first, nine at a time on whichever is weakest. */
const NINES = [[4, 2, 1, 3, 0], [1, 3, 4, 2, 0], [2, 4, 0, 3, 1]];
export const skillAt = (recording: number, order = orderFrom()) => {
  const no = Math.floor(recording / PER_RECORD);
  const band = Math.floor((recording % PER_RECORD) / BAND);
  return no ? SKILLS[NINES[no % 3][band]] : SKILLS.find((k) => k.id === order[band])!;
};

/** An acted life of recordings, so the record can be seen on any day: fewer ums as it goes. For the prototype only; the real one is laid from `reps`. */
export function acted(total: number): Groove[] {
  return Array.from({ length: total }, (_, i) => {
    const r = seeded(i + 5);
    const seconds = 42 + r() * 40;
    const phrases = 3 + Math.floor(r() * 3);
    const pauses = Array.from({ length: phrases - 1 }, (_, k) => ({ t: ((k + 1) / phrases + (r() - 0.5) * 0.12) * seconds, len: 1.2 + r() * 2.2 }));
    const ums = Array.from({ length: Math.max(0, Math.round(7 * Math.exp(-i / 16) + (r() - 0.62) * 2.6)) }, () => (0.02 + 0.95 * r() ** 1.5) * seconds);
    return grooveOf({ seconds, pauses, ums }, i + 101, skillAt(i).hue);
  });
}

/** Where they are: which skill the next one is for, and how many more of it fill its nine. */
export function whereAt(recordings: number, order?: readonly SkillId[]) {
  const { cut, no, gold } = onRecord(recordings);
  const full = cut === PER_RECORD;
  return { cut, no, gold, skill: skillAt(full ? recordings - 1 : recordings, order), left: BAND - (cut % BAND) };
}
