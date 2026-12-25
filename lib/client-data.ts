/**
 * Client-side reads over the user's own rows (RLS: own-select policies).
 * Everything degrades to empty when there's no session — the UI shows
 * honest empty states, never fake numbers.
 *
 * A recording somebody has deleted is in none of them, from the moment they
 * press it and whatever the server still says (lib/going.ts). It is what is
 * handed out that leaves it out, not what is held, so an undo has it back at once.
 */

import { sessionToken, supabaseBrowser } from "./supabase-browser";
import { own } from "./own-rows";
import { isDeleted, withoutDeleted } from "./going";
import { BILLING_KEY, PROFILE_KEY, SPINE_KEY, forgetBalance, forgetProfile, held, heldMark, hold, keepBetweenOpens, once } from "./held";
import type { AccuracyResult } from "./accuracy";
import type { JudgedDimension } from "./coach";
import { COMEBACK_BONUS, type CoinRow } from "./coins";
import { cleanName } from "./answers";
import { isUnlocked } from "./entitlement";
import { ownedFrom } from "./shop";
import { proved } from "@/components/demos/wear/worn";
import type { Tier1Scores, Tier2Anchors } from "./index-score";
import type { Pause } from "./metrics";
import type { DeliveryMoment } from "./presence";
import type { CaptureMode } from "./prefs";
import type { GameRound } from "./round";
import { xpToday } from "./xp";
import {
  APPLE_ROW_COLUMNS,
  APPLE_ROW_COLUMNS_BEFORE_0043,
  currentAppleRow,
  missingTrialColumn,
  type AppleSubscriptionRow,
} from "./apple-plan";
import { SUBSTANCE_SELECT, missingSubstanceColumn, withTranscripts, type SubstanceColumns } from "./rep-substance";
import type { Said } from "./life";

/**
 * A recording as the lists read it (`fetchReps`: Today, You, the Log,
 * Practice, the recorder's history): the columns some screen draws from
 * a list, and 0037's three that say what its words came to (#511). The
 * coach's text, the audio's path, the fact-check and the camera's numbers
 * are read with one recording (`fetchRep`, `StoredRep`), never with 90.
 * `tsc` holds it: a list reader that reaches for a column the list does
 * not read does not compile.
 */
export interface RepRow extends SubstanceColumns {
  id: string;
  lesson_id: string | null;
  created_at: string;
  duration_s: number;
  /**
   * Only on a row that does not carry 0037's columns yet (before the
   * migration, or a row an older server stored after it): its substance
   * is read from this, as it always was (lib/rep-substance.ts).
   */
  transcript?: string;
  wpm: number;
  filler_count: number;
  fillers: { word: string; t: number }[];
  pauses: Pause[];
  stars: number;
  ethos_index: number | null;
  dimensions: {
    tier1: Tier1Scores;
    anchors: Tier2Anchors;
    tier2: Record<
      "structure" | "credibility" | "engagement" | "confidence",
      JudgedDimension
    > | null;
    /** A free account's take past the day's scored recordings (#514), marked since #524. */
    capped?: boolean;
  } | null;
  mode: "daily" | "boss";
  mods: string[];
  /** The outbox key it was uploaded under (0016); a tester's answer about it is filed by this (0020). */
  client_id?: string | null;
  /**
   * A game round, measured on the server (lib/round.ts, migration 0026);
   * null on everything that is not a game, and on games recorded before.
   */
  round?: GameRound | null;
  /**
   * How loud it was, 48 of them from its first word to its last, nought to a
   * hundred (lib/envelope.ts `voiceOf`, migration 0044). Null on a recording from
   * before that was kept and on one the phone did not hear all of, and absent on
   * a database without the column: its groove is then drawn from its pauses.
   */
  voice?: number[] | null;
}

/**
 * A recording with only what its numbers are worked out from (`fetchRepsBefore`): what
 * something can be won on (lib/achievements.ts) and what each skill is read off
 * (lib/trait-sheet.ts). A list's row has all of it.
 */
export interface RepNumbers extends SubstanceColumns, Pick<RepRow, "id" | "created_at" | "duration_s" | "transcript" | "wpm" | "filler_count" | "fillers" | "pauses"> {
  dimensions: {
    tier1?: { repairs?: number | null };
    anchors?: { restartCount?: number | null } | null;
    tier2?: { [K in "structure" | "credibility" | "engagement" | "confidence"]?: { score?: number | null } } | null;
    restartRules?: number | null;
  } | null;
}

/** One recording whole: its page (`fetchRep`) and the export (`fetchAllReps`). */
export interface StoredRep extends RepRow {
  transcript: string;
  focus: string | null;
  strength: string | null;
  supply: { original: string; upgrade: string; note: string } | null;
  audio_path: string | null;
  xp_multiplier: number;
  boss_topic_id: string | null;
  accuracy: AccuracyResult | null;
  capture_mode: CaptureMode;
  /** Null on every Voice recording — the results screen branches on this. */
  delivery_metrics: Record<string, number> | null;
  presence_score: number | null;
  delivery_moments: DeliveryMoment[] | null;
  /**
   * Whisper's words with their times, read out of the stored raw reply
   * (`whisper_raw->words`) by `fetchRep` only (#411): the stored page's
   * transcript taps each word to when it was said. The Log's list never
   * reads it.
   */
  words?: { word: string; start: number; end: number }[] | null;
}

/** Every column of a recording: its page and the export, and the lists before 0037. */
const REP_COLUMNS =
  "id, lesson_id, created_at, duration_s, transcript, wpm, filler_count, fillers, pauses, stars, focus, strength, supply, ethos_index, dimensions, audio_path, mode, mods, xp_multiplier, boss_topic_id, accuracy, capture_mode, delivery_metrics, presence_score, delivery_moments, client_id, round, voice";

/**
 * The lists' columns (#511, the speed audit's fix 10): what `RepRow`
 * holds, with 0037's three in the transcript's place. The coach's text
 * (focus, strength, supply), the audio's path, the fact-check, the
 * camera's numbers, the multiplier and the boss's topic id are drawn by
 * no list, so the newest 90 no longer carry them.
 */
