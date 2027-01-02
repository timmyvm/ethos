"use client";

import { useEffect, useMemo, useState, useSyncExternalStore, type ReactNode } from "react";
import { LogRow } from "@/components/log/LogRow";
import type { LogRep } from "@/components/log/LogList";
import { Mic } from "@/components/press/brand";
import { Key, KeyLink } from "@/components/press/Key";
import { SheetPage } from "@/components/ui/SheetPage";
import { dayKey } from "@/lib/days";
import { phoneAccount } from "@/lib/held";
import { dayWords, madeFor, recordingTopic } from "@/lib/log";
import { daysOf, daysUp, firstDays, gridName, monthDay, monthDrawn, shiftMonth, WEEKDAYS, type DayCell, type DayOf } from "@/lib/log-calendar";
import { recordingHref } from "@/lib/late-show";
import { logTurnedTo, turnLog } from "@/lib/tab-places";
import { curly } from "@/lib/typeset";
import type { Pool } from "@/content/portfolio";
import type { Said } from "@/lib/life";

interface Month { year: number; month: number }
const monthOf = (d: Date): Month => ({ year: d.getFullYear(), month: d.getMonth() });
const isBefore = (a: Month, b: Month) => a.year < b.year || (a.year === b.year && a.month < b.month);

/** Whether the month has half a window to itself (DESIGN.md, section 5): it has more weeks there. */
const HALF = "(min-width: 1080px)";
const onHalf = (on: () => void) => { const half = window.matchMedia(HALF); half.addEventListener("change", on); return () => half.removeEventListener("change", on); };
export const useHalf = () => useSyncExternalStore(onHalf, () => window.matchMedia(HALF).matches, () => false);

/** The two ways along the months, as marks on their keys. */
const ARROW = (to: "back" | "on") => (
  <svg width="9" height="15" viewBox="0 0 9 15" fill="none" stroke="currentColor" strokeWidth="2.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
    <path d={to === "back" ? "M7 1.5 1.5 7.5l5.5 6" : "m2 1.5 5.5 6-5.5 6"} />
  </svg>
);

/** A day's score as a ring: the arc is the score out of 1000, from twelve o'clock round. One with nothing scored on it has the track alone. */
const Ring = ({ score }: { score: number | null }) => (
  <svg className="log-ring" viewBox="0 0 44 44" aria-hidden="true" focusable="false">
    <circle cx="22" cy="22" r="19.5" />
    {score === null ? null : <circle cx="22" cy="22" r="19.5" pathLength={1000} strokeDasharray={`${Math.max(0, Math.min(1000, score))} 1000`} />}
  </svg>
);
/** Something was said that day and nothing was scored: a few bars of the line, which is what somebody has said. */
const SAID = (
  <svg className="log-spoke" width="16" height="16" viewBox="0 0 16 16" aria-hidden="true" focusable="false">
    <rect x="1.5" y="5" width="3" height="6" rx="1.5" /><rect x="6.5" y="1.5" width="3" height="13" rx="1.5" /><rect x="11.5" y="4" width="3" height="8" rx="1.5" />
  </svg>
);

/**
 * Daily's Log: a month of days (Timothy, 30 Dec, #987).
 *
 * A day with nothing on it is its date over a dot, which is what nobody has said yet, and a day of
 * another month is not drawn, but in the first two weeks of this one, which begins two weeks earlier
 * for as long as it has less than that of its own (lib/log-calendar.ts `monthDrawn`): there the days
 * of two months stand in one grid, and where each of them begins it says which it is ("14 Dec",
 * "1 Jan"). A practised day is a round key of paper with its date over it: a ring round it whose arc
 * is that day's score out of 1000, and the score inside. The ring is ink; green where the day beat
 * the practised day before it, because green is what went up; and gold on the day of their best.
 * Pressed, it opens that day's recordings.
 *
 * Every day they have spoken on is marked, whatever the plan opens: one whose recordings the free
 * plan holds back is the same disc, flat and with no arc, in gold's own tint, because a day they
 * practised is gold and they did practise it (the day of their best is the stronger gold). Where
 * Premium is sold it opens that sheet; where it is not, it says no, and the row under the month
 * says why.
 *
 * A day on which all they made was too short to score has a key too, with the bars of something
 * said and no ring: those recordings are theirs, and this is the only way to them.
 *
 * Today, with nothing recorded on it yet, is the Log's one orange key, with the microphone on it
 * (`talk` is where it goes: where the record on Today goes). Once there is a recording it is a day
 * like any other, and the Log has no orange left.
 */
