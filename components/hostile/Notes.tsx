"use client";

/**
 * His notes. The one thing to do next time is the title, because three would be none, and
 * under it is what he makes of all of it. Then the three things he was watching, each with its
 * number; and under each, for whoever opens it, what he heard in their own words and a key
 * that plays it.
 *
 * All of it is a model's read, so it says so once, with the way to say it is wrong. The opening
 * is a recording like any other, in the Log, and its number is on its own page.
 */

import { useEffect, useId, useRef, useState, type ReactNode } from "react";
import { AiReport } from "@/components/AiReport";
import { FlowBar } from "@/components/press/Flow";
import { HearIt, useRecording } from "@/components/press/Player";
import { KeyRow, LinkRow } from "@/components/settings/Rows";
import { Disclosure } from "@/components/ui/Disclosure";
import { Skeleton } from "@/components/ui/Skeleton";
import { StandsOn } from "@/components/ui/StandsOn";
import type { HostileVerdict } from "@/lib/hostile";
import type { Bank, Turn } from "@/lib/hostile-held";
import { nextTime, noteMoment, notesOf, openingLine, turnPlace, type Note } from "@/lib/hostile-view";
import { curly } from "@/lib/typeset";
import { setOn, usePaper } from "./use-set";

export function Notes({ verdict, said, bank, onBankAgain, onLeave, leaveLabel, foot }: { verdict: HostileVerdict; said: readonly Turn[]; bank: Bank | null; onBankAgain: () => void; onLeave: () => void; leaveLabel: string; foot: ReactNode }) {
  const head = useRef<HTMLHeadingElement>(null);
  useEffect(() => { head.current?.focus({ preventScroll: true }); }, []);
  const words = bank?.stored?.take.words ?? null;
  const notes = notesOf(verdict, said.map((s, i) => (i === 0 ? { ...s, words } : s)));
  const [open, setOpen] = useState<Note["key"] | null>(null);
  /* as much as he may say is a third of the page at 27, so a long one is set smaller */
  const next = nextTime(notes), paper = usePaper(head);
  const set = paper ? setOn(paper, next, { w: paper.w, h: paper.tall < 700 ? 90 : 135, most: paper.tall < 700 ? 22 : 27, least: 19, leading: 1.24 }) : null;
  return (
    <>
      <FlowBar onClose={onLeave} label={leaveLabel} />
      <div data-notes="" className="flow-stands">
        <Scrolls>
          <h1 ref={head} tabIndex={-1} className="hq-title outline-none!" style={{ fontSize: set?.size }}>{next}</h1>
          <p className="hq-under">{curly(verdict.coachLine)}</p>
          <div className="hq-rows">{notes.map((n) => <One key={n.key} note={n} source={n.where ? said[n.where.turn] : null} open={open === n.key} onOpen={() => setOpen((was) => (was === n.key ? null : n.key))} />)}</div>
          <p className="hq-whose">AI-generated feedback. <AiReport where="Hostile Q&A, his notes" id={bank?.stored?.take.repId ?? null} /></p>
          <Opening bank={bank} onAgain={onBankAgain} />
        </Scrolls>
        <StandsOn pose="leaning">{foot}</StandsOn>
      </div>
    </>
  );
}

/** What is over him. It scrolls if it has to, and has a rule wherever something of it is out of sight. */
function Scrolls({ children }: { children: ReactNode }) {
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
    return () => { watch.disconnect(); box.removeEventListener("scroll", look); };
  }, []);
  return <div ref={el} className="flow-stands-words" data-over={out.over ? "" : undefined} data-under={out.under ? "" : undefined}>{children}</div>;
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
function Opening({ bank, onAgain }: { bank: Bank | null; onAgain: () => void }) {
  if (!bank) return null;
  if (bank.state === "lost" || bank.state === "sending") return <KeyRow label="Your opening didn’t save" note="It’s still on this screen." action="Send it again" name="Send your opening to your Log again" busy={bank.state === "sending"} onClick={onAgain} />;
  if (bank.state === "going") return <div className="go-row"><span className="go-words"><span>Your opening</span><small><Skeleton type="" lines={["7.5rem"]} /></small></span></div>;
  const { take } = bank.stored ?? {};
  if (!take?.repId) return null;
  return <LinkRow href={`/rep/${take.repId}`} label="Your opening" note={openingLine(take.metrics.durationS)} />;
}
