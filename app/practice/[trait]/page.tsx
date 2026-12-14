"use client";

import Link from "next/link";
import { notFound, useParams, useRouter, useSearchParams } from "next/navigation";
import { Suspense, useEffect, useState } from "react";
import { LessonScreen } from "@/components/LessonScreen";
import { Ring } from "@/components/Ring";
import { CountUp } from "@/components/CountUp";
import { Disclosure } from "@/components/ui/Disclosure";
import { NORMS } from "@/content/norms";
import { TRAIT, type TraitId } from "@/content/traits";
import { fetchReps } from "@/lib/client-data";
import { readable } from "@/lib/load";
import { ErrorLine } from "@/components/ui/ErrorState";
import { DURATION } from "@/lib/motion";
import { backFrom, fromParam, withFrom } from "@/lib/back-from";
import { haptic } from "@/lib/haptics";
import { claimTrait, seedTraits } from "@/lib/owed-once";
import { playSound } from "@/lib/sound";
import { repHref } from "@/lib/rep-config";
import {
  fmtRaw,
  nextLine,
  nextTrait,
  ordinal,
  placeHold,
  placeLine,
  readTraitsFromRow,
  withUnit,
  type TraitReading,
} from "@/lib/trait-readings";

/**
 * A lesson (DECISIONS #258). One trait, start to finish.
 *
 * This is what replaced the road. The lesson exists because a NUMBER
 * said so, the screen says which number on the way in, and it says what
 * moved on the way out. Nothing here is unlocked by a star and nothing
 * is gated by a position in a sequence: the only reason this lesson is
 * the one you are looking at is that this trait was your lowest.
 *
 * The shape, in order:
 *
 *   name       the trait, the percentile, the ring. What and where.
 *   why        why a listener cares, and the distinction people miss.
 *   how        the tactics.
 *   example    the same line said two ways, so the distinction is
 *              something you can hear rather than something asserted.
 *   practice   sixty seconds, with the tactic on screen.
 *   after      the ring MOVES, the percentile counts to its new value,
 *              and the next trait is named with its number.
 *
 * The example step is skipped for a trait without approved copy, rather
 * than filled with something written on the spot.
 */
const STEPS = ["name", "why", "how", "example", "practice", "after"] as const;
type Step = (typeof STEPS)[number];

/** Each step's title, which the next step's back names (D18). */
const STEP_TITLE: Record<Step, (trait: string) => string> = {
  name: (trait) => trait,
  why: () => "Why it matters",
  how: () => "The technique",
  example: () => "Same words, moved",
  practice: () => "Sixty seconds",
  after: (trait) => trait,
};

export default function Practice() {
  return (
    <Suspense fallback={<main className="px-5 pt-7" />}>
      <Lesson />
    </Suspense>
  );
}

