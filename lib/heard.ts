/**
 * What he heard: his one line about a recording, what in it can be played, and
 * the one thing to do about it next time. The second screen after a recording
 * (components/result/Heard.tsx).
 *
 * The line is about what the recording was FOR: the skill of its lesson, a
 * game's own rule, what a boss's fact check found wrong. How many of its points
 * they covered has been a screen of its own by then (components/result/Points.tsx),
 * so a boss with nothing wrong in it is not here. Where they were carrying a cue from another
 * day (lib/carried-cue.ts) the first recording of the day answers that first,
 * because that is the thing they came back to do.
 *
 * How many there were he never says of his own: the score has just counted them out
 * (components/result/Score.tsx). His line is where they were, or what they were, or
 * whether that is a lot.
 *
 * It is speech, so it has its full stop, and it can be dry. Every number in it
 * is a field of the recording or a second in it, and `**bold**` is the part that
 * was counted (components/press/Bubble.tsx). About sixty letters at most: it is
 * the heading of a screen.
 */

import type { TraitId } from "@/content/traits";
import { wrongSay, type Wrong } from "./boss-fight";
import { cueShortSentence, type CueAnswer, type CueStep } from "./carried-cue";
import { everyLine } from "./dimension-rows";
import { clock, FILLER_LEAD_S, FILLER_TAIL_S, PACE_ZONE } from "./glance";
import { markWord } from "./life";
import { HELD_MIN_S, type FillerHit, type Pause, type RepMetrics, type Word } from "./metrics";
import { filledWords, landedPause, PAUSE_WHY_WORDS, pauseWhy, type MarkedPause } from "./pause-mark";
import { MOMENT_LEAD_S, MOMENT_TAIL_S } from "./pause-quality";
import type { GameRound } from "./round";
import { clockTenth, decidingCutIn, gapSecs, secs, type RoundReveal } from "./round-copy";
import { transcriptPieces, type TranscriptUnit } from "./transcript-words";

/** Something in the recording that can be played: a filler, a pause, a word, or how it went from the start. */
export interface HeardMoment {
  kind: "um" | "pause" | "word" | "good" | "wrong" | "all";
  /** where it is, on the recording's clock, and as a key shows it */
  t: number;
  clock: string;
  /** where playing it starts and stops: a breath either side */
  from: number;
  until: number;
  /** the key's name, for somebody who cannot see it */
  label: string;
}

export interface Heard {
  say: string;
  /** what his counter reads: the thing in the line that was counted, or null where nothing was, or the keys under it are the count */
  count: number | null;
  /** in the order they were said */
  moments: HeardMoment[];
  /** what to do about it, and when */
  next: { when: string; line: string } | null;
  /** a boss: each thing they said that was wrong, what is right, and where to hear it. These are what the screen is about, and not their fillers. */
  wrong?: readonly HeardWrong[];
}
export interface HeardWrong { quote: string; why: string; /** they said they were not sure of it */ unsure: boolean; moment: HeardMoment | null }

type Judged = Pause & { verdict?: string; note?: string };

/* ------------------------------------------------------------- moments */

const words = (n: number, one: string, many = `${one}s`) => `${n} ${n === 1 ? one : many}`;
export const fillerMoment = (f: FillerHit): HeardMoment => ({ kind: "um", t: f.t, clock: clock(f.t), from: Math.max(0, f.t - FILLER_LEAD_S), until: f.t + FILLER_TAIL_S, label: `Hear “${f.word}” at ${clock(f.t)}` });
/** One they had saved, said: it plays like a filler, and it is the opposite of one. */
export const savedMoment = (f: FillerHit): HeardMoment => ({ ...fillerMoment(f), kind: "good" });
export const pauseMoment = (p: Judged): HeardMoment => ({ kind: "pause", t: p.t, clock: clock(p.t), from: Math.max(0, p.t - MOMENT_LEAD_S), until: p.t + p.len + MOMENT_TAIL_S, label: `Hear the pause at ${clock(p.t)}, ${p.len.toFixed(1)} seconds, ${PAUSE_WHY_WORDS[pauseWhy(p as MarkedPause)]}` });
const wordMoment = (u: TranscriptUnit): HeardMoment => ({ kind: "word", t: u.start!, clock: clock(u.start!), from: Math.max(0, u.start! - FILLER_LEAD_S), until: u.start! + FILLER_TAIL_S, label: `Hear “${u.display}” at ${clock(u.start!)}` });

