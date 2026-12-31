"use client";

import { useEffect, useLayoutEffect, useRef, useState } from "react";
import { Chevron } from "@/components/press/icons";
import { Key, KeyLink } from "@/components/press/Key";
import { SheetPage } from "@/components/ui/SheetPage";
import { Skeleton } from "@/components/ui/Skeleton";
import { resting } from "@/lib/account-gate";
import { earnedLine, type Achievement } from "@/lib/achievements";
import { withFrom } from "@/lib/back-from";
import { dayKey } from "@/lib/days";
import { haptic } from "@/lib/haptics";
import { canDeliver, claimBadge, owedBadge, seenBadges } from "@/lib/owed-once";
import { playSound } from "@/lib/sound";
import { practiseLabel } from "@/lib/trait-sheet";
import { earnedFirst, stillToCome, wonOn } from "@/lib/you";
import { EARNED } from "./pictures";

/** letters of a name that are one line under a disc on every phone. One says what it counted and is longer: on the shelf it has a wider place and is one line still, so every date is on one line with the others; in the list of all of them, three to a row, it takes two (app/look/you.css). */
const ONE_LINE = 13;

/**
 * What they have earned, as things: every one of them a mark on an ink disc, on a shelf
 * that goes off the side of the phone, the newest first. After the last of them is the
 * one that is nearest, the same disc with its colour still to come. The heading opens all
 * fourteen (`EarnedSheet`); nothing else they have not got is shown on the page.
 *
 * One this phone has not shown them yet is at the front, and lands when it is in front of
 * them, on its own sound, once (lib/owed-once.ts). A phone that could not sound it or be
 * felt shows it as it is, and it stays owed.
 *
 * In the visit in which the support line came up for what they said (lib/account-gate.ts
 * `resting`) nothing is cheered: what that recording won is not on the shelf, nothing lands,
 * and it stays owed for another day. Behind the heading all of them are there as ever, so the
 * heading says no count that the shelf does not have.
 */
