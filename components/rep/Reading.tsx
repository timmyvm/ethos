"use client";

/**
 * From Stop to the score: one screen. The recording is sent, written down and
 * read, which can take a minute, so everything on it is something true about
 * their own recording as soon as the phone knows it: the line they made, their
 * words the moment they are in, and then what he finds in them, one at a time.
 * Nothing counts a percentage and nothing spins. For as long as it takes something
 * on it is moving and there is a way off it, once the recording is safe.
 *
 * The rows it used to tick are one line now (lib/wait.ts `waitSays`), which is
 * the wait's only live region: a screen reader hears each thing once and is never
 * read the whole recording back.
 */

import { useEffect, useMemo, useState, useSyncExternalStore, type Ref } from "react";
import { leaveTitle } from "@/components/press/carry";
import { Foot, TOP } from "@/components/press/Flow";
import { Key, KeyLink } from "@/components/press/Key";
import { TakeStage } from "@/components/rep/TakeStage";
import { TheirWords } from "@/components/rep/TheirWords";
import { ladder } from "@/lib/rep-outbox";
import { WAIT_LINES, waitTitle } from "@/lib/rep-screen";
import { ONLY_HERE_WAIT } from "@/lib/take-outcome";
import { asTitle } from "@/lib/title";
import { AGAIN_MS, CLOCK_FROM_MS, readBack, SAY_MS, WAIT_START, waitGoesOn, waitKnows, waitSays, type WaitState } from "@/lib/wait";

/** How long the first send may go with no word from the server before the wait says so. A healthy one is received within a second or two of Stop. */
const STALLED_AFTER_MS = 15_000;
/** How long after Stop somebody is told they need not wait for it. By then it has been kept, and the score can be a minute away. */
const OUT_MS = 12_000;
const SAVED = "Your recording is saved on this device.";