export function LogCalendar({ every, rows, dayOne, now, pool, said, best, quiet = false, beaten, landed, startAt, chosen = null, home = 0, talk = null, older, onOpen, onShut = null }: {
  /** every recording the account holds: the month marks all of them */
  every: readonly LogRep[];
  /** the ones the plan opens, day one among them: a day's sheet lists these */
  rows: readonly LogRep[];
  dayOne: string | null;
  now: Date;
  pool: Pool | undefined;
  said: ReadonlyMap<string, Said>;
  best: string | null;
  /** nothing is praised in this visit (./useLog.ts): every ring is ink, whichever days went up */
  quiet?: boolean;
  beaten: ReadonlySet<string>;
  landed: string | null;
  /** a recording the address asked to open at: its day comes up */
  startAt?: string | null;
  /** the recording that was left chosen on the line: the month turns to its day, and that day has the ring */
  chosen?: string | null;
  /** how many times the tab they are on has been pressed: each is this month again */
  home?: number;
  /** where today's key goes, where today is the one orange key; null where it is a day like any other */
  talk?: string | null;
  older?: ReactNode;
  onOpen: () => void;
  /** what a day the plan holds back opens, where Premium is sold; null where it says no */
  onShut?: (() => void) | null;
}) {
  const byDay = useMemo(() => daysOf(every), [every]);
  const up = useMemo(() => (quiet ? NONE_UP : daysUp(byDay)), [byDay, quiet]);
  const dayOf = (id: string | null | undefined) => { const r = id ? every.find((x) => x.id === id) ?? rows.find((x) => x.id === id) : undefined; return r ? new Date(r.created_at) : null; };
  const openDays = useMemo(() => new Set(rows.map((r) => dayKey(new Date(r.created_at)))), [rows]);
  const bestOn = useMemo(() => { const r = best ? every.find((x) => x.id === best) : undefined; return r ? dayKey(new Date(r.created_at)) : null; }, [every, best]);
  /* one that went by itself while they were looking: its day's key lands, as its row does in the day's own sheet */
  const landedAt = dayOf(landed), landedOn = landedAt ? dayKey(landedAt) : null;
  const start = dayOf(startAt), lit = dayOf(chosen), litDay = lit ? dayKey(lit) : null;
  /* the day they began: with nothing recorded it is this one, and there is nothing behind it */
  const since = dayKey(every.length ? new Date(every[0].created_at) : now);
  const half = useHalf();
  const drawn = (of: Month) => monthDrawn({ ...of, now, byDay, since, half });
  /** the month a day is seen in: its own, or this one where it is among the days this one begins with */
  const monthWith = (d: Date): Month => monthOf(firstDays(now.getFullYear(), now.getMonth(), now) && drawn(monthOf(now)).some((c) => c.key === dayKey(d)) ? now : d);
  /* What they had turned to is there still when they come back to it, from a recording or from another tab. */
  const whose = `${phoneAccount() ?? ""} ${every.at(-1)?.id ?? ""}`;
  const [cursor, setCursor] = useState<Month>(() => (start ? monthWith(start) : logTurnedTo(whose) ?? monthWith(lit ?? now)));
  const isThis = !isBefore(cursor, monthOf(now));
  useEffect(() => turnLog(whose, isThis ? null : cursor), [whose, isThis, cursor]);
  const [day, setDay] = useState<string | null>(() => (start && rows.some((r) => r.id === startAt) ? dayKey(start) : null));
  /* The address can name one before the plan is known, and the plan says whether it may be opened: it is asked for again once it is. */
  const [asked, setAsked] = useState(startAt ?? null);
  if (asked !== (startAt ?? null)) { setAsked(startAt ?? null); if (start) { setCursor(monthWith(start)); if (rows.some((r) => r.id === startAt)) setDay(dayKey(start)); } }
  /* A thumb on the line was let go of on one of them: the month turns to its day. Back at now, or with one that has just landed, or with the tab pressed again, it is this month. */
  const turn = `${litDay} ${landed} ${home}`;
  const [was, setWas] = useState(turn);
  if (was !== turn) { setWas(turn); setCursor(monthWith(lit ?? now)); }

  const grid = drawn(cursor), both = firstDays(cursor.year, cursor.month, now);
  const takes = day ? rows.filter((r) => dayKey(new Date(r.created_at)) === day) : [];
  const title = day ? dayWords(`${day}T12:00:00`, now) : "";

  const move = (by: number) => setCursor((c) => shiftMonth(c.year, c.month, by));
  /* there is nothing after this month, and nothing before the month of their first recording */
  const ahead = isThis;
  const behind = !every.length || !isBefore(monthOf(new Date(every[0].created_at)), cursor);

  return (
    <section className="log-cal" aria-label="Recordings by day">
      <div className="log-cal-nav">
        <h2>{gridName(grid, cursor.year, cursor.month, now)}</h2>
        {/* with one month of it there is nowhere to go, and two keys that are both down say nothing */}
        {ahead && behind ? null : (
          <>
            <Key tone="plain" className="log-cal-key" aria-label="Previous month" disabled={behind} onClick={() => move(-1)}>{ARROW("back")}</Key>
            <Key tone="plain" className="log-cal-key" aria-label="Next month" disabled={ahead} onClick={() => move(1)}>{ARROW("on")}</Key>
          </>
        )}
      </div>
      <div className="log-cal-week" aria-hidden="true">{WEEKDAYS.map((d) => <span key={d}>{d}</span>)}</div>
      <div className="log-cal-grid">
        {grid.map((cell) => (cell.inMonth || both
          ? <Day key={cell.key} cell={cell} open={openDays.has(cell.key)} ink={cell.key === bestOn ? "gold" : up.has(cell.key) ? "good" : undefined} lit={cell.key === litDay} arriving={cell.key === landedOn} talk={talk} onOpen={() => setDay(cell.key)} onShut={onShut} />
          : <span key={cell.key} className="log-cell" aria-hidden="true" />))}
      </div>
      {older}
      {day && takes.length ? (
        <SheetPage id={day} label={title} title={title} onClose={() => setDay(null)} look="log-day">
          <div className="log-day-takes">
            {takes.map((r) => {
              const topic = curly(recordingTopic(r, pool));
              const short = r.scorable === false && r.ethos_index === null;
              const stars = r.ethos_index === null && !short ? r.stars : 0;
              const more = short ? "too short to score" : r.ethos_index === null && !stars ? "not scored" : null;
              /* The sheet's title is the day, so no row says it again: under what it was about is what it was for (the skill, or which game), and "Day 1" before that on the first of them all. A topic that was for no skill has no more to say than its name. */
              const made = madeFor(r), what = made === "a topic" || made === "an upload" || made === topic ? null : made;
              const under = [r.id === dayOne ? "Day 1" : null, what, more].filter(Boolean).join(", ");
              return (
                <LogRow
                  key={r.id}
                  href={recordingHref(r.id)}
                  id={r.id}
                  onOpen={onOpen}
                  title={topic}
                  under={`${under.charAt(0).toUpperCase()}${under.slice(1)}`}
                  proud={r.id === best ? "your best" : null}
                  number={r.ethos_index === null ? null : String(r.ethos_index)}
                  stars={stars}
                  dayOne={r.id === dayOne}
                  best={r.id === best}
                  won={beaten.has(r.id)}
                  of={said.get(r.id) ?? null}
                  off={short}
                  arriving={r.id === landed}
                  label={[topic, r.id === dayOne ? "Day 1" : null, what, more ?? (stars ? `${stars} of 3 stars, no score` : `score ${r.ethos_index}`)].filter(Boolean).join(", ")}
                />
              );
            })}
          </div>
        </SheetPage>
      ) : null}
    </section>
  );
}

