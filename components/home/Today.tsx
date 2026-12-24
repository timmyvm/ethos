"use client";

import Link from "next/link";
import { Suspense, useEffect, useLayoutEffect, useMemo, useRef, useState, type CSSProperties } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { AiConsentGate } from "@/components/AiConsentGate";
import { AiConsentKeptToast } from "@/components/AiConsentKept";
import { Paywall, PriceDropSheet } from "@/components/LazyPaywall";
import { OutboxLandedToast } from "@/components/OutboxRetry";
import { crossTo, isCrossing } from "@/components/press/carry";
import { Flow } from "@/components/press/Flow";
import { Key } from "@/components/press/Key";
import { art } from "@/components/press/art";
import { Mic } from "@/components/press/brand";
import { SwapIcon } from "@/components/press/icons";
import { Disc } from "@/components/record/Disc";
import { Mini } from "@/components/record/Mini";
import { TestTile } from "@/components/tester/TestTile";
import { Overlay } from "@/components/ui/Overlay";
import { TEST_COPY } from "@/content/tester";
import { NAME_PAGE, resting } from "@/lib/account-gate";
import { askAiConsent } from "@/lib/ai-consent";
import { readOnboarding } from "@/lib/answers";
import { bossCardTopic, takeThisWeek } from "@/lib/boss";
import { askLine, betterWords, bossOpens, bossWords, dayOf, daysWords, failedWords, frozenWords, guestWords, headOf, hereWords, keptWords, lastSpokeOn, lessonWords, localDay, offlineWords, rowOf, spentWords, spokenOn, talkLabel, talkNow, waitingWords, type RowKind, type RowWords } from "@/lib/home";
import { heldWords, keptHref, waitingAction, waitingState } from "@/lib/home-modes";
import { groovesOf, isOnRecord, lifeOf, skillFor, skillOf } from "@/lib/life";
import { DAILY_GRANT } from "@/lib/metering";
import { lastTopicOf, practiceOf } from "@/lib/next-practice";
import { saidToday, sayToday } from "@/lib/once-a-day";
import { BAND, PER_RECORD, type Groove } from "@/lib/record";
import { againHref, repHref } from "@/lib/rep-config";
import { playSound } from "@/lib/sound";
import { useTestPresence } from "@/lib/tester-client";
import { nextTopic } from "@/lib/topic-walk";
import { TOPICS, fitsPool, topicById } from "@/lib/topics";
import { curly } from "@/lib/typeset";
import { authHref, usePaywallReturn } from "@/lib/use-paywall-return";
import { usePlan, usePriceDrop } from "@/lib/use-plan";
import { firstRecordingHref, startsFor } from "@/lib/welcome-steps";
import { LessonsSheet } from "./LessonsSheet";
import { Row, RowWaiting } from "./Row";
import { ShelfSheet, type GoldRecord } from "./ShelfSheet";
import { useToday } from "./useToday";

/**
 * Today. One thing on it: a topic, and the record, which is the key that starts
 * today's recording (docs/duo/plan.md, 1a). Every recording they have made is a
 * groove on it, so where they have got to is what they press.
 *
 * Nothing scrolls and nothing is under the fold: the words take what they need, the
 * row and the tabs take theirs, and the record is as big as what is left. What is in
 * the row is one thing at a time, in the order lib/home.ts has.
 */

/** A topic they swapped to, for as long as the practice it is for is the next one: it is still there when they come back from another tab. */
let swapped: { on: string; topic: string } | null = null;
/** The newest recording this page has drawn: a newer one, made just now, is one they have come from. */
let seen: string | null = null;
const JUST_NOW_MS = 5 * 60_000;
/** "Put your name on it", and back here (app/welcome/name). */
const KEEP_THEM = authHref("signup", "/").replace(/^\/signup/, NAME_PAGE);
const NOTHING: readonly Groove[] = [];
/** With nothing known about what is next, something anybody can talk about, for no lesson. */
const ANY = topicById("t2")!;

