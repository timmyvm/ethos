"use client";

/**
 * A recording that won something (lib/groove-note.ts). The line they made comes down, curls up
 * and is cut into the record, and what it won is where the line was. The record is theirs:
 * every groove on it is a recording of theirs, in the colour of the skill it was
 * for (lib/life.ts), and a full one goes gold. A finger can turn it, as on Today.
 *
 * It stands in a booth, the one it stands in on Today, in the very same place: this page is what
 * Today becomes, so going home nothing moves (scripts/check-carry.mjs). Here the booth goes on up to
 * the top of the page, as the sleeve of a record does, and what was won is on it. He is not on the page
 * (`shy`): behind a record he is a head no bigger than a sticker, and he has just been on the one before.
 *
 * Its label says how many are on it of how many it holds, in the words Today's has as one is cut. Where
 * what was won has a picture of its own (a badge, a game's last level, a lesson) the label turns over,
 * and that is the other side of it.
 *
 * Nobody waits for it: the way on is up from the first frame. An ordinary recording has no such
 * page, and its groove is cut on Today.
 */

import { useEffect, useRef, useState, type ReactNode } from "react";
import { Tick } from "@/components/press/icons";
import { art, Coin } from "@/components/press/art";
import { Foot, TOP } from "@/components/press/Flow";
import { Key } from "@/components/press/Key";
import { still } from "@/components/press/still";
import { Disc } from "@/components/record/Disc";
import { EARNED } from "@/components/you/pictures";
import type { GrooveNote, Turned } from "@/lib/groove-note";
import { haptic, type Moment } from "@/lib/haptics";
import { CUT, pressedFor } from "@/lib/groove";
import { PER_RECORD, type Groove as Cut } from "@/lib/record";
import { playSound } from "@/lib/sound";
import type { SoundId } from "@/lib/sound-recipes";
import { curly } from "@/lib/typeset";

/** What it lands on: a groove, a badge, a lesson, a boss beaten, a game's last one, or a record gone gold. */
export type Lands = "groove" | "badge" | "lesson" | "boss" | "mastered";
const HEARD: Record<Lands | "gold", readonly [SoundId, Moment]> = { groove: ["ding", "ding"], badge: ["best", "newBest"], lesson: ["lesson", "lessonDone"], boss: ["round", "roundWon"], mastered: ["mastered", "mastered"], gold: ["mastered", "mastered"] };
/** and the gold goes all the way round first (record.css, `rc-leaf`): what it is won with strikes as it closes, not as it sets out */
const CLOSES_MS = 1160;
/** the label is seen for what it is before it turns over */
const SEEN_MS = 420;
/** and is half way round when what it is for strikes (app/globals.css, `.cut-label`, 240) */
const HALF_MS = 120;

/** the game's own picture, as Games has it */
const GAME: Record<string, ReactNode> = { qa: art.qa, rush: art.sand, interview: art.brief };
/** All three of a lesson, lit, in the colour of its skill: the small record of it (components/record/Three.tsx), and no tick, because the last was no better than the first. */
const Rings = ({ hue }: { hue: Extract<Turned, { kind: "lesson" }>["hue"] }) => (
  <svg viewBox="0 0 400 400" fill="none" aria-hidden="true"><circle cx="200" cy="200" r="199" fill={pressedFor(0)[0]} />{[163, 122, 81].map((r) => <circle key={r} cx="200" cy="200" r={r} stroke={CUT[hue]} strokeWidth="17" />)}<circle cx="200" cy="200" r="46" fill="var(--paper)" /></svg>
);
/** The other side of the label. */
const Other = ({ of }: { of: Turned }) => <span className="cut-other" data-kind={of.kind} data-ticked={of.kind === "lesson" && of.better ? "" : undefined}>{of.kind === "badge" ? EARNED[of.id] : of.kind === "game" ? GAME[of.id] : of.better ? <Tick size={46} /> : <Rings hue={of.hue} />}</span>;

