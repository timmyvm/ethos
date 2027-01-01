"use client";

import { memo, useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState, type ComponentProps, type ReactNode } from "react";
import { AiConsentGate } from "@/components/AiConsentGate";
import { Paywall } from "@/components/LazyPaywall";
import type { PaywallAsk } from "@/components/Paywall";
import { GamesGhost, GamesList } from "@/components/log/GamesList";
import { Held } from "@/components/log/Held";
import { LogEmpty, LogYet } from "@/components/log/LogEmpty";
import { LogCalendar, LogCalendarGhost, useHalf } from "@/components/log/LogCalendar";
import type { LogRep } from "@/components/log/LogList";
import { LogTop, type Meant, type Told } from "@/components/log/LogTop";
import { useGames } from "@/components/log/useGames";
import { useLog } from "@/components/log/useLog";
import { Key, KeyLink } from "@/components/press/Key";
import { Chevron } from "@/components/press/icons";
import { still } from "@/components/press/still";
import { ErrorLine, ErrorState, UNPLUGGED, useStuck } from "@/components/ui/ErrorState";
import { Skeleton, SkeletonRegion } from "@/components/ui/Skeleton";
import { StandsOn } from "@/components/ui/StandsOn";
import { UndoToast } from "@/components/ui/Toast";
import { FREE_DAYS } from "@/lib/allowance-copy";
import { heldSpine } from "@/lib/client-data";
import { held, hold, phoneAccount } from "@/lib/held";
import { waitingState, type WaitingState } from "@/lib/home-modes";
import { resting } from "@/lib/account-gate";
import { wallAt } from "@/lib/games-wall";
import { isOnRecord } from "@/lib/life";
import { dayWords, lineSaid, lineScale, logCaption, madeFor, shortDay, type Caption, type Listed, type LogSum } from "@/lib/log";
import { gamesCaption, gamesLine, unsung } from "@/lib/log-games";
import { wentWrong } from "@/lib/log-held";
import { holdLast, lastInLog } from "@/lib/log-last";
import type { LogView } from "@/lib/log-view";
import { MIN_WORDS_TO_SCORE } from "@/lib/metrics";
import { poolHere } from "@/lib/pool";
import { tabStore } from "@/lib/store";
import { tabPlace } from "@/lib/tab-places";
import { TAKE_DELETED } from "@/lib/take-outcome";
import { todayHrefHere } from "@/lib/today-here";
import { curly } from "@/lib/typeset";
import { useOnSale } from "@/lib/use-on-sale";
import { usePaywallReturn } from "@/lib/use-paywall-return";
import { useWarm } from "@/lib/use-warm";
import { figSize } from "@/lib/you";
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

/** "4 Oct" */
const shortDate = (iso: string) => new Date(iso).toLocaleDateString(undefined, { day: "numeric", month: "short" });
/** The days at the two ends of a line, the oldest first: with one bar there is only the first. */
const endsOf = (bars: readonly { created_at: string }[], now: Date): readonly [string, string | null] | null =>
  bars.length ? [shortDay(bars[0].created_at, now), bars.length > 1 ? shortDay(bars[bars.length - 1].created_at, now) : null] : null;