/** as long as it takes to hear how somebody talks */
const TOP_S = 12;
const fromTheTop = (durationS: number): HeardMoment => ({ kind: "all", t: 0, clock: "0:00", from: 0, until: Math.min(TOP_S, durationS), label: "Hear it from the start" });

const byTime = <T extends { t: number }>(list: readonly T[] | null | undefined) => [...(list ?? [])].sort((a, b) => a.t - b.t);
/** The pauses the score counts: long enough to be one, and never a beat between two words. */
export const heldPauses = (m: Pick<RepMetrics, "pauses">): Judged[] => byTime(m.pauses as Judged[]).filter((p) => p.kind !== "beat" && p.len >= HELD_MIN_S);

/* ---------------------------------------------------------- his line */

const cap = (s: string) => s[0].toUpperCase() + s.slice(1);

/** The word said more than any other, and how many times. The one said first wins a tie. */
function most(fillers: readonly FillerHit[]): { word: string; n: number } | null {
  const counts = new Map<string, number>();
  for (const f of fillers) counts.set(f.word, (counts.get(f.word) ?? 0) + 1);
  let top: { word: string; n: number } | null = null;
  for (const [word, n] of counts) if (!top || n > top.n) top = { word, n };
  return top;
}

const AN_UM = new Set(["um", "uh", "er", "erm", "umm", "uhh", "ah", "hm", "hmm", "mm"]);

function fillersSay(m: RepMetrics, spoken?: readonly Word[] | null): string {
  const n = m.fillerCount;
  const s = Math.round(m.durationS);
  if (n === 0) return "**Not one**, from your first word to your last.\nI listened hard.";
  const all = byTime(m.fillers);
  /* a recording that kept how many and not when: how often is all there is to add */
  if (!all.length) { const often = everyLine(n, m.durationS); return often ? `That’s **${often}**.` : `**Just the one**, in ${s} seconds.`; }
  if (n === 1) return `**Just the one**, at ${clock(all[0].t)}.`;
  const start = spoken?.length ? spoken[0].start : null;
  if (start !== null && all[0].t <= start + 0.05) return `**“${cap(all[0].word)}”** was your first word.`;
  const top = most(all)!;
  if (!AN_UM.has(top.word) && top.n === n) return n === 2 ? `**Both** were “${top.word}”.` : `**Every one was “${top.word}”**.\n${cap(top.word)}, every one.`;
  if (!AN_UM.has(top.word) && top.n * 2 > n && top.n >= 2) return `**${top.n} of them** were “${top.word}”.`;
  const one = markWord([{ fillers: all }], 1);
  const last = all[all.length - 1];
  if (last.t < s / 2) return `**Not one ${one}** after ${clock(last.t)}.`;
  const early = all.filter((f) => f.t < 15).length;
  if (s >= 40 && early >= 3 && early * 3 >= n * 2 && early < n) return `**${early} of them** came in the first 15 seconds.`;
  if (all[0].t > s / 2) return `**Not one ${one}** until ${clock(all[0].t)}.`;
  return `First ${one} at **${clock(all[0].t)}**, last at **${clock(last.t)}**.`;
}

