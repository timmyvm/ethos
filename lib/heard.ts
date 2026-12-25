/**
 * What he heard: the one thing to do about a recording, and the few seconds of it that
 * show why. The second screen after a recording (components/result/Heard.tsx).
 *
 * The title is the cue they carry (lib/carried-cue.ts), said as tomorrow's recorder will
 * say it. Under it is them doing the other thing, and then the same few seconds as they could
 * have been: without the um, said once, in one go, or with a pause where the sentence ended.
 * Nobody has to be told what it would be like. Everything that does not lead there is somewhere else: how many there were is on
 * the score, what was wrong in a boss is on his page (lib/result-boss.ts), how a round went
 * is on the round's (lib/result-round.ts), and all of the words are in Every number.
 *
 * It is speech, so it can be dry, and every second in it is a second of the recording.
 */

import type { TraitId } from "@/content/traits";
import { chooseCue, cueDay, cueIsFor, holds, measure, type Cue, type CueAnswer, type CueKind, type CueStep, type CueTake } from "./carried-cue";
import { cueTitle } from "./cue-words";
import { clock, PACE_ZONE } from "./glance";
import { isHum } from "./life";
import { HELD_MIN_S, fillerSpans, type RepMetrics, type Word } from "./metrics";
import { heldPauses, landedPause, pauseWhy, type MarkedPause } from "./pause-mark";
import { restartsFrom } from "./restarts";
import { isExact } from "./result-words";
import type { Fact } from "./score-view";
import { stem, transcriptPieces, type TranscriptUnit } from "./transcript-words";

/** Something in a recording that can be played, on a key of its own (Hostile's notes, lib/hostile-view.ts). */
export interface HeardMoment {
  kind: "um" | "pause" | "word" | "good" | "wrong" | "all";
  t: number;
  clock: string;
  from: number;
  until: number;
  label: string;
}

/** A few seconds of it. All of these are on the recording's own clock. */
export interface HeardPart {
  from: number;
  until: number;
  /** when the thing it is about happens */
  at: number;
  /** what the same few seconds are heard without: an um, a first try, or only the quiet they left in the wrong place, or did not leave in the right one */
  cut: { from: number; until: number } | null;
  /** how long it is quiet in its place, where that is not the short breath an um leaves (lib/result-cut.ts QUIET_S) */
  quiet?: number;
}
/** A sentence said in one go: there is no pause left to hear in the middle of it. */
const RUN_S = 0.06;
/** And a pause after a full stop, as long as a clean one is. */
const HELD_S = 0.9;

export interface Heard {
  /**
   * next   the one thing to do, over them not doing it
   * word   the word they lean on, and how often: after the lesson about it
   * said   a phrase they had saved, said
   * well   there is nothing to do about it, and this is why
   */
  kind: "next" | "word" | "said" | "well";
  title: string;
  /** their better words, on `said`, and what they used to say */
  better: string | null;
  struck: string | null;
  /** something else that is true, under the title: how the last few went */
  under: string | null;
  part: HeardPart | null;
  /** what the second one is called */
  other: string | null;
}

/* ------------------------------------------------------------- where to hear it */

/** a sentence is played whole if it is no longer than this, and shorter where it is played twice; otherwise so much of it either side of what it is about */
const WHOLE_S = 9;
const TWICE_S = 6.5;
const SIDE_S = 3;
/** a breath of room before the first word of it, and after the last */
const IN_S = 0.12;
const OUT_S = 0.22;
/** and it is never less than this: anything shorter is over before anybody has begun to listen */
const LEAST_S = 2.4;

type Where = { words: readonly Word[]; units: readonly TranscriptUnit[]; seconds: number };

