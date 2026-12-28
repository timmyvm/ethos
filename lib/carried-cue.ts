/**
 * Feedback that sticks (DECISIONS #477, docs/plan-next.md section 9).
 *
 * Timothy, 16 Nov: you read "kill like", you understand it, and tomorrow
 * you do the same thing, because you cannot think about a rule and speak
 * at the same time. So a take ends on ONE cue to carry, phrased as what
 * to do instead (a pause where the filler was: silence is the
 * replacement), the next day's recorder rehearses only that cue before
 * Record, and the next day's result answers it first, with its number,
 * then retires it when it held or carries it when it did not, for up to
 * three answers, then rests it.
 *
 * There is one cue, not two: on a recording that carries it (Today's
 * practice, a topic of your own; not a lesson's practice, a game or the
 * boss, which say their own next thing) it is what he asks for tomorrow, at
 * the foot of what he heard, and the answer to it is the line at the top
 * (lib/heard.ts, components/result/Heard.tsx).
 *
 * Every number here is a field of a take (a filler's count, a pause's
 * verdict, the words a minute) or a time in it, so every sentence traces
 * to one. Pure: the store is lib/cue-store.ts.
 */

import type { TraitId } from "@/content/traits";
import { PACE_ZONE } from "./glance";
import type { FillerHit, Pause, RepMetrics, Word } from "./metrics";
import { landedPause, pauseWhy } from "./pause-mark";
import { restartsFrom } from "./restarts";
import type { PauseVerdict } from "./pause-quality";
import { isExact } from "./result-words";
import { needsSupport } from "./support-line";
import { stem, transcriptPieces, type TranscriptUnit } from "./transcript-words";
import { cueTitle } from "./cue-words";

/* The warm-up's two lines live in lib/cue-words.ts, so the reminder says them without this engine. */
export { cueTitle, warmupLead } from "./cue-words";

/** What a cue is about: one measured thing, each in one trait's unit. */
/**
 * The restarts he can point at, of the ones somebody would hear as one (lib/restarts.ts). One word
 * said twice in a row is a stumble where it is one of the small ones, "the the" or "I, I". Any other
 * is as often meant, and said once it says something else: "If you want to start, start tonight."
 */
export function stumbles(units: readonly Pick<TranscriptUnit, "key" | "start" | "sentence" | "small">[]): { from: number; again: number }[] {
  const said = units.filter((u) => u.start !== null && u.key);
  return restartsFrom(units).filter((r) => { const i = said.findIndex((u) => u.start === r.from); return said[i + 1]?.start !== r.again || said[i].small; });
}

export type CueKind = "filler" | "searching" | "filled" | "unheld" | "restarts" | "fast" | "slow" | "repeat";

const CUE_TRAIT: Record<CueKind, TraitId> = {
  filler: "fillers",
  searching: "pause",
  filled: "pause",
  unheld: "pause",
  restarts: "repairs",
  fast: "pace",
  slow: "pace",
  repeat: "range",
};

/** Where the pause goes in a warm-up sentence. */
export const PAUSE_MARK = "‖";
/** Answers a cue gets without holding before it rests (plan section 9, idea 6 lite). */
export const CARRY_DAYS = 3;
/** Days a cue that held or rested is not chosen again. */
export const ASIDE_DAYS = 7;
/**
 * Cues kept aside at once (the #477 review). One slot let a cue that held
 * come straight back when the next one retired inside its seven days:
 * "um" held on Tuesday, restarts on Wednesday, and Wednesday's take was
 * free to hand "um" back. Eight is more than a week of daily answers.
 */
export const ASIDE_MAX = 8;
/** The longest word and warm-up sentence the store keeps; a take never writes what it cannot read back. */
export const WORD_MAX = 40;
const LINE_MAX = 240;

/** The cue being carried. */
export interface Cue {
  kind: CueKind;
  /** The filler ("like", "you know") or the repeated word; null for the rest. */
  word: string | null;
  /** The number it was set on: the bar it holds against. */
  from: number;
  /** The newest number measured for it ("down from 9"); `from` until answered. */
  last: number;
  /** The local day it was set, YYYY-MM-DD. */
  givenOn: string;
  /** The local day of its newest answer, or null before the first. */
  answeredOn: string | null;
  /** Answers that did not hold. */
  tries: number;
  /** The warm-up's sentence, `PAUSE_MARK` where the pause goes, and where in the take it was said. */
  line: { text: string; at: number | null } | null;
}