export const LIST_COLUMNS = `id, lesson_id, created_at, duration_s, wpm, filler_count, fillers, pauses, stars, ethos_index, dimensions, mode, mods, client_id, round, voice, ${SUBSTANCE_SELECT}`;

type Refusal = { code?: string; message?: string } | null;

/**
 * Columns whose migrations are applied by hand, and so may not be there yet: a
 * read that names one the table lacks fails whole, and the Log, Today and You
 * would all read as failed over a column only the games (`round`, 0026) or only
 * the record (`voice`, 0044) use. Each is left out once the database has said so.
 */
const without = (columns: string, name: string) => columns.replace(new RegExp(`, ${name}\\b`), "");

/** PostgREST's and Postgres's answers for a column the table does not have. */
function missingColumn(error: Refusal, name: string): boolean {
  if (!error) return false;
  return (
    (error.code === "42703" || error.code === "PGRST204" || /column/i.test(error.message ?? "")) &&
    new RegExp(`\\b${name}\\b`).test(error.message ?? "")
  );
}
const missingRoundColumn = (error: Refusal) => missingColumn(error, "round");

/**
 * This page load has heard the database answer 42703 for a 0037 column:
 * every later list read asks the select from before it straight away, so
 * the refused read is paid once a load, not once a read. A reload asks
 * again, so the migration is picked up the next time the app opens.
 */
let before0037 = false;
/** The same for 0044's `voice`. */
let before0044 = false;

/**
 * A list's select, as far as this database has come: 0037's (`LIST_COLUMNS`)
 * when it has the columns, the select from before it (`REP_COLUMNS`, the
 * transcript and all) when it answers 42703 for one of them, each without
 * `voice` before 0044 and without `round` before 0026. Each step once.
 */
async function readListed<T>(
  read: (columns: string) => PromiseLike<{ data: T | null; error: Refusal }>
): Promise<{ data: T | null; error: Refusal }> {
  let substanceCols = !before0037;
  let round = true;
  for (;;) {
    let columns = substanceCols ? LIST_COLUMNS : REP_COLUMNS;
    if (before0044 || !substanceCols) columns = without(columns, "voice");
    if (!round) columns = without(columns, "round");
    const answer = await read(columns);
    if (substanceCols && missingSubstanceColumn(answer.error)) {
      substanceCols = false;
      before0037 = true;
      continue;
    }
    if (!before0044 && missingColumn(answer.error, "voice")) {
      before0044 = true;
      continue;
    }
    if (round && missingRoundColumn(answer.error)) {
      round = false;
      continue;
    }
    return answer;
  }
}

/** A read of whole recordings (one's page, the export), without a column the table does not have yet. */
async function readWhole<T>(read: (columns: string) => PromiseLike<{ data: T | null; error: Refusal }>): Promise<{ data: T | null; error: Refusal }> {
  let columns = before0044 ? without(REP_COLUMNS, "voice") : REP_COLUMNS;
  for (;;) {
    const answer = await read(columns);
    const gone = ["voice", "round"].find((name) => columns.includes(`, ${name}`) && missingColumn(answer.error, name));
    if (!gone) return answer;
    if (gone === "voice") before0044 = true;
    columns = without(columns, gone);
  }
}

/** The transcripts of a few recordings, for the rows 0037 has not filled (lib/rep-substance.ts). */
async function readTranscripts(ids: string[]): Promise<{ id: string; transcript: string | null }[]> {
  const db = supabaseBrowser();
  if (!db) return [];
  const { data, error } = await db.from("reps").select("id, transcript").in("id", ids);
  if (error) throw error;
  return (data as { id: string; transcript: string | null }[] | null) ?? [];
}

/**
 * The session's account id, read on the phone (no request), for a read
 * that names its account (lib/own-rows.ts); null when there is no session
 * or it cannot be read, and the read is left to the policy alone.
 */
async function sessionUserId(db: NonNullable<ReturnType<typeof supabaseBrowser>>): Promise<string | null> {
  try {
    const { data } = await db.auth.getSession();
    return data.session?.user?.id ?? null;
  } catch {
    return null;
  }
}

export function fetchReps(limit = 90): Promise<RepRow[]> {
  return once(repsKey(limit), () => readReps(limit)).then(withoutDeleted);
}

async function readReps(limit = 90): Promise<RepRow[]> {
  const db = supabaseBrowser();
  if (!db) return [];
  const mark = heldMark();
  const { data: session } = await db.auth.getSession();
  if (!session.session) return [];
  const me = session.session.user?.id;
  // The NEWEST `limit` rows. Ascending with a limit kept the oldest 90,
  // so anyone past 90 recordings lost this week's (the boss's "taken
  // this week", Hostile's allowance, today's streak day).
  const read = (columns: string) =>
    own(db.from("reps").select(columns), me)
      .order("created_at", { ascending: false })
      .limit(limit);
  const { data, error } = await readListed(read);
  // An answered error (500, an expired JWT's 401) used to come back as
  // [], and every screen drew its zero state over a read that never
  // happened. "Nothing yet" and "didn't load" are different screens
  // (DECISIONS #147); only a throw reaches the error card.
  if (error) throw error;
  /* A row 0037 has not filled reads its transcript, and only it (#511):
     no read at all once the table is filled. */
  const rows = await withTranscripts((data as unknown as RepRow[] | null) ?? [], readTranscripts);
  // Handed back oldest first, the order every caller reads the log in.
  return hold(repsKey(limit), [...rows].reverse(), mark);
}

/** Some of their recordings, as much of each as its groove needs, without a column the table does not have yet. */
function readSaid(key: string, ask: (db: NonNullable<ReturnType<typeof supabaseBrowser>>, columns: string, me: string | null) => PromiseLike<{ data: unknown; error: Refusal }>): Promise<Said[]> {
  return once(key, async () => {
    const db = supabaseBrowser();
    if (!db) return [];
    const mark = heldMark();
    const me = await sessionUserId(db);
    const COLUMNS = "id, created_at, lesson_id, duration_s, fillers, pauses, scorable, voice";
    let columns = before0044 ? without(COLUMNS, "voice") : COLUMNS;
    if (before0037) columns = without(columns, "scorable");
    for (;;) {
      const { data, error } = await ask(db, columns, me);
      const gone = ["voice", "scorable"].find((name) => columns.includes(`, ${name}`) && missingColumn(error, name));
      if (gone) {
        if (gone === "voice") before0044 = true;
        else before0037 = true;
        columns = without(columns, gone);
        continue;
      }
      if (error) throw error;
      return hold(key, (data as Said[] | null) ?? [], mark);
    }
  });
}