/** The words round something, as many as belong with it: the sentence it was in, or the nearest few seconds of a long one. */
function round({ words, units, seconds }: Where, from: number, until: number, whole = WHOLE_S): { from: number; until: number } {
  const u = units.find((x) => x.start !== null && Math.abs(x.start - from) < 0.06) ?? [...units].reverse().find((x) => x.start !== null && x.start <= from + 0.02);
  const same = u ? units.filter((x) => x.sentence === u.sentence && x.start !== null && Math.abs(x.start - (u.start ?? 0)) < 40) : [];
  const last = same.length ? words.find((w) => Math.abs(w.start - same[same.length - 1].start!) < 0.06) : undefined;
  const begins = same[0]?.start ?? from;
  const ends = last?.end ?? until;
  const near = (list: readonly Word[]) => list[0];
  /* all of it, or from its start, or to its end, whichever of them there is time for */
  const long = whole - (until - from), all = ends - begins <= whole;
  const a = all || from - begins <= long / 2 ? Math.min(begins, from) : (near(words.filter((w) => w.start >= from - SIDE_S))?.start ?? from);
  let b = all || ends - until <= long / 2 ? Math.max(ends, until) : (near([...words].reverse().filter((w) => w.end <= until + SIDE_S))?.end ?? until);
  /* two words are not enough to hear anything by: on into the next sentence, a word at a time */
  for (const w of words) if (b - a < LEAST_S && w.start >= b - 0.05) b = w.end;
  /* never into the word on the other side of either end */
  const before = [...words].reverse().find((w) => w.end <= a + 0.02 && w.start < a), after = words.find((w) => w.start >= b - 0.02);
  return { from: Math.max(0, before?.end ?? 0, a - IN_S), until: Math.min(seconds, after?.start ?? seconds, b + OUT_S) };
}

/** Everywhere a filler is, from the start of its first word to the end of its last. */
const saidAt = (words: readonly Word[], word: string | null) => fillerSpans(words as Word[]).filter((s) => !word || s.label === word).map((s) => ({ from: words[s.index].start, until: words[s.index + s.length - 1].end }));

/** The word list can hold one that takes no time at all, and with that left out nothing is. */
const CAN_GO_S = 0.08;
/** The one that shows it best: with words on both sides, and with no other um in the same few seconds, because that one would still be there. Where not one of them can be left out, the first is there to be heard, once. */
function clearest(w: Where, all: readonly { from: number; until: number }[]): HeardPart | null {
  const others = saidAt(w.words, null);
  let best: { part: HeardPart; marks: number } | null = null;
  for (const it of all.filter((x) => x.until - x.from >= CAN_GO_S)) {
    const span = round(w, it.from, it.until, TWICE_S);
    const crowd = others.filter((o) => o.from !== it.from && o.from >= span.from && o.from < span.until).length;
    const lone = Number(it.from - span.from < 0.7) + Number(span.until - it.until < 0.7);
    const marks = crowd * 3 + lone * 2;
    if (!best || marks < best.marks) best = { part: { ...span, at: it.from, cut: it }, marks };
  }
  return best?.part ?? (all[0] ? { ...round(w, all[0].from, all[0].until), at: all[0].from, cut: null } : null);
}

/** Where one sentence stops and the next begins, and how long they left there. */
function stopsIn({ units, words }: Where): { end: number; next: number; gap: number }[] {
  return units.flatMap((u, i) => {
    const next = units[i + 1];
    if (!next || next.sentence === u.sentence || u.start === null || next.start === null) return [];
    const end = words.find((x) => Math.abs(x.start - u.start!) < 0.06)?.end;
    return end === undefined ? [] : [{ end, next: Math.max(end, next.start), gap: next.start - end }];
  });
}

