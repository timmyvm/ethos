"use client";

/**
 * The week's boss, point by point, before there is a number. The dots are the ones the
 * reading had beside its facts (app/boss/page.tsx), in the same order, and what was
 * beside them is gone. He goes along the recording once, and as he gets to where they
 * covered one it stands up out of its dot, with their own words where the fact was.
 * Then the ones that are still dots are named, and then what it comes to.
 *
 * What was covered, and by which words, is lib/boss-fight.ts, and when is lib/fight-show.ts.
 */

import { useEffect, useLayoutEffect, useMemo, useRef, useState } from "react";
import { AiReport } from "@/components/AiReport";
import { Demos, type DemosHandle } from "@/components/demos/Demos";
import { useShow } from "@/components/press/beats";
import { comeFrom, leaveAt } from "@/components/press/carry";
import { Foot, Go, TOP } from "@/components/press/Flow";
import { Line, SLOTS } from "@/components/press/Line";
import { still } from "@/components/press/still";
import { brief, pointsHead, type Fight } from "@/lib/boss-fight";
import { fightCues, fightShow } from "@/lib/fight-show";
import { clock } from "@/lib/glance";
import { hapticsForCues } from "@/lib/haptic-cues";
import { preloadHaptics } from "@/lib/haptics";
import { curly } from "@/lib/typeset";
import { useHapticCues } from "@/lib/use-haptic-cues";
import { useSoundCues } from "@/lib/use-sound-cues";

/** how far down it can step (app/globals.css `[data-tight]`) */
const TIGHTEST = 2;

