"use client";

/**
 * The last screen of a skill's walk: the number the recording they have just made has,
 * and which way that is. The verdict, the number as the screen, and what it is of; and under
 * them, in a booth, every one of these there has been, a bar each on the booth's ledge, with
 * what the first was and what the last is written on the front of it. The fewer there are the
 * wider they are: a first number is one bar, and there is nothing to hold it against.
 *
 * Demos is there for good news and for nothing else: a better one, not one at all, and a first
 * one. He comes with it, in front of the booth at its right, past the last of the bars, so the new
 * one stands up beside him and never behind him. Any other time the page is about the number, and
 * the bars have the booth's whole width. (He was the biggest thing on "A few more than last time",
 * beside a chart in a third of its booth.) Where the count did not come he is unplugged, as he is on
 * every page that something did not reach (DESIGN.md, section 7).
 *
 * Every word and every number is lib/skill-walk.ts.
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
import { tallerIs } from "@/lib/trait-sheet";

/** ms after the number: the bar it is stands up, and a rise is heard on it */
const LANDS_MS = 900;
/** What he has come for: he throws his arms up for a better one and for none at all. For any other he is not there, and nobody is ever looked at sadly. */
const COMES: Partial<Record<NonNullable<After["went"]>, DemosPose>> = { better: "celebrate", none: "celebrate", first: "pleased" };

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
  const him = after?.went ? COMES[after.went] : !after && failed ? UNPLUGGED : undefined;
  return (
    <Flow className="skill-walk" data-skill-step="after" style={style}>
      <div className="skill-after" style={{ paddingTop: TOP }}>
        <div aria-live="polite">
          <h1 className="skill-title">{after ? after.title : failed ? "I couldn’t get your count" : "Counting it"}</h1>
          {after ? (
            <>
              {after.now ? <b className="huge land" data-look="skill-number" style={good ? { color: "var(--good-ink)" } : undefined}>{after.now}</b> : null}
              <p className="skill-of">{after.now ? after.of : after.line}{after.now && after.line ? <span className="block">{after.line}</span> : null}</p>
            </>
          ) : failed ? (
            online ? <ErrorLine onRetry={onRetry} className="skill-of">Your recording is safe, and it’s in your Log.</ErrorLine> : <p role="alert" className="skill-of">Your recording is safe, and it’s in your Log. The score comes back when you’re online.</p>
          ) : <><Skeleton type="huge" lines={[132]} /><Skeleton type="skill-of" lines={[236]} /></>}
        </div>
        {/* the skill's colours are said again on the booth, where they are the light ones */}
        <div className="skill-stage booth" data-dark="" data-him={him ? (good ? "up" : "") : undefined} style={style}>
          {him ? <span className="booth-rings" aria-hidden="true" /> : null}
          <Bars skill={skill} line={line} to={here && !landed ? -1 : 0} fresh={here} alone={!him} />
          {him ? <div className="skill-him"><Demos pose={him} arrive /></div> : null}
        </div>
      </div>
      <Foot>
        {going ? <Key disabled>Done</Key> : <Go ready={ready} onClick={onDone}>Done</Go>}
        <Key tone="quiet" busy={going} disabled={!ready && !going} onClick={onMore}>Another minute</Key>
      </Foot>
    </Flow>
  );
}

/**
 * The ones before are in the skill's own colour, and the one they have just made is in its light one, as on that skill's sheet
 * (components/press/SoFar.tsx). On the ledge under them where they began, and at its other end, where he is not standing in front
 * of it, the last of them: nobody is left to work out whether a tall one is a good one. Where the first is the only one, or he
 * is there and it was also the time before, only its day is said, because its number is on the page. With only a few and the booth
 * to themselves there are dots for the next of them, and with none to draw there is a place for each, and no bar.
 */
function Bars({ skill, line, to, fresh, alone }: { skill: TraitId; line: LineSoFar | null; /** minus one while the newest has still to stand up */ to: number; /** the last of them is the one they have just made */ fresh: boolean; /** they have the booth to themselves */ alone: boolean }) {
  const n = line?.bars.length ?? 0;
  const places = n ? (alone ? Math.max(n, AT_FIRST) : n) : PLACES;
  const newest = useMemo(() => new Map(fresh && n ? [[n - 1, "var(--skill-ink)"]] : []), [n, fresh]);
  /* the tallest is as tall as there is room for, but where all of them are only a few, or as good as each other: a few are drawn as a few (lib/trait-sheet.ts barsOf) */
  const tall = Math.max(0.7, ...(line?.bars ?? []));
  return (
    <>
      <div className="skill-bars-stand" style={{ "--n": places } as CSSProperties}><Line stands bars={line?.bars.map((b) => b / tall) ?? []} to={Math.max(0, n + to)} height="100%" dot="var(--wide)" slots={places} tone="var(--cut)" hues={newest} label={line && line.of > 1 ? `Your last ${line.of}, from ${line.first} to ${line.last}. ${tallerIs(skill)}` : undefined} /></div>
      <p className="skill-ledge cap" data-few={n < places ? "" : undefined} aria-hidden="true">
        {!line ? null : line.of < (alone ? 2 : 3) && fresh ? <span>{dayOf(line.when)}</span> : <span><b>{line.first}</b> {line.when}</span>}
        {line && alone && line.of > 1 ? <span><b>{line.last}</b> {fresh ? "now" : "last time"}</span> : null}
      </p>
    </>
  );
}
/** as many as are ever drawn, for the page that is still to know how many there are (lib/skill-walk.ts SO_FAR), and as many places as there are to begin with, as the Log has */
const PLACES = 13, AT_FIRST = 7;
/** "in 58 seconds on day 1", as the name of a bar: "Day 1" */
const dayOf = (when: string) => { const day = when.replace(/^in\u00a0\d+ seconds /, "").replace(/^on /, ""); return day[0].toUpperCase() + day.slice(1); };
