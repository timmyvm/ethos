"use client";

import { useRouter } from "next/navigation";
import { useCallback, useEffect, useLayoutEffect, useRef, useState, type CSSProperties } from "react";
import { TopicSheet } from "@/components/games/TopicSheet";
import { Paywall } from "@/components/LazyPaywall";
import type { PaywallAsk } from "@/components/Paywall";
import { follow } from "@/components/demos/eyes";
import { Flow, FlowBar, FlowBody, Foot, Go } from "@/components/press/Flow";
import { Key, KeyLink } from "@/components/press/Key";
import { Line, SLOTS } from "@/components/press/Line";
import { SwapKey } from "@/components/press/SwapKey";
import { boxOf, comeFrom, crossTo, flyTo, isComing, leaveAt, leaveCopy, type Box } from "@/components/press/carry";
import { still } from "@/components/press/still";
import { Reel, useReel } from "@/components/Reel";
import { BossRow } from "@/components/result/BossRow";
import { ErrorLine } from "@/components/ui/ErrorState";
import { StandsOn } from "@/components/ui/StandsOn";
import { backRetraces, goBack } from "@/lib/back";
import { BOSS_DONE_LINE, BOSS_RESEARCH_SECONDS, bossCardTopic, takeThisWeek } from "@/lib/boss";
import { beatenThisWeek, coverageOf, lastBossIndex } from "@/lib/boss-fight";
import { asRead, BOSS_RULE, beatsHim, spinsSay, stoodUp, takenLine } from "@/lib/boss-page";
import { fetchProfile, fetchRep, fetchRepSpine, heldPremium, heldSpine, type RepSpine } from "@/lib/client-data";
import { COLD_TOPICS, longTopic, weeklyTopic, type ColdTopic } from "@/lib/cold-topics";
import { earnedSpin } from "@/lib/earned-spin";
import { haptic } from "@/lib/haptics";
import { forgetProfile } from "@/lib/held";
import { weekStart } from "@/lib/level";
import { repHref } from "@/lib/rep-config";
import { bossVerdict } from "@/lib/result-boss";
import { phoneStore } from "@/lib/store";
import { useBackFrom } from "@/lib/use-back-from";
import { useOnSale } from "@/lib/use-on-sale";
import { useOnline } from "@/lib/use-online";
import { usePaywallReturn } from "@/lib/use-paywall-return";
import { useWarm } from "@/lib/use-warm";
import { holdAwake } from "@/lib/wake-lock";

/** Free tier: the week's own topic plus two spins a week (DECISIONS #181), and one earned (#539, lib/earned-spin.ts). */
const FREE_SPINS = 2;
const SPINS_KEY = "ethos.boss.spins";
/** Another topic, by the last spin or from all of them: what Premium is asked for, and what is theirs without it. */
const ANY_TOPIC: PaywallAsk = { reason: "The boss library", headline: "Any topic you like", taste: "With Premium, or keep this one.", first: "boss" };
/** And another of him, in a week that has had its one. */
const ANY_DAY: PaywallAsk = { reason: "You’ve taken this week’s boss", headline: "The weekly boss, any day", taste: "With Premium, or wait for Monday’s.", first: "boss" };
/** The last of the reading, when the clock is as big as it gets and each second of it is felt. */
const LATE_S = 10;
/** px over the key in which there is still him, watching (components/ui/StandsOn.tsx: under a hundred there is nobody) */
const HIS_ROOM = 104;
/** As tall as the room lets him be, and never taller than he is anywhere. Sat down laughing he is a seventh shorter, so what he is drawn in may be that much more. */
const STOOD = "min(326px, 100cqh - 16px, 100cqw)", SAT = "min(366px, (100cqh - 16px) * 1.16, 100cqw * 1.01)";

function readSpins(week: string): number {
  try {
    const raw = phoneStore.getItem(SPINS_KEY);
    if (!raw) return 0;
    const v = JSON.parse(raw) as { week?: string; used?: number };
    return v.week === week ? (v.used ?? 0) : 0;
  } catch {
    return 0;
  }
}

function writeSpins(week: string, used: number): void {
  phoneStore.setItem(SPINS_KEY, JSON.stringify({ week, used }));
}

