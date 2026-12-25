/**
 * What the first run asks, and what each answer means (DECISIONS #232).
 *
 * This is the ONLY place that mapping lives: edit a line and the plan and the
 * prompt pool change; no component reads anything else. The ids are closed sets,
 * and migration 0009 checks the same sets on the server.
 *
 * Copy rules apply to every string (COPY-RULES.md): fifteen words, no em dash, one
 * negation. `lib/portfolio.test.ts` holds the file to that, and every `unit` to
 * one in `lib/path.ts`.
 *
 * What an answer may do: name the first number, pick the boss, set the defaults
 * (thinking time, the reminder's hour), narrow the prompt pool, and put one line
 * in Demos's mouth. What it never does: score, or award a star (#10, #46).
 *
 * WHAT DEMOS SAYS BACK. Every question of the first run is answered under the
 * question itself (components/press/Walk.tsx), so every answer has a `reply`. A reply to something they notice says what Ethos will count for it,
 * and it is a promise: lib/portfolio.test.ts holds each to the skill it names.
 * The others are him being himself. None of them praises the choice, and none
 * says a thing the app does not then do.
 */

import type { TraitId } from "@/content/traits";

/** Which prompts fit. `school` drops the job prompts; the rest keep all. */
export type Pool = "all" | "school" | "work" | "social" | "online";

/**
 * "u18" is 16 or 17 since #561: the floor is 16 (lib/age-gate.ts, its own row
 * above these), and the id stays for the onboarding table's check and every row
 * already stored. A band's only effect is its pool: school drops the job
 * prompts, three of the 365.
 */
export const AGE_BANDS = [
  { id: "u18", label: "16 or 17", pool: "school" },
  { id: "18_24", label: "18 to 24", pool: "all" },
  { id: "25_34", label: "25 to 34", pool: "all" },
  { id: "35_plus", label: "35 or over", pool: "all" },
] as const satisfies readonly { id: string; label: string; pool: Pool }[];

/** What he says to an age, whichever it is, and to Under 16: as much, in the same voice, so that nothing on the page says which of them gets in (lib/age-gate.ts). */
export const AGE_REPLY = "Thanks.\nI’m four, if anyone asks.";
export const FLOOR_REPLY = "Under 16, then.\nI’m four, if anyone asks.";

export const BOSSES = {
  "cold-topic": { name: "Weekly boss", href: "/boss" },
  hostile: { name: "Hostile Q&A", href: "/hostile" },
} as const;

/** What they want to be able to do. `headline` names their plan where one is shown, and `boss` is the harder thing Ethos has for it. */
export const GOALS = [
  { id: "sharper", label: "Be sharper at work or class", headline: "Sharper in the room.", boss: "cold-topic", reply: "Work and class. Where ums go to multiply." },
  { id: "present", label: "Hold a room when I present", headline: "Hold the room.", boss: "cold-topic", reply: "The slides are the easy half." },
  { id: "feet", label: "Think on my feet when asked", headline: "Think on your feet.", boss: "hostile", reply: "I ask rude questions. You’ll be fine." },
  { id: "anyone", label: "Talk to anyone off the cuff", headline: "Talk to anyone.", boss: "hostile", reply: "Off the cuff takes practice." },
] as const satisfies readonly { id: string; label: string; headline: string; boss: keyof typeof BOSSES; reply: string }[];

/**
 * What you notice. `trait` is the skill it is, and the ONE rule for it: the
 * first one they pick is the skill their record starts on (lib/life.ts), the
 * focus Settings shows, and the colour of their first groove
 * (lib/lesson-up-next.ts reads it from here and nowhere else). Trailing off and
 * rambling are Restarts: a sentence that never gets where it was going.
 *
 * `unit` is the old order's unit for it (lib/path.ts), which the stored plan
 * names; `metric` is the measured dimension the first number comes from, `line` how that number is named, `said` how the app
 * repeats the answer back.
 */
