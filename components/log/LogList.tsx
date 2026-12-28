"use client";

import { memo, startTransition, useCallback, useDeferredValue, useEffect, useMemo, useRef, useState, type ReactNode, type RefObject } from "react";
import { LogRow, mid, useOpening } from "@/components/log/LogRow";
import type { Pool } from "@/content/portfolio";
import { fetchSaidOf, heldSaidOf, type RepSpine } from "@/lib/client-data";
import { isDaily } from "@/lib/home";
import { recordingHref } from "@/lib/late-show";
import type { Said } from "@/lib/life";
import { byMonth, dayWords, madeFor, recordingTopic, type Listed, type LogMonth } from "@/lib/log";
import { curly } from "@/lib/typeset";

/** A recording as the list has it: the spine's row, or its whole read where the newest ninety hold it. */
export type LogRep = RepSpine & { round?: unknown };

/** Rows read together. Their grooves are not worked out until they are near. */
const STRETCH = 12;
/** How near is near: a screen or so, so a thumb never gets there first. */
const NEAR = "900px 0px";

/** Whether something has ever been near the screen. */
function useNear(el: RefObject<Element | null>, already: boolean): boolean {
  const [near, setNear] = useState(already);
  useEffect(() => {
    if (near || !el.current) return;
    /* it is a screen away still, so its rows are drawn in between everything else: a press in the middle of a flick is never kept waiting */
    const watch = new IntersectionObserver((seen) => { if (seen.some((e) => e.isIntersecting)) startTransition(() => setNear(true)); }, { rootMargin: NEAR });
    watch.observe(el.current);
    return () => watch.disconnect();
  }, [near, el]);
  return near;
}

interface One { id: string; created_at: string }
/** What stands over a row: its month, or that it is day one's. The row need not say it again. */
type Over = "month" | "day 1" | null;
interface Shared<T> {
  /** the newest of them, with their pauses and their ums */
  said: ReadonlyMap<string, Said>;
  /** the newest ninety are here, so what `said` has not got is older than them, and not on its way */
  read: boolean;
  /** one row of it. The same one from one drawing to the next, so that what has not changed is not drawn again. */
  row: (r: T, of: Said | null, over: Over) => ReactNode;
}

const Stretch = memo(function Stretch({ rows, first, over, said, read, row }: Shared<One> & { rows: readonly One[]; /** on the screen as the page opens */ first: boolean; over: Over }) {
  const el = useRef<HTMLUListElement>(null);
  const near = useNear(el, first);
  /* Past the newest ninety a recording's pauses and ums have not been read: this stretch's are, by name, as it comes near. */
  const gone = useMemo(() => (read && near ? rows.filter((r) => !said.has(r.id)).map((r) => r.id).join() : ""), [read, near, rows, said]);
  const [older, setOlder] = useState<readonly Said[]>(() => (gone ? heldSaidOf(gone.split(",")) : null) ?? []);
  useEffect(() => {
    if (!gone) return;
    let live = true;
    /* it did not come: the record is there with nothing on it, and nothing is made up */
    fetchSaidOf(gone.split(",")).then((got) => { if (live) startTransition(() => setOlder(got)); }, () => {});
    return () => { live = false; };
  }, [gone]);
  return (
    <ul ref={el} role="list" className="log-stretch">
      {rows.map((r) => <li key={r.id}>{row(r, near ? (said.get(r.id) ?? older.find((o) => o.id === r.id) ?? null) : null, over)}</li>)}
    </ul>
  );
}) as <T extends One>(p: Shared<T> & { rows: readonly T[]; first: boolean; over: Over }) => ReactNode;

/** A month in stretches, cut from its oldest end: a new recording goes on the first of them, and none of the others is drawn again. */
function stretches<T>(rows: readonly T[]): T[][] {
  const head = rows.length % STRETCH;
  return [...(head ? [rows.slice(0, head)] : []), ...Array.from({ length: Math.floor(rows.length / STRETCH) }, (_, i) => rows.slice(head + i * STRETCH, head + (i + 1) * STRETCH))];
}

/** Which month has the bar of the page over it, for the bar to say: the list is long, and it is the same all the way down. */
function useMonth(el: RefObject<HTMLElement | null>, months: readonly LogMonth<One>[], whole: boolean, tell: (name: string | null) => void) {
  const say = useRef(tell);
  say.current = tell;
  const names = months.map((m) => m.key).join();
  useEffect(() => {
    const parts = el.current?.querySelectorAll<HTMLElement>("[data-month]");
    if (!parts?.length) { say.current(null); return; }
    const under = (document.querySelector(".screen-bar")?.getBoundingClientRect().height ?? 48) + 1;
    const watch = new IntersectionObserver((seen) => {
      const on = seen.find((e) => e.isIntersecting);
      if (on) say.current((on.target as HTMLElement).dataset.month!);
      /* back above the first of them, however far they came in one go: it is the page again */
      else if (parts[0].getBoundingClientRect().top > under) say.current(null);
    }, { rootMargin: `-${under}px 0px -${Math.max(0, window.innerHeight - under - 1)}px 0px` });
    parts.forEach((p) => watch.observe(p));
    return () => watch.disconnect();
  }, [el, names, whole]);
  useEffect(() => () => say.current(null), []);
}

/** Rows that are drawn with the page: two screens of them. */
const AT_ONCE = 2 * STRETCH;
/** And the rest when the line over them has stood up (app/globals.css .log-line): drawn in the middle of that, a year of rows stops it half way. */
const LINE_UP_MS = 520;

