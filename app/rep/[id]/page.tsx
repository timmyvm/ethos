"use client";

import { useRouter } from "next/navigation";
import { use, useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from "react";
import { StoredVerdict } from "@/components/hostile/StoredVerdict";
import { Paywall } from "@/components/LazyPaywall";
import type { PaywallAsk } from "@/components/Paywall";
import { PresenceCard } from "@/components/PresenceCard";
import { useTakeSound } from "@/components/press/Player";
import { KeyLink } from "@/components/press/Key";
import { Came, RepResult, type ResultView } from "@/components/RepResult";
import { TakeRecord } from "@/components/result/TakeRecord";
import { useTakeAudio } from "@/components/TakeAudio";
import { MatchCheck } from "@/components/tester/MatchCheck";
import { TesterPaused } from "@/components/tester/TesterPaused";
import { Confirm, RedRow } from "@/components/ui/Confirm";
import { ErrorState, useStuck } from "@/components/ui/ErrorState";
import { ScreenHeader } from "@/components/ui/ScreenHeader";
import { Skeleton, SkeletonRegion } from "@/components/ui/Skeleton";
import { StandsOn } from "@/components/ui/StandsOn";
import { fetchProfile, fetchRep, fetchRepSpine, heldGameRounds, heldPremium, heldReps, heldSpine, repAudioUrl, type RepRow, type StoredRep } from "@/lib/client-data";
import type { CoachOutput } from "@/lib/coach";
import { dayKey } from "@/lib/days";
import { backRetraces, goBack } from "@/lib/back";
import { beginGoing } from "@/lib/going";
import { forgetProfile } from "@/lib/held";
import { hostileRecordOf } from "@/lib/hostile";
import { repairsFromScore } from "@/lib/index-score";
import { parsePracticeId } from "@/lib/lesson-progress";
import { grooveFor } from "@/lib/life";
import { readable, withTimeout } from "@/lib/load";
import { NO_TOPIC, TODAYS_PRACTICE, recordingName, recordingTopic } from "@/lib/log";
import { computeMetrics, isScorable, substance, type StarCount } from "@/lib/metrics";
import { placeOf } from "@/lib/on-record";
import { plainRead } from "@/lib/plain-read";
import { poolHere } from "@/lib/pool";
import { fromRow } from "@/lib/presence";
import { restartRulesOf } from "@/lib/restarts";
import { topicFromLessonId } from "@/lib/rep-config";
import { againHref } from "@/lib/rep-href";
import { canSayAgain } from "@/lib/say-again";
import { needsSupport } from "@/lib/support-line";
import { pausedTester, scoreSnapshot, showsMatchCheck, storedSnapshotInput } from "@/lib/tester";
import { useTester } from "@/lib/tester-client";
import { curly } from "@/lib/typeset";
import { shownSupply } from "@/lib/upgrade";
import { useOnSale } from "@/lib/use-on-sale";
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
const PAGE = "px-4 pb-[var(--nav-clear)] pt-7";

interface Stored { rep: StoredRep | null; audio: string | null; /** its sound was kept, and the link to it did not come */ lost: boolean; place: ReturnType<typeof placeOf> }
/** How long the page waits to be told which of theirs this is. The phone has usually kept the answer (lib/client-data.ts). */
const PLACE_MS = 1500;
/** And for the link to its sound: half of what the whole page has. */
const LINK_MS = 4000;
const linkTo = (id: string) => withTimeout(repAudioUrl(id), LINK_MS).catch(() => null);
/**
 * The playback link is asked for in the same read, so the page lands once: a
 * player that came after it would push the words they had started on. A link that
 * fails is no player, never a failed page: the recording is still all here. And it is
 * said to have failed, because one that never had a sound looks the same.
 */
async function readStored(id: string): Promise<Stored> {
  const [rep, spine] = await Promise.all([fetchRep(id), withTimeout(fetchRepSpine(), PLACE_MS).catch(() => null)]);
  const audio = rep?.audio_path ? await linkTo(rep.id) : null;
  return { rep, audio, lost: !!rep?.audio_path && !audio, place: placeOf(spine, id) };
}

/** What the phone had of it before its page was opened: the Log's own row. */
interface Kept { rep: RepRow; place: Stored["place"] }
/** That row as a stored one, with none of its words. */
const wordless = (rep: RepRow): StoredRep => ({ ...rep, transcript: "", focus: null, strength: null, supply: null, audio_path: null, xp_multiplier: 1, boss_topic_id: null, accuracy: null, capture_mode: "voice", delivery_metrics: null, presence_score: null, delivery_moments: null });

/** The day it was, with the game or the boss it was made for, and what it was about. */
function Head({ rep, back }: { rep: RepRow; back: { href: string; label: string } }) {
  /* What the Log's row called it (#506). "Today's practice" is for a row that has no day over it, and "Recording" is what all of them are. */
  const title = recordingTopic(rep, poolHere());
  const name = recordingName(rep);
  const made = new Date(rep.created_at);
  /* the year where it is not this one, as the Log's row says it */
  const date = made.toLocaleDateString(undefined, { weekday: "long", day: "numeric", month: "long", ...(made.getFullYear() === new Date().getFullYear() ? {} : { year: "numeric" }) });
  const under = parsePracticeId(rep.lesson_id) || [title, NO_TOPIC, TODAYS_PRACTICE].includes(name) ? null : name;
  return <ScreenHeader eyebrow={under ? `${date}, ${curly(under)}` : date} title={curly(title)} back={back} />;
}

type Judged = CoachOutput["dimensions"];
const inPlainWords = (all: Judged): Judged => Object.fromEntries(Object.entries(all).map(([key, d]) => [key, { ...d, citedMoment: plainRead(d.citedMoment ?? ""), improve: plainRead(d.improve ?? "") }])) as Judged;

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
    /* A stored pair shows only while it still passes the checks any pair must (#429), and what the coach said of each of the four keeps its text with the app's own names for a pause in plain words (#484). */
    coach: rep.focus && dims?.tier2 ? { focus: rep.focus, strength: "", supply: shownSupply(rep.supply, rep.transcript), coachLine: "", dimensions: inPlainWords(dims.tier2) } : null,
    ethosIndex: rep.ethos_index,
    restartRules: restartRulesOf(dims),
    accuracy: rep.accuracy,
    capped: dims?.capped === true,
    day: dayKey(new Date(rep.created_at)) === dayKey(new Date()) ? "today" : "that day",
    /* The row's own word for it (0037) where it carries one; otherwise the rule the server wrote it by. One with a score was scorable whatever its words. */
    scorable: rep.scorable ?? (rep.ethos_index !== null || isScorable(metrics.substance)),
  };
}