export const PAINS = [
  { id: "fillers", label: "Um, like, you know", said: "fillers", trait: "fillers", unit: "filler", metric: "fillers", line: "your fillers a minute, counted with timestamps.", reply: "I’ll count every filler. Nothing personal." },
  { id: "rushing", label: "I rush", said: "rushing", trait: "pace", unit: "pace", metric: "wpm", line: "your words a minute against the 130 to 160 zone.", reply: "I’ll clock your words a minute." },
  { id: "trailing", label: "I trail off", said: "trailing off", trait: "repairs", unit: "structure", metric: "structure", line: "whether you end on your point, quoted from your words.", reply: "I’ll count the ones you don’t finish first time." },
  { id: "freezing", label: "I freeze on the spot", said: "freezing", trait: "pause", unit: "fire", metric: "pause", line: "pauses between sentences, and pauses mid-sentence.", reply: "I’ll mark where every pause falls." },
  { id: "flat", label: "I repeat myself", said: "repeating yourself", trait: "range", unit: "pace", metric: "range", line: "how much your speed changes, and words you repeat.", reply: "I’ll count the words you repeat." },
  { id: "rambling", label: "I ramble", said: "rambling", trait: "repairs", unit: "compression", metric: "structure", line: "one claim, one example, an ending.", reply: "One claim, one example, an ending." },
] as const satisfies readonly { id: string; label: string; said: string; trait: TraitId; unit: string; metric: string; line: string; reply: string }[];

/** To the third of them, which is as many as he takes, whichever it is. The first is the skill their record starts on (`trait`, above). */
export const PAINS_FULL = "Three will do.\nI’ll start with the first.";

/** The quiet words under the key: nobody has to diagnose themselves to get past, and there is nothing more to press. What he says to it is over the next question. It is no pain, so nothing is stored but that it was said. */
export const UNSURE = { id: "unsure", label: "I’m not sure yet", reply: "That’s what I’m for. I’ll listen for all of it." } as const;

/**
 * How much they have done this. `frameStep` is the 30 seconds of think time
 * before a recording (#35); `intros` is whether a unit teaches before it tests
 * (#210). It also picks which of the two first recordings is his pick
 * (lib/welcome-steps.ts).
 */
export const LEVELS = [
  { id: "never", label: "Never", frameStep: true, intros: true, reply: "Good. No bad habits to undo." },
  { id: "some", label: "A bit: a class, a few talks", frameStep: false, intros: true, reply: "So you know the feeling." },
  { id: "often", label: "Often, I present most weeks", frameStep: false, intros: false, reply: "Then I’ll point you at the harder one." },
] as const satisfies readonly { id: string; label: string; frameStep: boolean; intros: boolean; reply: string }[];

export const CONTEXTS = [
  { id: "class", label: "Class", pool: "school" },
  { id: "work", label: "Work", pool: "work" },
  { id: "social", label: "Dates and friends", pool: "social" },
  { id: "online", label: "Online", pool: "online" },
] as const satisfies readonly { id: string; label: string; pool: Pool }[];

/**
 * When the reminder comes, as an answer. The first run asks one question about
 * it ("Shall I remind you in the evening?", lib/welcome-steps.ts `knock`) and keeps
 * "evening" for a yes; the hours are Settings' own set, so the two never
 * disagree about what evening is. An hour here rings nothing by itself: that
 * takes the phone's own yes (lib/reminders.ts, lib/native-reminders.ts).
 */
export const TIMES = [
  { id: "morning", label: "Morning, 08:00", hour: 8 },
  { id: "midday", label: "Midday, 12:00", hour: 12 },
  { id: "evening", label: "Evening, 18:00", hour: 18 },
  { id: "night", label: "Night, 21:00", hour: 21 },
  { id: "off", label: "Off", hour: null },
] as const satisfies readonly { id: string; label: string; hour: number | null }[];

/** The plan's own lines. The third comes from the unit the pain maps to. */
export const PLAN_LINES = {
  dayOne: "Day 1: The baseline. Sixty seconds, measured.",
  firstNumber: (line: string) => `First number: ${line}`,
  firstNumberDefault: "First number: your score, out of 1000.",
  firstUnit: (unit: string, said: string) => `${unit} first. Every lesson in it targets ${said}.`,
  laterUnit: (unit: string, said: string, place: UnitPlace) => `Then ${unit}, unit ${place.n} of ${place.of}, for ${said}.`,
  road: "Then the road, one unit at a time.",
  headlineDefault: "Your first month.",
  line: "Built from what you told me.",
  boss: (name: string) => `Your boss, when you're ready: ${name}.`,
} as const;

/** Where a unit stands in the old order: the 2nd of 7. */
type UnitPlace = { n: number; of: number };

/** Bump when the mapping changes shape, so stored portfolios can be rebuilt. */
export const PORTFOLIO_RULES_VERSION = 3;
