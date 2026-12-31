"use client";

import { useMemo, useState, type ReactNode } from "react";
import { LogRow, mid } from "@/components/log/LogRow";
import type { LogRep } from "@/components/log/LogList";
import { Mic } from "@/components/press/brand";
import { Key, KeyLink } from "@/components/press/Key";
import { SheetPage } from "@/components/ui/SheetPage";
import { dayKey } from "@/lib/days";
import { isDaily } from "@/lib/home";
import { dayWords, madeFor, recordingTopic } from "@/lib/log";
import { daysOf, daysUp, monthGrid, monthName, monthWeeks, shiftMonth, WEEKDAYS, type DayCell } from "@/lib/log-calendar";
import { recordingHref } from "@/lib/late-show";
import { curly } from "@/lib/typeset";
import type { Pool } from "@/content/portfolio";
import type { Said } from "@/lib/life";

interface Month { year: number; month: number }
const monthOf = (d: Date): Month => ({ year: d.getFullYear(), month: d.getMonth() });
const isBefore = (a: Month, b: Month) => a.year < b.year || (a.year === b.year && a.month < b.month);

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
 * another month is not drawn. A practised day is a round key of paper with its date over it: a ring
 * round it whose arc is that day's score out of 1000, and the score inside. The ring is ink; green
 * where the day beat the practised day before it, because green is what went up; and gold on the day
 * of their best. Pressed, it opens that day's recordings.
 *
 * Every day they have spoken on is marked, whatever the plan opens: one whose recordings the free
 * plan holds back is the same disc, flat and grey, with no arc. Where Premium is sold it opens that
 * sheet; where it is not, it says no, and the row under the month says why.
 *
 * Today, with nothing recorded on it yet, is the Log's one orange key, with the microphone on it
 * (`talk` is where it goes: where the record on Today goes). Once there is a recording it is a day
 * like any other, and the Log has no orange left.
 */
