"use client";

import { useCallback, useEffect, useRef, useState, type CSSProperties, type ReactNode } from "react";
import { cover } from "@/components/press/art";
import { still } from "@/components/press/still";
import type { Give, GiveId } from "@/lib/paywall-gives";

/**
 * What Premium opens, as a crate of records: a sleeve for each thing it gives, stood up one
 * behind the other with its name on its top edge, and the crate's front board before them
 * with "Ethos Premium" painted on it, which is the subscription's own title (App Review
 * 3.1.2). It is the first thing on the page that asks for money, and what somebody would be
 * paying for (lib/paywall-gives.ts).
 *
 * Each has the thing itself on it, at its left edge, as a sleeve has its cover: a flat picture
 * from the app's own parts (`OPENS`), so what they get is seen before it is read. They leaned
 * each its own way, and four boxes of words that did not line up were the only picture here.
 *
 * They come up out of it one after another as the sheet comes to rest, once, and then the
 * first of them comes up by itself and says the rest of itself: that is how anybody finds
 * out that the others do. Each is pressed as you would flick through a crate: it comes up a
 * little under the thumb, and then the others close up behind and before it, and it has the
 * room, its cover and all. The mark at its right end is the one every row that opens has.
 *
 * How tall it is is the page's to say (app/globals.css `.crate`): the board and the sleeves
 * share out what they are given, and the first of them never moves.
 */

const Pic = ({ children }: { children: ReactNode }) => <svg viewBox="0 0 48 48" fill="none" stroke="currentColor" strokeLinecap="round" strokeLinejoin="round">{children}</svg>;
/** The dial (components/ui/Dial.tsx) at the size of a stamp: so few ticks that each of them is seen. */
const TICKS = 17;
const ticks = (from: number, to: number) => Array.from({ length: to - from }, (_, i) => {
  const a = ((-135 + ((from + i) * 270) / (TICKS - 1)) * Math.PI) / 180, at = (r: number) => `${(24 + r * Math.sin(a)).toFixed(1)} ${(25.4 - r * Math.cos(a)).toFixed(1)}`;
  return `M${at(12.2)}L${at(18.6)}`;
}).join("");
/** A month as the Log has it, from the day of the week it begins on: a dot a day, lit where they talked. It is lit and not gold, because a day in gold was earned, and nothing on this sheet was. */
const BEGINS = 3, QUIET = [4, 11, 12, 20, 27];
const days = (talked: boolean) => Array.from({ length: 31 }, (_, i) => i).filter((i) => QUIET.includes(i) !== talked).map((i) => `M${6 + ((i + BEGINS) % 7) * 6} ${13.6 + Math.floor((i + BEGINS) / 7) * 6}h0`).join("");
/** The four the coach judges, each in a pane of its own: in order, believed, the voice going up and down, and the voice held level. */
const FOUR = ["M4.6 5.6h8.8M4.6 9h6M4.6 12.4h3.2", "M4.9 9.4 7.8 12.2 13.2 6", "M4.4 8.2v1.6M7.5 4.8v8.4M10.6 7v4M13.7 4v10", "M4.4 6.6v4.8M7.5 6.6v4.8M10.6 6.6v4.8M13.7 6.6v4.8"];

