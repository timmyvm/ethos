"use client";

import Link from "next/link";
import { Suspense, useEffect, useLayoutEffect, useMemo, useRef, useState, type CSSProperties, type ReactNode } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { AiConsentGate } from "@/components/AiConsentGate";
import type { DemosHandle } from "@/components/demos/Demos";
import { TailSheet } from "@/components/demos/TailSheet";
import { PriceDropSheet } from "@/components/LazyPaywall";
import { LessonsSheet } from "@/components/lessons/LessonsSheet";
import { OutboxLandedToast, useUnheard } from "@/components/OutboxRetry";
import { Reel, useReel } from "@/components/Reel";
import { crossTo, isCrossing, leaveStep } from "@/components/press/carry";
import { Flow } from "@/components/press/Flow";
import { SwapKey } from "@/components/press/SwapKey";
import { Face, art } from "@/components/press/art";
import { Chevron } from "@/components/press/icons";
import { Mic } from "@/components/press/brand";
import { PencilIcon } from "@/components/press/icons";
import { useSecondTap } from "@/components/press/second-tap";
import { still } from "@/components/press/still";
import { Disc } from "@/components/record/Disc";
import { Groove as OneRecord } from "@/components/record/Groove";
import { Mini } from "@/components/record/Mini";
import { UmsKey, useStoredUms } from "@/components/result/UmsKey";
import { ErrorLine } from "@/components/ui/ErrorState";
import { Skeleton } from "@/components/ui/Skeleton";
import { NAME_PAGE, resting } from "@/lib/account-gate";
import { saidYes } from "@/lib/ai-consent";
import { readOnboarding } from "@/lib/answers";
import { bossCardTopic, takeThisWeek } from "@/lib/boss";
import { againLabel, askLine, bossWords, dayOf, daysWords, doneWords, failedWords, frozenWords, keptWords, lastScore, lastSpokeOn, leftToday, lessonWords, localDay, offlineWords, rowOf, signLabel, signWords, spentWords, spokenOn, talkLabel, talkNow, todayWords, unheardWords, waitingWords, weekStrip, whoseWords, type RowKind } from "@/lib/home";
import { keptHref, waitingState } from "@/lib/home-modes";
import { recordingHref } from "@/lib/late-show";
import { groovesOf, isOnRecord, isWhole, lifeOf, skillOf } from "@/lib/life";
import { haptic } from "@/lib/haptics";
import { DAILY_GRANT } from "@/lib/metering";
import { lastTopicOf } from "@/lib/next-practice";
import { bossIsNew, saidToday, sayToday } from "@/lib/once-a-day";
import { BAND, PER_RECORD, onRecord, type Groove } from "@/lib/record";
import { againHref, repHref } from "@/lib/rep-href";
import { isFresh, spendFresh } from "@/lib/result-fresh";
import { playSound } from "@/lib/sound";
import { drawFor, noteShown } from "@/lib/topic-walk";
import { TOPICS, fitsPool, topicById, type Topic as Subject } from "@/lib/topics";
import { curly } from "@/lib/typeset";
import { authHref } from "@/lib/use-paywall-return";
import { usePlan, usePriceDrop } from "@/lib/use-plan";
import { firstRecordingHref, startsFor } from "@/lib/welcome-steps";
import { Row, RowWaiting } from "./Row";
import { ShelfSheet, type GoldRecord } from "./ShelfSheet";
import { Topic } from "./Topic";
import { useToday } from "./useToday";

/**
 * Today. One thing on it: a topic, and the record, which is the key that starts
 * today's recording (docs/duo/plan.md, 1a). Every recording they have made is a
 * groove on it, so where they have got to is what they press.
 *
 * While there is something left to say today the record is lit, and it is the only orange
 * on the page. Once there is not, it goes white and the topic goes: that is a day that is
 * done (lib/home.ts `leftToday`).
 *
 * Nothing scrolls and nothing is under the fold: the words take what they need, the
 * row and the tabs take theirs, and the record is as big as what is left. What is in
 * the row is one thing at a time, in the order lib/home.ts has.
 */

