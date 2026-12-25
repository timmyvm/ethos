"use client";

import { useLayoutEffect, useRef, useState } from "react";
import { Demos, type DemosPose } from "@/components/demos/Demos";
import { comeFrom, isComing, leaveAt } from "@/components/press/carry";
import { KeyLink } from "@/components/press/Key";
import { NEXT_ONE } from "@/lib/auth-words";
import { inSentence, type ColdTopic } from "@/lib/cold-topics";
import { bossSays, type BossWeek } from "@/lib/games-menu";
import { BOSS_NAME } from "@/lib/home-modes";

/** What it was last time shows on his face: he leans on this week's from behind and means it, and once he is taken he is up on it, sat down laughing, or with his arms folded. */
const HIS: Record<Exclude<BossWeek, null>, DemosPose> = { open: "focused", beaten: "beaten", standing: "smug", done: "neutral" };

/**
 * This week's boss: the one orange thing in Games, because it is the one that
 * changes every week. It says what it asks ("Explain plate tectonics") and the
 * number to beat, and Demos leans on it from behind, as he does on the page it
 * opens. He goes down with it.
 *
 * Once the week's is done there is nothing left to press for, so it says how that
 * went and the orange goes. One they beat is gold until Monday. It still opens: how
 * it went is behind it, and on Premium another.
 */
export function BossKey({ topic, week, last, premium, arrive }: {
  /** null until the device's clock is read: a server does not know the week */
  topic: ColdTopic | null;
  /** null while the recordings are read */
  week: BossWeek;
  /** the number to beat: null on a first, undefined until it is known */
  last: number | null | undefined;
  /** null until it is known */
  premium: boolean | null;
  /** he has just turned up with a new one */
  arrive: boolean;
}) {
  const { says, fact } = bossSays(week, { asks: topic ? `Explain ${inSentence(topic.title)}` : "A new topic", last, premium });
  const done = week !== null && week !== "open";
  /* He hops off it on to the floor of the page it opens, and back on to it from there (app/boss/page.tsx): he was here all along, and does not turn up as well. */
  const him = useRef<HTMLSpanElement>(null);
  const [back] = useState(() => isComing("him"));
  const turnsUp = arrive && !back;
  useLayoutEffect(() => comeFrom("him", him.current?.querySelector<HTMLElement>(".demos") ?? null), []);
  return (
    <div className="boss-key" data-week={week ?? undefined}>
      <span ref={him} className="boss-him" data-behind={done ? undefined : ".boss-face"} aria-hidden="true"><Demos key={turnsUp ? "arrive" : "here"} pose={HIS[week ?? "open"]} size="100%" arrive={turnsUp} /></span>
      <KeyLink href="/boss" tone={week === "beaten" ? "gold" : done ? "plain" : "go"} className="boss-face" onClick={(e) => { if (!e.metaKey && !e.ctrlKey && !e.shiftKey && !e.altKey) leaveAt("him", e.currentTarget.parentElement?.querySelector(".demos")); }}>
        <span className="pk-name w-full">
          <span>{BOSS_NAME}</span>
          {fact ? <span className="pk-fact">{fact}</span> : null}
        </span>
        {/* a server does not know the week, so the line keeps its place and says nothing yet */}
        <span className="boss-ask" style={{ visibility: topic ? undefined : "hidden" }}>{says}</span>
        {done ? null : <Paw />}
      </KeyLink>
    </div>
  );
}

/** In its place for somebody who has had the one recording that needs no account (lib/games-wall.ts): the next of them needs one, so that is what there is to press. */
export function SignKey({ href }: { href: string }) {
  return (
    <div className="boss-key" data-week="sign">
      <span className="boss-him" aria-hidden="true"><Demos pose="listen" size="100%" /></span>
      <KeyLink href={href} className="boss-face">
        <span className="boss-ask">Put your name on it</span>
        <span className="boss-why">{NEXT_ONE}</span>
        <Paw />
      </KeyLink>
    </div>
  );
}

/** one of his, over the edge of it */
const Paw = () => <svg className="boss-paw" data-paw="" viewBox="0 0 30 24" aria-hidden="true"><ellipse cx="15.8" cy="12.8" rx="14" ry="11" fill="var(--demos-dark-lo, #561A10)" /><ellipse cx="15" cy="11" rx="13.6" ry="10.6" fill="var(--demos-dark, #6E2518)" /><path d="M10.4 15.2v4.6M19 15.5V20" stroke="var(--demos-dark-lo, #561A10)" strokeWidth="2.4" strokeLinecap="round" /></svg>;