/** What each of them opens, as it is in the app. No figure is on any of them, because it would be read as somebody's. */
const OPENS: Record<GiveId, ReactNode> = {
  scored: <Pic><path d={ticks(0, 12)} strokeWidth="2.5" /><path d={ticks(12, TICKS)} stroke="var(--unlit)" strokeWidth="2.5" /></Pic>,
  games: cover.rush,
  log: <Pic><path d="M5.6 6.4h11" strokeWidth="3.6" /><path d={days(true)} strokeWidth="4.7" /><path d={days(false)} stroke="var(--unlit)" strokeWidth="4.7" /></Pic>,
  skills: <Pic>{FOUR.map((d, i) => <g key={d} transform={`translate(${4.5 + (i % 2) * 21} ${4.5 + (i >> 1) * 21})`}><rect width="18" height="18" rx="4.6" fill="var(--booth)" stroke="none" /><path d={d} strokeWidth="2" /></g>)}</Pic>,
  /* his room, with the light in it and his points on the ledge of it: he is never beside a price */
  boss: <Pic><g stroke="none"><circle cx="24" cy="25" r="23" fill="var(--booth-2)" /><circle cx="24" cy="25" r="16" fill="var(--booth-3)" /><circle cx="24" cy="25" r="9" fill="var(--booth-4)" /></g><path d="M8 32V20M16 32V20M24 32V20M40 32V20" strokeWidth="4.7" /><path d="M32 32h0" stroke="var(--unlit)" strokeWidth="4.7" /></Pic>,
  /* somebody in the camera's frame */
  video: <Pic><path d="M7 14V9.5A2.5 2.5 0 0 1 9.5 7H14M34 7h4.5A2.5 2.5 0 0 1 41 9.5V14M41 34v4.5a2.5 2.5 0 0 1-2.5 2.5H34M14 41H9.5A2.5 2.5 0 0 1 7 38.5V34" stroke="var(--unlit)" strokeWidth="2.5" /><g fill="currentColor" stroke="none"><circle cx="24" cy="18.5" r="6" /><path d="M13 36c0-6.5 4.5-9.5 11-9.5S35 29.5 35 36z" /></g></Pic>,
};

/** The last of them has come to rest by then, and somebody has read the title. */
const FIRST_UP_MS = 1100;
/** In a lower crate than this the names of the others have to go while one is open (app/globals.css), so none of them opens by itself. */
const ROOM_PX = 172;

export function Crate({ rows, title, id }: { rows: readonly Give[]; /** what is painted on the board */ title: string; id: string }) {
  const [open, setOpen] = useState<number | null>(null);
  const list = useRef<HTMLUListElement>(null);
  const touched = useRef(false);
  /* what it says has been on it all along, under the edge of the one before it: it comes up by as much as that is tall */
  const up = useCallback((i: number | null) => {
    const says = i === null ? 0 : list.current?.children[i]?.querySelector("small")?.offsetHeight;
    if (says) list.current?.style.setProperty("--says", `${says}px`);
    setOpen(i);
  }, []);
  const press = (i: number) => { touched.current = true; up(open === i ? null : i); };
  useEffect(() => {
    const id = window.setTimeout(() => { if (!touched.current && (list.current?.offsetHeight ?? 0) > ROOM_PX) up(0); }, still() ? 0 : FIRST_UP_MS);
    return () => window.clearTimeout(id);
  }, [up]);
  return (
    <div className="crate" data-look="paywall-crate" data-open={open === null ? undefined : ""} style={{ "--n": rows.length } as CSSProperties}>
      <ul ref={list} data-look="paywall-benefits">
        {rows.map((g, i) => (
          <li key={g.id} data-give={g.id} data-open={open === i ? "" : undefined} style={{ "--i": i, "--past": open !== null && i > open ? 1 : 0 } as CSSProperties}>
            <button type="button" data-press="row" data-press-ok="a sleeve: it comes up out of the crate" aria-expanded={open === i} className="sleeve" onClick={() => press(i)}>
              <span className="sleeve-face">
                <span className="sleeve-art" data-of={g.id} aria-hidden="true">{OPENS[g.id]}</span>
                <span className="sleeve-name" style={g.count ? ({ "--chars": g.name.length + g.count.length + 2 } as CSSProperties) : undefined}><b>{g.name}</b>{g.count ? <b>, {g.count}</b> : null}</span>
                <small aria-hidden={open === i ? undefined : "true"}>{g.more}</small>
                <svg className="sleeve-more" width="17" height="10" viewBox="0 0 18 11" aria-hidden="true" fill="none" stroke="currentColor" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round"><path d="m2 2 7 7 7-7" /></svg>
              </span>
            </button>
          </li>
        ))}
      </ul>
      <h3 id={id} className="crate-front"><span>{title}</span></h3>
    </div>
  );
}