/** A cue set aside (held or rested), not chosen again before `until`. */
interface Aside {
  key: string;
  until: string;
}

/** What is stored per account (profiles.carried_cue, migration 0034). */
export interface CueState {
  v: 1;
  cue: Cue | null;
  /** Every cue set aside and not yet back, oldest first, at most `ASIDE_MAX`. */
  aside: Aside[];
  /** When it was written, ISO: the newer of the account's copy and this phone's wins. */
  at: string;
}

/** The fields of a take a cue reads. */
export interface CueTake {
  metrics: Pick<RepMetrics, "durationS" | "wpm" | "fillerCount"> & {
    fillers?: FillerHit[] | null;
    fillerCounts?: Record<string, number> | null;
    repairCount?: number | null;
    pauses?: (Pause & { verdict?: PauseVerdict })[] | null;
  };
  /** The measured five, out of 100: the lowest with a cue is the weakest. */
  tier1: Partial<Record<TraitId, number>>;
  transcript?: string;
  words?: Word[] | null;
}

const ORDER: CueKind[] = ["filler", "filled", "searching", "unheld", "restarts", "fast", "slow", "repeat"];

export function cueKey(c: { kind: CueKind; word: string | null }): string {
  return `${c.kind}:${c.word ?? ""}`;
}

/* ---- days --------------------------------------------------------------- */

/** A local day, YYYY-MM-DD, as every day key in the app is written. */
export function cueDay(d: Date): string {
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
}

export function addDays(day: string, n: number): string {
  const [y, m, d] = day.split("-").map(Number);
  const t = new Date(Date.UTC(y, m - 1, d + n));
  return `${t.getUTCFullYear()}-${String(t.getUTCMonth() + 1).padStart(2, "0")}-${String(t.getUTCDate()).padStart(2, "0")}`;
}

/* ---- measuring a take --------------------------------------------------- */

interface Found {
  kind: CueKind;
  word: string | null;
  n: number;
}

const sortedFillers = (take: CueTake) => [...(take.metrics.fillers ?? [])].sort((a, b) => a.t - b.t);

/** How many times a filler was said: from its times, else the stored counts. */
function fillerTimes(take: CueTake, word: string): number {
  const hits = take.metrics.fillers ?? [];
  if (hits.length > 0) return hits.filter((f) => f.word === word).length;
  return take.metrics.fillerCounts?.[word] ?? 0;
}

interface PauseRead {
  filled: number;
  searching: (Pause & { verdict?: PauseVerdict })[];
  landed: (Pause & { verdict?: PauseVerdict })[];
}

function readPauses(take: CueTake): PauseRead {
  const pauses = take.metrics.pauses ?? [];
  const held = pauses.filter((p) => p.kind !== "beat");
  return {
    filled: pauses.filter((p) => p.verdict === "filled").length,
    /* in the middle of a sentence, as the words for it say: one after a very short sentence, or one that ran on, did not count, and is not this */
    searching: held.filter((p) => pauseWhy(p) === "mid").sort((a, b) => a.t - b.t),
    landed: held.filter(landedPause).sort((a, b) => a.t - b.t),
  };
}

function units(take: CueTake): TranscriptUnit[] {
  return transcriptPieces(take.transcript ?? "", take.words, take.metrics.fillers ?? []).filter(
    (u): u is TranscriptUnit => u.kind === "word"
  );
}

/** The number a cue counts on a take. */
export function measure(cue: Pick<Cue, "kind" | "word">, take: CueTake): number {
  switch (cue.kind) {
    case "filler":
      return fillerTimes(take, cue.word ?? "");
    case "searching":
      return readPauses(take).searching.length;
    case "filled":
      return readPauses(take).filled;
    case "unheld":
      return readPauses(take).landed.length;
    case "restarts":
      return take.metrics.repairCount ?? 0;
    case "fast":
    case "slow":
      return Math.round(take.metrics.wpm);
    case "repeat": {
      const s = stem(cue.word ?? "");
      return units(take).filter((u) => stem(u.key) === s).length;
    }
  }
}

/**
 * Whether the take held the cue: half or fewer of what it was set on
 * (none, for one), a pause landed where none had, a pace back in the
 * zone, a word said under three times.
 */
