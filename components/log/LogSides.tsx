"use client";

import { memo, useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState, type ComponentProps, type CSSProperties, type ReactNode } from "react";
import { AiConsentGate } from "@/components/AiConsentGate";
import { Paywall } from "@/components/LazyPaywall";
import type { PaywallAsk } from "@/components/Paywall";
import { GamesGhost, GamesList, wentWhen } from "@/components/log/GamesList";
import { Held } from "@/components/log/Held";
import { LogEmpty } from "@/components/log/LogEmpty";
import { LogList, type LogRep } from "@/components/log/LogList";
import { LogRowGhost } from "@/components/log/LogRow";
import { LogTop, type Told } from "@/components/log/LogTop";
import { useGames } from "@/components/log/useGames";
import { useLog } from "@/components/log/useLog";
import { KeyLink } from "@/components/press/Key";
import { Chevron } from "@/components/press/icons";
import { still } from "@/components/press/still";
import { Groove } from "@/components/record/Groove";
import { ErrorLine, ErrorState, useStuck } from "@/components/ui/ErrorState";
import { SkeletonRegion } from "@/components/ui/Skeleton";
import { StandsOn } from "@/components/ui/StandsOn";
import { UndoToast } from "@/components/ui/Toast";
import { heldSpine } from "@/lib/client-data";
import { withoutDeleted } from "@/lib/going";
import { held, hold, phoneAccount } from "@/lib/held";
import { waitingState } from "@/lib/home-modes";
import type { Said } from "@/lib/life";
import { dayWords, lineSaid, logCaption, recordingTopic, type Listed } from "@/lib/log";
import { gamesCaption, gamesLine } from "@/lib/log-games";
import { wentWrong } from "@/lib/log-held";
import type { LogView } from "@/lib/log-view";
import { MIN_WORDS_TO_SCORE } from "@/lib/metrics";
import { poolHere } from "@/lib/pool";
import type { Hue } from "@/lib/record";
import { tabStore } from "@/lib/store";
import { tabPlace } from "@/lib/tab-places";
import { TAKE_DELETED } from "@/lib/take-outcome";
import { curly } from "@/lib/typeset";
import { useOnSale } from "@/lib/use-on-sale";
import { usePaywallReturn } from "@/lib/use-paywall-return";
import { useWarm } from "@/lib/use-warm";
import { useDeleteWaiting, useSendWaiting, useWaitingTakes, waitsSay, type WaitingTake } from "@/lib/waiting-takes";

/** Where the Log was scrolled when a recording was opened from it. */
const PLACE_KEY = "ethos.log.place";
const keepPlace = () => tabStore.setItem(PLACE_KEY, String(Math.round(window.scrollY)));
const keptPlace = () => Number(tabStore.getItem(PLACE_KEY)) || 0;

/**
 * The one that was left standing out on the line. A recording and back, or another tab and back,
 * is the same place, so it stands there still, unless there is a newer one by then: they have
 * come to see that. Only this visit, and only its own account.
 */
let left: { of: string | null; id: string; newest: string | undefined } | null = null;
const newest = () => heldSpine()?.at(-1)?.id;
const leftHere = () => (left && left.of === phoneAccount() && left.newest === newest() ? left.id : null);

/** What was waiting to be sent when the Log was last looked at: reading it again takes a moment, and the page must not jump down under a thumb for it on every visit. Held with everything else of theirs (lib/held.ts), so it goes when the account does. */
const WAITING = "log-waiting";

/**
 * The number that stood here last, and the recording it was. A recording that has just landed drops all
 * the phone was holding, and until it is read again the page would have a hole where the number was: so
 * it is this one that stands there, and rolls over to the new one. Only this visit, only its own
 * account, and never one that has been deleted.
 */
let last: { of: string | null; id: string; number: string; caption: string } | null = null;
const lastHere = () => (last && last.of === phoneAccount() && withoutDeleted([{ id: last.id }]).length ? last : null);

/** The colours of the skills, as they are everywhere (app/globals.css), and gold for the best. */
const TONE: Record<Exclude<Hue, "cream">, string> = { pink: "var(--pink)", blue: "var(--blue)", amber: "var(--amber)", teal: "var(--teal)", violet: "var(--violet)", gold: "var(--gold)" };

/** "4 Oct" */
const shortDate = (iso: string) => new Date(iso).toLocaleDateString(undefined, { day: "numeric", month: "short" });

/**
 * What is under the Log's two halves: a recording that waits, if there is one; the number and
 * the line of it all; and every recording. The number and the line are one thing on both sides,
 * so turning from one to the other rolls the number over and stands the bars up again.
 */
