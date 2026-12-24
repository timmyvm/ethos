"use client";

/**
 * What he heard. His line about the recording is the heading, and he leans on the
 * thing it is about: their own words, with each filler marked and a key that
 * plays it. Under it, the one thing to do next time, and then at most one better
 * way to say something.
 *
 * After a boss it is about what they said that was wrong: each of those in their words,
 * with what is right under it and a key that plays it.
 *
 * What he says, what can be played and what to do about it are lib/heard.ts; the
 * words are cut to five lines by lib/said.ts, and all of them are in Every number.
 */

import { useEffect, useRef, useState, type CSSProperties, type ReactNode } from "react";
import { AiReport } from "@/components/AiReport";
import { Ask, plainLine } from "@/components/press/Bubble";
import { Foot, Go, TOP } from "@/components/press/Flow";
import { Key } from "@/components/press/Key";
import type { TakeAudio } from "@/components/TakeAudio";
import { brief, UNSURE } from "@/lib/boss-fight";
import { hapticAt } from "@/lib/haptics";
import type { Heard as Says, HeardMoment, HeardWrong } from "@/lib/heard";
import type { SaidPiece } from "@/lib/said";
import { playSound } from "@/lib/sound";
import { curly } from "@/lib/typeset";
import { HearKey, Words } from "./Words";

/** When the one they had saved is up: the last thing on the screen to rise. */
const PROOF_MS = 480;
/** How many seconds get a key of their own. The rest are in the words, and all of them in Every number. */
const KEYS = 6;
/** And how many things that were wrong are gone through here. The rest are there too. */
const WRONGS = 3;
/** On a short phone the words and the keys give way, so what to do tomorrow is on the screen before anybody scrolls. */
export const shortPhone = () => typeof window !== "undefined" && window.innerHeight < 640;

interface Better { say: string; not: string }
interface Proof { say: string; not: string | null; moment: HeardMoment; onOpen: () => void }

const Small = ({ children }: { children: ReactNode }) => <p style={{ font: "700 16px/22px var(--font-lexend)", color: "var(--ink-2)" }}>{children}</p>;
const Big = ({ children }: { children: ReactNode }) => <p style={{ font: "700 20px/28px var(--font-lexend)", letterSpacing: "-0.008em", marginTop: 4, textWrap: "balance" }}>{children}</p>;