export function Earned({ all, onOpen, onAll }: { all: readonly Achievement[]; onOpen: (a: Achievement) => void; onAll: () => void }) {
  const [quiet] = useState(resting);
  const [seen] = useState(seenBadges);
  const kept = quiet ? all.filter((a) => a.won && isNew(a.won.at, a.id, seen)) : [];
  const ids = all.filter((a) => a.earned && !kept.includes(a)).map((a) => a.id);
  const key = ids.join();
  const fresh = seen && !quiet ? (ids.find((id) => !seen.includes(id)) ?? null) : null;
  const [here, setHere] = useState<"waits" | "lands" | "is">(() => (fresh && canDeliver() ? "waits" : "is"));
  const mark = useRef<HTMLUListElement>(null);
  useEffect(() => { owedBadge(ids); /* the set is the key */ /* eslint-disable-next-line react-hooks/exhaustive-deps */ }, [key]);
  useEffect(() => {
    if (!fresh || here !== "waits" || !mark.current) return;
    const watch = new IntersectionObserver((e) => {
      if (!e.some((x) => x.isIntersecting)) return;
      watch.disconnect();
      if (!claimBadge(fresh, ids)) return setHere("is");
      playSound("ding");
      haptic("ding");
      setHere("lands");
    }, { threshold: 0.6 });
    watch.observe(mark.current);
    return () => watch.disconnect();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [fresh, key, here]);

  const have = earnedFirst(all, fresh).filter((a) => !kept.includes(a));
  const [next] = stillToCome(all);
  return (
    <section aria-labelledby="earned" className="mt-8" data-look="you-earned">
      <h2 id="earned" className="section-head">
        <button type="button" className="go-row" aria-haspopup="dialog" data-look="you-all" aria-label={kept.length ? "Earned" : `Earned, ${have.length} of ${all.length}`} onClick={onAll}><span className="min-w-0 flex-1">Earned{kept.length ? null : <span className="section-head-count">{have.length} of {all.length}</span>}</span><Chevron className="flex-none" /></button>
      </h2>
      {/* it goes along under a thumb, so the tabs stay where they are (components/TabSwipe.tsx) */}
      <ul ref={mark} role="list" className="you-shelf" data-no-swipe="">
        {have.map((a) => <Won key={a.id} a={a} onOpen={onOpen} here={a.id === fresh ? here : "is"} />)}
        {next ? <Next a={next} onOpen={onOpen} /> : null}
      </ul>
    </section>
  );
}

/** Whether one may be what a recording of this visit won: today's, or one this phone has not shown them. */
const isNew = (at: string, id: string, seen: readonly string[] | null) => dayKey(new Date(at)) === dayKey(new Date()) || (seen !== null && !seen.includes(id));

/** One they have: its disc, its name, and the day they got it. */
function Won({ a, here = "is", at = false, onOpen }: { a: Achievement; here?: "waits" | "lands" | "is"; /** the one they were just looking at */ at?: boolean; onOpen: (a: Achievement) => void }) {
  return (
    <li>
      <button type="button" className="you-thing" data-press="row" data-badge={a.id} data-at={at ? "" : undefined} aria-haspopup="dialog" onClick={() => onOpen(a)}>
        <span aria-hidden="true" className={here === "lands" ? "land" : undefined} style={here === "waits" ? { opacity: 0 } : undefined}>{EARNED[a.id]}</span>
        <b data-long={a.name.length > ONE_LINE ? "" : undefined}>{a.name}</b>
        <small><span className="sr-only">Earned </span>{wonOn(a.won!.at)}</small>
      </button>
    </li>
  );
}

/** The nearest one they have not, at the end of the shelf: the same disc with its colour still to come, and its name. What it takes is one press away. */
function Next({ a, onOpen }: { a: Achievement; onOpen: (a: Achievement) => void }) {
  return (
    <li>
      <button type="button" className="you-thing you-not" data-press="row" data-look="you-next" data-badge={a.id} data-not="" aria-haspopup="dialog" aria-label={`${a.name}. Not yet`} onClick={() => onOpen(a)}>
        <span aria-hidden="true">{EARNED[a.id]}</span>
        <b data-long={a.name.length > ONE_LINE ? "" : undefined}>{a.name}</b>
      </button>
    </li>
  );
}

/** One they have not, in the list of all of them: the same disc with its colour still to come, what it takes, and how far they are where that is a count. */
function ToCome({ a, at = false, onOpen }: { a: Achievement; at?: boolean; onOpen: (a: Achievement) => void }) {
  return (
    <button type="button" className="go-row you-next" data-look="you-next" data-badge={a.id} data-not="" data-at={at ? "" : undefined} aria-haspopup="dialog" onClick={() => onOpen(a)}>
      <span className="you-next-art you-not" aria-hidden="true">{EARNED[a.id]}</span>
      <span className="min-w-0 flex-1">{a.name}<span className="sr-only">. Not yet. </span><small>{a.rule}</small></span>
      {a.far ? <span className="aside">{a.far}</span> : null}
    </button>
  );
}

/** Its place while it is worked out: the first time a phone has more than ninety recordings to go through (./useCounted.ts). Where it could not be, it stays so, and the line under his tail says that something did not load. */
export function EarnedComing() {
  return (
    <section aria-labelledby="earned" className="mt-8" data-look="you-earned-coming">
      <h2 id="earned" className="section-head">Earned</h2>
      <ul role="list" aria-hidden="true" className="you-shelf">
        {[76, 64, 88].map((w) => <li key={w}><span className="you-thing"><span><Skeleton shape="disc" className="size-full" /></span><b><Skeleton type="" lines={[w]} /></b><small><Skeleton type="" lines={[40]} /></small></span></li>)}
      </ul>
    </section>
  );
}

/**
 * All fourteen, or one of them: one sheet that turns from the one to the other. The ones
 * they have come first, the newest at the front, and then the ones still to come, the
 * nearest at the top. One they have says when it was won and on what, and its key plays
 * the recording that did it, as long as that is still there. One they have not says what
 * it takes and how near they are, and its key is the way to it.
 */
export function EarnedSheet({ all, one, here, wayTo, onOne, onAll, onClose }: {
  all: readonly Achievement[];
  /** which one, or null for all of them */
  one: string | null;
  /** whether a recording is still there to hear */
  here: (rep: string) => boolean;
  wayTo: (a: Achievement) => string;
  onOne: (a: Achievement) => void;
  onAll: () => void;
  onClose: () => void;
}) {
  const of = all.find((a) => a.id === one);
  /** it opened on all of them, so there is somewhere to go back to */
  const [whole] = useState(one === null);
  /** the one they were just looking at, so all of them open where it is */
  const last = useRef<string | null>(null);
  if (of) last.current = of.id;
  if (!of) return <SheetPage id="all" look="all-earned" label="Everything there is to earn" title={<>Earned<span className="sr-only">, </span><span className="section-head-count">{all.filter((a) => a.earned).length} of {all.length}</span></>} say="Everything there is to earn" onClose={onClose}><All all={all} at={last.current} onOne={onOne} /></SheetPage>;
  const back = whole ? <Key tone="quiet" onClick={onAll}>All {all.length}</Key> : null;
  const heard = of.won && here(of.won.rep) ? <KeyLink href={withFrom(`/rep/${of.won.rep}`, "you")}>Hear that one</KeyLink> : null;
  const way = of.won ? heard : <KeyLink href={wayTo(of)}>{practiseLabel(of.skill)}</KeyLink>;
  return (
    <SheetPage id={of.id} look="earned-sheet" label={of.name} title={of.name} say={of.name} onClose={onClose} foot={way || back ? <>{way}{back}</> : undefined}>
      {/* it lands, as something that is theirs; but not in a visit in which nothing is cheered */}
      <span className={`you-close-up ${!of.earned ? "you-not" : resting() ? "" : "land"}`} aria-hidden="true">{EARNED[of.id]}</span>
      <p className="text-lead text-balance">{of.won ? `${earnedLine(of.id, of.won)}.` : `${of.requirement}.`}</p>
      {of.won ? null : of.sofar ? <p className="mt-1 text-body text-ink-2">{of.sofar}.</p> : null}
    </SheetPage>
  );
}

function All({ all, at, onOne }: { all: readonly Achievement[]; at: string | null; onOne: (a: Achievement) => void }) {
  const box = useRef<HTMLDivElement>(null);
  useLayoutEffect(() => { box.current?.querySelector("[data-at]")?.scrollIntoView({ block: "nearest" }); }, []);
  const [have, rest] = [earnedFirst(all), stillToCome(all)];
  return (
    <div ref={box}>
      {have.length ? <ul role="list" className="you-grid">{have.map((a) => <Won key={a.id} a={a} at={a.id === at} onOpen={onOne} />)}</ul> : null}
      {rest.length ? (
        <section aria-labelledby="to-come" className={have.length ? "mt-8" : "mt-2"}>
          <h3 id="to-come" className="section-head">Still to come</h3>
          <div className="mt-1.5">{rest.map((a) => <ToCome key={a.id} a={a} at={a.id === at} onOpen={onOne} />)}</div>
        </section>
      ) : null}
    </div>
  );
}