/** From one moment to another: a gold record, read when the shelf is opened, and a stretch of the Log past the newest ninety, as it comes near. */
const saidKey = (from: string, to: string) => `said:${from}:${to}`;
const heldRows = <T extends { id: string }>(key: string): T[] | null => { const rows = held<T[]>(key); return rows ? withoutDeleted(rows) : null; };
export const heldSaidBetween = (from: string, to: string): Said[] | null => heldRows<Said>(saidKey(from, to));
export const fetchSaidBetween = (from: string, to: string): Promise<Said[]> =>
  readSaid(saidKey(from, to), (db, columns, me) => own(db.from("reps").select(columns), me).gte("created_at", from).lte("created_at", to).order("created_at", { ascending: true }).limit(PAGE)).then(withoutDeleted);
/** And by name, wherever they are in time: the rounds of one game. */
const saidOfKey = (ids: readonly string[]) => `said:${ids.join()}`;
export const heldSaidOf = (ids: readonly string[]): Said[] | null => heldRows<Said>(saidOfKey(ids));
export const fetchSaidOf = (ids: readonly string[]): Promise<Said[]> =>
  readSaid(saidOfKey(ids), (db, columns, me) => own(db.from("reps").select(columns), me).in("id", [...ids])).then(withoutDeleted);

/*
 * What this visit last read (lib/held.ts, #433): a screen draws these in
 * its first frame and reads again behind them. null (undefined for the
 * profile, whose own null means no backend) is "not read yet", which is
 * the skeleton's cue, exactly as before.
 */
const repsKey = (limit: number) => `reps:${limit}`;
const ROUNDS_KEY = "rounds";
/** The App Store plan's row (`fetchApplePlan`): a first frame only, like the billing row. */
const APPLE_KEY = "billing:apple";
const XP_KEY = "xp";

/**
 * The newest `limit` rows as last read. The other size read this visit
 * (Lessons reads 200, every other screen 90) stands in until this one
 * lands: the newest of a longer read, or all of a shorter one.
 */
export function heldReps(limit = 90): RepRow[] | null {
  const own = heldRows<RepRow>(repsKey(limit));
  if (own) return own;
  const other = heldRows<RepRow>(repsKey(limit === 90 ? 200 : 90));
  return other ? other.slice(-limit) : null;
}
export const heldSpine = (): RepSpine[] | null => heldRows<RepSpine>(SPINE_KEY);
export const heldGameRounds = (): GameRoundRow[] | null => heldRows<GameRoundRow>(ROUNDS_KEY);
export const heldXp = (): XpRead | null => held<XpRead>(XP_KEY) ?? null;
export const heldProfile = (): ProfileRow | null | undefined => held<ProfileRow | null>(PROFILE_KEY);
/** The plan as last read: null is unknown, never free (#353). */
export function heldPremium(): boolean | null {
  const p = heldProfile();
  return p === undefined ? null : (p?.premium ?? false);
}

/** One game round as the ladder reads it (lib/ladder.ts `LadderRow`). */
export interface GameRoundRow {
  id: string;
  lesson_id: string | null;
  created_at: string;
  stars: number;
  ethos_index: number | null;
  round: GameRound | null;
}

/** The newest this many game recordings: months of rounds, so a level opened long ago stays open. */
export const GAME_ROUNDS_LIMIT = 500;

/**
 * Every game recording the ladder needs (proposal-mastery 3): a few
 * columns each, the newest 500 of `game:*`, handed back oldest first.
 * `fetchReps` keeps 90 whole rows, which would lose a level opened past
 * them. Throws on a failed read, as every fetcher here does (#147); a
 * database without migration 0026 reads its game rows with `round` null.
 */
export function fetchGameRounds(): Promise<GameRoundRow[]> {
  return once(ROUNDS_KEY, readGameRounds).then(withoutDeleted);
}

async function readGameRounds(): Promise<GameRoundRow[]> {
  const db = supabaseBrowser();
  if (!db) return [];
  const mark = heldMark();
  const { data: session } = await db.auth.getSession();
  if (!session.session) return [];
  const me = session.session.user?.id;
  const read = (columns: string) =>
    own(db.from("reps").select(columns), me)
      .like("lesson_id", "game:%")
      .order("created_at", { ascending: false })
      .limit(GAME_ROUNDS_LIMIT);
  let { data, error } = await read("id, lesson_id, created_at, stars, ethos_index, round");
  if (missingRoundColumn(error)) {
    ({ data, error } = await read("id, lesson_id, created_at, stars, ethos_index"));
  }
  if (error) throw error;
  return hold(
    ROUNDS_KEY,
    ((data as unknown as GameRoundRow[] | null) ?? [])
      .filter((r) => r.lesson_id?.startsWith("game:"))
      .map((r) => ({ ...r, round: r.round ?? null }))
      .reverse(),
    mark
  );
}

/** A boss or Hostile Q&A take, as the Log's Games side reads it (lib/log-games.ts). */
interface PracticeTakeRow {
  id: string;
  lesson_id: string | null;
  created_at: string;
  stars: number;
  ethos_index: number | null;
  /** The boss's fact-check; null on a Hostile take. */
  accuracy: { score: number; coverage?: number } | null;
  /** Hostile's stored verdict (0026); null on a boss take and before 0026. */
  round: unknown;
}

const PRACTICE_KEY = "practiceTakes";
/** lib/hostile.ts `HOSTILE_TAKE_ID`, spelt here so every page's reads do not pull in the verdict's schema. */
export const HOSTILE_TAKE_LESSON = "hostile-take";
export const heldPracticeTakes = (): PracticeTakeRow[] | null => heldRows<PracticeTakeRow>(PRACTICE_KEY);