export function Groove({ go, under = null, ...as }: {
  /** how many there are, this one with them */
  recordings: number;
  grooves: readonly Cut[];
  golds: readonly (readonly Cut[])[];
  note: GrooveNote;
  lands: Lands;
  /** what the day paid, where no stripe is coming to say it */
  coins?: string | null;
  go: { label: string; onClick: () => void };
  under?: ReactNode;
}) {
  /* What is being cut is what they saw begin: a read that lands now must not start it again. */
  const [{ recordings, grooves, golds, note, lands, coins = null }] = useState(as);
  const [cut, setCut] = useState(false);
  const [spent, setSpent] = useState(false);
  const line = useRef<HTMLDivElement>(null);
  const head = useRef<HTMLHeadingElement>(null);
  const full = grooves.length === PER_RECORD;
  useEffect(() => { if (cut) head.current?.focus({ preventScroll: true }); }, [cut]);
  const says = (what: Lands | "gold") => { setCut(true); const [sound, felt] = HEARD[what]; playSound(sound); haptic(felt); };
  /* on, with its own small sound; and then the gold, or the other side of the label, and what it is all for. A tap has it at once. */
  const other = full ? null : (note.turned ?? null);
  const [over, setOver] = useState(false);
  const [waits, setWaits] = useState<number | null>(null);
  const win = useRef(() => {});
  win.current = () => { setWaits(null); setOver(true); says(full ? "gold" : lands); };
  useEffect(() => {
    if (waits === null) return;
    const now = () => win.current(), id = window.setTimeout(now, waits), turns = other ? window.setTimeout(() => setOver(true), waits - HALF_MS) : 0;
    document.addEventListener("pointerdown", now, true);
    return () => { window.clearTimeout(id); window.clearTimeout(turns); document.removeEventListener("pointerdown", now, true); };
  }, [waits, other]);
  const isOn = (hurried: boolean) => {
    if (!full && !other) return says(lands);
    if (hurried || still()) { setOver(true); return says(full ? "gold" : lands); }
    const [sound, felt] = HEARD.groove;
    playSound(sound); haptic(felt);
    setWaits(full ? CLOSES_MS : SEEN_MS);
  };
  return (
    <>
      {/* the words are in their place before they are said, so the record never moves when they come. It is where it is on Today, which is what this becomes (app/globals.css, .over-record). */}
      <div data-groove="" className="over-record flex flex-col" style={{ padding: `${TOP} var(--gutter) 0` }}>
        <div ref={line} className="over-words flex-1" data-dark="">
          <div key={cut ? "in" : "out"} className={cut ? "rise" : ""} aria-hidden={!cut || undefined} style={{ visibility: cut ? undefined : "hidden" }}>
            <h1 ref={head} tabIndex={-1} className="under" style={{ outline: "none" }}>{curly(note.title)}</h1>
            <p className="tip" style={{ marginTop: 6, textWrap: "balance" }}>{curly(note.line)}</p>
            {coins ? <p className="flex items-center" style={{ gap: 7, marginTop: 8, font: "700 16px/22px var(--font-lexend)", color: "var(--gold-ink)" }}><Coin size={20} />{coins}</p> : null}
          </div>
        </div>
      </div>
      {/* the booth Today's record stands in, in the same place: going home, nothing moves (app/look/result.css, app/look/today.css) */}
      <div className="rc-deck booth" data-dark="" data-gap-stage="">
        <span className="booth-rings" aria-hidden="true" />
        <Disc shy grooves={grooves} gold={golds} cutting from={line} turns={cut} label={`Your record, with recording ${recordings} on it`} onCut={isOn}>
          {/* a `b`, straight on the label: it goes along to Today with the record and is what the label there turns over from (components/press/carry.ts) */}
          <b className="cut-label" data-over={over && other ? "" : undefined}>
            <span className="cut-count"><span className="figures-fixed">{grooves.length}</span><small>of {PER_RECORD}</small></span>
            {other ? <Other of={other} /> : null}
          </b>
        </Disc>
      </div>
      <div className="under-record" />
      {/* up and in its colour from the first frame, and down for good once it is pressed */}
      <Foot><Key disabled={spent} data-held={spent ? "" : undefined} onClick={() => { setSpent(true); go.onClick(); }}>{go.label}</Key>{under}</Foot>
    </>
  );
}
