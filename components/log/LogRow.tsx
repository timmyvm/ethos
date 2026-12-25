"use client";

import Link from "next/link";
import { Coming } from "@/components/press/Coming";
import { useSecondTap } from "@/components/press/second-tap";
import { useRouter } from "next/navigation";
import { memo, useCallback, useEffect, type ReactNode } from "react";
import { unbroken } from "@/components/log/fit";
import { Groove, sameGroove, type GrooveProps } from "@/components/record/Groove";
import { Skeleton } from "@/components/ui/Skeleton";
import { whenIdle } from "@/lib/first-draw";

interface LogRowProps {
  /** the stored recording it opens */
  href: string;
  id: string;
  /** what they talked about */
  title: string;
  /** the day, and in the games how it went before that: words, so that two rows that say the same are the same */
  under: string;
  /** after the day, and in gold: "your best" */
  proud?: string | null;
  /** the number this list is about, as it is written: "662", "1.2s", "4 of 5" */
  number: string | null;
  /** its groove, null until it has been read, and which recording of theirs it is */
  of: GrooveProps["of"];
  no?: number;
  /** the best there has been: its label is gold */
  best?: boolean;
  /** a game they won: its label is ticked */
  won?: boolean;
  /** too short to be on the record */
  off?: boolean;
  /** the first of them all */
  dayOne?: boolean;
  /** it has just landed: its groove is cut as they watch */
  arriving?: boolean;
  /** all of it in one line, for somebody who cannot see it */
  label: string;
  onOpen?: () => void;
}

/** The record beside a recording: 44, and a little less on a narrow phone (app/globals.css). */
const RECORD = "var(--log-record)";

/** The day after "Day 1,": in the middle of a sentence, a "today" has no capital. */
export const mid = (day: string) => day.replace(/^(Today|Yesterday)\b/, (d) => d.toLowerCase());

/**
 * One recording, in a list of them: its own groove, what they talked about, the
 * day, and the number that list is about. It takes you to it, so it is flat, straight
 * on the ground, and dips in colour under a finger, and the record in it gives a
 * little. It is as tall as what it says, and there is as much ground between any two
 * of them. Its page is asked for as a finger lands on it (`useOpening`) and never
 * because it was scrolled past: a flick down a year of them was four hundred requests.
 */
export const LogRow = memo(function LogRow({ href, id, title, under, proud, number, of, no, best = false, won = false, off = false, dayOne = false, arriving = false, label, onOpen }: LogRowProps) {
  const second = useSecondTap();
  return (
    <Link href={href} prefetch={false} onClick={(e) => { if (second(e)) e.preventDefault(); else onOpen?.(); }} aria-label={label} data-press="row" data-rep={id} data-best={best || undefined} data-day-one={dayOne || undefined} data-arriving={arriving || undefined} className="go-row log-row">
      <Groove of={of} no={no} size={RECORD} off={off} best={best} tick={won} arriving={arriving} />
      <span className="log-words">
        <span className="log-title">{unbroken(title)}</span>
        <small>{under}{proud ? <>, <b>{proud}</b></> : null}</small>
      </span>
      {number === null ? null : <span className="log-n">{number}</span>}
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

/** One that is still being read: a plain record, and dots where its words will be. */
export const LogRowGhost = ({ lines }: { /** how long each line of its title will be, and then its day */ lines: readonly (number | string)[] }): ReactNode => (
  <div aria-hidden className="go-row log-row">
    <Skeleton shape="disc" className="flex-none" style={{ width: RECORD, height: RECORD }} />
    <span className="log-words"><Skeleton type="log-title" lines={lines.slice(0, -1)} /><Skeleton type="log-day" lines={lines.slice(-1)} /></span>
    <span className="log-n"><Skeleton type="" lines={[28]} /></span>
  </div>
);
