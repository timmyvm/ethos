"use client";

/**
 * Nobody to argue with. Either his rounds are had, and then the page is when the next one is, on
 * the wall where the clock is while they talk, and he is asleep under it; or there is no signal to
 * reach him over. It is drawn as every page is that has one thing to say: the words, him, and the
 * key he is on.
 */

import { useEffect, useRef, useState, type ReactNode } from "react";
import { FlowBar } from "@/components/press/Flow";
import { Key, KeyLink } from "@/components/press/Key";
import { Player, useRecording } from "@/components/press/Player";
import { Door, Under } from "@/components/result/Under";
import { UNPLUGGED } from "@/components/ui/ErrorState";
import { StandsOn } from "@/components/ui/StandsOn";
import { todaysRounds, turnedAway } from "@/lib/hostile-view";
import { readFailure } from "@/lib/load";
import { useOnSale } from "@/lib/use-on-sale";
import { lineOf } from "@/lib/voice-line";

interface Way { href: string; label: string }

export function NoRound({ next, away, parent, onLeave, onPremium }: {
  /** when he is up again: "tomorrow at 7:24 am" */
  next: string;
  /** one they made in good faith, that he cannot hear until then */
  away: { url: string; seconds: number; levels: number[] } | null;
  parent: Way;
  onLeave: () => void;
  onPremium: () => void;
}) {
  const onSale = useOnSale();
  const { title, line } = away ? { title: turnedAway(next), line: null } : todaysRounds(next);
  return (
    <>
      <FlowBar onClose={onLeave} label={`Back to ${parent.label}`} />
      <div className="flow-stands" data-no-round={away ? "away" : ""}>
        <Says title={title} long={!!away}>{away ? <Theirs {...away} /> : line ? <When next={next} line={line} /> : null}</Says>
        <StandsOn pose="asleep" says={onSale ? <Under><Door costs aria-haspopup="dialog" onClick={onPremium}>More rounds with Premium</Door></Under> : null}>
          <KeyLink href={parent.href}>Back to {parent.label}</KeyLink>
        </StandsOn>
      </div>
    </>
  );
}

/** How long the key is seen to have looked. */
const LOOK_MS = 500;
/** With no signal there is no round to start, and it opens by itself when there is. */
export function NoSignal({ parent, onLeave }: { parent: Way; onLeave: () => void }) {
  const [looking, setLooking] = useState(false);
  useEffect(() => {
    if (!looking) return;
    const id = window.setTimeout(() => setLooking(false), LOOK_MS);
    return () => window.clearTimeout(id);
  }, [looking]);
  const [{ title, body }] = useState(() => readFailure("Hostile Q&A"));
  return (
    <>
      <FlowBar onClose={onLeave} label={`Back to ${parent.label}`} />
      <div className="flow-stands" data-no-round="signal">
        <Says title={title}><p className="hq-line-under">{body}</p></Says>
        <StandsOn pose={UNPLUGGED}><Key busy={looking} onClick={() => setLooking(true)}>Try again</Key></StandsOn>
      </div>
    </>
  );
}

/** The heading takes the focus as it lands, so a screen reader starts there. */
function Says({ title, long = false, children }: { title: string; /** a sentence, and not a name */ long?: boolean; children?: ReactNode }) {
  const el = useRef<HTMLHeadingElement>(null);
  useEffect(() => { el.current?.focus({ preventScroll: true }); }, []);
  return (
    <div className="flow-stands-words rise">
      <h1 ref={el} tabIndex={-1} className="hq-shut outline-none!" data-long={long ? "" : undefined}>{title}</h1>
      {children}
    </div>
  );
}

/** When he is up again: the time, as big as the wall lets it be, and what it is under it. One that has no time in it ("at midnight") is the sentence. */
function When({ next, line }: { next: string; line: string }) {
  const at = /(\d{1,2}[:.]\d{2})\s*([ap]\.?m\.?)?/i.exec(next);
  if (!at) return <p className="hq-line-under">{line}</p>;
  return (
    <>
      <p className="sr-only">{line}</p>
      <div className="hq-when" data-long={at[1].length > 4 ? "" : undefined} aria-hidden="true">
        <p><b>{at[1]}</b>{at[2] ? <span>{at[2]}</span> : null}</p>
        <p>the next one{/^tomorrow/.test(next) ? ", tomorrow" : ""}</p>
      </div>
    </>
  );
}

/** What they said in good faith, as big as a voice can be drawn there: this screen is the only place it is. */
function Theirs({ url, seconds, levels }: { url: string; seconds: number; levels: number[] }) {
  const sound = useRecording(url, seconds);
  return <div className="hq-mine"><Player sound={sound} name="your opening" bars={lineOf(levels)} length title="Your opening" /></div>;
}