/** The newest this many of each, boss and Hostile: years of weeks. */
const PRACTICE_TAKES_LIMIT = 200;

/**
 * Every boss take (`boss:*`) and Hostile Q&A take (`hostile-take`) the
 * Log's Games side lists (#486), a few columns each, newest
 * `PRACTICE_TAKES_LIMIT` of each, handed back oldest first. The game
 * rounds come from `fetchGameRounds`. Throws on a failed read (#147); a
 * database without migration 0026 reads them with `round` null.
 */
export function fetchPracticeTakes(): Promise<PracticeTakeRow[]> {
  return once(PRACTICE_KEY, readPracticeTakes).then(withoutDeleted);
}

async function readPracticeTakes(): Promise<PracticeTakeRow[]> {
  const db = supabaseBrowser();
  if (!db) return [];
  const mark = heldMark();
  const { data: session } = await db.auth.getSession();
  if (!session.session) return [];
  const me = session.session.user?.id;
  const read = async (columns: string) => {
    const base = () => own(db.from("reps").select(columns), me).order("created_at", { ascending: false }).limit(PRACTICE_TAKES_LIMIT);
    const [boss, hostile] = await Promise.all([
      base().like("lesson_id", "boss:%"),
      base().eq("lesson_id", HOSTILE_TAKE_LESSON),
    ]);
    return { data: [...((boss.data as unknown[]) ?? []), ...((hostile.data as unknown[]) ?? [])], error: boss.error ?? hostile.error };
  };
  let { data, error } = await read("id, lesson_id, created_at, stars, ethos_index, accuracy, round");
  if (missingRoundColumn(error)) ({ data, error } = await read("id, lesson_id, created_at, stars, ethos_index, accuracy"));
  if (error) throw error;
  const seen = new Set<string>();
  return hold(
    PRACTICE_KEY,
    (data as PracticeTakeRow[])
      // The filters again, on the client: the look loop's mock answers every row.
      .filter((r) => (r.lesson_id ?? "").startsWith("boss:") || r.lesson_id === HOSTILE_TAKE_LESSON)
      .filter((r) => (seen.has(r.id) ? false : (seen.add(r.id), true)))
      .map((r) => ({ ...r, accuracy: r.accuracy ?? null, round: r.round ?? null }))
      .sort((a, b) => new Date(a.created_at).getTime() - new Date(b.created_at).getTime()),
    mark
  );
}

/**
 * Every recording the account holds, a few columns each: what the
 * lifetime numbers are counted from (the streak and the longest run, the
 * freezes earned from it, the day counter, stars, the recording count,
 * Day 1, and the Log's list, #506). `fetchReps` reads the newest 90 whole
 * rows, which is right for one screen's detail and wrong for anything
 * that counts from the first day: past 90 recordings the streak capped
 * and Day 1 moved, and the Log said "Recordings 100" over 90 rows.
 */
export interface RepSpine {
  /** The recording's own id: the Log lists every recording from the spine, each a door to /rep/[id] (#506). */
  id: string;
  created_at: string;
  lesson_id: string | null;
  stars: number;
  ethos_index: number | null;
  /** A boss take or a daily one, so a row past the newest 90 is named as its whole read would be. */
  mode: RepRow["mode"];
  /**
   * Whether its words made a real answer, 20 or more (migration 0037, the
   * server's `isScorable` of the stored transcript): what the streak's
   * repair counts (lib/streak.ts keptDays). Absent on a database before
   * 0037, which keeps no day; null on a row the server never filled.
   */
  scorable?: boolean | null;
  /** The share of a boss's points it covered, out of its fact check: all of them beats it (lib/boss-fight.ts). Null on everything else. */
  coverage?: number | null;
}

/** The spine's columns: a few short ones per recording, read for every recording the account holds. */
export const SPINE_COLUMNS = "id, created_at, lesson_id, stars, ethos_index, mode, coverage:accuracy->coverage, scorable";

/** The same before migration 0037: no `scorable`, so the repair keeps nothing (lib/streak.ts). */
const SPINE_COLUMNS_BEFORE_0037 = SPINE_COLUMNS.replace(/, scorable$/, "");

/** PostgREST answers at most this many rows (max_rows), so whole reads page. */
const PAGE = 1000;

/** Every row of one of the account's tables, or every one from `before` a moment, oldest first, paged; throws on a failed page. */
async function readAll<T>(
  table: "reps" | "lexicon" | "coin_ledger" | "xp_events" | WholeTable,
  columns: string,
  before?: string,
  by = "created_at"
): Promise<T[]> {
  const db = supabaseBrowser();
  if (!db) return [];
  const { data: session } = await db.auth.getSession();
  if (!session.session) return [];
  const me = session.session.user?.id;
  const out: T[] = [];
  for (let from = 0; ; from += PAGE) {
    const mine = own(db.from(table).select(columns), me);
    const { data, error } = await (before ? mine.lt("created_at", before) : mine)
      .order(by, { ascending: true })
      .range(from, from + PAGE - 1);
    if (error) throw error;
    const page = (data as T[] | null) ?? [];
    out.push(...page);
    if (page.length < PAGE) return out;
  }
}

export function fetchRepSpine(): Promise<RepSpine[]> {
  return once(SPINE_KEY, readRepSpine).then(withoutDeleted);
}

/**
 * The spine is kept between opens (lib/held.ts, rule 4, #508): eight short
 * columns a recording, its date, lesson, stars, Index, kind, how much of a boss
 * it covered and whether it scored. Never a word of what was said. Read back
 * only in exactly that shape.
 */
