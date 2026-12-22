"use client";

import Link from "next/link";
import { use, useCallback, useEffect, useState } from "react";
import { AudioScrubber } from "@/components/AudioScrubber";
import { useTakeAudio } from "@/components/TakeAudio";
import { Paywall } from "@/components/LazyPaywall";
import type { PaywallAsk } from "@/components/Paywall";
import { PresenceDetail, PresenceScore } from "@/components/PresenceCard";
import { RepResult, type ResultView } from "@/components/RepResult";
import { TraitChip } from "@/components/TraitChip";
import { Disclosure } from "@/components/ui/Disclosure";
import { LessonGlyph } from "@/components/lessons/LessonGlyph";
import { ErrorState } from "@/components/ui/ErrorState";
import { ScreenHeader } from "@/components/ui/ScreenHeader";
import { Skeleton, SkeletonRegion } from "@/components/ui/Skeleton";
import { MatchCheck } from "@/components/tester/MatchCheck";
import { TesterPaused } from "@/components/tester/TesterPaused";
import { lessonById } from "@/content/lessons";
import {
  fetchProfile,
  fetchRep,
  repAudioUrl,
  type StoredRep,
} from "@/lib/client-data";
import { parsePracticeId } from "@/lib/lesson-progress";
import { readable, readFailure } from "@/lib/load";
import { recordingName, recordingTopic, recordingTrait } from "@/lib/log";
import { poolHere } from "@/lib/pool";
import { repairsFromScore } from "@/lib/index-score";
import { computeMetrics, isScorable, substance, type StarCount } from "@/lib/metrics";
import { fromRow } from "@/lib/presence";
import { plainRead, tracedStrength } from "@/lib/plain-read";
import { topicFromLessonId } from "@/lib/rep-config";
import { shownSupply } from "@/lib/upgrade";
import { modById } from "@/lib/stress-mods";
import { pausedTester, scoreSnapshot, showsMatchCheck, storedSnapshotInput } from "@/lib/tester";
import { useTester } from "@/lib/tester-client";
import { usePaywallReturn } from "@/lib/use-paywall-return";

/** Where back goes, on every state of this screen: the Log, Today when
    Today's test tile opened it (#402, its Answer: `?from=today`), or
    the boss's lobby when its spent week's See your take did (`?from=boss`). */
const BACK = { href: "/history", label: "Log" };
const BACK_TODAY = { href: "/", label: "Today" };
const BACK_BOSS = { href: "/boss", label: "Weekly boss" };
/** The date line's height with no date to print, so the title holds
    one y from the skeleton to whichever state replaces it. */
const HELD = "\u00a0";

/** What the read settles to: the row (or null for none) and its audio. */
interface Stored {
  rep: StoredRep | null;
  audio: string | null;
}

/**
 * The playback link, asked for inside the same read so the page lands
 * once: a player arriving after the page would swap the numbers'
 * static filler chips for itself (RepResult's hasPlayer) a beat after
 * the reader started on them. A link that fails is no player, never a
 * failed page: the recording is still all here.
 */
async function readStored(id: string): Promise<Stored> {
  const rep = await fetchRep(id);
  const audio = rep?.audio_path ? await repAudioUrl(rep.id).catch(() => null) : null;
  return { rep, audio };
}