function Lesson() {
  const params = useParams<{ trait: string }>();
  const router = useRouter();
  const search = useSearchParams();
  const from = fromParam(search.get("from"));
  const parent = backFrom(from, "today");
  const id = params.trait as TraitId;
  const def = TRAIT[id];

  /* The example step is skipped for a trait without approved copy. */
  const steps = STEPS.filter((s) => s !== "example" || def?.walkthrough);

  const [readings, setReadings] = useState<TraitReading[] | null>(null);
  const [before, setBefore] = useState<TraitReading | null>(null);
  /*
   * practice-detail-1: whether the read has come back at all, success,
   * nothing recorded yet, or a failure. Until it has, nothing on the
   * screen is a number: the ring thinks and the figure is a dash, never
   * a 0 (STATE: unknown progress is never drawn as zero).
   */
  const [loaded, setLoaded] = useState(false);
  /* The read failed or never answered: "didn't load", with a retry,
     never "Record once" to someone who has (#147). */
  const [failed, setFailed] = useState(false);
  const [attempt, setAttempt] = useState(0);
  /*
   * `?done=1` is how the recorder hands the lesson back: the walk goes
   * out to /rep and returns to the last step, where the new reading is
   * waiting to be compared with the one it left on. Read on the FIRST
   * render (practice-detail-5), so the return paints the last step
   * straight away instead of one frame of the first step and a slide.
   */
  const [i, setI] = useState(() => (search.get("done") === "1" ? steps.length - 1 : 0));

  useEffect(() => {
    let live = true;
    setFailed(false);
    // Under the page-level ceiling, so a hung read ends in the retry.
    void readable(() => fetchReps(30)).then((read) => {
        if (!live) return;
        if (!read.ok) {
          setFailed(true);
          setLoaded(true);
          return;
        }
        const reps = read.data;
        if (reps.length > 0) {
          const last = readTraitsFromRow(reps[reps.length - 1]);
          setReadings(last);
          /* The ring's rise is owed once (plan section 4): a trait this
             phone has no reading for is kept as it is now, silently, so
             only a rise after this can sound (lib/owed-once.ts). */
          seedTraits(Object.fromEntries(last.map((r) => [r.id, r.fraction])));
          /*
           * The comparison is against the recording BEFORE this one, not
           * against a stored snapshot: a snapshot would go stale the
           * moment somebody recorded outside the lesson, and then the
           * screen would claim a change that did not happen here.
           */
          if (reps.length > 1) {
            const prev = readTraitsFromRow(reps[reps.length - 2]);
            setBefore(prev.find((r) => r.id === id) ?? null);
          }
        }
        setLoaded(true);
      });
    return () => {
      live = false;
    };
  }, [id, attempt]);

  const retry = () => {
    setLoaded(false);
    setFailed(false);
    setAttempt((n) => n + 1);
  };
  /* Above the tap, where LessonScreen anchors an aside: a failed read
     says so and offers the read again. */
  const readFailed = failed ? (
    <ErrorLine className="text-center" onRetry={retry}>
      Your reading didn&apos;t load.
    </ErrorLine>
  ) : undefined;

  if (!def) notFound();

  const step: Step = steps[Math.min(i, steps.length - 1)];
  const now = readings?.find((r) => r.id === id) ?? null;
  /* The scale's quality is the norm's, known before any read lands. */
  const provisional = NORMS[id].quality === "provisional";
  const go = (n: number) => setI(Math.max(0, Math.min(n, steps.length - 1)));
  /*
   * Step 0's back is the way OUT, not `undefined` (#279). This route is
   * in Nav's BARE list, so it draws no tab bar, and `LessonScreen` only
   * renders its back row when `onBack` is truthy: between them, the
   * first screen of a lesson had no control on it but the one that goes
   * deeper. A lesson is entered by tapping a trait on Today and has to
   * be leavable the same way.
   *
   * practice-detail-24: the way out REPLACES this entry with Today
   * rather than stacking Today on top of it, so the OS back gesture from
   * Today never reopens the lesson.
   */
  const back = i > 0 ? () => go(i - 1) : () => router.replace(parent.href);
  /*
   * D18: the back names where it goes. Out of the walk, the tab that
   * opened it (`?from=`, Today's tiles by default); inside it, the step
   * before, by its title, the way a pushed screen names its parent.
   */
  const backLabel = i > 0 ? STEP_TITLE[steps[i - 1]](def.name) : parent.label;

  /*
   * What every step shares. The trait (practice-detail-6): `data-trait`
   * on <main>, so the rings, the eyebrow and the distinction wear its
   * tone, the colour the tile on Today wore when it was tapped. The axis
   * (practice-detail-3, wellspoken-course s2): eyebrow, title and line
   * centred on the ring's line, and the block centred in the height
   * above the tap, so the six steps read as one layout.
   */
  const frame = { fill: true, stageGrows: true, align: "center", stepKey: step, trait: id, backLabel } as const;

  /*
   * R3: the trait's stage takes the free height on every step and the
   * ring stands centred on it, scaled to the room (principle 7). It is
   * the same element from the first step to the recording, so it stays
   * put while the words change under it; the walk ends on the last
   * step, where the ring finally moves.
   */
  const stage = (
    <>
      <Ring
        value={now?.fraction ?? null}
        size={RING}
        tone="trait"
        state={loaded ? "idle" : "thinking"}
        delay={220}
        /* The scale is provisional or it is not, and the big ring on
           the lesson's stage is the loudest place in the app to be
           quiet about that. */
        provisional={now !== null && provisional}
        className={COIN}
      >
        <RingCentre id={id} raw={now?.raw ?? null} percentile={now?.percentile ?? null} />
      </Ring>
    </>
  );

  // ---- name -------------------------------------------------------------
  if (step === "name") {
    /*
     * practice-detail-2: "Today's lesson" claims the app chose this, so
     * it is said only where it did: this trait is the one `nextTrait`
     * would send somebody to. A provisional scale never chooses, and
     * nothing has chosen while the read is in flight, so both say what
     * the screen is.
     */
    const lowest = readings ? nextTrait(readings)?.next.id === id : false;
    return (
      <LessonScreen
        {...frame}
        onBack={back}
        /* E29: "Trait", as on the trait sheet. "Practice" named a tab
           on a screen opened from Today. */
        eyebrow={lowest ? "Today's lesson" : "Trait"}
        title={def.name}
        line={def.what}
        art={stage}
        /*
         * The reason, said on the way in, in one plain sentence. The
         * measurement itself sits by the ring (practice-detail-7);
         * this line says what the ring's number is worth. Held at one
         * line while the read is in flight, so the block does not
         * move when it lands.
         */
        aside={readFailed}
        fineprint={
          /* D29: the ring says the number and its percentile, so the
             fine print says only where they come from, the same line on
             a provisional scale (said by the ring to a screen reader,
             Ring's `provisional`, never as a disclaimer). Held at the
             landed line's height while the read is in flight, the same
             words drawn invisible (`placeHold`), so nothing moves when
             it lands (#471 review: a held blank had no height, and the
             three lines that land moved the title 57px). */
          !loaded
            ? (
                <span aria-hidden className="invisible">
                  {placeHold(id)}
                </span>
              )
            : failed
              ? undefined
              : !now
                ? "Record once to place this trait."
                : /* The ring's percentile in words, which way is better
                     in them ("93rd" beside Fillers read as more fillers
                     than most), and what it is against (#471: "what is
                     it based off of and is it on a leaderboard"):
                     published research, never other users, an estimate
                     while the scale is provisional. */
                  placeLine(now, lowest)
        }
        action={{ label: "Why it matters", onPress: () => go(i + 1) }}
      />
    );
  }

  // ---- why --------------------------------------------------------------
  if (step === "why") {
    return (
      <LessonScreen
        {...frame}
        onBack={back}
        eyebrow={def.name}
        art={stage}
        title="Why it matters"
        line={def.why}
        controls={
          /* The distinction is the hinge: the one thing people have
             wrong about this trait. It gets a ground of its own rather
             than a second line, because a lesson that can be skimmed
             past its hinge is a tip. The trait's ground, not sage
             (practice-detail-15): nothing on it is earned. */
          <div className="rounded-card bg-(--tone-stage) p-4">
            <h2 className="detail-head tone-ink">The part people miss</h2>
            <p className="mt-2 text-read text-stone-800 text-pretty">{def.distinction}</p>
          </div>
        }
        action={{ label: "How to do it", onPress: () => go(i + 1) }}
      />
    );
  }

  // ---- how --------------------------------------------------------------
  if (step === "how") {
    return (
      <LessonScreen
        {...frame}
        onBack={back}
        eyebrow={def.name}
        art={stage}
        title="The technique"
        howTo={def.howTo}
        lead="howTo"
        ladder
        action={{
          /* "Show me", not "Hear it": the example is read, and "Hear it
             back" is the stored recording's audio. */
          label: def.walkthrough ? "Show me" : "Start",
          onPress: () => go(i + 1),
        }}
      />
    );
  }

  // ---- example ----------------------------------------------------------
  if (step === "example" && def.walkthrough) {
    const w = def.walkthrough;
    return (
      <LessonScreen
        {...frame}
        onBack={back}
        eyebrow={def.name}
        art={stage}
        title="Same words, moved"
        line={w.note}
        controls={
          <div className="space-y-3">
            {/* Named for where the pause falls (#484, #490): "Searching"
                and "Landed" were the app's words for it. */}
            <Line label="Mid-sentence" text={w.before} />
            <Line label="Between sentences" text={w.after} lit />
          </div>
        }
        action={{ label: "Start", onPress: () => go(i + 1) }}
      />
    );
  }

  // ---- practice ---------------------------------------------------------
  if (step === "practice") {
    return (
      <LessonScreen
        {...frame}
        onBack={back}
        eyebrow={def.name}
        art={stage}
        title="Sixty seconds"
        line={def.howTo[0]}
        action={{
          label: "Record",
          href: repHref({ lesson: `trait-${id}`, back: withFrom(`/practice/${id}?done=1`, from) }),
        }}
        fineprint="The tactic stays on screen while you talk."
      />
    );
  }

  // ---- after ------------------------------------------------------------
  const nxt = readings ? nextTrait(readings) : null;
  const delta = now && before ? now.percentile - before.percentile : null;

  return (
    <LessonScreen
      {...frame}
      onBack={back}
      eyebrow={def.name}
      aside={readFailed}
      title={
        /* "Up 26" is a claim about the population. Where the scale is
           provisional there is no such claim to make, only a second
           measurement, so the screen says that instead. A title, so no
           full stop (#454). */
        delta !== null && delta > 0 && !provisional
          ? `${def.name}, up ${delta}`
          : loaded && !now && !failed
            ? /* The read came back with nothing to compare: no claim
                 that anything was measured. A failed read is not that. */
              `${def.name}, no reading yet`
            : `${def.name}, measured again`
      }
      line={
        /* One line held while the read is in flight, so the ring and
           the title above it stay where they are when it lands. */
        !now
          ? " "
          : provisional
            ? `${withUnit(id, now.raw)}${
                before ? `, from ${fmtRaw(before.raw)} last time.` : "."
              }`
            : `${ordinal(now.percentile)} percentile${
                before ? `, from the ${ordinal(before.percentile)}.` : "."
              }`
      }
      art={
        /* The ring travels from where it WAS to where it is, in front
           of them: the value it mounts with is the old one and the new
           one lands a beat later. That beat is the whole reward, and
           cutting to the answer throws it away. practice-detail-4: it
           is not mounted until the read is back, because mounted early
           it seeded on 0 and drew every change as a rise from empty;
           keyed on both values, so it always starts from the right
           one. Until then it thinks, with a dash, never a 0. */
        now ? (
          <MovingRing
            key={`${before?.fraction}-${now.fraction}`}
            id={id}
            from={before?.fraction ?? 0}
            fromRaw={before?.raw ?? now.raw}
            fromPercentile={before?.percentile ?? 0}
            to={now.fraction}
            raw={now.raw}
            percentile={now.percentile}
            provisional={provisional}
          />
        ) : (
          <Ring
            value={null}
            size={RING}
            tone="trait"
            state={loaded ? "idle" : "thinking"}
            className={COIN}
          >
            <RingCentre id={id} raw={null} percentile={null} />
          </Ring>
        )
      }
      controls={
        /* Latent while every norm is provisional (nextTrait returns
           nothing then); it wears the NEXT trait's tone, not this
           one's. */
        nxt && nxt.next.id !== id ? (
          <Link
            href={withFrom(`/practice/${nxt.next.id}`, from)}
            data-trait={nxt.next.id}
            className="card press flex items-center gap-3 p-4"
          >
            <Ring value={nxt.next.fraction} size={44} tone="trait" delay={500}>
              <span className="font-display text-link font-extrabold leading-none tabular-nums">
                {nxt.next.percentile}
              </span>
            </Ring>
            <span className="min-w-0 flex-1">
              <span className="eyebrow block">Next</span>
              <span className="font-display block text-body font-bold">
                {TRAIT[nxt.next.id].name}, {ordinal(nxt.next.percentile)}
              </span>
            </span>
            <Disclosure />
          </Link>
        ) : undefined
      }
      action={{ label: "Done", href: "/" }}
      /* The same invariant as the card: a percentile never stands on
         its own, including at the top of the scale (nextLine). */
      fineprint={now ? (nextLine(now) ?? undefined) : undefined}
    />
  );
}