export function spineOf(raw: unknown): RepSpine[] | null {
  if (!Array.isArray(raw)) return null;
  const out: RepSpine[] = [];
  for (const r of raw) {
    if (typeof r !== "object" || r === null) return null;
    const { id, created_at, lesson_id, stars, ethos_index, mode, scorable, coverage = null } = r as Record<string, unknown>;
    if (typeof id !== "string" || typeof created_at !== "string" || Number.isNaN(Date.parse(created_at))) return null;
    if (lesson_id !== null && typeof lesson_id !== "string") return null;
    if (typeof stars !== "number" || (ethos_index !== null && typeof ethos_index !== "number")) return null;
    if (mode !== "daily" && mode !== "boss") return null;
    if (scorable !== undefined && scorable !== null && typeof scorable !== "boolean") return null;
    if (coverage !== null && typeof coverage !== "number") return null;
    /* A read from before 0037 has no column, and stays without one. */
    out.push({ id, created_at, lesson_id, stars, ethos_index, mode, coverage, ...(scorable === undefined ? null : { scorable }) });
  }
  return out;
}
keepBetweenOpens<RepSpine[]>(SPINE_KEY, { save: (v) => spineOf(v), load: spineOf });

async function readRepSpine(): Promise<RepSpine[]> {
  const mark = heldMark();
  /* A database before 0037 answers 42703 for `scorable`: the spine is read
     without it, as the lists are (`readListed`), once a load. */
  if (before0037) return hold(SPINE_KEY, await readAll<RepSpine>("reps", SPINE_COLUMNS_BEFORE_0037), mark);
  try {
    return hold(SPINE_KEY, await readAll<RepSpine>("reps", SPINE_COLUMNS), mark);
  } catch (e) {
    if (!missingSubstanceColumn(e as { code?: string; message?: string })) throw e;
    before0037 = true;
    return hold(SPINE_KEY, await readAll<RepSpine>("reps", SPINE_COLUMNS_BEFORE_0037), mark);
  }
}

/** Two numbers and four scores out of `dimensions`, which has the coach's sentences in it too. */
const JUDGED_SCORES = ["structure", "credibility", "engagement", "confidence"] as const;
const NUMBER_COLUMNS = `id, created_at, duration_s, wpm, filler_count, fillers, pauses, restarts:dimensions->anchors->restartCount, repairs:dimensions->tier1->repairs, restartRules:dimensions->restartRules, ${JUDGED_SCORES.map((k) => `${k}:dimensions->tier2->${k}->score`).join(", ")}`;
type FlatNumbers = Omit<RepNumbers, "dimensions"> & { dimensions?: RepNumbers["dimensions"]; restarts?: number | null; repairs?: number | null; restartRules?: number | null } & { [K in (typeof JUDGED_SCORES)[number]]?: number | null };
/** Back in the places a list's row has them. The look loop's mock answers whole rows, which have them there already. */
const inPlace = ({ restarts, repairs, restartRules, structure, credibility, engagement, confidence, ...r }: FlatNumbers): RepNumbers => ({
  ...r,
  dimensions: r.dimensions ?? { tier1: { repairs }, anchors: { restartCount: restarts }, tier2: { structure: { score: structure }, credibility: { score: credibility }, engagement: { score: engagement }, confidence: { score: confidence } }, ...(restartRules ? { restartRules } : {}) },
});

/**
 * Every recording from before `at`, with its numbers and nothing else: what came
 * before the newest ninety, for somebody who has made more and whose phone has not
 * counted them yet (lib/kept-count.ts). A long read, made once.
 */
export function fetchRepsBefore(at: string): Promise<RepNumbers[]> {
  return once(`before:${at}`, async () => {
    const read = (substance: string) => readAll<FlatNumbers>("reps", `${NUMBER_COLUMNS}, ${substance}`, at);
    let rows: FlatNumbers[];
    try {
      rows = await read(before0037 ? "transcript" : SUBSTANCE_SELECT);
    } catch (e) {
      if (before0037 || !missingSubstanceColumn(e as Refusal)) throw e;
      before0037 = true;
      rows = await read("transcript");
    }
    return withTranscripts(withoutDeleted(rows).map(inPlace), readTranscripts);
  });
}

/** Every recording, whole, for the export: nothing capped, nothing guessed. */
export async function fetchAllReps(): Promise<StoredRep[]> {
  const { data, error } = await readWhole<StoredRep[]>((columns) =>
    readAll<StoredRep>("reps", columns).then(
      (rows) => ({ data: rows, error: null }),
      (e) => ({ data: null, error: e as Refusal })
    )
  );
  if (error) throw error;
  return withoutDeleted(data ?? []);
}

/** The tables the export reads whole (lib/whole-file.ts). */
type WholeTable = "profiles" | "onboarding" | "billing" | "apple_subscriptions" | "xp_events" | "streak_freezes" | "testers" | "tester_feedback" | "tester_events";
/** Everything one of them holds about the account, every column there is, so one added later is not forgotten. `by`: what orders it, where that is not when it was made. A table this database does not have yet holds nothing. */
export async function fetchTable(table: WholeTable, by?: string): Promise<Record<string, unknown>[]> {
  try {
    return await readAll<Record<string, unknown>>(table, "*", undefined, by);
  } catch (e) {
    if (["42P01", "PGRST205"].includes((e as { code?: string } | null)?.code ?? "")) return [];
    throw e;
  }
}

/** Every lexicon upgrade, for the export. */
export function fetchAllLexicon(): Promise<LexiconRow[]> {
  return readAll<LexiconRow>("lexicon", "id, original, upgrade, created_at");
}

export async function fetchRep(id: string): Promise<StoredRep | null> {
  const db = supabaseBrowser();
  if (!db || isDeleted(id)) return null;
  const read = (columns: string) =>
    db
      .from("reps")
      .select(`${columns}, words:whisper_raw->words`)
      .eq("id", id)
      .maybeSingle();
  const { data, error } = await readWhole<unknown>(read);
  if (error) throw error;
  return (data as StoredRep | null) ?? null;
}

interface LexiconRow {
  id: string;
  original: string;
  upgrade: string;
  created_at: string;
}

/** The account's XP: every event's total, this week's (from Monday) and today's (#485). */
export interface XpRead {
  total: number;
  week: number;
  today: number;
}

export function fetchXp(): Promise<XpRead> {
  return once(XP_KEY, readXp);
}

