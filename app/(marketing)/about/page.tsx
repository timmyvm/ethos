import Link from "next/link";
import { Suspense } from "react";
import type { Metadata } from "next";
import { DemosArt } from "@/components/DemosArt";
import { MarketingBack, MarketingLink, StrangerOnly } from "@/components/MarketingBack";
import { PauseBar } from "@/components/PauseBar";
import { LogStage } from "@/components/log/LogStage";
import type { Pause } from "@/lib/metrics";
import type { PauseVerdict } from "@/lib/pause-quality";
import { ACTION_CLASS } from "@/lib/ui";
import { OG_BASE } from "@/lib/og";

export const metadata: Metadata = {
  title: "Ethos: practice being worth listening to",
  // §8: the acquisition line. Clarity converts at zero awareness:
  // "practice" says daily rather than one-off, and "worth listening to"
  // names the thing being built without dragging in fear of the podium.
  description:
    "Practice being worth listening to. Five minutes of practice a day, measured against timestamps, not vibes.",
  openGraph: { ...OG_BASE,
    title: "Ethos: practice being worth listening to",
    description:
      "Courses teach theory. Ethos is daily practice: one prompt, 60 seconds, every number measured.",
  },
};

/**
 * One minute of somebody's practice, as the pause map draws it
 * (marketing-5): six held pauses, four that landed a point (sage) and
 * two that were searching (hollow), so both marks and the legend show.
 * Labelled a sample on the page, like the score card above it.
 */
const SAMPLE_PAUSES: (Pause & { verdict: PauseVerdict })[] = [
  { t: 0, len: 1.1, kind: "pre", verdict: "opening" },
  { t: 9.4, len: 1.5, kind: "pre", verdict: "landing" },
  { t: 19.1, len: 1.2, kind: "mid", verdict: "hesitation" },
  { t: 30.6, len: 1.7, kind: "pre", verdict: "landing" },
  { t: 41.3, len: 0.9, kind: "mid", verdict: "hesitation" },
  { t: 50.2, len: 1.4, kind: "pre", verdict: "landing" },
];

/** A footer link: a 44px target in the caption's voice (marketing-9). */
/* An example line for the sample stage, not anyone's numbers: 21
   recordings from 564 to 612 (+48) with their dips. The caption says it
   is an example (the reel's build 4): "▲ 48 since you started" over no
   label read as a promise of what a reader's own line would do. */
const SAMPLE_SERIES = [
  564, 571, 566, 579, 574, 583, 580, 588, 585, 591, 597, 590, 598, 603, 599, 606, 602, 609, 605, 611,
  612,
];

const FOOT_LINK =
  "press inline-flex min-h-11 items-center px-3 font-semibold text-stone-500 hover:text-ink";

/**
 * Landing page. Symptom-first headline structure (mechanics.md, adopted
 * from Wellspoken's marketing) kept strictly inside vision.md's
 * no-manufactured-insecurity rule: name the felt moment honestly, never
 * imply the reader is inadequate, never sell fear.
 *
 * The page shows the product rather than describing it (marketing-1,
 * -5): the real score card and the real pause map, each labelled a
 * sample. Demos arrives once, waving, in the hero (marketing-4, -7).
 */
