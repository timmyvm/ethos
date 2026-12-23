import { Fragment, type ReactNode } from "react";
import { SLOTS } from "@/components/press/Line";
import { grooveOf, seeded, type Groove } from "@/lib/record";

/** Two first recordings, because he offers two ways to start. Both are acted: nothing here hears a microphone. */
export interface ActedTake {
  topic: string;
  /** the topic as a card says it */
  short: string;
  /** seconds asked for, and seconds spoken */
  goal: number;
  seconds: number;
  words: number;
  pace: number;
  ums: number[];
  quiet: [number, number][];
}
export const TAKES = {
  easy: { topic: "Tell me about your day so far", short: "Your day so far", goal: 30, seconds: 31, words: 76, pace: 147, ums: [0.4, 4.2, 22], quiet: [[7, 8.6], [14.6, 16.2], [25, 26.4]] },
  level: { topic: "Whether you’d rather be respected or liked", short: "Respected or liked?", goal: 60, seconds: 62, words: 153, pace: 148, ums: [0.6, 4.4, 22], quiet: [[9, 11.4], [17, 18.8], [30, 32.8], [44, 46.2]] },
} satisfies Record<string, ActedTake>;
export type Take = keyof typeof TAKES;

/** What was said about each topic, acted like the rest. `um` is where one was, and there are three in every one because there are three on its line. */
const SAID: { [topic: string]: string } = {
  "Tell me about your day so far": "um so I got up late, and then I had, um toast. Which is not a story. But then my housemate walks in with, um a parrot, and nobody has explained the parrot.",
  "Whether you’d rather be respected or liked": "um respected. Because, um liked is lovely until somebody has to make a decision. Then the whole room goes quiet and, um looks at you.",
  "The best advice you ignored": "um start early. Everyone said it, and, um I nodded every time. Then it was the night before with nine pages to write, um and I finally understood it.",
  "A rule you’d scrap tomorrow": "um dress codes. Because, um nobody has ever listened harder because of a tie. You get judged on the shirt, um before you’ve opened your mouth.",
  "What makes a good apology": "um it’s short. If it has, um a but in it, you’re arguing. Say what you did, say it was wrong, um and then stop talking.",
  "The last thing you changed your mind about": "um running. I used to think, um people who run were showing off. Then I did it for a month, um and now I’m the one showing off.",
  "Whether small talk is a skill": "um yes. Because, um the weather is never about the weather. You’re finding out whether somebody wants to talk, um and that’s worth knowing.",
  "Something people always get wrong": "um being quiet. People think, um you’ve got nothing to say. Usually you’re just waiting for a gap, um and nobody leaves one.",
};
const DROP = "|";
/** The words, with each um in its own place: `lit` is the one being played. */
export function heardFor(topic: string, lit: number): ReactNode {
  const parts = (SAID[topic] ?? SAID["Whether you’d rather be respected or liked"]).replace(/(^|\s)um\s/g, `$1${DROP}`).split(DROP);
  return parts.map((p, i) => <Fragment key={i}>{i ? <><mark className="um" data-lit={lit === i - 1 ? "" : undefined}>{i === 1 ? "Um" : "um"}</mark>{" "}</> : null}{p}</Fragment>);
}

/**
 * How loud the acted voice was, slot by slot: each phrase comes up, falls away
 * and stops, no two words in it are as loud as each other, and an um drones.
 */
function levels(take: Take): number[] {
  const { seconds, ums, quiet } = TAKES[take];
  const r = seeded(take === "easy" ? 11 : 23);
  const rough = Array.from({ length: SLOTS }, () => r());
  const edges = [0, ...quiet.flat(), seconds];
  return rough.map((v, i) => {
    const s = ((i + 0.5) / SLOTS) * seconds;
    if (quiet.some(([a, b]) => s > a && s < b)) return 0;
    if (ums.some((u) => Math.floor((u / seconds) * SLOTS) === i)) return 0.52;
    const from = Math.max(...edges.filter((e) => e <= s));
    const to = Math.min(...edges.filter((e) => e > s));
    const phrase = Math.sin(Math.PI * Math.min(1, Math.max(0, (s - from) / (to - from)))) ** 0.6;
    return Math.max(0.14, phrase * (0.26 + 0.74 * v ** 1.3));
  });
}
const LEVELS = { easy: levels("easy"), level: levels("level") } as Record<Take, number[]>;

/** The same voice at a second of it, for a mic that is open. */
export const loudAt = (take: Take, s: number): number => (LEVELS[take][Math.floor((s / TAKES[take].seconds) * SLOTS) % SLOTS] ?? 0) * (0.72 + 0.28 * Math.abs(Math.sin(s * 10.7)));

/** The recording as the line draws it: how loud each of its slots was. */
export const barsOf = (take: Take): readonly number[] => LEVELS[take];
export const slotOf = (take: Take, s: number) => Math.min(SLOTS - 1, Math.floor((s / TAKES[take].seconds) * SLOTS));
/** The slots his ums fall in, each its own: two in one slot would be counted as one. */
export const umSlots = (take: Take): number[] => TAKES[take].ums.reduce<number[]>((out, u) => { let i = slotOf(take, u); while (out.includes(i)) i++; return [...out, i]; }, []);

/** The same recording as a groove. Its colour is given to it when it goes on a record. */
export const grooveOfTake = (take: Take): Groove => {
  const { seconds, ums, quiet } = TAKES[take];
  return grooveOf({ seconds, ums, pauses: quiet.map(([a, b]) => ({ t: a, len: b - a })), loud: LEVELS[take] }, 7, "pink");
};

export const clock = (s: number) => `${Math.floor(s / 60)}:${String(Math.floor(s) % 60).padStart(2, "0")}`;