/** A few seconds of the pace they went at: the fastest there was, or the slowest. What would mend it is a stop that was held, or a sentence that kept moving. */
function atPace(w: Where, fast: boolean): HeardPart | null {
  const { words, seconds } = w;
  const stops = fast ? stopsIn(w).filter((x) => x.gap < HELD_MIN_S) : [];
  /* inside a sentence, long enough to lose somebody */
  const waits = fast ? [] : words.slice(1).map((x, k) => ({ end: words[k].end, next: x.start, gap: x.start - words[k].end })).filter((x) => x.gap >= 0.5 && !stopsIn(w).some((e) => Math.abs(e.end - x.end) < 0.06));
  let best: { from: number; until: number; n: number; turn: { end: number; next: number } | null } | null = null;
  for (let i = 0; i < words.length; i++) {
    let k = i;
    while (k + 1 < words.length && words[k + 1].end - words[i].start <= 5) k++;
    const from = words[i].start, until = words[k].end, long = until - from;
    if (long < 3) continue;
    const n = (k - i + 1) / long;
    /* the one that would mend it, with something said on both sides of it */
    const turn = [...stops, ...waits].filter((x) => x.end > from + 0.7 && x.next < until - 0.7).sort((a, b) => (fast ? a.gap - b.gap : b.gap - a.gap))[0] ?? null;
    if (!best || (!!turn && !best.turn) || (!!turn === !!best.turn && (fast ? n > best.n : n < best.n))) best = { from, until, n, turn };
  }
  if (!best) return null;
  const { turn } = best;
  return { from: Math.max(0, best.from - IN_S), until: Math.min(seconds, best.until + OUT_S), at: turn?.end ?? best.from, ...(turn ? (fast ? held(turn) : run(turn)) : { cut: null }) };
}
/** The same with a pause where the sentence stopped. */
const held = (x: { end: number; next: number }) => ({ cut: { from: x.end, until: Math.max(x.end, x.next) }, quiet: HELD_S });
/** The same without the quiet in the middle of it: a little is left at each end, so that no word is bitten off. */
const run = (x: { end: number; next: number }) => ({ cut: { from: x.end + 0.06, until: Math.max(x.end + 0.06, x.next - 0.04) }, quiet: RUN_S });

/** The moment a cue is about. */
function partFor(cue: Pick<Cue, "kind" | "word">, m: RepMetrics, w: Where): HeardPart | null {
  if (!w.words.length) return null;
  const only = (at: { from: number; until: number } | null | undefined): HeardPart | null => (at ? { ...round(w, at.from, at.until), at: at.from, cut: null } : null);
  switch (cue.kind) {
    case "filler":
      return clearest(w, saidAt(w.words, cue.word));
    case "filled": {
      const held = heldPauses(m).filter((p) => p.verdict === "filled");
      const near = saidAt(w.words, null).filter((s) => held.some((p) => s.until > p.t - 0.6 && s.from < p.t + p.len + 0.6));
      return clearest(w, near) ?? only(held.map((p) => ({ from: p.t, until: p.t + p.len }))[0]);
    }
    case "restarts": {
      const kept = restartsFrom(w.units).map((r) => ({ from: r.from, until: r.again }));
      return kept.length ? clearest(w, kept) : null;
    }
    case "searching": {
      /* the longest that came in the middle of one: a quiet after four words and a full stop is no such thing */
      const p = heldPauses(m).filter((x) => pauseWhy(x as MarkedPause) === "mid").sort((a, b) => b.len - a.len)[0];
      if (!p) return null;
      /* the words either side of it: the sentence it broke */
      const span = round(w, p.t, p.t + p.len);
      const before = w.words.filter((x) => x.end <= p.t + 0.1 && x.start >= p.t - SIDE_S)[0]?.start ?? span.from;
      return { from: Math.max(0, Math.min(span.from, before - IN_S)), until: span.until, at: p.t, ...run({ end: p.t, next: p.t + p.len }) };
    }
    case "unheld": {
      /* the full stop they went through fastest, and only one they did go through */
      const it = stopsIn(w).filter((x) => x.gap < HELD_MIN_S).sort((a, b) => a.gap - b.gap)[0];
      if (!it) return null;
      const [a, b] = [round(w, it.end - 0.1, it.end), round(w, it.next, it.next + 0.1)];
      return { from: Math.max(a.from, it.end - SIDE_S - 1), until: Math.min(b.until, it.next + SIDE_S + 1), at: it.end, ...held(it) };
    }
    case "fast":
    case "slow":
      return atPace(w, cue.kind === "fast");
    case "repeat": {
      const s = stem(cue.word ?? "");
      const all = w.units.filter((u) => u.start !== null && stem(u.key) === s);
      /* the second time: by then it is a favourite */
      const u = all[1] ?? all[0];
      return only(u ? { from: u.start!, until: w.words.find((x) => Math.abs(x.start - u.start!) < 0.06)?.end ?? u.start! + 0.4 } : null);
    }
  }
}

