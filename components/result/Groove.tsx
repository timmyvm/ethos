"use client";

/**
 * One more groove. The line they made comes down, curls up and is cut into the
 * record, and what he thinks of it is where the line was. The record is theirs:
 * every groove on it is a recording of theirs, in the colour of the skill it was
 * for (lib/life.ts), and a full one goes gold. A finger can turn it, as on Today.
 *
 * Its label says how many there are. Where this one won something with a picture of
 * its own (a badge, a game's last level, a lesson) the label turns over, and that is
 * the other side of it.
 *
 * After words the support line came up for (`plain`) it is only there, with the words
 * over it: nothing moves, nothing sounds, nothing is won.
 */

import { useEffect, useRef, useState, type ReactNode } from "react";
import { Tick } from "@/components/press/icons";
import { art, Coin } from "@/components/press/art";
import { Foot, Go, TOP } from "@/components/press/Flow";
import { still } from "@/components/press/still";
import { Disc } from "@/components/record/Disc";
import { EARNED } from "@/components/you/pictures";
import type { GrooveNote, Turned } from "@/lib/groove-note";
import { haptic, type Moment } from "@/lib/haptics";
import { PER_RECORD, type Groove as Cut } from "@/lib/record";
import { playSound } from "@/lib/sound";
import type { SoundId } from "@/lib/sound-recipes";
import { curly } from "@/lib/typeset";

/** What it lands on: a groove, a badge, a lesson, a level, a boss beaten, a game's last one, or a record gone gold. */
export type Lands = "groove" | "badge" | "lesson" | "level" | "boss" | "mastered";
const HEARD: Record<Lands | "gold", readonly [SoundId, Moment]> = { groove: ["ding", "ding"], badge: ["best", "newBest"], lesson: ["lesson", "lessonDone"], level: ["level", "levelUp"], boss: ["round", "roundWon"], mastered: ["mastered", "mastered"], gold: ["mastered", "mastered"] };
/** ms from when it is on until there is anywhere to go */
const REST = { hurried: 340, on: 620, gold: 740 };
/** and the gold goes all the way round first (record.css, `rc-leaf`): what it is won with strikes as it closes, not as it sets out */
const CLOSES_MS = 1160;
/** the label is seen for what it is before it turns over */
const SEEN_MS = 420;
/** and is half way round when what it is for strikes (app/globals.css, `.cut-label`, 240) */
const HALF_MS = 120;

/** the game's own picture, as Games has it */
const GAME: Record<string, ReactNode> = { qa: art.qa, rush: art.sand, interview: art.brief };
/** The other side of the label. */
const Other = ({ of }: { of: Turned }) => <span className="cut-other" data-kind={of.kind}>{of.kind === "badge" ? EARNED[of.id] : of.kind === "game" ? GAME[of.id] : <Tick size={46} />}</span>;

export function Groove({ go, under = null, plain = false, ...as }: {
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
  plain?: boolean;
}) {
  /* What is being cut is what they saw begin: a read that lands now must not start it again. */
  const [{ recordings, grooves, golds, note, lands, coins = null }] = useState(as);
  const [cut, setCut] = useState<number | null>(null);
  const line = useRef<HTMLDivElement>(null);
  const head = useRef<HTMLHeadingElement>(null);
  const full = grooves.length === PER_RECORD && !plain;
  useEffect(() => { if (cut !== null) head.current?.focus({ preventScroll: true }); }, [cut]);
  const says = (what: Lands | "gold", rest: number) => { setCut(rest); if (plain) return; const [sound, felt] = HEARD[what]; playSound(sound); haptic(felt); };
  /* on, with its own small sound; and then the gold, or the other side of the label, and what it is all for. A tap has it at once. */
  const other = !plain && !full ? (note.turned ?? null) : null;
  const [over, setOver] = useState(false);
  const [waits, setWaits] = useState<number | null>(null);
  const win = useRef(() => {});
  win.current = () => { setWaits(null); setOver(true); says(full ? "gold" : lands, full ? REST.gold : REST.on); };
  useEffect(() => {
    if (waits === null) return;
    const now = () => win.current(), id = window.setTimeout(now, waits), turns = other ? window.setTimeout(() => setOver(true), waits - HALF_MS) : 0;
    document.addEventListener("pointerdown", now, true);
    return () => { window.clearTimeout(id); window.clearTimeout(turns); document.removeEventListener("pointerdown", now, true); };
  }, [waits, other]);
  const isOn = (hurried: boolean) => {
    if (!full && !other) return says(lands, hurried ? REST.hurried : REST.on);
    if (hurried || still()) { setOver(true); return says(full ? "gold" : lands, REST.hurried); }
    const [sound, felt] = HEARD.groove;
    playSound(sound); haptic(felt);
    setWaits(full ? CLOSES_MS : SEEN_MS);
  };
  return (
    <>
      {/* the words are in their place before they are said, so the record never moves when they come. It is where it is on Today, which is what this becomes (app/globals.css, .over-record). */}
      <div data-groove="" className="over-record flex flex-col" style={{ padding: `${TOP} var(--gutter) 0` }}>
        <div ref={line} className="flex-1">
          <div key={cut === null ? "out" : "in"} className={cut === null ? "" : "rise"} aria-hidden={cut === null || undefined} style={{ paddingTop: "min(14px, 1.6cqh)", visibility: cut === null ? "hidden" : undefined }}>
            <h1 ref={head} tabIndex={-1} className="under" style={{ outline: "none" }}>{curly(note.title)}</h1>
            <p className="tip" style={{ marginTop: 6, textWrap: "balance" }}>{curly(note.line)}</p>
            {coins ? <p className="flex items-center" style={{ gap: 7, marginTop: 8, font: "700 16px/22px var(--font-lexend)", color: "var(--gold-ink)" }}><Coin size={20} />{coins}</p> : null}
          </div>
        </div>
      </div>
      <div className="rc-deck" data-gap-stage="">
        <Disc grooves={grooves} gold={golds} cutting hush={plain} from={line} turns={cut !== null} label={`Your record, with recording ${recordings} on it`} onCut={isOn}>
          {/* a `b`, straight on the label: it goes along to Today with the record and is what the label there turns over from (components/press/carry.ts) */}
          <b className="cut-label" data-over={over && other ? "" : undefined}>
            <span className="cut-count"><span className="figures-fixed">{recordings}</span><small>recording{recordings === 1 ? "" : "s"}</small></span>
            {other ? <Other of={other} /> : null}
          </b>
        </Disc>
      </div>
      <div className="under-record" />
      <Foot><Go ready={cut !== null} after={cut ?? 0} wants={plain ? undefined : "Cutting your groove"} onClick={go.onClick}>{go.label}</Go>{under}</Foot>
    </>
  );
}
