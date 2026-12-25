"use client";

import { useRef, useState, type CSSProperties } from "react";
import type { Give } from "@/lib/paywall-gives";

/**
 * What Premium opens, as a crate of records: a sleeve for each thing it gives, stood up one
 * behind the other with its name on its top edge, and the crate's front board before them
 * with "Ethos Premium" painted on it, which is the subscription's own title (App Review
 * 3.1.2). It is the first thing on the page that asks for money, and what somebody would be
 * paying for (lib/paywall-gives.ts).
 *
 * They come up out of it one after another as the sheet comes to rest, once. Each is pressed
 * as you would flick through a crate: it comes up a little under the thumb, and then the
 * others close up behind and before it, and it has the room to say the rest of itself. So
 * what is not on the page is one press away, and nothing here is dead.
 *
 * How tall it is is the page's to say (app/globals.css `.crate`): the board and the sleeves
 * share out what they are given.
 */

/** Paper, by what it is and never by where it stands, so one that is moved to the front is still itself. */
const PAPER: Record<Give["id"], [face: string, edge: string, inside: string]> = {
  scored: ["#f6e9da", "#fffaf3", "#d9c4ab"],
  games: ["#cfe0ff", "#eef4ff", "#a9c1ee"],
  log: ["#ffd9e6", "#fff1f6", "#efb2c7"],
  skills: ["#ffe39a", "#fff4d2", "#e9c566"],
  boss: ["#ffd0ae", "#ffeadb", "#eba877"],
  video: ["#dcd3ff", "#f1edff", "#b8a8f2"],
};
/** Nobody puts them back straight: how far to one side each stands, and how much of its record is out of it. */
const LEANS = [4, -5, 3, -2];
const SHOWS = [11, 6, 8, 6];
/** Behind it is a name as long as a sleeve is wide. */
const SHOWS_LEAST = 3;

export function Crate({ rows, title, id }: { rows: readonly Give[]; /** what is painted on the board */ title: string; id: string }) {
  const [open, setOpen] = useState<number | null>(null);
  const list = useRef<HTMLUListElement>(null);
  /* what it says has been on it all along, under the edge of the one before it: it comes up by as much as that is tall */
  const press = (i: number) => {
    const says = list.current?.children[i]?.querySelector("small")?.offsetHeight;
    if (says) list.current?.style.setProperty("--says", `${says}px`);
    setOpen((o) => (o === i ? null : i));
  };
  return (
    <div className="crate" data-look="paywall-crate" data-open={open === null ? undefined : ""} style={{ "--n": rows.length } as CSSProperties}>
      <ul ref={list} data-look="paywall-benefits">
        {rows.map((g, i) => {
          const [face, edge, inside] = PAPER[g.id];
          return (
            <li key={g.id} data-give={g.id} data-open={open === i ? "" : undefined} style={{ "--i": i, "--past": open !== null && i > open ? 1 : 0, "--lean": `${LEANS[i % LEANS.length]}px`, "--shows": `${rows[i - 1]?.count ? SHOWS_LEAST : SHOWS[i % SHOWS.length]}px`, "--paper": face, "--paper-edge": edge, "--paper-in": inside } as CSSProperties}>
              <button type="button" data-press="row" data-press-ok="a sleeve: it comes up out of the crate" aria-expanded={open === i} className="sleeve" onClick={() => press(i)}>
                <i aria-hidden="true" className="sleeve-disc" />
                <span className="sleeve-face">
                  <span className="sleeve-name"><b>{g.name}</b>{g.count ? <b>, {g.count}</b> : null}</span>
                  <small aria-hidden={open === i ? undefined : "true"}>{g.more}</small>
                </span>
              </button>
            </li>
          );
        })}
      </ul>
      <h3 id={id} className="crate-front"><i aria-hidden="true" /><span>{title}</span><i aria-hidden="true" /></h3>
    </div>
  );
}
