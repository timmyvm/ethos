import type { RepRow } from "./client-data";
import { LOG_BARS, ethosScale, mean, shareOut, sinceDayOne } from "./log";
import { FILLERS_A_MINUTE, PAUSES_BETWEEN, WORDS_A_MINUTE, pausesBetween } from "./metric-labels";
import { measured } from "./trait-readings";
import { barsOf, type SkillKey } from "./trait-sheet";

/**
 * Since day one, as numbers (#526): the rows it draws
 * (components/ComparisonCard.tsx). The first is the claim, said large; the
 * rest stand under it.
 *
 * Every number is read off two stored recordings, the first and the
 * latest that measured something (lib/log.ts `sinceDayOne`). A number a
 * recording does not hold is unknown, drawn as a dash and never as zero:
 * a recording with no length has no rate, one with no pause
 * list has no pause count, one with no pace has none.
 */

type SinceKey = "ethos" | "fillers" | "wpm" | "pause";

export type SinceRow = {
  key: SinceKey;
  label: string;
  /** Day 1's number and the latest's, as measured; null where unknown. */
  from: number | null;
  to: number | null;
  /** As drawn: a rate to one place, everything else whole, a dash for unknown. */
  a: string;
  b: string;
  /** Which way the drawn number went. Null when either end is unknown. */
  went: "up" | "down" | "held" | null;
  /**
   * Better for the speaker: green when true, plain when not, and plain when
   * null (held, or unknown). Read off the drawn numbers, so a row never
   * wears a colour its two numbers do not show.
   */
  better: boolean | null;
};

type SinceCard = {
  /** Day N: the calendar days on this phone from the first recording's to the latest's, both counted. */
  days: number;
  /** Every recording on the list, as the foot counts them. */
  recordings: number;
  /** The claim first, then the rest. */
  rows: SinceRow[];
};

/** Under it, in one line, what the free Log leaves out of it. */
export const SINCE_LINE = "Premium opens every day in between.";

/** Pace is better the nearer it stands to 145 words a minute. */
export const PACE_AIM = 145;

export const DASH = "—";

/** The introduction's focus metric (lib/portfolio.ts `focus.metric`) to the row it leads with (#232). */
const LEAD: Record<string, SinceKey> = { fillers: "fillers", wpm: "wpm", pause: "pause" };

const LABEL: Record<SinceKey, string> = {
  ethos: "Your score",
  fillers: FILLERS_A_MINUTE,
  wpm: WORDS_A_MINUTE,
  pause: PAUSES_BETWEEN,
};

/**
 * Day N of a recording made at `toIso`, counted from one made at
 * `fromIso`: calendar days on this phone, both counted (the panel's
 * must-fix, borrowed from designer B's `dayOf`). Last night and this
 * morning are day 1 and day 2 whatever the hours between them, and a
 * 23- or 25-hour day at a clock change is still one day.
 */
export function calendarDay(fromIso: string, toIso: string): number {
  const day = (iso: string) => {
    const d = new Date(iso);
    return Date.UTC(d.getFullYear(), d.getMonth(), d.getDate());
  };
  return Math.round((day(toIso) - day(fromIso)) / 86_400_000) + 1;
}

/** Every filler a minute, or null for a recording with no length. */
export function fillersPerMinute(r: Pick<RepRow, "filler_count" | "duration_s">): number | null {
  if (!(r.duration_s > 0) || !Number.isFinite(r.filler_count)) return null;
  return r.filler_count / (r.duration_s / 60);
}

function pace(r: Pick<RepRow, "wpm">): number | null {
  return Number.isFinite(r.wpm) && r.wpm > 0 ? r.wpm : null;
}

function pausesOf(r: Pick<RepRow, "pauses">): number | null {
  return Array.isArray(r.pauses) ? pausesBetween(r.pauses) : null;
}

function drawn(n: number | null, places: number): string {
  return n === null ? DASH : n.toFixed(places);
}

