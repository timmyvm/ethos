"use client";

import { useRouter } from "next/navigation";
import { use, useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import { AudioScrubber } from "@/components/AudioScrubber";
import { Demos } from "@/components/demos/Demos";
import { OnKey } from "@/components/demos/OnKey";
import { StoredVerdict } from "@/components/hostile/StoredVerdict";
import { Paywall } from "@/components/LazyPaywall";
import type { PaywallAsk } from "@/components/Paywall";
import { PresenceCard } from "@/components/PresenceCard";
import { Key, KeyLink } from "@/components/press/Key";
import { Line } from "@/components/press/Line";
import { Came, RepResult, type ResultView } from "@/components/RepResult";
import { OneGroove } from "@/components/result/OneGroove";
import { LinkRow } from "@/components/settings/Rows";
import { useTakeAudio } from "@/components/TakeAudio";
import { MatchCheck } from "@/components/tester/MatchCheck";
import { TesterPaused } from "@/components/tester/TesterPaused";
import { ErrorLine, ErrorState } from "@/components/ui/ErrorState";
import { ScreenHeader } from "@/components/ui/ScreenHeader";
import { Skeleton, SkeletonRegion } from "@/components/ui/Skeleton";
import { UndoToast } from "@/components/ui/Toast";
import { lessonById } from "@/content/lessons";
import { fetchProfile, fetchRep, fetchRepSpine, heldReps, heldSpine, repAudioUrl, type RepRow, type StoredRep } from "@/lib/client-data";
import { dayKey } from "@/lib/days";
import { clock } from "@/lib/glance";
import { beginGoing, refuse, stopGoing } from "@/lib/going";
import { hostileRecordOf } from "@/lib/hostile";
import { repairsFromScore } from "@/lib/index-score";
import { parsePracticeId } from "@/lib/lesson-progress";
import { grooveFor, skillFor, skillOf } from "@/lib/life";
import { readable, readFailure, withTimeout } from "@/lib/load";
import { TODAYS_PRACTICE, recordingName, recordingTopic } from "@/lib/log";
import { computeMetrics, isScorable, substance, type StarCount } from "@/lib/metrics";
import { placeOf } from "@/lib/on-record";
import { plainRead, tracedStrength } from "@/lib/plain-read";
import { poolHere } from "@/lib/pool";
import { fromRow } from "@/lib/presence";
import { deleteRecording } from "@/lib/recording-delete";
import { topicFromLessonId } from "@/lib/rep-config";
import { resultLine } from "@/lib/result-line";
import { modById } from "@/lib/stress-mods";
import { needsSupport } from "@/lib/support-line";
import { pausedTester, scoreSnapshot, showsMatchCheck, storedSnapshotInput } from "@/lib/tester";
import { useTester } from "@/lib/tester-client";
import { withFrom } from "@/lib/back-from";
import { curly } from "@/lib/typeset";
import { shownSupply } from "@/lib/upgrade";
import { useOnline } from "@/lib/use-online";
import { usePaywallReturn } from "@/lib/use-paywall-return";

/** Where back goes, on every state of this screen: the Log, Today when Today's
    test tile opened it (#402: `?from=today`), the boss's lobby when its spent
    week's See your take did (`?from=boss`), or You when it is the one something
    was earned on (`?from=you`). */
const BACK = { href: "/history", label: "Log" };
const BACK_TODAY = { href: "/", label: "Today" };
const BACK_BOSS = { href: "/boss", label: "Weekly boss" };
const BACK_YOU = { href: "/you", label: "You" };
const BACK_KEY: Record<string, string> = { "/": "Back to Today", "/boss": "Back to the boss", "/you": "Back to You" };
/** The date's line with no date to print, so the title holds one place from the first frame to whatever replaces it. */
const HELD = "\u00a0";
const PAGE = "px-4 pb-[var(--nav-clear)] pt-7";

interface Stored { rep: StoredRep | null; audio: string | null; place: ReturnType<typeof placeOf> }
/** How long the page waits to be told which of theirs this is. The phone has usually kept the answer (lib/client-data.ts). */
const PLACE_MS = 1500;
/**
 * The playback link is asked for in the same read, so the page lands once: a
 * player that came after it would push the words they had started on. A link that
 * fails is no player, never a failed page: the recording is still all here.
 */
async function readStored(id: string): Promise<Stored> {
  const [rep, spine] = await Promise.all([fetchRep(id), withTimeout(fetchRepSpine(), PLACE_MS).catch(() => null)]);
  const audio = rep?.audio_path ? await repAudioUrl(rep.id).catch(() => null) : null;
  return { rep, audio, place: placeOf(spine, id) };
}

/** What the phone had of it before its page was opened: the Log's own row. */
interface Kept { rep: RepRow; place: Stored["place"] }
/** That row as a stored one, with none of its words. */
const wordless = (rep: RepRow): StoredRep => ({ ...rep, transcript: "", focus: null, strength: null, supply: null, audio_path: null, xp_multiplier: 1, boss_topic_id: null, accuracy: null, capture_mode: "voice", delivery_metrics: null, presence_score: null, delivery_moments: null });

/** What it was about, what was practised, and the day. */
function aboutOf(rep: RepRow) {
  const practice = parsePracticeId(rep.lesson_id);
  const lesson = practice ? lessonById(practice.lessonId) : null;
  /* What the Log's row called it (#506), and under it what was practised, unless the lesson's row says it or it would only repeat the title. "Today's practice" is for a row that has no day over it. */
  const title = recordingTopic(rep, poolHere());
  const name = recordingName(rep);
  /* the day it was, and the year where it is not this one, as the Log's row says it */
  const made = new Date(rep.created_at);
  const date = made.toLocaleDateString(undefined, { weekday: "long", day: "numeric", month: "long", ...(made.getFullYear() === new Date().getFullYear() ? {} : { year: "numeric" }) });
  return { practice, lesson, date, title: curly(title), under: lesson || name === title || name === "Recording" || name === TODAYS_PRACTICE ? undefined : curly(name) };
}
/** That, over its page, and what made it harder, with what that multiplied on one that paid (#510). */
function Head({ rep, times = null, back }: { rep: RepRow; times?: number | null; back: { href: string; label: string } }) {
  const { date, title, under } = aboutOf(rep);
  const mods = rep.mods ?? [];
  return (
    <>
      <ScreenHeader eyebrow={date} title={title} subtitle={under} back={back} />
      {mods.length ? <p className="num-note" style={{ marginTop: 4 }}>{mods.map((m) => modById(m)?.name ?? m).join(", ")}{times === null ? "" : `. ×${times} XP`}</p> : null}
    </>
  );
}
/** The groove it is, and how long: at the right of its number. */
const Beside = ({ rep, groove, place, best }: { rep: RepRow; groove: ReturnType<typeof grooveFor>; place: Stored["place"]; best: boolean }) => (
  <OneGroove groove={groove} no={place?.no} best={best} size="min(132px, 33vw)" label={`Its groove, ${clock(rep.duration_s)}${groove.nicks.length ? `, with ${groove.nicks.length} white mark${groove.nicks.length === 1 ? "" : "s"}` : ""}`}><b style={{ font: "800 16cqw/1 var(--font-lexend)", letterSpacing: "-0.005em" }}>{clock(rep.duration_s)}</b></OneGroove>
);

/** A stored row as a result. What was kept is what is shown: nothing is scored again. */
function viewOf(rep: StoredRep): ResultView {
  const pauses = rep.pauses ?? [];
  const restarts = repairsFromScore(rep.dimensions?.tier1?.repairs, rep.duration_s);
  const metrics = {
    ...computeMetrics([], rep.duration_s),
    durationS: rep.duration_s,
    wpm: rep.wpm,
    fillerCount: rep.filler_count,
    fillersPerMin: rep.duration_s > 0 ? Math.round((rep.filler_count / (rep.duration_s / 60)) * 10) / 10 : 0,
    fillers: rep.fillers ?? [],
    pauses,
    heldPauses: pauses.filter((p) => p.kind !== "beat").length,
    composedPauses: pauses.filter((p) => p.kind === "pre").length,
    midSentencePauses: pauses.filter((p) => p.kind === "mid").length,
    stars: rep.stars as StarCount,
    /* the row has no word count, so it is counted off the words */
    substance: substance(rep.transcript),
    /* it keeps no count of restarts either: read back from the score they made, or not said at all (the review of #502) */
    ...(restarts ? { repairCount: restarts.repairCount, repairsPerMin: restarts.repairsPerMin, repairsAtLeast: restarts.atLeast } : {}),
  };
  const dims = rep.dimensions;
  return {
    transcript: rep.transcript,
    words: Array.isArray(rep.words) ? rep.words : null,
    repId: rep.id,
    metrics,
    tier1: dims?.tier1 ?? { pause: 0, fillers: 0, pace: 0, range: 0 },
    anchors: dims?.anchors ?? { hedgeCount: 0, restartCount: 0 },
    /* A stored pair shows only while it still passes the checks any pair must (#429), and a stored read keeps its text with the app's own pause labels in plain words (#484): what went well shows only the sentences that trace to a number or a quote. */
    coach: rep.focus && dims?.tier2 ? { focus: plainRead(rep.focus), strength: tracedStrength(plainRead(rep.strength ?? "")), supply: shownSupply(rep.supply, rep.transcript), coachLine: "", dimensions: dims.tier2 } : null,
    ethosIndex: rep.ethos_index,
    accuracy: rep.accuracy,
    capped: dims?.capped === true,
    day: dayKey(new Date(rep.created_at)) === dayKey(new Date()) ? "today" : "that day",
    /* The row's own word for it (0037) where it carries one; otherwise the rule the server wrote it by. One with an Ethos score was scorable whatever its words. */
    scorable: rep.scorable ?? (rep.ethos_index !== null || isScorable(metrics.substance)),
  };
}

/** One recording from the Log: the groove it is, what it came to, the words to press and hear, and every number. */
export default function RepDetail({ params, searchParams }: { params: Promise<{ id: string }>; searchParams: Promise<{ from?: string | string[] }> }) {
  const { id } = use(params);
  const { from } = use(searchParams);
  const router = useRouter();
  const back = from === "today" ? BACK_TODAY : from === "boss" ? BACK_BOSS : from === "you" ? BACK_YOU : BACK;
  const [stored, setStored] = useState<Stored | null>(null);
  /* The Log's row is what they pressed, and the phone has it: its page opens as that one, and only its words are waited for. */
  const [kept, setKept] = useState<Kept | null>(null);
  useLayoutEffect(() => {
    const row = heldReps()?.find((r) => r.id === id);
    setKept(row ? { rep: row, place: placeOf(heldSpine(), id) } : null);
  }, [id]);
  const [failed, setFailed] = useState(false);
  /** The plan: null until the profile answers. Unknown is never free (#353): no door and no paywall over it. */
  const [premium, setPremium] = useState<boolean | null>(null);
  /** Its read failed: unknown for good, drawn open, never walled. */
  const [planFailed, setPlanFailed] = useState(false);
  const [paywall, setPaywall] = useState<PaywallAsk | null>(null);
  const take = useTakeAudio(stored?.audio ?? null, stored?.rep?.duration_s ?? 0);
  /* A friend testing the scores can answer, or change, the question about any recording here. */
  const tester = useTester();
  /* back from the paywall's account doors or Checkout's back arrow: the sheet opens again where it was */
  usePaywallReturn(() => setPaywall({ reason: "Premium" }));

  /* A read that failed and a row that is not there are different screens (log-12), and one that never answers ends in the retry. */
  const load = useCallback(async () => {
    setFailed(false);
    setStored(null);
    const read = await readable(() => readStored(id));
    if (read.ok) setStored(read.data);
    else setFailed(true);
  }, [id]);
  useEffect(() => {
    void load();
    fetchProfile().then((p) => setPremium(p?.premium ?? false)).catch(() => setPlanFailed(true));
  }, [load]);

  /*
   * Deleted is off every screen at once, written down (lib/going.ts), and offered back here for
   * a few seconds. It goes when the offer does, or when they leave it standing: another page, or
   * the phone put away, which may be the last this page ever hears. An answer that comes once
   * they are somewhere else moves nobody: a no is the strip's to say then (components/DeleteOwed.tsx).
   */
  const [gone, setGone] = useState<"offered" | "going" | null>(null);
  const [stays, setStays] = useState<string | null>(null);
  const here = useRef(false);
  const online = useOnline();
  const finish = useRef(async () => {});
  finish.current = async () => {
    if (gone !== "offered") return;
    setGone("going");
    const r = await deleteRecording(id);
    /* with no internet the Log may not open, and what stands here is what they need to know */
    if (r.ok || r.owed) return here.current && navigator.onLine !== false ? router.replace(back.href) : undefined;
    if (!here.current) return refuse(id);
    setGone(null);
    setStays(r.error);
  };
  useEffect(() => {
    here.current = true;
    const leave = () => void finish.current();
    const away = () => { if (document.visibilityState === "hidden") leave(); };
    window.addEventListener("pagehide", leave);
    document.addEventListener("visibilitychange", away);
    return () => { here.current = false; window.removeEventListener("pagehide", leave); document.removeEventListener("visibilitychange", away); leave(); };
  }, [id]);

  /* Opened from Today's Answer (#402): the question comes into view once it is there, and is brought back whenever the arriving page moves it, until they move the page themselves. */
  useEffect(() => {
    if (!stored?.rep || tester === undefined || window.location.hash !== "#match") return;
    const match = document.getElementById("match");
    if (!match) return;
    const bring = () => match.scrollIntoView({ block: "end" });
    bring();
    let held = true;
    let frame = 0;
    const until = performance.now() + 1500;
    const margin = parseFloat(getComputedStyle(match).scrollMarginBottom) || 0;
    const settle = () => {
      if (!held || performance.now() > until) return;
      if (match.getBoundingClientRect().bottom > window.innerHeight - margin + 1) bring();
      frame = requestAnimationFrame(settle);
    };
    frame = requestAnimationFrame(settle);
    const mine = () => { held = false; };
    const events = ["touchstart", "wheel", "keydown", "pointerdown"] as const;
    for (const e of events) window.addEventListener(e, mine, { passive: true });
    return () => { cancelAnimationFrame(frame); for (const e of events) window.removeEventListener(e, mine); };
  }, [stored, tester]);

  const rep = stored?.rep ?? null;
  const view = useMemo(() => (rep ? viewOf(rep) : null), [rep]);
  const heavy = useMemo(() => needsSupport(rep?.transcript), [rep]);
  /* a boss they beat is cut in gold, as it is on their record; over words the support line came up for nothing was won */
  const beaten = !heavy && !!stored?.place?.beaten;
  const groove = useMemo(() => (rep ? grooveFor({ ...rep, beaten }) : null), [rep, beaten]);

  if (failed) return <main className={PAGE}>{kept ? <Head rep={kept.rep} back={back} /> : <ScreenHeader title="Recording" eyebrow={HELD} back={back} />}<ErrorState className="mt-4" {...readFailure("This recording")} onRetry={() => void load()} /></main>;
  if (stored === null) {
    return (
      <main className={PAGE}>
        {/* The header is drawn for real, so the way back works while it reads. */}
        {kept ? <Head rep={kept.rep} back={back} /> : <ScreenHeader title="Recording" back={back} eyebrow={<span className="block py-1"><Skeleton className="h-3 w-36" /></span>} />}
        {kept && kept.rep.ethos_index !== null ? <CameThen {...kept} /> : null}
        <Bones score={!kept || kept.rep.ethos_index === null} />
      </main>
    );
  }
  if (!rep || !view || !groove) {
    return (
      <main className="whole-page" data-missing="">
        <h1 className="large-title">That one isn’t here</h1>
        <p className="mt-2 text-read text-ink-2" style={{ textWrap: "balance" }}>It may have been deleted, or be on another account.</p>
        <OnKey pose="asleep" size="min(400px, 100%)" className="mt-auto pt-4"><KeyLink href={back.href}>{BACK_KEY[back.href] ?? "Back to the Log"}</KeyLink></OnKey>
      </main>
    );
  }
  if (gone) {
    return (
      <main className={`flex min-h-dvh flex-col ${PAGE}`} data-deleted="">
        <ScreenHeader title="Deleted" eyebrow={HELD} back={back} />
        <p className="text-read mt-2 text-ink-2" style={{ textWrap: "pretty" }}>Its words, its numbers and its groove are gone. If it was your only one that day, the day goes too. You keep the XP and coins it earned.{online ? null : " You’re offline, so our copy goes when you’re back."}</p>
        {/* the line it was, with nobody's voice in it */}
        <div className="flex flex-1 flex-col justify-center pb-24" aria-hidden="true">
          <div className="relative z-[1] flex justify-end pr-1" style={{ marginBottom: -23 }}><Demos pose="neutral" size="min(150px, 19dvh)" /></div>
          <Line bars={[]} to={0} height={40} />
        </div>
        {gone === "offered" ? <UndoToast message="Recording deleted" onUndo={() => { stopGoing(id); setGone(null); }} onDone={() => void finish.current()} /> : null}
      </main>
    );
  }

  const { practice, lesson } = aboutOf(rep);
  const skill = skillFor(rep.lesson_id);
  const delivery = fromRow(rep.delivery_metrics);
  /* the verdict on a round of Hostile Q&A is filed on its opening */
  const round = hostileRecordOf(rep.round);
  const upsell = () => setPaywall({ reason: "Delivery readout · premium", headline: "See what the camera measured", first: "video" });
  const goes = () => { take.pause(); setStays(null); beginGoing(id, rep.client_id ?? null, rep); setGone("offered"); window.scrollTo(0, 0); };
  return (
    /* The tab bar stays, with the Log lit (#442). */
    <main className={PAGE} data-stored="">
      <Head rep={rep} times={rep.stars > 0 && !heavy ? rep.xp_multiplier : null} back={back} />
      {take.element}
      <RepResult
        result={view}
        topic={topicFromLessonId(rep.lesson_id)}
        take={take}
        best={!!stored.place?.best}
        beaten={beaten}
        verdict={round ? <StoredVerdict record={round} id={rep.id} /> : null}
        beside={view.scorable ? <Beside rep={rep} groove={groove} place={stored.place} best={!heavy && !!stored.place?.best} /> : null}
        player={stored.audio ? <AudioScrubber take={take} durationS={rep.duration_s} fillers={heavy ? [] : rep.fillers ?? []} pauses={rep.pauses ?? []} bars={resultLine([], groove)} /> : null}
        sayDoor={<Link href={`/say?from=${encodeURIComponent(`/rep/${rep.id}`)}`} data-say-door="" className="text-link" style={{ display: "inline-block", marginTop: 6 }}>Saved to Say it better</Link>}
        camera={
          /* The clip lived in the tab that made it and nowhere else: what is left is its numbers and its moments. */
          !delivery ? null : premium === null && !planFailed ? (
            <SkeletonRegion label="Loading what the camera saw"><Skeleton className="h-7 w-48" /><Skeleton className="mt-3 h-24 w-full" /></SkeletonRegion>
          ) : <PresenceCard metrics={delivery} moments={rep.delivery_moments ?? []} premium={premium !== false} videoUrl={null} onUpgrade={upsell} />
        }
      />
      {/* The practice it was, to do again: never under words like those. */}
      {lesson && practice && !heavy ? <div style={{ marginTop: 22 }}><LinkRow href={withFrom(`/lessons/${lesson.id}`, "log")} label={lesson.title} note={`${skill ? `${skillOf(skill).name}, p` : "P"}ractice ${practice.practice} of ${lesson.practices.length}`} /></div> : null}
      {/* A friend's question about this one, once everything it is about has been read. */}
      {!heavy && rep.client_id && showsMatchCheck({ tester, scorable: rep.ethos_index !== null, clientId: rep.client_id }) ? <MatchCheck key={rep.client_id} clientId={rep.client_id} repId={rep.id} scores={scoreSnapshot(storedSnapshotInput(rep), rep.presence_score, "log")} className="mt-7" /> : null}
      {!heavy && pausedTester(tester) && rep.ethos_index !== null ? <TesterPaused back={`/rep/${rep.id}`} className="mt-7" /> : null}
      <div style={{ marginTop: 34 }}>
        {stays ? <ErrorLine onRetry={goes} className="mb-3">{stays}</ErrorLine> : null}
        <Key tone="plain" danger data-delete="" onClick={goes}>Delete this recording</Key>
      </div>
      {paywall ? <Paywall {...paywall} onClose={() => setPaywall(null)} /> : null}
    </main>
  );
}

/** Its number and its groove, before its words are there. */
function CameThen({ rep, place }: Kept) {
  const view = useMemo(() => viewOf(wordless(rep)), [rep]);
  const beaten = !!place?.beaten;
  const groove = useMemo(() => grooveFor({ ...rep, beaten }), [rep, beaten]);
  return <Came waits result={view} topic={topicFromLessonId(rep.lesson_id)} best={!!place?.best} beaten={beaten} more={null} plain={false} beside={view.scorable ? <Beside rep={rep} groove={groove} place={place} best={!!place?.best} /> : null} />;
}

/** Its shape while it is on its way: the stars, the number and the groove where the phone has none of them, then the player and the words. */
function Bones({ score }: { score: boolean }) {
  return (
    <SkeletonRegion label="Loading this recording">
      {score ? (
        <div className="flex items-start justify-between" style={{ marginTop: 18 }}>
          <div><Skeleton className="h-[34px] w-[112px]" /><Skeleton className="mt-3 h-[76px] w-[168px]" /><Skeleton className="mt-3 h-4 w-44" /></div>
          <Skeleton className="size-[min(132px,33vw)]" rounded="rounded-full" />
        </div>
      ) : null}
      <Skeleton className="mt-9 h-6 w-36" />
      <Skeleton className="mt-6 h-[50px] w-full" />
      <Skeleton className="mt-12 h-6 w-36" />
      {[94, 86, 97, 78, 91, 54].map((w, i) => <span key={i} className="block" style={{ width: `${w}%` }}><Skeleton className="mt-3.5 h-4 w-full" /></span>)}
    </SkeletonRegion>
  );
}
