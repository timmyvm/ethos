"use client";

/**
 * How the week's boss went, before what it scored. His points stand up one after another on the row at
 * the foot, him hopping along beside them, and in the list over it each is ticked with what they said
 * that did it. Then it is said what it came to, the list sorts itself, and what they left out is first.
 *
 * Every other game's end is components/result/Round.tsx. What it came to is lib/result-boss.ts, and
 * the line under it lib/boss-page.ts.
 */

import { useEffect, useLayoutEffect, useMemo, useRef, useState, type RefObject } from "react";
import { AiReport } from "@/components/AiReport";
import { BossPoints } from "@/components/games/BossPoints";
import { BossRow } from "@/components/games/BossRow";
import { useShow } from "@/components/press/beats";
import { comeFrom, leaveAt } from "@/components/press/carry";
import { Foot, Go, TOP } from "@/components/press/Flow";
import { Key } from "@/components/press/Key";
import { besideOf, wentLine } from "@/lib/boss-page";
import { hapticsForCues } from "@/lib/haptic-cues";
import { preloadHaptics } from "@/lib/haptics";
import { bossCues, bossShow, bossVerdict, type ListedPoint, type WrongPoint } from "@/lib/result-boss";
import { useHapticCues } from "@/lib/use-haptic-cues";
import { useSoundCues } from "@/lib/use-sound-cues";

const his = (el: RefObject<HTMLElement | null>) => (el.current?.querySelector(".demos") as HTMLElement | null) ?? null;

/** so much of the next one is only the space over it */
const UNDER_PX = 3;
/* Where things are laid out, and never where they are on their way to it: they are sorting themselves as this is asked. */
/** How far down in it something is. One that is on its way somewhere is its own children's place to count from, so it is counted up through whatever that is. */
const downIn = (box: HTMLElement, el: HTMLElement): number => { let y = 0; for (let at: HTMLElement | null = el; at && at !== box; at = at.offsetParent as HTMLElement | null) y += at.offsetTop; return y; };
/** How tall what is in it is. */
const tallIn = (box: HTMLElement): number => { const last = box.lastElementChild as HTMLElement | null; return last ? last.offsetTop + last.offsetHeight + (parseFloat(getComputedStyle(box).paddingBottom) || 0) : 0; };
/** How tall a list that has to scroll is, so that it ends under a line and not through one. */
function wholeLines(box: HTMLElement): number {
  const ends = [...box.querySelectorAll("p")].flatMap((p) => {
    const each = parseFloat(getComputedStyle(p).lineHeight) || 24, from = downIn(box, p);
    return Array.from({ length: Math.round(p.offsetHeight / each) }, (_, i) => from + (i + 1) * each);
  });
  return Math.round(Math.max(120, ...ends.filter((y) => y + UNDER_PX <= box.offsetHeight)) + UNDER_PX);
}

