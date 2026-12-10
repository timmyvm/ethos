/**
 * The personalisation table (DECISIONS #232).
 *
 * Every answer in the introduction maps to something here, and this is
 * the ONLY place that mapping lives: edit a line and the plan, the
 * floor's day-one note and the prompt pool change; no component reads
 * anything else. The ids are closed sets, and migration 0009 checks the
 * same sets on the server.
 *
 * Copy rules apply to every string (COPY-RULES.md): fifteen words, no
 * em dash, one negation. `lib/portfolio.test.ts` holds the file to that
 * and to the road: every `unit` must exist in `lib/path.ts`.
 *
 * What an answer may do: name the first number, name the unit and its
 * gate, pick the boss, set three defaults (the frame step, the unit
 * intros, the reminder hour), narrow the prompt pool, and put one line
 * in Demos's mouth. What it never does: score, reorder the road, or
 * award a star (#10, #46).
 *
 * DEMOS REPLIES WHERE AN ANSWER CHANGES SOMETHING, AND NODS WHERE IT
 * DOES NOT (#249). That is why `reply` is on ten options and not on
 * twenty-three: a mascot who says something after every tap is a
 * chatterbox, and one who speaks only when the answer moved a lever is
 * evidence the app was listening. A reply names the number it will
 * measure or the setting it just changed, and never praises the choice.
 */

/** Which prompts fit. `school` drops the job prompts; the rest keep all. */
export type Pool = "all" | "school" | "work" | "social" | "online";

/**
 * Every band gets a line (#552, Timothy, 4 Dec: "under 18 has text
 * change but the rest dont"). Under 18 drops the job prompts; the other
 * three keep every prompt, so they say the same true thing: where the
 * topics will come from ("topics", as Today's card says it; "prompts"
 * is our word, not theirs).
 */
export const AGE_BANDS = [
  /* "u18" is 16 or 17 since #561: the floor is 16 (lib/age-gate.ts, its
     own row above these), and the id stays for the onboarding table's
     check and every row already stored. */
  { id: "u18", label: "16 or 17", pool: "school", reply: "I'll pick topics from school and life." },
  { id: "18_24", label: "18 to 24", pool: "all", reply: "I'll pick topics from work, study and life." },
  { id: "25_34", label: "25 to 34", pool: "all", reply: "I'll pick topics from work, study and life." },
  { id: "35_plus", label: "35 and up", pool: "all", reply: "I'll pick topics from work, study and life." },
] as const satisfies readonly { id: string; label: string; pool: Pool; reply?: string }[];

export const BOSSES = {
  "cold-topic": { name: "Weekly boss", href: "/boss" },
  hostile: { name: "Hostile Q&A", href: "/hostile" },
} as const;

export const GOALS = [
  { id: "sharper", label: "Sharper at work or class", headline: "Sharper in the room.", boss: "cold-topic" },
  { id: "present", label: "Hold a room when I present", headline: "Hold the room.", boss: "cold-topic" },
  { id: "feet", label: "Think on my feet when asked", headline: "Think on your feet.", boss: "hostile" },
  { id: "anyone", label: "Talk to anyone off the cuff", headline: "Talk to anyone.", boss: "hostile" },
] as const satisfies readonly { id: string; label: string; headline: string; boss: keyof typeof BOSSES }[];

/**
 * What you notice. `unit` is the road's unit that trains it, `metric`
 * the measured dimension the first number comes from, `line` how the
 * plan names that number, `said` how the app repeats the answer back.
 */
export const PAINS = [
  { id: "fillers", label: "Um, like, you know", said: "fillers", unit: "filler", metric: "fillers", line: "your fillers a minute, counted with timestamps.", reply: "I'll count every filler. Nothing personal." },
  { id: "rushing", label: "I rush", said: "rushing", unit: "pace", metric: "wpm", line: "your words a minute against the 130 to 160 zone.", reply: "I'll clock your words a minute." },
  { id: "trailing", label: "I trail off", said: "trailing off", unit: "structure", metric: "structure", line: "whether you end on your point, quoted from your words.", reply: "I'll check whether you end on your point." },
  { id: "freezing", label: "I freeze on the spot", said: "freezing", unit: "fire", metric: "pause", line: "pauses between sentences, and pauses mid-sentence.", reply: "I'll mark where every pause falls." },
  { id: "flat", label: "I sound flat", said: "sounding flat", unit: "pace", metric: "range", line: "how much your speed changes, and words you repeat.", reply: "I'll count the words you repeat." },
  { id: "rambling", label: "I ramble", said: "rambling", unit: "compression", metric: "structure", line: "one claim, one example, an ending.", reply: "I'll hold you to one claim, one example and an ending." },
] as const satisfies readonly { id: string; label: string; said: string; unit: string; metric: string; line: string; reply: string }[];

/**
 * Each reply names the setting its answer just moved, and nothing else.
 * `frameStep` is the 30 seconds of think time before a recording (#35);
 * `intros` is whether a unit teaches before it tests (#210). A reply
 * that described a feeling instead would be the one kind of line this
 * table is not allowed to hold.
 */
