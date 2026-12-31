"use client";

import Link from "next/link";
import { Suspense, useEffect, useLayoutEffect, useMemo, useRef, useState, type CSSProperties, type ReactNode } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { AiConsentGate } from "@/components/AiConsentGate";
import { TailSheet } from "@/components/demos/TailSheet";
import { PriceDropSheet } from "@/components/LazyPaywall";
import { LessonsSheet } from "@/components/lessons/LessonsSheet";
import { Roll } from "@/components/log/Roll";
import { OutboxLandedToast, useUnheard } from "@/components/OutboxRetry";
import { Reel, useReel } from "@/components/Reel";
import { crossTo, isCrossing, leaveStep, poseWas } from "@/components/press/carry";
import { Flow } from "@/components/press/Flow";
import { SwapKey } from "@/components/press/SwapKey";
import { Mic } from "@/components/press/brand";
import { PencilIcon } from "@/components/press/icons";
import { useSecondTap } from "@/components/press/second-tap";
import { still } from "@/components/press/still";
import { Disc } from "@/components/record/Disc";
import { Groove as OneRecord } from "@/components/record/Groove";
import { Mini } from "@/components/record/Mini";
import { UmsKey, useStoredUms } from "@/components/result/UmsKey";
import { Dial } from "@/components/ui/Dial";
import { ErrorLine } from "@/components/ui/ErrorState";
import { Skeleton } from "@/components/ui/Skeleton";
import { NAME_PAGE, resting } from "@/lib/account-gate";
import { saidYes } from "@/lib/ai-consent";
import { readOnboarding } from "@/lib/answers";
import { bossCardTopic, takeThisWeek } from "@/lib/boss";
import { heldFreezes } from "@/lib/freeze-sync";
import { againLabel, askLine, bestScore, dayOf, daysWords, doneWords, failedWords, frozenWords, fullWords, inARow, keptWords, lastScore, lastSpokeOn, leftToday, lessonWords, localDay, offlineWords, rowOf, scoreBefore, signLabel, signWords, spentWords, spokenOn, talkLabel, talkNow, todayWords, unheardWords, waitingWords, weekStrip, whoseWords, type RowKind } from "@/lib/home";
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
import { BossKey, Row, RowWaiting } from "./Row";
import { ShelfSheet, type GoldRecord } from "./ShelfSheet";
import { Topic } from "./Topic";
import { useToday } from "./useToday";

/**
 * Today. One thing on it: a topic, and the record, which is the key that starts
 * today's recording (docs/duo/plan.md, 1a). Every recording they have made is a
 * groove on it, so where they have got to is what they press.
 *
 * It is a home page, from the top (DESIGN.md, #989): two numbers, each held in a pane (their
 * last score with its dial, and the days in a row over a week of stripes); what to talk
 * about, the biggest words on the page; the record in its booth, with the microphone over
 * the booth's edge; and one row. He is not on it: behind a record he is too small to be a
 * moment, so he is down behind it, and up only for as long as he takes to arrive with them
 * from the page before. What happens here is the instrument's: the day is lit, today's stripe
 * lands, and home with a new score the figure rolls to it and the dial's ticks light in order.
 *
 * While there is something left to say today the record is lit, and it is the only orange
 * on the page. Once there is not, it is the booth's own colour and the topic goes: that is a
 * day that is done (lib/home.ts `leftToday`).
 *
 * Nothing scrolls and nothing is under the fold: the words take what they need, the
 * row and the tabs take theirs, and the booth is as big as what is left. What is in
 * the row is one thing at a time, in the order lib/home.ts has.
 */

