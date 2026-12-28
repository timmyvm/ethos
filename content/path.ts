/**
 * The 1,645 practices the daily card used to draw from (DECISIONS #268, #473, #481).
 *
 * Nothing chooses from them any more: Talk opens the next practice of a lesson
 * (lib/next-practice.ts). They stay because recordings are filed by their ids and
 * links in old reminders carry them, so each has to go on opening what it opened.
 *
 * They are generated. Every prompt is a topic that shipped (lib/topics.ts), every
 * tip is the skill's own (content/traits.ts) or its shape's, and the only thing
 * written for one is its title. There are two tiers, never shown: 1 takes the
 * opinion and story topics, 2 explain and pitch.
 */

import { TRAIT, type TraitId } from "@/content/traits";
import { topicById, TOPICS, TOPIC_SHAPES, type Topic } from "@/lib/topics";

export interface PathItem {
  id: string;
  trait: TraitId;
  tier: 1 | 2;
  title: string;
  topicId: string;
  prompt: string;
  tips: string[];
}

/** Twelve titles a skill, taken in turn. */
const ANGLES: Record<TraitId, string[]> = {
  pause: [
    "The full stop",
    "Pause after your first point",
    "Pause, then the next idea",
    "Stay quiet for a second",
    "Pause before your best line",
    "Two seconds, on purpose",
    "A pause with no um",
    "Breathe where it ends",
    "Pause one second longer",
    "Pause to sound sure",
    "End, then wait",
    "Silence instead of um",
  ],
  fillers: [
    "Plan your first line",
    "Close your mouth",
    "One idea a sentence",
    "Five seconds, no um",
    "Say nothing between sentences",
    "Say it, or say nothing",
    "The um you don't notice",
    "Start without an um",
    "Slow down as you start",
    "Drop your go-to word",
    "Start with the point",
    "Swap the um for quiet",
  ],
  repairs: [
    "Finish the sentence",
    "Finish the one you started",
    "No second try",
    "Stick with your ending",
    "Know how it ends first",
    "Finish even the weak one",
    "Say it in one go",
    "Say it once",
    "Keep going to the end",
    "Correct as a new sentence",
    "Decide, then speak",
    "No going back",
  ],
  pace: [
    "Let it sink in",
    "Start at a steady speed",
    "Slow the important part",
    "Slow down a little",
    "Steady, then faster",
    "Give the point time",
    "Slow down for big ideas",
    "Not a race",
    "Speed up in the middle",
    "Keep a steady speed",
    "Start at your speed",
    "Change speed once",
  ],
  range: [
    "Name it once",
    "Use \"it\" the second time",
    "Name real things",
    "Don't repeat a word",
    "A second word for it",
    "Your go-to phrase",
    "Say the thing itself",
    "Don't name it twice",
    "New words the second time",
    "Use the short word",
    "No phrase twice",
    "Find a new word",
  ],
};

const TIER_SHAPES = {
  1: ["opinion", "story"],
  2: ["explain", "pitch"],
} as const;

function topicsForTier(tier: 1 | 2): Topic[] {
  const shapes: readonly string[] = TIER_SHAPES[tier];
  /* the old order was written before there were topics for what somebody came to do, and keeps to its own */
  return TOPICS.filter((t) => !t.goal && shapes.includes(t.shape));
}

/** t1 to t60: the topics each skill's first twelve a tier were cut from (#473). */
const FIRST_TOPICS = 60;
const isFirst = (t: Topic) => Number(t.id.slice(1)) <= FIRST_TOPICS;

/** The skill's own technique first, then what the topic's shape asks for. */
function tipsFor(trait: TraitId, topic: Topic, i: number): string[] {
  const own = TRAIT[trait].howTo;
  const shape = TOPIC_SHAPES[topic.shape].tips;
  return [own[i % own.length], own[(i + 1) % own.length], shape[i % shape.length]];
}

function build(): PathItem[] {
  const out: PathItem[] = [];
  (Object.keys(ANGLES) as TraitId[]).forEach((trait, t) => {
    for (const tier of [1, 2] as const) {
      const angles = ANGLES[trait];
      const first = topicsForTier(tier).filter(isFirst);
      /* A skill's first twelve, as they shipped: its own twelve of the tier's
         thirty from t1 to t60, starting where the skill before it stopped. */
      const own = angles.map((_, i) => first[(t * angles.length + i + (tier === 2 ? 3 : 0)) % first.length]);
      /* Then every topic of the tier from t61 on, the same for every skill (#481). */
      const rest = topicsForTier(tier).filter((x) => !isFirst(x));
      [...own, ...rest].forEach((topic, i) => {
        out.push({
          id: `${trait}-${tier}-${i + 1}`,
          trait,
          tier,
          title: angles[i % angles.length],
          topicId: topic.id,
          prompt: topic.prompt,
          tips: tipsFor(trait, topic, i),
        });
      });
    }
  });
  return out;
}

export const PATH: PathItem[] = build();

/**
 * Six of them held a topic about a job. Somebody at school was given another in its
 * place, filed under the practice's id and "-school" (#489).
 */
const AT_SCHOOL: Record<string, string> = {
  "pause-1-10": "t42",
  "pause-2-5": "t40",
  "repairs-2-4": "t27",
  "repairs-2-11": "t40",
  "pace-1-4": "t42",
  "range-2-10": "t27",
};

const STAND_INS: PathItem[] = PATH.flatMap((item) => {
  const topic = topicById(AT_SCHOOL[item.id]);
  if (!topic) return [];
  const place = Number(item.id.split("-")[2]) - 1;
  return [{ ...item, id: `${item.id}-school`, topicId: topic.id, prompt: topic.prompt, tips: tipsFor(item.trait, topic, place) }];
});

const BY_ID = new Map([...PATH, ...STAND_INS].map((p) => [p.id, p]));

export function pathItemById(id: string | null | undefined): PathItem | null {
  return (id && BY_ID.get(id)) || null;
}