export function holds(cue: Pick<Cue, "kind" | "from">, now: number): boolean {
  switch (cue.kind) {
    case "unheld":
      return now >= 1;
    case "fast":
      return now <= PACE_ZONE[1];
    case "slow":
      return now >= PACE_ZONE[0];
    case "repeat":
      return now <= Math.max(2, Math.floor(cue.from / 2));
    default:
      return now <= Math.floor(cue.from / 2);
  }
}

/** Every measured thing this take could carry, one per trait at most. */
function candidates(take: CueTake): Found[] {
  const out: Found[] = [];
  /* Fillers: the one said most; a tie goes to the one said first. */
  const counts = new Map<string, number>();
  for (const f of sortedFillers(take)) counts.set(f.word, (counts.get(f.word) ?? 0) + 1);
  if (counts.size === 0) for (const [w, n] of Object.entries(take.metrics.fillerCounts ?? {})) if (n > 0) counts.set(w, n);
  let top: [string, number] | null = null;
  for (const e of counts) if (!top || e[1] > top[1]) top = e;
  if (top) out.push({ kind: "filler", word: top[0], n: top[1] });

  /* Pauses: a sound in one first, then pausing mid-sentence, then none landed. */
  const p = readPauses(take);
  if (p.filled > 0) out.push({ kind: "filled", word: null, n: p.filled });
  else if (p.searching.length > 0) out.push({ kind: "searching", word: null, n: p.searching.length });
  else if (p.landed.length === 0) out.push({ kind: "unheld", word: null, n: 0 });

  const r = take.metrics.repairCount ?? 0;
  /* the count is the score's; that there is one to be told about is not, because it takes in plenty nobody would call one (lib/restarts.ts) */
  if (r > 0 && (!take.words?.length || stumbles(units(take)).length)) out.push({ kind: "restarts", word: null, n: r });

  const wpm = Math.round(take.metrics.wpm);
  if (wpm > PACE_ZONE[1]) out.push({ kind: "fast", word: null, n: wpm });
  else if (wpm > 0 && wpm < PACE_ZONE[0]) out.push({ kind: "slow", word: null, n: wpm });

  /* A word the store could not read back (over WORD_MAX) is never carried (the #477 review), nor one there is no other word for. */
  const repeats = units(take).filter((u) => u.mark === "repeat" && !isExact(u) && u.key.length > 0 && u.key.length <= WORD_MAX);
  if (repeats.length > 0) {
    const most = repeats.reduce((a, b) => ((b.times ?? 0) > (a.times ?? 0) ? b : a));
    out.push({ kind: "repeat", word: most.key, n: most.times ?? 3 });
  }
  return out;
}

/**
 * What to carry out of a take (#477). What they were practising comes first, where
 * there is something to say about it: somebody who has just been taught to pause and
 * is told about their ums has been forgotten the moment they pressed Talk. Where that
 * went well, or it was for nothing in particular, it is the weakest measurable thing:
 * of the things it has a number for, the one whose trait scored lowest out of 100; a
 * tie goes to the practice's own trait, then fillers, pauses, restarts, pace and
 * variety. Every cue set aside is skipped until its day.
 */
export function chooseCue(
  take: CueTake,
  opts: { today: string; practice?: TraitId | null; aside?: readonly Aside[] | null }
): Cue | null {
  const away = new Set(stillAside(opts.aside ?? [], opts.today).map((a) => a.key));
  const found = candidates(take).filter((f) => !away.has(cueKey(f)));
  if (found.length === 0) return null;
  const score = (f: Found) => take.tier1[CUE_TRAIT[f.kind]] ?? 100;
  const own = (f: Found) => (CUE_TRAIT[f.kind] === opts.practice ? 0 : 1);
  const first = (f: Found) => (cueIsFor(f, opts.practice, take) ? 0 : 1);
  found.sort((a, b) => first(a) - first(b) || score(a) - score(b) || own(a) - own(b) || ORDER.indexOf(a.kind) - ORDER.indexOf(b.kind));
  const f = found[0];
  return {
    kind: f.kind,
    word: f.word,
    from: f.n,
    last: f.n,
    givenOn: opts.today,
    answeredOn: null,
    tries: 0,
    line: warmupFrom(f, take),
  };
}

/** From here up, out of 100, it went so well that what is left of it is not the thing to say. */
const WELL_AT = 85;
/** It is about what they were practising, and that is not already going well. */
export const cueIsFor = (cue: Pick<Cue, "kind">, practice: TraitId | null | undefined, take: Pick<CueTake, "tier1">): boolean => CUE_TRAIT[cue.kind] === practice && (take.tier1[CUE_TRAIT[cue.kind]] ?? 100) < WELL_AT;