/**
 * A long list, newest first, a month at a time: every recording, and on the other side every game.
 *
 * A year of them is a lot to draw in one go, and nobody can see more than six. So the first two
 * screens come with the page, and the rest behind it, a moment later: unless somebody is on their
 * way to the middle of it (`deep`), who has to find all of it there.
 */
export function Months<T extends One>({ rows, now, turn, deep, first = null, older, onMonth, ...s }: Shared<T> & { rows: readonly T[]; now: Date; /** what the list begins at: another one is another list */ turn: string; deep: boolean; /** day one's, where the free plan's days would have held it back */ first?: T | null; /** what stands where they run out */ older?: ReactNode; onMonth: (name: string | null) => void }) {
  const [opened] = useState(turn);
  const [rest, setRest] = useState(false);
  useEffect(() => { const id = window.setTimeout(() => startTransition(() => setRest(true)), LINE_UP_MS); return () => window.clearTimeout(id); }, []);
  const drawnFor = useDeferredValue(turn, "");
  const whole = rows.length <= AT_ONCE || (deep && turn === opened) || (rest && drawnFor === turn);
  const months = useMemo(() => byMonth(rows, now).map((m) => ({ ...m, parts: stretches(m.rows) })), [rows, now]);
  const alone = useMemo(() => (first ? [first] : null), [first]);
  /* one month needs no name */
  const named = months.length > 1;
  const el = useRef<HTMLDivElement>(null);
  /* All of it is laid out once, so that somebody who comes back to the middle of it comes back to the same row. After that, what is off the screen costs nothing (app/globals.css). */
  useEffect(() => {
    let frame = requestAnimationFrame(() => { frame = requestAnimationFrame(() => { if (el.current) el.current.dataset.laid = ""; }); });
    return () => cancelAnimationFrame(frame);
  }, []);
  useMonth(el, months, whole, onMonth);
  const opening = useOpening(rows[0]?.id);
  let drawn = 0;
  return (
    <div ref={el} className="log-all" onPointerDown={opening}>
      {months.map((m) => (!whole && drawn >= AT_ONCE ? null : (
        <div key={m.key} className="log-part" data-month={named ? m.name : undefined}>
          {named ? <h3 className="log-month">{m.name}</h3> : null}
          {m.parts.map((part) => {
            if (!whole && drawn >= AT_ONCE) return null;
            const near = drawn < STRETCH;
            drawn += part.length;
            return <Stretch key={part[part.length - 1].id} rows={part} first={near} over={named ? "month" : null} {...s} />;
          })}
        </div>
      )))}
      {/* the first thing they ever said, which everybody can open whatever they pay, before the ones that are held back */}
      {alone && whole ? <div className="log-part"><h3 className="log-month">Day 1</h3><Stretch rows={alone} first={months.length === 0} over="day 1" {...s} /></div> : null}
      {whole ? older : null}
    </div>
  );
}

/** Every recording they have made: what it was about, its day, and its score. */
export function LogList({ list, order, pool, best, beaten, landed, onOpen, ...s }: Omit<Shared<LogRep>, "row"> & {
  list: Listed<LogRep>;
  now: Date;
  turn: string;
  deep: boolean;
  older?: ReactNode;
  onMonth: (name: string | null) => void;
  /** which recording of theirs each one is, from nought */
  order: ReadonlyMap<string, number>;
  pool: Pool | undefined;
  best: string | null;
  /** the bosses they have beaten */
  beaten: ReadonlySet<string>;
  landed: string | null;
  onOpen: () => void;
}) {
  const { now } = s, { rows, first, dayOne } = list;
  const row = useCallback((r: LogRep, of: Said | null, over: Over) => {
    const title = curly(recordingTopic(r, pool));
    /* the month over it has said the year */
    const day = dayWords(r.created_at, now, over === "month" && new Date(r.created_at).getFullYear() !== now.getFullYear());
    /* one too short to score says so, and is not counted; one made after the day's scores were had shows the stars it has */
    const short = r.scorable === false && r.ethos_index === null, stars = r.ethos_index === null && !short ? r.stars : 0;
    const more = short ? "too short to score" : r.ethos_index === null && !stars ? "not scored" : null;
    const [isFirst, isBest, won] = [r.id === dayOne, r.id === best, beaten.has(r.id)];
    /* a score that came out of a game says which: every other one is a day's talking, and its record has the colour of its skill */
    const made = isDaily(r) || r.lesson_id === "upload" ? null : madeFor(r), game = made === title ? null : made;
    const when = isFirst ? `Day 1, ${mid(day)}` : day;
    return (
      <LogRow
        href={recordingHref(r.id)}
        id={r.id}
        onOpen={onOpen}
        title={title}
        under={[over === "day 1" ? day : when, game, more].filter(Boolean).join(", ")}
        proud={isBest ? "your best" : null}
        number={r.ethos_index === null ? null : String(r.ethos_index)}
        stars={stars}
        dayOne={isFirst}
        best={isBest}
        won={won}
        of={won && of ? { ...of, beaten: true } : of}
        no={order.get(r.id)}
        off={short}
        arriving={r.id === landed}
        label={`${title}, ${when}, ${game ? `${game}, ` : ""}${more ?? (stars ? `${stars} of 3 stars, no score` : `score ${r.ethos_index}`)}${won ? ", beaten" : ""}${isBest ? ", your best" : ""}`}
      />
    );
  }, [order, pool, now, best, beaten, dayOne, landed, onOpen]);
  return <Months rows={rows} first={first} row={row} {...s} />;
}