/** The ring's drawn size (its viewBox and stroke, M18); the stage
 *  scales it to the room it is given. */
const RING = 168;
/** The beat before the ring travels from the old reading to the new: the arrival, then the change. */
const RISE_AT_MS = 650;
/*
 * R3, D29: the ring as an object on its stage, a disc of the ground
 * behind the trough so the number stays on plain ground, scaled to the
 * stage: its room less 56px over and under it, never wider than the
 * column, between 152 and 320 (its stroke scales with it through the
 * viewBox). The stage takes every spare pixel (E18, `stageGrows`), so
 * past 320 the ring stays 320 and stands centred in the taller stage:
 * the room is the stage's, never flat ground over the shelf.
 */
const COIN =
  "rounded-full bg-ground size-[clamp(152px,min(calc(100cqh_-_112px),100cqw),320px)]! [&>svg]:size-full";
/* The measured value steps up from num-l to num-hero once the ring is
   200px or more (a room 312px tall), so Pace's "155" fits the smaller
   ring of a 320 screen. */
const FIGURE =
  "font-display text-num-l tabular-nums [@container(min-height:312px)]:text-num-hero";

/**
 * D29: the ring's centre is the measurement, not the grade. The value
 * at num-hero, its unit under it, then the percentile in sentence
 * case. Unknown is a dash, with the two lines held (invisible) so
 * nothing moves when the read lands.
 */
