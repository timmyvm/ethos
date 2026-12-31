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

/**
 * One of the three ways to do it as a picture, in the line (components/lessons/WayMark.tsx): a bar is
 * something said and a dot is a quiet, as they are on a recording. Each piece is where its middle is
 * from the left, how tall it is, what it is, and then how wide and how far down, on a square of 48;
 * one with nothing said of it is what anybody says, in the page's ink. No words in any of them.
 */
export type Piece = readonly [x: number, tall: number, is?: Is, wide?: number, down?: number];
/** the skill's own colour; the same, faint: what is not said after all; an um; a quiet; what nobody has said yet; and struck out: what is under it is what not to do */
export type Is = "skill" | "faint" | "um" | "quiet" | "yet" | "no";

export interface TraitDef {
  id: TraitId;
  /** Its one name, wherever the five are named (COPY-RULES, Vocabulary; lib/life.ts SKILLS). */
  name: string;
  /** What it is and why a listener cares, for somebody who has only read its name. Never "you should", and never what the two ways after it are there to be asked. */
  why: string;
  /** Two or three tactics. The technique, not encouragement. */
  howTo: string[];
  /** Each of them as a picture, in the same order. */
  marks: readonly (readonly Piece[])[];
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
    marks: [
      /* a sentence to its end, the pause, and the next one */
      [[3.5, 22], [10.3, 38], [17.1, 14], [24, 6, "quiet", 6], [31, 6, "quiet", 6], [37.8, 34], [44.5, 20]],
      /* one, two */
      [[3.5, 30], [16.4, 13, "quiet", 13], [31.6, 13, "quiet", 13], [44.5, 30]],
      /* no um on either side of it */
      [[7.5, 32, "um"], [7.5, 0, "no"], [17.2, 6, "quiet", 6], [24, 6, "quiet", 6], [30.8, 6, "quiet", 6], [40.5, 32, "um"], [40.5, 0, "no"]],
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
    marks: [
      /* between two sentences, two lips that are shut */
      [[3.5, 24], [10.3, 38], [24, 7, "skill", 18, 20.1], [24, 6.4, "skill", 12, 27.8], [37.8, 34], [44.5, 18]],
      /* a breath in, and then the sentence */
      [[3.5, 5, "skill", 5], [11.6, 9, "skill", 9], [23, 14, "skill", 14], [34.5, 26], [41.5, 40]],
      /* where an um would have stood there is a quiet */
      [[3.5, 26], [10.3, 38], [20, 32, "faint", 8], [20, 6, "skill", 6], [30.6, 32, "faint", 8], [30.6, 6, "skill", 6], [40, 34], [46, 20, undefined, 4]],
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
    marks: [
      /* one goes all the way to its full stop, and the better one waits */
      [[3.5, 14, "skill", 5, 33], [10.3, 26, "skill", 5, 33], [17.1, 18, "skill", 5, 33], [23.9, 28, "skill", 5, 33], [30.7, 16, "skill", 5, 33], [37.5, 6, undefined, 6, 43], [30.7, 8, "faint", 4, 9], [36.6, 14, "faint", 4, 9], [42.5, 10, "faint", 4, 9]],
      /* the one that went wrong, whole; and the right one after it, whole */
      [[3.5, 10, "yet", 5, 12], [10.3, 18, "yet", 5, 12], [17.1, 8, "yet", 5, 12], [23.9, 16, "yet", 5, 12], [30.7, 6, "yet", 6, 18], [3.5, 12, "skill", 5, 36], [10.3, 20, "skill", 5, 36], [17.1, 14, "skill", 5, 36], [23.9, 22, "skill", 5, 36], [30.7, 16, "skill", 5, 36], [37.5, 6, "skill", 6, 43]],
      /* none of it said yet, and the end of it there already */
      [[3.5, 5, "yet"], [11, 5, "yet"], [18.5, 5, "yet"], [26, 5, "yet"], [33.5, 5, "yet"], [43, 38, "skill", 7]],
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
    marks: [
      /* quick, then slow where it matters, then quick */
      [[2, 18, undefined, 3], [6.6, 28, undefined, 3], [11.2, 16, undefined, 3], [19.5, 28, "skill", 6], [28.2, 42, "skill", 6], [36.9, 26, "skill", 6], [44, 20, undefined, 3]],
      /* quick, and slower to the end */
      [[2, 20, undefined, 3], [6.6, 32, undefined, 3], [11.2, 22, undefined, 3], [15.8, 28, undefined, 3], [24, 38, "skill", 6], [33.8, 28, "skill", 6], [44, 16, "skill", 6]],
      /* too quick, a pause, and on at a good one */
      [[2, 22, "skill", 3], [6.2, 36, "skill", 3], [10.4, 26, "skill", 3], [14.6, 40, "skill", 3], [18.8, 30, "skill", 3], [26, 6, "quiet", 6], [33, 6, "quiet", 6], [40, 32, "skill", 5], [46, 20, "skill", 4]],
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
    marks: [
      /* its whole name once, and after that a word as small as it */
      [[3.5, 32, "skill"], [9.7, 42, "skill"], [15.9, 26, "skill"], [24, 18], [31, 9, "skill", 6], [38, 22], [45, 9, "skill", 6]],
      /* two that say nothing, skipped; and the one that says it */
      [[7.5, 26, "faint", 7], [7.5, 0, "no"], [23, 26, "faint", 7], [23, 0, "no"], [40.5, 42, "skill", 9]],
      /* not something with no shape, but the thing itself */
      [[9.5, 19, "faint", 19], [9.5, 0, "no"], [25.8, 18, "skill"], [32.3, 36, "skill"], [38.8, 26, "skill"], [45.3, 40, "skill"]],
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
