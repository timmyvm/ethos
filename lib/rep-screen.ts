/**
 * Rules of the recording screen (app/rep/page.tsx) worth a test, kept out
 * of the component so they can be read and checked on their own. The
 * screen stays mounted through Retake, Go again, Practice N of 3, Next
 * lesson and Another round, so most of these are about what one take may
 * claim when another came before it on the same day or the same screen.
 */

import { saidYes } from "./ai-consent";
import type { Cue } from "./carried-cue";
import type { RepRow } from "./client-data";
import { cueTitle, warmupLead } from "./cue-words";
import type { LevelN } from "./games";
import { inAppLine } from "./in-app";
import { KEEP_FROM_S, keepable } from "./kept-take";
import { MIN_WORDS_TO_SCORE, type RepMetrics } from "./metrics";
import { recordingText, type RepConfig } from "./rep-config";
import { personalBests, repairCue, type RewardMoment } from "./rewards";
import type { RingState } from "./presence";
import { bestMoment } from "./round-copy";
import type { RepairState, StreakState } from "./streak";
import { asTitle } from "./title";

/**
 * The streak roll-up plays on the take that made today count, and only
 * there: the increment is the event (#226), and its chime is earned once
 * (#140). A second take of a day already spoken used to roll 6 to 7 and
 * play the fanfare again, and so did a take whose row never landed while
 * yesterday kept the streak alive.
 */
export function celebratesStreak(
  streak: StreakState,
  before: { didToday: boolean } | null
): boolean {
  return streak.current > 0 && streak.didToday && !(before?.didToday ?? false);
}