export function LogCalendar({ every, rows, dayOne, now, pool, said, best, beaten, landed, startAt, chosen = null, talk = null, older, onOpen, onShut = null }: {
  /** every recording the account holds: the month marks all of them */
  every: readonly LogRep[];
  /** the ones the plan opens, day one among them: a day's sheet lists these */
  rows: readonly LogRep[];
  dayOne: string | null;
  now: Date;
  pool: Pool | undefined;
  said: ReadonlyMap<string, Said>;
  best: string | null;
  beaten: ReadonlySet<string>;
  landed: string | null;
  /** a recording the address asked to open at: its day comes up */
  startAt?: string | null;
  /** the recording that was left chosen on the line: the month turns to its day, and that day has the ring */
  chosen?: string | null;
  /** where today's key goes, where today is the one orange key; null where it is a day like any other */
  talk?: string | null;
  older?: ReactNode;
  onOpen: () => void;
  /** what a day the plan holds back opens, where Premium is sold; null where it says no */
  onShut?: (() => void) | null;
}) {
  const byDay = useMemo(() => daysOf(every), [every]);
  const up = useMemo(() => daysUp(byDay), [byDay]);
  const dayOf = (id: string | null | undefined) => { const r = id ? every.find((x) => x.id === id) ?? rows.find((x) => x.id === id) : undefined; return r ? new Date(r.created_at) : null; };
  const openDays = useMemo(() => new Set(rows.map((r) => dayKey(new Date(r.created_at)))), [rows]);
  const bestOn = useMemo(() => { const r = best ? every.find((x) => x.id === best) : undefined; return r ? dayKey(new Date(r.created_at)) : null; }, [every, best]);
  /* one that went by itself while they were looking: its day's key lands, as its row does in the day's own sheet */
  const landedAt = dayOf(landed), landedOn = landedAt ? dayKey(landedAt) : null;
  const start = dayOf(startAt);
  const [cursor, setCursor] = useState<Month>(() => monthOf(start ?? now));
  const [day, setDay] = useState<string | null>(() => (start && rows.some((r) => r.id === startAt) ? dayKey(start) : null));
  /* The address can name one before the plan is known, and the plan says whether it may be opened: it is asked for again once it is. */
  const [asked, setAsked] = useState(startAt ?? null);
  if (asked !== (startAt ?? null)) { setAsked(startAt ?? null); if (start) { setCursor(monthOf(start)); if (rows.some((r) => r.id === startAt)) setDay(dayKey(start)); } }
  /* A thumb on the line was let go of on one of them: the month turns to its day. Back at now, it is this month again. */
  const lit = dayOf(chosen), litDay = lit ? dayKey(lit) : null;
  const [was, setWas] = useState(litDay);
  if (was !== litDay) { setWas(litDay); setCursor(monthOf(lit ?? now)); }

  const grid = monthWeeks(monthGrid(cursor.year, cursor.month, now, byDay));
  const takes = day ? rows.filter((r) => dayKey(new Date(r.created_at)) === day) : [];
  const title = day ? dayWords(`${day}T12:00:00`, now) : "";

  const move = (by: number) => setCursor((c) => shiftMonth(c.year, c.month, by));
  /* there is nothing after this month, and nothing before the month of their first recording */
  const ahead = !isBefore(cursor, monthOf(now));
  const behind = !every.length || !isBefore(monthOf(new Date(every[0].created_at)), cursor);

  return (
    <section className="log-cal" aria-label="Recordings by day">
      <div className="log-cal-nav">
        <h2>{monthName(cursor.year, cursor.month, now)}</h2>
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
        {grid.map((cell) => (cell.inMonth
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
              const made = isDaily(r) || r.lesson_id === "upload" ? null : madeFor(r);
              const game = made === topic ? null : made;
              const when = r.id === dayOne ? `Day 1, ${mid(dayWords(r.created_at, now))}` : dayWords(r.created_at, now);
              return (
                <LogRow
                  key={r.id}
                  href={recordingHref(r.id)}
                  id={r.id}
                  onOpen={onOpen}
                  title={topic}
                  under={[when, game, more].filter(Boolean).join(", ")}
                  proud={r.id === best ? "your best" : null}
                  number={r.ethos_index === null ? null : String(r.ethos_index)}
                  stars={stars}
                  dayOne={r.id === dayOne}
                  best={r.id === best}
                  won={beaten.has(r.id)}
                  of={said.get(r.id) ?? null}
                  off={short}
                  arriving={r.id === landed}
                  label={`${topic}, ${when}, ${more ?? (stars ? `${stars} of 3 stars, no score` : `score ${r.ethos_index}`)}`}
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
 * they are there on the first frame, and each day is the dot of what is still coming. A week grows where a
 * key lands in it. Before the phone's own clock has been read there is no month to name, and nothing is drawn.
 */
export function LogCalendarGhost({ now }: { now: Date }) {
  if (now.getTime() <= 0) return null;
  const { year, month } = monthOf(now);
  return (
    <section className="log-cal" aria-hidden="true">
      <div className="log-cal-nav"><h2>{monthName(year, month, now)}</h2></div>
      <div className="log-cal-week">{WEEKDAYS.map((d) => <span key={d}>{d}</span>)}</div>
      <div className="log-cal-grid">
        {monthWeeks(monthGrid(year, month, now, NO_DAYS)).map((cell) => (cell.inMonth
          ? <div key={cell.key} className="log-cell" data-today={cell.today ? "" : undefined}><span className="log-date">{cell.day}</span><i className="log-none" /></div>
          : <span key={cell.key} className="log-cell" />))}
      </div>
    </section>
  );
}
const NO_DAYS: ReadonlyMap<string, { score: number | null; takes: number }> = new Map();

/** One day of the month: its date, and under it a dot, a key, or today's microphone. */
function Day({ cell, open, ink, lit, arriving, talk, onOpen, onShut }: { cell: DayCell; /** the plan opens its recordings */ open: boolean; /** what its ring is drawn in, where that is not ink */ ink: "gold" | "good" | undefined; /** it is the day of the bar that was left chosen on the line */ lit: boolean; /** a recording has just landed on it */ arriving: boolean; talk: string | null; onOpen: () => void; onShut: (() => void) | null }) {
  const today = cell.today ? "" : undefined;
  if (!cell.spoken) {
    return (
      <div className="log-cell" data-today={today}>
        <span className="log-date">{cell.day}</span>
        {cell.today && talk ? <KeyLink href={talk} className="log-day" data-talk="" aria-label="Talk for a minute"><Mic size={20} /></KeyLink> : <i className="log-none" />}
      </div>
    );
  }
  const name = `${cell.day}, ${cell.score ?? "not scored"}${cell.takes > 1 ? `, ${cell.takes} recordings` : ""}`;
  const inside = cell.score === null ? SAID : <b data-wide={cell.score > 999 ? "" : undefined}>{cell.score}</b>;
  return (
    <div className="log-cell" data-today={today}>
      {/* the key under it says the date with its score */}
      <span className="log-date" aria-hidden="true">{cell.day}</span>
      {open ? (
        <Key tone="plain" className="log-day" data-spoken="" data-ink={ink} data-lit={lit ? "" : undefined} data-arriving={arriving ? "" : undefined} aria-label={`${name}${ink === "gold" ? ", your best" : ink === "good" ? ", up on the one before" : ""}`} onClick={onOpen}><Ring score={cell.score} />{inside}</Key>
      ) : onShut ? (
        <button type="button" className="log-day" data-press="" data-spoken="" data-shut="" aria-label={`${name}, kept safe. Open it with Premium`} onClick={onShut}>{inside}</button>
      ) : (
        <button type="button" className="log-day" data-spoken="" data-shut="" data-no="" data-why="" aria-disabled="true" aria-label={`${name}, kept safe`}>{inside}</button>
      )}
    </div>
  );
}
