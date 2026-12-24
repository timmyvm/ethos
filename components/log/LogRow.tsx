"use client";

import Link from "next/link";
import { Coming } from "@/components/press/Coming";
import { useSecondTap } from "@/components/press/second-tap";
import { useRouter } from "next/navigation";
import { memo, useCallback, useEffect } from "react";
import { Groove, sameGroove, type GrooveProps } from "@/components/record/Groove";
import { whenIdle } from "@/lib/first-draw";

interface LogRowProps {
  /** the stored recording it opens */
  href: string;
  /** what they talked about; on the Games side, how the round went */
  title: string;
  /** the day, in words */
  day: string;
  /** one more thing worth knowing about it, after the day: "too short to score", "level 2" */
  more?: string | null;
  /** its Ethos number, or null where it has none */
  index: number | null;
  /** the first of them all */
  dayOne?: boolean;
  /** the best there has been, and it says so */
  best?: boolean;
  /** the best of these, where the heading over them has said it already */
  top?: boolean;
  /** a round that counted towards the next level */
  counted?: boolean;
  /** a boss they beat: its groove is gold, and it says so */
  beaten?: boolean;
  /** its groove, null until it has been read, and which recording of theirs it is */
  of: GrooveProps["of"];
  no?: number;
  /** too short to be on the record */
  off?: boolean;
  /** all of it in one line, for somebody who cannot see it */
  label: string;
  /** it has just landed: its groove is cut as they watch */
  arriving?: boolean;
  /** they asked to be brought to it */
  found?: boolean;
  id: string;
  onOpen?: () => void;
}

/** The day after "Day 1,": in the middle of a sentence, a "today" has no capital. */
export const mid = (day: string) => day.replace(/^(Today|Yesterday)\b/, (d) => d.toLowerCase());

/**
 * One recording, in a list of them: its own groove, what they talked about, the
 * day, and its number. It takes you to it, so it is flat, straight on the ground,
 * and dips in colour under a finger, and the record in it gives a little. Every
 * row is one height, so a list of any length is laid out before it is drawn. Its
 * page is asked for as a finger lands on it (`useOpening`) and never because it
 * was scrolled past: a flick down a year of them was four hundred requests.
 */
export const LogRow = memo(function LogRow({ href, title, day, more, index, dayOne = false, best = false, top = false, counted = false, beaten = false, of, no, off = false, label, arriving = false, found = false, id, onOpen }: LogRowProps) {
  const second = useSecondTap();
  return (
    <Link href={href} prefetch={false} onClick={(e) => { if (second(e)) e.preventDefault(); else onOpen?.(); }} aria-label={label} data-press="row" data-rep={id} data-best={best || undefined} data-day-one={dayOne || undefined} data-arriving={arriving || undefined} data-found={found || undefined} className="go-row log-row">
      <Groove of={beaten && of && of !== "waiting" ? { ...of, beaten } : of} no={no} off={off} best={best || top} tick={counted} first={dayOne} arriving={arriving} />
      <span className="min-w-0 flex-1">
        <span className="log-title">{title}</span>
        <small>
          {dayOne ? <><b>Day 1, </b>{mid(day)}</> : day}
          {more ? `, ${more}` : null}
          {beaten ? <>, <b className="text-gold-ink">beaten</b></> : null}
          {best ? <>, <b className="text-gold-ink">your best</b></> : null}
        </small>
      </span>
      {index === null ? null : <span className="log-n">{index}</span>}
      <Coming />
    </Link>
  );
}, (a, b) => sameGroove(a.of, b.of) && (Object.keys({ ...a, ...b }) as (keyof LogRowProps)[]).every((k) => k === "of" || a[k] === b[k]));

/** For whatever holds a list of these: the page a row opens is on its way before the finger is off it, and the first of them brings what they all share. */
export function useOpening(first?: string): (e: { target: EventTarget }) => void {
  const router = useRouter();
  useEffect(() => { if (first) return whenIdle(() => router.prefetch(`/rep/${first}`), 3000); }, [first, router]);
  return useCallback((e) => {
    const row = (e.target as Element).closest?.("a[data-rep]");
    if (row) router.prefetch(row.getAttribute("href")!);
  }, [router]);
}

/** One that is still being read, at the height it will be. */
export const LogRowGhost = ({ wide = "w-3/4" }: { wide?: string }) => (
  <div aria-hidden className="go-row log-row">
    <span className="skeleton log-ghost-disc" />
    <span className="min-w-0 flex-1">
      <span className={`skeleton block h-[17px] rounded-[6px] ${wide}`} />
      <span className="skeleton mt-[9px] block h-[13px] w-20 rounded-[6px]" />
    </span>
    <span className="skeleton block h-[17px] w-9 rounded-[6px]" />
  </div>
);
