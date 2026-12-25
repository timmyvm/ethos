"use client";

/**
 * A recording that did not come back with a score, and is still here. "I’ve got it", as a page: what is
 * safe is the title, one line says what becomes of it, and under it is the recording itself, which plays,
 * with him standing on the end of its line holding the plug (lib/take-outcome.ts has every word). The
 * key is the one thing that can work now, and it is down and grey, and says when, for as long as it
 * cannot. That is all there is on it: writing to somebody and deleting it are on its sheet in the Log,
 * and not on the page that is here to say it is safe.
 *
 * One that only this screen holds goes with the screen, so every way off it asks first: here (`asks`), or
 * on a page that does that itself.
 */

import { useEffect, useLayoutEffect, useRef, useState, type ReactNode, type Ref } from "react";
import { Demos } from "@/components/demos/Demos";
import { FlowBar } from "@/components/press/Flow";
import { Key, KeyLink } from "@/components/press/Key";
import { Line } from "@/components/press/Line";
import { Player, useRecording } from "@/components/press/Player";
import { Confirm } from "@/components/ui/Confirm";
import { UNPLUGGED } from "@/components/ui/ErrorState";
import { LET_IT_GO, takeClock, type TakeLink, type TakeOutcome, type TakeTap } from "@/lib/take-outcome";
import { lineOf } from "@/lib/voice-line";

export function Kept({ outcome, levels, seconds, audioUrl, asks = false, onLeave, leaveLabel, onTap, onLink, row, perch }: {
  outcome: TakeOutcome;
  levels: number[];
  seconds: number;
  /** what the recorder once drew of the minute they reached; the line is one colour now */
  gold?: number;
  audioUrl: string | null;
  /** the page behind this does not ask before it lets go of one that is only here */
  asks?: boolean;
  onLeave: () => void;
  leaveLabel: string;
  onTap: (tap: TakeTap) => void;
  onLink: (link: TakeLink) => void;
  row?: Ref<HTMLDivElement>;
  perch?: Ref<HTMLSpanElement>;
}) {
  const { tap, links } = outcome;
  const first = asks && !outcome.held;
  const sound = useRecording(audioUrl, seconds);
  /* the bars are what came from the wave they watched go by (app/rep/page.tsx carries it here), and the key beside them did not: it comes in by itself */
  const here = useRef<HTMLDivElement>(null);
  useLayoutEffect(() => {
    const at = here.current?.querySelector<HTMLDivElement>(".play-line") ?? here.current;
    if (typeof row === "function") row(at);
    else if (row) row.current = at;
  }, [row, audioUrl]);
  /* one quiet way on under the key: another recording if one could be scored, or the way out */
  const other = links.find((l) => l.kind === "record" || l.kind === "delete") ?? links.find((l) => l.kind === "leave");
  /** what they are about to do that this recording would go with */
  const [asking, setAsking] = useState<(() => void) | null>(null);
  const goes = (go: () => void) => (first ? setAsking(() => go) : go());
  return (
    <>
      <FlowBar onClose={() => goes(onLeave)} label={leaveLabel} />
      <div className="flow-stands" data-take-outcome={outcome.cause}>
        <About title={outcome.title}>{outcome.body}</About>
        <div className="safe-room" data-gap-stage=""><span ref={perch} className="safe-him"><Demos pose={UNPLUGGED} size="100%" /></span></div>
        <div ref={here} className="safe-line">
          {audioUrl
            ? <Player sound={sound} name="your recording" bars={levels.length ? levels : null} />
            : <Line bars={lineOf(levels)} to={levels.length ? undefined : 0} height={40} dot={3.5} label={`Your recording, ${takeClock(seconds)}`} />}
        </div>
        {tap.kind === "go" && tap.href
          ? <KeyLink data-take-tap="" href={tap.href} onClick={(e) => { if (!first) return; e.preventDefault(); const { href } = e.currentTarget; setAsking(() => () => { window.location.href = href; }); }}>{tap.label}</KeyLink>
          : <Key data-take-tap="" disabled={tap.disabled} aria-label={tap.ariaLabel} onClick={() => onTap(tap)}>{tap.label}</Key>}
        {other ? <Quiet link={other} onGo={() => goes(() => onLink(other))} asks={first} /> : null}
      </div>
      {asking ? <Confirm title={LET_IT_GO.title} line={LET_IT_GO.line} action={LET_IT_GO.action} keep={LET_IT_GO.keep} look="let-it-go" onYes={async () => { asking(); return null; }} onClose={() => setAsking(null)} /> : null}
    </>
  );
}

function Quiet({ link, onGo, asks }: { link: TakeLink; onGo: () => void; asks: boolean }) {
  return link.kind === "leave" && link.href && !asks
    ? <KeyLink tone="quiet" className="mt-2" href={link.href} data-take-links="">{link.label}</KeyLink>
    : <Key tone="quiet" className="mt-2" data-take-links="" onClick={onGo}>{link.label}</Key>;
}

/** What happened to a recording and what is safe, at the top left. The heading takes the focus as it lands, so a screen reader starts there and Tab goes on to the keys; the page's own live region says it. */
export function About({ title, children }: { title: string; children: ReactNode }) {
  const el = useRef<HTMLHeadingElement>(null);
  useEffect(() => { el.current?.focus({ preventScroll: true }); }, [title]);
  return (
    <div data-take-about="" className="flow-stands-words rise">
      <h1 ref={el} tabIndex={-1} className="head outline-none!">{title}</h1>
      <p className="mt-1 text-body text-balance text-ink-2">{children}</p>
    </div>
  );
}
