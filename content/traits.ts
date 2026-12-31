/**
 * The five skills (DECISIONS #257): why each matters, three ways to do it, and the same
 * line said two ways. What Talk opens next is lib/next-practice.ts, and what a number is
 * placed against is content/norms.ts.
 *
 * Copy rules apply to every string (COPY-RULES.md), and the tests hold them to it.
 */

export type TraitId = "pause" | "fillers" | "repairs" | "pace" | "range";

/** One of the two ways: what is different about it, and the line. */
interface Way { name: string; line: string }

export interface TraitDef {
  id: TraitId;
  /** Its one name, wherever the five are named (COPY-RULES, Vocabulary; lib/life.ts SKILLS). */
  name: string;
  /** What it is and why a listener cares, for somebody who has only read its name. Never "you should", and never what the two ways after it are there to be asked. */
  why: string;
  /** Two or three tactics. The technique, not encouragement. */
  howTo: string[];
  /**
   * The SAME thing said two ways, so that what a skill is stops being an
   * assertion and becomes something they see and hear (app/practice/[trait]).
   * How a line is written, and what the marks in it are, is lib/telling.ts.
   *
   * Every one is a sentence anybody could have said, never somebody's own: a
   * recording of theirs is only ever shown back to them as it was.
   */
  walkthrough: {
    /** What he asks, over the two of them, and the second is always the answer. It is the one thing its page says, and as big as lets the longest of the five be one line (app/look/lessons.css), so it is short. */
    ask: string;
    /** What most people do. */
    before: Way;
    /** The same words, moved. */
    after: Way;
    /** What he says to whoever picked the first: what to listen for in the second, which is played to them there and then. */
    other: string;
    /** How long each quiet in them is, in seconds. */
    quiet?: number;
    /** How many times longer the point takes, the second time. */
    slow?: number;
    /** What changed, and what it does, once they have said which it was. It names what it is about, so that it can be read with the two of them covered. */
    note: string;
  };
}

export const TRAITS: TraitDef[] = [
  {
    id: "pause",
    name: "Pausing",
    why: "A pause after a sentence is the clearest sign you meant it.",
    howTo: [
      "Pause when a sentence ends, never halfway through it.",
      "Pause long enough to count to two in your head.",
      "Don't say \"um\" right before or after a pause.",
    ],
    /*
     * The same words and the same 1.4 seconds of silence, in two places.
     * This is the whole lesson: everything is identical, and only where
     * the silence falls decides whether it reads as command or as
     * somebody looking for the next word. Named for where it falls
     * (#484, #490).
     */
    walkthrough: {
      ask: "Same pause, two places. Which one sounds sure?",
      before: { name: "Mid-sentence", line: "I moved here for the … weather. I stayed for the food." },
      after: { name: "Between sentences", line: "I moved here for the weather. … I stayed for the food." },
      other: "Listen to the gap in the second one.",
      quiet: 1.4,
      note: "It's the same 1.4 seconds. Halfway through a sentence you sound lost. After one, you sound sure.",
    },
  },
  {
    id: "fillers",
    name: "Fillers",
    why: "Um, like, you know. Each one is a gap you filled with sound.",
    howTo: [
      "Close your mouth between sentences. You can't say \"um\" with it shut.",
      "Take a breath before each sentence. That's where \"um\" sneaks in.",
      "Need a second to think? Stay quiet instead of saying \"um\".",
    ],
    walkthrough: {
      ask: "Same trip, two ways. Which is easier to follow?",
      before: { name: "With the ums", line: "Um, the best trip I ever took was, uh, to Lisbon. Um, it rained all week." },
      after: { name: "With a pause", line: "The best trip I ever took was to Lisbon. … It rained all week." },
      other: "Count the ums in the second one.",
      quiet: 0.9,
      note: "The ums are gone. One became a pause, and you didn't miss a word.",
    },
  },
  {
    id: "repairs",
    /* The word alone is only ever the skill's name, beside the other four. A count
       always says of what, "3 sentence restarts": three readers took "Restarts" cold
       for restarting the recording (#502). */
    name: "Restarts",
    why: "Starting a sentence again sounds as unsure as an um.",
    howTo: [
      "Finish the sentence you started, even if a better one comes to mind.",
      "Said it wrong? Finish the sentence, then say the right version as a new one.",
      "Know how a sentence ends before you start saying it.",
    ],
    walkthrough: {
      ask: "Same point, two goes. Which gets there sooner?",
      before: { name: "Started three times", line: "~I think we should,~ ~what I mean is, we need,~ I think we need to start earlier." },
      after: { name: "Finished once", line: "I think we should start earlier." },
      other: "Listen to how soon the second one is done.",
      note: "The first needs three goes to say one thing. The second says it once, in under half the time.",
    },
  },
  {
    id: "pace",
    name: "Pace",
    why: "Too fast and people miss the point. Too slow and they stop listening.",
    howTo: [
      "Say your most important sentence slower than the rest.",
      "Slow down for your last sentence.",
      "Catch yourself rushing? Pause for a second, then keep going.",
    ],
    walkthrough: {
      ask: "Same words, two speeds. Which makes its point?",
      before: { name: "All one speed", line: "We tried it for a month, nobody noticed, and *it saved ten thousand dollars.*" },
      after: { name: "Slower for the point", line: "We tried it for a month, nobody noticed, and *it saved ten thousand dollars.*" },
      other: "Listen to the end of the second one.",
      slow: 2,
      note: "The words are the same. The second slows down for the last five, so you know they matter.",
    },
  },
  {
    id: "range",
    name: "Variety",
    why: "Use the same words again and again and people stop hearing them.",
    howTo: [
      "Name a thing in full once, like \"my new phone\". Then just say \"it\".",
      "Skip \"really\" and \"very\". Say the exact word instead.",
      "Say exactly what it is: \"exams\", not \"stuff\".",
    ],
    walkthrough: {
      ask: "Same phone, two ways. Which one moves along?",
      before: { name: "Said three times", line: "I love *my new phone.* *My new phone* takes great photos, and *my new phone* was half price." },
      after: { name: "Said once", line: "I love *my new phone.* It takes great photos, and it was half price." },
      other: "Listen for the \"it\" in the second one.",
      note: "The second says \"my new phone\" once. After that \"it\" will do, and the story moves on.",
    },
  },
];

export const TRAIT = Object.fromEntries(
  TRAITS.map((t) => [t.id, t])
) as Record<TraitId, TraitDef>;
