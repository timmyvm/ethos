"use client";

/**
 * From Stop to the score: one screen (components/rep/Wait.tsx), and what is said on it. The
 * recording is sent, written down and read, which can take a minute, so everything on it is
 * something true about their own recording as soon as the phone knows it: the line they made,
 * and their words the moment they are in. Nothing counts a percentage and nothing spins.
 *
 * When a try does not go through it is safe, and the page says so, and whose trouble it is, and
 * when the next one is. While they are asked about the two services (components/AiConsentGate.tsx) nothing is happening to it
 * at all, so nothing here goes on.
 */

import { useEffect, useMemo, useState, useSyncExternalStore, type Ref, type RefObject } from "react";
import { useAsking } from "@/components/AiConsentGate";
import { leaveTitle } from "@/components/press/carry";
import { Wait } from "@/components/rep/Wait";
import { Confirm } from "@/components/ui/Confirm";
import { UNPLUGGED } from "@/components/ui/ErrorState";
import { ladder } from "@/lib/rep-outbox";
import { waitTitle } from "@/lib/rep-screen";
import { keptTitle, LET_IT_GO, MY_END, NOT_THROUGH } from "@/lib/take-outcome";
import { asTitle } from "@/lib/title";
import { GO_ANYWAY, OUT_MS, readBack, SAY_MS, TURN_MS, WAIT_START, waitSays, type WaitState } from "@/lib/wait";

export function Reading({ title: called, levels, seconds, from = null, boss = false, wait = WAIT_START, attempt = 0, lost = null, cuts = [], onLeave, leaveLabel, held = true, row, perch }: {
  /** what it is called, for one that was not said into this phone just now: a file somebody chose has another word, and keeps it whatever happens */
  title?: string;
  levels: number[];
  /** how long it was, as this phone had it */
  seconds: number;
  /** the line as it stood when they stopped */
  from?: { bars: number[]; to: number; gold?: number } | null;
  boss?: boolean;
  /** where the server is with it, and its words once they are in */
  wait?: WaitState;
  attempt?: number;
  /** where the mic went, if it went: he has not got all of it */
  lost?: string | null;
  cuts?: readonly number[];
  onLeave?: () => void;
  leaveLabel?: string;
  /** the phone has kept it; false when only this screen has it, and then leaving is asked about */
  held?: boolean;
  row?: RefObject<HTMLDivElement | null>;
  perch?: Ref<HTMLDivElement>;
}) {
  const lad = useSyncExternalStore(ladder.subscribe, ladder.get, ladder.get);
  /* While this stands, a landing is its own news; left, Today says it. */
  useEffect(() => ladder.watch(), []);
  const asking = useAsking();
  const nextAt = lad.nextAt;
  /* a try that did not go through, and the next is counted down to or on its way */
  const failing = !asking && wait.stage === "sending" && (nextAt !== null || attempt > 0 || (lad.sending && lad.attempt > 0));

  const [now, setNow] = useState(() => Date.now());
  useEffect(() => {
    if (nextAt === null) return;
    setNow(Date.now());
    const id = window.setInterval(() => setNow(Date.now()), 250);
    return () => window.clearInterval(id);
  }, [nextAt]);

  /* What he is doing, one thing at a time, and then in turns with the way out of here. */
  const says = useMemo(() => waitSays(wait, { boss }), [wait, boss]);
  const [first, last] = [says[0], says.length - 1];
  const [at, setAt] = useState(0);
  useEffect(() => { setAt(0); }, [first]);
  /* the next stage is news, and is said at once */
  useEffect(() => { setAt((n) => Math.min(n, last)); }, [says, last]);
  const [late, setLate] = useState(false);
  const still = asking || failing;
  useEffect(() => {
    if (still || late) return;
    const id = window.setTimeout(() => setLate(true), OUT_MS);
    return () => window.clearTimeout(id);
  }, [still, late]);
  /* an upload (`called`) is on this page and nowhere else, so nobody is told that they can go */
  const goes = held && !called && late && at >= last;
  useEffect(() => {
    if (still || (at >= last && !goes)) return;
    const id = window.setTimeout(() => setAt((n) => n + 1), at < last ? SAY_MS : TURN_MS);
    return () => window.clearTimeout(id);
  }, [at, last, still, goes]);
  const doing = says[Math.min(at, last)];

  /* Words the support line is up for are not shown. */
  const words = useMemo(() => readBack(wait), [wait]);
  const title = called ?? (failing ? keptTitle(seconds, held) : lost ? asTitle(lost) : waitTitle());
  /* the score takes its place from the one that went through (components/result/Score.tsx) */
  const through = lost ? asTitle(lost) : waitTitle();
  useEffect(() => { if (!called) leaveTitle(through); }, [called, through]);
  const [leaving, setLeaving] = useState(false);
  return (
    <>
      <Wait
        title={title}
        says={failing
          /* whose trouble it is stands by itself, in ink: it is the line they need */
          ? <><b className="block font-semibold text-ink">{lad.status >= 500 ? MY_END : NOT_THROUGH}</b>{" "}{nextAt === null ? "Trying again" : <>Trying again in <span className="figures-fixed" role="timer">{Math.max(1, Math.ceil((nextAt - Math.max(now, Date.now())) / 1000))}</span>. <button type="button" data-send-now="" className="text-link" onClick={() => ladder.skip()}>Try now</button></>}</>
          : goes && (at - last) % 2 === 1 ? GO_ANYWAY : doing}
        aloud={failing ? undefined : goes ? `${doing}. ${GO_ANYWAY}` : doing}
        words={words}
        coming={!wait.early && !failing}
        levels={levels}
        seconds={seconds}
        from={from}
        cuts={cuts}
        pose={failing ? UNPLUGGED : boss ? "focused" : "listen"}
        listens={!failing}
        under={asking}
        onLeave={onLeave && (() => (held ? onLeave() : setLeaving(true)))}
        leaveLabel={leaveLabel}
        look={{ "data-scoring-wait": "", "data-in-transit": failing ? (nextAt === null ? "again" : "failed") : undefined }}
        row={row}
        perch={perch}
      />
      {leaving && onLeave ? <Confirm title={LET_IT_GO.title} line={LET_IT_GO.line} action={LET_IT_GO.action} keep={LET_IT_GO.keep} look="let-it-go" onYes={async () => { onLeave(); }} onClose={() => setLeaving(false)} /> : null}
    </>
  );
}
