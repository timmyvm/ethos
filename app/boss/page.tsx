"use client";

import { useRouter } from "next/navigation";
import { useCallback, useEffect, useLayoutEffect, useRef, useState, type CSSProperties } from "react";
import { TopicSheet } from "@/components/games/TopicSheet";
import { Paywall } from "@/components/LazyPaywall";
import type { PaywallAsk } from "@/components/Paywall";
import { Flow, FlowBar, FlowBody, Foot, Go } from "@/components/press/Flow";
import { Key, KeyLink } from "@/components/press/Key";
import { Line } from "@/components/press/Line";
import { Stand } from "@/components/press/Stand";
import { Chevron, SwapIcon } from "@/components/press/icons";
import { comeFrom, isComing, leaveAt, leaveCopy } from "@/components/press/carry";
import { still } from "@/components/press/still";
import { Reel, useReel } from "@/components/Reel";
import { ActionRow } from "@/components/settings/Rows";
import { ErrorLine } from "@/components/ui/ErrorState";
import { backRetraces, goBack } from "@/lib/back";
import { BOSS_DONE_LINE, BOSS_RESEARCH_SECONDS, bossCardTopic, takeThisWeek } from "@/lib/boss";
import { beatenThisWeek, BOSS_BEATEN_LINE, coverageOf, lastBossIndex } from "@/lib/boss-fight";
import { fetchProfile, fetchRepSpine, heldPremium, heldSpine, type RepSpine } from "@/lib/client-data";
import { COLD_TOPICS, longTopic, weeklyTopic, type ColdTopic } from "@/lib/cold-topics";
import { SPIN_EARNED, earnedSpin, type SpinEarned } from "@/lib/earned-spin";
import { BOSS_RULE } from "@/lib/games-menu";
import { haptic } from "@/lib/haptics";
import { weekStart } from "@/lib/level";
import { repHref } from "@/lib/rep-config";
import { phoneStore } from "@/lib/store";
import { curly } from "@/lib/typeset";
import { useBackFrom } from "@/lib/use-back-from";
import { useOnline } from "@/lib/use-online";
import { usePaywallReturn } from "@/lib/use-paywall-return";
import { holdAwake } from "@/lib/wake-lock";

/** Free tier: the week's own topic plus two spins a week (DECISIONS #181), and one earned (#539, lib/earned-spin.ts). */
const FREE_SPINS = 2;
const SPINS_KEY = "ethos.boss.spins";
/** Another topic, by the last spin or from all of them: what Premium is asked for, and what is theirs without it. */
const ANY_TOPIC: PaywallAsk = { reason: "The boss library", headline: "Any topic you like", taste: "With Premium, or keep this one.", first: "boss" };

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

/** every one of them stood up is as tall as the next: a point is covered or it is not */
const FULL = [1, 1, 1, 1, 1, 1, 1, 1] as const;

/**
 * The weekly boss: a topic nobody has studied, a page of it to read against the
 * clock, and then explaining it from memory. Two screens, and then the recorder
 * (/rep) has it. The take is scored on delivery by the ordinary engine and
 * checked against the topic's own facts.
 *
 *  - Its facts are what it is made of (lib/boss-fight.ts). He stands on a dot for
 *    each: how many there are, never what. Start sends every dot to the head of its
 *    own fact, and after the recording the ones they covered stand up out of them
 *    (components/result/Points.tsx). The other way to beat it is the one number
 *    beside them, their last boss's.
 *  - Everyone starts on the week's topic. Free gets two spins a week, and one
 *    more earned, and one boss a week; premium runs any topic, any time.
 *  - The first screen says what will happen and in what order, and no clock
 *    (#486, Timothy: "they don't need to know any time frame"). The clock runs
 *    on the reading, where it is of use.
 *  - The facts are on the reading and nowhere before it (#182): being able to
 *    study them for free first would leave nothing to test.
 *  - The reading's end, or "I'm ready", goes straight to the recorder.
 *  - The week and its topic come from the device's clock after mount: this page
 *    is built once for everybody, and a server's week is not the phone's. Until
 *    then its name, its points and how many there are hold their place, unseen: a
 *    number that is about to be another one is never shown.
 *  - A plan or a week that did not load is unknown, and unknown locks nobody out.
 */