/**
 * What is under the Log's two halves: a recording that waits, if there is one; the number and
 * the line of it all; and every recording. The number, the line and the list are the same things
 * on both sides, so turning from one to the other rolls the number over and stands the bars up
 * again, and a thumb on the line takes the list with it on either.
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
  /* it is there until it has closed up after itself, and says until then what it last said */
  const [box, setBox] = useState<WaitingTake | null>(take);
  if (take && take !== box) setBox(take);
  const said = useRef<WaitingState>("sending");
  if (take) said.current = waitingState({ sending: take.sending || send.sending === take.id, consent: take.consent, online: waiting.online, failed: send.failed === take.id });
  const waits = said.current;

  const { list, line, now } = log;
  /* with nothing in it, what is waiting on the phone is looked for before it is called empty */
  const reading = log.reading || (log.empty && !waiting.takes);
  const stuck = useStuck(log.failed && !known, known);
  const stuckGames = useStuck(games.failed, games.known);

  /* What the free plan holds back can be seen on the line, and its score and its day are said: it is theirs. What it was about is behind the same door as its row. */
  const open = useMemo(() => new Set([...list.rows, ...(list.first ? [list.first] : [])].map((r) => r.id)), [list]);
  const older = useCallback(() => setPaywall({ reason: "Full history · premium", headline: list.hidden === 1 ? "It’s still here" : `All ${list.hidden} are still here`, first: "log" }), [list.hidden]);
  const { best, quiet } = log, { dayOne } = list;
  const tellDaily = useCallback((i: number): Told => {
    const { r, n } = line!.bars[i], isBest = r.id === best;
    const more: Told["more"] = !open.has(r.id)
      ? onSale ? { says: "Open it with Premium", onPress: older } : { says: isBest ? "Your best, kept safe" : "Kept safe", tone: isBest ? "gold" : undefined }
      : isBest ? { says: "Your best", tone: "gold" } : r.id === dayOne ? { says: "Day 1" } : undefined;
    return { number: String(n), when: `${dayWords(r.created_at, now)}, ${madeFor(r)}`, more };
  }, [line, now, open, best, dayOne, onSale, older]);
  /* and in a visit in which nothing is praised (./useLog.ts `quiet`) no game of theirs was won: how it went is said, and it stands as tall, and that is all */
  const played = useMemo(() => (quiet ? games.played.map(unsung) : games.played), [games.played, quiet]);
  const gone = useMemo(() => { const { bars, places } = gamesLine(games.played); return { places, bars: quiet ? bars.map(({ r, h }) => ({ r: unsung(r), h })) : bars }; }, [games.played, quiet]);
  const tellGames = useCallback((i: number): Told => {
    const { r } = gone.bars[i];
    return { number: r.number ?? NONE, when: `${dayWords(r.created_at, now)}, ${r.game === "boss" ? "the boss" : r.name}`, more: r.verdict ? { says: curly(r.verdict), tone: r.won ? "good" : undefined } : undefined };
  }, [gone, now]);
  /* the same bars until there are others: they are only stood up once */
  const dailyBars = useMemo(() => line && { bars: line.bars.map((b) => ({ id: b.r.id, h: b.h })), places: line.places, now: line.now, best: quiet ? null : line.best }, [line, quiet]);
  const gamesBars = useMemo(() => ({ bars: gone.bars.map(({ r, h }) => ({ id: r.id, h, won: r.won })), places: gone.places, now: null, best: null }), [gone]);
  /* what the line is read against, the days at its two ends, and what its marks mean: only the marks that are on it */
  const { usual } = log;
  const dailyScale = useMemo(() => (line ? lineScale(line.bars, usual) : null), [line, usual]);
  const dailyEnds = useMemo(() => (line ? endsOf(line.bars.map((b) => b.r), now) : null), [line, now]);
  const dailyMeant = useMemo<Meant[]>(() => (dailyScale?.usual ? [{ mark: "usual", says: USUAL, at: dailyScale.usual.v }] : []), [dailyScale]);
  const gamesEnds = useMemo(() => endsOf(gone.bars.map((b) => b.r), now), [gone, now]);
  /* green is one that was won, and how tall any of them stands is how close it came (lib/log-games.ts `gameBar`): said once, where there are two to hold against each other */
  const gamesMeant = useMemo<Meant[]>(() => [
    ...(gone.bars.some((b) => b.r.won) ? [{ mark: "good", says: "won" } as const] : []),
    ...(gone.bars.length > 1 ? [{ mark: "tall", says: "the taller, the closer" } as const] : []),
  ], [gone]);
  useEffect(() => { if (line) holdLast({ id: line.bars[line.now].r.id, number: String(line.last), caption: logCaption(line, quiet, log.from) }); }, [line, quiet, log.from]);
  const under = useRef<HTMLElement>(null);
  /** The games' list has gone somewhere else, and is seen to: it comes up under the line, as a page that was turned to. The month only turns to the day, which is seen by itself. */
  const goTo = useCallback((id: string | null) => {
    setFrom((was) => {
      if (was !== id && view === "games" && !still()) requestAnimationFrame(() => under.current?.animate([{ opacity: 0, transform: "translateY(14px)" }, { opacity: 1, transform: "none" }], { duration: 240, easing: "cubic-bezier(0.23, 1, 0.32, 1)" }));
      return id;
    });
  }, [view]);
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
  /* The tab they are on, pressed again, is the top of it, and now: the line, and the month with it. */
  const [home, setHome] = useState(0);
  useEffect(() => {
    const on = (e: MouseEvent) => { if ((e.target as Element).closest?.('nav.tabs a[href="/history"][aria-current]')) { goTo(null); setHome((n) => n + 1); } };
    document.addEventListener("click", on);
    return () => document.removeEventListener("click", on);
  }, [goTo]);
  /* a thumb on the line has gone to one of them. The games' list goes on from there; the month turns to its day, and has every day in it still. */
  const opened = useMemo(() => [...list.rows, ...(list.first ? [list.first] : [])], [list]);
  const listedGames = useMemo(() => fromHere(played, played.find((r) => r.id === from)), [played, from]);
  /*
   * Today, with nothing recorded on it yet, is the one orange key the Log has, and it goes where the record on
   * Today goes (lib/today-here.ts). Not while one waits to be sent, which has the page's key; not for somebody
   * the gate would stop on the way (lib/games-wall.ts); and not once the support line has come up: nothing is
   * asked of them then.
   */
  const { every } = log, { online } = waiting, boxed = box !== null;
  const talk = useMemo(() => (known && !boxed && !resting() && wallAt("/rep", { spoken: every.some(isOnRecord), online }) === null ? todayHrefHere(now) : null), [known, boxed, every, online, now]);

  /** With nothing else on the Log, one that waits is the page: what it needs is the title, and what gives it that is the key. */
  const alone = view === "daily" && log.empty && box !== null;
  const waitingBox = box ? <Held key={box.id} take={box} state={waits} alone={alone} here={before.some((b) => b.id === box.id)} gone={!take} onGone={() => setBox(null)} onSend={() => void send.send(box)} onDelete={() => void remove.remove(box)} /> : null;

  const half = useHalf();
  /* one and the same on both halves, so that turning from one to the other rolls the number over */
  let top: ComponentProps<typeof LogTop> | null = null;
  let body: ReactNode = null;
  /** or, with nothing on this side yet, what stands in its place */
  let yet: ReactNode = null;
  if (view === "games") {
    if (stuckGames) body = <ErrorState className="log-stuck" {...stuckGames} {...wentWrong("Your games")} where="the Log’s games" onRetry={games.retry} />;
    else if (games.reading) { top = { look: "games", number: null, caption: null, line: null, tell: NOTHING }; body = <GamesGhost />; }
    else if (!played.length) yet = <LogYet wide title="No games yet" body="How each one went ends up here."><KeyLink href="/games">Go to Games</KeyLink></LogYet>;
    else {
      const { number, is, back } = gamesCaption(played);
      top = { look: "games", number, caption: { is, news: null }, back, line: gamesBars, ends: gamesEnds, meant: gamesMeant, said: `${played.length === 1 ? "One bar, for your first game" : `A bar for each of your ${played.length} games`}. ${number} ${is}`, tell: tellGames, chosen: from, onChoose: goTo };
      body = (
        <section ref={under} aria-labelledby="log-recordings" className="log-list">
          <h2 id="log-recordings" className="sr-only">Games you’ve played</h2>
          <GamesList rows={listedGames} said={log.said} read={log.whole} now={now} turn={from ?? "now"} deep={deep} onOpen={keepPlace} onMonth={onMonth} />
        </section>
      );
    }
  } else if (stuck) body = <ErrorState className="log-stuck" {...stuck} {...wentWrong("Your Log")} where="the Log" onRetry={log.retry} />;
  else if (reading) {
    /* What the number is and what the dashes mean are known without asking anybody, so they are there on the first frame (DESIGN.md, section 7); the rest is dots where it will be. */
    /* (not in a visit that has gone quiet: what stood there may be good news from before it) */
    const was = warm && !quiet ? lastInLog() : null;
    top = { look: "daily", number: was?.number ?? null, caption: was?.caption ?? READING, line: null, meant: READING_MEANT, tell: NOTHING };
    body = <SkeletonRegion label="Loading your Log" className="log-list"><LogCalendarGhost now={now} /></SkeletonRegion>;
  } else if (alone) {
    const { title, key } = waitsSay(waits);
    body = (
      <LogEmpty title={title} pose={waits === "sending" ? "listen" : waits === "offline" || waits === "failed" ? UNPLUGGED : "waiting"} body={waitingBox}>
        {waits === "sending" ? <Key busy>Send it</Key> : key ? <Key onClick={() => void send.send(box)}>{key}</Key> : <KeyLink href="/">Talk for a minute</KeyLink>}
      </LogEmpty>
    );
  } else if (log.empty) {
    /* in half a window the month stands at the other side, as on any other day, and today in it is the one orange key */
    const month = half && talk !== null;
    yet = <LogYet scored title="Nothing here yet" body="Every recording you make is kept here." wide={half && !month}>{month ? null : <KeyLink href="/">Talk for a minute</KeyLink>}</LogYet>;
    if (month) body = recordings(talk);
  } else if (!line) {
    body = (
      <div className="log-short">
        <h2 className="text-title">{MIN_WORDS_TO_SCORE} words make a score</h2>
        {/* the page's one orange key is under it, so today is a day like any other in the month */}
        {recordings(null)}
        <StandsOn pose="listen"><KeyLink href="/">Talk for a minute</KeyLink></StandsOn>
      </div>
    );
  } else {
    top = { look: "daily", number: String(line.last), caption: logCaption(line, quiet, log.from), back: `${line.last} now`, line: dailyBars, scale: dailyScale, ends: dailyEnds, meant: dailyMeant, said: lineSaid(line, quiet), tell: tellDaily, chosen: from, onChoose: goTo };
    body = recordings(talk);
  }

  return (
    <>
      {/* on a computer these are side by side, the number and its line staying where they are (app/globals.css, area `computer`) */}
      <div className="log-two">
        <div className="log-left">
          {alone ? null : waitingBox}
          {top ? <LogTop {...top} /> : yet}
          {/* while it is read they are there at their size, so the month under them does not drop when the scores land */}
          {view !== "daily" || !top ? null : line && log.sum ? <LogSummary sum={log.sum} now={now} /> : line ? null : <LogSummary sum={null} quiet={quiet} now={now} />}
        </div>
        <div className="log-right">{body}</div>
      </div>
      {remove.undo ? <UndoToast key={remove.undo.key} message={TAKE_DELETED} onUndo={() => void remove.undo?.put()} onDone={remove.undo.done} /> : null}
      {paywall ? <Paywall {...paywall} onIn={log.nowOn} onUnlocked={() => setPaywall(null)} onClose={() => setPaywall(null)} /> : null}
      {/* one that is held for the yes to the AI services asks for it here, and is sent from here */}
      <AiConsentGate place="recorder" />
    </>
  );

  /** The month of days. `talk` is where today's key goes, where today is the Log's one orange key. */
  function recordings(talk: string | null) {
    const held = log.premium === false && list.hidden > 0;
    return (
      <section ref={under} aria-labelledby="log-recordings" className="log-list">
        <h2 id="log-recordings" className="sr-only">Recordings</h2>
        {/* from the last visit: what is here is theirs and safe, and there may be newer ones */}
        {!log.failed ? null : waiting.online ? <ErrorLine className="log-note" onRetry={log.retry}>The newest ones didn’t load.</ErrorLine> : <p className="log-note text-body text-ink-2" data-says="offline">From the last time you were online.</p>}
        <LogCalendar
          every={every}
          rows={opened}
          dayOne={list.dayOne}
          now={now}
          pool={pool}
          said={log.said}
          best={log.best}
          quiet={quiet}
          beaten={log.beaten}
          landed={log.landed}
          startAt={opens}
          chosen={from}
          home={home}
          talk={talk}
          onOpen={keepPlace}
          onShut={held && onSale ? older : null}
          older={held ? <Older list={list} onPress={onSale ? older : null} /> : null}
        />
      </section>
    );
  }
});
/** For one that has no number of its own to say: the round ended before there was one. A dash, and never a nought. */
const NONE = "—";
const NOTHING = (): Told => ({ number: "", when: "" });
/** What the dashes on the line are (COPY-RULES.md: never an average). */
const USUAL = "your usual score";
/** What is said while Daily is read: both are true of anybody with two scores, and nobody had to be asked. */
const READING: Caption = { is: "your last score, out of 1000", news: null };
const READING_MEANT: readonly Meant[] = [{ mark: "usual", says: USUAL }];

