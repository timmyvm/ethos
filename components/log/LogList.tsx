"use client";

import { memo, startTransition, useCallback, useEffect, useMemo, useRef, useState, type CSSProperties, type ReactNode, type RefObject } from "react";
import { LogRow, mid, useOpening } from "@/components/log/LogRow";
import { still } from "@/components/press/still";
import type { Pool } from "@/content/portfolio";
import { fetchSaidBetween, heldSaidBetween, type RepSpine } from "@/lib/client-data";
import type { Said } from "@/lib/life";
import { byMonth, dayWords, recordingTopic, type Listed, type LogMonth } from "@/lib/log";
import { curly } from "@/lib/typeset";

/** A recording as the list has it: the spine's row, or its whole read where the newest ninety hold it. */
export type LogRep = RepSpine & { round?: unknown };

/** Rows drawn and read together. Off the screen a stretch of them costs nothing (`.log-stretch`), and its grooves are not worked out until it is near. */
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
  found: string | null;
  onOpen: () => void;
}

const Stretch = memo(function Stretch({ rows, first, ...s }: Shared & { rows: readonly LogRep[]; /** on the screen as the page opens */ first: boolean; /** their month is named over them */ dated: boolean }) {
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
    <ul ref={el} role="list" className="log-stretch" style={{ "--n": rows.length } as CSSProperties}>
      {rows.map((r) => (
        <li key={r.id}>
          <Recording r={r} of={near ? (s.said.get(r.id) ?? older?.find((o) => o.id === r.id) ?? null) : null} {...s} />
        </li>
      ))}
    </ul>
  );
});

/** What a row says about one recording. */
function Recording({ r, of, order, pool, now, best, beaten, dayOne, landed, found, dated, onOpen }: Omit<Shared, "said" | "read"> & { r: LogRep; of: Said | null; dated: boolean }) {
  const title = curly(recordingTopic(r, pool));
  const day = dayWords(r.created_at, now);
  /* one too short to score says so, and is not counted; one that has no number for another reason says that */
  const short = r.scorable === false && r.ethos_index === null;
  const more = short ? "too short to score" : r.ethos_index === null ? "not scored" : null;
  const isFirst = r.id === dayOne;
  const isBest = r.id === best;
  const won = beaten.has(r.id);
  return (
    <LogRow
      href={`/rep/${r.id}`}
      id={r.id}
      onOpen={onOpen}
      title={title}
      day={dated && new Date(r.created_at).getFullYear() !== now.getFullYear() ? dayWords(r.created_at, now, true) : day}
      more={more}
      index={r.ethos_index}
      dayOne={isFirst}
      best={isBest}
      beaten={won}
      of={of}
      no={order.get(r.id)}
      off={short}
      arriving={r.id === landed}
      found={r.id === found}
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
function useMonth(el: RefObject<HTMLElement | null>, months: readonly LogMonth<LogRep>[], tell: (name: string | null) => void) {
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
  }, [el, names]);
  useEffect(() => () => say.current(null), []);
}

/** Every recording, newest first, a month at a time. */
export function LogList({ list, waiting, older, onMonth, ...s }: Omit<Shared, "found" | "dayOne"> & { list: Listed<LogRep>; found: string | null; onMonth: (name: string | null) => void; /** what stands before the months: one that is still to be sent */ waiting?: ReactNode; /** what stands where the free plan's days run out */ older?: ReactNode }) {
  const { rows, first, dayOne } = list;
  const months = useMemo(() => byMonth(rows, s.now).map((m) => ({ ...m, parts: stretches(m.rows) })), [rows, s.now]);
  const alone = useMemo(() => (first ? [first] : null), [first]);
  const shared = { ...s, dayOne };
  /* one month needs no name */
  const named = months.length > 1;
  const el = useRef<HTMLDivElement>(null);
  useMonth(el, months, onMonth);
  const opening = useOpening(rows[0]?.id);
  let drawn = 0;
  return (
    <div ref={el} onPointerDown={opening}>
      {waiting}
      {months.map((m) => (
        <div key={m.key} data-month={named ? m.name : undefined}>
          {named ? <h3 className="log-month">{m.name}</h3> : null}
          {m.parts.map((part) => {
            const near = drawn < STRETCH;
            drawn += part.length;
            return <Stretch key={part[part.length - 1].id} rows={part} first={near} dated={named} {...shared} />;
          })}
        </div>
      ))}
      {older}
      {alone ? <Stretch rows={alone} first={months.length === 0} dated={false} {...shared} /> : null}
    </div>
  );
}

/**
 * To one row, wherever it is. A long way is not travelled: the page is put a
 * screen short of it and rides in from there, so nothing is drawn only to be
 * passed. Then the keyboard is on it, and its record lands.
 */
export function useGoTo(): [string | null, (id: string) => void] {
  const [found, setFound] = useState<string | null>(null);
  const go = useCallback((id: string) => {
    const row = document.querySelector<HTMLElement>(`[data-rep="${CSS.escape(id)}"]`);
    if (!row) return;
    const box = row.getBoundingClientRect();
    const tabs = document.querySelector("nav.tabs")?.getBoundingClientRect().height ?? 0;
    const room = window.innerHeight - tabs;
    const y = window.scrollY + box.top + box.height / 2 - room * 0.55;
    const to = Math.max(0, Math.min(y, document.documentElement.scrollHeight - window.innerHeight));
    setFound(null);
    if (still()) window.scrollTo(0, to);
    else {
      const run = window.innerHeight * 1.4;
      if (Math.abs(to - window.scrollY) > run) window.scrollTo(0, to - Math.sign(to - window.scrollY) * run);
      window.scrollTo({ top: to, behavior: "smooth" });
    }
    /* once it has stopped moving */
    let last = -1;
    const settle = () => {
      if (window.scrollY !== last) { last = window.scrollY; window.setTimeout(settle, 90); return; }
      setFound(id);
      row.focus({ preventScroll: true });
    };
    window.setTimeout(settle, 120);
  }, []);
  return [found, go];
}