/** A topic they swapped to and the ones they swapped it for, for as long as the practice it is for is the next one: it is still there when they come back from another tab. */
let swapped: { on: string; topic: string; before: string[] } | null = null;
/** So many of them can be gone back to. */
const BACK = 8;
/** How long he looks at the words from when they begin to run: they run for half a second, and then there is one to read. */
const READS_MS = 1150;
/** The newest recording this page has drawn: a newer one, made just now, is one they have come from. */
let seen: string | null = null;
/** They went from here to record. */
let went = false;
const JUST_NOW_MS = 5 * 60_000;
/** "Put your name on it", and back here (app/welcome/name). */
const KEEP_THEM = authHref("signup", "/").replace(/^\/signup/, NAME_PAGE);
const NOTHING: readonly Groove[] = [];
const WEEK_WAIT = ["S", "M", "T", "W", "T", "F", "S"].map((label, i) => ({ key: `w${i}`, label, spoken: false, today: false }));
/** With nothing known about what is next, something anybody can talk about, for no lesson. */
const ANY = topicById("t2")!;
/** And as many rings of dots as say that there is something there, where nobody knows how much. */
const SOME = BAND;

/** `/?lessons` is the lessons, open: /lessons and /path come here (app/lessons/page.tsx), and so does every link back to them. */
function OpenedOn({ onLessons }: { onLessons: () => void }) {
  const asked = useSearchParams().has("lessons");
  const open = useRef(onLessons);
  open.current = onLessons;
  useEffect(() => { if (asked) open.current(); }, [asked]);
  return null;
}

/** What the record says: a picture of it, over the word. */
const Label = ({ picture, children }: { picture: ReactNode; children: string }) => <span data-two={children.includes(" ") ? "" : undefined}>{picture}<span>{children}</span></span>;