export function Points({ fight, topic, bars, seconds, repId, go }: {
  fight: Fight;
  topic: string;
  /** the line they made */
  bars: readonly number[];
  seconds: number;
  repId: string | null;
  go: { label: string; onClick: () => void };
}) {
  const head = useRef<HTMLHeadingElement>(null);
  const list = useRef<HTMLOListElement>(null);
  const row = useRef<HTMLDivElement>(null);
  const perch = useRef<HTMLDivElement>(null);
  const him = useRef<DemosHandle>(null);
  const mark = useRef<HTMLSpanElement>(null);
  const his = () => (perch.current?.querySelector(".demos") as HTMLElement | null) ?? null;
  /* All of it is on the screen at once, whatever they said and whatever phone it is on: the words, the line and he step down until it is, and only then does it scroll. */
  const [tight, setTight] = useState(0);
  useLayoutEffect(() => {
    const box = list.current?.parentElement;
    if (box && tight < TIGHTEST && box.scrollHeight > box.clientHeight + 1) return setTight(tight + 1);
    comeFrom("line", row.current);
    comeFrom("him", his());
  }, [tight]);
  useEffect(() => { head.current?.focus({ preventScroll: true }); preloadHaptics(["starLand", "roundWon", "ding"]); }, []);

  /* fixed as it starts, with what it is of */
  const [show] = useState(() => fightShow(fight, seconds));
  const { n, hurried } = useShow(show.beats);
  const up = Math.min(n, show.order.length);
  const past = n - show.order.length;
  const missed = show.at.missed !== null;
  const [through, named, told, ready] = [past > 0, missed && past > 1, past > (missed ? 2 : 1), past > (missed ? 3 : 2)];
  const cues = fightCues(show, hurried);
  useSoundCues(cues);
  useHapticCues(hapticsForCues(cues));

  /* His counter goes up by one as each of them stands. On a phone too short for all of them, the one that has is brought into sight. */
  useEffect(() => {
    if (!up || hurried) return;
    him.current?.beat("click");
    const box = list.current?.parentElement;
    const li = list.current?.children[show.order[up - 1]] as HTMLElement | undefined;
    if (box && li && box.scrollHeight > box.clientHeight) box.scrollTo({ top: li.offsetTop - (box.clientHeight - li.offsetHeight) / 2, behavior: "smooth" });
  }, [up, hurried, show]);
  /* where he is in it */
  useLayoutEffect(() => {
    const wide = row.current?.offsetWidth;
    if (!mark.current || !wide || still()) return;
    const { end } = show.at;
    const goes = mark.current.animate(show.path.map(({ ms, to }) => ({ offset: ms / end, transform: `translateX(${to * wide}px)` })), { duration: end, fill: "both" });
    return () => goes.cancel();
  }, [show]);

  const stood = show.order.slice(0, up);
  /* the part of the recording each of them was said in */
  const said = useMemo(() => {
    const at = new Map<number, string>();
    for (const i of show.order.slice(0, up)) {
      const span = fight.points[i].at;
      if (!span) continue;
      const place = (t: number) => Math.min(SLOTS - 1, Math.max(0, Math.floor((t / Math.max(1, seconds)) * SLOTS)));
      for (let s = place(span.from); s <= place(span.until); s++) at.set(s, "var(--good)");
    }
    return at;
  }, [show, up, fight, seconds]);
  const comes = pointsHead(fight);
  const says = told ? comes : pointsHead(fight, up);
  /* the number is what is new each time, so it is all that pops */
  const [, count = "", rest = says] = /^(\d+)(.*)$/.exec(says) ?? [];
  const pose = !told ? "count" : !missed ? "celebrate" : fight.covered * 2 >= fight.of ? "pleased" : "neutral";
  const leave = () => { leaveAt("line", row.current); leaveAt("him", his()); go.onClick(); };
  return (
    <>
      <div data-points="" data-tight={tight || undefined} className="flex flex-1 flex-col" style={{ padding: `${TOP} var(--gutter) 0`, minHeight: 0 }}>
        <p className="sr-only" role="status">{told ? `${comes}. ${topic}.` : ""}</p>
        <div className="points-top">
          <h1 ref={head} tabIndex={-1} className="topic" data-all={told && !missed ? "" : undefined} style={{ outline: "none" }}><span className="sr-only">{topic}. </span>{count ? <><b key={count} className={n && !hurried ? "points-n land" : "points-n"}>{count}</b>{rest}</> : <span key="comes" className={hurried ? "points-n" : fight.covered ? "points-n land" : "points-n rise"}>{rest}</span>}</h1>
          <ol ref={list} className="points">
            {fight.points.map((p, i) => {
              const here = p.covered ? stood.includes(i) : named;
              return (
                <li key={p.truth} data-up={p.covered && here ? "" : undefined} data-missed={p.covered ? undefined : ""}>
                  <i aria-hidden="true" />
                  {here
                    ? <span className={hurried ? undefined : "rise"}><span className="sr-only">{p.covered ? "Covered: " : "Missed: "}</span>{p.said ? `“${curly(brief(p.said))}”` : curly(p.truth)}</span>
                    : <span className="invisible" aria-hidden="true">{p.said ? `“${curly(brief(p.said))}”` : curly(p.truth)}</span>}
                </li>
              );
            })}
          </ol>
        </div>
        <div ref={perch} className="perch"><Demos ref={him} pose={pose} count={up} size="var(--him)" /></div>
        <div style={{ position: "relative" }}>
          <Line ref={row} bars={bars} height="var(--row)" tone="var(--go-edge)" hues={said} label={`Your recording, ${clock(seconds)}`} />
          {through ? null : <span ref={mark} className="points-mark" aria-hidden="true" />}
        </div>
        <div className="ends" aria-hidden="true"><span>0:00</span><span>{clock(seconds)}</span></div>
        <div className="points-note"><p className={told ? "tip rise" : "tip invisible"} aria-hidden={!told || undefined} style={{ fontSize: 14, lineHeight: "20px" }}>AI-generated feedback. <AiReport where="Results, the points" id={repId} /></p></div>
      </div>
      <Foot hidden={!told}><Go after={0} ready={ready} onClick={leave}>{go.label}</Go></Foot>
    </>
  );
}
