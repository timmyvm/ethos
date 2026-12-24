"use client";

/**
 * The last screen of a skill's walk: the number the recording they have just made has,
 * and which way that is. It is the score's own page (components/result/Score.tsx): the
 * words and the number at the top left, and Demos on the line at the foot. The line is
 * every one of these there has been, a bar each on a floor, and he stands at the end
 * nobody has got to yet, so the newest bar never stands up behind him.
 *
 * He is there from the first frame, whatever the read does. Every word and every number
 * is lib/skill-walk.ts.
 */

import { useEffect, useMemo, useState, type CSSProperties } from "react";
import { Demos } from "@/components/demos/Demos";
import { Bubble, plainLine } from "@/components/press/Bubble";
import { Flow, FlowBar, FlowBody, Foot, Go } from "@/components/press/Flow";
import { Key } from "@/components/press/Key";
import { Line } from "@/components/press/Line";
import { still } from "@/components/press/still";
import { Skeleton } from "@/components/ui/Skeleton";
import type { TraitId } from "@/content/traits";
import type { RepRow } from "@/lib/client-data";
import { haptic } from "@/lib/haptics";
import { claimTrait, seedTraits } from "@/lib/owed-once";
import { afterOf, soFar, type LineSoFar } from "@/lib/skill-walk";
import { playSound } from "@/lib/sound";
import { measured, readTraitsFromRow } from "@/lib/trait-readings";

/** ms after the number: the bar it is stands up, and a rise is heard on it */
const LANDS_MS = 900;

export function SkillAfter({ skill, rows, whole, failed, online, again, going, onRetry, onDone, onMore, style }: {
  skill: TraitId;
  /** their recordings, the oldest first, or null while they are read */
  rows: readonly RepRow[] | null;
  /** that is all of them, back to day one */
  whole: boolean;
  failed: boolean;
  online: boolean;
  /** asking again */
  again: boolean;
  /** the recorder is on its way */
  going: boolean;
  onRetry: () => void;
  onDone: () => void;
  onMore: () => void;
  style?: CSSProperties;
}) {
  const after = useMemo(() => (rows ? afterOf(skill, rows) : null), [rows, skill]);
  const line = useMemo(() => (rows ? soFar(skill, rows, whole) : null), [rows, skill, whole]);
  const [talking, setTalking] = useState(false);

  /* It sounds once for a rise, on this phone, and never for anything else. */
  useEffect(() => {
    if (!rows?.length) return;
    const [now, was] = [rows.at(-1)!, rows.at(-2)];
    if (!measured(now)) return;
    const read = (row: RepRow) => readTraitsFromRow(row).find((r) => r.id === skill)?.fraction ?? 0;
    seedTraits(Object.fromEntries(readTraitsFromRow(now).map((r) => [r.id, r.fraction])));
    if (!after?.better || !was) return;
    const id = window.setTimeout(() => { if (claimTrait(skill, read(was), read(now))) { playSound("ding"); haptic("ding"); } }, still() ? 0 : LANDS_MS);
    return () => window.clearTimeout(id);
  }, [rows, after, skill]);

  const say = after?.say ?? (failed ? "I couldn’t get that number." : "Counting it.");
  const ready = after !== null || failed;
  return (
    <Flow className="skill-walk" data-skill-step="after" style={style}>
      <FlowBar />
      <FlowBody>
        <h1 className="sr-only" aria-live="polite">{plainLine(say)}</h1>
        <Bubble key={say} told bare tail="down" say={say} onTalk={setTalking} />
        {after ? (
          <div className="skill-after">
            {after.now ? <p className="land"><b className="huge" style={{ "--big": "min(112px, 27cqw, 15cqh)", color: "var(--skill-ink)" } as CSSProperties}>{after.now}</b><span className="tip block">{after.unit}</span></p> : null}
            <p className="tip mt-3">{after.line}</p>
          </div>
        ) : failed ? (
          <div role="alert" className="skill-after">
            <p className="tip">{online ? "It didn’t load. Your recording is safe, and it’s in your Log." : "You’re offline. Your recording is kept, and the number comes with the connection."}</p>
            <Key tone="plain" busy={again} onClick={onRetry} className="mt-5">Try again</Key>
          </div>
        ) : <div className="skill-after"><Skeleton className="h-[84px] w-44" /><Skeleton className="mt-4 h-4 w-56" /></div>}
        <div className="min-h-3 flex-1" />
        <div className="skill-end">
          <div className="skill-end-him"><Demos pose={after?.better ? "pleased" : "neutral"} talking={talking} arrive /></div>
          <Bars line={line} fresh={!!after?.now} />
        </div>
      </FlowBody>
      <Foot>
        {going ? <Key disabled>Done</Key> : <Go ready={ready} onClick={onDone}>Done</Go>}
        <Key tone="quiet" busy={going} disabled={!ready && !going} onClick={onMore}>Another minute</Key>
      </Foot>
    </Flow>
  );
}

/** The ones before are quiet, and the one they have just made stands up in its place once its number has landed. Under it, where they began: what it is now is the number at the top. */
function Bars({ line, fresh }: { line: LineSoFar | null; /** the last of them is the one they have just made */ fresh: boolean }) {
  const n = line?.bars.length ?? 0;
  const [landed, setLanded] = useState(still);
  useEffect(() => {
    if (!n) return;
    const id = window.setTimeout(() => setLanded(true), still() ? 0 : LANDS_MS);
    return () => window.clearTimeout(id);
  }, [n]);
  const newest = useMemo(() => new Map(fresh ? [[n - 1, "var(--cut)"]] : []), [n, fresh]);
  return (
    <>
      <Line stands bars={line?.bars ?? []} to={fresh && !landed ? n - 1 : n} height="var(--tall)" tone="color-mix(in oklab, var(--cut) 38%, var(--ground))" hues={newest} label={line ? (line.of > 1 ? `Your last ${line.of}, from ${line.first} to ${line.last}` : "One bar, for the first of them") : undefined} />
      <p className="ends" aria-hidden="true"><span>{line && line.of > 1 ? <><b>{line.first}</b> {line.when}</> : "\u00a0"}</span></p>
    </>
  );
}
