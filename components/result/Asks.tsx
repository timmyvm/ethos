"use client";

/**
 * What is asked on the way out of a recording: at most one of them, once, and
 * never between two recordings (lib/result-steps.ts says which). Each is a screen
 * with a quiet way past it, and past it is exactly where they were going.
 */

import { useEffect, useRef, useState } from "react";
import { ComparisonCard } from "@/components/ComparisonCard";
import { Paywall } from "@/components/LazyPaywall";
import { Foot, TOP } from "@/components/press/Flow";
import { Key, KeyLink } from "@/components/press/Key";
import { Count, DaysBooth, unitOf } from "@/components/StreakMoment";
import { readOnboarding } from "@/lib/answers";
import type { RepRow } from "@/lib/client-data";
import { markGateShown } from "@/lib/onboarding";
import { buildPortfolio } from "@/lib/portfolio";
import { markProMomentShown } from "@/lib/pro-moment";
import { boardLine, saveWallLine, SINCE_LINE, sinceDayOneCard, sinceShows } from "@/lib/since-day-one";

/**
 * The save wall (DECISIONS #134): three days in a row that live only in this
 * browser. His tail is them, so it is his tail that is on the screen. One key
 * saves it, and Not now goes on to exactly where they were going.
 */
export function SaveWall({ streak, busy = false, onSkip }: { streak: number; /** pressed, and what comes next is still being read */ busy?: boolean; onSkip: () => void }) {
  const days = Math.max(streak, 1);
  const head = useRef<HTMLHeadingElement>(null);
  /* Shown is shown, whatever is pressed: once per browser. */
  useEffect(() => { markGateShown("streak"); head.current?.focus({ preventScroll: true }); }, []);
  return (
    <>
      {/* the page before it was the day itself: the same booth, the same count, and what is under it is what there is to lose */}
      <DaysBooth stripes={days} pose="pleased" counts={[days]}>
        <div data-save-wall="" className="rise">
          <h1 ref={head} tabIndex={-1} className="sr-only">{boardLine(days)}</h1>
          <div aria-hidden="true"><Count n={days} /><p className="under streak-unit">{unitOf(days)}</p></div>
          <p className="tip" style={{ textWrap: "pretty" }}>{saveWallLine(days)}</p>
        </div>
      </DaysBooth>
      <Foot><KeyLink href="/signup">{days === 1 ? "Keep it" : "Keep them"}</KeyLink><Key tone="quiet" busy={busy} onClick={onSkip}>Not now</Key></Foot>
    </>
  );
}

/**
 * Since day one, from the third day they have spoken on (DECISIONS #11): the
 * number they said they would watch, then and now, seen in full before anything
 * is said about Premium. The archive and the coaching are what it sells, never a
 * run or a number of theirs: those are kept either way.
 */
export function SinceDayOne({ reps, total, days, busy = false, onSkip }: { reps: RepRow[]; /** every recording, from the spine (#545) */ total: number; days: number; busy?: boolean; onSkip: () => void }) {
  const [sheet, setSheet] = useState(false);
  const head = useRef<HTMLHeadingElement>(null);
  const lead = buildPortfolio(readOnboarding().answers).focus?.metric;
  /* It stands only on two measured ends on two days (#526) and a number that has not got worse. Should the rows change under the screen, they go on where they were going, and it is still due. */
  const comparable = sinceShows(sinceDayOneCard(reps, lead));
  useEffect(() => {
    if (comparable) { markProMomentShown(); head.current?.focus({ preventScroll: true }); } else onSkip();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  if (!comparable) return null;
  return (
    <>
      <div data-since-stage="" className="flex min-h-0 flex-1 flex-col overflow-y-auto" style={{ padding: `${TOP} var(--gutter) 18px` }}>
        <h1 ref={head} tabIndex={-1} className="topic" style={{ marginTop: "min(14px, 1.6cqh)", outline: "none" }}>Since day one</h1>
        <ComparisonCard reps={reps} total={total} lead={lead} />
        <p className="take-hint" style={{ margin: 0, paddingTop: "min(16px, 1.8cqh)" }}>{SINCE_LINE}</p>
      </div>
      <Foot><Key tone="royal" onClick={() => setSheet(true)}>See Premium</Key><Key tone="quiet" busy={busy} onClick={onSkip}>Not now</Key></Foot>
      {/* This is gone after a reload, so signing in comes back to You, which opens the sheet again. */}
      {sheet ? <Paywall reason={`Day ${days} of speaking`} returnTo="/you" onClose={() => setSheet(false)} onUnlocked={onSkip} /> : null}
    </>
  );
}
