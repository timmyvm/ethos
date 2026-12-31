"use client";

import Link from "next/link";
import { art } from "@/components/press/art";
import { Coming } from "@/components/press/Coming";
import { useSecondTap } from "@/components/press/second-tap";
import { useRouter } from "next/navigation";
import { memo, useCallback, useEffect, type ReactNode } from "react";
import { sameGroove, type GrooveProps } from "@/components/record/Groove";
import { Skeleton } from "@/components/ui/Skeleton";
import { whenIdle } from "@/lib/first-draw";

interface LogRowProps {
  /** the stored recording it opens */
  href: string;
  id: string;
  /** what they talked about */
  title: string;
  /** which game it was and how it went, over the day: "Interrupted, held it" */
  went?: string | null;
  /** the day, or in the sheet of its day what it was for: words, so that two rows that say the same are the same */
  under: string;
  /** after the day, and in gold: "your best" */
  proud?: string | null;
  /** the number this list is about, as it is written: "662", "1.2s", "4 of 5" */
  number: string | null;
  /** and where there is no score, the stars it has, in its place */
  stars?: number;
  /** its groove, null until it has been read, and which recording of theirs it is */
  of: GrooveProps["of"];
  no?: number;
  /** a game's: its cover, which the record is half out of (components/press/art.tsx) */
  sleeve?: ReactNode;
  /** the best there has been: its label is gold */
  best?: boolean;
  /** a game they won: it says so under the number, and where there is no sleeve over it, its label is ticked */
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

/** The mark beside a recording: 36, in the row's 44 slot (app/globals.css). */
const RECORD = "36px";
const BARS = [10, 18, 26, 16, 12] as const;

/** A 36px well circle with a five-bar waveform. Best is muted gold; off is quiet ink; a won round has a small ink tick. */
function WaveMark({ of, best = false, won = false, off = false, arriving = false }: { of: GrooveProps["of"]; best?: boolean; won?: boolean; off?: boolean; arriving?: boolean }) {
  const ink = best ? "#d9a400" : off ? "var(--ink-3)" : "var(--ink-2)";
  return (
    <span className="log-mark" data-arriving={arriving ? "" : undefined} data-best={best || undefined} data-off={off || undefined} data-waiting={of === "waiting" || of === null ? "" : undefined} style={{ width: RECORD, height: RECORD }} aria-hidden="true">
      <svg viewBox="0 0 36 36" width="100%" height="100%" fill="none" aria-hidden="true">
        <circle cx="18" cy="18" r="17.25" fill="var(--well)" stroke={best ? "#d9a400" : "var(--edge)"} strokeWidth="1" />
        {of === "waiting" || of === null
          ? BARS.map((_, i) => <circle key={i} cx={8 + i * 5} cy="18" r="1.3" fill="var(--ink-3)" />)
          : BARS.map((h, i) => <rect key={i} x={7.2 + i * 4.6} y={18 - h / 2} width="2.4" height={h} rx="1.2" fill={ink} />)}
        {won ? <path d="M23.2 12.4 25.4 14.6 29.2 10.4" stroke="var(--ink)" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" /> : null}
      </svg>
    </span>
  );
}

/** The day after "Day 1,": in the middle of a sentence, a "today" has no capital. */
export const mid = (day: string) => day.replace(/^(Today|Yesterday)\b/, (d) => d.toLowerCase());

/** "a ten-year-old" stays on one line, and so does "Dunning–Kruger": a browser breaks after a hyphen, and nobody would. The character is there and is nothing to see. */
const unbroken = (words: string) => words.replace(/(\w[-–])(?=\w)/g, "$1\u2060");

/**
 * One recording, in a list of them: its own groove, what they talked about, the
 * day, and the number that list is about. One made in a game is half out of that
 * game's sleeve, and says which it was and how it went. It takes you to it, so it is
 * flat, straight on the ground, and dips in colour under a finger, and the record in it
 * gives a little. It is as tall as what it says, and there is as much ground between any
 * two of them. Its page is asked for as a finger lands on it (`useOpening`) and never
 * because it was scrolled past: a flick down a year of them was four hundred requests.
 */
export const LogRow = memo(function LogRow({ href, id, title, went, under, proud, number, stars = 0, of, no, sleeve, best = false, won = false, off = false, dayOne = false, arriving = false, label, onOpen }: LogRowProps) {
  const second = useSecondTap();
  const record = <WaveMark of={of} best={best} won={won && !sleeve} off={off} arriving={arriving} />;
  return (
    <Link href={href} prefetch={false} onClick={(e) => { if (second(e)) e.preventDefault(); else onOpen?.(); }} aria-label={label} data-press="row" data-rep={id} data-best={best || undefined} data-day-one={dayOne || undefined} data-arriving={arriving || undefined} className="go-row log-row">
      {sleeve ? <span className="log-sleeve">{record}<span className="log-cover">{sleeve}</span></span> : record}
      <span className="log-words">
        <span className="log-title">{unbroken(title)}</span>
        {went ? <small className="log-went">{went}</small> : null}
        {/* a row in the sheet of its day has said the day in the sheet's title: where nothing is left to say under it, there is no line of nothing */}
        {under ? <small>{under}{proud ? <>, <b>{proud}</b></> : null}</small> : proud ? <small><b>{proud.charAt(0).toUpperCase()}{proud.slice(1)}</b></small> : null}
      </span>
      {number === null && stars ? <span className="log-stars">{[1, 2, 3].map((n) => <span key={n}>{n <= stars ? art.star : art.slot}</span>)}</span> : number === null && !(sleeve && won) ? null : <span className="log-n">{number}{sleeve && won ? <small>Won</small> : null}</span>}
      <Coming />
    </Link>
  );
}, (a, b) => sameGroove(a.of, b.of) && (Object.keys({ ...a, ...b }) as (keyof LogRowProps)[]).every((k) => k === "of" || a[k] === b[k]));

export { sameGroove };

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
export const LogRowGhost = ({ lines, sleeve = false }: { /** how long each line of its title will be, and then its day */ lines: readonly (number | string)[]; /** a game's: how it went stands over the day */ sleeve?: boolean }): ReactNode => (
  <div aria-hidden className="go-row log-row">
    {sleeve ? <span className="log-sleeve"><Skeleton shape="disc" style={{ width: RECORD, height: RECORD }} /></span> : <Skeleton shape="disc" className="flex-none" style={{ width: RECORD, height: RECORD }} />}
    <span className="log-words"><Skeleton type="log-title" lines={lines.slice(0, sleeve ? -2 : -1)} /><Skeleton type="log-day" lines={lines.slice(sleeve ? -2 : -1)} /></span>
    <span className="log-n"><Skeleton type="" lines={[28]} /></span>
  </div>
);