async function readXp(): Promise<XpRead> {
  const db = supabaseBrowser();
  if (!db) return { total: 0, week: 0, today: 0 };
  const mark = heldMark();
  // Every event, paged: a read capped at the newest 1000 stopped the
  // total (and the Level) rising after about 1000 recordings. A failed
  // page throws: a failed read is not Level 1 (#147).
  const rows = await readAll<{ amount: number; created_at: string }>(
    "xp_events",
    "amount, created_at"
  );
  const total = rows.reduce((a, r) => a + r.amount, 0);
  const monday = new Date();
  monday.setHours(0, 0, 0, 0);
  monday.setDate(monday.getDate() - ((monday.getDay() + 6) % 7));
  const week = rows
    .filter((r) => new Date(r.created_at) >= monday)
    .reduce((a, r) => a + r.amount, 0);
  return hold(XP_KEY, { total, week, today: xpToday(rows) }, mark);
}

/**
 * A short-lived link to play one stored recording, or null. The server
 * signs it (app/api/audio) after checking the recording is this
 * account's: the bucket stays private and the browser never signs
 * storage itself, so no storage policy has to let it.
 */
export async function repAudioUrl(repId: string): Promise<string | null> {
  const token = await sessionToken();
  if (!token) return null;
  const res = await fetch(`/api/audio?rep=${encodeURIComponent(repId)}`, {
    headers: { Authorization: `Bearer ${token}` },
    cache: "no-store",
  });
  if (!res.ok) return null;
  const body = (await res.json().catch(() => null)) as { url?: unknown } | null;
  return typeof body?.url === "string" ? body.url : null;
}

export interface ProfileRow {
  display_name: string | null;
  premium: boolean;
  premium_until: string | null;
  /** The person's picture, as chosen (#488, lib/picture.ts): a bought
   *  pose's id, "photo", "initial", "hello", or null for none. Synced
   *  since 27 Aug so a bought cosmetic follows the account across devices. */
  equipped_pose: string | null;
}

/**
 * The profile row is kept between opens (lib/held.ts, rule 4, #508): the
 * name, the plan and the picture, read back only in exactly that shape.
 * A plan whose `premium_until` has passed since is read back as it would
 * be read now.
 */
export function profileOf(raw: unknown, now: Date = new Date()): ProfileRow | null {
  if (typeof raw !== "object" || raw === null) return null;
  const { display_name, premium, premium_until, equipped_pose } = raw as Record<string, unknown>;
  if (display_name !== null && typeof display_name !== "string") return null;
  if (typeof premium !== "boolean") return null;
  if (premium_until !== null && typeof premium_until !== "string") return null;
  if (equipped_pose !== null && typeof equipped_pose !== "string") return null;
  const lapsed = premium_until !== null && !(new Date(premium_until) > now);
  return { display_name, premium: lapsed ? isUnlocked(false) : premium, premium_until, equipped_pose };
}
keepBetweenOpens<ProfileRow | null>(PROFILE_KEY, {
  save: (v) => (v === null ? null : profileOf(v)),
  load: (raw) => profileOf(raw),
});

/**
 * Every screen reads its entitlement from here, so `isUnlocked` is
 * applied once rather than in eight components. The stored flag is left
 * untouched underneath — this is a view of it, not a write.
 */
export function fetchProfile(): Promise<ProfileRow | null> {
  return once(PROFILE_KEY, readProfile);
}

async function readProfile(): Promise<ProfileRow | null> {
  const db = supabaseBrowser();
  if (!db) return null;
  const mark = heldMark();
  const { data, error } = await db
    .from("profiles")
    .select("display_name, premium, premium_until, equipped_pose")
    .maybeSingle();
  // A failed read used to resolve as "not premium", which showed a
  // paying account the Premium wall (#146). Unknown is not free: throw,
  // and each caller decides what an unknown plan draws.
  if (error) throw error;
  const row = (data as ProfileRow | null) ?? null;
  // premium_until is the server's backstop on a paid plan (#377): if the
  // webhook that ends a plan never lands, the flag still runs out.
  const until = row?.premium_until ?? null;
  const stored = (row?.premium ?? false) && (!until || new Date(until) > new Date());
  return hold(
    PROFILE_KEY,
    {
      display_name: row?.display_name ?? null,
      premium: isUnlocked(stored),
      premium_until: row?.premium_until ?? null,
      equipped_pose: row?.equipped_pose ?? null,
    },
    mark
  );
}

/**
 * The account's plan on the price ladder (#377, migration 0012), as the
 * server last synced it from Stripe. Null when the account has never
 * started one; throws on a failed read, like every fetcher here.
 */
export interface BillingRow {
  status: string | null;
  /** Months paid in a row on this plan; 0 before the first payment. */
  ladder_month: number;
  price_cents: number | null;
  next_price_cents: number | null;
  current_period_end: string | null;
  cancel_at_period_end: boolean;
}

/**
 * The plan row as this visit last read it (#468), for a page's first
 * frame only: without it a paying account met a placeholder for the
 * length of a read on every visit. It is never handed
 * back in place of a read (`usePlan` reads on every mount, and `once`
 * is not used here), and any billing route's answer replaces it.
 * Undefined is not read yet.
 */
export const heldBilling = (): BillingRow | null | undefined => held<BillingRow | null>(BILLING_KEY);

export async function fetchBilling(): Promise<BillingRow | null> {
  const db = supabaseBrowser();
  if (!db) return null;
  const mark = heldMark();
  const { data, error } = await db
    .from("billing")
    .select(
      "status, ladder_month, price_cents, next_price_cents, current_period_end, cancel_at_period_end"
    )
    .maybeSingle();
  if (error) throw error;
  return hold(BILLING_KEY, (data as BillingRow | null) ?? null, mark);
}

/**
 * The account's App Store plan (migration 0042, `apple_subscriptions`),
 * the row a plan surface draws (lib/apple-plan.ts `currentAppleRow`: the
 * running one that runs longest, else the one that ended last). The
 * browser reads its own rows and writes none.
 *
 * Never throws, because the App Store row only ever adds to a plan
 * surface: null is "no App Store plan"; undefined is "couldn't tell" (a
 * failed read, or the table not there yet on a database before 0042);
 * "billed" is a failed read on an account whose Premium the App Store
 * wrote (`profiles.premium_source`, asked only then), so a plan surface
 * still says "billed by Apple" and never "from a code". A failed read
 * never fails the page. Held for a first frame only, like the billing
 * row (#468): `usePlan` reads it on every mount.
 *
 * The row says whether a free trial runs (migration 0043, paywall v2
 * plan 5.3). A database before 0043 answers 42703 for those columns, and
 * the row is read again without them, once a page load (`before0043`):
 * a row without them is a plan with no trial, never an unknown one.
 */