function pausesSay(m: RepMetrics): string {
  const held = heldPauses(m);
  const s = Math.round(m.durationS);
  if (!held.length) return `**${s} seconds**, and no pause longer than a breath.`;
  const filled = held.filter((p) => p.verdict === "filled").length;
  if (filled) return `**${words(filled, "pause")}** ${filledWords(held as MarkedPause[], filled)}.`;
  const good = held.filter((p) => landedPause(p as MarkedPause)).length;
  const n = held.length;
  if (!good) return n === 1 ? "**1 pause**, and it came mid-sentence." : `**${n} pauses**, and none after a full sentence.`;
  if (good < n) return `**${good} of ${n} pauses** came after a full sentence.`;
  return n === 1 ? "**1 pause**, after a full sentence.\nMore of those." : `**${n === 2 ? "Both" : `All ${n}`} pauses** came after a full sentence.\nLovely.`;
}

function restartsSay(m: RepMetrics): string {
  const n = m.repairCount ?? 0;
  if (!n) return "You finished **every sentence** you started.";
  /* "restarts" on its own reads as the recording's (#502): it is always a sentence that was started twice */
  const often = everyLine(n, m.durationS)?.replace("one every", "every").replace("one a", "once a");
  return often ? `That’s a sentence started twice **${often}**.` : "Every other sentence **got there first time**.";
}

function paceSay(m: RepMetrics): string {
  const w = Math.round(m.wpm);
  const [lo, hi] = PACE_ZONE;
  if (w > hi) return `**${w - hi} words a minute too fast.**\nThat’s a lot to keep up with.`;
  if (w < lo) return `**${lo - w} words a minute too slow.**\nThere’s room to speed up.`;
  return `**${lo} to ${hi} words a minute** is easy to follow.\nNobody had to chase you.`;
}

/** The word said too often, or the vague one, with every time it was said. */
function rangeFound(p: { transcript?: string; words?: Word[] | null; fillers: FillerHit[] }): { top: TranscriptUnit; all: TranscriptUnit[]; vague: boolean } | null {
  const units = transcriptPieces(p.transcript ?? "", p.words, p.fillers).filter((u): u is TranscriptUnit => u.kind === "word");
  const repeats = units.filter((u) => u.mark === "repeat");
  if (repeats.length) {
    const top = repeats.reduce((a, b) => ((b.times ?? 0) > (a.times ?? 0) ? b : a));
    return { top, all: repeats.filter((u) => u.key === top.key), vague: false };
  }
  const vague = units.filter((u) => u.mark === "vague");
  return vague.length ? { top: vague[0], all: vague.filter((u) => u.key === vague[0].key), vague: true } : null;
}

function rangeSay(found: ReturnType<typeof rangeFound>): string {
  if (!found) return "**Not one word** you leaned on.\nNo favourites.";
  if (found.vague) return `**“${found.top.display}”** could be anything.`;
  return `You said **“${found.top.display}” ${words(found.top.times ?? found.all.length, "time")}**.`;
}

/** Yesterday's cue, answered: the count of the one thing they were asked to change, against the last one. */
function answerSay(a: CueAnswer): string {
  const w = a.word ? `“${a.word}”` : "";
  const n = a.now;
  const was = a.before;
  const against = n === was ? ", same as last time." : `, ${n < was ? "down" : "up"} from ${was}.`;
  const done = a.held ? "\nThat’s the one I asked for." : "";
  switch (a.kind) {
    case "filler":
    case "repeat":
      if (!n) return `**No ${w}** this time.\nIt was ${was} before.`;
      return `**${w} ${n === 1 ? "once" : n === 2 ? "twice" : `${n} times`}**${against}${done}`;
    case "searching":
      return n ? `**${words(n, "pause")}** mid-sentence${against}${done}` : `**No pauses** mid-sentence.\nIt was ${was} before.`;
    case "filled":
      return n ? `**${words(n, "pause")}** had an um${against}${done}` : `**Every pause** was quiet.\nIt was ${was} with an um before.`;
    case "unheld":
      return n ? `**${words(n, "pause")}** after a full sentence, up from none.` : "**No pauses** after a full sentence yet.";
    case "restarts":
      return n ? `**${words(n, "sentence")}** got started twice${against}${done}` : `**No sentence** got started twice.\nIt was ${was} before.`;
    case "fast":
    case "slow":
      return `**${n} words a minute**${against}${done}`;
  }
}