/** Some of them, newest first, from one of them back. */
const fromHere = <T extends { created_at: string }>(rows: readonly T[], at: { created_at: string } | undefined): T[] => (at ? rows.filter((r) => r.created_at <= at.created_at) : [...rows]);

/** Where the free plan's days run out: the disc of a day that is held back, as it is in the month over this, with how many there are in it, so the row reads as the key to those; and what opens them. Where nothing is for sale nothing does, so it says that they are safe, and pressed it says no. */
function Older({ list, onPress }: { list: Listed<LogRep>; onPress: (() => void) | null }) {
  const words = (
    <>
      {/* how many there are is held in the disc, as a held-back day holds its score: the row is read "15 older recordings", once */}
      <b className="log-kept" data-wide={list.hidden > 999 ? "" : undefined}>{list.hidden}</b>
      <span className="log-words">
        <span className="log-title">older recording{list.hidden === 1 ? "" : "s"}</span>
        {onPress ? <small>Kept safe, back to {shortDate(list.back!)}</small> : <small data-why="">Kept safe. The free plan opens the last {FREE_DAYS}{"\u00a0"}days and day{"\u00a0"}1</small>}
      </span>
      {onPress ? <><span className="log-paid">Premium</span><Chevron /></> : null}
    </>
  );
  return onPress
    ? <button type="button" data-press="row" className="go-row log-row log-older" onClick={onPress}>{words}</button>
    : <button type="button" data-press="row" data-no="" aria-disabled="true" className="go-row log-row log-older">{words}</button>;
}