export type AppleRow = Pick<
  AppleSubscriptionRow,
  | "original_transaction_id"
  | "product_id"
  | "environment"
  | "status"
  | "expires_at"
  | "grace_until"
  | "auto_renew"
  | "billing_retry"
  | "revoked_at"
  | "updated_at"
  | "in_trial"
  | "trial_started_at"
  | "cancelled_in_trial_at"
>;

export type AppleRead = AppleRow | null | "billed";

export const heldApplePlan = (): AppleRead | undefined => held<AppleRead>(APPLE_KEY);

/**
 * This page load has heard the database answer 42703 for a 0043 column:
 * later reads ask the select from before it straight away. A reload asks
 * again, so the migration is picked up the next time the app opens.
 */
let before0043 = false;

/** For tests: a fresh page load's view of the database. */
export function resetAppleColumnsForTests(): void {
  before0043 = false;
}

export async function fetchApplePlan(now: Date = new Date()): Promise<AppleRead | undefined> {
  const db = supabaseBrowser();
  if (!db) return null;
  const mark = heldMark();
  try {
    const read = (columns: string) => db.from("apple_subscriptions").select(columns).limit(20);
    let { data, error } = await read(before0043 ? APPLE_ROW_COLUMNS_BEFORE_0043 : APPLE_ROW_COLUMNS);
    if (error && !before0043 && missingTrialColumn(error)) {
      before0043 = true;
      ({ data, error } = await read(APPLE_ROW_COLUMNS_BEFORE_0043));
    }
    if (!error) {
      const rows = Array.isArray(data) ? (data as unknown as AppleRow[]) : [];
      return hold(APPLE_KEY, currentAppleRow(rows, now), mark);
    }
    const { data: p } = await db.from("profiles").select("premium_source").maybeSingle();
    return (p as { premium_source?: unknown } | null)?.premium_source === "apple" ? "billed" : undefined;
  } catch {
    return undefined;
  }
}

/**
 * The introduction's answers and the plan built from them (DECISIONS
 * #232, migration 0009). One row per user, upserted; the answers exist
 * before the row does, so the client keeps a copy (lib/answers.ts) and
 * lib/answers-sync.ts decides which way they travel.
 */
export interface OnboardingRow {
  age_band: string | null;
  goal: string | null;
  pains: string[];
  level: string | null;
  context: string | null;
  /** The hour they picked for the daily nudge, 0-23, or null for off. */
  reminder_hour: number | null;
  portfolio: unknown;
  rules_version: number;
}

export async function fetchOnboarding(): Promise<OnboardingRow | null> {
  const db = supabaseBrowser();
  if (!db) return null;
  const { data: session } = await db.auth.getSession();
  if (!session.session) return null;
  const { data, error } = await db
    .from("onboarding")
    .select("age_band, goal, pains, level, context, reminder_hour, portfolio, rules_version")
    .maybeSingle();
  if (error) throw error;
  return (data as OnboardingRow | null) ?? null;
}

/** Whose rows a write is for: the session on this phone says, and the database holds it to that. Asked of the network, one question that got no answer lost a write that would have landed. */
const myId = async (db: NonNullable<ReturnType<typeof supabaseBrowser>>): Promise<string | null> => (await db.auth.getSession()).data.session?.user.id ?? null;

export async function upsertOnboarding(row: OnboardingRow): Promise<boolean> {
  const db = supabaseBrowser();
  if (!db) return false;
  const uid = await myId(db);
  if (!uid) return false;
  const { error } = await db
    .from("onboarding")
    .upsert(
      { user_id: uid, ...row, updated_at: new Date().toISOString() },
      { onConflict: "user_id" }
    );
  return !error;
}

/**
 * The person's picture, as chosen (#488): a bought pose's id, "photo",
 * "initial" or "hello"; `null` is no choice. Upserted like the display
 * name (profiles are created lazily). localStorage keeps a copy so the
 * picture paints right on first render, but the account is the truth:
 * this is what makes a cosmetic follow its owner to the next device.
 */
export async function updateEquippedPose(
  pose: string | null
): Promise<boolean> {
  const db = supabaseBrowser();
  if (!db) return false;
  const uid = await myId(db);
  if (!uid) return false;
  const { error } = await db
    .from("profiles")
    .upsert({ user_id: uid, equipped_pose: pose }, { onConflict: "user_id" });
  if (!error) forgetProfile();
  return !error;
}

/** Display names cap at 24 characters: the league row is the widest place one shows. */


/**
 * The one profile field the user types. Trimmed and capped here as well
 * as at the input, and an empty string clears the name rather than
 * storing "". The row is upserted because profiles are created lazily.
 */
export async function updateDisplayName(name: string): Promise<boolean> {
  const db = supabaseBrowser();
  if (!db) return false;
  const uid = await myId(db);
  if (!uid) return false;
  const clean = cleanName(name);
  const { error } = await db
    .from("profiles")
    .upsert(
      { user_id: uid, display_name: clean },
      { onConflict: "user_id" }
    );
  if (!error) forgetProfile();
  return !error;
}

interface StreakRow {
  freezes_equipped: number;
}

export async function fetchStreakRow(): Promise<StreakRow | null> {
  const db = supabaseBrowser();
  if (!db) return null;
  const { data, error } = await db
    .from("streaks")
    .select("freezes_equipped")
    .maybeSingle();
  if (error) throw error;
  return (data as StreakRow | null) ?? null;
}

