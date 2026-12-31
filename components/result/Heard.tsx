"use client";

/**
 * What he heard, one thing of it. What to do next time is the title, as tomorrow's recorder will say
 * it, and under it they can hear why: themselves, and then the same few seconds without the um. The two
 * of them stand in a booth, a line each that plays, with how long each is; and they can be sent to a
 * friend, where the phone has a sheet for that (./use-without.ts). Nothing plays by itself.
 *
 * Where they said a phrase they had saved, what they used to say is first, struck through, and the
 * better one is under it in green, as big as the page has room for; and where they said it is green
 * on the line and in the sentence, as on that phrase's own sheet (components/say/SwapSheet.tsx).
 *
 * The booth is the score's own (components/rep/Room.tsx `Booth`): its edges set out from where that
 * one's were, and what is in this one is seen as they open.
 *
 * He is not on this page: the booth has the room. Only where there is nothing to hear is he the
 * page, as big as it lets him be, on the key.
 *
 * What it is about is lib/heard.ts, the second sound is lib/result-cut.ts, and the two of them are
 * the app's own `Player` (components/press/Player.tsx).
 */

import { useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import { Demos, type DemosHandle } from "@/components/demos/Demos";
import { Foot, Go } from "@/components/press/Flow";
import { Key } from "@/components/press/Key";
import { Player, useRecording, useTakeSound } from "@/components/press/Player";
import { Booth } from "@/components/rep/Room";
import type { TakeAudio } from "@/components/TakeAudio";
import { hapticAt } from "@/lib/haptics";
import { youAt, type Heard as Says, type HeardPart } from "@/lib/heard";
import { partOf, type PlayedWord } from "@/lib/player-line";
import { QUIET_S, type Stretch } from "@/lib/result-cut";
import type { SaidPiece } from "@/lib/said";
import { unheard } from "@/lib/say-moment";
import { playSound } from "@/lib/sound";
import { curly } from "@/lib/typeset";
import { sendFile } from "./send-it";
import { sendsSound, type Without } from "./use-without";

/** When their better words are up: he is, too. */
const PROOF_MS = 320;

interface Played { seconds: number; words: PlayedWord[]; ums: number[]; quiets: { at: number; len: number }[] }

/** A piece out of the middle of a longer sentence says so at the end it was cut from: it is their words, and they did not stop there. */
function cutOut(words: readonly PlayedWord[]): PlayedWord[] {
  const said = (w: PlayedWord) => w.kind !== "um" && w.kind !== "quiet";
  const last = words.length - 1;
  return words.map((w, i) => {
    if (!said(w)) return w;
    const from = i === 0 && /^\p{Ll}/u.test(w.text) ? "…" : "", to = i === last && !/[.!?…]["”’)]*$/.test(w.text) ? "…" : "";
    return from || to ? { ...w, text: `${from}${to ? w.text.replace(/[,;:]+$/, "") : w.text}${to}` } : w;
  });
}

/** Their better words, where they said them. Each word keeps the second it was said at: only which of them they are is asked. */
function withPoint(words: readonly PlayedWord[], phrase: string | null): PlayedWord[] {
  const said = words.filter((w) => w.kind !== "quiet"), marks = phrase ? unheard(said.map((w) => w.text).join(" "), { phrase }) : [];
  if (marks.length !== said.length) return [...words];
  const theirs = new Set(said.filter((w, i) => marks[i].kind === "point" && w.kind !== "um"));
  return words.map((w) => (theirs.has(w) ? { ...w, kind: "point" } : w));
}

/** Shorter than this is no pause: the sentence runs on. */
const SEEN_S = 0.3;
/** The same few seconds, with the quiet where the um was: every word after it is said that much sooner or later. `cut` is the um, and `out` what was left out with it. Where it is a pause that goes, the words close up over it; where one comes, it is there with its seconds in it. */
function quietThere(all: Played, cut: Stretch, out: Stretch, quiet: number): Played {
  const by = quiet - (out.until - out.from), gone = (t: number) => t >= cut.from - 0.08 && t < cut.until - 0.02;
  const move = (t: number) => (t >= cut.until - 0.05 ? t + by : t);
  const words = all.words.filter((w) => !gone(w.at)).map((w) => ({ ...w, at: move(w.at) }));
  const seen = quiet >= SEEN_S ? [{ at: out.from, len: quiet }] : [];
  const i = words.findIndex((w) => w.at > cut.from);
  if (seen.length) words.splice(i < 0 ? words.length : i, 0, { text: "", ...seen[0], kind: "quiet" });
  return { seconds: all.seconds + by, words, ums: all.ums.filter((t) => !gone(t)).map(move), quiets: [...all.quiets.filter((q) => !gone(q.at)).map((q) => ({ ...q, at: move(q.at) })), ...seen] };
}

export function Heard({ heard, take, pieces, fillers, pauses, without, onSeen, busy = false, go, under = null }: {
  heard: Says;
  take: TakeAudio;
  /** all of what they said, with its times (lib/said.ts): each sound has the words of it under it */
  pieces: readonly SaidPiece[];
  fillers: readonly { t: number }[];
  pauses: readonly { t: number; len: number }[];
  /** the same without the um, made already or on its way (./use-without.ts) */
  without: Without;
  /** the screen is up: what it proves is spent now, and not before */
  onSeen?: () => void;
  /** the next screen is on its way */
  busy?: boolean;
  go: { label: string; onClick: () => void };
  under?: ReactNode;
}) {
  const { kind, title, better, struck, part, other } = heard;
  const head = useRef<HTMLHeadingElement>(null);
  const him = useRef<DemosHandle>(null);
  useEffect(() => {
    head.current?.focus({ preventScroll: true });
    onSeen?.();
    if (kind !== "said") return;
    /* the hand won, on the frame it is up */
    const ring = playSound("round", { delayS: PROOF_MS / 1000 });
    const off = hapticAt("roundWon", PROOF_MS);
    return () => { ring?.drop(); off(); };
    // Once, as it opens.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  const plays = part !== null && take.playable;
  return (
    <>
      <div data-heard={kind} data-alone={plays ? undefined : ""} className="heard">
        <div className="heard-words">
          <h1 ref={head} tabIndex={-1} className={`${kind === "word" ? "heard-word" : "heard-title"} outline-none!`}>{curly(title)}</h1>
          {/* what they used to say, and then what they said */}
          {struck ? <p className="heard-struck"><s>{curly(struck)}</s></p> : null}
          {better ? <p className="heard-better rise">{curly(better)}</p> : null}
          {heard.under ? <p className="heard-under">{curly(heard.under)}</p> : null}
        </div>
        {plays ? <Sounds part={part} better={better} other={without.off ? null : other} take={take} pieces={pieces} fillers={fillers} pauses={pauses} without={without} onHeard={() => him.current?.beat("nod")} />
          /* nothing to hear: he is the page, and on a computer he has the booth that is half of it (app/look/result.css) */
          : <div className="heard-room"><span className="heard-booth booth" data-dark="" aria-hidden="true"><span className="booth-rings" /></span><span className="heard-him"><Demos ref={him} pose={kind === "said" || kind === "well" ? "pleased" : "listen"} size="100%" /></span></div>}
      </div>
      <Foot>{busy ? <Key busy>{go.label}</Key> : <Go onClick={go.onClick}>{go.label}</Go>}{under}</Foot>
    </>
  );
}

function Sounds({ part, better, other, take, pieces, fillers, pauses, without, onHeard }: { part: HeardPart; /** the phrase they had saved, where this is them saying it */ better: string | null; other: string | null; take: TakeAudio; pieces: readonly SaidPiece[]; fillers: readonly { t: number }[]; pauses: readonly { t: number; len: number }[]; without: Without; /** they have heard the second of them to its end */ onHeard: () => void }) {
  /* a pause that is still going as it stops is not between two of the words they can read */
  const first = useMemo(() => { const whole = (p: { t: number; len: number }) => p.t + p.len < part.until; const all = partOf({ from: part.from, until: part.until, pieces, fillers, pauses: pauses.filter(whole), chips: whole }); return { ...all, words: withPoint(cutOut(all.words), better) }; }, [part, better, pieces, fillers, pauses]);
  const { cut } = part, out = without.cut ?? cut;
  const second = useMemo(() => { const here = (s: Stretch) => ({ from: s.from - part.from, until: s.until - part.from }); return cut && out ? quietThere(first, here(cut), here(out), part.quiet ?? QUIET_S) : null; }, [first, cut, out, part]);
  const mine = useTakeSound(take, first.seconds, { from: part.from, until: part.until });
  const then = useRecording(second ? without.link : null, second?.seconds ?? 0);
  /* stopped by itself, at the end of it */
  const was = useRef(false);
  useEffect(() => { if (was.current && !then.on && !then.failed && then.at() < 0.01) onHeard(); was.current = then.on; }, [then, onHeard]);
  const long = Math.max(first.seconds, second?.seconds ?? 0);
  /* it has its place from the start, and waits there with its three dots if the file is still being made */
  const [sends] = useState(sendsSound);
  /* The booth they stand in: a line each, with how long it is, and its words under it. */
  return (
    <Booth className="heard-sounds" holds data-two={other && second ? "" : undefined}>
      <Player className={better ? "say-now" : ""} sound={mine} title={youAt(part)} words={first.words} ums={first.ums} quiets={first.quiets} over={long} length />
      {other && second ? <Player sound={then} title={other} words={second.words} ums={second.ums} quiets={second.quiets} over={long} length /> : null}
      {sends && other && second ? <Key tone="plain" size="s" className="heard-send" busy={!without.both} data-send-both="" onClick={() => { if (without.both) sendFile(without.both); }}>Send both</Key> : null}
    </Booth>
  );
}