export function Heard({ heard, pieces, cut, take, repId = null, better = null, proof = null, onSeen, onAll, busy = false, go, under = null }: {
  heard: Says;
  /** the part of what they said that the line is about, and whether that is not all of it */
  pieces: readonly SaidPiece[];
  cut: boolean;
  take: TakeAudio;
  repId?: string | null;
  /** the coach's pair: something they said, and the shorter way to say it */
  better?: Better | null;
  /** they said one they had saved (lib/say.ts proofIn). It takes the place of a new one. */
  proof?: Proof | null;
  /** the screen is up: what it proves is spent now, and not before */
  onSeen?: () => void;
  /** all of it, in Every number */
  onAll: () => void;
  /** the next screen is on its way */
  busy?: boolean;
  go: { label: string; onClick: () => void };
  under?: ReactNode;
}) {
  const head = useRef<HTMLHeadingElement>(null);
  useEffect(() => {
    head.current?.focus({ preventScroll: true });
    onSeen?.();
    if (!proof) return;
    /* the hand won, on the frame it is up */
    const ring = playSound("round", { delayS: PROOF_MS / 1000 });
    const off = hapticAt("roundWon", PROOF_MS);
    return () => { ring?.drop(); off(); };
    // Once, as it opens.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  const sound = take.playable;
  const { moments, next } = heard;
  const [keys] = useState(() => (shortPhone() ? 3 : KEYS));
  const more = moments.length > keys;
  return (
    <>
      <div data-heard="" className="flex flex-1 flex-col overflow-y-auto" style={{ padding: `${TOP} var(--gutter) 18px`, minHeight: 0 }}>
        <h1 ref={head} tabIndex={-1} className="sr-only">{plainLine(curly(heard.say))}</h1>
        <div aria-hidden="true" data-glance-line="" style={{ paddingTop: "min(14px, 1.6cqh)" }}><Ask pose={heard.count === null ? "listen" : undefined} count={heard.count ?? undefined} say={curly(heard.say)} /></div>
        {heard.wrong ? <Wrongs all={heard.wrong} take={take} repId={repId} onAll={onAll} /> : <div className="flat rise relative" style={{ padding: 16, "--i": 5 } as CSSProperties}>
          {sound && moments.length ? (
            <div className="flex items-center" style={{ gap: 10, flexWrap: "wrap", marginBottom: 14 }}>
              {/* four of them say it by themselves, and fill the row */}
              {moments.length < 4 ? <span className="listen">Listen</span> : null}
              {moments.slice(0, more ? keys - 1 : keys).map((m) => <HearKey key={`${m.kind}${m.t}`} moment={m} take={take} />)}
              {more ? <Key size="s" tone="plain" style={{ "--on": "var(--ink-2)" } as CSSProperties} aria-label={`${moments.length - keys + 1} more, in all of what you said`} onClick={onAll}>+{moments.length - keys + 1}</Key> : null}
            </div>
          ) : null}
          <Words pieces={pieces} take={take} repId={repId} doorToWords={false} />
          <p className="tip" style={{ fontSize: 15, lineHeight: "21px", marginTop: 10 }}>Press a word for a better one.{cut ? <>{" "}<button type="button" className="text-link" style={{ fontSize: 15, lineHeight: "21px" }} onClick={onAll}>Read all of it</button></> : null}</p>
        </div>}
        {next ? (
          <section className="rise" style={{ marginTop: 20, "--i": 7 } as CSSProperties} data-glance-cue="">
            <Small>{next.when}</Small>
            <Big>{curly(next.line)}</Big>
          </section>
        ) : null}
        {proof ? (
          <section className="rise" style={{ marginTop: 22, "--i": 9 } as CSSProperties} data-say-token="">
            <Small>You said one you saved</Small>
            {/* over the reach of the link under it, which covered the foot of its play key */}
            <div className="relative z-[1] flex items-start" style={{ gap: 12, justifyContent: "space-between" }}>
              <Big>“{curly(proof.say)}”</Big>
              {sound ? <HearKey moment={proof.moment} take={take} /> : <span className="tip" style={{ fontSize: 17 }}>{proof.moment.clock}</span>}
            </div>
            <p className="tip" style={{ fontSize: 15, lineHeight: "21px", marginTop: 2 }}>{proof.not ? `Not “${curly(proof.not)}”. ` : ""}<button type="button" className="text-link" style={{ fontSize: 15, lineHeight: "21px" }} data-say-token-door="" aria-haspopup="dialog" onClick={proof.onOpen}>See how it’s going</button></p>
          </section>
        ) : better ? (
          <section className="rise" style={{ marginTop: 22, "--i": 9 } as CSSProperties} data-better="">
            <Small>A shorter way to say it</Small>
            <Big>“{curly(better.say)}”</Big>
            <p className="tip" style={{ fontSize: 15, lineHeight: "21px", marginTop: 2, textWrap: "balance" }}>Not “{curly(better.not)}”.</p>
            <p className="tip" style={{ fontSize: 14, lineHeight: "20px", marginTop: 6 }}>AI-generated feedback. <AiReport where="Results, what he heard" id={repId} /></p>
          </section>
        ) : null}
      </div>
      <Foot>{busy ? <Key busy>{go.label}</Key> : <Go onClick={go.onClick}>{go.label}</Go>}{under}</Foot>
    </>
  );
}

/** What they said and what is so, one under the other. */
function Wrongs({ all, take, repId, onAll }: { all: readonly HeardWrong[]; take: TakeAudio; repId: string | null; onAll: () => void }) {
  return (
    <div className="flat rise relative" style={{ padding: 16, "--i": 5 } as CSSProperties} data-wrong="">
      {all.slice(0, WRONGS).map((w, i) => (
        <div key={i} style={i ? { marginTop: 18 } : undefined}>
          <div className="flex items-start" style={{ gap: 12, justifyContent: "space-between" }}>
            <p style={{ font: "700 19px/27px var(--font-lexend)", letterSpacing: "-0.006em", textWrap: "pretty" }}>“{curly(brief(w.quote, 120))}”</p>
            {take.playable && w.moment ? <HearKey moment={w.moment} take={take} /> : null}
          </div>
          <p className="tip" style={{ fontSize: 17, lineHeight: "24px", marginTop: 4, textWrap: "pretty" }}>{curly(w.why)}{w.unsure ? ` ${UNSURE}` : ""}</p>
        </div>
      ))}
      <p className="tip" style={{ fontSize: 14, lineHeight: "20px", marginTop: 12 }}>AI-generated feedback. <AiReport where="Results, what was wrong" id={repId} />{all.length > WRONGS ? <>{" "}<button type="button" className="text-link" style={{ fontSize: 14, lineHeight: "20px" }} onClick={onAll}>See all {all.length}</button></> : null}</p>
    </div>
  );
}