/**
 * The month while it is read: its name, its seven days and its dates are known without asking anybody, so
 * they are there on the first frame, and each day is the dot of what is still coming. A week is as tall
 * with a key in it as without (app/look/log.css), so nothing moves when the keys land. Before the phone's
 * own clock has been read there is no month to name, and nothing is drawn.
 */
export function LogCalendarGhost({ now }: { now: Date }) {
  const half = useHalf();
  if (now.getTime() <= 0) return null;
  const { year, month } = monthOf(now), both = firstDays(year, month, now), grid = monthDrawn({ year, month, now, byDay: NO_DAYS, since: null, half });
  return (
    <section className="log-cal" aria-hidden="true">
      <div className="log-cal-nav"><h2>{gridName(grid, year, month, now)}</h2></div>
      <div className="log-cal-week">{WEEKDAYS.map((d) => <span key={d}>{d}</span>)}</div>
      <div className="log-cal-grid">
        {grid.map((cell) => (cell.inMonth || both
          ? <div key={cell.key} className="log-cell" data-today={cell.today ? "" : undefined} data-ahead={cell.ahead ? "" : undefined}><DateOf cell={cell} /><i className="log-none" /></div>
          : <span key={cell.key} className="log-cell" />))}
      </div>
    </section>
  );
}
const NO_DAYS: ReadonlyMap<string, DayOf> = new Map();
const NONE_UP: ReadonlySet<string> = new Set();

