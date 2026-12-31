"use client";

/**
 * Say it better (DECISIONS #507): what they said in their own recordings, and the better
 * way to say it. What they said is grey and struck, the better words are green, and both are
 * always there to be read. How many of them they now say on their own is held at the top,
 * beside how many there are to say today, and those are the first of the list. The key at the
 * foot is the day's three, out loud.
 *
 * The coach's "say this instead" and what they saved from a word are one list
 * (lib/say.ts mergeSwaps). It costs nothing and is never cut short: every one was
 * earned by talking.
 */

import { use, useCallback, useEffect, useLayoutEffect, useRef, useState, type ReactNode } from "react";
import { Demos, type DemosPose } from "@/components/demos/Demos";
import { glide, letGo } from "@/components/hostile/moves";
import { boxOf, type Box } from "@/components/press/carry";
import { Key, KeyLink } from "@/components/press/Key";
import { HearIt } from "@/components/press/Player";
import { Chevron } from "@/components/press/icons";
import { still } from "@/components/press/still";
import { Pair } from "@/components/say/parts";
import { SwapSheet } from "@/components/say/SwapSheet";
import { useMoment, useMoments, type Ask } from "@/components/say/useMoments";
import { ErrorLine, ErrorState, useStuck } from "@/components/ui/ErrorState";
import { ScreenHeader } from "@/components/ui/ScreenHeader";
import { Skeleton, SkeletonRegion } from "@/components/ui/Skeleton";
import { StandsOn } from "@/components/ui/StandsOn";
import { UndoToast } from "@/components/ui/Toast";
import { readable } from "@/lib/load";
import type { Moment } from "@/lib/say-moment";
import { dayAhead, dayOf, nextDue, sayLists, type SayLists } from "@/lib/say";
import { coachKeys, dropTakenOff, fetchSay, heldSay, removeSwap, restoreSwap, type SayItem, type SayRead } from "@/lib/say-store";
import { keySays, notYet, nowTitle } from "@/lib/say-view";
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
const NAME = "Say it better";
/** What will be here. A line turns between the two sentences and not inside one. */
const NOTHING = <><span className="inline-block">I listen for things you could say better.</span> <span className="inline-block">They end up here.</span></>;
/** What the two colours mean, said in the two of them. */
const LEGEND = <><span><s>Struck through</s> is what you said.</span> <span>In <b>green</b> is a clearer way to say it.</span></>;
/** What is over the ones they say. How many that is of how many is held over all of the list. */
const theseNow = (n: number) => (n === 1 ? "You say this now" : "You say these now");

export default function SayItBetter({ searchParams }: { searchParams: Promise<{ from?: string | string[] }> }) {
  const back = backOf(use(searchParams).from);
  const warm = useWarm();
  const [read, setRead] = useState<SayRead | null>(() => (warm ? heldSay() : null));
  const drawn = useRef(read !== null);
  const [failed, setFailed] = useState(false);
  const online = useOnline();
  const stuck = useStuck(failed || (!online && read === null), read !== null);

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

  if (stuck) return <main className="px-4 pt-7"><ErrorState page {...stuck} back={back} title="Your list didn’t load" body="Every phrase on it is safe." where={NAME} onRetry={load} /></main>;
  const empty = read !== null && !read.items.some((i) => !i.state.hidden);
  return (
    <main className="say-page px-4 pt-7" data-empty={empty ? "" : undefined}>
      <ScreenHeader title={NAME} subtitle={empty ? NOTHING : <span className="say-legend">{LEGEND}</span>} back={back} />
      {read ? <List read={read} setRead={setRead} empty={empty} /> : <Bones />}
    </main>
  );
}