function row(key: SinceKey, from: number | null, to: number | null, places: number): SinceRow {
  const a = drawn(from, places);
  const b = drawn(to, places);
  if (from === null || to === null) return { key, label: LABEL[key], from, to, a, b, went: null, better: null };
  // Compared as drawn: 9.34 and 9.26 both read 9.3, and that is held.
  const x = Number(a);
  const y = Number(b);
  const went = y > x ? "up" : y < x ? "down" : "held";
  let better: boolean | null;
  if (went === "held") better = null;
  else if (key === "fillers") better = y < x;
  else if (key === "wpm") {
    const near = Math.abs(y - PACE_AIM) - Math.abs(x - PACE_AIM);
    better = near === 0 ? null : near < 0;
  } else better = y > x;
  return { key, label: LABEL[key], from, to, a, b, went, better };
}

/** The colour of the skill each is about, as You draws it; a score has none of its own. */
export const SINCE_HUE: Record<SinceKey, string | null> = { ethos: null, fillers: "pink", wpm: "teal", pause: "blue" };
/** What a number is a number of, as it stands under its figure. One of them is one. */
export const sinceOf = (r: SinceRow): string => (r.key === "pause" && r.b === "1" ? "pause between sentences" : `${r.label[0].toLowerCase()}${r.label.slice(1)}`);
/** How far it has come, as a figure, "−5.4" or "+54", and only where it is better. It is taken off the two numbers as they are drawn, so it is what anybody gets who takes one of them from the other. */
export function sinceGain(r: SinceRow): string | null {
  if (r.better !== true) return null;
  const by = Number(r.b) - Number(r.a);
  return `${by < 0 ? "\u2212" : "+"}${Math.abs(by).toFixed(r.key === "fillers" ? 1 : 0)}`;
}

/**
 * All of it, or null under two measured recordings. `lead` is the
 * introduction's focus metric: its row goes first. With no lead, or one
 * there is no row for, the score's row leads where both recordings have
 * a score, and the filler rate where they do not.
 */
export function sinceDayOneCard(reps: RepRow[], lead?: string | null, total?: number): SinceCard | null {
  const ends = sinceDayOne(reps);
  if (!ends) return null;
  const { first, last } = ends;
  const days = calendarDay(first.created_at, last.created_at);

  const rows: SinceRow[] = [
    row("fillers", fillersPerMinute(first), fillersPerMinute(last), 1),
    row("wpm", pace(first), pace(last), 0),
    row("pause", pausesOf(first), pausesOf(last), 0),
  ];
  /* The Ethos row stands only where both ends have the number: a first
     recording the coach never read has nothing to start the line from. */
  if (first.ethos_index !== null && last.ethos_index !== null) {
    rows.unshift(row("ethos", first.ethos_index, last.ethos_index, 0));
  }
  const key = lead ? LEAD[lead] : undefined;
  const at = key ? rows.findIndex((r) => r.key === key) : -1;
  if (at > 0) rows.unshift(rows.splice(at, 1)[0]);
  return { days, recordings: total ?? reps.length, rows };
}

/*
 * Day 1 past the newest 90 (#545). The list read stops at 90 rows
 * (lib/client-data.ts fetchReps), so for an account with more, its
 * oldest measured row was the 90th newest, and "Day 1" was weeks after
 * the real one. The spine holds every recording (its date, kind and
 * whether it measured), so it names the real first; that one row is
 * read whole and stood in front of the list.
 */

type SpineEnd = { id: string; created_at: string; ethos_index: number | null; scorable?: boolean | null };

/** The real first measured recording's id, when the list read starts after it; null when the list holds it. */
export function dayOneMissing(spine: readonly SpineEnd[], reps: readonly RepRow[]): string | null {
  const first = [...spine]
    .sort((a, b) => Date.parse(a.created_at) - Date.parse(b.created_at))
    .find((r) => (r.scorable == null ? r.ethos_index !== null : r.scorable));
  if (!first || reps.some((r) => r.id === first.id)) return null;
  const listed = reps.filter(measured)[0];
  return !listed || Date.parse(first.created_at) < Date.parse(listed.created_at) ? first.id : null;
}

/** The list with the real day 1 in front of it, when it was read; the list as it is otherwise. */
export function withDayOne(reps: RepRow[], first: RepRow | null): RepRow[] {
  if (!first || reps.some((r) => r.id === first.id)) return reps;
  return [first, ...reps];
}

