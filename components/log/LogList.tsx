"use client";

import { memo, startTransition, useDeferredValue, useEffect, useMemo, useRef, useState, type ReactNode, type RefObject } from "react";
import { LogRow, mid, useOpening } from "@/components/log/LogRow";
import type { Pool } from "@/content/portfolio";
import { fetchSaidBetween, heldSaidBetween, type RepSpine } from "@/lib/client-data";
import { recordingHref } from "@/lib/late-show";
import type { Said } from "@/lib/life";
import { byMonth, dayWords, recordingTopic, type Listed, type LogMonth } from "@/lib/log";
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

interface Shared {
  /** the newest of them, with their pauses and their ums */
  said: ReadonlyMap<string, Said>;
  /** the newest ninety are here, so what `said` has not got is older than them, and not on its way */
  read: boolean;
  /** which recording of theirs each one is, from nought */
  order: ReadonlyMap<string, number>;
  pool: Pool | undefined;
  now: Date;
  best: string | null;
  /** the bosses they have beaten */
  beaten: ReadonlySet<string>;
  dayOne: string | null;
  landed: string | null;
  onOpen: () => void;
}

const Stretch = memo(function Stretch({ rows, first, ...s }: Shared & { rows: readonly LogRep[]; /** on the screen as the page opens */ first: boolean; /** their month is named over them, or that they are day one's */ under: "month" | "day 1" | null }) {
  const el = useRef<HTMLUListElement>(null);
  const near = useNear(el, first);
  /* Past the newest ninety a recording's pauses and ums have not been read: this stretch's are, as it comes near. */
  const [from, to] = [rows[rows.length - 1].created_at, rows[0].created_at];
  const [older, setOlder] = useState<readonly Said[] | null>(() => heldSaidBetween(from, to));
  const missing = s.read && near && !older && rows.some((r) => !s.said.has(r.id));
  useEffect(() => {
    if (!missing) return;
    let live = true;
    /* it did not come: the record is there with nothing on it, and nothing is made up */
    fetchSaidBetween(from, to).then((got) => { if (live) startTransition(() => setOlder(got)); }, () => {});
    return () => { live = false; };
  }, [missing, from, to]);
  return (
    <ul ref={el} role="list" className="log-stretch">
      {rows.map((r) => (
        <li key={r.id}>
          <Recording r={r} of={near ? (s.said.get(r.id) ?? older?.find((o) => o.id === r.id) ?? null) : null} {...s} />
        </li>
      ))}
    </ul>
  );
});

/** What a row says about one recording. */
function Recording({ r, of, order, pool, now, best, beaten, dayOne, landed, under, onOpen }: Omit<Shared, "said" | "read"> & { r: LogRep; of: Said | null; under: "month" | "day 1" | null }) {
  const title = curly(recordingTopic(r, pool));
  /* the month over it has said the year */
  const dated = under === "month" && new Date(r.created_at).getFullYear() !== now.getFullYear();
  const day = dayWords(r.created_at, now, dated);
  /* one too short to score says so, and is not counted; one that has no number for another reason says that */
  const short = r.scorable === false && r.ethos_index === null;
  const more = short ? "too short to score" : r.ethos_index === null ? "not scored" : null;
  const isFirst = r.id === dayOne;
  const isBest = r.id === best;
  const won = beaten.has(r.id);
  return (
    <LogRow
      href={recordingHref(r.id)}
      id={r.id}
      onOpen={onOpen}
      title={title}
      under={[isFirst && under !== "day 1" ? `Day 1, ${mid(day)}` : day, more].filter(Boolean).join(", ")}
      proud={isBest ? "your best" : null}
      number={r.ethos_index === null ? null : String(r.ethos_index)}
      dayOne={isFirst}
      best={isBest}
      won={won}
      of={won && of ? { ...of, beaten: true } : of}
      no={order.get(r.id)}
      off={short}
      arriving={r.id === landed}
      label={`${title}, ${isFirst ? `Day 1, ${mid(day)}` : day}, ${more ?? `Ethos ${r.ethos_index}`}${won ? ", beaten" : ""}${isBest ? ", your best" : ""}`}
    />
  );
}

/** A month in stretches, cut from its oldest end: a new recording goes on the first of them, and none of the others is drawn again. */
function stretches<T>(rows: readonly T[]): T[][] {
  const head = rows.length % STRETCH;
  return [...(head ? [rows.slice(0, head)] : []), ...Array.from({ length: Math.floor(rows.length / STRETCH) }, (_, i) => rows.slice(head + i * STRETCH, head + (i + 1) * STRETCH))];
}

/** Which month has the bar of the page over it, for the bar to say: the list is long, and it is the same all the way down. */
function useMonth(el: RefObject<HTMLElement | null>, months: readonly LogMonth<LogRep>[], whole: boolean, tell: (name: string | null) => void) {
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
 * Every recording, newest first, a month at a time.
 *
 * A year of them is a lot to draw in one go, and nobody can see more than six. So the first two
 * screens come with the page, and the rest behind it, a moment later: unless somebody is on their
 * way to the middle of it (`deep`), who has to find all of it there.
 */
export function LogList({ list, turn, deep, older, onMonth, ...s }: Omit<Shared, "dayOne"> & { list: Listed<LogRep>; /** what the list begins at: another one is another list */ turn: string; deep: boolean; onMonth: (name: string | null) => void; /** what stands where the free plan's days run out */ older?: ReactNode }) {
  const { rows, first, dayOne } = list;
  const [opened] = useState(turn);
  const [rest, setRest] = useState(false);
  useEffect(() => { const id = window.setTimeout(() => startTransition(() => setRest(true)), LINE_UP_MS); return () => window.clearTimeout(id); }, []);
  const drawnFor = useDeferredValue(turn, "");
  const whole = rows.length <= AT_ONCE || (deep && turn === opened) || (rest && drawnFor === turn);
  const months = useMemo(() => byMonth(rows, s.now).map((m) => ({ ...m, parts: stretches(m.rows) })), [rows, s.now]);
  const alone = useMemo(() => (first ? [first] : null), [first]);
  const shared = { ...s, dayOne };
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
            return <Stretch key={part[part.length - 1].id} rows={part} first={near} under={named ? "month" : null} {...shared} />;
          })}
        </div>
      )))}
      {/* the first thing they ever said, which everybody can open whatever they pay, before the ones that are held back */}
      {alone && whole ? <div className="log-part"><h3 className="log-month">Day 1</h3><Stretch rows={alone} first={months.length === 0} under="day 1" {...shared} /></div> : null}
      {whole ? older : null}
    </div>
  );
}