export function Today() {
  const router = useRouter();
  const t = useToday();
  const { spine, said, now, me } = t;
  const [sheet, setSheet] = useState<"lessons" | "shelf" | "tail" | null>(null);
  /* The month the price steps down: a sheet over this, held back while anything else is up. */
  const plan = usePlan();
  const drop = usePriceDrop(plan.view, sheet === null);

  /* ------------------------------------------------ what is on it, and what is next */
  const known = !t.reading && spine !== null && said !== null;
  const life = useMemo(() => (known ? lifeOf(spine, { focus: me.focus, weakest: said.weakest }) : null), [known, spine, said, me.focus]);
  const grooves = useMemo(() => (life && said ? groovesOf(life.on, said.rows, life.beaten) : NOTHING), [life, said]);
  /* how many there are, where that is all the phone can say of them */
  const count = known || t.counted === null ? null : onRecord(t.counted);
  const unread = known ? null : (count?.cut ?? SOME);
  /* only the last gold one is seen from the front, and only its own grooves are ever drawn on it */
  const golds = useMemo(() => (life && said ? life.golds.map((ids, i) => (i === life.golds.length - 1 ? groovesOf(ids, said.rows) : NOTHING)) : Array.from({ length: count?.gold ?? 0 }, () => NOTHING)), [life, said, count?.gold]);
  const none = known && life!.recordings === 0;
  const full = life?.cut === PER_RECORD;

  const last = useMemo(() => (spine ? lastTopicOf(spine, me.pool) : null), [spine, me.pool]);
  const on = life ? `${life.next.lesson.id}:${life.next.practice}` : "any";
  const [swap, setSwap] = useState(swapped);
  const mine = swap?.on === on ? swap : null;
  const subjectOf = (asked: string | null) => {
    /* Until they have talked, it is the one they picked at the end of the first run, for as long as they picked it. Somebody whose nerve went at the mic does not come back to something harder. */
    const kept = none && !asked ? readOnboarding() : null;
    const pick = kept?.start ? startsFor(kept.answers.goal)[kept.start] : null, picked = pick && topicById(pick.topic);
    if (kept?.start && pick && picked) return { topic: picked, seconds: pick.seconds, href: `${firstRecordingHref(kept.answers, kept.start)}&back=%2F` };
    const talk = life && now ? talkNow(life.next, spine!, now, { pool: me.pool, swap: asked, goal: me.goal }) : null, topic = talk?.talk.topic ?? topicById(asked) ?? ANY;
    return { topic, seconds: undefined, href: talk?.href ?? repHref({ topic: topic.id, ready: true, back: "/" }) };
  };
  const is = subjectOf(mine?.topic ?? null);

  /* Another one: any they have not been shown lately, and never the one they have just talked about. Six go past on the way, and only what it stops on has been shown. */
  const pool = useMemo(() => TOPICS.filter((x) => fitsPool(x, me.pool) && x.id !== last), [me.pool, last]);
  const back = useRef(false);
  const reel = useReel<Subject>({
    quick: true,
    current: is.topic,
    draw: (not) => drawFor(pool, not),
    onLand: (topic) => {
      const before = mine?.before ?? [];
      swapped = { on, topic: topic.id, before: back.current ? before.slice(0, -1) : [...before, is.topic.id].slice(-BACK) };
      if (!back.current) noteShown(pool, is.topic.id, topic.id);
      setSwap(swapped);
    },
  });
  const before = topicById(mine?.before.at(-1));
  /* He lifts his head, watches them go by, and reads the one it stops on. */
  const he = useRef<DemosHandle>(null);
  const words = useRef<HTMLDivElement>(null);
  const [reads, setReads] = useState(0);
  const reading = () => { if (!still()) setReads((n) => n + 1); };
  const another = () => { back.current = false; reading(); reel.spin(); };
  const again = () => { if (!before) return; back.current = true; reading(); reel.back(before); };
  useEffect(() => {
    const box = words.current?.getBoundingClientRect();
    if (!reads || !box) return;
    let raf = 0;
    const t0 = performance.now(), x = box.left + box.width * 0.36;
    const step = (t: number) => {
      const p = Math.min(1, (t - t0) / READS_MS);
      he.current?.look(x, box.bottom - box.height * 0.8 * p);
      if (p < 1) raf = requestAnimationFrame(step);
      else { he.current?.look(null); setReads(0); }
    };
    raf = requestAnimationFrame(step);
    return () => { cancelAnimationFrame(raf); };
  }, [reads]);
  /* pressed before it has stopped, it opens the one it is stopping on */
  const next = reel.coming ? subjectOf(reel.coming.id) : is;

  /* ------------------------------------------------------------------ the day */
  const day = spine && now ? dayOf(lastSpokeOn(spine), now) : "none";
  const score = useMemo(() => lastScore(spine ?? []), [spine]);
  const run = t.streak?.current ?? 0;
  const spokeToday = day === "spoken";
  const today = now ? localDay(now) : null;
  const { waiting, kept } = t;
  const unheard = useUnheard();
  /** made today and not sent yet: it counts from when it was made */
  const heldToday = waiting && today === localDay(new Date(waiting.at)) ? waiting : null;
  const spoken = said && now ? spokenOn(said.rows, now) : 0;
  /* the support line has just come up for what they said: they are asked for nothing, not even a name, and nothing is lit at them */
  const quiet = resting() && spokeToday;
  const left = known ? leftToday({ signs: t.signs && !quiet, spoken: spoken + (heldToday ? (heldToday.seconds ?? 60) : 0), minutes: me.minutes, saves: t.saves }) : "lit";
  const deck = left === "done" || quiet ? "done" : "lit";
  /* and the tab this page is under goes out with it (app/globals.css, `data-day-done`) */
  useEffect(() => { if (known) document.documentElement.toggleAttribute("data-day-done", deck === "done"); }, [known, deck]);

  /* Straight from a recording, the record is still down, and comes up ready for the next. It has to be known in the render that first draws it. */
  const newest = life?.on.at(-1) ?? null;
  const came = useRef({ id: null as string | null, just: false });
  if (newest && newest !== came.current.id) came.current = { id: newest, just: newest !== seen && Math.abs(Date.now() - Date.parse(spine!.find((r) => r.id === newest)!.created_at)) < JUST_NOW_MS };
  const rise = came.current.just;
  /* and in the morning it is last night's: a page can be left open */
  const justNow = rise && spokeToday;
  useEffect(() => { if (newest) seen = newest; }, [newest]);
  /* From the recorder, or from the record they have just seen it cut into: this is that one, still where it was (components/press/carry.ts). */
  const [carried] = useState(() => isCrossing("/"));
  /* Straight from what came of a recording there has been no page about the record: it is cut into this one as they look (components/record/Disc.tsx, lib/result-fresh.ts), and only then is it said which it is. After words the support line came up for nothing is made of it. */
  const [made] = useState(isFresh);
  const fresh = newest !== null && newest === made && !quiet ? newest : null;
  const [itsOn, setItsOn] = useState(false);
  const cuts = fresh !== null && !itsOn && !still();
  useEffect(() => { if (fresh) spendFresh(); }, [fresh]);
  const isOn = () => { setItsOn(true); if (still()) return; playSound("ding"); haptic("ding"); };
  /* Home from the recorder with one that could not be sent, the phone takes a moment to say so. Until it has, nothing is asked of them: it would only be taken back. */
  const [home] = useState(() => went && !carried);
  useEffect(() => { went = false; }, []);
  const unsure = home && !t.asked ? "" : undefined;
  /* Where they have been looking at dots, what those stood for comes up out of them, and nothing is made of its coming. On a fresh open the way in has been over them (components/Splash.tsx). */
  const waited = useRef(false);
  useEffect(() => { if (unread !== null && !document.documentElement.hasAttribute("data-splash")) waited.current = true; }, [unread]);
  /* The first they see of a day that is not done yet, the record is lit as they look: once a day, and it is the day that says which. */
  const [lights, setLights] = useState<string | null>(null);
  const open = known && left === "lit" && !quiet && !spokeToday ? today : null;
  useLayoutEffect(() => {
    if (!open || !now || carried || saidToday("lit", now)) return;
    if (bossIsNew(now)) sayToday("week", now);
    sayToday("lit", now);
    if (!waited.current) setLights(open);
    // the day, and not the minute it is read again in
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open, carried]);
  /* that was this time. A page that is left open is lit in the morning like any other. */
  useEffect(() => { if (known) waited.current = false; }, [known]);

  /* a finger that rests on a ring is told whose it is */
  const whose = (ring: number) => whoseWords(spine!.find((r) => r.id === life!.on[ring])!, now!);

  /* ------------------------------------------------------------------ pressing it */
  const href = left === "sign" ? KEEP_THEM : next.href;
  const [going, setGoing] = useState(false);
  const flow = useRef<HTMLElement>(null);
  /* the number stands where the recorder's cross stood: the second half of a double tap on that is not a press on this */
  const second = useSecondTap();
  useEffect(() => { if (known) router.prefetch(href); }, [known, href, router]);
  useEffect(() => {
    if (!going) return;
    /* a page that never comes must not leave it down for good, nor what was let go of for it */
    const id = window.setTimeout(() => {
      setGoing(false);
      flow.current?.querySelectorAll("[data-stays]").forEach((e) => e.removeAttribute("data-stays"));
      for (const a of flow.current?.getAnimations({ subtree: true }) ?? []) if (a.effect?.getTiming().fill === "forwards") a.cancel();
    }, 6000);
    return () => window.clearTimeout(id);
  }, [going]);
  /** The microphone, from the row that says they can talk anyway: the same way there as the record's. */
  const talks = { href: next.href, onGo: () => { went = true; crossTo("/rep"); } };
  const go = () => {
    setGoing(true);
    heard.ums.stop();
    /* it is the record they are going to sign, so it goes with them, and all that is round it stays here */
    if (left === "sign") { leaveStep(flow.current, "record"); crossTo(NAME_PAGE); router.push(href); return; }
    went = true;
    crossTo("/rep"); router.push(href);
  };

  /* ------------------------------------------------------------- one thing in the row */
  const boss = spine && now && !none && !takeThisWeek(spine, now) ? bossCardTopic(spine, now).title : null;
  /* as it was when they first saw this page today, before it said anything itself */
  const isNew = useRef({ day: "", is: false });
  if (now && today && isNew.current.day !== today) isNew.current = { day: today, is: bossIsNew(now) };
  const todays = spine && today ? spine.filter((r) => isOnRecord(r) && localDay(new Date(r.created_at)) === today) : [];
  const mostRecent = known ? (said.rows.find((r) => r.id === newest) ?? null) : null;
  const own = todays.length && !resting() ? mostRecent : null;
  const kind: RowKind = rowOf({
    unheard: !!unheard.landing,
    waiting: !!waiting,
    kept: !!kept,
    failed: t.failed,
    frozen: t.rescued > 0,
    spent: t.premium === false && (t.used ?? 0) >= DAILY_GRANT,
    offline: !t.online,
    boss: !!boss && !justNow && isNew.current.is && left !== "sign",
    today: !!own,
  });
  /* every um of it, from the row: he has his headphones on for as long as they go by, and nods at each */
  const plays = kind === "today" ? own : null;
  const heard = useStoredUms(useMemo(() => plays && { id: plays.id, duration_s: plays.duration_s, fillers: [...(plays.fillers ?? [])] }, [plays]));
  const { run: um } = heard.ums;
  useEffect(() => { if (um) he.current?.beat("nod"); }, [um]);

  const skill = life ? skillOf(life.next.skill) : null;
  const lessons = () => setSheet("lessons");
  const row = (): ReactNode => {
    switch (kind) {
      case "unheard": return <Row look="unheard" {...unheardWords(unheard.landing!.seconds)} onGo={unheard.done} href={againHref(unheard.landing!.lessonId ?? null)} />;
      case "waiting": {
        const { seconds, consent, sending } = waiting!, words = waitingWords(seconds, waitingState({ sending: sending || t.send.sending === waiting!.id, consent, online: t.online, failed: t.send.failed === waiting!.id }));
        /* all it wants is their yes, and that is asked for here, with a signal or without: said with none it waits on the phone, and from then on it does send itself (lib/ai-consent.ts). Anything else about it is the Log's, where it can be deleted too. */
        return consent ? <Row look="waiting" says={t.online ? undefined : "offline"} {...words} onPress={() => void t.send.send(waiting!)} /> : <Row look="waiting" says={t.online ? undefined : "offline"} {...words} href="/history" />;
      }
      case "kept": return <Row look="kept" tall {...keptWords(kept!.seconds)} href={keptHref(kept!)} />;
      case "failed": { const { title, line } = failedWords(t.online); return <Row look="failed" title={title} says={t.online ? undefined : "offline"} line={t.online ? <ErrorLine onRetry={t.retry}>{line}</ErrorLine> : line} />; }
      case "frozen": return <Row look="frozen" picture={art.dayoff} {...frozenWords(t.rescued, run)} />;
      case "spent": return <Row look="spent" {...spentWords()} {...talks} />;
      case "offline": return <Row look="offline" says="offline" {...offlineWords(saidYes())} {...talks} />;
      case "boss": {
        const words = bossWords(boss!);
        return (
          <Link href="/boss?from=today" prefetch={false} data-press="" data-look="today-row" data-row="boss" className="boss-card" aria-label={`${words.title}. ${words.line}`}>
            <span className="boss-card-face" aria-hidden="true"><Face mean size="100%" /></span>
            <span className="min-w-0 flex-1"><b>{words.title}</b><small>{words.line}</small></span>
            <Chevron />
          </Link>
        );
      }
      case "today": {
        const first = spine!.find(isOnRecord);
        return <Row look="today" {...todayWords(own!, said!.rows.find((r) => r.id === first?.id) ?? null, todays.length < 2)} href={recordingHref(own!.id, "today")} plays={heard.plays ? <UmsKey ums={heard.ums} n={heard.n} busy={heard.waits} /> : null} />;
      }
      default: {
        if (!life || !skill) return <RowWaiting />;
        /* its own three practices, as it is drawn in the lessons */
        const did = life.practices[life.next.lesson.id];
        return <Row look="lessons" picture={<span style={{ "--cut": `var(--dot-${skill.hue})` } as CSSProperties}><Mini size={36} rings={3} next lit={(n) => isWhole(life) || did.includes(n + 1)} /></span>} {...lessonWords(life)} onPress={lessons} />;
      }
    }
  };

  /* He was dancing over this one a moment ago, and looks up. Nobody dances after words the support line came up for. */
  const pose = um !== null ? "listen" : cuts ? "waiting" : resting() ? "neutral" : none || day === "back" || left === "sign" ? "hello" : deck === "done" ? "pleased" : justNow && carried ? "hello" : justNow || full ? "pleased" : (["listen", "neutral", "hello"] as const)[(life?.recordings ?? 1) % 3];
  const shelf = (): GoldRecord[] => {
    const at = new Map(spine!.map((r) => [r.id, r.created_at]));
    return [...life!.golds, ...(full ? [life!.on] : [])].map((ids) => ({ ids, from: at.get(ids[0])!, to: at.get(ids[ids.length - 1])! }));
  };

  const instead = left === "sign" ? signWords() : deck === "done" ? doneWords(mostRecent && todays.length ? { seconds: mostRecent.duration_s, groove: life!.cut } : null, { quiet }) : null;
  const subject = curly(next.topic.prompt);
  return (
    <>
      <Suspense fallback={null}><OpenedOn onLessons={lessons} /></Suspense>
      <Flow ref={flow} className="today" data-look="today" data-going={going && left === "sign" ? "record" : undefined}>
        <header className="today-top">
          {score !== null ? <Link href="/history" prefetch={false} data-press="" className="today-number" onClick={(e) => { if (second(e)) e.preventDefault(); }} aria-label={`Your last score, ${score} out of 1000. Open the Log`}><b>{score}</b><span>last score</span></Link>
            : t.reading ? <Skeleton type="today-number" lines={[136]} /> : <p className="today-number"><b data-name="">ethos</b></p>}
          {!t.streak || run < 1 ? null : (
            <button type="button" data-press="" aria-haspopup="dialog" className="today-days" data-today={spokeToday ? "" : undefined} aria-label={daysWords(run, spokeToday, !!heldToday)} onClick={() => setSheet("tail")}>
              <span className="today-tail" data-swings={known && deck === "done" && !cuts ? "" : undefined}>{art.tail(true, spokeToday, run)}</span>
              {/* a thousand of them on the smallest phone: his tail says what they are */}
              <b>{run}<span className={run > 999 ? "roomy" : ""}> {run === 1 ? "day" : "days"}</span></b>
            </button>
          )}
        </header>
        <ol className="week-strip" aria-label="The last seven days">
          {(now && spine ? weekStrip(spine, now) : WEEK_WAIT).map((d) => (
            <li key={d.key} data-spoken={d.spoken ? "" : undefined} data-today={d.today ? "" : undefined}>
              <i aria-hidden="true" />
              <span>{d.label}</span>
            </li>
          ))}
        </ol>
        <div className="today-ask" data-words={instead ? "" : undefined} data-unsure={unsure}>
          <div className="min-w-0 flex-1" aria-live="polite" aria-busy={t.reading || undefined}>
            {t.reading ? (
              <><Skeleton type="tip" lines={[176]} /><div className="today-topic"><Skeleton type="head" lines={["88%", "56%"]} /></div></>
            ) : instead ? (
              <><h1 className="head">{instead.title}</h1>{instead.line ? <p key={cuts ? "cuts" : "on"} className={`tip ${fresh ? "rise" : ""}`} style={cuts ? { visibility: "hidden" } : undefined}>{instead.line}</p> : null}</>
            ) : (
              <>
                <p className="tip">{askLine({ shape: is.topic.shape, spoken, minutes: me.minutes, back: day === "back", seconds: is.seconds, saves: t.saves })}</p>
                <div ref={words} className="today-topic">{reel.strip ? <Reel state={reel} current={is.topic} render={(x) => <Topic>{curly(x.prompt)}</Topic>} /> : <Topic key={is.topic.id}>{curly(is.topic.prompt)}</Topic>}</div>
              </>
            )}
          </div>
          {instead ? null : (
            <div className="today-swap">
              <SwapKey label="Another topic" disabled={t.reading} onClick={another} />
              <small aria-hidden="true">Another</small>
              {before ? <button type="button" className="text-link" onClick={again}>Back</button> : null}
            </div>
          )}
        </div>
        <div className="rc-deck" data-reads={reads ? "" : undefined} data-gap-stage="" data-talk={t.reading ? undefined : href}>
          <Disc he={he} grooves={grooves} gold={golds} pose={pose} deck={deck} lights={lights} rise={fresh ? 0 : carried ? 150 : rise ? 320 : 0} fresh={fresh} onCut={isOn} whose={known ? whose : undefined} unread={unread} going={going} onPress={go} onGold={() => { if (known) setSheet("shelf"); }}
            label={left === "sign" ? signLabel() : t.reading ? "Talk for a minute" : deck === "done" ? againLabel(subject, next.topic.shape) : talkLabel(subject, next.topic.shape, next.seconds)}>
            {left === "sign" ? <Label picture={<PencilIcon size={28} />}>Sign up</Label> : <Label picture={<Mic />}>{deck === "done" && !quiet ? "One more" : "Talk"}</Label>}
          </Disc>
        </div>
        <div className="today-foot" data-unsure={unsure}>{t.reading ? <RowWaiting /> : left === "sign" && (kind === "lessons" || kind === "today") ? null : row()}</div>
      </Flow>

      {sheet === "lessons" && life ? (
        <LessonsSheet
          life={life}
          /* the address is Today's own again at once, and nothing is asked of a server for it */
          onClose={() => { setSheet(null); if (window.location.search.includes("lessons")) window.history.replaceState(null, "", "/"); }}
        />
      ) : null}
      {sheet === "shelf" && life && said && now ? <ShelfSheet golds={shelf()} recordings={life.recordings} now={now} rows={said.rows} onClose={() => setSheet(null)} /> : null}
      {sheet === "tail" ? <TailSheet from="today" onClose={() => setSheet(null)} /> : null}

      {heard.element}
      <OutboxLandedToast again={againHref} />
      {/* the yes to the AI services, asked where the row needs it */}
      <AiConsentGate place="recorder" />
      {drop.open && plan.today ? <PriceDropSheet view={plan.view} today={plan.today} from={drop.from} onClose={drop.close} /> : null}
    </>
  );
}
