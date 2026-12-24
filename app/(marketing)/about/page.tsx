import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { MarketingBack, MarketingLink, StrangerOnly } from "@/components/MarketingBack";
import { KeyLink } from "@/components/press/Key";
import { Line } from "@/components/press/Line";
import { Caught, Opening, PITCHED } from "@/components/press/Pitch";
import { Wordmark } from "@/components/press/brand";
import { LESSONS } from "@/content/lessons";
import { FREE_DAYS } from "@/lib/allowance-copy";
import { HOSTILE_FREE_ROUNDS } from "@/lib/hostile";
import { DAILY_GRANT } from "@/lib/metering";
import { OG_BASE } from "@/lib/og";
import { PER_RECORD } from "@/lib/record";
import { Price } from "./Price";
import { Record, Tail, Voice } from "./Shown";

export const metadata: Metadata = {
  title: "Ethos: speaking practice that counts your ums",
  description: "Talk for a minute. Ethos counts your ums, your pauses and your pace, and shows you where each one was.",
  openGraph: {
    ...OG_BASE,
    title: "Ethos: speaking practice that counts your ums",
    description: "Talk for a minute. Ethos counts your ums, your pauses and your pace, and shows you where each one was.",
  },
};

/** What each plan gives, row for row, every figure from the code that keeps it (lib/metering.ts, lib/hostile.ts, lib/games.ts, app/boss, app/history). */
const PLANS: readonly [what: string, free: string, premium: string][] = [
  ["Lessons", `All ${LESSONS.length}`, `All ${LESSONS.length}`],
  ["Recordings scored", `${DAILY_GRANT} a day`, "Every one"],
  ["Your Log", `Last ${FREE_DAYS}\u00a0days, and\u00a0day\u00a01`, "All of it"],
  ["Q&A", "Any time", "Any time"],
  ["Hostile Q&A", `${HOSTILE_FREE_ROUNDS} rounds a day`, "More rounds"],
  ["Speed rush, Interview", "1 round a day", "Any time"],
  ["Weekly boss", "Once a week", "Any topic, any\u00a0time"],
];

/** Past the landing, which has said this sentence already, to the first thing he says (app/welcome/FirstRun.tsx). */
const START = "/welcome#hello";

const FOOT_LINK = "inline-flex min-h-11 items-center text-link text-ink-2";

/**
 * About: what a stranger reads first, and a row in Settings, Help.
 *
 * It is made of the app. The sentence at the top is the landing's (Pitch), and
 * under it are the three things that are only Ethos's, each shown doing what it
 * does and said in a line. Then what is free and what is not, and one key,
 * which is at the top and again at the foot.
 *
 * Every word of it is in what the server sends. What moves is the stylesheet's
 * (the sentence) or arrives when it is scrolled to (Shown.tsx). On a wide window
 * it leaves the app's column (`data-wide`, app/globals.css): words at the left on
 * one edge, what they are about beside them.
 */
export default function About() {
  /* A stranger's top row, and what the server sends everybody. From Settings, MarketingBack puts the way back in its place once the page has read `?from`. */
  const stranger = (
    <div className="flex min-h-11 items-center justify-between">
      <Wordmark size={30} />
      <Link href="/signin" className="screen-bar-link">Sign in</Link>
    </div>
  );
  return (
    <main data-wide className="about">
      <Suspense fallback={stranger}><MarketingBack stranger={stranger} /></Suspense>

      <Opening>Speaking practice that counts your ums.</Opening>
      <StrangerOnly><KeyLink href={START} className="about-go">Get started</KeyLink></StrangerOnly>

      <section className="about-part">
        <div>
          <h2 className="about-title">A minute is a line</h2>
          <p className="tip mt-2">The dots are a minute nobody’s said yet. Talk and they stand up. Every um gets a number.</p>
        </div>
        <Voice />
      </section>

      <section className="about-part">
        <div>
          <h2 className="about-title">A recording is a groove</h2>
          <p className="tip mt-2">It breaks where you paused, with a white mark for every um. {PER_RECORD} fill a record, and then it goes gold.</p>
        </div>
        <Record />
      </section>

      <section className="about-part">
        <div>
          <h2 className="about-title">A day is a stripe</h2>
          <p className="tip mt-2">This is Demos. Every day in a row adds a gold stripe to his tail. After 12 it won’t fit beside him.</p>
        </div>
        <Tail />
      </section>

      <section className="about-part">
        <div>
          <h2 className="about-title">What’s free, and what isn’t</h2>
          <p className="tip mt-2">Money never buys a score, a star or a stripe.</p>
        </div>
        <div>
          <table className="about-plans">
            <thead>
              <tr><td /><th scope="col">Free</th><th scope="col" className="text-royal-ink">Premium</th></tr>
            </thead>
            <tbody>
              {PLANS.map(([what, free, premium]) => <tr key={what}><th scope="row">{what}</th><td>{free}</td><td>{premium}</td></tr>)}
            </tbody>
          </table>
          <Price />
        </div>
      </section>

      <StrangerOnly>
        <section className="about-turn">
          <h2 className="pitch about-title"><Caught n={PITCHED + 1}>Um,</Caught> your turn</h2>
          {/* a minute nobody has said yet */}
          <div className="about-dots"><Line to={0} height={26} className="about-line" /><div className="ends" aria-hidden="true"><span>0:00</span><span>1:00</span></div></div>
          {/* The same key as the one at the top, again where the page ends. */}
          <div data-press-ok="the page's one key, again at its foot"><KeyLink href={START} className="about-go">Get started</KeyLink></div>
        </section>
      </StrangerOnly>

      <footer className="about-foot">
        <p className="text-caption text-ink-2">Ethos is Aristotle’s word for why people believe a speaker.</p>
        <p className="mt-1 flex flex-wrap gap-x-6">
          <MarketingLink href="/privacy" className={FOOT_LINK}>Privacy</MarketingLink>
          <MarketingLink href="/terms" className={FOOT_LINK}>Terms</MarketingLink>
          <a href="mailto:hello@speakethos.com" className={FOOT_LINK}>hello@speakethos.com</a>
        </p>
      </footer>
    </main>
  );
}