/** One recording from the log, rebuilt from its stored row. */
export default function RepDetail({
  params,
  searchParams,
}: {
  params: Promise<{ id: string }>;
  searchParams: Promise<{ from?: string | string[] }>;
}) {
  const { id } = use(params);
  const { from } = use(searchParams);
  const back = from === "today" ? BACK_TODAY : from === "boss" ? BACK_BOSS : BACK;
  const [stored, setStored] = useState<Stored | null>(null);
  const [failed, setFailed] = useState(false);
  /** The plan: null until the profile answers, and on a failed read.
   *  Unknown is never free (#353): no teaser and no paywall over it. */
  const [premium, setPremium] = useState<boolean | null>(null);
  /** The plan's read failed: unknown for good, drawn unlocked, never walled. */
  const [planFailed, setPlanFailed] = useState(false);
  const [paywall, setPaywall] = useState<PaywallAsk | null>(null);
  /* The recording's one audio element (#424): Hear it back, a word's
     "Said at" (#411) and the Pause row's moments play through it. */
  const take = useTakeAudio(stored?.audio ?? null, stored?.rep?.duration_s ?? 0);
  /* Tester mode (docs/testers.md): a tester can answer, or change, the
     match question about any recording here, after the live results. */
  const tester = useTester();
  // Back from the paywall's account doors or Checkout's back arrow
  // (paywall=1): the sheet opens again where it was.
  usePaywallReturn(() => setPaywall({ reason: "Premium" }));

  /*
   * log-12: a failed read and a missing row are different screens. The
   * catch used to send both to "Recording not found.", which tells
   * someone on a dead connection that the recording is gone. Through
   * `readable`, the 8s ceiling applies too, so a read that never
   * answers ends in the retry instead of a shimmer.
   */
  const load = useCallback(async () => {
    setFailed(false);
    setStored(null);
    const read = await readable(() => readStored(id));
    if (read.ok) setStored(read.data);
    else setFailed(true);
  }, [id]);

  /* Opened from Today's Answer (#402): the question comes into view once
     it has mounted, which is once the row and the tester state are read.
     It sits at the page's foot, so it is brought to the bottom of the
     screen, its scroll margin keeping the answers clear of the edge.
     Centring it was impossible, and the page arrives mid-push: while the
     incoming screen still stands 24px to the right, a phone can lay the
     page out wider (and so taller) for a few frames, and a scroll made
     then left Too low, About right and Too high under the screen's edge.
     So for a moment it is brought back whenever it hangs below the edge,
     until the reader moves the page themselves. */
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
    const mine = () => {
      held = false;
    };
    const events = ["touchstart", "wheel", "keydown", "pointerdown"] as const;
    for (const e of events) window.addEventListener(e, mine, { passive: true });
    return () => {
      cancelAnimationFrame(frame);
      for (const e of events) window.removeEventListener(e, mine);
    };
  }, [stored, tester]);

  useEffect(() => {
    void load();
    fetchProfile()
      .then((p) => setPremium(p?.premium ?? false))
      .catch(() => setPlanFailed(true));
  }, [load]);

  if (failed) {
    return (
      <main className="px-5 pb-[var(--nav-clear)] pt-7">
        <ScreenHeader title="Recording" eyebrow={HELD} back={back} />
        <ErrorState
          className="mt-4"
          {...readFailure("This recording")}
          onRetry={() => void load()}
        />
      </main>
    );
  }

  if (stored === null) {
    return (
      <main className="px-5 pb-[var(--nav-clear)] pt-7">
        {/* The header is drawn for real, so the way back works while
            the read is in flight; only the date waits. "Recording" is
            what every recording is until its row says which. */}
        <ScreenHeader
          title="Recording"
          back={back}
          eyebrow={
            <span className="block py-1">
              <Skeleton className="h-3 w-36" />
            </span>
          }
        />
        <RecordingSkeleton />
      </main>
    );
  }

  const { rep, audio } = stored;

  if (!rep) {
    return (
      <main className="px-5 pb-[var(--nav-clear)] pt-7">
        <ScreenHeader title="Recording" eyebrow={HELD} back={back} />
        <p className="font-display mt-4 text-row">This recording isn&apos;t in your Log</p>
      </main>
    );
  }

  // Stored rows keep the derived fields; the metric shape is rebuilt
  // from what was saved rather than recomputed from audio.
  const metrics = {
    ...computeMetrics([], rep.duration_s),
    durationS: rep.duration_s,
    wpm: rep.wpm,
    fillerCount: rep.filler_count,
    /* One decimal, as the results print it ("6.7 a minute"; it read 6.67). */
    fillersPerMin:
      rep.duration_s > 0
        ? Math.round((rep.filler_count / (rep.duration_s / 60)) * 10) / 10
        : 0,
    fillers: rep.fillers ?? [],
    pauses: rep.pauses ?? [],
    heldPauses: (rep.pauses ?? []).filter((p) => p.kind !== "beat").length,
    composedPauses: (rep.pauses ?? []).filter((p) => p.kind === "pre").length,
    midSentencePauses: (rep.pauses ?? []).filter((p) => p.kind === "mid")
      .length,
    stars: rep.stars as StarCount,
    // Length and variety, from the stored words: the row has no word
    // count column and the screen printed "0 words" over the transcript.
    substance: substance(rep.transcript),
    // Sentence restarts, read back from the stored score: the row keeps
    // no count, and a count of 0 here put "No sentence restarts" under
    // every score (the review of #502).
    ...(() => {
      const r = repairsFromScore(rep.dimensions?.tier1?.repairs, rep.duration_s);
      return r ? { repairCount: r.repairCount, repairsPerMin: r.repairsPerMin, repairsAtLeast: r.atLeast } : {};
    })(),
  };

  const dims = rep.dimensions;
  const view: ResultView = {
    transcript: rep.transcript,
    words: Array.isArray(rep.words) ? rep.words : null,
    repId: rep.id,
    metrics,
    tier1: dims?.tier1 ?? { pause: 0, fillers: 0, pace: 0, range: 0 },
    anchors: dims?.anchors ?? { hedgeCount: 0, restartCount: 0 },
    /* The coach no longer needs an upgrade (#429): one that said none
       keeps its Kept and its judged dimensions. A stored pair shows only
       while it still passes the checks any pair must, so an old
       "um" to "(pause)" stops showing. A stored read keeps its text and
       is drawn with the app's own pause labels in plain words (#484,
       lib/plain-read.ts): "7 mid-sentence pauses against 1 composed
       pause." reads "You paused mid-sentence 7 times and between
       sentences once.", and what went well shows only its sentences
       that trace to a number or a quote ("0 fillers in 59 seconds.
       Nothing filled the gaps." reads "0 fillers in 59 seconds."). */
    coach:
      rep.focus && dims?.tier2
        ? {
            focus: plainRead(rep.focus),
            strength: tracedStrength(plainRead(rep.strength ?? "")),
            supply: shownSupply(rep.supply, rep.transcript),
            coachLine: "",
            dimensions: dims.tier2,
          }
        : null,
    ethosIndex: rep.ethos_index,
    previousIndex: null,
    accuracy: rep.accuracy,
    capped: dims?.capped === true,
    /*
     * Whether it could be scored (P3, L1-06): the view never said, so a
     * take too short to score read "Demos's read is missing" and listed
     * five scores out of 100 the server never gave it. The row's own
     * `scorable` (migration 0037) when it carries one; fetchRep does not
     * select it, so otherwise the same rule the server wrote it by, the
     * stored transcript's substance (lib/rep-substance.ts), and a take
     * with an Ethos score was scorable whatever its words.
     */
    scorable: rep.scorable ?? (rep.ethos_index !== null || isScorable(metrics.substance)),
  };

  const date = new Date(rep.created_at).toLocaleDateString(undefined, {
    weekday: "long",
    day: "numeric",
    month: "long",
  });
  const topic = topicFromLessonId(rep.lesson_id);
  const delivery = fromRow(rep.delivery_metrics);
  const trait = recordingTrait(rep);
  const mods = rep.mods ?? [];
  // M27: a lesson's practice says which lesson, and opens it.
  const practice = parsePracticeId(rep.lesson_id);
  const lesson = practice ? lessonById(practice.lessonId) : null;
  /* What the Log's row called it (#506): the topic in this phone's pool,
     as the recorder resolved it (#492). Under it, what was practised
     ("Punctuate with silence", "Q&A, level 2"), unless the lesson's row
     below says it or it would only repeat the title or the eyebrow. */
  const topicTitle = recordingTopic(rep, poolHere());
  const name = recordingName(rep);
  const practisedLine =
    lesson || name === topicTitle || name === "Recording" ? null : name;

  return (
    /* The tab bar stays on this page, Log lit (#442): the foot clears it. */
    <main className="px-5 pb-[var(--nav-clear)] pt-7">
      {/* log-3: the screen names the recording the Log row named, with
          the date over it, and its way back stays in the bar from the
          transcript down. Since #506 the row names what was talked
          about, so the page does too (a tap lands on the thing tapped);
          what it was practising is the line under it, or the lesson's
          own row below for a lesson's practice. The eyebrow is the date
          alone: a boss's practised line is its one name, "Weekly boss"
          (#494 review), so ", boss" after the date said it twice. */}
      <ScreenHeader
        eyebrow={date}
        title={topicTitle}
        subtitle={practisedLine ?? undefined}
        back={back}
      />

      {/* The trait it practised (M11) and what made it harder, as the
          chips they are, one height in one row. A recording that
          practised no one trait wears no colour. */}
      {(trait || mods.length > 0) && (
        <div className="mt-2 flex flex-wrap items-center gap-1.5">
          {trait && <TraitChip trait={trait} size="sm" />}
          {mods.map((m) => (
            <span
              key={m}
              className="font-display inline-flex h-[22px] items-center rounded-full bg-surface px-2 text-caption font-bold leading-none text-ink"
            >
              {modById(m)?.name ?? m}
            </span>
          ))}
          {/* What the difficulty multiplied, on a take that paid: a take
              with no star pays no XP at any multiplier (#510). */}
          {mods.length > 0 && rep.stars > 0 && (
            <span className="ml-0.5 text-caption font-semibold text-stone-500">
              ×{rep.xp_multiplier} XP
            </span>
          )}
        </div>
      )}

      {/* The lesson it belongs to, one bare row with no card (Imprint's
          lesson sheet, "Featured in"): the art at 40, the lesson over
          the practice, the row's chevron. The glyph on its family's
          tile, as Lessons stands it (#559). */}
      {lesson && practice && (
        <Link
          href={`/lessons/${lesson.id}`}
          className="press-row -mx-2 mt-3 flex min-h-11 items-center gap-3.5 rounded-control px-2 py-1.5"
        >
          <span
            aria-hidden
            data-trait={lesson.trait}
            className="lesson-tile relative size-10 shrink-0 rounded-[8px]"
          >
            <LessonGlyph src={lesson.art} className="absolute inset-[18%]" />
          </span>
          <span className="min-w-0 flex-1">
            <span className="font-display block truncate text-row">
              {lesson.title}
            </span>
            <span className="block text-caption text-stone-500">
              Practice {practice.practice} of {lesson.practices.length}
            </span>
          </span>
          <Disclosure />
        </Link>
      )}

      {take.element}
      <RepResult
        result={view}
        topic={topic}
        player={
          audio ? (
            <AudioScrubber
              take={take}
              durationS={rep.duration_s}
              fillers={rep.fillers ?? []}
              pauses={rep.pauses ?? []}
            />
          ) : undefined
        }
        hasPlayer={!!audio}
        onPlay={(t) => take.play(t)}
        /* The Pause row's moments play from the stored audio (#424). */
        take={take}
        /* Where its pair now is (#507), with this recording as the way back. */
        sayDoor={
          <Link
            href={`/say?from=${encodeURIComponent(`/rep/${rep.id}`)}`}
            data-say-door
            className="press-row -mx-2 mt-2 flex min-h-11 items-center justify-between gap-3 rounded-control px-2 text-link text-ink"
          >
            <span>Saved to Say it better</span>
            <Disclosure />
          </Link>
        }
      />

      {/*
       * Presence, if this recording was made on camera. There is no
       * playback here and there never will be: the clip existed in the
       * tab that recorded it and nowhere else. What survives is the five
       * numbers and the timestamps.
       */}
      {delivery && premium === null && !planFailed && (
        <SkeletonRegion
          label="Loading what the camera measured"
          className="mt-7 border-t border-hairline pt-4"
        >
          <Skeleton className="h-7 w-40" />
          <Skeleton className="mt-3 h-24 w-full" />
        </SkeletonRegion>
      )}
      {delivery && (premium !== null || planFailed) && (
        <div className="mt-7 border-t border-hairline pt-4">
          <PresenceScore
            score={delivery.presenceScore}
            previous={null}
            premium={premium !== false}
            onUpgrade={() =>
              setPaywall({
                reason: "Presence · premium",
                headline: "See what the camera measured",
              })
            }
          />
          <PresenceDetail
            metrics={delivery}
            moments={rep.delivery_moments ?? []}
            premium={premium !== false}
            videoUrl={null}
            onUpgrade={() =>
              setPaywall({
                reason: "Delivery readout · premium",
                headline: "See what the camera measured",
              })
            }
          />
        </div>
      )}

      {/* A tester's question about this recording, at the foot, once
          everything it is about has been read: an answer given on the
          results opens as it was left, and one never given can be. */}
      {rep.client_id &&
        showsMatchCheck({ tester, scorable: rep.ethos_index !== null, clientId: rep.client_id }) && (
          <MatchCheck
            key={rep.client_id}
            clientId={rep.client_id}
            repId={rep.id}
            scores={scoreSnapshot(storedSnapshotInput(rep), rep.presence_score, "log")}
            className="mt-7 border-t border-hairline pt-4"
          />
        )}
      {/* A tester on an older consent: where the question would be, that
          testing is paused, and agreeing comes back here (review D1). */}
      {pausedTester(tester) && rep.ethos_index !== null && (
        <TesterPaused back={`/rep/${rep.id}`} className="mt-7 border-t border-hairline pt-4" />
      )}

      {paywall && (
        <Paywall
          reason={paywall.reason}
          headline={paywall.headline}
          onClose={() => setPaywall(null)}
        />
      )}
    </main>
  );
}