/* ---- carrying it -------------------------------------------------------- */

/** What the next day's take did with the cue it was carrying. */
export interface CueAnswer {
  kind: CueKind;
  word: string | null;
  /** This take's number. */
  now: number;
  /** The number it is read against: the cue's newest. */
  before: number;
  held: boolean;
}

export interface CueStep {
  answer: CueAnswer | null;
  /** The cue carried out of this take, or null when there is nothing to carry. */
  cue: Cue | null;
  /** The cue was set on this take. */
  fresh: boolean;
  /** The state to store, or null when nothing changed. */
  next: CueState | null;
}

/** The cues still set aside today, oldest first: the rest are back. */
function stillAside(list: readonly Aside[], today: string): Aside[] {
  return list.filter((a) => today < a.until);
}

/** Whether a take today answers this cue: set on an earlier day, not answered today. */
function answerable(cue: Cue, today: string): boolean {
  return cue.givenOn < today && (cue.answeredOn === null || cue.answeredOn < today);
}

/**
 * One take, through the cue (#477). The first take of a later day answers
 * the cue carried into it: held, it retires and the take sets a new one;
 * not held, it is carried with the new number, until its third answer,
 * when it rests and the take sets a new one. Any other take keeps the
 * cue as it is, and with none carried, sets one.
 *
 * Nothing is carried out of one the support line came up for (lib/support-line.ts):
 * the next day's recorder would ask them to say it again, twice, out loud. What they
 * were carrying before it stays as it was.
 */
export function carryCue(p: {
  before: CueState | null;
  take: CueTake;
  today: string;
  practice?: TraitId | null;
  at?: Date;
}): CueStep {
  const at = (p.at ?? new Date()).toISOString();
  const was = p.before?.cue ?? null;
  if (needsSupport(p.take.transcript)) return { answer: null, cue: was, fresh: false, next: null };
  const aside = stillAside(p.before?.aside ?? [], p.today);
  if (was && answerable(was, p.today)) {
    const now = measure(was, p.take);
    const held = holds(was, now);
    const tries = held ? was.tries : was.tries + 1;
    const rested = !held && tries >= CARRY_DAYS;
    const answer: CueAnswer = { kind: was.kind, word: was.word, now, before: was.last, held };
    if (held || rested) {
      const key = cueKey(was);
      const away = [...aside.filter((a) => a.key !== key), { key, until: addDays(p.today, ASIDE_DAYS) }].slice(-ASIDE_MAX);
      const cue = chooseCue(p.take, { today: p.today, practice: p.practice, aside: away });
      return { answer, cue, fresh: !!cue, next: { v: 1, cue, aside: away, at } };
    }
    const cue: Cue = { ...was, last: now, answeredOn: p.today, tries };
    return { answer, cue, fresh: false, next: { v: 1, cue, aside, at } };
  }
  if (was) return { answer: null, cue: was, fresh: false, next: null };
  const cue = chooseCue(p.take, { today: p.today, practice: p.practice, aside });
  return { answer: null, cue, fresh: !!cue, next: cue ? { v: 1, cue, aside, at } : null };
}

/* ---- the words ---------------------------------------------------------- */

/* ---- the warm-up -------------------------------------------------------- */

/** A sentence to say with the cue applied, where the take gave none of its own. */
const FIXED_LINE: Record<CueKind, string> = {
  filler: `The best part ${PAUSE_MARK} was the people.`,
  searching: `I’d take the bus. ${PAUSE_MARK} I can think on the way.`,
  filled: `Here is my point. ${PAUSE_MARK} It saves an hour.`,
  unheld: `That’s my answer. ${PAUSE_MARK} Here’s why.`,
  restarts: `What I’d change ${PAUSE_MARK} is the first ten minutes.`,
  fast: `One point. ${PAUSE_MARK} Then the next one.`,
  slow: `I’d pick the bus because I can read on the way. ${PAUSE_MARK}`,
  repeat: `That part was ${PAUSE_MARK} the hardest.`,
};

/** The warm-up's sentence: the take's own words where it kept some, else a fixed one. */
export function warmupSentence(cue: Pick<Cue, "kind" | "line">): string {
  return cue.line?.text ?? FIXED_LINE[cue.kind];
}