/* ---------------------------------------------------------------- the words */

/** The cue as he says it over what it is about. */
const nextTime = (cue: Pick<Cue, "kind" | "word">): string => { const t = cueTitle(cue); return `Next time, ${t[0].toLowerCase()}${t.slice(1)}`; };
const NOT_ONE = "Not one. I\u00a0listened\u00a0hard.";
export const YOU_SAID_IT = "You said it";
const LESS = "The same, without it";
/** What the second one is called. A favourite word has none: only they know the other word for it. */
const OTHER: Record<CueKind, string | null> = { filler: LESS, filled: LESS, repeat: null, restarts: "The same, said once", searching: "The same, in one go", slow: "The same, in one go", unheld: "The same, with a pause", fast: "The same, with a pause" };
export const youAt = (part: Pick<HeardPart, "at">): string => `You, at ${clock(part.at)}`;

const nothing = { better: null, struck: null, under: null, part: null, other: null } as const;

/** There was nothing to carry out of it: what went well, in his words, and where that can be heard. */
function well(trait: TraitId, m: RepMetrics, w: Where): Heard {
  const held = heldPauses(m);
  const good = held.filter((p) => landedPause(p as MarkedPause)).sort((a, b) => b.len - a.len)[0];
  if (trait === "pause" && good) {
    const span = round(w, good.t, good.t + good.len);
    return { ...nothing, kind: "well", title: held.length === 1 ? "One pause, right after a full sentence" : `${held.length === 2 ? "Both" : `All ${held.length}`} pauses came after a full sentence`, part: w.words.length ? { from: Math.max(0, Math.min(span.from, good.t - SIDE_S)), until: span.until, at: good.t, cut: null } : null };
  }
  const says: Record<TraitId, string> = { fillers: NOT_ONE, pause: NOT_ONE, repairs: "You finished every sentence you started", pace: `${PACE_ZONE[0]} to ${PACE_ZONE[1]} words a minute. Nobody had to chase you.`, range: "No word kept coming back. No favourites." };
  return { ...nothing, kind: "well", title: says[trait] };
}

/** Under this many times a word is only a word. */
const STANDS_OUT = 4;
/** The word said more than any other that is not an um, nor one that holds a sentence together, nor the only word there is for something, wherever it was. */
export function leansOn(units: readonly TranscriptUnit[]): { word: string; n: number; filler: boolean; all: TranscriptUnit[] } | null {
  const by = new Map<string, TranscriptUnit[]>();
  for (const u of units) {
    if (u.mark === "filler" ? isHum(u.filler ?? u.key) : (u.small && u.key !== "so") || isExact(u)) continue;
    const key = u.filler ?? stem(u.key);
    if (key.length > 1) by.set(key, [...(by.get(key) ?? []), u]);
  }
  let top: TranscriptUnit[] | null = null;
  for (const all of by.values()) if (!top || all.length > top.length) top = all;
  if (!top) return null;
  const filler = top[0].mark === "filler";
  return { word: filler ? (top[0].filler ?? top[0].key) : top[0].display.toLowerCase(), n: top.length, filler, all: top };
}

/** There is always a fastest few seconds, and a word can be said twice for no reason: whether these were done is asked of the count, and not of whether one can be found. */
const ANYWHERE = new Set<CueKind>(["unheld", "fast", "slow", "repeat"]);

/** The lesson that finds the word they lean on. */
const THE_WORD = "the-crutch";