export default function About() {
  // A stranger's top row, and the static HTML for everyone: the
  // wordmark and the way in. From Settings, MarketingBack puts the way
  // back in its place once the page has read `?from` (marketing-2).
  const stranger = (
    <div className="flex min-h-11 items-center justify-between">
      <div className="font-display text-lead font-extrabold">ethos</div>
      {/* The bar's own trailing link (15/600 ink, a 44px target), so
          this row speaks the app's bar grammar; -mr-2 sets the word on
          the gutter. */}
      <Link href="/signin" className="screen-bar-link press -mr-2">
        Sign in
      </Link>
    </div>
  );

  return (
    <main className="px-5 pb-[max(2.5rem,env(safe-area-inset-bottom))]">
      {/* The app's bar geometry: 44px at the top, under the status bar. */}
      <div className="pt-[env(safe-area-inset-top)]">
        <Suspense fallback={stranger}>
          <MarketingBack stranger={stranger} />
        </Suspense>
      </div>

      <DemosArt pose="wave" size={120} className="-ml-2 mt-6" />
      <h1 className="large-title mt-4">
        You had the point. <span className="block">It came out fuzzy.</span>
      </h1>
      <p className="mt-4 text-balance text-read text-stone-800">
        That&apos;s a practice problem. One prompt a day, 60 seconds of
        talking, and every second of it measured.
      </p>

      {/* The way in, for a stranger only: from Settings the reader has
          an account already (F3). */}
      <StrangerOnly>
        <Link href="/welcome" className={`${ACTION_CLASS} mt-6`}>
          Take the floor
        </Link>
        <p className="mt-3 text-center text-caption text-stone-500">
          One quick account, then you&apos;re speaking.
        </p>
      </StrangerOnly>

      <section className="card elev-2 mt-12 p-5">
        <h2 className="font-display text-lead font-bold">The daily loop</h2>
        <ol className="mt-3 space-y-3 text-read text-stone-800">
          <li>
            <span className="font-semibold text-ink">One prompt.</span>{" "}
            Impromptu, explain-it, argue-against-yourself. It changes daily.
          </li>
          <li>
            <span className="font-semibold text-ink">60 seconds.</span> You
            talk. That&apos;s the whole ask.
          </li>
          <li>
            <span className="font-semibold text-ink">Hard numbers.</span>{" "}
            Filler count with timestamps, words a minute, and a pause map
            that separates composure from panic.
          </li>
          <li>
            <span className="font-semibold text-ink">One focus.</span> One
            thing for tomorrow, tied to a number.
          </li>
          <li>
            <span className="font-semibold text-ink">Say it better.</span> A
            better way to say what you said, from your own transcript,
            tested out loud until you say it on your own.
          </li>
        </ol>
      </section>

      {/* "Hard numbers", shown: the stage the Log draws (#506), with
          example numbers, said to be an example, and where a reader's
          own line begins. */}
      <div className="mt-12">
        <LogStage index={612} first={564} series={SAMPLE_SERIES} recordings={21} />
        <p className="mt-2 text-caption text-stone-500">Example numbers: your line starts with your first recording.</p>
        <p className="mt-3 text-body font-semibold">
          If we can&apos;t point at a timestamp, we don&apos;t say it.
        </p>
      </div>

      <h2 className="font-display mt-12 text-title">We score silence</h2>
      <p className="mt-3 text-read text-stone-800">
        Ethos times every pause and marks where it landed: before a
        sentence, or inside one.
      </p>
      <div className="mt-4">
        <PauseBar pauses={SAMPLE_PAUSES} durationS={60} />
      </div>

      {/*
       * §7: the differentiator is FORMAT, not features. Yoodli already
       * does body language and eye contact over webcam, and it is not a
       * small player: $40M Series B in Dec 2025 at a $300M valuation,
       * Google and Databricks as enterprise clients, a Toastmasters
       * partnership covering ~300k members. Claiming nobody does body
       * language would be false and checkable, which is the fastest way
       * to lose the one thing this product sells.
       */}
      {/* Video is the web's, on a computer: the iPhone app never offers
          it (lib/pose-client.ts videoOffered), so inside the app
          (`<html data-shell="app">`, lib/native-shell.ts) these two
          sections are not drawn, and the app names no other product
          (review fix F3, 2.3.1(a)). */}
      <div className="[[data-shell=app]_&]:hidden">
        <h2 className="font-display mt-12 text-title">Daily, with video</h2>
        <p className="mt-3 text-read text-stone-800">
          Yoodli is a strong rehearsal tool: it reads your body language
          before a big talk. Ethos is for the days in between: five minutes,
          every day, with a streak to keep and video if you want it.
        </p>

        <h2 className="font-display mt-12 text-title">
          The camera is optional, and it stays here
        </h2>
        <p className="mt-3 text-read text-stone-800">
          With video on, your posture, gestures and eye line are read{" "}
          <span className="font-semibold text-ink">on your device</span>. Only
          the numbers worked out from it are uploaded, never a frame.
        </p>
      </div>

      <h2 className="font-display mt-12 text-title">What you can count on</h2>
      <ul className="mt-3 list-disc space-y-2 pl-5 text-read text-stone-800 marker:text-stone-300">
        <li>Every claim traces to a number.</li>
        <li>Money never buys stars, streaks or a higher score. You earn them.</li>
        <li>Five minutes a day.</li>
      </ul>

      <StrangerOnly>
        <Link href="/welcome" className={`${ACTION_CLASS} mt-10`}>
          Take the floor
        </Link>
      </StrangerOnly>

      <footer className="mt-12 border-t border-hairline pt-6 text-center text-caption text-stone-400">
        <p>
          Ethos, from Aristotle. Logos is logic, pathos is emotion, ethos is
          the credibility of the speaker.
        </p>
        <div className="mt-2 flex flex-wrap justify-center">
          <MarketingLink href="/privacy" className={FOOT_LINK}>
            Privacy
          </MarketingLink>
          <MarketingLink href="/terms" className={FOOT_LINK}>
            Terms
          </MarketingLink>
          <a href="mailto:hello@speakethos.com" className={FOOT_LINK}>
            hello@speakethos.com
          </a>
        </div>
      </footer>
    </main>
  );
}