export default function BossPage() {
  const router = useRouter();
  const online = useOnline();
  const [topic, setTopic] = useState<ColdTopic | null>(null);
  const [week, setWeek] = useState<string | null>(null);
  const [reading, setReading] = useState(false);
  const [left, setLeft] = useState(BOSS_RESEARCH_SECONDS);
  const [paywall, setPaywall] = useState<PaywallAsk | null>(null);
  /* Back from the Premium sheet's own doors (paywall=1): it opens again where it was. */
  usePaywallReturn(() => setPaywall({ reason: "Premium", first: "boss" }));
  const [premium, setPremium] = useState<boolean | null>(null);
  /** This week's take, which a spent free week opens, and how it went. */
  const [takeId, setTakeId] = useState<string | null>(null);
  const [taken, setTaken] = useState<boolean | null>(null);
  const [went, setWent] = useState<{ index: number; share: number | null } | null>(null);
  const [beaten, setBeaten] = useState(false);
  /** The number to beat, their last boss's: null where this is the first, undefined until it is known. */
  const [last, setLast] = useState<number | null | undefined>(undefined);
  const [library, setLibrary] = useState(false);
  const [spinsUsed, setSpinsUsed] = useState<number | null>(null);
  const [earned, setEarned] = useState<SpinEarned | null>(null);
  const [planFailed, setPlanFailed] = useState(false);
  /** the plan and the week have answered, or have been waited for long enough */
  const [asked, setAsked] = useState(false);
  const [leaving, setLeaving] = useState(false);
  const gone = useRef(false);
  /* Games owns the boss; Today opens it too (`?from=today`). */
  const parent = useBackFrom("games");

  /** Every recording, a few columns of each: this week's take, and the last boss whenever it was. */
  function readWeek(reps: readonly RepSpine[]) {
    const now = new Date();
    const own = weeklyTopic(now);
    setEarned(earnedSpin(reps, now));
    const take = takeThisWeek(reps, now);
    setTakeId(take?.id ?? null);
    setTaken(take !== null);
    setWent(typeof take?.ethos_index === "number" ? { index: take.ethos_index, share: coverageOf(take) } : null);
    setBeaten(beatenThisWeek(reps, now));
    setLast(lastBossIndex(reps));
    /* A taken week opens on the topic its take stored, the one Games and the
       Log name under "Done this week" (#494 review): a spin or a pick takes
       another than the week's. Unless one has already moved it. */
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
    const held = heldSpine();
    if (held) readWeek(held);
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

  const takenThisWeek = taken === true;
  const paid = premium === true;
  const locked = takenThisWeek && premium === false;
  const spinsLeft = Math.max(0, FREE_SPINS + (earned ? 1 : 0) - (spinsUsed ?? 0));

  /* One way on, from the reading's end or "I'm ready". */
  const takeTheFloor = useCallback(() => {
    if (!topic || gone.current) return;
    if (locked) {
      setPaywall({ reason: "You’ve taken this week’s boss", headline: "The weekly boss, any day", taste: "With Premium, or wait for Monday’s.", first: "boss" });
      return;
    }
    gone.current = true;
    setLeaving(true);
    router.push(repHref({ boss: topic.id }));
  }, [topic, locked, router]);

  /* From Games he comes off his key, and is the same one of him; from anywhere else he turns up. */
  const [came] = useState(() => isComing("him"));
  useLayoutEffect(() => comeFrom("him", document.querySelector<HTMLElement>("main .stand .demos")), []);
  /* Where the dots stood when Start was pressed: each goes from there to its own fact, and is past where its words start before they do. */
  const line = useRef<HTMLDivElement>(null);
  const facts = useRef<HTMLUListElement>(null);
  const stood = useRef<DOMRect[]>([]);
  const start = () => {
    if (locked) return takeTheFloor();
    stood.current = Array.from(line.current?.children ?? [], (dot) => dot.getBoundingClientRect());
    /* the dots go to their facts, and the rest of it from over them */
    leaveCopy(line.current?.closest<HTMLElement>(".flow") ?? null, line.current);
    setLeft(BOSS_RESEARCH_SECONDS);
    setReading(true);
  };
  useLayoutEffect(() => {
    if (!reading || still()) return;
    const flights = Array.from(facts.current?.children ?? [], (li, i) => {
      const [dot, from] = [li.firstElementChild as HTMLElement | null, stood.current[i]];
      if (!dot || !from?.width) return null;
      const to = dot.getBoundingClientRect();
      const x = from.left + from.width / 2 - to.left - to.width / 2;
      const y = from.top + from.height / 2 - to.top - to.height / 2;
      return dot.animate([{ transform: `translate(${x}px, ${y}px) scale(${from.width / to.width})` }, { transform: "none" }], { duration: 400, delay: i * 30, fill: "backwards", easing: "cubic-bezier(0.23, 1, 0.32, 1)" });
    });
    return () => flights.forEach((f) => f?.cancel());
  }, [reading]);
  const leave = () => {
    /* and back on to his key, where that is where they are going */
    if (parent.href === "/games") leaveAt("him", document.querySelector("main .stand .demos"));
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
  /* The last three seconds are felt as each one shows (#571). */
  useEffect(() => {
    if (reading && left > 0 && left <= 3) haptic("countdownTick");
  }, [reading, left]);

  /* The reel turns in the title's own place. Until the mount read it holds the
     first topic, unseen, so the server and the first render agree. */
  const shown = topic ?? COLD_TOPICS[0];
  const reel = useReel<ColdTopic>({
    current: shown,
    draw: (excludeId) => {
      const pool = COLD_TOPICS.filter((t) => t.id !== excludeId);
      return pool[Math.floor(Math.random() * pool.length)] ?? COLD_TOPICS[0];
    },
    onLand: setTopic,
  });
  function spinWheel() {
    if (reel.rolling || !topic || !week) return;
    if (!paid && spinsLeft <= 0) {
      setPaywall(ANY_TOPIC);
      return;
    }
    if (!paid) {
      const used = (spinsUsed ?? 0) + 1;
      setSpinsUsed(used);
      writeSpins(week, used);
    }
    reel.spin();
  }

  const clock = `${Math.floor(left / 60)}:${String(left % 60).padStart(2, "0")}`;
  /* how many it has, and how many of them this week's stood up */
  const points = shown.truth.length;
  const stands = locked && went?.share ? Math.round(went.share * points) : 0;

  if (reading && topic) {
    return (
      <Flow data-going={leaving ? "" : undefined}>
        <FlowBar onBack={() => setReading(false)} progress={left / BOSS_RESEARCH_SECONDS} progressLabel="Reading time left" unsaid>
          <span role="timer" aria-label={`${left} seconds of reading left`} data-late={left <= 10 ? "" : undefined} className="read-clock">{clock}</span>
        </FlowBar>
        <FlowBody>
          <h1 className="boss-title" data-long={longTopic(topic.title)}>{topic.title}</h1>
          <ul ref={facts} className="facts">
            {topic.truth.map((t, i) => <li key={t}><i aria-hidden="true" /><span className="rise" style={{ "--i": i + 5 } as CSSProperties}>{curly(t)}</span></li>)}
          </ul>
        </FlowBody>
        <Foot><Go key="ready" onClick={takeTheFloor}>I’m ready</Go></Foot>
      </Flow>
    );
  }

  const spins = premium === false && spinsUsed !== null && taken !== null && !locked;
  /* none left: the same key, and what it opens now is Premium */
  const spent = spins && spinsLeft === 0;
  return (
    <>
      <Flow>
        <FlowBar onBack={leave} label={`Back to ${parent.label}`}>
          {spins ? <p className="tip text-right" style={{ fontSize: 16, lineHeight: "20px" }}>{spinsLeft ? `${spinsLeft} ${spinsLeft === 1 ? "spin" : "spins"} left${earned ? `, ${SPIN_EARNED}` : ""}` : "No spins left this week"}</p> : null}
        </FlowBar>
        <FlowBody>
          <div className="boss-head flex-none" data-long={longTopic(shown.title)}>
            <div className="flex items-start gap-3">
              {/* one line tall or two, as the topic is, and two while it turns, whichever is coming */}
              <h1 className="boss-title min-w-0 flex-1" data-long={longTopic(shown.title)} style={reel.rolling ? undefined : ({ "--reel-cell": "auto" } as CSSProperties)}>
                <Reel state={reel} current={shown} className={topic ? "" : "invisible"} render={(t) => <span className="block">{t.title}</span>} />
              </h1>
              {locked ? null : <Key tone="plain" size="sq" aria-label={spent ? "Another topic, with Premium" : "Spin for another topic"} aria-haspopup={spent ? "dialog" : undefined} felt="spin" disabled={reel.rolling || !topic} onClick={spinWheel} style={spent ? ({ "--on": "var(--royal-ink)" } as CSSProperties) : undefined}><SwapIcon /></Key>}
            </div>
            <p className={reel.rolling || !topic ? "tip invisible" : "tip"}>
              {takenThisWeek ? <>{beaten ? <b className="won">{BOSS_BEATEN_LINE}</b> : <b className="text-good-ink">{BOSS_DONE_LINE}.</b>} <span className="whitespace-nowrap">{locked ? "Next one Monday" : "Another one?"}</span></> : BOSS_RULE}
            </p>
          </div>
          <Stand arrive={!came} pose={!locked ? "focused" : beaten ? "celebrate" : "pleased"} />
          <Line key={shown.id} ref={line} className={topic ? "boss-line" : "boss-line invisible"} bars={FULL} slots={points} to={stands} dot={22} height={locked ? 48 : 22} tone="var(--good)" />
          <div className={topic ? "boss-stakes" : "boss-stakes invisible"}>
            {locked && went ? <>
              {went.share === null ? null : <p className="fact"><b>{stands} of {points}</b>points covered</p>}
              <p className="fact"><b>{went.index}</b>this week’s number</p>
            </> : <>
              <p className="fact"><b>{points}</b>points to cover</p>
              {typeof last === "number" ? <p className="fact"><b>{last}</b>to beat</p> : null}
            </>}
          </div>
          {planFailed && premium === null ? (
            <ErrorLine onRetry={() => void readPlan()} className="py-4">Your plan didn’t load.</ErrorLine>
          ) : (
            <ActionRow
              label="Pick your own topic"
              disabled={premium === null}
              onClick={() => (paid ? setLibrary((v) => !v) : setPaywall(ANY_TOPIC))}
              trailing={<>{premium === false ? <span className="aside font-bold text-royal-ink">Premium</span> : null}<Chevron /></>}
            />
          )}
        </FlowBody>
        <Foot>
          {!online && !locked ? <p role="status" className="text-caption text-ink-2">You’re offline. It’s scored when you’re back.</p> : null}
          {/* one they have deleted took the week all the same (lib/spent.ts), and there is nothing of it to open */}
          {locked
            ? takeId ? <KeyLink href={`/rep/${takeId}?from=boss`}>See how it went</KeyLink> : <Key onClick={leave}>Back to {parent.label}</Key>
            : <Key disabled={reel.rolling || !topic || !(asked || (premium !== null && taken !== null))} onClick={start}>Start reading</Key>}
        </Foot>
      </Flow>
      {library && paid ? <TopicSheet topic={topic} onPick={setTopic} onClose={() => setLibrary(false)} /> : null}
      {paywall ? <Paywall {...paywall} onClose={() => setPaywall(null)} /> : null}
    </>
  );
}