/** Its date, with its month where the days of two stand in one grid. */
const DateOf = ({ cell: { day, of }, hidden = false }: { cell: DayCell; hidden?: boolean }) => <span className="log-date" aria-hidden={hidden || undefined}>{day}{of ? ` ${of}` : null}</span>;

/** One day of the month: its date, and under it a dot, a key, or today's microphone. */
function Day({ cell, open, ink, lit, arriving, talk, onOpen, onShut }: { cell: DayCell; /** the plan opens its recordings */ open: boolean; /** what its ring is drawn in, where that is not ink */ ink: "gold" | "good" | undefined; /** it is the day of the bar that was left chosen on the line */ lit: boolean; /** a recording has just landed on it */ arriving: boolean; talk: string | null; onOpen: () => void; onShut: (() => void) | null }) {
  const today = cell.today ? "" : undefined, ahead = cell.ahead ? "" : undefined;
  /* Today, with nothing on it that counts, is the one orange key where there is one. One that was too short does not count, so the key is still today's, and that one has a key of its own from tomorrow. */
  const talks = cell.today && !cell.spoken ? talk : null;
  if (talks || (!cell.spoken && !cell.short)) {
    return (
      <div className="log-cell" data-today={today} data-ahead={ahead}>
        <DateOf cell={cell} />
        {talks ? <KeyLink href={talks} className="log-day" data-talk="" aria-label="Talk for a minute"><Mic size={20} /></KeyLink> : <i className="log-none" />}
      </div>
    );
  }
  const many = cell.spoken ? cell.takes : cell.short;
  /* a day of the month before says so, and so does the 1st where it says it to somebody who sees it: the heading has both their names */
  const name = `${cell.inMonth && !cell.of ? cell.day : monthDay(cell.key)}, ${cell.score ?? (cell.spoken ? "not scored" : "too short to score")}${many > 1 ? `, ${many} recordings` : ""}`;
  const inside = cell.score === null ? SAID : <b data-wide={cell.score > 999 ? "" : undefined}>{cell.score}</b>;
  /* which kind of day it is, for whoever counts them: one they practised on, or one with only what was too short */
  const kind = cell.spoken ? { "data-spoken": "" } : { "data-short": "" };
  return (
    <div className="log-cell" data-today={today} data-wide={cell.score !== null && cell.score > 999 ? "" : undefined}>
      {/* the key under it says the date with its score */}
      <DateOf cell={cell} hidden />
      {open ? (
        <Key tone="plain" className="log-day" {...kind} data-ink={ink} data-lit={lit ? "" : undefined} data-arriving={arriving ? "" : undefined} aria-label={`${name}${ink === "gold" ? ", your best" : ink === "good" ? ", up on the one before" : ""}`} onClick={onOpen}><Ring score={cell.score} />{inside}</Key>
      ) : onShut ? (
        <button type="button" className="log-day" data-press="" {...kind} data-shut="" data-ink={ink === "gold" ? ink : undefined} aria-label={`${name}${ink === "gold" ? ", your best" : ""}, kept safe. Open it with Premium`} onClick={onShut}>{inside}</button>
      ) : (
        <button type="button" className="log-day" {...kind} data-shut="" data-ink={ink === "gold" ? ink : undefined} data-no="" data-why="" aria-disabled="true" aria-label={`${name}${ink === "gold" ? ", your best" : ""}, kept safe`}>{inside}</button>
      )}
    </div>
  );
}
