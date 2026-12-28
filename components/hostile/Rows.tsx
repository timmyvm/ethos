"use client";

/**
 * What he was watching, on the page of the verdict: three rows, each with its number, and under each,
 * for whoever opens it, what he heard in their own words and a key that plays it. And the way to their
 * opening, which is a recording like any other: in the Log, with its score on its own page.
 */

import { useEffect, useId, useRef, useState, type ReactNode } from "react";
import { HearIt, useRecording } from "@/components/press/Player";
import { KeyRow, LinkRow } from "@/components/settings/Rows";
import { Disclosure } from "@/components/ui/Disclosure";
import { Skeleton } from "@/components/ui/Skeleton";
import type { Bank, Turn } from "@/lib/hostile-held";
import { noteMoment, openingLine, turnPlace, type Note } from "@/lib/hostile-view";

/** It scrolls if it has to, and has a rule wherever something of it is out of sight. */
export function Scrolls({ children }: { children: ReactNode }) {
  const el = useRef<HTMLDivElement>(null);
  const [out, setOut] = useState({ over: false, under: false });
  useEffect(() => {
    const box = el.current;
    if (!box) return;
    const look = () => {
      const now = { over: box.scrollTop > 1, under: box.scrollHeight - box.scrollTop - box.clientHeight > 1 };
      setOut((was) => (was.over === now.over && was.under === now.under ? was : now));
    };
    const watch = new ResizeObserver(look);
    for (const child of [box, ...box.children]) watch.observe(child);
    box.addEventListener("scroll", look, { passive: true });
    /* what has only just come is still on its way up, and reaches further down than it will */
    box.addEventListener("animationend", look);
    box.addEventListener("transitionend", look);
    return () => { watch.disconnect(); for (const e of ["scroll", "animationend", "transitionend"]) box.removeEventListener(e, look); };
  }, []);
  return <div ref={el} className="flow-stands-words" data-over={out.over ? "" : undefined} data-under={out.under ? "" : undefined}>{children}</div>;
}

export function Rows({ notes, said }: { notes: readonly Note[]; said: readonly Turn[] }) {
  const [open, setOpen] = useState<Note["key"] | null>(null);
  return <div className="hq-rows">{notes.map((n) => <One key={n.key} note={n} source={n.where ? said[n.where.turn] : null} open={open === n.key} onOpen={() => setOpen((was) => (was === n.key ? null : n.key))} />)}</div>;
}

/** One of them: its name and its number, and under it, for whoever wants it, what he heard. */
function One({ note, source, open, onOpen }: { note: Note; source: Turn | null; open: boolean; onOpen: () => void }) {
  const id = useId();
  return (
    <section data-note={note.key}>
      <button type="button" className="go-row hq-note" aria-expanded={open} aria-controls={id} onClick={onOpen}>
        <span className="go-words"><span data-row-name="">{note.name}</span></span>
        <b className="hq-score">{note.score}<span className="sr-only"> out of 100</span></b>
        <Disclosure open={open} />
      </button>
      <div id={id} className="folds" data-open={open ? "" : undefined} inert={!open}>
        <div>
          <p className="hq-heard">{note.heard}</p>
          {note.where && source ? <Hear where={note.where} source={source} /> : null}
        </div>
      </div>
    </section>
  );
}

/** Those words of theirs, to hear, and which of the three recordings they are in. */
function Hear({ where, source }: { where: NonNullable<Note["where"]>; source: Turn }) {
  const m = noteMoment(where, source.seconds);
  const sound = useRecording(source.url, m.until - m.from, { from: m.from, until: m.until });
  return <p className="hq-hear"><HearIt sound={sound} label={m.label} /><span>in {turnPlace(where.turn)}</span></p>;
}

/** The opening went to the Log as it was said, two questions ago, and has a page of its own there. */
export function Opening({ bank, onAgain }: { bank: Bank | null; onAgain: () => void }) {
  if (!bank) return null;
  if (bank.state === "lost" || bank.state === "sending") return <KeyRow label="Your opening didn’t save" note="It’s still on this screen." action="Send it again" name="Send your opening to your Log again" busy={bank.state === "sending"} onClick={onAgain} />;
  if (bank.state === "going") return <div className="go-row"><span className="go-words"><span>Your opening</span><small><Skeleton type="" lines={["7.5rem"]} /></small></span></div>;
  const { take } = bank.stored ?? {};
  if (!take?.repId) return null;
  return <LinkRow href={`/rep/${take.repId}`} label="Your opening" note={openingLine(take.metrics.durationS, take.ethosIndex)} />;
}