/** A warm-up sentence in its pieces, the pause marks apart. */
export function warmupPieces(text: string): ({ kind: "words"; text: string } | { kind: "pause" })[] {
  const out: ({ kind: "words"; text: string } | { kind: "pause" })[] = [];
  text.split(PAUSE_MARK).forEach((t, i) => {
    if (i > 0) out.push({ kind: "pause" });
    if (t.trim()) out.push({ kind: "words", text: t.trim() });
  });
  return out;
}

/** The longest warm-up sentence, in words: about ten seconds said twice. */
const WARMUP_WORDS = 14;

/**
 * The take's own sentence with the cue applied (plan section 9, idea 2:
 * "hold the pause where the 'like' was"): the sentence the filler was
 * first said in, the filler taken out and the pause mark in its place,
 * the other fillers in it taken out too; for a repeated word, the mark
 * before it. Cut to the words around the mark when long. Null where the
 * take kept no sentence for it.
 */
function warmupFrom(f: Found, take: CueTake): Cue["line"] {
  if (f.kind !== "filler" && f.kind !== "repeat") return null;
  const list = units(take);
  const s = stem(f.word ?? "");
  const i = list.findIndex((u) => (f.kind === "filler" ? u.mark === "filler" && u.filler === f.word : stem(u.key) === s));
  if (i < 0) return null;
  const u = list[i];
  if (!u.sentence) return null;
  let lo = i;
  while (lo > 0 && list[lo - 1].sentence === u.sentence) lo--;
  let hi = i;
  while (hi < list.length - 1 && list[hi + 1].sentence === u.sentence) hi++;
  const edits = list
    .slice(lo, hi + 1)
    .filter((x) => x === u || x.mark === "filler")
    .map((x) => ({
      at: x.inSentence,
      len: x.text.length,
      put: x !== u ? "" : f.kind === "filler" ? PAUSE_MARK : `${PAUSE_MARK} ${x.text}`,
    }))
    .sort((a, b) => b.at - a.at);
  let text = u.sentence;
  for (const e of edits) text = text.slice(0, e.at) + e.put + text.slice(e.at + e.len);
  text = text
    .replace(new RegExp(`[,;]?\\s*${PAUSE_MARK}\\s*[,;]?`, "g"), ` ${PAUSE_MARK} `)
    .replace(/(^|\s)[,;](?=\s)/g, "$1")
    .replace(/\s+([,.;!?])/g, "$1")
    .replace(/,(?=[,.])/g, "")
    .replace(/\s{2,}/g, " ")
    .replace(/^[\s,;]+/, "")
    .trim();
  text = text.replace(/\p{L}/u, (c) => c.toUpperCase());
  const tokens = text.split(" ");
  if (tokens.length > WARMUP_WORDS) {
    const mark = tokens.indexOf(PAUSE_MARK);
    const from = Math.max(0, mark - 6);
    const to = Math.min(tokens.length, from + WARMUP_WORDS);
    text = `${from > 0 ? "…" : ""}${tokens.slice(from, to).join(" ")}${to < tokens.length ? "…" : ""}`;
  }
  if (!text.includes(PAUSE_MARK) || text.replace(PAUSE_MARK, "").trim().split(/\s+/).length < 3) return null;
  /* Longer than the store reads back: the fixed sentence instead (the #477 review). */
  if (text.length > LINE_MAX) return null;
  return { text, at: u.start };
}

/* ---- the store's shape -------------------------------------------------- */

const KINDS = new Set<CueKind>(ORDER);
const DAY = /^\d{4}-\d{2}-\d{2}$/;
const count = (n: unknown) => typeof n === "number" && Number.isFinite(n) && n >= 0 && n < 10_000;

/**
 * A stored state, read defensively: the column is the account's own to
 * write, so anything that is not exactly this shape reads as nothing.
 * A sentence the support line would come up for is never handed back,
 * whoever stored it and whenever, and nor is a cue about a word from one
 * ("Find another word for “die”"): this is the one way in for the
 * recorder, the results and the reminder's sender.
 */