function roundSay(round: GameRound, reveal: RoundReveal): string {
  if (round.game === "qa") {
    const f = decidingCutIn(round);
    if (!f || f.at === null) return `You stopped at **${clock(round.lastWord ?? round.durationS)}**, before I got a word in.`;
    const gap = f.gap === null ? "" : gapSecs(f);
    if (f.verdict === "through") return `I cut in at ${clock(f.at)} and you **talked straight through me**.`;
    if (f.verdict === "filled") return f.fillerWord ? `I cut in, and you said **“${f.fillerWord}”**.` : "I cut in, and there was **a sound** where the pause goes.";
    if (f.verdict === "held") return `**${gap} of quiet** after I cut in.\nThat’s how it’s done.`;
    if (f.verdict === "long") return `**${gap}** after I cut in.\nToo long. I nearly checked on you.`;
    return `**${gap}** after I cut in.\nHold it for ${HELD_MIN_S} and it counts.`;
  }
  if (round.game === "rush") {
    if (round.stoppedBy === "clock" || round.lastWord === null) return `The clock got you at **${clock(round.cap)}**.`;
    return `**${secs(round.spare ?? Math.max(0, round.cap - round.lastWord))} to spare**.\nYour last word was at ${clockTenth(round.lastWord)}.`;
  }
  const last = round.lastWord;
  if (last === null) return `You stopped at **${clock(round.durationS)}**.`;
  if (round.inWindow) return round.numberAtEnd ? `Last word at **${clock(last)}**, and you ended on a number.` : `Last word at **${clock(last)}**.\nRight in the window.`;
  if (reveal.note?.startsWith("under")) return `Last word at **${clock(last)}**, ${reveal.line ?? "too short."}`;
  return round.stoppedBy === "clock" ? `The clock got you at **${clock(round.cap)}**.` : `Last word at **${clockTenth(last)}**, past the window.`;
}

/** A breath before it, and to the end of the sentence it was in. */
const wrongMoment = ({ quote, at }: Wrong): HeardMoment | null => at && { kind: "wrong", t: at.from, clock: clock(at.from), from: Math.max(0, at.from - 0.6), until: at.until + 0.6, label: `Hear “${quote}” at ${clock(at.from)}` };

/* -------------------------------------------------- what to do about it */

/** What to do next time about what the recording was for, where nothing is being carried. */
function nextFor(trait: TraitId, m: RepMetrics, found: ReturnType<typeof rangeFound>): string | null {
  if (trait === "pause") {
    const held = heldPauses(m);
    if (!held.length) return "Finish one sentence, then stop for a second.";
    return held.every((p) => landedPause(p as MarkedPause)) ? "One more pause than this time." : "Full stop first, then the pause.";
  }
  if (trait === "repairs") return (m.repairCount ?? 0) ? "Finish the sentence, even if a better one turns up." : null;
  if (trait === "pace") return m.wpm > PACE_ZONE[1] ? "Stop for a beat at every full stop." : m.wpm < PACE_ZONE[0] ? "Keep each sentence moving to its end." : null;
  if (trait === "range") return found ? `Find another word for “${found.top.display}”.` : null;
  const n = m.fillerCount;
  if (!n) return null;
  return n === 1 ? "None at all." : "Leave a gap where the filler was.";
}

/** An um on the very first word has its own fix, and it is the same one the cue gives: silence where it was. */
const START_WITH_SILENCE = "Start with silence. One breath, then your first word.";