/** A topic they swapped to and the ones they swapped it for, for as long as the practice it is for is the next one: it is still there when they come back from another tab. */
let swapped: { on: string; topic: string; before: string[] } | null = null;
/** So many of them can be gone back to. */
const BACK = 8;
/** The newest recording this page has drawn: a newer one, made just now, is one they have come from. */
let seen: string | null = null;
/** They went from here to record. */
let went = false;
const JUST_NOW_MS = 5 * 60_000;
/** How long he is still up for, having come with them from the page before: as long as the move from it takes (components/press/carry.ts, 440), and then he goes down behind the record. */
const CAME_MS = 450;
/** Today's stripe lands this long after they are home with it, and takes this long over it (app/look/today.css, `land`). A new score rolls once it has, one thing after the other, in this long. */
const ROLLS_AFTER_MS = 260 + 215, ROLLS_MS = 420;
/** And whatever becomes of the groove that is being cut, the pane is not left standing on the score before: after this long it says the new one. */
const ROLLS_AT_LAST_MS = 4000;
/** "Put your name on it", and back here (app/welcome/name). */
const KEEP_THEM = authHref("signup", "/").replace(/^\/signup/, NAME_PAGE);
const NOTHING: readonly Groove[] = [];
/** The week as the server draws it, which has no clock: seven days, and the last of them is today. */
const WEEK_WAIT = ["S", "M", "T", "W", "T", "F", "S"].map((label, i) => ({ key: `w${i}`, label, spoken: false, saved: false, today: i === 6 }));
type Day = (typeof WEEK_WAIT)[number];
/** One of the last seven days, in his tail's own language: a gold stripe for a day they spoke on, only its gold edge for one a day off got them over, and a ring round today's. Its letter is drawn under it where a pane has the room (app/look/today.css). `waits`: today's groove is still being cut as they look, so today's stripe is still only its ring, and the gold lands in it once the groove is on. */
const stripe = (d: Day, lands: boolean, waits = false) => { const spoken = d.spoken && !(waits && d.today); return { "data-day": d.label, "data-spoken": spoken ? "" : undefined, "data-saved": d.saved ? "" : undefined, "data-today": d.today ? "" : undefined, "data-lands": lands && d.today && spoken ? "" : undefined }; };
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
  const another = () => { back.current = false; reel.spin(); };
  const again = () => { if (!before) return; back.current = true; reel.back(before); };
  /* pressed before it has stopped, it opens the one it is stopping on */
  const next = reel.coming ? subjectOf(reel.coming.id) : is;

  /* ------------------------------------------------------------------ the day */
  const day = spine && now ? dayOf(lastSpokeOn(spine), now) : "none";
  const score = useMemo(() => lastScore(spine ?? []), [spine]);
  /* What the dial holds it against is their best, one gold tick: it is not said in words here, and is not there before it is known. Their usual score is the Log's line's: a dot of it on a dial this small was a speck beside the tick. */
  const best = useMemo(() => (spine ? bestScore(spine) : null), [spine]);
  const run = t.streak?.current ?? 0;
  /* the last seven days, and the ones a run got over without a recording: those come with the streak, from the same read */
  const week = useMemo(() => {
    const over = heldFreezes();
    return now ? weekStrip(spine ?? [], now, over ? [...over.frozenDays, ...over.keptDays] : []) : WEEK_WAIT;
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [spine, now, t.streak]);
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
  /* He was on the page they have come from, so he comes with them: he is up as this one arrives, for as long as that takes, and then goes down behind the record, where he stays. Not where the groove is cut as they look: that is the record's moment, and the one of him on the page before went with it. */
  const [along, setAlong] = useState(() => poseWas() !== null);
  useEffect(() => { if (!along) return; const id = window.setTimeout(() => setAlong(false), CAME_MS); return () => window.clearTimeout(id); }, [along]);
  /* Straight from what came of a recording there has been no page about the record: it is cut into this one as they look (components/record/Disc.tsx, lib/result-fresh.ts), and only then is it said which it is. After words the support line came up for nothing is made of it. */
  const [made] = useState(isFresh);
  const fresh = newest !== null && newest === made && !quiet ? newest : null;
  const [itsOn, setItsOn] = useState(false);
  const cuts = fresh !== null && !itsOn && !still();
  useEffect(() => { if (fresh) spendFresh(); }, [fresh]);
  const isOn = () => { setItsOn(true); if (still()) return; playSound("ding"); haptic("ding"); };
  /* Home with a new score, the pane answers: the figure stands on the score before it, on the Log's own wheels (components/log/Roll.tsx), and once today's stripe has landed it rolls to the new one while the dial's ticks light in order. One that was waiting does the same when it lands while this page is up. Never on an ordinary open, where a number is simply there; never with less motion; and never after words the support line came up for. */
  const prior = useMemo(() => (spine ? scoreBefore(spine) : null), [spine]);
  const [pane, setPane] = useState<{ score: number | null; was: number | null; rolls: boolean; on: boolean } | null>(null);
  if (spine && (pane === null || pane.score !== score)) {
    /* the first this page draws is a new one only where they have come from making it; one that changes while they look always is */
    const came = pane === null ? carried && justNow && prior?.last === newest : true, rolls = score !== null && came && !quiet && !still();
    setPane({ score, was: pane === null ? (prior?.before ?? null) : pane.score, rolls, on: !rolls });
  }
  const turning = pane?.rolls ? pane : null;
  /* after the groove is on, where it is cut as they look: and never left waiting for one that does not come */
  const waits = !!turning && !turning.on, beat = waits && !cuts;
  useEffect(() => {
    if (!waits) return;
    const id = window.setTimeout(() => setPane((p) => p && { ...p, on: true }), beat ? ROLLS_AFTER_MS : ROLLS_AT_LAST_MS);
    return () => window.clearTimeout(id);
  }, [waits, beat]);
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
  /* every um of it, from the key in the row */
  const plays = kind === "today" ? own : null;
  const heard = useStoredUms(useMemo(() => plays && { id: plays.id, duration_s: plays.duration_s, fillers: [...(plays.fillers ?? [])] }, [plays]));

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
      /* what it is about is that day's own stripe, as the days' pane draws it: only its gold edge */
      case "frozen": return <Row look="frozen" picture={<i className="up-next-off" />} {...frozenWords(t.rescued, run)} />;
      case "spent": return <Row look="spent" {...spentWords()} {...talks} />;
      case "offline": return <Row look="offline" says="offline" {...offlineWords(saidYes())} {...talks} />;
      case "boss": return <BossKey topic={boss!} />;
      case "today": {
        const first = spine!.find(isOnRecord);
        return <Row look="today" {...todayWords(own!, said!.rows.find((r) => r.id === first?.id) ?? null, todays.length < 2)} href={recordingHref(own!.id, "today")} plays={heard.plays ? <UmsKey ums={heard.ums} n={heard.n} busy={heard.waits} /> : null} />;
      }
      default: {
        if (!life || !skill) return <RowWaiting />;
        /* its own three practices, as it is drawn in the lessons */
        const did = life.practices[life.next.lesson.id];
        return <Row look="lessons" picture={<span style={{ "--cut": `var(--dot-${skill.hue})` } as CSSProperties}><Mini size={40} rings={3} next lit={(n) => isWhole(life) || did.includes(n + 1)} /></span>} {...lessonWords(life)} onPress={lessons} />;
      }
    }
  };

  /* The face he has for the moment he is seen, as he arrives with them: he was dancing over this one a moment ago, and looks up. Nobody dances after words the support line came up for. */
  const pose = cuts ? "waiting" : resting() ? "neutral" : none || day === "back" || left === "sign" || lights ? "hello" : deck === "done" ? "pleased" : justNow && carried ? "hello" : justNow || full ? "pleased" : (["listen", "neutral", "hello"] as const)[(life?.recordings ?? 1) % 3];
  const shelf = (): GoldRecord[] => {
    const at = new Map(spine!.map((r) => [r.id, r.created_at]));
    return [...life!.golds, ...(full ? [life!.on] : [])].map((ids) => ({ ids, from: at.get(ids[0])!, to: at.get(ids[ids.length - 1])! }));
  };

  /* which groove today's is, where the day is done: then that is said where the topic was, and not a second time in the booth */
  const landed = deck === "done" && mostRecent && todays.length ? { seconds: mostRecent.duration_s, groove: life!.cut } : null;
  /* A guest who has had their one is asked for nothing else. So the row is only what an account costs, which is nothing, as news; and the words over the record have their room to themselves. Where the row has something of theirs to deal with, that line is under the title as it was. */
  const signs = left === "sign" && (kind === "lessons" || kind === "today");
  const instead = left === "sign" ? { title: signWords().title, line: signs ? null : signWords().line } : deck === "done" ? doneWords(landed, { quiet, tie: "\u00a0" }) : null;
  /* How full the record is, in the booth's corner: a groove for each recording on it. Nothing before there is one, nothing that was not read, and after words the support line came up for nothing is counted at them. */
  const filled = life && life.cut > 0 && !quiet && !landed ? life.cut : null;
  const subject = curly(next.topic.prompt);
  return (
    <>
      <Suspense fallback={null}><OpenedOn onLessons={lessons} /></Suspense>
      <Flow ref={flow} className="today" data-look="today" data-going={going && left === "sign" ? "record" : undefined}>
        {/* Two numbers, each held in a pane: what the last one came to, on its dial, and the days in a row over the last seven of them. Both are pressed: one is the way to the Log and the other opens his whole tail. */}
        <header className="today-top bento">
          {score !== null ? (
            <Link href="/history" prefetch={false} data-press="" data-dark="" className="today-number pane booth" onClick={(e) => { if (second(e)) e.preventDefault(); }} aria-label={`Your last score, ${score} out of 1000. Open the Log`}>
              <span className="today-reads"><b className="fig" data-size={score > 999 ? "m" : undefined}>{turning ? <Roll text={String(turning.on ? score : (turning.was ?? ""))} ms={ROLLS_MS} /> : score}</b><span className="cap">last score</span></span>
              <Dial value={turning && !turning.on ? turning.was : score} best={quiet ? null : best} size={60} arrives={!!turning?.on} />
            </Link>
          ) : t.reading ? (
            <div className="today-number pane booth" data-dark=""><span className="today-reads"><Skeleton type="fig" lines={[76]} /><Skeleton type="cap" lines={[62]} /></span></div>
          ) : (
            /* nothing has a score yet, or it could not be read: our name where it will stand, and no dial until there is something to light on it */
            <p className="today-number pane booth" data-dark=""><b data-name="">ethos</b></p>
          )}
          {t.streak && run >= 1 ? (
            <button type="button" data-press="" data-hue="gold" aria-haspopup="dialog" className="today-days pane" data-today={spokeToday ? "" : undefined} data-many={run > 99 ? "" : undefined} aria-label={daysWords(run, spokeToday, !!heldToday)} onClick={() => setSheet("tail")}>
              <span className="today-reads"><b className="fig" data-size={run > 999 ? "m" : undefined}>{run}</b><span className="cap">{inARow(run)}</span></span>
              {/* today's is only its ring until they have spoken, and lands as they come home with it */}
              <span className="today-week" aria-hidden="true">{week.map((d) => <i key={d.key} {...stripe(d, known && deck === "done" && !cuts && !quiet, cuts)} />)}</span>
            </button>
          ) : t.reading ? (
            /* not read yet: the pane as it will be, with dots where its number and its words will stand, and the week at its foot as outlines, the ring round today's */
            <div className="today-days pane" aria-hidden="true"><span className="today-reads"><Skeleton type="fig" lines={[30]} /><Skeleton type="cap" lines={[84]} /></span><span className="today-week" data-unread="">{week.map((d) => <i key={d.key} {...stripe(d, false)} />)}</span></div>
          ) : (
            /* none in a row, or it could not be read: the week as it is, and no number at all. A day nobody could read is an outline, never the drawing of one that was missed */
            <div className="today-seven pane"><ol className="today-week" data-unread={spine ? undefined : ""} aria-label="The last seven days">{week.map((d) => <li key={d.key}><i aria-hidden="true" {...stripe(d, false)} /><span>{d.label}</span></li>)}</ol></div>
          )}
        </header>
        {/* What to talk about, in the room three lines of it have, and standing on the foot of that room: so it is the booth's own heading whatever it says, and the air is over it. */}
        <div className="today-ask" data-words={instead ? "" : undefined} data-unsure={unsure} data-reels={reel.strip ? "" : undefined}>
          <div className="today-says min-w-0 flex-1" aria-live="polite" aria-busy={t.reading || undefined}>
            {t.reading ? (
              <><Skeleton type="tip" lines={[176]} /><div className="today-topic"><Skeleton type="head" lines={["88%", "56%"]} /></div></>
            ) : instead ? (
              <><h1 className="head">{instead.title}</h1>{instead.line ? <p key={cuts ? "cuts" : "on"} className={`tip ${fresh ? "rise" : ""}`} style={cuts ? { visibility: "hidden" } : undefined}>{instead.line}</p> : null}</>
            ) : (
              <>
                {/* and at the end of the line over it, the way to the last one: it is the topic it brings back */}
                <div className="today-over"><p className="tip">{askLine({ shape: is.topic.shape, spoken, minutes: me.minutes, back: day === "back", seconds: is.seconds, saves: t.saves })}</p>{before ? <button type="button" className="text-link today-back" onClick={again}>Back</button> : null}</div>
                <div className="today-topic">{reel.strip ? <Reel state={reel} current={is.topic} render={(x) => <Topic>{curly(x.prompt)}</Topic>} /> : <Topic key={is.topic.id}>{curly(is.topic.prompt)}</Topic>}</div>
              </>
            )}
          </div>
        </div>
        {/* The booth: what the record stands in, with the microphone over its top edge. Its arrows are a key on the booth, as a deck has, and the other corner says how full the record is. */}
        <div className="rc-deck booth" data-dark="" data-gap-stage="" data-talk={t.reading ? undefined : href}>
          <span className="booth-rings" aria-hidden="true" />
          <Disc shy up={along && !fresh} grooves={grooves} gold={golds} pose={pose} deck={deck} lights={lights} rise={fresh ? 0 : carried ? 150 : rise ? 320 : 0} fresh={fresh} onCut={isOn} whose={known ? whose : undefined} unread={unread} going={going} onPress={go} onGold={() => { if (known) setSheet("shelf"); }}
            label={left === "sign" ? signLabel() : t.reading ? "Talk for a minute" : deck === "done" ? againLabel(subject, next.topic.shape) : talkLabel(subject, next.topic.shape, next.seconds)}>
            {left === "sign" ? <Label picture={<PencilIcon size={28} />}>Sign up</Label> : <Label picture={<Mic />}>{deck === "done" && !quiet ? "One more" : "Talk"}</Label>}
          </Disc>
          {instead ? null : (
            <div className="today-swap">
              <SwapKey label="Another topic" disabled={t.reading} onClick={another} />
              <small aria-hidden="true">Another</small>
            </div>
          )}
          {filled === null ? null : <p className="today-full cap"><b>{fullWords(filled).count}</b> <span>{fullWords(filled).what}</span></p>}
        </div>
        <div className="today-foot" data-unsure={unsure}>{t.reading ? <RowWaiting /> : signs ? <Row look="sign" title={signWords().line!} line={null} /> : row()}</div>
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
