"use client";

/**
 * The last screen of a skill's walk: the number the recording they have just made has,
 * and which way that is. It is laid out like the end of a game (components/result/Round.tsx),
 * because it comes right after a recording's own: the verdict, the number as the screen, and
 * Demos on the floor at the foot. The floor is every one of these there has been, a bar each,
 * and he stands past the last of them, so the new one stands up beside him and never behind
 * him. A first number is one bar in the middle of an empty floor, with the number on top of it.
 *
 * He is there from the first frame, whatever the read does. Every word and every number
 * is lib/skill-walk.ts.
 */

import { useEffect, useMemo, useState, type CSSProperties } from "react";
import { Demos, type DemosPose } from "@/components/demos/Demos";
import { Flow, Foot, Go, TOP } from "@/components/press/Flow";
import { Key } from "@/components/press/Key";
import { Line } from "@/components/press/Line";
import { still } from "@/components/press/still";
import { ErrorLine, UNPLUGGED } from "@/components/ui/ErrorState";
import { Skeleton } from "@/components/ui/Skeleton";
import type { TraitId } from "@/content/traits";
import type { RepRow } from "@/lib/client-data";
import { haptic } from "@/lib/haptics";
import { claimTrait, seedTraits } from "@/lib/owed-once";
import { afterOf, soFar, type After, type LineSoFar } from "@/lib/skill-walk";
import { playSound } from "@/lib/sound";
import { measured, readTraitsFromRow } from "@/lib/trait-readings";

/** ms after the number: the bar it is stands up, and a rise is heard on it */
const LANDS_MS = 900;
/** He throws his arms up for a better one and for none at all. Nobody is looked at sadly for any other. */
const POSE: Record<NonNullable<After["went"]>, DemosPose> = { better: "celebrate", none: "celebrate", same: "pleased", first: "pleased", other: "neutral" };

export function SkillAfter({ skill, rows, whole, failed, online, going, onRetry, onDone, onMore, style }: {
  skill: TraitId;
  /** their recordings, the oldest first, or null while they are read */
  rows: readonly RepRow[] | null;
  /** that is all of them, back to day one */
  whole: boolean;
  failed: boolean;
  online: boolean;
  /** the recorder is on its way */
  going: boolean;
  onRetry: () => Promise<void>;
  onDone: () => void;
  onMore: () => void;
  style?: CSSProperties;
}) {
  const after = useMemo(() => (rows ? afterOf(skill, rows) : null), [rows, skill]);
  const line = useMemo(() => (rows ? soFar(skill, rows, whole) : null), [rows, skill, whole]);
  const good = after?.went === "better" || after?.went === "none";

  /* the newest bar comes last, once its number has been read */
  const [landed, setLanded] = useState(still);
  const here = !!after?.now;
  useEffect(() => {
    if (!here) return;
    const id = window.setTimeout(() => setLanded(true), still() ? 0 : LANDS_MS);
    return () => window.clearTimeout(id);
  }, [here]);

  /* It sounds once for a rise, on this phone, and never for anything else. */
  useEffect(() => {
    if (!rows?.length) return;
    const [now, was] = [rows.at(-1)!, rows.at(-2)];
    if (!measured(now)) return;
    const read = (row: RepRow) => readTraitsFromRow(row).find((r) => r.id === skill)?.fraction ?? 0;
    seedTraits(Object.fromEntries(readTraitsFromRow(now).map((r) => [r.id, r.fraction])));
    if (after?.went !== "better" || !was) return;
    const id = window.setTimeout(() => { if (claimTrait(skill, read(was), read(now))) { playSound("ding"); haptic("ding"); } }, still() ? 0 : LANDS_MS);
    return () => window.clearTimeout(id);
  }, [rows, after, skill]);

  const ready = after !== null || failed;
  const first = after?.went === "first" || (after?.went === "none" && line?.of === 1);
  const number = after?.now ? <b className="huge land" data-look="skill-number" style={good ? { color: "var(--good-ink)" } : undefined}>{after.now}</b> : null;
  return (
    <Flow className="skill-walk" data-skill-step="after" style={style}>
      <div className="skill-after" style={{ paddingTop: TOP }}>
        <div aria-live="polite">
          <h1 className="skill-title">{after ? after.title : failed ? "I couldn’t get that number" : "Counting it"}</h1>
          {after ? (
            <>
              {first ? null : number}
              <p className="skill-of">{after.now ? after.of : after.line}{after.now && after.line ? <span className="block">{after.line}</span> : null}</p>
            </>
          ) : failed ? (
            online ? <ErrorLine onRetry={onRetry} className="skill-of">Your recording is safe, and it’s in your Log.</ErrorLine> : <p role="alert" className="skill-of">Your recording is safe. It sends itself when you’re online, and the number comes back.</p>
          ) : <><Skeleton type="huge" lines={[132]} /><Skeleton type="skill-of" lines={[236]} /></>}
        </div>
        <div className="skill-room">
          <div className="skill-stage" data-first={first ? "" : undefined} data-n={!first && line ? "" : undefined} style={{ "--n": line?.bars.length ?? 0 } as CSSProperties}>
            <div className="skill-him"><Demos pose={after?.went ? POSE[after.went] : after ? "neutral" : failed ? UNPLUGGED : "listen"} arrive /></div>
            {first && line ? <div className="skill-first" data-up={landed ? "" : undefined}>{number}<i aria-hidden="true" /></div> : null}
            <Bars line={first ? null : line} to={here && !landed ? -1 : 0} fresh={here} />
          </div>
        </div>
      </div>
      <Foot>
        {going ? <Key disabled>Done</Key> : <Go ready={ready} onClick={onDone}>Done</Go>}
        <Key tone="quiet" busy={going} disabled={!ready && !going} onClick={onMore}>Another minute</Key>
      </Foot>
    </Flow>
  );
}

/** The ones before are at half strength, and the one they have just made is at its whole. Under it, where they began: what it is now is the number on the page. */
function Bars({ line, to, fresh }: { line: LineSoFar | null; /** minus one while the newest has still to stand up */ to: number; /** the last of them is the one they have just made */ fresh: boolean }) {
  const n = line?.bars.length ?? 0;
  const newest = useMemo(() => new Map(fresh && n ? [[n - 1, "var(--cut)"]] : []), [n, fresh]);
  return (
    <>
      <Line stands bars={line?.bars ?? []} to={Math.max(0, n + to)} height="var(--tall)" dot="var(--wide)" slots={PLACES} tone="var(--before)" hues={newest} label={line ? `Your last ${line.of}, from ${line.first} to ${line.last}` : undefined} />
      <p className="ends" aria-hidden="true"><span>{line ? <><b>{line.first}</b> {line.when}</> : "\u00a0"}</span></p>
    </>
  );
}
/** how many there is room for from one side of the page to the other: he has his own at the end of them (lib/skill-walk.ts SO_FAR) */
const PLACES = 36;
