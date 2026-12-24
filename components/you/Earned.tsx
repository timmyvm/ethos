"use client";

import Link from "next/link";
import { useEffect, useLayoutEffect, useRef, useState, type CSSProperties } from "react";
import { Chevron } from "@/components/press/icons";
import { Key, KeyLink } from "@/components/press/Key";
import { Line, SLOTS } from "@/components/press/Line";
import { LinkRow } from "@/components/settings/Rows";
import { ErrorLine } from "@/components/ui/ErrorState";
import { SheetPage } from "@/components/ui/SheetPage";
import { Skeleton } from "@/components/ui/Skeleton";
import { earnedLine, type Achievement } from "@/lib/achievements";
import { withFrom } from "@/lib/back-from";
import { haptic } from "@/lib/haptics";
import { canDeliver, claimBadge, owedBadge, seenBadges } from "@/lib/owed-once";
import { playSound } from "@/lib/sound";
import { practiseLabel } from "@/lib/trait-sheet";
import { earnedFirst, nearest } from "@/lib/you";
import { EARNED, EDGE } from "./pictures";

/** Its own ink on the left edge, not its box. */
const edge = (id: string, more?: CSSProperties) => ({ "--ink-at": EDGE[id], ...more }) as CSSProperties;

/**
 * What they have earned, side by side as things on a shelf, and under it the one
 * that is nearest, with what it takes and how near they are. The heading opens all
 * fourteen (`AllEarned`); nothing else they have not got is shown on the page itself.
 *
 * One this phone has not shown them yet is at the front, and lands when it is in
 * front of them, on its own sound, once (lib/owed-once.ts). A phone that could not
 * sound it or be felt shows it as it is, and it stays owed.
 */
export function Earned({ all, wayTo, onOpen, onAll }: { all: readonly Achievement[]; /** the recording that is the way to one */ wayTo: (a: Achievement) => string; onOpen: (a: Achievement) => void; onAll: () => void }) {
  const ids = all.filter((a) => a.earned).map((a) => a.id);
  const key = ids.join();
  const [seen] = useState(seenBadges);
  const fresh = seen ? (ids.find((id) => !seen.includes(id)) ?? null) : null;
  const [here, setHere] = useState<"waits" | "lands" | "is">(() => (fresh && canDeliver() ? "waits" : "is"));
  const mark = useRef<HTMLSpanElement>(null);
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

  const have = earnedFirst(all, fresh);
  const next = nearest(all);
  return (
    <section aria-labelledby="earned" className="mt-8" data-look="you-earned">
      <h2 id="earned" className="section-head">
        <button type="button" className="go-row" aria-haspopup="dialog" data-look="you-all" aria-label={`Earned, ${have.length} of ${all.length}`} onClick={onAll}><span className="min-w-0 flex-1">Earned<span className="section-head-count">{have.length} of {all.length}</span></span><Chevron className="flex-none" /></button>
      </h2>
      <ul role="list" className="you-shelf">
        {have.map((a) => (
          <li key={a.id}>
            <button type="button" className="you-thing" data-press="" data-badge={a.id} aria-haspopup="dialog" onClick={() => onOpen(a)}>
              <span ref={a.id === fresh ? mark : undefined} aria-hidden="true" className={a.id === fresh && here === "lands" ? "land" : undefined} style={edge(a.id, a.id === fresh && here === "waits" ? { opacity: 0 } : undefined)}>{EARNED[a.id]}</span>
              <small>{a.name}</small>
            </button>
          </li>
        ))}
      </ul>
      {next ? (
        <Link href={wayTo(next)} prefetch={false} className="go-row you-next" data-look="you-nearest" data-badge={next.id} aria-label={`Nearest: ${next.name}. ${next.requirement}${next.sofar ? `. ${next.sofar}` : ""}`}>
          <span className="you-next-art you-not" aria-hidden="true" style={edge(next.id)}>{EARNED[next.id]}</span>
          <span className="min-w-0 flex-1">{next.name}<small className="text-pretty">{next.requirement}{next.sofar ? <>. <span className="inline-block">{next.sofar}</span></> : null}</small></span>
          <Chevron className="flex-none" />
        </Link>
      ) : null}
    </section>
  );
}