/**
 * The stored recording while its row is in flight, shaped to what
 * replaces it (PRINCIPLES 8): the trait chip, the 56px hero with its
 * label and stars, Demos at 112 beside his bubble, then the dimensions
 * head, the rows' headline and the rows' card, the way RepResult draws
 * them now (#458, #471, #484: no level-up line under the hero, no line
 * under the head, no foot under the rows).
 */
function RecordingSkeleton() {
  return (
    <SkeletonRegion label="Loading this recording">
      <Skeleton className="mt-2 h-[22px] w-16" rounded="rounded-full" />
      <div className="mt-5 flex items-center gap-3.5">
        <Skeleton className="h-14 w-28" />
        <Skeleton className="h-4 w-28" />
        <Skeleton className="ml-auto h-5 w-[74px]" />
      </div>
      <div className="mt-7 flex items-start gap-3">
        <Skeleton className="size-28 shrink-0" rounded="rounded-full" />
        <Skeleton className="h-20 flex-1" rounded="rounded-card" />
      </div>
      {/* "Your scores" (#484: no caption under it any more), the
          rows' headline in two lines of body, then the nine rows out of
          100 with no foot, at DimensionList's height (576 at 390, 375
          and 320 with no row open). */}
      <Line className="section-head mt-7" width="w-44" />
      <div className="mt-3">
        <Line className="text-body" width="w-full" />
        <Line className="text-body" width="w-48" />
      </div>
      <Skeleton className="mt-3 h-[576px] w-full" rounded="rounded-card" />
    </SkeletonRegion>
  );
}

/**
 * One line of type at its role's own height, the words invisible and a
 * bar where they would be, so the line that replaces it is the same
 * height to the pixel (the Log's score card skeleton does the same).
 */
function Line({ className, width }: { className: string; width: string }) {
  return (
    <div className={`relative ${className}`}>
      <span className="invisible">Ag</span>
      <Skeleton className={`absolute inset-y-[22%] left-0 ${width}`} />
    </div>
  );
}