/** What a topic steps down to when it does not fit, one after another. Nearly every one is its full size or the first of these, so the key for another one changes the words and not how big they are. */
const STEPS = [20, 17, 15, 14, 13];
/** A topic, in the room two lines of it have: it never moves the record, whatever it is. */
function Topic({ children, fresh }: { children: string; fresh: boolean }) {
  const el = useRef<HTMLHeadingElement>(null);
  useLayoutEffect(() => {
    const h = el.current;
    const box = h?.parentElement;
    if (!h || !box) return;
    /* less motion makes every change a transition of 1ms (globals.css), and a size read inside one is the size before it */
    h.style.setProperty("transition", "none", "important");
    const fit = () => {
      h.style.fontSize = "";
      const full = parseFloat(getComputedStyle(h).fontSize);
      for (const size of STEPS) {
        if (h.offsetHeight <= box.clientHeight + 1 && h.scrollWidth <= h.clientWidth) return;
        if (size < full) h.style.fontSize = `${size}px`;
      }
    };
    fit();
    /* and again in its own letters, if they come after it does */
    document.fonts?.addEventListener("loadingdone", fit);
    const watch = new ResizeObserver(fit);
    watch.observe(box);
    return () => { document.fonts?.removeEventListener("loadingdone", fit); watch.disconnect(); };
  }, [children]);
  return <div className="today-topic"><h1 ref={el} className={`head ${fresh ? "rise" : ""}`}>{children}</h1></div>;
}

/** `/?lessons` is the lessons, open: /lessons and /path come here (app/lessons/page.tsx), and so does every link back to them. */
function OpenedOn({ onLessons }: { onLessons: () => void }) {
  const asked = useSearchParams().has("lessons");
  const open = useRef(onLessons);
  open.current = onLessons;
  useEffect(() => { if (asked) open.current(); }, [asked]);
  return null;
}

