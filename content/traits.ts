/**
 * The five skills (DECISIONS #257): why each matters, the one thing people get wrong
 * about it, three ways to do it, and the same line said two ways. What Talk opens next is
 * lib/next-practice.ts, and what a number is placed against is content/norms.ts.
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
  /** One sentence: why a listener cares. Never "you should". */
  why: string;
  /**
   * The distinction the lesson turns on. Every trait has one thing
   * people get wrong about it, and naming that is what makes a lesson
   * a lesson rather than a tip.
   */
  distinction: string;
  /** Two or three tactics. The technique, not encouragement. */
  howTo: string[];
  /**
   * The SAME thing said two ways, so that the distinction stops being an
   * assertion and becomes something they see and hear (app/practice/[trait]).
   * How a line is written, and what the marks in it are, is lib/telling.ts.
   *
   * Every one is a sentence anybody could have said, never somebody's own: a
   * recording of theirs is only ever shown back to them as it was.
   */
  walkthrough: {
    /** What he asks, over the two of them, and the second is always the answer. He is leaning on the first, so it is short. */
    ask: string;
    /** What most people do. */
    before: Way;
    /** The same words, moved. */
    after: Way;
    /** How long each quiet in them is, in seconds. */
    quiet?: number;
    /** How many times longer the point takes, the second time. */
    slow?: number;
    /** What changed, and what it does. Never "see the difference?". */
    note: string;
  };
}

export const TRAITS: TraitDef[] = [
  {
    id: "pause",
    name: "Pausing",
    why: "A pause after a sentence is the clearest sign you meant it.",
    /*
     * The worked example Timothy named. It is the whole lesson: the
     * same length of silence reads as command or as searching depending
     * only on whether it lands between ideas or inside one.
     */
    distinction:
      "A pause to think and a pause for effect sound the same. Where it falls is the only difference.",
    howTo: [
      "Pause when a sentence ends, never halfway through it.",
      "Pause long enough to count to two in your head.",
      "Don't say \"um\" right before or after a pause.",
    ],
    /*
     * The same sentence, the same 1.4 seconds of silence, in two
     * places. This is the whole lesson: the silence is identical and
     * only its position decides whether it reads as command or as
     * somebody looking for the next word. Named for where the pause falls
     * (#484, #490).
     */
    walkthrough: {
      ask: "Same pause, two places. Which one sounds sure?",
      before: { name: "Mid-sentence", line: "The thing about habits is … they compound, and you do the small version every day." },
      after: { name: "Between sentences", line: "The thing about habits is that they compound. … You do the small version every day." },
      quiet: 1.4,
      note: "Same 1.4 seconds of silence. In the first it falls mid-sentence, so it sounds like you lost your place.",
    },
  },
  {
    id: "fillers",
    name: "Fillers",
    why: "Every one is a gap you filled with sound instead of silence.",
    distinction:
      "An um is the sound of a thought arriving late. Your mouth was ready before your idea was.",
    howTo: [
      "Close your mouth between sentences. You can't say \"um\" with it shut.",
      "Take a breath before each sentence. That's where \"um\" sneaks in.",
      "Need a second to think? Stay quiet instead of saying \"um\".",
    ],
    walkthrough: {
      ask: "Same trip, two ways. Which is easier to follow?",
      before: { name: "With the ums", line: "Um, the best trip I ever took was, uh, to Lisbon. Um, it rained all week." },
      after: { name: "With a pause", line: "The best trip I ever took was to Lisbon. … It rained all week." },
      quiet: 0.9,
      note: "Two of them just go. Where the third one was there's a pause, and nobody misses a word.",
    },
  },
  {
    id: "repairs",
    /* The word alone is only ever the skill's name, beside the other four. A count
       always says of what, "3 sentence restarts": three readers took "Restarts" cold
       for restarting the recording (#502). */
    name: "Restarts",
    why: "A listener hears a sentence restart the way they hear an um, and it costs more.",
    /* "A sentence restart is not an error to fix mid-flight" read, with
       the new name in it, as "restarts are not errors" (the review of
       #502): it names the moment instead, the wrong word. */
    distinction:
      "A wrong word is no reason to restart the sentence. Finishing the weaker sentence beats abandoning it.",
    howTo: [
      "Finish the sentence you started, even if a better one comes to mind.",
      "Said it wrong? Finish the sentence, then say the right version as a new one.",
      "Know how a sentence ends before you start saying it.",
    ],
    walkthrough: {
      ask: "Same point, two goes. Which gets there sooner?",
      before: { name: "Started three times", line: "~I think we should,~ ~what I mean is, we need,~ I think we need to start earlier." },
      after: { name: "Finished once", line: "I think we should start earlier." },
      note: "The first one was fine. Finished, it's over in half the time.",
    },
  },
  {
    id: "pace",
    name: "Pace",
    why: "Too fast and people miss the point; too slow and they stop listening.",
    distinction:
      "Good pace changes speed. Any one speed, kept the whole way, sounds memorised.",
    howTo: [
      "Say your most important sentence slower than the rest.",
      "Slow down for your last sentence.",
      "Catch yourself rushing? Pause for a second, then keep going.",
    ],
    walkthrough: {
      ask: "Same words, two speeds. Which makes its point?",
      before: { name: "All one speed", line: "We tried it for a month, nobody noticed, and *it saved ten thousand dollars.*" },
      after: { name: "Slower for the point", line: "We tried it for a month, nobody noticed, and *it saved ten thousand dollars.*" },
      slow: 2,
      note: "Same words. In the second the last five take twice as long, so you can tell they matter.",
    },
  },
  {
    id: "range",
    name: "Variety",
    why: "Say the same phrase three times in a minute and that's what people remember.",
    distinction:
      "You already know enough words. Variety is reaching past the one you just used.",
    howTo: [
      "Name a thing in full once, like \"my new phone\". Then just say \"it\".",
      "Skip \"really\" and \"very\". Say the exact word instead.",
      "Say exactly what it is: \"exams\", not \"stuff\".",
    ],
    walkthrough: {
      ask: "Same phone, two ways. Which one moves along?",
      before: { name: "Said three times", line: "I love *my new phone.* *My new phone* takes great photos, and *my new phone* was half price." },
      after: { name: "Said once", line: "I love *my new phone.* It takes great photos, and it was half price." },
      note: "Once they know what it is, they don't need it again.",
    },
  },
];

export const TRAIT = Object.fromEntries(
  TRAITS.map((t) => [t.id, t])
) as Record<TraitId, TraitDef>;
