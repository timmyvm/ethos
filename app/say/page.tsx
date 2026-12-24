"use client";

/**
 * Say it better (DECISIONS #507): better ways to say what they said in their own
 * recordings, and the one number that says whether they stuck. It is the number at
 * the top, a mark for each of them, and two short lists: the ones they now say by
 * themselves, each with a key that plays them saying it, and the ones they do not
 * yet. The key is the day's three, out loud.
 *
 * The coach's "say this instead" and what they saved from a word are one list
 * (lib/say.ts mergeSwaps). It costs nothing and is never cut short: every one was
 * earned by talking. One due today does not say its better half: finding it is what
 * today is for.
 */

import Link from "next/link";
import { use, useCallback, useEffect, useRef, useState, type ReactNode } from "react";
import { OnKey } from "@/components/demos/OnKey";
import { Coming } from "@/components/press/Coming";
import { Key, KeyLink } from "@/components/press/Key";
import { Chevron } from "@/components/press/icons";
import { Line } from "@/components/press/Line";
import { Marks, MomentKey, Pair, sounds } from "@/components/say/parts";
import { SwapSheet } from "@/components/say/SwapSheet";
import { useMoments } from "@/components/say/useMoments";
import { ErrorLine, ErrorState } from "@/components/ui/ErrorState";
import { ScreenHeader } from "@/components/ui/ScreenHeader";
import { Skeleton, SkeletonRegion } from "@/components/ui/Skeleton";
import { UndoToast } from "@/components/ui/Toast";
import { readable, readFailure } from "@/lib/load";
import { dayOf, emptyLine, nextDue, nextTestLine, nextTestOn, sayLists, testLabel } from "@/lib/say";
import { beginWith, coachKeys, dropTakenOff, fetchSay, heldSay, removeSwap, restoreSwap, type SayItem, type SayRead } from "@/lib/say-store";
import { countOf, whenBack, whenSaid } from "@/lib/say-view";
import { todayHrefHere } from "@/lib/today-here";
import { curly } from "@/lib/typeset";
import { useOnline } from "@/lib/use-online";
import { useRevalidate } from "@/lib/use-revalidate";
import { useWarm } from "@/lib/use-warm";

/** Where back goes: You, or the stored recording that opened this. */
function backOf(from: string | string[] | undefined) {
  const path = typeof from === "string" ? from : null;
  return path && /^\/rep\/[\w-]{1,64}$/.test(path) ? { href: path, label: "Recording" } : { href: "/you", label: "You" };
}