/**
 * Whether Since day one can stand (#526's review): two measured ends on
 * two calendar days. Takes too short to measure count as days spoken
 * (`proMomentDue`'s three), so three days can hold both measured ends on
 * one day, and the claim would print "Day 1" under both numbers. The
 * moment waits for the second day instead, as it waits for two ends.
 */
export function sinceStands(card: SinceCard | null): card is SinceCard {
  return card !== null && card.days >= 2;
}

/**
 * Whether it is worth stopping somebody for: it stands, and the number it leads
 * with has not got worse. It is the one screen that offers Premium by itself, and
 * a worse number beside an offer would be selling somebody their own bad day. It
 * waits for a better one, and stays due until then.
 */
export function sinceShows(card: SinceCard | null): card is SinceCard {
  return sinceStands(card) && card.rows[0]?.better !== false;
}

/**
 * What a screen reader hears for a row: the label, both numbers with
 * their days, the way it went, and better in words where it is drawn
 * green, since the colour is never the whole message. One
 * that went the other way is plain for the eye, and as plain here.
 */
export function sinceName(r: SinceRow, days: number): string {
  const said = (s: string) => (s === DASH ? "not counted" : s);
  const verdict = r.better === true ? ", better" : "";
  if (r.went === "up") return `${r.label}: ${r.a} on day 1, up to ${r.b} on day ${days}${verdict}`;
  if (r.went === "down") return `${r.label}: ${r.a} on day 1, down to ${r.b} on day ${days}${verdict}`;
  if (r.went === "held") return `${r.label}: ${r.a} on day 1, the same on day ${days}`;
  return `${r.label}: ${said(r.a)} on day 1, ${said(r.b)} on day ${days}`;
}

/** The save wall's title (#134), with no full stop (#454): "3 days in a row". */
export function boardLine(days: number): string {
  const n = Math.max(1, Math.floor(days));
  return `${n} ${n === 1 ? "day" : "days"} in a row`;
}

/** Its line: where they are, and where they would be. */
export function saveWallLine(days: number): string {
  const one = Math.floor(days) <= 1;
  return `${one ? "It’s" : "They’re"} only in this browser, with every recording behind ${one ? "it" : "them"}. An account opens ${one ? "it" : "them"} anywhere.`;
}

/* ------------------------------------------------------------------ */
/* The line in the claim's stage (graft 1, from designer B)            */
/* ------------------------------------------------------------------ */

/** What one recording reads on a measure, or null where it has none. */
function valueOf(key: SinceKey, r: RepRow): number | null {
  if (key === "ethos") return r.ethos_index;
  if (key === "fillers") return fillersPerMinute(r);
  if (key === "wpm") return pace(r);
  return pausesOf(r);
}

/**
 * The claim's measure across every measured recording, oldest first: a
 * value each, the points its line is drawn through. A recording that
 * cannot read the measure (no length, no pace, no pause list, no Ethos)
 * is left out, never drawn as zero; a take too short to measure is not
 * on it at all, as it is not on the claim.
 */
export function sinceSeries(reps: RepRow[], key: SinceKey): number[] {
  const out: number[] = [];
  for (const r of reps) {
    if (!measured(r)) continue;
    const v = valueOf(key, r);
    if (v !== null && Number.isFinite(v)) out.push(v);
  }
  return out;
}

/** Which skill each is, as You draws it (lib/trait-sheet.ts). The score has the Log's own line. */
const SKILL_OF: Record<Exclude<SinceKey, "ethos">, SkillKey> = { fillers: "fillers", wpm: "pace", pause: "pause" };

/**
 * The numbers as the line draws them, oldest first, 0 to 1, as on You (lib/trait-sheet.ts
 * `barsOf`: ums come down as there are fewer of them, and of the rest taller is better): a bar a
 * recording, and past forty eight all of them in as many, as the Log has it. Day 1 is always the
 * first of them and today the last, because those two are the claim over it. What it
 * is handed is Day 1 and the newest 90 (ResultFlow.tsx `sinceReps`): past that the
 * middle of the way is not in it. Null under two.
 */
export function sinceBars(values: readonly number[], key: SinceKey): number[] | null {
  if (values.length < 2) return null;
  if (key !== "ethos") return barsOf(SKILL_OF[key], values, Math.min(values.length, LOG_BARS));
  const shown = shareOut(values).map(mean);
  return shown.map(ethosScale(shown));
}