const clockOf = (ms: number) => { const s = Math.max(0, Math.floor(ms / 1000)); return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, "0")}`; };

/** A send that is not going as it should: nothing received yet, a try that did not go through and when the next is, or that one on its way. */
type Transit = { kind: "stalled"; soFarMs: number } | { kind: "failed"; next: number; inMs: number } | { kind: "again"; on: number };

export function Reading({ levels, seconds, from = null, boss = false, wait = WAIT_START, attempt = 0, fact = null, cuts = [], leave = null, held = true, row, perch }: {
  levels: number[];
  /** how long it was, as this phone had it */
  seconds: number;
  /** the line as it stood when they stopped */
  from?: { bars: number[]; to: number; gold?: number } | null;
  boss?: boolean;
  /** where the server is with it, and its words once they are in */
  wait?: WaitState;
  attempt?: number;
  /** a round's one fact ("Demos cut in at 0:17."), or where the mic went */
  fact?: string | null;
  cuts?: readonly number[];
  /** where it can be left for while it sends, and what going there is called */
  leave?: { href: string; label: string } | null;
  /** the phone has kept it; false when only this screen has it, and then nobody is offered a way off */
  held?: boolean;
  row?: Ref<HTMLDivElement>;
  perch?: Ref<HTMLDivElement>;
}) {
  const lad = useSyncExternalStore(ladder.subscribe, ladder.get, ladder.get);
  /* While this stands, a landing is its own news; left, Today says it. */
  useEffect(() => ladder.watch(), []);
  const received = wait.stage !== "sending";
  const waiting = lad.nextAt !== null;
  const [stoppedAt] = useState(() => Date.now());
  const [now, setNow] = useState(stoppedAt);
  /* What he finds, one at a time, and then what he goes on with until the score is here: `at` is past the last of them by then. */
  const says = useMemo(() => waitSays(wait, { seconds, boss }), [wait, seconds, boss]);
  const known = useMemo(() => waitKnows(wait, seconds), [wait, seconds]);
  const [at, setAt] = useState(0);
  const last = says.length - 1;
  const goesOn = at > last;
  /* It ticks only while something on it counts. */
  const ticking = (!received && attempt === 0) || waiting || goesOn;
  useEffect(() => {
    if (!ticking) return;
    setNow(Date.now());
    const id = window.setInterval(() => setNow(Date.now()), 250);
    return () => window.clearInterval(id);
  }, [ticking]);
  const transit: Transit | null = waiting
    ? { kind: "failed", next: lad.attempt + 2, inMs: (lad.nextAt as number) - Math.max(now, Date.now()) }
    : attempt > 0 || (lad.sending && lad.attempt > 0)
      ? { kind: "again", on: Math.max(attempt, lad.attempt) + 1 }
      : !received && now - stoppedAt >= STALLED_AFTER_MS
        ? { kind: "stalled", soFarMs: now - stoppedAt }
        : null;

  const [first, final] = [says[0], says[last]];
  useEffect(() => { setAt(0); }, [first]);
  /* the next stage is news: it is said at once, whatever he was going on with */
  useEffect(() => { setAt((n) => Math.min(n, last)); }, [final, last]);
  /* A send that nobody has answered has words of its own, soon. */
  const stands = transit !== null || (at >= last && !received);
  useEffect(() => {
    if (stands) return;
    const id = window.setTimeout(() => setAt((n) => n + 1), at < last ? SAY_MS : at === last ? CLOCK_FROM_MS : AGAIN_MS);
    return () => window.clearTimeout(id);
  }, [at, last, stands]);

  /* Picked once, at Stop: the day's line, never a swap half way. */
  const [day] = useState(() => new Date().toDateString());
  /* Words the support line is up for are not shown, and he is not hunting for anything in them. */
  const kept = useMemo(() => readBack(wait), [wait]);
  const head = wait.early && !kept ? WAIT_LINES[0] : fact ? asTitle(fact) : waitTitle(received, day);
  useEffect(() => { leaveTitle(head); }, [head]);
  const title = transit ? { stalled: "Still sending", failed: "That didn’t go through", again: "Sending it again" }[transit.kind] : head;
  const safe = held ? SAVED : ONLY_HERE_WAIT;
  const [late, setLate] = useState(false);
  useEffect(() => { const id = window.setTimeout(() => setLate(true), OUT_MS); return () => window.clearTimeout(id); }, []);
  const out = held && (late || transit) ? leave : null;

  return (
    <>
      <div data-scoring-wait="" data-in-transit={transit?.kind} className="flex min-h-0 flex-1 flex-col" style={{ padding: `${TOP} var(--gutter) 0` }}>
        <h1 key={title} className="topic rise" data-size="m">{title}</h1>
        <TheirWords said={kept} coming={!wait.early} quiet={transit !== null} />
        <TakeStage levels={levels} seconds={seconds} from={from} gold={from?.gold} reading={transit === null} cuts={cuts} row={row} perch={perch}>
          <div role="status" className="tip wait-says" style={{ minHeight: "min(62px, 8cqh)", margin: "min(14px, 1.6cqh) 0 4px" }}>
            {transit?.kind === "stalled" ? <p key="stalled"><b className="font-semibold text-ink"><Ticks>{clockOf(transit.soFarMs)}</Ticks> so far.</b> {safe}</p>
              : transit?.kind === "failed" ? <p key="failed"><b className="font-semibold text-ink">Try {transit.next} of {lad.tries} in <Ticks>{clockOf(transit.inMs + 999)}</Ticks>.</b> {safe}</p>
              : transit ? <p key="again"><b className="font-semibold text-ink">Try {transit.on} of {lad.tries}.</b> {safe}</p>
              /* What he goes on with is only to look at: aloud, the last thing he found is said once. */
              : <><p key={says[Math.min(at, last)]} className={goesOn ? "sr-only" : "rise"}>{says[Math.min(at, last)]}</p>{goesOn ? <p key={at} aria-hidden="true" className="rise figures-fixed">{waitGoesOn(wait, known, { n: at - last - 1, ms: now - stoppedAt })}</p> : null}</>}
          </div>
        </TakeStage>
      </div>
      {/* Its place is kept from the start: the score's keys come up here, and nothing above them moves. */}
      <Foot hidden={!transit && !out}>
        {transit?.kind === "failed" ? <Key tone="plain" className="rise" data-send-now="" onClick={() => ladder.skip()}>Send it now</Key> : out && !transit ? <p className="wait-out rise">It lands in your Log either way.</p> : <span style={{ height: 48 }} aria-hidden="true" />}
        {out ? <KeyLink tone="quiet" className="rise" href={out.href}>{out.label}</KeyLink> : <span style={{ height: 44 }} aria-hidden="true" />}
      </Foot>
    </>
  );
}

/** A clock in a sentence: its figures hold still, and it is never read out again each second. */
const Ticks = ({ children }: { children: string }) => <span role="timer" className="figures-fixed">{children}</span>;