export const LogSides = memo(function LogSides({ view, at, onMonth }: { view: LogView; /** the recording the list was asked to open at */ at: string | null; /** the month that is under the bar, as they go down the list */ onMonth: (name: string | null) => void }) {
  const log = useLog();
  const games = useGames(view === "games");
  const onSale = useOnSale();
  const waiting = useWaitingTakes(poolHere);
  const send = useSendWaiting(waiting.refresh);
  const remove = useDeleteWaiting(waiting.refresh);
  const [paywall, setPaywall] = useState<PaywallAsk | null>(null);
  /* Back from the paywall's account doors or Checkout's back arrow: the sheet opens again where it was. */
  usePaywallReturn(() => setPaywall({ reason: "Premium" }));
  /* The topic a lesson's practice was on is this phone's pool's (#492), as the recorder had it. */
  const pool = useMemo(() => (log.known ? poolHere() : undefined), [log.known]);

  /*
   * The Log's place, kept across opening a recording. Both ways back (the
   * recording's own, and the browser's, whose restore runs against the short page
   * the Log is while it reads) landed near the top. Read and cleared once, after
   * the rows are there, so it is measured against the real page; opening the Log
   * from its tab still starts where the tab was.
   */
  const { known } = log;
  useEffect(() => {
    if (!known) return;
    const y = keptPlace();
    tabStore.removeItem(PLACE_KEY);
    if (y > 0) window.scrollTo({ top: y });
  }, [known]);

  /* never while the server's page wakes up: that was drawn without it, and the two have to agree */
  const warm = useWarm();
  /** The one that stands out on the line: the list goes on from there. The other half, or one that has just landed, starts at now. */
  const [from, setFrom] = useState<string | null>(() => (warm && !at ? leftHere() : null));
  const [is, setIs] = useState({ view, landed: log.landed });
  if (is.view !== view || is.landed !== log.landed) { setIs({ view, landed: log.landed }); setFrom(null); }
  useEffect(() => { left = from ? { of: phoneAccount(), id: from, newest: newest() } : null; }, [from]);
  /** They were some way down it, and are on their way back there: from a recording, or from another tab (lib/tab-places.ts). */
  const [deep] = useState(() => warm && (keptPlace() > 0 || tabPlace("/history") > 0));
  const [before] = useState<readonly WaitingTake[]>(() => (warm ? held<WaitingTake[]>(WAITING) ?? [] : []));
  useEffect(() => { if (waiting.takes) hold(WAITING, waiting.takes); }, [waiting.takes]);
  const take = (waiting.takes ?? before)[0] ?? null;
  /* it is there until it has closed up after itself */
  const [box, setBox] = useState<WaitingTake | null>(take);
  if (take && take !== box) setBox(take);
  const waits = take && waitingState({ sending: take.sending || send.sending === take.id, consent: take.consent, online: waiting.online, failed: send.failed === take.id });

  const { list, line, now } = log;
  /* with nothing in it, what is waiting on the phone is looked for before it is called empty */
  const reading = log.reading || (log.empty && !waiting.takes);
  const stuck = useStuck(log.failed && !known, known);
  const stuckGames = useStuck(games.failed, games.known);

  /* What the free plan holds back can be seen on the line, and its number and its day are said: it is theirs. What it was is behind the same door as its row. */
  const open = useMemo(() => new Set([...list.rows, ...(list.first ? [list.first] : [])].map((r) => r.id)), [list]);
  const older = useCallback(() => setPaywall({ reason: "Full history · premium", headline: list.hidden === 1 ? "It’s still here" : `All ${list.hidden} are still here`, first: "log" }), [list.hidden]);
  const whole = useMemo(() => new Map([...list.rows, ...(list.first ? [list.first] : [])].map((r) => [r.id, r])), [list]);
  const tellDaily = useCallback((i: number): Told => {
    const { r, n } = line!.bars[i];
    const told = { number: String(n), day: dayWords(r.created_at, now) };
    if (!open.has(r.id)) return { ...told, shut: onSale ? { says: "Open it with Premium", onPress: older } : { says: "Not open yet" } };
    return { ...told, about: curly(recordingTopic(whole.get(r.id) ?? r, pool)), href: `/rep/${r.id}` };
  }, [line, now, open, whole, pool, onSale, older]);
  const gone = useMemo(() => gamesLine(games.played), [games.played]);
  const tellGames = useCallback((i: number): Told => {
    const { r } = gone.bars[i];
    return { number: r.number ?? NONE, day: wentWhen(r, now), about: curly(r.title), href: `/rep/${r.id}` };
  }, [gone, now]);
  /* the same bars until there are others: they are only stood up once */
  const dailyBars = useMemo(() => line && { bars: line.bars.map((b) => ({ id: b.r.id, h: b.h, tone: b.hue ? TONE[b.hue] : undefined, best: b.hue === "gold" })), places: line.places }, [line]);
  const gamesBars = useMemo(() => ({ bars: gone.bars.map(({ r, h }) => ({ id: r.id, h, tone: r.won ? "var(--good)" : "var(--voice-2)" })), places: gone.places }), [gone]);
  useEffect(() => { if (line) last = { of: phoneAccount(), id: line.bars[line.bars.length - 1].r.id, number: String(line.last), caption: logCaption(line) }; }, [line]);
  const under = useRef<HTMLElement>(null);
  /** The list has gone somewhere else, and is seen to: it comes up under the line, as a page that was turned to. */
  const goTo = useCallback((id: string | null) => {
    setFrom((was) => {
      if (was !== id && !still()) requestAnimationFrame(() => under.current?.animate([{ opacity: 0, transform: "translateY(14px)" }, { opacity: 1, transform: "none" }], { duration: 240, easing: "cubic-bezier(0.23, 1, 0.32, 1)" }));
      return id;
    });
  }, []);
  /*
   * Asked for by name, it is just under the bar in the first frame there is, or the row that says how
   * many are held back is, if it is one of those. After everything else that has a say in where a page
   * opens (the tab's own place, and Next's), and before the frame is drawn.
   */
  const opens = known && log.premium !== null ? at : null;
  useLayoutEffect(() => {
    if (!opens) return;
    let frame = 0;
    const bring = (tries: number) => {
      const row = under.current?.querySelector(`a[data-rep="${CSS.escape(opens)}"]`) ?? under.current?.querySelector(".log-older");
      if (row) window.scrollTo({ top: row.getBoundingClientRect().top + window.scrollY - (document.querySelector(".screen-bar")?.getBoundingClientRect().height ?? 48) - 6, behavior: "instant" });
      else if (tries) frame = requestAnimationFrame(() => bring(tries - 1));
    };
    queueMicrotask(() => bring(60));
    return () => cancelAnimationFrame(frame);
  }, [opens]);
  /* The tab they are on, pressed again, is the top of it, and now. */
  useEffect(() => {
    const on = (e: MouseEvent) => { if ((e.target as Element).closest?.('nav.tabs a[href="/history"][aria-current]')) goTo(null); };
    document.addEventListener("click", on);
    return () => document.removeEventListener("click", on);
  }, [goTo]);
  const listed = useMemo(() => fromHere(list, line?.bars.find((b) => b.r.id === from)?.r ?? null), [list, line, from]);

  /* one and the same on both halves, so that turning from one to the other rolls the number over */
  let top: ComponentProps<typeof LogTop> | null = null;
  let body: ReactNode;
  if (view === "games") {
    if (stuckGames) body = <ErrorState className="log-stuck" {...stuckGames} {...wentWrong("Your games")} where="the Log’s games" onRetry={games.retry} />;
    else if (games.reading) { top = { look: "games", number: null, caption: null, line: null, tell: NOTHING }; body = <GamesGhost />; }
    else if (!games.games.length) body = <LogEmpty title="No games yet" body="How each one went ends up here." pose="peek"><KeyLink href="/games">Go to Games</KeyLink></LogEmpty>;
    else {
      top = { look: "games", number: String(games.played.length), caption: gamesCaption(games.played), back: games.played.length === 1 ? "1 game" : `all ${games.played.length}`, sums: true, line: gamesBars, said: `${games.played.length} ${gamesCaption(games.played)}`, tell: tellGames, chosen: from, onChoose: setFrom, onOpen: keepPlace };
      body = <GamesList games={games.games} said={log.said} now={now} onOpen={keepPlace} />;
    }
  } else if (stuck) body = <ErrorState className="log-stuck" {...stuck} {...wentWrong("Your Log")} where="the Log" onRetry={log.retry} />;
  else if (reading) {
    const was = warm ? lastHere() : null;
    top = { look: "daily", number: was?.number ?? null, caption: was?.caption ?? null, line: null, tell: NOTHING };
    body = <ListGhost />;
  } else if (log.empty) {
    body = take
      ? <LogEmpty title="Your first number’s on its way" body="It’s worked out once your recording is sent." pose="listen">{/* the one that sends it comes first */}<KeyLink href="/" tone={waitsSay(waits!).key ? "plain" : "go"}>Talk for a minute</KeyLink></LogEmpty>
      : <LogEmpty title="Nothing here yet" body="Your first one starts the line." pose="asleep"><KeyLink href="/">Talk for a minute</KeyLink></LogEmpty>;
  } else if (!line) {
    body = (
      <div className="log-short">
        <h2 className="text-title">{MIN_WORDS_TO_SCORE} words makes a number</h2>
        {recordings()}
        <StandsOn pose="listen"><KeyLink href="/">Talk for a minute</KeyLink></StandsOn>
      </div>
    );
  } else {
    top = { look: "daily", number: String(line.last), caption: logCaption(line), back: `${line.last} now`, line: dailyBars, said: lineSaid(line), tell: tellDaily, chosen: from, onChoose: goTo, onOpen: keepPlace };
    body = recordings();
  }

  return (
    <>
      {box ? <Held key={box.id} take={box} state={waits ?? "sending"} here={before.some((b) => b.id === box.id)} gone={!take} onGone={() => setBox(null)} onSend={() => void send.send(box)} onDelete={() => void remove.remove(box)} /> : null}
      {top ? <LogTop {...top} /> : null}
      {body}
      {remove.undo ? <UndoToast key={remove.undo.key} message={TAKE_DELETED} onUndo={() => void remove.undo?.put()} onDone={remove.undo.done} /> : null}
      {paywall ? <Paywall {...paywall} onIn={log.nowOn} onUnlocked={() => setPaywall(null)} onClose={() => setPaywall(null)} /> : null}
      {/* one that is held for the yes to the AI services asks for it here, and is sent from here */}
      <AiConsentGate place="recorder" stay />
    </>
  );

  function recordings() {
    return (
      <section ref={under} aria-labelledby="log-recordings" className="log-list">
        <h2 id="log-recordings" className="sr-only">Recordings</h2>
        {/* from the last visit: what is here is theirs and safe, and there may be newer ones */}
        {!log.failed ? null : waiting.online ? <ErrorLine className="log-note" onRetry={log.retry}>The newest ones didn’t load.</ErrorLine> : <p className="log-note text-body text-ink-2" data-says="offline">From the last time you were online.</p>}
        <LogList
          list={listed}
          turn={from ?? "now"}
          deep={deep || !!at}
          said={log.said}
          read={log.whole}
          order={log.order}
          pool={pool}
          now={now}
          best={log.best}
          beaten={log.beaten}
          landed={log.landed}
          onOpen={keepPlace}
          onMonth={onMonth}
          older={log.premium === false && list.hidden > 0 ? <Older list={list} held={log.held} order={log.order} onPress={onSale ? older : null} /> : null}
        />
      </section>
    );
  }
});
/** For one that has no number of its own to say: the round ended before there was one. */
const NONE = "0";
const NOTHING = (): Told => ({ number: "", day: "" });

