import type { Metadata } from "next";
import Link from "next/link";
import { Suspense, type ReactNode } from "react";
import { MarketingBack, MarketingLink, StrangerOnly } from "@/components/MarketingBack";
import { KeyLink } from "@/components/press/Key";
import { Line } from "@/components/press/Line";
import { Caught, Opening, PITCHED } from "@/components/press/Pitch";
import { Wordmark } from "@/components/press/Wordmark";
import { OG_BASE } from "@/lib/og";
import { PER_RECORD } from "@/lib/record";
import { Plans } from "./Plans";
import { Plays } from "./Plays";
import { Boss, Counts, Figures, Minute, Record, Rooms, Tail } from "./Shown";

export const metadata: Metadata = {
  title: "Ethos: speaking practice that counts your ums",
  description: "Talk for a minute. Ethos counts your ums, your pauses and your pace, and shows you where each one was.",
  openGraph: {
    ...OG_BASE,
    title: "Ethos: speaking practice that counts your ums",
    description: "Talk for a minute. Ethos counts your ums, your pauses and your pace, and shows you where each one was.",
  },
};

/** What Premium adds to each of the things under "What you get", where there is a Premium to have (lib/metering.ts, app/history, lib/hostile.ts, lib/games.ts, app/boss). */
const ADDS: readonly (readonly [what: string, premium: string])[] = [
  ["Recordings scored", "Every one"],
  ["Your Log", "All of it"],
  ["Hostile Q&A", "More rounds"],
  ["Speed rush, Interview", "Any time"],
  ["Weekly boss", "Any topic, any\u00a0time"],
];

/** Past the landing, which has said this sentence already, to the first thing he says (app/welcome/FirstRun.tsx). */
const START = "/welcome#hello";

const FOOT_LINK = "inline-flex min-h-11 items-center text-link text-ink-2";

/**
 * About: what a stranger reads first, and a row in Settings, Help.
 *
 * It is made of the app (./Shown.tsx). The sentence at the top is the landing's (Pitch), and under it
 * are the three things that are only Ethos's, each said in a line and shown as the app shows it: the
 * minute as the score's booth, the recording as the record on Today, the days as the tail on You. Then
 * what you get, which is the games as their rooms, the boss as his poster and the rest as figures. It
 * ends on the fourth um and a row of dots, and one key, which is at the top and again at the foot.
 *
 * Every word of it is in what the server sends, and so is every picture, finished. What moves is the
 * stylesheet's: the sentence at once, and each picture as it is met (./Plays.tsx). On a wide window it
 * leaves the app's column (`data-wide`, app/globals.css), and how it is laid out is app/look/front.css.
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

      <Plays className="about-part about-minute">
        <Says title="A minute is a line">Talk, and the dots stand up. Where you pause they stay down, and every um gets a number.</Says>
        <Minute />
        <Counts />
      </Plays>

      <div className="about-two">
        <Plays className="about-part">
          <Says title="A recording is a groove">It breaks where you paused, with a white mark for every um. {PER_RECORD} fill a record, and then it goes gold.</Says>
          <Record />
        </Plays>
        <Plays className="about-part">
          <Says title="A day is a stripe">Demos is the red panda. Every day in a row adds a gold stripe to his tail, and every four weeks are woven into one band.</Says>
          <Tail />
        </Plays>
      </div>

      <Plans adds={ADDS}><Figures /><Boss /><Rooms /></Plans>

      <StrangerOnly>
        <Plays className="about-turn">
          <div className="about-next booth" data-dark="">
            <h2 className="pitch"><Caught n={PITCHED + 1}>Um,</Caught> your turn</h2>
            {/* a minute nobody has said yet */}
            <div aria-hidden="true"><Line to={0} height="var(--dot)" className="about-line" /><div className="ends" data-met=""><span>0:00</span><span>1:00</span></div></div>
          </div>
          {/* The same key as the one at the top, again where the page ends. */}
          <div data-press-ok="the page's one key, again at its foot"><KeyLink href={START} className="about-go">Get started</KeyLink></div>
        </Plays>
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

const Says = ({ title, children }: { title: string; children: ReactNode }) => <div><h2 className="about-title">{title}</h2><p className="tip">{children}</p></div>;