export function parseCueState(raw: unknown): CueState | null {
  if (!raw || typeof raw !== "object") return null;
  const r = raw as Record<string, unknown>;
  if (r.v !== 1 || typeof r.at !== "string" || Number.isNaN(Date.parse(r.at))) return null;
  /* A list since the #477 review; one entry on its own reads as a list of one. */
  const listed: unknown[] = Array.isArray(r.aside) ? r.aside : r.aside ? [r.aside] : [];
  const aside: Aside[] = listed
    .filter(
      (a): a is Aside =>
        !!a && typeof a === "object" &&
        typeof (a as Aside).key === "string" && (a as Aside).key.length <= 80 &&
        typeof (a as Aside).until === "string" && DAY.test((a as Aside).until)
    )
    .map((a) => ({ key: a.key, until: a.until }))
    .slice(-ASIDE_MAX);
  let cue: Cue | null = null;
  if (r.cue && typeof r.cue === "object") {
    const c = r.cue as Record<string, unknown>;
    const line = c.line as Cue["line"] | undefined;
    const lineOk =
      line === null || line === undefined ||
      (typeof line === "object" && typeof line.text === "string" && line.text.length <= LINE_MAX && line.text.includes(PAUSE_MARK) &&
        (line.at === null || count(line.at)));
    if (
      KINDS.has(c.kind as CueKind) &&
      (c.word === null || (typeof c.word === "string" && c.word.length > 0 && c.word.length <= WORD_MAX)) &&
      count(c.from) && count(c.last) && count(c.tries) &&
      typeof c.givenOn === "string" && DAY.test(c.givenOn) &&
      (c.answeredOn === null || (typeof c.answeredOn === "string" && DAY.test(c.answeredOn))) &&
      lineOk
    ) {
      const kind = c.kind as CueKind;
      if ((kind === "filler" || kind === "repeat") === (typeof c.word === "string")) {
        cue = {
          kind,
          word: (c.word as string | null) ?? null,
          from: c.from as number,
          last: c.last as number,
          givenOn: c.givenOn as string,
          answeredOn: (c.answeredOn as string | null) ?? null,
          tries: c.tries as number,
          line: line && !needsSupport(line.text) ? { text: line.text, at: line.at ?? null } : null,
        };
        if (needsSupport(`want to ${cue.word ?? ""} myself`)) cue = null;
      }
    }
  }
  return { v: 1, cue, aside, at: r.at };
}

/**
 * PostgREST's and Postgres's answers for the column before 0034 (42703
 * from Postgres, PGRST204 from PostgREST's schema cache): the phone keeps
 * its copy alone (lib/cue-store.ts) and the reminder says today's words.
 */
export function missingCueColumn(error: { code?: string; message?: string } | null): boolean {
  if (!error) return false;
  return (
    (error.code === "42703" || error.code === "PGRST204" || /column/i.test(error.message ?? "")) &&
    /carried_cue/.test(error.message ?? "")
  );
}

/** The newer of two states, by when each was written. */
export function newerCue(a: CueState | null, b: CueState | null): CueState | null {
  if (!a) return b;
  if (!b) return a;
  return Date.parse(b.at) > Date.parse(a.at) ? b : a;
}

/** Whether today's ready recorder warms up on this cue: carried in from an earlier day, not yet answered. */
export function warmsUp(state: CueState | null | undefined, today: string): Cue | null {
  const cue = state?.cue ?? null;
  return cue && answerable(cue, today) ? cue : null;
}

/**
 * Whether the cue's number is still the last recording's (the psych
 * review, 26 Nov). The cue is written only by the take that set or
 * answered it, on that take's results (`carryCue`), so `at` is when that
 * take landed, on the phone's clock, which also dates the take
 * (`recordedAt`, clamped to the server's now, lib/spoken-at.ts): the take
 * is never newer than `at`. A take newer than `at` never touched the cue
 * (a second take that day, One more, a lesson, a game, the boss), and
 * "Last time" would quote an older take than the last one. No take, or
 * one whose time cannot be read, is no proof.
 */
export function saidLastTime(state: Pick<CueState, "at">, newestTakeAt: string | null | undefined): boolean {
  if (!newestTakeAt) return false;
  const take = Date.parse(newestTakeAt);
  const at = Date.parse(state.at);
  return Number.isFinite(take) && Number.isFinite(at) && take <= at;
}

/**
 * The cue a reminder says (#520): the one today's warm-up rehearses, and
 * only while its number is the newest take's, so "Last time" is the last
 * time. Otherwise null, and the reminder says the newest take's own line.
 */
export function reminderCue(state: CueState | null | undefined, today: string, newestTakeAt: string | null | undefined): Cue | null {
  const cue = warmsUp(state, today);
  return cue && state && saidLastTime(state, newestTakeAt) ? cue : null;
}

export { clockOf as cueClock } from "./transcript-words";
