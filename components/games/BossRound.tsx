"use client";

/**
 * How the week's boss went, before what it scored. His points stand in the booth, as what is measured
 * does everywhere, and get up one after another, him hopping along beside them; and in the list under it
 * each is ticked with what they said that did it. Then it is said what it came to, the list sorts itself,
 * and what they left out is first. A phone too short for him at his size has the points and the list.
 *
 * One they beat is gold the moment it is said, and not only when they come back to it: the gold of his
 * own room (app/boss/page.tsx) comes from where he sits down, and the points they got stand up in it.
 * One he won stays in the booth's ink, and so does one with words in it that the support line came up for,
 * which is never `beaten`.
 *
 * Every other game's end is components/result/Round.tsx. What it came to is lib/result-boss.ts, and
 * the line under it lib/boss-page.ts.
 */

import { useEffect, useLayoutEffect, useMemo, useRef, useState, type CSSProperties, type RefObject } from "react";
import { AiReport } from "@/components/AiReport";
import { BossPoints } from "@/components/games/BossPoints";
import { BossRow } from "@/components/games/BossRow";
import { useShow } from "@/components/press/beats";
import { comeFrom, leaveAt } from "@/components/press/carry";
import { Foot, Go, TOP } from "@/components/press/Flow";
import { Key } from "@/components/press/Key";
import { besideOf, wentLine } from "@/lib/boss-page";
import { bossCameTo } from "@/lib/games-menu";
import { hapticsForCues } from "@/lib/haptic-cues";
import { preloadHaptics } from "@/lib/haptics";
import { bossCues, bossShow, bossVerdict, type ListedPoint, type WrongPoint } from "@/lib/result-boss";
import { useHapticCues } from "@/lib/use-haptic-cues";
import { useSoundCues } from "@/lib/use-sound-cues";
import { Booth } from "@/components/rep/Room";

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
    if (told) {
      /* The scroll to the last of them can still be on its way, and what it has left to go is added after this: on the smallest phone the list ended up to 34 down, over the name of what they left out. So it is said again once that has been let go of. */
      const top = () => { box.scrollTop = 0; };
      top();
      let id = requestAnimationFrame(() => { top(); id = requestAnimationFrame(top); });
      return () => cancelAnimationFrame(id);
    }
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
  /** he is taken, and it has just been said */
  const taken = beaten && told;
  /* On one they beat he is a size up, and only then do the words under him give way to it. */
  const tall = !checked ? "min(300px, 44cqh)" : beaten ? (down > 1 ? "134px" : "clamp(134px, 20cqh, 172px)") : down > 1 ? "120px" : "clamp(120px, 19cqh, 150px)";
  /* one truth, in the words Games, his own page and the Log have for it: every point, or a score over the last one. Where nobody could check them that comes first, and what the score did is the line under it. */
  const verdict = checked ? bossCameTo({ beaten, all: fight.covered === fight.points.length }) : bossVerdict({ beaten, checked });
  const line = wentLine({ covered: fight?.covered ?? null, of, index, last, beaten });
  /* the line they made is on the score again, and it comes up out of the row his points stood in: from where the wait had it, it would cross a white page on its way */
  const leave = () => { leaveAt("line", him.current?.querySelector<HTMLElement>(".bout-dots") ?? null); go.onClick(); };
  return (
    <>
      <div data-round={beaten ? "won" : "lost"} data-boss="" data-taken={taken ? "" : undefined} data-step-down={down || undefined} className="bout" style={{ paddingTop: TOP }}>
        <p className="sr-only" role="status">{told ? `${topic}. ${verdict}. ${line}` : ""}</p>
        <h1 ref={head} tabIndex={-1} className="round-title outline-none!">
          {told || !checked ? <span key="told" className={told && checked && !hurried ? "land" : ""}>{verdict}</span> : <span key="count"><span className="figures-fixed">{stood}</span> of {of} points</span>}
        </h1>
        <p className={`round-counts ${lined && !hurried ? "rise" : ""}`} style={{ visibility: lined ? undefined : "hidden" }}>{line}</p>
        {/* From the wait to the score they are in one room: its edges set out from where the wait's booth stood, and the score's from where this one does. */}
        <Booth className="bout-booth" rings={!checked}>
          {/* over the booth's ink and never in place of it: the score's booth sets out from this one, and that is ink */}
          {beaten ? <span aria-hidden="true" className="bout-gold" style={{ "--of": of || 1, "--at": besideOf(show.on[all], of), "--tall": tall } as CSSProperties}><span className="booth-rings" /></span> : null}
          <div ref={him} className="bout-floor">
            <BossRow of={checked ? of : 0} up={[...up]} at={besideOf(show.on[stood], of)} pose={taken ? "beaten" : !checked ? "neutral" : told ? "smug" : "focused"} tall={tall} felt={!hurried} />
          </div>
        </Booth>
        {listed ? (
          <div ref={words} data-under={under ? "" : undefined} className="bout-words">
            <BossPoints points={listed.points} other={listed.other} up={told ? undefined : up} short={down ? 38 : 68} />
            <p className="take-whose">AI-generated feedback. <AiReport where="Results, the points" id={repId} /></p>
          </div>
        ) : null}
      </div>
      <Foot>{busy ? <Key busy>{go.label}</Key> : <Go after={0} ready={ready} wants={checked ? "Counting your points" : undefined} onClick={leave}>{go.label}</Go>}</Foot>
    </>
  );
}