/**
 * The numbers held under the line (DESIGN.md, section 2: a number is held), each a fact that is said
 * nowhere else over the month: their best score and its day, in the gold of what is earned (where the
 * score over the line is the best, the best before it); their first score, which is what "since day 1"
 * is counted from; and this week's recordings (or this month's, in a week with none yet: a nought is
 * never said). All of them are worked out from every recording there is (lib/log.ts
 * `logSum`), as the line over them is, and one that would only say again the number over the line is
 * not drawn, so they are three, or two.
 *
 * With no `sum` they are still being read: each is there at its size with what it is, and dots where
 * its figure and its day will be (and no best in a visit in which nothing is praised, as `logSum`).
 */
function LogSummary({ sum, quiet = false, now }: { sum: LogSum | null; quiet?: boolean; now: Date }) {
  if (!sum) {
    return (
      <div className="log-sum bento" aria-hidden="true">
        {[["best score", "gold"], ["first score", undefined], ["recordings", undefined]].slice(quiet ? 1 : 0).map(([is, hue]) => (
          <div key={is} className="pane" data-hue={hue}><b className="fig" data-size="m"><Skeleton type="" lines={[44]} /></b><span className="cap">{is}<Skeleton type="" lines={[40]} /></span></div>
        ))}
      </div>
    );
  }
  const { best, first, made: { n, when } } = sum;
  return (
    <div className="log-sum bento" role="group" aria-label="Summary">
      {best ? <div className="pane" data-hue="gold"><b className="fig" data-size={figSize(String(best.score))}>{best.score}</b><span className="cap">{best.old ? "old best" : "best score"}<br />{shortDay(best.at, now)}</span></div> : null}
      {/* the word score stands by a score (COPY-RULES.md), and under it the day "since day 1" is counted from: its date is the first under the line. A first score made on a later day says which. */}
      {first ? <div className="pane"><b className="fig" data-size={figSize(String(first.score))}>{first.score}</b><span className="cap">first score<br />{first.dayOne ? "day\u00a01" : shortDay(first.at, now)}</span></div> : null}
      <div className="pane"><b className="fig" data-size="m">{n}</b><span className="cap">{n === 1 ? "recording" : "recordings"}<br />{when}</span></div>
    </div>
  );
}