export function Today() {
  const router = useRouter();
  const t = useToday();
  const { spine, said, now, me } = t;
  const [sheet, setSheet] = useState<"lessons" | "shelf" | "test" | null>(null);
  const [paywall, setPaywall] = useState<string | null>(null);
  usePaywallReturn(() => setPaywall("Premium"));
  /* The month the price steps down: a sheet over this, held back while anything else is up. */
  const plan = usePlan();
  const drop = usePriceDrop(plan.view, paywall === null && sheet === null);
  const test = useTestPresence();

  /* ------------------------------------------------ what is on it, and what is next */
  const known = !t.reading && spine !== null && said !== null;
  const life = useMemo(() => (known ? lifeOf(spine, { focus: me.focus, weakest: said.weakest }) : null), [known, spine, said, me.focus]);
  const grooves = useMemo(() => (life && said ? groovesOf(life.on, said.rows, life.beaten) : NOTHING), [life, said]);
  /* only the last gold one is seen from the front, and only its own grooves are ever drawn on it */
  const golds = useMemo(() => (life && said ? life.golds.map((ids, i) => (i === life.golds.length - 1 ? groovesOf(ids, said.rows) : NOTHING)) : []), [life, said]);
  const none = known && life!.recordings === 0;
  const full = life?.cut === PER_RECORD;

  const last = useMemo(() => (spine ? lastTopicOf(spine, me.pool) : null), [spine, me.pool]);
  const on = life ? `${life.next.lesson.id}:${life.next.practice}` : "any";
  const [swap, setSwap] = useState(swapped);
  const asked = swap?.on === on ? swap.topic : null;
  const talk = useMemo(() => (life && now ? talkNow(life.next, spine!, now, { pool: me.pool, swap: asked }) : null), [life, spine, now, me.pool, asked]);
  /* Until they have talked, it is the one they picked at the end of the first run, for as long as they picked it. Somebody whose nerve went at the mic does not come back to something harder. */
  const first = useMemo(() => {
    const kept = none && !asked ? readOnboarding() : null;
    if (!kept?.start) return null;
    const pick = startsFor(kept.answers.goal)[kept.start], topic = topicById(pick.topic);
    return topic ? { topic, seconds: pick.seconds, href: `${firstRecordingHref(kept.answers, kept.start)}&back=%2F` } : null;
  }, [none, asked]);
  const topic = first?.topic ?? talk?.talk.topic ?? topicById(asked) ?? ANY;
  const another = () => {
    playSound("tick");
    /* any of the 365 they have not been shown lately, and never the one they have just talked about */
    const next = nextTopic(TOPICS.filter((x) => fitsPool(x, me.pool) && x.id !== last), topic.id);
    swapped = { on, topic: next.id };
    setSwap(swapped);
  };

  /* ------------------------------------------------------------------ the day */
  const day = spine && now ? dayOf(lastSpokeOn(spine), now) : "none";
  const spoken = said && now ? spokenOn(said.rows, now) : 0;
  const head = useMemo(() => headOf(spine ?? []), [spine]);
  const run = t.streak?.current ?? 0;
  const spokeToday = day === "spoken";

  /* Straight from a recording, the record is still down, and comes up ready for the next. It has to be known in the render that first draws it. */
  const newest = life?.on.at(-1) ?? null;
  const came = useRef({ id: null as string | null, just: false });
  if (newest && newest !== came.current.id) came.current = { id: newest, just: newest !== seen && Math.abs(Date.now() - Date.parse(spine!.find((r) => r.id === newest)!.created_at)) < JUST_NOW_MS };
  const rise = came.current.just;
  useEffect(() => { if (newest) seen = newest; }, [newest]);
  /* From the recorder, or from the record they have just seen it cut into: this is that one, still where it was (components/press/carry.ts). */
  const [carried] = useState(() => isCrossing("/"));

  /* ------------------------------------------------------------------ pressing it */
  const href = first?.href ?? talk?.href ?? repHref({ topic: topic.id, ready: true, back: "/" });
  const [going, setGoing] = useState(false);
  useEffect(() => { if (known) router.prefetch(href); }, [known, href, router]);
  useEffect(() => {
    if (!going) return;
    /* a page that never comes must not leave it down for good */
    const id = window.setTimeout(() => setGoing(false), 6000);
    return () => window.clearTimeout(id);
  }, [going]);
  const go = () => { setGoing(true); crossTo("/rep"); router.push(href); };

  /* ------------------------------------------------------------- one thing in the row */
  const waiting = t.waiting;
  const today = now ? localDay(now) : null;
  const isSending = !!waiting && (waiting.sending || t.send.sending === waiting.id);
  const boss = spine && now && bossOpens(now) && !none && !takeThisWeek(spine, now) ? bossCardTopic(spine, now).title : null;
  /* whether the boss had already had the row today when this page opened */
  const bossSaid = useRef<boolean | null>(null);
  if (now && bossSaid.current === null) bossSaid.current = saidToday("boss", now);
  const kind: RowKind = rowOf({
    waiting: !!waiting,
    kept: !!t.kept,
    failed: t.failed,
    test: test.shown,
    frozen: t.rescued > 0,
    spent: t.premium === false && (t.used ?? 0) >= DAILY_GRANT,
    offline: !t.online,
    boss: !!boss && !rise && !bossSaid.current,
    guest: t.anon && !none && known && !rise && !resting(),
  });
  /* it has had it once they leave the page, or press it */
  useEffect(() => {
    if (kind === "boss" && today) return () => sayToday("boss", new Date(`${today}T12:00`));
  }, [kind, today]);

  const skill = life ? skillOf(life.next.skill) : null;
  /* the ring they are on, with as much of it cut as is done; all of it gold once the record is full */
  const ring = skill && life ? <span style={{ "--cut": full ? "var(--gold)" : `var(--dot-${skill.hue})` } as CSSProperties}><Mini size={36} rings={BAND} lit={(n) => full || n < life.skills[skill.id]} /></span> : null;
  const lessons = () => setSheet("lessons");
  /** the lesson that is next; on a day with a recording on the record, how that one went, where it went better than the first. Nothing is counted at anybody the support line has just come up for. */
  const next = (): RowWords => {
    const all = spine!.filter(isOnRecord);
    const todays = all.filter((r) => localDay(new Date(r.created_at)) === today);
    const one = (id?: string) => said!.rows.find((r) => r.id === id) ?? null;
    return (todays.length && !resting() ? betterWords(one(newest!), one(all[0].id), todays.length < 2) : null) ?? lessonWords(life!);
  };
  const row = () => {
    switch (kind) {
      /* the words go to the Log, where it can be deleted too */
      case "waiting": {
        const { line, key, can } = heldWords(waitingState({ sending: isSending, consent: waiting!.consent, online: t.online, failed: t.send.failed === waiting!.id }));
        return <Row look="waiting" {...waitingWords(waiting!.seconds, line)} href="/history" aside={can ? { word: key, label: waitingAction(waiting!, key), busy: isSending, onPress: () => void t.send.send(waiting!) } : null} />;
      }
      case "kept": return <Row look="kept" waiting {...keptWords(t.kept!.seconds)} href={keptHref(t.kept!)} />;
      case "failed": return <Row look="failed" {...failedWords(t.online, known)} aside={t.online ? { word: "Try again", busy: t.trying, onPress: t.retry } : null} />;
      case "test": return <Row look="test" {...TEST_COPY.row(test.phase, test.day)} onPress={() => setSheet("test")} />;
      case "frozen": return <Row look="frozen" picture={art.pillow} {...frozenWords(t.rescued, run)} onPress={known ? lessons : undefined} />;
      case "spent": return <Row look="spent" {...spentWords()} onPress={known ? lessons : undefined} />;
      case "offline": return <Row look="offline" {...offlineWords()} onPress={known ? lessons : undefined} />;
      /* no picture: his face is the boss's, and there is one on the record above it and one on the tab below */
      case "boss": return <Row look="boss" {...bossWords(boss!)} href="/boss?from=today" />;
      case "guest": return <Row look="guest" waiting {...guestWords(life!.recordings)} href={KEEP_THEM} />;
      default: return known ? <Row look="lessons" picture={ring} {...next()} onPress={lessons} /> : <RowWaiting />;
    }
  };

  const firstOne = life?.recordings === 1 && rise;
  /* He was dancing over this one a moment ago, and looks up. Nobody dances after words the support line came up for. */
  const pose = none || day === "back" ? "hello" : resting() ? "neutral" : firstOne ? "proud" : rise && carried ? "hello" : rise || full ? "pleased" : (["listen", "neutral", "hello"] as const)[(life?.recordings ?? 1) % 3];
  const shelf = (): GoldRecord[] => {
    const at = new Map(spine!.map((r) => [r.id, r.created_at]));
    return [...life!.golds, ...(full ? [life!.on] : [])].map((ids) => ({ ids, from: at.get(ids[0])!, to: at.get(ids[ids.length - 1])! }));
  };

  return (
    <>
      <Suspense fallback={null}><OpenedOn onLessons={lessons} /></Suspense>
      <Flow className="today" data-look="today">
        <header className="today-top">
          {t.reading
            ? <span className="today-bar skeleton" style={{ width: 150, height: 20, marginBlock: 7 }} aria-hidden="true" />
            : <p><b data-name={head.number === null ? "" : undefined}>{head.number ?? "ethos"}</b>{head.number === null ? null : <span className="tip">{" "}Ethos{head.up ? <><span className="inline-block whitespace-nowrap">, up {head.up}</span>{" "}<span className="inline-block whitespace-nowrap">so far</span></> : null}</span>}</p>}
          {t.reading || run < 1 ? null : (
            <Link href="/you" prefetch={false} className="today-days" data-today={spokeToday ? "" : undefined} aria-label={daysWords(run, spokeToday, !!waiting && today === localDay(new Date(waiting.at)))}>
              <span className="today-tail">{art.tail(true, spokeToday)}</span><b>{run}</b>{" "}
              {/* a thousand of them on the smallest phone: his tail says what they are */}
              <span className={`tip ${run > 999 ? "roomy" : ""}`}>{run === 1 ? "day" : "days"}</span>
            </Link>
          )}
        </header>
        <div className="today-ask">
          <div className="min-w-0 flex-1" aria-live="polite" aria-busy={t.reading || undefined}>
            {t.reading ? (
              <div aria-hidden="true"><span className="today-bar skeleton" style={{ width: 172, height: 14, marginBlock: 4 }} /><div className="today-topic"><span className="today-bar skeleton" style={{ width: "88%", height: "34%", marginTop: "4%" }} /><span className="today-bar skeleton" style={{ width: "56%", height: "34%", marginTop: "4%" }} /></div></div>
            ) : (
              <><p className="tip">{askLine({ shape: topic.shape, spoken: resting() ? 0 : spoken, minutes: me.minutes, back: day === "back", swapped: asked !== null, seconds: first?.seconds })}</p><Topic key={topic.id} fresh={asked !== null}>{curly(topic.prompt)}</Topic></>
            )}
          </div>
          <Key tone="plain" size="sq" aria-label="Another topic" disabled={t.reading} onClick={another}><SwapIcon /></Key>
        </div>
        <div className="rc-deck" data-gap-stage="" data-talk={t.reading ? undefined : href}>
          <Disc grooves={grooves} gold={golds} pose={pose} rise={carried ? 150 : rise ? 320 : 0} settle={known && !none && !carried} reading={t.reading} unread={!known} going={going} label={t.reading ? "Loading your record" : talkLabel(curly(topic.prompt), topic.shape, first?.seconds)} onPress={go} onGold={() => setSheet("shelf")}>
            <span><Mic /><span>Talk</span></span>
          </Disc>
        </div>
        <div className="today-foot">{t.reading ? <RowWaiting /> : row()}</div>
      </Flow>

      {sheet === "lessons" && life && said && now ? (
        <LessonsSheet
          life={life}
          here={(id) => hereWords(said.rows.filter((r) => life.on.includes(r.id) && skillFor(r.lesson_id) === id), life.gold > 0, id)}
          hrefOf={(lesson) => talkNow({ lesson, practice: practiceOf(lesson, life.practices[lesson.id]), skill: lesson.trait, left: 0 }, spine!, now, { pool: me.pool, swap: asked }).href}
          /* the address is Today's own again at once, and nothing is asked of a server for it */
          onClose={() => { setSheet(null); if (window.location.search.includes("lessons")) window.history.replaceState(null, "", "/"); }}
        />
      ) : null}
      {sheet === "shelf" && life && said && now ? <ShelfSheet golds={shelf()} recordings={life.recordings} now={now} rows={said.rows} onClose={() => setSheet(null)} /> : null}
      {sheet === "test" ? (
        <Overlay label="Your test" onClose={() => setSheet(null)} className="w-full max-w-[var(--app)]">
          <div className="today-sheet"><div className="grab" aria-hidden="true" /><TestTile presence={test} recordings={t.failed ? "failed" : known ? { reps: said.rows as never, spine } : "loading"} /></div>
        </Overlay>
      ) : null}

      {/* Not now on the yes to the AI services: one line over the tabs, once, with Agree, and the recording waits in the row. */}
      <AiConsentKeptToast onAgree={() => { if (waiting) void t.send.send({ ...waiting, consent: true }); else void askAiConsent("recorder").then(t.refresh); }} />
      <OutboxLandedToast again={againHref} />
      {/* the yes itself, asked where the row or Agree needs it */}
      <AiConsentGate place="recorder" stay />
      {paywall ? <Paywall reason={paywall} onClose={() => setPaywall(null)} /> : null}
      {drop.open && plan.today ? <PriceDropSheet view={plan.view} today={plan.today} from={drop.from} onClose={drop.close} /> : null}
    </>
  );
}