/** Local calendar dates a freeze has already rescued. */
export async function fetchFrozenDays(): Promise<Date[]> {
  const db = supabaseBrowser();
  if (!db) return [];
  const me = await sessionUserId(db);
  const { data, error } = await own(db.from("streak_freezes").select("used_on"), me)
    .order("used_on", { ascending: true });
  // A failed read must not look like "no freezes spent": the streak
  // would lose its bridged days, and a sync would spend them twice.
  if (error) throw error;
  const rows = (data as { used_on: string }[] | null) ?? [];
  // `used_on` is a bare date; parse as local, not UTC, or a timezone
  // west of Greenwich shifts every freeze back a day.
  return rows.map((r) => {
    const [y, m, d] = r.used_on.split("-").map(Number);
    return new Date(y, m - 1, d);
  });
}

function dateOnly(d: Date): string {
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(
    d.getDate()
  ).padStart(2, "0")}`;
}

/**
 * Spend freezes on the given days. Returns how many were actually
 * consumed — the unique index means a double-tap or a second tab can't
 * spend twice for the same day.
 */
export async function spendFreezes(
  days: Date[],
  equipped: number
): Promise<number> {
  const db = supabaseBrowser();
  if (!db || days.length === 0) return 0;
  const { data: session } = await db.auth.getSession();
  const userId = session.session?.user.id;
  if (!userId) return 0;

  const { data, error } = await db
    .from("streak_freezes")
    .upsert(
      days.map((d) => ({ user_id: userId, used_on: dateOnly(d) })),
      { onConflict: "user_id,used_on", ignoreDuplicates: true }
    )
    .select("id");
  if (error) return 0;

  const spent = data?.length ?? 0;
  if (spent > 0) {
    await db
      .from("streaks")
      .upsert(
        { user_id: userId, freezes_equipped: Math.max(0, equipped - spent) },
        { onConflict: "user_id" }
      );
  }
  return spent;
}

/**
 * The whole coin ledger, paged, oldest first: what the balance and the
 * purchases are counted from, so they agree with spend_coins, which sums
 * every row. The capped read below drifted once an account passed 400
 * rows (a lower balance, and a pose bought in month one shown unbought).
 */
export async function fetchWholeLedger(): Promise<CoinRow[]> {
  const mark = heldMark();
  const rows = await readAll<CoinRow>("coin_ledger", "id, kind, amount, reason, earned_on, created_at");
  /* Whoever reads it has also read what is theirs to put on him. Not where something was bought, or somebody else signed in, while it was out. */
  if (mark === heldMark()) proved([...ownedFrom(rows).ids]);
  return rows;
}

/**
 * Pay out the streak-day coins for days that haven't been paid. Returns
 * how many rows were actually written — the partial unique index means a
 * double-tap or a second tab collapses to one, so re-running is free.
 */
export async function grantCoins(
  days: string[],
  reason: "streak_day" | "challenge_week" | "comeback" = "streak_day"
): Promise<number> {
  const db = supabaseBrowser();
  if (!db || days.length === 0) return 0;
  const { data: session } = await db.auth.getSession();
  const userId = session.session?.user.id;
  if (!userId) return 0;

  const { data, error } = await db
    .from("coin_ledger")
    .upsert(
      days.map((d) => ({
        user_id: userId,
        kind: "earned" as const,
        // The comeback's 2 sit beside the day's 1 (#535); the table's
        // checks hold each reason to its one amount.
        amount: reason === "comeback" ? COMEBACK_BONUS : 1,
        reason,
        earned_on: d,
      })),
      // Must match `coin_ledger_earn_uniq` exactly. The original target
      // was (user_id, earned_on) against a PARTIAL index, which Postgres
      // refuses with 42P10 — so every grant failed silently and nobody
      // ever earned a coin (migration 0005).
      { onConflict: "user_id,reason,earned_on", ignoreDuplicates: true }
    )
    .select("id");
  if (error) {
    // Silent failure here is how the coin bug survived: grantCoins
    // returned 0, syncCoins caught nothing, and the balance just stayed
    // at zero forever with no symptom.
    console.warn("[coins] grant failed:", error.message);
    return 0;
  }
  return data?.length ?? 0;
}

/**
 * Buy something. Balance is checked and the row written inside one
 * locked transaction (`spend_coins`), so two taps can't both spend the
 * same coin — a policy-level check would race against itself.
 */
export async function spendCoins(
  reason: string,
  amount: number
): Promise<{ ok: boolean; balance: number; detail: string }> {
  const db = supabaseBrowser();
  if (!db) return { ok: false, balance: 0, detail: "offline" };
  const { data, error } = await db.rpc("spend_coins", {
    p_reason: reason,
    p_amount: amount,
  });
  if (error) return { ok: false, balance: 0, detail: error.message };
  const row = Array.isArray(data) ? data[0] : data;
  // Spent: no screen opens on the balance from before it (lib/held.ts).
  if (row?.ok) forgetBalance();
  return {
    ok: !!row?.ok,
    balance: row?.balance ?? 0,
    detail: row?.detail ?? "",
  };
}

/** Top the user's equipped freezes up to what their streak has earned. */
export async function grantFreezes(target: number): Promise<number> {
  const db = supabaseBrowser();
  if (!db) return 0;
  const { data: session } = await db.auth.getSession();
  const userId = session.session?.user.id;
  if (!userId) return 0;
  const { error } = await db
    .from("streaks")
    .upsert(
      { user_id: userId, freezes_equipped: target },
      { onConflict: "user_id" }
    );
  if (error) {
    // The coin grant's lesson: a write that fails without a word is how
    // a count stays wrong for months.
    console.warn("[freezes] grant failed:", error.message);
    return 0;
  }
  return target;
}

/**
 * How many freezes were bought in the shop, for the freeze derivation.
 * Counted by `ownedFrom`, so a spend below the price (possible before
 * migration 0015) buys nothing here either.
 */
export async function purchasedFreezes(): Promise<number> {
  const db = supabaseBrowser();
  if (!db) return 0;
  const me = await sessionUserId(db);
  const { data, error } = await own(db.from("coin_ledger").select("kind, reason, amount"), me)
    .eq("kind", "spent")
    .eq("reason", "shop:streak_freeze");
  // A failed read is not "none bought": the sync would write a lower count.
  if (error) throw error;
  return ownedFrom((data as { kind: string; reason: string; amount: number }[] | null) ?? []).freezes;
}