/** One recording from the Log: the groove it is, what it came to, the words to press and hear, and what made its score. */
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
  const onSale = useOnSale();
  const stuck = useStuck(failed, stored !== null);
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
  /* The link alone, once more: it did not come, or the hour it is good for has gone by. The rest of the page is here, and stays as it is. */
  const linkAgain = useCallback(async () => {
    const audio = await linkTo(id);
    if (audio) setStored((s) => s && { ...s, audio, lost: false });
  }, [id]);
  const readPlan = useCallback(() => fetchProfile().then((p) => setPremium(p?.premium ?? false)).catch(() => setPlanFailed(true)), []);
  useEffect(() => {
    void load();
    void readPlan();
  }, [load, readPlan]);

  /*
   * Deleted is off every screen at once and written down (lib/going.ts), and offered back in the
   * Log, on the strip over the tabs (components/result/JustDeleted.tsx): this page is of
   * something that is not there any more. Once the question has gone the page follows it, a step
   * back where the Log was under it.
   */
  const [asks, setAsks] = useState(false);
  const yes = useRef(false);
  useEffect(() => {
    if (asks || !yes.current) return;
    if (backRetraces(BACK.href)) goBack(); else router.replace(BACK.href);
  }, [asks, router]);
  const remove = async () => {
    take.pause();
    yes.current = true;
    beginGoing(id, stored?.rep?.client_id ?? null, stored?.rep ?? undefined);
    return null;
  };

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

  /* A page of its own, so nothing stands over it: what it was of is not known, or is not the point. */
  if (stuck) return <main className={PAGE}><ErrorState page {...stuck} back={back} title="This recording didn’t load" body="It’s safe, and still in your Log." where="A recording" onRetry={load} /></main>;
  if (stored === null) {
    return (
      <main className={PAGE} data-stored="waits">
        {/* The header is drawn for real, so the way back works while it reads. */}
        {kept ? <Head rep={kept.rep} back={back} /> : <ScreenHeader title={<Skeleton type="large-title" lines={["17rem", "9rem"]} />} back={back} eyebrow={<Skeleton type="" lines={["9rem"]} />} />}
        {kept ? <CameThen {...kept} /> : null}
        <Bones top={!kept} />
      </main>
    );
  }
  if (!rep || !view || !groove) {
    return (
      <main className={PAGE}>
        <div className="stuck" data-missing="">
          <ScreenHeader title="That one isn’t here" subtitle="It may have been deleted, or be on another account." back={back} />
          <StandsOn pose="peek"><KeyLink href={back.href}>{BACK_KEY[back.href] ?? "Back to the Log"}</KeyLink></StandsOn>
        </div>
      </main>
    );
  }

  const delivery = fromRow(rep.delivery_metrics);
  /* the verdict on a round of Hostile Q&A is filed on its opening */
  const round = hostileRecordOf(rep.round);
  const upsell = () => setPaywall({ reason: "Delivery readout · premium", headline: "See what the camera measured", first: "video" });
  return (
    /* The tab bar stays, with the Log lit (#442). */
    <main className={PAGE} data-stored="">
      <Head rep={rep} back={back} />
      {take.element}
      <RepResult
        result={view}
        topic={topicFromLessonId(rep.lesson_id)}
        take={take}
        link={{ lost: stored.lost, ask: linkAgain }}
        groove={groove}
        no={stored.place?.no}
        best={!heavy && !!stored.place?.best}
        beaten={beaten}
        again={canSayAgain(rep.lesson_id, { premium: premium ?? heldPremium(), rounds: heldGameRounds() ?? heldReps() ?? [] }) ? <KeyLink tone="plain" size="s" href={againHref(rep.lesson_id)}>Say it again</KeyLink> : null}
        verdict={round ? <StoredVerdict record={round} id={rep.id} /> : null}
        camera={
          /* The clip lived in the tab that made it and nowhere else: what is left is its moments, which the sound still has, and its numbers. */
          !delivery ? null : premium === null && !planFailed ? onSale && (
            <SkeletonRegion label="Loading what the camera saw"><Skeleton type="text-head" lines={["60%"]} className="mt-8" /><Skeleton type="text-row" lines={["90%", "74%"]} className="mt-3" /></SkeletonRegion>
          ) : <PresenceCard metrics={delivery} moments={rep.delivery_moments ?? []} premium={premium !== false} take={take} onUpgrade={upsell} />
        }
        under={
          <>
            {/* A friend's question about this one, once everything it is about has been read. */}
            {!heavy && rep.client_id && showsMatchCheck({ tester, scorable: rep.ethos_index !== null, clientId: rep.client_id }) ? <MatchCheck key={rep.client_id} clientId={rep.client_id} repId={rep.id} scores={scoreSnapshot(storedSnapshotInput(rep), rep.presence_score, "log")} className="mt-7" /> : null}
            {!heavy && pausedTester(tester) && rep.ethos_index !== null ? <TesterPaused back={`/rep/${rep.id}`} className="mt-7" /> : null}
            <div className="mt-5" data-delete="">
              <RedRow onPress={() => setAsks(true)}>Delete this recording</RedRow>
            </div>
          </>
        }
      />
      {asks ? <Confirm title="Delete this recording?" line="Its sound, its words and its score go, and its groove comes off your record. If it was your only one that day, the day goes too. You keep your coins." action="Delete it" onYes={remove} onClose={() => setAsks(false)} /> : null}
      {/* once they are in, what the camera saw is right behind the sheet before it goes */}
      {paywall ? <Paywall {...paywall} onIn={() => { forgetProfile(); void readPlan(); }} onUnlocked={() => setPaywall(null)} onClose={() => setPaywall(null)} /> : null}
    </main>
  );
}