export function heardOf(p: {
  /** what the recording was for */
  trait: TraitId;
  /** and the lesson it was, where it was one: then what that is about comes first */
  lesson?: string | null;
  metrics: RepMetrics;
  tier1?: CueTake["tier1"];
  words?: Word[] | null;
  transcript?: string;
  scorable: boolean;
  /** a game's round, or the week's boss: what there was to say about it has been a screen of its own */
  round?: boolean;
  /** the cue they were carrying, and the one they carry out (lib/carried-cue.ts) */
  cue?: CueStep | null;
  /** five in a row under their usual: what did move (lib/firsts.ts) */
  plateau?: { sentence: string; cue: string | null } | null;
  /** they said one they had saved (lib/say.ts proofIn): it is the whole of the screen */
  proof?: { better: string; said: string | null; at: number; end: number } | null;
  today?: Date;
}): Heard | null {
  const { metrics: m, trait } = p;
  if (!p.scorable) return null;
  const words = p.words ?? [];
  const units = transcriptPieces(p.transcript ?? "", words, m.fillers ?? []).filter((u): u is TranscriptUnit => u.kind === "word");
  const w: Where = { words, units, seconds: m.durationS };

  if (p.proof) {
    const { better, said, at, end } = p.proof;
    return { ...nothing, kind: "said", title: YOU_SAID_IT, better, struck: said, part: words.length ? { ...round(w, at, end), at, cut: null } : null };
  }
  if (p.round) return null;

  if (p.lesson === THE_WORD) {
    const top = leansOn(units);
    const times = (n: number) => `${n}\u00a0time${n === 1 ? "" : "s"}`;
    if (!top || top.n < STANDS_OUT) return { ...nothing, kind: "well", title: `No word stood out.${top && top.n > 1 ? ` The most you said was ${top.word}, ${times(top.n)}.` : ""}` };
    const cue = { kind: top.filler ? ("filler" as const) : ("repeat" as const), word: top.word };
    const part = partFor(cue, m, w);
    return { ...nothing, kind: "word", title: `${top.word}, ${times(top.n)}`, part, other: part?.cut ? LESS : null };
  }

  if (trait === "fillers" && m.fillerCount === 0) return { ...nothing, kind: "well", title: NOT_ONE };

  /*
   * What they carry, where it can be heard in this one. A second recording of the day still carries the
   * first one's, and may have none of it; one past the day's three carries nothing; and one for a lesson has
   * that lesson to answer, whatever they carried into it. Then it is this one's own, chosen the same way,
   * and nobody keeps it.
   */
  const take: CueTake = { metrics: m, tier1: p.tier1 ?? {}, transcript: p.transcript, words: p.words };
  const its = chooseCue(take, { today: cueDay(p.today ?? new Date()), practice: trait });
  const taught = !!p.lesson && !!its && cueIsFor(its, trait, take) && (!words.length || partFor(its, m, w) !== null);
  const carried = p.cue?.cue ?? null;
  /* what they have just done is not the thing to do next time: "pause once after a full sentence", over three clean pauses (two judges, 25 Dec) */
  const kept = carried && !p.cue?.fresh && ANYWHERE.has(carried.kind) && holds(carried, measure(carried, take)) ? null : carried;
  const there = kept && partFor(kept, m, w);
  const cue = !taught && kept && (there || !words.length) ? kept : its;
  /* ums that were counted and not kept: there is nothing to play, and "not one" would be a lie */
  if (!cue) return trait === "fillers" && m.fillerCount ? null : well(trait, m, w);
  const part = (cue === kept && there) || partFor(cue, m, w);
  return { ...nothing, kind: "next", title: nextTime(cue), under: p.plateau?.sentence ?? null, part, other: part?.cut ? OTHER[cue.kind] : null };
}

/**
 * Yesterday's cue, answered (#477): the count of the one thing they were asked to change,
 * against the last one. It stands on the score, where the one thing more that was counted
 * always is, and what to do next has the next screen to itself.
 */
export function answerFact(a: CueAnswer): Fact {
  const { now: n, before: was } = a;
  const means = n === was ? "the same as last time" : `${n < was ? "down" : "up"} from ${was}`;
  const s = n === 1 ? "" : "s";
  const [label, ink] = ({
    filler: [`“${a.word}”`, "pink"],
    repeat: [`“${a.word}”`, "violet"],
    searching: [`pause${s} mid-sentence`, "blue"],
    filled: [`pause${s} with an um`, "blue"],
    unheld: [`pause${s} after a sentence`, "blue"],
    restarts: [`sentence${s} restarted`, "amber"],
    fast: ["words a minute", "teal"],
    slow: ["words a minute", "teal"],
  } as const)[a.kind];
  return { value: String(n), label, means: a.kind === "unheld" && !was && n ? "up from none" : means, ink };
}