/** The list from one of them back: a thumb on the line has gone to that day, and what is under it goes there too. From now, it is all of it. */
function fromHere(list: Listed<LogRep>, at: { id: string; created_at: string } | null): Listed<LogRep> {
  if (!at) return list;
  const rows = list.rows.filter((r) => r.created_at <= at.created_at);
  return { ...list, rows };
}

/** Where the free plan's seven days run out: how many there are past here, the newest three of them, and what opens the rest. Where nothing is for sale nothing does, and it is only read. */
function Older({ list, held, order, onPress }: { list: Listed<LogRep>; held: readonly Said[]; order: ReadonlyMap<string, number>; onPress: (() => void) | null }) {
  const words = (
    <>
      <span className="log-pile">{held.map((r, i) => <span key={r.id} style={{ "--k": i } as CSSProperties}><Groove of={r} no={order.get(r.id)} size="73%" off={!onPress} /></span>)}</span>
      <span className="log-words">
        <span className="log-title">{list.hidden} older recording{list.hidden === 1 ? "" : "s"}</span>
        <small>back to {shortDate(list.back!)}</small>
      </span>
      {onPress ? <><span className="log-paid">Premium</span><Chevron /></> : <span className="log-shut">Not open yet</span>}
    </>
  );
  return onPress
    ? <button type="button" data-press="row" className="go-row log-row log-older" onClick={onPress}>{words}</button>
    : <div className="go-row log-row log-older" data-shut="">{words}</div>;
}

/** The list while it is read: a plain record and dots, where the first of them will be. */
const ListGhost = () => (
  <SkeletonRegion label="Loading your Log" className="log-list">
    <div className="log-stretch">{[["82%", "56%", 92], ["74%", "40%", 104], ["88%", "48%", 92]].map((lines, i) => <LogRowGhost key={i} lines={lines} />)}</div>
  </SkeletonRegion>
);