export default function SayItBetter({ searchParams }: { searchParams: Promise<{ from?: string | string[] }> }) {
  const { from } = use(searchParams);
  const warm = useWarm();
  const [read, setRead] = useState<SayRead | null>(() => (warm ? heldSay() : null));
  const drawn = useRef(read !== null);
  const [failed, setFailed] = useState(false);
  /** The swap whose sheet is up, held until its exit is done. */
  const [open, setOpen] = useState<SayItem | null>(null);
  /** The removal the toast offers to take back: the newest one only. */
  const [undo, setUndo] = useState<SayItem | null>(null);
  /** A removal or an undo that did not land: its row is as it was, and this says so. */
  const [stuck, setStuck] = useState<{ item: SayItem; undo: boolean } | null>(null);
  const [said, setSaid] = useState("");
  const leaving = useRef(new Map<string, Promise<boolean>>());
  const player = useMoments();
  const online = useOnline();
  /**
   * A removal asked for from a swap's sheet, made once the sheet has
   * gone: the row leaves in view and the toast never sits under the
   * scrim. (Changing the list under a sheet as it closed left the
   * sheet's scrim on the page, its fiber gone and its node never taken
   * off, so every tap after it hit nothing.)
   */
  const removeOnClose = useRef<SayItem | null>(null);

  const load = useCallback(async () => {
    setFailed(false);
    const got = await readable(() => fetchSay());
    if (got.ok) {
      drawn.current = true;
      setRead(got.data);
    } else if (!drawn.current) setFailed(true);
  }, []);
  useEffect(() => {
    void load();
  }, [load]);
  useRevalidate(() => void load());

  const today = dayOf(new Date());
  /** One swap shown as off the list, or back on it, on this screen at once. */
  const mark = (key: string, hidden: boolean) =>
    setRead((r) => (r ? { ...r, items: r.items.map((i) => (i.swap.key === key ? { ...i, state: { ...i.state, hidden } } : i)) } : r));

  /** The row after `item` on screen (the one before, at the end; "" for none): where the keyboard goes once it is off. */
  const nextRow = (item: SayItem): string => {
    const rows = read ? (({ nowSay, learning }) => [...nowSay, ...learning].map((v) => v.swap.key))(sayLists(read.items, today)) : [];
    const at = rows.indexOf(item.swap.key);
    return at < 0 ? "" : (rows[at + 1] ?? rows[at - 1] ?? "");
  };

  /** No longer offered back, by any of the ways that ends: it goes for good, once the mark that says it is off is written. */
  const letGo = (item: SayItem | null) => {
    if (item) void leaving.current.get(item.swap.key)?.then((off) => (off ? dropTakenOff(coachKeys(item.swap)) : undefined));
  };
  const offered = useRef<SayItem | null>(null);
  useEffect(() => { offered.current = undo; }, [undo]);
  useEffect(() => {
    const go = () => { letGo(offered.current); setUndo(null); };
    window.addEventListener("pagehide", go);
    return () => { window.removeEventListener("pagehide", go); letGo(offered.current); };
  }, []);

  const remove = async (item: SayItem) => {
    letGo(undo);
    setStuck(null);
    mark(item.swap.key, true);
    setSaid("");
    setUndo(item);
    const gone = removeSwap(item).then(
      () => true,
      () => false
    );
    leaving.current.set(item.swap.key, gone);
    if (await gone) return;
    leaving.current.delete(item.swap.key);
    setUndo((u) => (u?.swap.key === item.swap.key ? null : u));
    mark(item.swap.key, false);
    setStuck({ item, undo: false });
  };

  const putBack = async (item: SayItem) => {
    setUndo(null);
    setStuck(null);
    mark(item.swap.key, false);
    setSaid(`${item.swap.better} is back`);
    const gone = await (leaving.current.get(item.swap.key) ?? Promise.resolve(true));
    leaving.current.delete(item.swap.key);
    if (!gone) return;
    try {
      await restoreSwap(item);
    } catch {
      mark(item.swap.key, true);
      setStuck({ item, undo: true });
      setSaid("");
    }
  };

  const items = read?.items ?? [];
  const lists = sayLists(items, today);
  const empty = read !== null && lists.m === 0;
  const count = countOf(lists);
  const next = nextDue(items, today);
  const talk = <KeyLink href={todayHrefHere()} data-say-talk="">Talk for a minute</KeyLink>;

  return (
    <main className={`say-page px-4 pt-7 ${empty ? "" : "pb-[var(--nav-clear)]"}`} data-empty={empty ? "" : undefined}>
      {player.element}
      <ScreenHeader title="Say it better" back={backOf(from)} />
      <p role="status" className="sr-only">{said}</p>

      {failed || (!online && read === null) ? (
        /* The failure's words are the one rule's (lib/load.ts readFailure): offline is said as offline, and at once, and a server that failed as one. */
        <ErrorState className="mt-2" {...curlyWords(readFailure("Your list"))} onRetry={() => void load()} />
      ) : read === null ? (
        <Bones />
      ) : empty ? (
        <>
          <p className="mt-2 max-w-[31ch] text-balance text-read text-ink-2">The plain phrases you lean on, and what to say instead. {curly(emptyLine(read.had))}</p>
          <Line bars={[]} to={0} height={40} className="mt-6 [@media(max-height:700px)]:hidden" />
          {/* the rest of the page is his */}
          <div data-gap-stage="" className="flex flex-1 flex-col justify-end pt-4"><OnKey pose="asleep" size="min(330px, 86%, 36dvh)">{talk}</OnKey></div>
        </>
      ) : (
        <>
          <section className="log-top say-top" aria-label={`${count.n} ${count.words}`} data-say-count="">
            <p aria-hidden="true">
              <span className={`huge ${count.earned ? "text-good-ink" : ""}`}>{count.n}</span>
              <span className="log-said">{count.words}</span>
            </p>
            <Marks lists={lists} />
          </section>

          <div className="mt-6">
            {lists.due.length > 0 ? (
              <KeyLink href="/say/test" data-say-test="" onClick={() => beginWith(null)}>{testLabel(lists.due.length)}</KeyLink>
            ) : (
              /* Nothing to try today. The one thing that moves the number is to say one in a recording; and where there is nothing left to move, he is on top of it. */
              <div data-say-dry="">
                {next ? <><p className="say-over">{nextTestLine(next, today)}. Until then, say one in a recording.</p>{talk}</> : <OnKey pose="celebrate" size="min(210px, 54%)" className="say-all">{talk}</OnKey>}
              </div>
            )}
          </div>

          {stuck ? (
            <ErrorLine className="mt-4" onRetry={() => void (stuck.undo ? putBack(stuck.item) : remove(stuck.item))}>
              “{curly(stuck.item.swap.better)}” {stuck.undo ? "didn’t come back." : "didn’t come off the list."}
            </ErrorLine>
          ) : null}

          {lists.nowSay.length > 0 ? (
            <Rows title="On your own" look="now">
              {lists.nowSay.map((v) => {
                const last = v.uses[0];
                const on = !!last && sounds(player, last.repId, v.swap.better);
                return (
                  <Row key={v.swap.key} v={v} line={whenSaid(v)} good onOpen={() => setOpen(v)}>
                    {last ? <MomentKey on={on} lost={player.lost.has(last.repId)} gone="No sound" label={`Hear yourself say “${v.swap.better}”`} onClick={() => (on ? player.stop() : player.hear(last.repId, v.swap.better, v.swap.said))}>Hear it</MomentKey> : null}
                  </Row>
                );
              })}
            </Rows>
          ) : null}

          {lists.due.length + lists.learning.length > 0 ? (
            <Rows title="Not yet" look="learning">
              {lists.due.map((v) => <Row key={v.swap.key} v={v} line={whenBack(today, today)} hidden href="/say/test"><Chevron className="flex-none" /></Row>)}
              {lists.learning.map((v) => <Row key={v.swap.key} v={v} line={whenBack(nextTestOn(items, v, today), today)} onOpen={() => setOpen(v)}><Chevron className="flex-none" /></Row>)}
            </Rows>
          ) : null}
        </>
      )}

      {open ? (
        <SwapSheet
          key={open.swap.key}
          item={open}
          today={today}
          next={nextTestOn(items, open, today)}
          onClose={() => {
            setOpen(null);
            const item = removeOnClose.current;
            removeOnClose.current = null;
            if (!item) return;
            const key = nextRow(item);
            /* Once the sheet has unmounted (and handed focus back to its
               opener, the row now going): the removal, and the keyboard
               to the next row, as #435's list did. */
            setTimeout(() => {
              void remove(item);
              const to = key ? document.querySelector<HTMLElement>(`[data-say-row="${CSS.escape(key)}"]`) : null;
              (to ?? document.querySelector<HTMLElement>("main [data-say-test], main [data-say-talk]"))?.focus({ preventScroll: true });
            }, 0);
          }}
          onRemove={() => {
            removeOnClose.current = open;
          }}
        />
      ) : null}
      {undo ? (
        <UndoToast
          key={undo.swap.key}
          message={`“${curly(undo.swap.better)}” is off the list`}
          onUndo={() => void putBack(undo)}
          onDone={() => {
            setUndo((u) => (u?.swap.key === undo.swap.key ? null : u));
            letGo(undo);
          }}
        />
      ) : null}
    </main>
  );
}