/** "0:14": a length, as the recorder's clock has it. */
export function clock(seconds: number): string {
  const s = Math.max(0, Math.floor(seconds));
  return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, "0")}`;
}

/* ------------------------------------------------------------------ *
 * What the recorder says (components/rep/Minute.tsx). It has three places
 * for words and each has one job: the topic, one line under it (the thing
 * to do this time, or news about the last one or this one), and one line
 * over the key.
 * ------------------------------------------------------------------ */

/**
 * How long this one is meant to run, which is what the row of dots comes to: a
 * minute, unless the clock is the point of it (a game, the boss, a tight timer).
 * A first recording may ask for less (`?goal=30`). Past it nobody is stopped
 * until the most a recording runs (`maxSeconds`).
 */
export function goalOf(config: Pick<RepConfig, "kind" | "level" | "maxSeconds">, asked?: string | null): number {
  if (config.kind === "boss" || config.level !== null) return config.maxSeconds;
  const n = Math.round(Number(asked));
  return Math.min(config.maxSeconds, n >= 15 && n <= 60 ? n : 60);
}

/** One thing to do is one line: why it works is a second, and it goes. What needs its second half keeps it, a question and its answer, a first and a then; and so does what is one line with both. */
export function oneLine(tip: string): string {
  const [first = "", ...more] = tip.match(/[^.?!]+[.?!]+["”’']*\s*/g) ?? [tip];
  return !more.length || tip.length <= 32 || first.trim().endsWith("?") || /^(then|hold|say)\b/i.test(more[0]) ? tip : first.trim();
}

/**
 * The topic, and the one thing to do this time. The first of a practice's three
 * tactics is that thing; the other two come while they talk (lib/live-tips.ts).
 * A game says its own direction. On the day's first recording the cue carried from
 * the last one is it instead, in the two lines the reminder says it in
 * (lib/cue-words.ts).
 *
 * The older practices wrote the topic and what to do as one paragraph: the first
 * whole sentence of it is the topic. `also` is what this one does that the last one did
 * not. Before they start that is the one thing there is to say, and while they talk it
 * is happening, so then the thing to do is.
 */
export function askOf(config: RepConfig, cue: Pick<Cue, "kind" | "word" | "last"> | null = null): { topic: string; tip: string; also: string } {
  const { topic, heading } = recordingText(config);
  if (config.topic) return { topic: asTitle(topic), tip: bossTip(config.topic.truth.length), also: "" };
  if (config.level !== null) return { topic: asTitle(topic), tip: heading, also: "" };
  const also = [config.hidePrompt ? "The topic hides when you start." : "", config.interrupt ? "I cut in once." : ""].filter(Boolean).join(" ");
  const said = topic.match(/[^.?!]+[.?!]+/g)?.map((x) => x.trim()) ?? [topic];
  const at = said.length > 1 ? Math.max(0, said.findIndex((x) => x.length > 16)) : 0;
  const rest = said.filter((_, i) => i !== at).join(" ");
  /* a few of the older ones say how long in words, and the timer they are done to may be another length */
  const goal = goalOf(config);
  const tip = cue ? `${warmupLead(cue)}. ${cueTitle(cue)}.` : oneLine(rest || (config.tips[0] ?? "")).replace(/^(?:sixty|60)(?= seconds\b)/i, (n) => (goal === 60 ? n : String(goal)));
  return { topic: asTitle(said.length > 1 ? said[at] : topic), tip, also };
}
/**
 * Over somebody's very first recording, in the place of the lesson's own advice. "Close your mouth
 * between sentences" is good advice on the second day, and a telling off to somebody who has never
 * done this. There is one thing to do on the first, and it is his job to count. It names the key,
 * because "Just talk" had somebody talk for six seconds to a microphone that was off (25 Dec).
 */
export const FIRST_ASK = "Press Talk, then just talk. I’ll do the counting.";
/** And once it is on. */
export const FIRST_LIVE = "Just talk. I’ll do the counting.";
/** The boss's: how many there are to cover, because that is what beats him, and the check's own rule, because nobody may be marked down for what the screen never said (lib/rep-config.ts). */
export const bossTip = (points: number): string => `All ${points} points, from memory. Not sure of one? Say so.`;

/**
 * What they will not get for this one, said in the place of the advice before they talk,
 * and only where it changes something. The day's three numbers are given: a fourth is
 * counted as any other and has stars and no number. A boss with no number left has nobody
 * to check its points either, and it is once a week. A round is measured all the same, and
 * its rule has the place.
 */
export function newsBefore(p: { left: number | null; game: boolean; boss: boolean }): string | null {
  if (p.left !== 0 || p.game) return null;
  return p.boss ? "No score today, and I\u00a0can’t check your points." : "This one gets stars, not a score. Scores are back at midnight.";
}

/** Everything the one note on the recorder could have to say, the first that is true: under the clock in the booth, over the key in a game's room. Each is a sentence and has its stop, but for the one that is only going on ("Waiting for the mic"). With nothing to add it is empty: how long is on the clock, and Today has just said it. */
interface OverRecord {
  text: string;
  /** which one it is, for a camera and a test */
  kind: "wait" | "offline" | "no-video" | "video" | "first" | "browser" | "noise" | "keep" | "spent" | "best" | "none";
  /** it is a promise about the mic or the camera, and Privacy says the rest */
  privacy?: boolean;
}

export function overRecord(p: {
  /** the phone is being asked for its mic, and it is taking a moment */
  waiting?: "mic" | "camera" | null;
  online?: boolean;
  /** they have said yes to the two services, so with no signal it does send itself. Asked of the phone where nobody says (lib/ai-consent.ts) */
  sends?: boolean;
  /** half a minute to think, under a topic that says already that the mic is off */
  thinking?: boolean;
  /** they asked for the camera and what reads it would not load */
  noVideo?: boolean;
  video?: boolean;
  /** nobody has recorded anything here yet, and no screen before this one said it */
  news?: boolean;
  /** another app's browser (lib/in-app.ts) */
  inApp?: string | null;
  crowdNoise?: boolean;
  /** the day after a miss, while two can still keep it (lib/streak.ts) */
  repair?: Pick<RepairState, "run" | "counted"> | null;
  /** a round, and the day's numbers are given: its own rule stands where that is said of any other (`newsBefore`) */
  spent?: boolean;
  /** a game's best at this level, in a sentence */
  best?: string | null;
}): OverRecord {
  if (p.waiting) return { kind: "wait", text: p.waiting === "camera" ? "Waiting for the camera" : "Waiting for the mic" };
  if (p.online === false) return { kind: "offline", text: `You’re offline. ${(p.sends ?? saidYes()) ? "It\u00a0sends\u00a0itself\u00a0when\u00a0you’re\u00a0online." : "It’s\u00a0kept\u00a0safe\u00a0here."}` };
  if (p.thinking) return { kind: "none", text: "" };
  if (p.noVideo) return { kind: "no-video", text: "Video couldn’t load. Voice works." };
  if (p.video) return { kind: "video", text: "The video never leaves this device.", privacy: true };
  if (p.news) return { kind: "first", text: "The mic is only on while you record.", privacy: true };
  if (p.inApp) return { kind: "browser", text: inAppLine(p.inApp) };
  if (p.crowdNoise) return { kind: "noise", text: "Headphones on, or the café bleeds into your mic." };
  if (p.repair) return { kind: "keep", text: `${repairCue(p.repair)}.` };
  if (p.spent) return { kind: "spent", text: "This one gets stars, not a score." };
  if (p.best) return { kind: "best", text: p.best };
  return { kind: "none", text: "" };
}

/**
 * Under the topic while they talk, and the only thing that is said while they do: when it will
 * stop by itself, in the last of the time there is; that they are there; a tactic at its moment;
 * and the one thing to do. A round's own words have said how long there is. What the camera has
 * to say about this second is over their own picture (`slipSays`).
 */
export function liveSays(p: { seconds: number; goal: number; cap: number; tip?: string | null; line: string }): string {
  if (p.goal < p.cap && p.cap - p.seconds <= LATE_S) return `It stops at ${clock(p.cap)}.`;
  if (p.goal < p.cap && p.seconds >= p.goal) return `That’s your ${p.goal === 60 ? "minute" : `${p.goal} seconds`}. Finish your point.`;
  return p.tip ? sentence(p.tip) : p.line;
}
/** A tactic is a label on every other screen and has no stop there. Here it takes turns with sentences, in their place. */
const sentence = (t: string): string => (/[.?!]["”’']?$/.test(t) ? t : `${t}.`);
/** Over their picture, for as long as it is so, and as big as the picture will hold: the phone is two steps away. What to do, and not what is wrong. */
export const slipSays = (ring: RingState): string | null => ({ ok: null, eyes: "Eyes up", slouch: "Head up", hands: "Hands up" })[ring];

/** Whatever else can come to stand under the topic, which keeps its room before it does: so the minute is in one place from before Record to the end. */
export const tipRooms = (ready: string, goal: number, cap: number): string[] => [ready, ...(goal < cap ? [liveSays({ seconds: goal, goal, cap, line: "" })] : [])];
/** the last of the time there is, when the clock changes colour */
export const LATE_S = 10;

/** What there is to say about a minute that did not come to anything, under the topic. Never an error: the screen is ready again, and trying again is pressing Record. */
export interface AboutMinute { title: string; line: string }

/** Stopped before there was anything to hear (#406): how long it ran, that nothing went, and the one bar a score has. */
export function tooShort(seconds: number): AboutMinute {
  /* one that ran under half a second still ran: never "0:00" */
  return { title: `Stopped at ${clock(Math.max(1, Math.round(seconds)))}`, line: `Nothing was sent. A score needs ${MIN_WORDS_TO_SCORE} words.` };
}

/** Why one goes when it is left, and null for one that is kept: lib/kept-take.ts's rule, in words. */
function whyItGoes(p: { seconds: number; game: boolean; boss: boolean }): string | null {
  if (p.boss) return "The boss only counts when you finish it";
  if (p.game) return "A round only counts when you finish it";
  return keepable(p) ? null : `Under ${KEEP_FROM_S} seconds isn’t kept`;
}

/** What the sheet over a recording asks, and what its second key does. */
interface Asking {
  title: string;
  line: string;
  go: string;
  /** what they said goes for good if they press it */
  goes: boolean;
}

/** Leaving one with something said in it. The words say what will happen to it, and lib/take-state.ts does that. */
export function leaveSays(p: { seconds: number; game: boolean; boss: boolean; here: string }): Asking {
  const why = whyItGoes(p);
  return {
    title: "Leave without this one?",
    line: why ? `${why}, so this one goes.` : `Your ${clock(p.seconds)} stays on this ${p.here} until midnight, or until you record another.`,
    go: "Leave",
    goes: why !== null,
  };
}

/** Starting one over with something said in it. */
export function overSays(seconds: number): Asking {
  return { title: "Start over?", line: `Your ${clock(seconds)} goes.`, go: "Start over", goes: true };
}

/** The phone took the mic while the sheet was asking, so nobody answered it: what became of the recording, which is what the sheet had said. */
export function lostAsked(p: { seconds: number; game: boolean; boss: boolean }): AboutMinute {
  const why = whyItGoes(p);
  return why
    ? { title: `Stopped at ${clock(p.seconds)}`, line: `Nothing was sent. ${why}.` }
    : { title: `Your ${clock(p.seconds)} is still here`, line: "It waits on Today until midnight, or until you record another." };
}

/**
 * The mic stopped hearing a take before Stop (#412): on the wait's panel
 * and on the results, when, and why as far as the page can tell (a hidden
 * page, or a track that ended). It cannot know who took the mic.
 */
export function micLostLine(lost: { at: number; why: "hidden" | "mic" }): string {
  const at = clock(lost.at);
  return lost.why === "hidden" ? `Stopped at ${at} when Ethos left the screen.` : `The mic cut out at ${at}.`;
}

/** The same, as Demos says it on results with no score to show. */
export function micLostSaid(lost: { at: number; why: "hidden" | "mic" }): string {
  const at = clock(lost.at);
  return lost.why === "hidden" ? `Ethos left the screen at ${at}. Go again when you’re ready.` : `The mic cut out at ${at}. Go again when you’re ready.`;
}

/**
 * The records it broke, a game round's best first. One too short to score
 * measured nothing, so it breaks none.
 */
export function recordsBroken(p: {
  scorable: boolean;
  /** The history from before this take, captured up front (personalBests). */
  prior: RepRow[];
  metrics: RepMetrics;
  ethosIndex: number | null;
  /**
   * A game round's best at its level (M4): `before` from the snapshot
   * taken before the take (#53), `now` with this round in. "Best round
   * yet" leads the records when it went up; a first round breaks nothing.
   */
  gameBest?: {
    game: string;
    level: LevelN;
    before: number | null;
    now: number | null;
  } | null;
}): RewardMoment[] {
  if (!p.scorable) return [];
  const round = p.gameBest ? bestMoment({ gameId: p.gameBest.game, ...p.gameBest }) : null;
  return [...(round ? [round] : []), ...personalBests(p.prior, p.metrics, p.ethosIndex)];
}

/**
 * Where the recording screen's back link goes when nothing sent a
 * `back`: the place a take of this kind is opened from. A game opens
 * from Games, and goes back there.
 */
export function defaultBack(config: { kind: string; lessonId: string }): string {
  if (config.kind === "boss") return "/boss";
  if (config.lessonId.startsWith("game:")) return "/games";
  return "/";
}

/**
 * The page that sent them, for somebody who goes back with nothing to show. `done=1`
 * opens a skill on the number a recording has just made (lib/skill-walk.ts), so only
 * the results go there with it: from the recorder it praised people, with a number, for
 * a minute they had not talked.
 */
export const withoutDone = (href: string): string => href.replace(/([?&])done=1(&|$)/, (_, a: string, b: string) => (b ? a : ""));

/**
 * recording-4: the back control names where it goes, like every other
 * back in the app (system-4), never a lowercase "back". The
 * names are the tab bar's.
 */
export function backLabel(href: string): string {
  const path = href.split(/[?#]/)[0];
  if (path === "/") return "Today";
  if (path === "/games") return "Games";
  if (path === "/boss" || path.startsWith("/boss/")) return "Weekly boss";
  if (path.startsWith("/lessons/")) return "Lesson";
  if (path.startsWith("/practice/")) return "Skill";
  return "Back";
}

/** What stands over the wait, from Stop to the score: that he heard it, and nothing a recording could contradict. */
export const waitTitle = (): string => "Scoring your recording";