/** This week's, as it went. With no `id` it has been deleted since, and there is nothing behind it to open. */
interface Taken { id: string | null; index: number | null; share: number | null; beaten: boolean }
function takenIn(reps: readonly RepSpine[], now: Date): Taken | null {
  const take = takeThisWeek(reps, now);
  return take && { id: take.id ?? null, index: take.ethos_index ?? null, share: coverageOf(take), beaten: beatenThisWeek(reps, now) };
}

const him = () => document.querySelector<HTMLElement>("main .demos");
/** He looks at something on the page, until he is told that it is over. The words of it begin at its left. */
function looksAt(what: string) {
  const [he, it] = [him(), document.querySelector(what)];
  if (!he || !it) return;
  const eyes = follow(he), at = boxOf(it);
  eyes.to(at.left + Math.min(90, at.width / 2), at.top + at.height / 2);
  return () => eyes.end();
}
const dotsIn = (el: HTMLElement | null) => Array.from(el?.children ?? []) as HTMLElement[];

/** His points go from the floor to the head of their own facts, or home again: one a dot, each from where it was, in the colour it had. */
function fly(from: readonly { box: Box; tone: string }[], to: readonly HTMLElement[]) {
  if (still()) return () => {};
  const flights = to.map((el, i) => {
    const was = from[i];
    if (!was?.box.width) return null;
    const is = boxOf(el), tone = getComputedStyle(el).backgroundColor;
    const [x, y] = [was.box.left + was.box.width / 2 - is.left - is.width / 2, was.box.top + was.box.height / 2 - is.top - is.height / 2];
    return el.animate([{ transform: `translate(${x}px, ${y}px) scale(${was.box.width / is.width})`, backgroundColor: was.tone }, { transform: "none", backgroundColor: tone }], { duration: 420, delay: i * 30, fill: "backwards", easing: "cubic-bezier(0.23, 1, 0.32, 1)" });
  });
  return () => flights.forEach((f) => f?.cancel());
}

/**
 * The weekly boss: a topic nobody has studied, a page of it to read against the
 * clock, and then explaining it from memory. Then the recorder (/rep) has it. The
 * recording is scored on delivery by the ordinary engine and checked against the
 * topic's own facts.
 *
 *  - He is what the page is. He stands on the floor with his points in front of
 *    him, a dot for each (components/result/BossRow.tsx): how many there are, never
 *    what. Start sends every dot up to the head of its own fact and him down on to
 *    the key, where he watches them read; and after the recording the ones they
 *    covered stand up. Once he is taken this is the same page with the same row as
 *    they left it, and him beaten behind it, or not.
 *  - Everyone starts on the week's topic. Free gets two spins a week, and one
 *    more earned, and one boss a week; premium runs any topic, any time. The topic
 *    they had before a spin is one press away, and costs nothing.
 *  - The first screen says what will happen and in what order, and no clock
 *    (#486, Timothy: "they don't need to know any time frame"). The clock runs
 *    on the reading, where it is of use.
 *  - The facts are on the reading and nowhere before it (#182): being able to
 *    study them for free first would leave nothing to test.
 *  - The reading's end, or "I'm ready", goes straight to the recorder.
 *  - The week and its topic come from the device's clock after mount: this page
 *    is built once for everybody, and a server's week is not the phone's. Until
 *    then its name and how many points it has hold their place, unseen: a number
 *    that is about to be another one is never shown.
 *  - A plan or a week that did not load is unknown, and unknown locks nobody out.
 *  - Where nothing is for sale nothing here says that anything is (lib/app-money.ts).
 */
