"use client";

import { useLayoutEffect, useRef, useState } from "react";
import { Demos } from "@/components/demos/Demos";
import { comeFrom, isComing, leaveAt } from "@/components/press/carry";
import { KeyLink } from "@/components/press/Key";
import { inSentence, type ColdTopic } from "@/lib/cold-topics";
import { bossFact, type BossWeek } from "@/lib/games-menu";
import { BOSS_NAME } from "@/lib/home-modes";

/**
 * This week's boss: the one orange thing in Games, because it is the one that
 * changes every week. It says what it asks ("Explain plate tectonics") and the
 * number to beat, and Demos leans on it from behind and means it, as he does on the
 * page it opens. He goes down with it.
 *
 * Once the week's is done there is nothing left to press for, so it says so and
 * the orange goes. One they beat is gold until Monday. It still opens: the take is
 * behind it, and on Premium another.
 */
export function BossKey({ topic, week, last, arrive }: {
  /** null until the device's clock is read: a server does not know the week */
  topic: ColdTopic | null;
  /** null while the recordings are read */
  week: BossWeek;
  /** the number to beat: null on a first, undefined until it is known */
  last: number | null | undefined;
  /** he has just turned up with a new one */
  arrive: boolean;
}) {
  const fact = bossFact(week, last);
  const done = week === "done" || week === "beaten";
  /* He hops off it into the middle of the page it opens, and back on to it from there (app/boss/page.tsx): he was here all along, and does not turn up as well. */
  const him = useRef<HTMLSpanElement>(null);
  const [back] = useState(() => isComing("him"));
  const turnsUp = arrive && !back;
  useLayoutEffect(() => comeFrom("him", him.current?.querySelector<HTMLElement>(".demos") ?? null), []);
  return (
    <div className="boss-key">
      <span ref={him} className="boss-him" data-behind=".boss-face" aria-hidden="true"><Demos key={turnsUp ? "arrive" : "here"} pose={done ? "pleased" : "focused"} size="100%" arrive={turnsUp} /></span>
      <KeyLink href="/boss" tone={week === "beaten" ? "gold" : done ? "plain" : "go"} className="boss-face" onClick={(e) => { if (!e.metaKey && !e.ctrlKey && !e.shiftKey && !e.altKey) leaveAt("him", e.currentTarget.parentElement?.querySelector(".demos")); }}>
        <span className="pk-name w-full">
          <span>{BOSS_NAME}</span>
          {fact ? <span className={`pk-fact ${week === "done" ? "text-good-ink" : ""}`}>{fact.say}</span> : null}
        </span>
        {/* a server does not know the week, so the line keeps its place and says nothing yet */}
        <span className="boss-ask" style={{ visibility: topic ? undefined : "hidden" }}>{!topic ? "A new topic" : done ? topic.title : `Explain ${inSentence(topic.title)}`}</span>
        {/* one paw over the edge of it */}
        <svg className="boss-paw" data-paw="" viewBox="0 0 30 24" aria-hidden="true"><ellipse cx="15.8" cy="12.8" rx="14" ry="11" fill="var(--demos-dark-lo, #561A10)" /><ellipse cx="15" cy="11" rx="13.6" ry="10.6" fill="var(--demos-dark, #6E2518)" /><path d="M10.4 15.2v4.6M19 15.5V20" stroke="var(--demos-dark-lo, #561A10)" strokeWidth="2.4" strokeLinecap="round" /></svg>
      </KeyLink>
    </div>
  );
}