export function heardOf(p: {
  /** what the recording was for */
  trait: TraitId;
  metrics: RepMetrics;
  words?: Word[] | null;
  transcript?: string;
  scorable: boolean;
  /** a game's round, and what the ladder says of the next one */
  round?: { round: GameRound; reveal: RoundReveal; next: string | null } | null;
  /** the week's boss: what its fact check found wrong */
  boss?: { wrong: readonly Wrong[] } | null;
  /** the cue they were carrying, and the one they carry out (lib/carried-cue.ts) */
  cue?: CueStep | null;
  /** five in a row under their usual: what did move, or what to try (lib/firsts.ts) */
  plateau?: { sentence: string; cue: string | null } | null;
  /** their first: what they said bothers them, in the introduction ("rushing") */
  said?: string | null;
}): Heard | null {
  const { trait, metrics: m } = p;
  if (!p.scorable) return null;
  const ums = byTime(m.fillers).map(fillerMoment);
  const found = trait === "range" ? rangeFound({ transcript: p.transcript, words: p.words, fillers: m.fillers ?? [] }) : null;
  const n = m.fillerCount;
  const plain = (say: string, next: Heard["next"], count: number | null = n, moments = ums): Heard => ({ say, count, moments, next });

  if (p.round) {
    const { round, reveal, next } = p.round;
    const cut = round.game === "rush" ? [] : round.cutIns.flatMap((f) => (f.at === null ? [] : [{ kind: "pause" as const, t: f.at, clock: clock(f.at), from: Math.max(0, f.at - 1), until: Math.max(f.at, f.gapTo ?? f.at) + MOMENT_TAIL_S, label: `Hear me cut in at ${clock(f.at)}` }]));
    return plain(roundSay(round, reveal), next ? { when: "Next round", line: next } : null, null, cut.length ? cut : [fromTheTop(m.durationS)]);
  }
  if (p.boss) {
    const { wrong } = p.boss;
    if (!wrong.length) return null;
    return { ...plain(wrongSay(wrong.length), null, wrong.length, []), wrong: wrong.map((w) => ({ quote: w.quote, why: w.why, unsure: w.hedged, moment: wrongMoment(w) })) };
  }

  const carried = p.cue?.cue ? { when: "Tomorrow", line: cueShortSentence(p.cue.cue) } : null;
  const own = nextFor(trait, m, found);
  let next = carried ?? (own ? { when: "Next time", line: own } : null);
  const first = m.fillers?.length && p.words?.length ? byTime(m.fillers)[0].t <= p.words[0].start + 0.05 : false;
  if (first && p.cue?.cue?.kind === "filler") next = { when: "Tomorrow", line: START_WITH_SILENCE };

  if (p.cue?.answer) return plain(answerSay(p.cue.answer), next, p.cue.answer.kind === "fast" || p.cue.answer.kind === "slow" ? null : p.cue.answer.now);
  if (p.plateau) return plain(p.plateau.sentence, p.plateau.cue ? { when: "Next time", line: p.plateau.cue } : next, null);

  const say =
    trait === "pause" ? pausesSay(m)
    : trait === "repairs" ? restartsSay(m)
    : trait === "pace" ? paceSay(m)
    : trait === "range" ? rangeSay(found)
    : fillersSay(m, p.words);
  const count = trait === "pause" ? heldPauses(m).length : trait === "range" && found && !found.vague ? (found.top.times ?? found.all.length) : null;
  /* A key plays the thing he is talking about, or nothing in particular: how fast they went is heard from the start, and nobody has the second a sentence was begun again. */
  const moments = trait === "pause" && heldPauses(m).length ? heldPauses(m).map(pauseMoment) : found ? found.all.filter((u) => u.start !== null).map(wordMoment) : trait === "pace" || trait === "repairs" ? [fromTheTop(m.durationS)] : ums;
  if (!p.said) return plain(say, next, count, moments);
  /* "You said repeating yourself. You said..." says it twice */
  const answer = found && !found.vague ? `**“${found.top.display}”** came up ${words(found.top.times ?? found.all.length, "time")}.` : say;
  return plain(`You said ${p.said}.\n${answer}`, next, count, moments);
}