function RingCentre({
  id,
  raw,
  percentile,
}: {
  id: TraitId;
  raw: number | null;
  percentile: number | null;
}) {
  const shown = raw === null ? null : fmtRaw(raw);
  return (
    <>
      {raw === null ? (
        <span aria-hidden className={`${FIGURE} opacity-60`}>
          –
        </span>
      ) : (
        <CountUp value={raw} format={fmtRaw} durationMs={DURATION.max} className={FIGURE} />
      )}
      {/* Under a 200px ring (a 320 screen) the unit steps down to the
          caption and takes a wider measure, so a three-line unit ("pauses
          between sentences a minute", "sentence restarts in 100 words",
          #502) stands in two lines and the value and the percentile stay
          inside the ring rather than on its stroke. */}
      <span
        className={`mt-1 max-w-[80%] text-center text-caption leading-tight font-medium text-stone-500 text-balance [@container(min-height:312px)]:mt-1.5 [@container(min-height:312px)]:max-w-[68%] [@container(min-height:312px)]:text-body ${
          raw === null ? "invisible" : ""
        }`}
      >
        {shown === "1" ? TRAIT[id].unitOne : TRAIT[id].unit}
      </span>
      <span
        className={`font-display mt-2 text-link font-semibold text-stone-500 ${
          percentile === null ? "invisible" : ""
        }`}
      >
        {ordinal(percentile ?? 0)} percentile
      </span>
    </>
  );
}

