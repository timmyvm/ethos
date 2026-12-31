"use client";

import { useMemo, useState, type ReactNode } from "react";
import { LogRow, mid } from "@/components/log/LogRow";
import type { LogRep } from "@/components/log/LogList";
import { SheetPage } from "@/components/ui/SheetPage";
import { dayKey } from "@/lib/days";
import { isDaily } from "@/lib/home";
import { dayWords, madeFor, recordingTopic } from "@/lib/log";
import { daysOf, monthGrid, monthName, shiftMonth, WEEKDAYS } from "@/lib/log-calendar";
import { recordingHref } from "@/lib/late-show";
import { curly } from "@/lib/typeset";
import type { Pool } from "@/content/portfolio";
import type { Said } from "@/lib/life";

/**
 * Daily's Log: a month of days. A practised day is a paper key with its score.
 * Pressed, it opens that day's recordings. Empty days lie flat.
 */
export function LogCalendar({ rows, openIds, dayOne, now, pool, said, best, beaten, landed, startAt, older, onOpen }: {
  rows: readonly LogRep[];
  /** ids the free plan still opens, day one included */
  openIds: ReadonlySet<string>;
  dayOne: string | null;
  now: Date;
  pool: Pool | undefined;
  said: ReadonlyMap<string, Said>;
  best: string | null;
  beaten: ReadonlySet<string>;
  landed: string | null;
  /** a recording the address asked to open at: its day comes up */
  startAt?: string | null;
  older?: ReactNode;
  onOpen: () => void;
}) {
  const byDay = useMemo(() => daysOf(rows), [rows]);
  const start = startAt ? rows.find((r) => r.id === startAt) : null;
  const [cursor, setCursor] = useState(() => {
    const d = start ? new Date(start.created_at) : now;
    return { year: d.getFullYear(), month: d.getMonth() };
  });
  const [day, setDay] = useState<string | null>(() => (start ? dayKey(new Date(start.created_at)) : null));
  const grid = monthGrid(cursor.year, cursor.month, now, byDay);
  const takes = day ? rows.filter((r) => dayKey(new Date(r.created_at)) === day) : [];
  const title = day ? dayWords(`${day}T12:00:00`, now) : "";

  const move = (by: number) => setCursor((c) => shiftMonth(c.year, c.month, by));
  const ahead = cursor.year > now.getFullYear() || (cursor.year === now.getFullYear() && cursor.month >= now.getMonth());

  return (
    <section className="log-cal" aria-label="Recordings by day">
      <div className="log-cal-nav">
        <button type="button" className="log-cal-step" data-press="" aria-label="Previous month" onClick={() => move(-1)}>Previous</button>
        <h2>{monthName(cursor.year, cursor.month, now)}</h2>
        <button type="button" className="log-cal-step" data-press="" aria-label="Next month" disabled={ahead} onClick={() => move(1)}>Next</button>
      </div>
      <div className="log-cal-week" aria-hidden="true">{WEEKDAYS.map((d) => <span key={d}>{d}</span>)}</div>
      <div className="log-cal-grid">
        {grid.map((cell) => {
          const mine = rows.filter((r) => dayKey(new Date(r.created_at)) === cell.key);
          const open = mine.some((r) => openIds.has(r.id) || r.id === dayOne);
          const shut = cell.spoken && !open;
          if (!cell.spoken) {
            return <span key={cell.key} className="log-day" data-out={cell.inMonth ? undefined : ""} data-today={cell.today ? "" : undefined}><b>{cell.day}</b></span>;
          }
          return (
            <button
              key={cell.key}
              type="button"
              className="log-day"
              data-press=""
              data-spoken=""
              data-out={cell.inMonth ? undefined : ""}
              data-today={cell.today ? "" : undefined}
              data-band={cell.score == null ? "none" : cell.score >= 700 ? "high" : cell.score >= 550 ? "mid" : "low"}
              data-no={shut ? "" : undefined}
              aria-disabled={shut || undefined}
              aria-label={`${cell.day}, ${cell.score ?? "not scored"}${cell.takes > 1 ? `, ${cell.takes} recordings` : ""}`}
              onClick={() => { if (!shut) setDay(cell.key); }}
            >
              <b>{cell.day}</b>
              <small>{cell.score ?? "–"}</small>
            </button>
          );
        })}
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