export default function BossPage() {
  const router = useRouter();
  const online = useOnline();
  const onSale = useOnSale();
  /* What this visit already read is on the screen in its first frame, him with it: off his key in Games he is beaten all the way here, or not. */
  const warm = useWarm();
  const [held] = useState(() => (warm ? heldSpine() : null));
  const [topic, setTopic] = useState<ColdTopic | null>(() => (warm ? bossCardTopic(held, new Date()) : null));
  const [week, setWeek] = useState<string | null>(null);
  const [reading, setReading] = useState(false);
  const [left, setLeft] = useState(BOSS_RESEARCH_SECONDS);
  /** the Premium sheet, and what they came for, which is done once they are in */
  const [selling, setSelling] = useState<{ ask: PaywallAsk; then?: () => void } | null>(null);
  /* Back from the Premium sheet's own doors (paywall=1): it opens again where it was. */
  usePaywallReturn(() => setSelling({ ask: ANY_TOPIC }));
  const [premium, setPremium] = useState<boolean | null>(() => (warm ? heldPremium() : null));
  /** This week's, once it is known whether there is one: a spent free week has only how it went. */
  const [taken, setTaken] = useState<Taken | null | undefined>(() => (held ? takenIn(held, new Date()) : undefined));
  /** which of his points they covered, asked of the recording itself; "no" where it would not say */
  const [covered, setCovered] = useState<{ of: string; points: readonly number[] | "no" } | null>(null);
  /** he is taken, and they are on another */
  const [again, setAgain] = useState(false);
  /** The number to beat, their last boss's: null where this is the first, undefined until it is known. */
  const [last, setLast] = useState<number | null | undefined>(() => (held ? lastBossIndex(held) : undefined));
  const [library, setLibrary] = useState(false);
  const [spinsUsed, setSpinsUsed] = useState<number | null>(null);
  const [earned, setEarned] = useState(false);
  /** the topic they had before this one: it is theirs still, and costs nothing */
  const [before, setBefore] = useState<ColdTopic | null>(null);
  const [planFailed, setPlanFailed] = useState(false);
  /** the plan and the week have answered, or have been waited for long enough */
  const [asked, setAsked] = useState(false);
  const gone = useRef(false);
  /* Games owns the boss; Today opens it too (`?from=today`). */
  const parent = useBackFrom("games");

  /** Every recording, a few columns of each: this week's take, and the last boss whenever it was. */
  function readWeek(reps: readonly RepSpine[]) {
    const now = new Date();
    const own = weeklyTopic(now);
    setEarned(earnedSpin(reps, now) !== null);
    setTaken(takenIn(reps, now));
    setLast(lastBossIndex(reps));
    /* A taken week opens on the topic its take stored, the one Games and the
       Log name (#494 review): a spin or a pick takes another than the week's.
       Unless one has already moved it. */
    const stored = bossCardTopic(reps, now);
    setTopic((t) => (t === null || t.id === own.id ? stored : t));
  }
  function readPlan() {
    setPlanFailed(false);
    return fetchProfile()
      .then((p) => setPremium(p?.premium ?? false))
      // Unknown, not free: a failed read never locks a paying account, nor offers it what it has.
      .catch(() => setPlanFailed(true));
  }
  /* The phone's own week, and what this visit already knows, before the first paint. */
  useLayoutEffect(() => {
    const thisWeek = weekStart(new Date()).toISOString().slice(0, 10);
    setTopic(weeklyTopic());
    setWeek(thisWeek);
    setSpinsUsed(readSpins(thisWeek));
    const plan = heldPremium();
    if (plan !== null) setPremium(plan);
    const kept = heldSpine();
    if (kept) readWeek(kept);
  }, []);
  useEffect(() => {
    // Unknown, not taken: a failed read never locks the week.
    const week = fetchRepSpine().then(readWeek).catch(() => {});
    let live = true;
    const known = () => { if (live) setAsked(true); };
    void Promise.all([readPlan(), week]).then(known);
    /* Nobody waits long to be told they may start. */
    const id = window.setTimeout(known, 1800);
    return () => { live = false; window.clearTimeout(id); };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const takenThisWeek = !!taken;
  const paid = premium === true;
  /** Another one this week. A plan that did not load locks nobody out of what they may have paid for. */
  const mayAgain = paid || (premium === null && planFailed);
  const locked = takenThisWeek && premium === false;
  /** how it went, until Monday, or until they are on another */
  const done = takenThisWeek && !again;
  const takeId = taken?.id ?? null;
  const spinsLeft = Math.max(0, FREE_SPINS + (earned ? 1 : 0) - (spinsUsed ?? 0));

  useEffect(() => {
    if (!takeId) return;
    let live = true;
    const say = (points: readonly number[] | "no") => { if (live) setCovered({ of: takeId, points }); };
    fetchRep(takeId).then((r) => say(r?.accuracy?.covered ?? "no")).catch(() => say("no"));
    return () => { live = false; };
  }, [takeId]);

  /* One way on, from the reading's end or "I'm ready". */
  const takeTheFloor = useCallback(() => {
    if (!topic || gone.current) return;
    /* the week turned out to be taken while they read: this is the page about that */
    if (locked && !again) return setReading(false);
    gone.current = true;
    crossTo("/rep");
    router.push(repHref({ boss: topic.id }));
  }, [topic, locked, again, router]);

  /* From Games he comes off his key, and is the same one of him; from anywhere else he turns up. */
  useLayoutEffect(() => { if (isComing("him")) comeFrom("him", him()); }, []);
  /* Where his points stood when Start was pressed: each goes from there to its own fact, and home again if they go back. */
  const row = useRef<HTMLDivElement>(null);
  const facts = useRef<HTMLUListElement>(null);
  const stood = useRef<{ box: Box; tone: string }[]>([]);
  const turn = (to: boolean) => {
    const from = to ? dotsIn(row.current) : dotsIn(facts.current).map((li) => li.firstElementChild as HTMLElement);
    stood.current = from.map((el) => ({ box: boxOf(el), tone: getComputedStyle(el).backgroundColor }));
    leaveAt("him", him());
    /* the dots and he are on both, and the rest of it goes from over them */
    leaveCopy((row.current ?? facts.current)?.closest<HTMLElement>(".flow") ?? null, him(), ...from);
    if (to) setLeft(BOSS_RESEARCH_SECONDS);
    setReading(to);
  };
  /* All of it is on the phone at once, because there is a clock on it. The facts step down one size to leave him a place to stand; where that is not enough he is the one who goes, and they are as big as they can all be. */
  const reads = useRef<HTMLDivElement>(null);
  useLayoutEffect(() => {
    const box = reads.current, words = box?.firstElementChild as HTMLElement | null | undefined, room = words?.nextElementSibling;
    if (!reading || !box || !words || !room) return;
    const fits = (step: number, his: number) => { box.dataset.step = String(step); return words.scrollHeight <= words.clientHeight + 1 && room.clientHeight >= his; };
    const fit = () => { const his = [0, 1].some((step) => fits(step, HIS_ROOM)); box.toggleAttribute("data-alone", !his); if (!his) [0, 1, 2, 3].some((step) => fits(step, 0)); };
    fit();
    window.addEventListener("resize", fit);
    return () => window.removeEventListener("resize", fit);
  }, [reading]);
  const turned = useRef(false);
  useLayoutEffect(() => {
    if (!turned.current) { turned.current = true; return; }
    comeFrom("him", him());
    return fly(stood.current, reading ? dotsIn(facts.current).map((li) => li.firstElementChild as HTMLElement) : dotsIn(row.current));
  }, [reading]);
  const leave = () => {
    /* and back on to his key, where that is where they are going */
    if (parent.href === "/games") leaveAt("him", him());
    if (backRetraces(parent.href)) goBack();
    else router.push(parent.href);
  };

  useEffect(() => {
    if (!reading) return;
    const t = setInterval(() => setLeft((s) => Math.max(0, s - 1)), 1000);
    return () => clearInterval(t);
  }, [reading]);
  /* Reading is ninety seconds of not touching the phone: the screen stays awake for it (#440). */
  useEffect(() => (reading ? holdAwake() : undefined), [reading]);
  useEffect(() => {
    if (reading && left === 0) takeTheFloor();
  }, [reading, left, takeTheFloor]);
  /* The last ten seconds are felt as each one shows, and he looks up at them. */
  const late = reading && left <= LATE_S;
  useEffect(() => {
    if (!late || left === 0) return;
    haptic("countdownTick");
  }, [late, left]);
  useEffect(() => (late ? looksAt("main .read-clock") : undefined), [late]);

  /* The reel turns in the title's own place. Until the mount read it holds the
     first topic, unseen, so the server and the first render agree. */
  const shown = topic ?? COLD_TOPICS[0];
  const draw = (excludeId: string | null) => {
    const pool = COLD_TOPICS.filter((t) => t.id !== excludeId);
    return pool[Math.floor(Math.random() * pool.length)] ?? COLD_TOPICS[0];
  };
  const spun = useReel<ColdTopic>({ current: shown, draw, onLand: setTopic });
  /* the one they had is no surprise, and does not take as long */
  const home = useReel<ColdTopic>({ current: shown, draw, onLand: setTopic, quick: true });
  const reel = home.rolling ? home : spun;
  /** another one is on its way, and this one is the one to go back to */
  const bring = (how: () => void) => { setBefore(shown); how(); };
  function spinWheel() {
    if (reel.rolling || !topic || !week) return;
    if (!paid && spinsLeft <= 0) return onSale ? setSelling({ ask: ANY_TOPIC, then: () => bring(spun.spin) }) : undefined;
    if (!paid) {
      const used = (spinsUsed ?? 0) + 1;
      setSpinsUsed(used);
      writeSpins(week, used);
    }
    bring(spun.spin);
  }
  const pick = (t: ColdTopic) => { if (t.id !== shown.id) setBefore(shown); setTopic(t); };
  /* He watches it go by. */
  useEffect(() => (reel.rolling ? looksAt("main .boss-title") : undefined), [reel.rolling]);

  const clock = `${Math.floor(left / 60)}:${String(left % 60).padStart(2, "0")}`;
  const points = shown.truth.length;
  /* one with more points than the last, or fewer: they make room for each other. And what stood up for the last one lies down for the next */
  const spaced = useRef<Box[]>([]);
  useLayoutEffect(() => {
    /* back from the reading they come from there */
    if (reading) { spaced.current = []; return; }
    flyTo(spaced.current, dotsIn(row.current));
    const id = window.setTimeout(() => { spaced.current = dotsIn(row.current).map(boxOf); }, 460);
    return () => window.clearTimeout(id);
  }, [points, reading, done]);

  if (reading && topic) {
    /* Nobody has spoken yet, so what is left of the time is dots and no voice. And all that is here but the facts is on the recorder too, which is next: the row of dots, the topic, him and the key. So they go by the names they have there, and get there by themselves (components/press/carry.ts). */
    const rest = left / BOSS_RESEARCH_SECONDS;
    return (
      <Flow data-boss="reading">
        <FlowBar onBack={() => turn(false)}>
          <Line className="walk-line flex-1" height={26} dot="clamp(2.5px, 1.4vw - 2px, 3.5px)" bars={[]} to={Math.max(1, Math.round(rest * SLOTS))} progress={rest} label="Reading time left" />
          <span role="timer" aria-label={`${left} seconds of reading left`} data-late={late ? "" : undefined} className="read-clock">{clock}</span>
        </FlowBar>
        <div ref={reads} className="flow-stands boss-reads minute shelf">
          <div className="flow-stands-words">
            <h1 className="topic" data-boss="" data-long={longTopic(topic.title)}><span className="keeps"><span>{topic.title}</span></span></h1>
            <ul ref={facts} className="facts">
              {topic.told.map((t, i) => <li key={t}><i aria-hidden="true" /><span className="rise" style={{ "--i": i + 5 } as CSSProperties}>{asRead(t)}</span></li>)}
            </ul>
          </div>
          <StandsOn pose="focused"><Go key="ready" onClick={takeTheFloor}>I’m ready</Go></StandsOn>
        </div>
      </Flow>
    );
  }

  const spins = premium === false && spinsUsed !== null && taken !== undefined && !done;
  /* none left: where more can be had the key still opens the way to them, and where it cannot it is down */
  const spent = spins && spinsLeft === 0;
  const known = asked || (premium !== null && taken !== undefined);
  /* it was taken, and what is left of it cannot say how it went: his points were never checked, or it has been deleted */
  const unsaid = done && !taken?.beaten && (!takeId || taken?.share == null);
  const up = done ? stoodUp({ covered: covered?.of === takeId && covered.points !== "no" ? covered.points : null, share: taken?.share ?? null, of: points, gaveUp: covered?.points === "no" }) : [];
  return (
    <>
      <Flow data-boss={done ? (taken?.beaten ? "beaten" : "standing") : "open"}>
        <FlowBar onBack={leave} label={`Back to ${parent.label}`} />
        {/* all of it is always there, because he gives way: nothing scrolls, and he may stand over the edge of it */}
        <FlowBody style={{ overflowY: "visible", paddingBottom: done ? 4 : undefined }}>
          {done ? (
            <div className="boss-head" data-done="">
              <h1 className="boss-title" data-won={taken?.beaten ? "" : undefined}>{unsaid ? (takeId ? bossVerdict({ beaten: false, checked: false }) : BOSS_DONE_LINE) : bossVerdict({ beaten: !!taken?.beaten })}</h1>
              <p className="tip">{takenLine({ title: shown.title, covered: taken?.share == null ? null : Math.round(taken.share * points), of: points, counts: unsaid ? taken?.index : null }).map((s) => <span key={s} className="inline-block whitespace-pre-wrap">{s} </span>)}</p>
            </div>
          ) : (
            <div className="boss-head" data-long={longTopic(shown.title)}>
              <div className="min-w-0">
                {/* one line tall or two, as the topic is, and two while it turns, whichever is coming */}
                <h1 className="boss-title" data-long={longTopic(shown.title)} style={reel.rolling ? undefined : ({ "--reel-cell": "auto" } as CSSProperties)}>
                  <Reel state={reel} current={shown} className={topic ? "" : "invisible"} render={(t) => <span className="block">{t.title}</span>} />
                </h1>
                <p className={reel.rolling || !topic ? "tip invisible" : "tip"}>
                  {/* they have read what to do by the time they turn it */}
                  {before ? <button type="button" className="text-link" onClick={() => bring(() => home.back(before))}>{`Back to ${before.title}`}</button> : BOSS_RULE}
                </p>
              </div>
              <div className="boss-swap">
                <SwapKey label={spent ? (onSale ? "Another topic, with Premium" : "Another topic") : "Spin for another topic"} aria-haspopup={spent && onSale ? "dialog" : undefined} disabled={reel.rolling || !topic || (spent && !onSale)} onClick={spinWheel} />
                {spins ? <p key={spinsLeft} className={`boss-left ${spent && onSale ? "text-royal-ink" : ""}`} aria-live="polite">{spinsSay(spinsLeft, onSale)}</p> : null}
              </div>
            </div>
          )}
          <div className="boss-room" data-gap-stage="">
            <BossRow of={points} up={up} pose={!done ? "focused" : unsaid ? "neutral" : taken?.beaten ? "beaten" : "smug"} tall={done && taken?.beaten ? SAT : STOOD} dots={row} className={topic ? "" : "unread"} />
          </div>
          {done ? null : <p className={topic && !reel.rolling ? "boss-beats" : "boss-beats invisible"}>{beatsHim(points, last).map((s) => <span key={s}>{s} </span>)}</p>}
        </FlowBody>
        <Foot>
          {!online && !done ? <p role="status" data-says="offline" className="text-caption text-ink-2">You’re offline. It sends itself when you’re online.</p> : null}
          {/* one they have deleted took the week all the same (lib/spent.ts), and there is nothing of it to open */}
          {done
            ? takeId ? <KeyLink href={`/rep/${takeId}?from=boss`}>See how it went</KeyLink> : <Key onClick={leave}>Back to {parent.label}</Key>
            : <Key disabled={reel.rolling || !topic || !known} wants={reel.rolling ? "Spinning" : undefined} onClick={() => turn(true)}>Start reading</Key>}
          {planFailed && premium === null && !done
            ? <ErrorLine onRetry={() => readPlan()} className="min-h-11 pt-2.5 text-center">Your plan didn’t load.</ErrorLine>
            : done
              ? mayAgain ? <Key tone="quiet" onClick={() => { setAgain(true); bring(spun.spin); }}>Take another one</Key> : locked && onSale ? <Key tone="quiet" className="text-royal-ink" aria-haspopup="dialog" onClick={() => setSelling({ ask: ANY_DAY, then: () => { setAgain(true); bring(spun.spin); } })}>Another one with Premium</Key> : null
              : paid ? <Key tone="quiet" aria-haspopup="dialog" onClick={() => setLibrary(true)}>Pick a topic</Key> : premium === false && onSale ? <Key tone="quiet" className="text-royal-ink" aria-haspopup="dialog" onClick={() => setSelling({ ask: ANY_TOPIC, then: () => setLibrary(true) })}>Any topic with Premium</Key> : null}
        </Foot>
      </Flow>
      {library && paid ? <TopicSheet topic={topic} onPick={pick} onSpin={spinWheel} onClose={() => setLibrary(false)} /> : null}
      {selling ? <Paywall {...selling.ask} onIn={() => { forgetProfile(); void readPlan(); }} onUnlocked={() => { setSelling(null); selling.then?.(); }} onClose={() => setSelling(null)} /> : null}
    </>
  );
}
