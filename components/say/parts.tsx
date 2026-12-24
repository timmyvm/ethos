"use client";

import { Fragment, type CSSProperties, type ReactNode } from "react";
import { Key } from "@/components/press/Key";
import { PlayMark } from "@/components/result/PlayMark";
import { markIn, saidBetter, type TestResult } from "@/lib/say";
import { marksOf } from "@/lib/say-view";
import { curly } from "@/lib/typeset";
import type { Moments } from "./useMoments";

/** Where the better words go, until they have been said: the line's own dots, for what nobody has said yet, one a letter, so it says how long they are. Three of them in orange is this app's sign for working, and the row looked stuck. */
const Blank = ({ of }: { of: string }) => <span className="say-blank" aria-hidden="true">{of.trim().split(/\s+/).map((word, i) => <Fragment key={i}>{i ? " " : null}<span>{Array.from({ length: word.replace(/[^\p{L}\p{N}]/gu, "").length || 1 }, (_, k) => <i key={k} />)}</span></Fragment>)}</span>;

/** One of them, as a row has it: what they said struck, and the better way after it, or its dots where that is still theirs to find. Aloud it says which half is which. */
export const Pair = ({ said, better, hidden = false }: { said: string; better: string; hidden?: boolean }) => (
  <span className="say-swap"><span className="sr-only">{hidden ? "Something better" : curly(better)}, instead of {curly(said)}</span><s aria-hidden="true">{curly(said)}</s>{hidden ? <Blank of={better} /> : <b aria-hidden="true">{curly(better)}</b>}</span>
);

/**
 * Their own sentence, with the one thing in it that changes.
 *
 *   gap     what they said struck, and dots where something better goes: it is theirs to find
 *   both    what they said struck, and the better way after it
 *   answer  said the better way
 *   said    the same, and they said it
 *
 * Two phrases in one place are only a sentence to somebody who can see that one of them
 * is struck, so aloud each of the first two is a sentence, and then what to do with it.
 */
export function Swapped({ sentence, said, better, show, theirs = false, lands = false, quoted = false }: { sentence: string | null; said: string; better: string; show: "gap" | "both" | "answer" | "said"; /** in quotation marks, which nobody has to hear */ quoted?: boolean; /** they say it on their own now, so it is green wherever it stands */ theirs?: boolean; /** it was not here a moment ago */ lands?: boolean }) {
  const good = show === "said" || theirs ? "" : undefined;
  const swapped = sentence ? saidBetter(sentence, said, better) : null;
  const [open, shut] = quoted ? ["“", "”"] : ["", ""];
  if (show === "gap" || show === "both") {
    const at = sentence ? markIn(sentence, said) : null;
    return (
      <>
        <span className="sr-only">{show === "gap" ? `${curly(sentence ?? said)} Say it again, without “${curly(at?.match ?? said)}”.` : `${curly(swapped ? swapped.before + swapped.match + swapped.after : better)} Instead of “${curly(at?.match ?? said)}”.`}</span>
        <span aria-hidden="true">{open}{curly(at?.before ?? "")}<s>{curly(at?.match ?? said)}</s> {show === "gap" ? <Blank of={better} /> : <b className="say-better" data-said={good}>{curly(better)}</b>}{curly(at?.after ?? "")}{shut}</span>
      </>
    );
  }
  const word = <b className={`say-better ${lands ? "land inline-block" : ""}`} data-said={good}>{curly(swapped?.match ?? better)}</b>;
  return <>{open}{curly(swapped?.before ?? "")}{word}{curly(swapped?.after ?? "")}{shut}</>;
}

/**
 * A second of one of their recordings, on a small key of its own. It is lit for as
 * long as it sounds. Where the recording's sound cannot be had it is only words: a key
 * that does nothing is never drawn.
 */
export function MomentKey({ on, lost, gone, label, onClick, children }: { on: boolean; lost: boolean; /** what stands there once its sound is known not to be, where that is not what was on the key */ gone?: string; label: string; onClick: () => void; children: ReactNode }) {
  if (lost) return <span className="say-day">{gone ?? children}</span>;
  return <Key tone="plain" size="s" className="hear flex-none" data-kind="word" data-say-moment="" data-on={on ? "" : undefined} aria-pressed={on} aria-label={label} onClick={onClick}><PlayMark on={on} />{children}</Key>;
}
/** Whether this recording is the one that is sounding, and `of` this, where it has more than one key. */
export const sounds = (player: Moments, repId: string, of?: string) => player.playing?.repId === repId && (of === undefined || player.playing.of === of);

/** A mark for each of them: a bar for one they now say, as tall as the times they have, and a dot for one they do not say yet. */
export const Marks = ({ lists }: { lists: Parameters<typeof marksOf>[0] }) => <div className="say-marks" aria-hidden="true">{marksOf(lists).map((k, i) => <i key={i} data-up={k.h === null ? undefined : ""} style={k.h === null ? undefined : { height: `${Math.round(k.h * 100)}%` }} />)}</div>;

/**
 * Today's few, as the line says them (components/press/Line.tsx) and a round of
 * Hostile does (components/hostile/Turns.tsx): a dot for each to come, the one they
 * are on standing up as they talk, and a green bar for each one said. One that is
 * back tomorrow lies down again.
 */
export function Few({ of, i, results, now }: { of: number; /** the one they are on */ i: number; /** what came of each so far, in order */ results: readonly (TestResult | undefined)[]; /** nought to one: how much of its time is up */ now: number }) {
  return (
    <div className="round-marks" role="img" aria-label={`${i + 1} of ${of}`}>
      {Array.from({ length: of }, (_, k) => {
        const [r, here] = [results[k], k === i];
        return <i key={k} data-good={r === "said" ? "" : undefined} data-back={r && r !== "said" ? "" : undefined} data-now={here && !r ? "" : undefined} style={{ "--up": r === "said" ? 1 : here && !r ? Math.min(1, now) : 0 } as CSSProperties} />;
      })}
    </div>
  );
}