const curlyWords = (w: { title: string; body: string }) => ({ title: curly(w.title), body: curly(w.body) });

const Rows = ({ title, look, children }: { title: string; look: string; children: ReactNode }) => (
  <section className="mt-8" data-say-list={look}>
    <h2 className="section-head">{title}</h2>
    <ul className="mt-1">{children}</ul>
  </section>
);

/** One of them: what they said struck, the better way beside it, and where it stands. Pressing it opens its sheet; one that is today's to find has nothing on a sheet yet, so it opens today's few with that one first. */
function Row({ v, line, good = false, hidden = false, href, onOpen, children }: { v: SayItem; line: string; good?: boolean; hidden?: boolean; href?: string; onOpen?: () => void; children?: ReactNode }) {
  const { said, better, key } = v.swap;
  const words = (
    <span className="min-w-0 flex-1">
      <Pair said={said} better={better} hidden={hidden} />
      <small className={good ? "text-good-ink" : undefined}>{line}</small>
    </span>
  );
  /* the key that plays it stands beside the row and not in it */
  return (
    <li className="say-row">
      {onOpen ? <button type="button" className="go-row" aria-haspopup="dialog" data-say-row={key} aria-label={`${better}, instead of ${said}. ${line}`} onClick={onOpen}>{words}{good ? null : children}</button>
        : href ? <Link href={href} className="go-row" data-say-row={key} onClick={() => beginWith(key)}>{words}{children}<Coming /></Link>
        : <div className="go-row" data-say-row={key}>{words}</div>}
      {good ? children : null}
    </li>
  );
}

/** The shape of it, while it is being read. */
const Bones = () => (
  <SkeletonRegion label="Loading Say it better" className="log-top say-top">
    <span className="log-ghost-number"><Skeleton className="h-[80%] w-[72px]" /></span>
    <span className="log-ghost-said mt-2"><Skeleton className="h-[15px] w-60" /></span>
    <Line bars={[]} to={0} height={44} className="mt-[18px]" />
    {/* the key's place, and nothing on it that may turn out not to be so */}
    <Key disabled className="mt-6"><span className="sr-only">Loading</span></Key>
    <Skeleton className="mt-9 h-6 w-36" />
    {[190, 150, 210].map((w) => <span key={w} className="go-row"><span><span className="block" style={{ width: w }}><Skeleton className="h-4 w-full" /></span><Skeleton className="mt-2 h-3 w-24" /></span></span>)}
  </SkeletonRegion>
);