export function BossRound({ topic, fight, of, listed, index, last, beaten, repId, busy = false, go }: {
  topic: string;
  /** his points and which were covered, or null where the check of them did not come back */
  fight: { points: { covered: boolean; at: { from: number } | null }[]; covered: number } | null;
  of: number;
  listed: { points: ListedPoint[]; other: WrongPoint[] } | null;
  index: number | null;
  last: number | null | undefined;
  beaten: boolean;
  repId: string | null;
  busy?: boolean;
  go: { label: string; onClick: () => void };
}) {
  const head = useRef<HTMLHeadingElement>(null);
  const words = useRef<HTMLDivElement>(null);
  const him = useRef<HTMLDivElement>(null);
  useLayoutEffect(() => { comeFrom("him", his(him)); }, []);
  useEffect(() => { head.current?.focus({ preventScroll: true }); preloadHaptics(["starLand", "bossBeaten"]); }, []);
  /* fixed as it starts, with what it is of */
  const [show] = useState(() => bossShow({ points: (fight?.points ?? []) as Parameters<typeof bossShow>[0]["points"] }, beaten));
  const { n, hurried } = useShow(show.beats);
  const all = show.order.length;
  const stood = Math.min(n, all);
  const [told, lined, ready] = [n > all, n > all + 1, n > all + 2];
  const cues = bossCues(show, hurried);
  useSoundCues(cues);
  useHapticCues(hapticsForCues(cues));
  const up = useMemo(() => new Set(show.order.slice(0, stood)), [show, stood]);
  /* the one that has just stood up is on the screen, whatever phone it is, and then it is read from the top */
  useLayoutEffect(() => {
    const box = words.current;
    if (!box) return;
    if (told) { box.scrollTop = 0; return; }
    const li = stood && !hurried ? box.querySelector<HTMLElement>(`[data-point="${show.order[stood - 1]}"]`) : null;
    if (li && tallIn(box) > box.clientHeight + 1) box.scrollTo({ top: Math.max(0, downIn(box, li) - (box.clientHeight - li.offsetHeight) / 2), behavior: "smooth" });
  }, [stood, told, hurried, show]);

  /* All of it on the screen at once, whatever phone it is: their quotes give way first, to a line each, then he does and the words with him, and only then does it scroll. It is measured as it will end, which is as tall as it gets. */
  const [down, setDown] = useState(0);
  const [under, setUnder] = useState(false);
  useLayoutEffect(() => {
    const box = words.current;
    if (!box) return;
    box.style.maxHeight = "";
    /* the words over what was left out are still to come, and what is left out is set heavier */
    const over = () => tallIn(box) + (told || !listed?.points.some((p) => !p.covered) ? 0 : 36) > box.clientHeight + 1;
    if (down < 2 && over()) return setDown(down + 1);
    if (over()) box.style.maxHeight = `${wholeLines(box)}px`;
    const look = () => setUnder(box.scrollHeight - box.scrollTop - box.clientHeight > 12);
    look();
    box.addEventListener("scroll", look, { passive: true });
    return () => box.removeEventListener("scroll", look);
  }, [down, told, listed]);

  const checked = fight !== null;
  const verdict = bossVerdict({ beaten, checked });
  const line = wentLine({ covered: fight?.covered ?? null, of, index, last, beaten });
  const leave = () => { leaveAt("him", his(him)); go.onClick(); };
  return (
    <>
      <div data-round={beaten ? "won" : "lost"} data-boss="" data-step-down={down || undefined} className="bout" style={{ paddingTop: TOP }}>
        <p className="sr-only" role="status">{told ? `${topic}. ${verdict}. ${line}` : ""}</p>
        <h1 ref={head} tabIndex={-1} className="round-title outline-none!">
          {told || !checked ? <span key="told" className={told && checked && !hurried ? "land" : ""} data-won={beaten && checked ? "" : undefined}>{verdict}</span> : <span key="count"><span className="figures-fixed">{stood}</span> of {of} points</span>}
        </h1>
        <p className={`round-counts ${lined && !hurried ? "rise" : ""}`} style={{ visibility: lined ? undefined : "hidden" }}>{line}</p>
        {listed ? (
          <div ref={words} data-under={under ? "" : undefined} className="bout-words">
            <BossPoints points={listed.points} other={listed.other} up={told ? undefined : up} short={down ? 38 : 68} />
            <p className="take-whose">AI-generated feedback. <AiReport where="Results, the points" id={repId} /></p>
          </div>
        ) : null}
        <div ref={him} className="bout-floor">
          <BossRow of={checked ? of : 0} up={[...up]} at={besideOf(show.on[stood], of)} pose={!checked ? "neutral" : !told ? "focused" : beaten ? "beaten" : "smug"} tall={!checked ? "min(300px, 44cqh)" : down > 1 ? "min(118px, 16cqh)" : "min(150px, 19cqh)"} felt={!hurried} />
        </div>
      </div>
      <Foot>{busy ? <Key busy>{go.label}</Key> : <Go after={0} ready={ready} wants={checked ? "Counting your points" : undefined} onClick={leave}>{go.label}</Go>}</Foot>
    </>
  );
}