/** Its place while it is worked out, and where it says so if it could not be: the first time a phone has more than ninety recordings to go through (./useCounted.ts). */
export function EarnedComing({ failed, onRetry }: { failed: boolean; onRetry: () => void }) {
  return (
    <section aria-labelledby="earned" className="mt-8" aria-busy={failed ? undefined : true} data-look="you-earned-coming">
      <h2 id="earned" className="section-head">Earned</h2>
      {failed ? <ErrorLine className="mt-1" onRetry={onRetry}>What you’ve earned didn’t load. It’s safe.</ErrorLine> : (
        <ul role="list" aria-hidden="true" className="you-shelf">
          {["w-14", "w-16", "w-12", "w-[60px]"].map((w) => <li key={w}><span className="you-thing"><span><Skeleton rounded="rounded-full" className="size-full" /></span><small><Skeleton className={`h-3.5 ${w}`} /></small></span></li>)}
        </ul>
      )}
    </section>
  );
}

/**
 * All fourteen, or one of them: one sheet that turns from the one to the other. Each
 * keeps its place, the easiest first. One they have says when it was won and on what,
 * and plays the recording that did it, as long as that is still there. One they have
 * not is in grey, with what it takes, how near they are, and the way to it.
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
  /** the one they were just looking at, so all of them open where it is */
  const last = useRef<string | null>(null);
  if (of) last.current = of.id;
  if (!of) return <SheetPage id="all" look="all-earned" label="Everything there is to earn" title={<>Earned<span className="sr-only">, </span><span className="section-head-count">{all.filter((a) => a.earned).length} of {all.length}</span></>} say="Everything there is to earn" onClose={onClose}><All all={all} at={last.current} onOne={onOne} /></SheetPage>;
  const back = <Key tone="quiet" onClick={onAll}>See all {all.length}</Key>;
  return (
    <SheetPage id={of.id} look="earned-sheet" label={of.name} title={of.name} say={of.name} onClose={onClose} foot={of.earned ? back : <><KeyLink href={wayTo(of)}>{practiseLabel(of.skill)}</KeyLink>{back}</>}>
      <span className={`you-close-up ${of.earned ? "land" : "you-not"}`} aria-hidden="true">{EARNED[of.id]}</span>
      {of.won ? (
        <>
          <p className="text-lead text-balance">{earnedLine(of.id, of.won)}</p>
          <p className="mt-1 text-body text-ink-2">{of.requirement}</p>
          {here(of.won.rep) ? <div className="mt-3"><LinkRow href={withFrom(`/rep/${of.won.rep}`, "you")} label="Hear that one" look="earned-hear" /></div> : null}
        </>
      ) : (
        <>
          <p className="text-lead text-balance">{of.requirement}</p>
          {of.sofar ? <><Line height={26} dot={3.5} to={Math.max(1, Math.min(SLOTS - 1, Math.floor(of.progress * SLOTS)))} className="mt-4" /><p className="mt-1.5 text-body text-ink-2">{of.sofar}</p></> : null}
        </>
      )}
    </SheetPage>
  );
}

const shortDay = (iso: string) => new Date(iso).toLocaleDateString(undefined, { day: "numeric", month: "short" });

function All({ all, at, onOne }: { all: readonly Achievement[]; at: string | null; onOne: (a: Achievement) => void }) {
  const was = useRef<HTMLLIElement>(null);
  useLayoutEffect(() => { was.current?.scrollIntoView({ block: "nearest" }); }, []);
  return (
    <ul role="list" className="you-all">
      {all.map((a) => (
        <li key={a.id} ref={a.id === at ? was : undefined}>
          <button type="button" className="you-thing" data-press="" data-badge={a.id} data-not={a.earned ? undefined : ""} onClick={() => onOne(a)}>
            <span aria-hidden="true" className={a.earned ? undefined : "you-not"} style={edge(a.id)}>{EARNED[a.id]}</span>
            <small>{a.name}<span className="you-thing-line"><span className="sr-only">{a.won ? "Earned " : "Not yet. "}</span>{a.won ? shortDay(a.won.at) : a.requirement}</span></small>
          </button>
        </li>
      ))}
    </ul>
  );
}