/** The list, whatever is left of it: taking one off is offered back here, so this stays when the last of them goes. */
function List({ read, setRead, empty }: { read: SayRead; setRead: (next: (r: SayRead | null) => SayRead | null) => void; empty: boolean }) {
  /** The swap whose sheet is up, held until its exit is done. */
  const [open, setOpen] = useState<SayItem | null>(null);
  /** The removal the toast offers to take back: the newest one only. */
  const [undo, setUndo] = useState<SayItem | null>(null);
  /** A removal or an undo that did not land: its row is as it was, and this says so. */
  const [lost, setLost] = useState<{ item: SayItem; undo: boolean } | null>(null);
  /* and it is in view: with one row less the end of the list went up, and the row that comes back is under the key */
  useEffect(() => { if (lost) document.querySelector(".say-lost")?.scrollIntoView({ block: "nearest", behavior: still() ? "auto" : "smooth" }); }, [lost]);
  const [said, setSaid] = useState("");
  const leaving = useRef(new Map<string, Promise<boolean>>());
  /**
   * A removal asked for from a phrase's sheet, made once the sheet has
   * gone: the row leaves in view and the toast never sits under the
   * scrim. (Changing the list under a sheet as it closed left the
   * sheet's scrim on the page, its fiber gone and its node never taken
   * off, so every tap after it hit nothing.)
   */
  const removeOnClose = useRef<SayItem | null>(null);
  const [off, setOff] = useState<SayItem | null>(null);

  const today = dayOf(new Date());
  const lists = sayLists(read.items, today);
  /** One of them shown as off the list, or back on it, on this screen at once. */
  const mark = (key: string, hidden: boolean) =>
    setRead((r) => (r ? { ...r, items: r.items.map((i) => (i.swap.key === key ? { ...i, state: { ...i.state, hidden } } : i)) } : r));

  /** The row after `item` on screen (the one before, at the end; "" for none): where the keyboard goes once it is off. */
  const nextRow = (item: SayItem): string => {
    const rows = [...lists.nowSay, ...lists.due, ...lists.learning].map((v) => v.swap.key);
    const at = rows.indexOf(item.swap.key);
    return at < 0 ? "" : (rows[at + 1] ?? rows[at - 1] ?? "");
  };

  /** No longer offered back, by any of the ways that ends: it goes for good, once the mark that says it is off is written. */
  const forGood = (item: SayItem | null) => {
    if (item) void leaving.current.get(item.swap.key)?.then((off) => (off ? dropTakenOff(coachKeys(item.swap)) : undefined));
  };
  const offered = useRef<SayItem | null>(null);
  useEffect(() => { offered.current = undo; }, [undo]);
  useEffect(() => {
    const go = () => { forGood(offered.current); setUndo(null); };
    window.addEventListener("pagehide", go);
    return () => { window.removeEventListener("pagehide", go); forGood(offered.current); };
  }, []);

  /* One goes, and the rest close up over it. It comes back, and they make room. */
  const were = useRef<Map<string, Box> | null>(null);
  const moves = () => { were.current = new Map(parts().map((el) => [el.dataset.part!, boxOf(el)])); };
  useLayoutEffect(() => {
    const was = were.current;
    were.current = null;
    if (!was || still()) return;
    for (const el of parts()) {
      const from = was.get(el.dataset.part!);
      if (!from) el.animate([{ opacity: 0 }, { opacity: 1 }], { duration: 260, easing: "ease-out" });
      else if (from.top !== boxOf(el).top) glide(el, from);
    }
  });

  const remove = async (item: SayItem) => {
    forGood(undo);
    setLost(null);
    moves();
    parts().filter((el) => el.dataset.part === item.swap.key).forEach(letGo);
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
    setLost({ item, undo: false });
  };

  const putBack = async (item: SayItem) => {
    setUndo(null);
    setLost(null);
    moves();
    mark(item.swap.key, false);
    setSaid(`${item.swap.better} is back`);
    const gone = await (leaving.current.get(item.swap.key) ?? Promise.resolve(true));
    leaving.current.delete(item.swap.key);
    if (!gone) return;
    try {
      await restoreSwap(item);
    } catch {
      mark(item.swap.key, true);
      setLost({ item, undo: true });
      setSaid("");
    }
  };

  /* The sheet is off the page and has handed the keyboard back to the row that opened it, which is now going: so it goes to the one after that. */
  useEffect(() => {
    if (!off) return;
    setOff(null);
    const key = nextRow(off);
    void remove(off);
    const to = key ? document.querySelector<HTMLElement>(`[data-say-row="${CSS.escape(key)}"]`) : null;
    (to ?? document.querySelector<HTMLElement>("main [data-say-test], main [data-say-talk]"))?.focus({ preventScroll: true });
    // Once for each that is taken off, on the page as it is then.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [off]);

  const at = useMoments(read.takes, lists.nowSay.map((item): Ask => ({ key: item.swap.key, item, of: "new" })));

  const all = lists.m > 0 && lists.n === lists.m;
  /* What did not work is said where it was done: under the row that came back, or in the place of the one that did not. */
  const shown = lost?.undo ? sayLists(read.items.map((i) => (i.swap.key === lost.item.swap.key ? { ...i, state: { ...i.state, hidden: false } } : i)), today) : lists;
  const why = lost ? (
    <ErrorLine className="say-lost" onRetry={() => (lost.undo ? putBack(lost.item) : remove(lost.item))}>
      {`“${lost.item.swap.better}” ${lost.undo ? "didn’t come back." : "didn’t come off the list."}`}
    </ErrorLine>
  ) : null;
  const row = (v: SayItem) => {
    const mine = lost?.item.swap.key === v.swap.key;
    return mine && lost?.undo ? <li key={v.swap.key} className="say-row" data-part={v.swap.key}>{why}</li> : <Row key={v.swap.key} v={v} moment={at.get(v.swap.key)} says={shown.nowSay.includes(v)} onOpen={() => setOpen(v)}>{mine ? why : null}</Row>;
  };
  const talk = <KeyLink href={todayHrefHere()} data-say-talk="">{keySays(0)}</KeyLink>;
  return (
    <>
      <p role="status" className="sr-only">{said}</p>
      {empty ? <>{why}<StandsOn pose="asleep">{talk}</StandsOn></> : (
        <>
          <Held lists={lists} next={nextDue(read.items, today)} today={today} />
          {shown.nowSay.length > 0 ? <Rows title={theseNow(shown.nowSay.length)} look="now">{shown.nowSay.map(row)}</Rows> : null}
          {shown.due.length + shown.learning.length > 0 ? <Rows title={notYet(lists.n, lists.m)} look="learning">{[...shown.due, ...shown.learning].map(row)}</Rows> : null}
          <AtTheFoot pose={!all ? "waiting" : lists.m < 2 ? "celebrate" : null}>
            {lists.due.length > 0 ? <KeyLink href="/say/test" data-say-test="">{keySays(lists.due.length)}</KeyLink> : talk}
          </AtTheFoot>
        </>
      )}

      {open ? (
        <SwapSheet
          key={open.swap.key}
          item={open}
          takes={read.takes}
          onClose={() => {
            setOpen(null);
            setOff(removeOnClose.current);
            removeOnClose.current = null;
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
            forGood(undo);
          }}
        />
      ) : null}
    </>
  );
}

/** Everything in the list that has a place of its own: the rows, and what is over them. */
const parts = () => [...document.querySelectorAll<HTMLElement>(".say-page [data-part]")];

/**
 * What the list comes to, held over it: how many of them they now say, of all there are, in the
 * green of what is theirs, and before they say any how many there are; and how many there are to
 * say out loud today, or where that is none the day the next one is. Once every one of them is
 * theirs it is the page's own booth, and he is in it. One phrase by itself is its own count.
 */
function Held({ lists, next, today }: { lists: SayLists<SayItem>; next: string | null; today: string }) {
  const { n, m, due } = lists;
  if (m < 2) return null;
  const now = <><span className="sr-only">{nowTitle(lists)}</span><b className="fig" aria-hidden="true">{n}<span className="say-all"> of {m}</span></b><span className="cap" aria-hidden="true">you say now</span></>;
  if (n === m) return <div className="booth say-won" data-dark=""><span className="booth-rings" aria-hidden="true" /><p>{now}</p><span className="say-cheers"><Demos pose="celebrate" size="100%" /></span></div>;
  return (
    <div className="bento say-held">
      {n > 0 ? <p className="pane" data-hue="good">{now}</p> : <p className="pane"><b className="fig">{m}</b> <span className="cap">better phrases</span></p>}
      {due.length || !next ? <p className="pane"><b className="fig">{due.length}</b> <span className="cap">to say today</span></p>
        : <p className="pane"><b className="fig" data-day="">{dayAhead(next, today).replace(/^t/, "T")}</b> <span className="cap">the next one</span></p>}
    </div>
  );
}

/** One half of the list, under its name: the ones they say, and the ones they do not say yet. */
const Rows = ({ title, look, children }: { title: string; look: string; children: ReactNode }) => (
  <section className="say-list" data-say-list={look}>
    <h2 className="section-head" data-part={look}>{title}</h2>
    <ul>{children}</ul>
  </section>
);

/** One of them, and every one alike: what they said, and the better words under it. Pressing it opens its sheet, and one they have said has a key of its own, beside the row and not in it, that plays them saying it. */
function Row({ v, moment, says, onOpen, children }: { v: SayItem; moment: Moment | null | undefined; says: boolean; onOpen: () => void; /** what did not work about it, under it */ children?: ReactNode }) {
  const { said, better, key } = v.swap;
  const heard = says && v.uses.length > 0 && moment !== null;
  return (
    <li className="say-row" data-part={key}>
      <button type="button" className="go-row" aria-haspopup="dialog" data-say-row={key} aria-label={`${curly(better)}, instead of ${curly(said)}. ${says ? "You say it now" : "Not yet"}`} onClick={onOpen}>
        <Pair said={said} better={better} />
        {heard ? null : <Chevron />}
      </button>
      {heard ? <Hear better={better} moment={moment} /> : null}
      {children}
    </li>
  );
}

const Hear = ({ better, moment }: { better: string; moment: Moment | undefined }) => <HearIt sound={useMoment(moment)} label={`Hear yourself say “${curly(better)}”`} />;

/**
 * The page's key, which is always there: it stands 16 over the tabs, and the list goes by under
 * it. Where the list is short he stands on it in front of a booth, as he does on every page with
 * room to fill (components/ui/StandsOn.tsx): waiting for them to talk, or, where the one phrase
 * there is is theirs, pleased about it. With less room than a booth takes there is neither.
 */
function AtTheFoot({ pose, children }: { /** null where he is somewhere else on the page */ pose: DemosPose | null; children: ReactNode }) {
  const [under, setUnder] = useState(false);
  useEffect(() => {
    const page = document.documentElement;
    const goes = () => setUnder(page.scrollHeight - window.innerHeight - window.scrollY > 1);
    const watch = new ResizeObserver(goes);
    watch.observe(document.body);
    window.addEventListener("scroll", goes, { passive: true });
    window.addEventListener("resize", goes);
    goes();
    return () => { watch.disconnect(); window.removeEventListener("scroll", goes); window.removeEventListener("resize", goes); };
  }, []);
  return (
    <>
      <div className="say-room" data-gap-stage="">
        {pose ? <><span className="stands-booth booth" data-dark="" aria-hidden="true"><span className="booth-rings" /></span><span className="say-him" data-dark=""><Demos pose={pose} size="100%" /></span></> : null}
      </div>
      <div className="say-foot" data-under={under ? "" : undefined}>{children}</div>
    </>
  );
}

/** The page while its list is read. What never changes is there: only the words are on their way. */
const Bones = () => (
  <SkeletonRegion label="Loading your phrases" className="say-bones">
    <div className="bento say-held">{[72, 84].map((w) => <p key={w} className="pane"><b className="fig"><Skeleton type="" lines={[52]} /></b><span className="cap"><Skeleton type="" lines={[w]} /></span></p>)}</div>
    <div className="say-list">
      <Skeleton type="section-head" lines={["11rem"]} />
      <ul>{[["8rem", "11rem"], ["6rem", "9rem"], ["9rem", "7rem"], ["7rem", "12rem"]].map(([a, b]) => <li key={a} className="say-row"><span className="go-row"><span className="say-pair"><Skeleton type="say-was" lines={[a]} /><Skeleton type="say-is" lines={[b]} /></span></span></li>)}</ul>
    </div>
    <div className="say-room" />
    <div className="say-foot"><Key disabled wants="One moment">{keySays(3)}</Key></div>
  </SkeletonRegion>
);