/** Its number and its groove, before its words are there: the page is laid out as it will be, and the sound is still being asked for. */
function CameThen({ rep, place }: Kept) {
  const view = useMemo(() => viewOf(wordless(rep)), [rep]);
  const beaten = !!place?.beaten;
  /* in the colour of its skill until its words are here, as the dial is unlit: what was said may take the gold back */
  const groove = useMemo(() => grooveFor(rep), [rep]);
  const none = useTakeAudio(null, rep.duration_s);
  const sound = useTakeSound(none, rep.duration_s);
  return <Came waits result={view} topic={topicFromLessonId(rep.lesson_id)} best={!!place?.best} beaten={beaten} record={<TakeRecord waits take={none} sound={sound} groove={groove} seconds={rep.duration_s} no={place?.no} />} />;
}

/** The shape of what is on its way: the number and the record where the phone has neither, then the words and a row for each number. */
function Bones({ top }: { top: boolean }) {
  return (
    <SkeletonRegion label="Loading this recording">
      {top ? (
        <div className="take-top">
          <div className="min-w-0"><Skeleton type="huge" lines={["8.5rem"]} /><Skeleton type="take-under" lines={["9rem", "4rem"]} className="mt-2" /></div>
          <span className="take-record" aria-hidden="true"><span className="tr-disc" /></span>
        </div>
      ) : null}
      <div className="take-said"><Skeleton type="words" lines={["94%", "86%", "97%", "78%", "91%", "54%"]} /></div>
      <div className="take-rows">{["5rem", "6rem", "5.4rem", "3.6rem"].map((w) => <span key={w} className="go-row"><Skeleton type="" lines={[w]} /></span>)}</div>
    </SkeletonRegion>
  );
}