export const LEVELS = [
  { id: "never", label: "Never practised", frameStep: true, intros: true, reply: "You get 30 seconds to think, and units teach first." },
  { id: "some", label: "A bit, a class or a few talks", frameStep: false, intros: true, reply: "Every unit still teaches before it tests." },
  { id: "often", label: "Often, I present most weeks", frameStep: false, intros: false, reply: "Units skip the teaching. You start on the floor." },
] as const satisfies readonly { id: string; label: string; frameStep: boolean; intros: boolean; reply: string }[];

export const CONTEXTS = [
  { id: "class", label: "Class", pool: "school" },
  { id: "work", label: "Work", pool: "work" },
  { id: "social", label: "Dates and friends", pool: "social" },
  { id: "online", label: "Online", pool: "online" },
] as const satisfies readonly { id: string; label: string; pool: Pool }[];

/**
 * When the daily nudge fires (#249). The hours match Settings' own set
 * so the two screens cannot disagree, and the word is there for the
 * scan while the hour is there for the truth.
 *
 * Picking one writes `prefs.reminderHour` and asks for NO permission:
 * `armPush` and `armReminder` no-op until one is granted, so the hour
 * waits, and the browser prompt stays where it already is, after the
 * first recording. A notification prompt inside the first thirty
 * seconds is how an app loses it permanently.
 */
export const TIMES = [
  { id: "morning", label: "Morning, 08:00", hour: 8 },
  { id: "midday", label: "Midday, 12:00", hour: 12 },
  { id: "evening", label: "Evening, 18:00", hour: 18 },
  { id: "night", label: "Night, 21:00", hour: 21 },
  { id: "off", label: "Off", hour: null },
] as const satisfies readonly { id: string; label: string; hour: number | null }[];

/**
 * Demos's first line to them, on the plan screen, in place of the
 * template's own "Built from what you told me." Four rows, because the
 * name and the thing they noticed are each optional and a template with
 * a hole in it reads worse than a shorter sentence.
 */
export const OPENING = {
  full: (name: string, said: string) => `${name}, you said ${said}. Now it's a number.`,
  noName: (said: string) => `You said ${said}. Now it's a number.`,
  noPain: (name: string) => `${name}, the numbers start today.`,
  none: "The numbers start today.",
} as const;

/** His reply to a name, the one answer that is not a tap. */
export const NAME_REPLY = (name: string) => `Good to meet you, ${name}.`;

/** The plan's own lines. The third comes from the unit the pain maps to. */
export const PLAN_LINES = {
  dayOne: "Day 1: The baseline. Sixty seconds, measured.",
  firstNumber: (line: string) => `First number: ${line}`,
  firstNumberDefault: "First number: your Ethos Index, out of 1000.",
  firstUnit: (unit: string, said: string) => `${unit} first. Every lesson in it targets ${said}.`,
  /* Where the unit stands on the road (#490): "Opens at 8 stars" was a
     gate on a total of stars no screen counts since #486. */
  laterUnit: (unit: string, said: string, place: UnitPlace) => `Then ${unit}, unit ${place.n} of ${place.of}, for ${said}.`,
  road: "Then the road, one unit at a time.",
  headlineDefault: "Your first month.",
  line: "Built from what you told me.",
  boss: (name: string) => `Your boss, when you're ready: ${name}.`,
  dayOneNote: (said: string) => `You said: ${said}. The baseline sets the number to beat.`,
} as const;

/**
 * The same three steps as data, for the plan screen (intro-b-12): a
 * short lead the eye can count down ("Day 1", "First number", "Then
 * Pace control") and the detail under it, where the screen sets every
 * number in the display face. `PLAN_LINES` keeps the one-line form for
 * anything that stores or prints the plan as text.
 */
export type PlanStep = { lead: string; detail: string };

/** Where a unit stands on the road: the 2nd of 7. */
export type UnitPlace = { n: number; of: number };

const capitalise = (s: string) => s.charAt(0).toUpperCase() + s.slice(1);

export const PLAN_STEPS = {
  dayOne: { lead: "Day 1", detail: "Your first 60 seconds set the baseline." },
  firstNumber: (line: string): PlanStep => ({ lead: "First number", detail: capitalise(line) }),
  firstNumberDefault: { lead: "First number", detail: "Your Ethos Index, out of 1000." },
  firstUnit: (unit: string, said: string): PlanStep => ({
    lead: `Then ${unit}`,
    detail: `The unit for ${said}. It opens on day one.`,
  }),
  laterUnit: (unit: string, said: string, place: UnitPlace): PlanStep => ({
    lead: `Then ${unit}`,
    detail: `Unit ${place.n} of ${place.of}, the one for ${said}.`,
  }),
  road: { lead: "Then the road", detail: "Each unit opens with the stars you earn." },
} as const;

/** Bump when the mapping changes shape, so stored portfolios can be rebuilt. */
export const PORTFOLIO_RULES_VERSION = 2;
