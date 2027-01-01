"use client";

import Link from "next/link";
import { useLayoutEffect, useRef, useState } from "react";
import { Demos, type DemosPose } from "@/components/demos/Demos";
import { comeFrom, isComing, leaveAt } from "@/components/press/carry";
import { Coming } from "@/components/press/Coming";
import { inSentence, type ColdTopic } from "@/lib/cold-topics";
import { askFit, askTurned, BOSS_GO, BOSS_HERE, BOSS_WENT, bossSays, figureFirst, type BossWeek } from "@/lib/games-menu";

/** What it was last time shows on his face: he leans on this week's from behind and means it, and once he is taken he is up on it, sat down laughing, or with his arms folded. Where nobody can say how it went he is asleep on it: resting till Monday, which is all there is to say (he stood there wide-eyed, and it meant nothing). */
const HIS: Record<Exclude<BossWeek, null>, DemosPose> = { open: "focused", beaten: "beaten", standing: "smug", done: "asleep" };

/**
 * This week's boss, as the poster of Games: a room in ink, what he asks in big words at its
 * left ("Explain plate tectonics"), and him at its right, behind the front of it, with his
 * ears over its top edge. He is on this page once, and it is here: a boss is waiting.
 *
 * The front of the room holds the page's one orange key, which says what pressing it does,
 * and beside it the score to beat, as a figure. The poster is the link, so a press anywhere
 * on it presses that key, and the poster itself has no lip: a lip never sits in a lip. He
 * goes down with the key.
 *
 * Once the week's is done there is nothing left to press for, so it says how that went and
 * the orange goes: the key is paper. One they beat is gold until Monday, and its key is the
 * gold's own paper. It still opens: how it went is behind it, and on Premium another.
 *
 * The key does not change its width when what is read arrives. It is the whole front of the
 * room from the first frame, but for somebody this phone knows to have a score to beat
 * (lib/kept-count.ts): that keeps its place beside it while the recordings are read. The place
 * was kept for everybody, and the one orange key on the page jumped as it woke.
 */
export function BossKey({ topic, week, last, premium, arrive, all = false, waits = false, quiet = false, href = "/boss" }: {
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
  /** beaten, and by every one of his points: a win on the score alone never says they were all there */
  all?: boolean;
  /** there is a score to beat, this phone says, and it is still being read: its place is kept. Not once the read has failed: nothing is coming */
  waits?: boolean;
  /** the support line came up in this visit (lib/account-gate.ts `resting`): it can be pressed as ever, and it does not ask to be */
  quiet?: boolean;
  /** where it leads, for somebody who has to sign before the next one (lib/games-wall.ts) */
  href?: string;
}) {
  const { says: plain, fact } = bossSays(week, { asks: topic ? `Explain ${inSentence(topic.title)}` : "A new topic", last, premium, all });
  /* a word longer than the column beside him may turn where a dictionary turns it, so it is not said small */
  const says = askTurned(plain);
  const done = week !== null && week !== "open";
  /* He hops off it on to the floor of the page it opens, and back on to it from there (app/boss/page.tsx): he was here all along, and does not turn up as well. */
  const him = useRef<HTMLSpanElement>(null);
  const [back] = useState(() => isComing("him"));
  const turnsUp = arrive && !back;
  useLayoutEffect(() => comeFrom("him", him.current?.querySelector<HTMLElement>(".demos") ?? null), []);
  /* the score to beat is a figure, and it stands on the front of the room beside the key; when the next one comes is only words, under how it went */
  const beat = fact ? figureFirst(fact) : null;
  return (
    <div className="boss-key" data-week={week ?? undefined}>
      {/* the room: one flat wall, and the light behind him drawn on it as rings */}
      <span className="boss-wall booth" data-dark="" aria-hidden="true"><span className="booth-rings" /></span>
      {/* in a room of ink he has the colours he has in the dark, as he has on the page it opens; on gold he has the day's */}
      <span ref={him} className="boss-him" data-dark={week === "beaten" ? undefined : ""} data-behind={done ? undefined : ".boss-band"} aria-hidden="true"><Demos key={turnsUp ? "arrive" : "here"} pose={HIS[week ?? "open"]} size="100%" arrive={turnsUp} /></span>
      <Link href={href} className="boss-face" data-tone={week === "beaten" ? "gold" : done || quiet ? "plain" : "go"} data-press="row" data-haptic={done && week !== "beaten" ? "tap" : "primary"} onClick={(e) => { if (href === "/boss" && !e.metaKey && !e.ctrlKey && !e.shiftKey && !e.altKey) leaveAt("him", e.currentTarget.parentElement?.querySelector(".demos")); }}>
        <span className="boss-says" data-dark="">
          <span className="cap">{BOSS_HERE}</span>
          {/* A server does not know the week, so the line keeps its place and says nothing yet. Not rows of dots: Games is there at once when it is opened cold, with nothing on it that waits (scripts/check-held.mjs holds it to that), and the phone says the week before it is first drawn. */}
          <span className="boss-ask" data-fit={askFit(says)} style={{ visibility: topic ? undefined : "hidden" }}>{says}</span>
          {beat && !beat.figure ? <span className="pk-fact cap">{beat.is}</span> : null}
        </span>
        {/* the front of the room, a step darker under its ledge: the key is on it, and his paw is over its edge */}
        <span className="boss-band" data-dark="">
          {/* the score to beat, as big as any figure the app holds; its place is kept while it is on its way, so the key beside it is as wide when it comes */}
          {beat?.figure ? <span className="pk-fact boss-beat"><b className="fig">{beat.figure}</b> <span className="cap">{beat.is}</span></span> : waits ? <span className="boss-beat" aria-hidden="true" /> : null}
          <span className="key boss-go" data-tone={done || quiet ? "plain" : "go"} data-press-ok="the poster round it is the link, so a press anywhere on the poster presses this key">{done ? BOSS_WENT : BOSS_GO}<Coming /></span>
          {done ? null : <Paw />}
        </span>
      </Link>
    </div>
  );
}

/** one of his, over the edge of it */
const Paw = () => <svg className="boss-paw" data-paw="" viewBox="0 0 30 24" aria-hidden="true"><ellipse cx="15.8" cy="12.8" rx="14" ry="11" fill="var(--demos-dark-lo, #561A10)" /><ellipse cx="15" cy="11" rx="13.6" ry="10.6" fill="var(--demos-dark, #6E2518)" /><path d="M10.4 15.2v4.6M19 15.5V20" stroke="var(--demos-dark-lo, #561A10)" strokeWidth="2.4" strokeLinecap="round" /></svg>;