/**
 * The ring that moves. It mounts on the OLD value, waits for the screen
 * to arrive, then travels to the new one, so the change is something
 * that happens rather than something already on the screen when you got
 * there.
 */
function MovingRing({
  id,
  from,
  fromRaw,
  fromPercentile,
  to,
  raw,
  percentile,
  provisional = false,
}: {
  id: TraitId;
  from: number;
  fromRaw: number;
  fromPercentile: number;
  to: number;
  raw: number;
  percentile: number;
  provisional?: boolean;
}) {
  const [value, setValue] = useState(from);
  const [shown, setShown] = useState({ raw: fromRaw, percentile: fromPercentile });
  const [closing, setClosing] = useState(false);

  useEffect(() => {
    const t = setTimeout(() => {
      setValue(to);
      setShown({ raw, percentile });
      /* A lift only for a real rise from a real reading: a drop is never
         drawn as a gain, and a first reading has nothing to rise from. */
      if (to > from && from > 0) setClosing(true);
      /* And the ding with it (plan A35), heard and felt once per rise on
         this phone (`ethos.trait.heard`): the lift and the sound start in
         this one task, so the glass lands as the ring starts to lift. A
         drop, a first reading, a rise already heard are silent. */
      if (claimTrait(id, from, to)) {
        playSound("ding");
        haptic("ding");
      }
    }, RISE_AT_MS);
    return () => clearTimeout(t);
  }, [id, from, to, raw, percentile]);

  return (
    <Ring
      value={value}
      size={RING}
      tone="trait"
      state={closing ? "closing" : "idle"}
      delay={0}
      provisional={provisional}
      className={COIN}
      /* The ding carries this ring's moment; a ring that also closes at
         the top of the scale does not ring twice. */
      closeCue={false}
    >
      {/* The value and its percentile travel with the arc. */}
      <RingCentre id={id} raw={shown.raw} percentile={shown.percentile} />
    </Ring>
  );
}

/** One version of the line, in the transcript's own voice. */
function Line({ label, text, lit = false }: { label: string; text: string; lit?: boolean }) {
  return (
    <div
      className={`rounded-card border p-4 ${
        /* "Between sentences" stays sage: a pause in the right place is
           earned, Ring's own grammar for it. */
        lit ? "border-sage-300 bg-sage-50" : "border-edge bg-surface"
      }`}
    >
      <div className="eyebrow">{label}</div>
      <p className="mt-1.5 text-read text-stone-800 text-pretty">{text}</p>
    </div>
  );
}
