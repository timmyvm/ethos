"use client";

/**
 * A recording that did not come back with a score, and is still here: what is safe is the title, one
 * line says what becomes of it, and under it is the recording itself, which plays, in the booth it was
 * made in (components/rep/Room.tsx `Booth`: its edges come from where the wait's stood), with him standing
 * on that holding the plug (lib/take-outcome.ts has every word). The key is the one thing
 * that can work now. Where nothing can, there is no key: what it waits for is news, in ink, under the
 * line, and a new one is what there is to press. That is all there is on it: writing to somebody and
 * deleting it are on its sheet in the Log, and not on the page that is here to say it is safe.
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
import { inWhole } from "@/components/rep/Minute";
import { Booth } from "@/components/rep/Room";
import { Confirm } from "@/components/ui/Confirm";
import { UNPLUGGED } from "@/components/ui/ErrorState";
import { News } from "@/components/ui/OnItsWay";
import { askAiConsent } from "@/lib/ai-consent";
import { LET_IT_GO, takeClock, type TakeLink, type TakeOutcome, type TakeTap } from "@/lib/take-outcome";
import { lineOf } from "@/lib/voice-line";

export function Kept({ outcome: came, levels, seconds, audioUrl, asks = false, booth = false, onLeave, leaveLabel, onTap, onLink, row, perch }: {
  outcome: TakeOutcome;
  levels: number[];
  seconds: number;
  audioUrl: string | null;
  /** it was made in the booth, and is still in it. In a room (Hostile Q&A's) the room is what it is in */
  booth?: boolean;
  /** the page behind this does not ask before it lets go of one that is only here */
  asks?: boolean;
  onLeave: () => void;
  leaveLabel: string;
  onTap: (tap: TakeTap) => void;
  onLink: (link: TakeLink) => void;
  row?: Ref<HTMLDivElement>;
  perch?: Ref<HTMLSpanElement>;
}) {
  /* With no signal a yes is a yes all the same: it waits here with the recording (lib/ai-consent.ts), and from then on it does send itself. */
  const [agreed, setAgreed] = useState(false);
  const outcome = agreed && came.then ? came.then : came;
  const { tap, links } = outcome;
  const press = () => {
    if (tap.kind !== "agree" || navigator.onLine !== false) return onTap(tap);
    void askAiConsent("recorder").then((yes) => { if (yes) setAgreed(true); });
  };
  const first = asks && !outcome.held;
  const sound = useRecording(audioUrl, seconds);
  /* the bars are what came from the wave they watched go by (app/rep/page.tsx carries it here), and the key beside them did not: it comes in by itself */
  const here = useRef<HTMLDivElement>(null);
  useLayoutEffect(() => {
    const at = here.current?.querySelector<HTMLDivElement>(".play-line") ?? here.current;
    if (typeof row === "function") row(at);
    else if (row) row.current = at;
  }, [row, audioUrl]);
  /* another recording, where one could be scored: in quiet words under the key, and the key itself where there is none */
  const other = links.find((l) => l.kind === "record" || l.kind === "delete");
  /** what they are about to do that this recording would go with */
  const [asking, setAsking] = useState<(() => void) | null>(null);
  const goes = (go: () => void) => (first ? setAsking(() => go) : go());
  return (
    <>
      <FlowBar onClose={() => goes(onLeave)} label={leaveLabel} />
      <div className="flow-stands" data-take-outcome={outcome.cause}>
        <About title={outcome.title}>{inWhole(outcome.body)}</About>
        <div className="safe-room" data-gap-stage=""><span ref={perch} className="safe-him"><Demos pose={UNPLUGGED} size="100%" /></span></div>
        <Booth on={booth} className="safe-booth">
          <div ref={here} className="safe-line">
            {audioUrl
              ? <Player sound={sound} name="your recording" bars={levels.length ? levels : null} />
              : <Line bars={lineOf(levels)} to={levels.length ? undefined : 0} height={40} dot={3.5} label={`Your recording, ${takeClock(seconds)}`} />}
          </div>
        </Booth>
        {tap.disabled ? <News data-take-tap="">{tap.label}</News>
          : tap.kind === "go" && tap.href
            ? <KeyLink data-take-tap="" href={tap.href} onClick={(e) => { if (!first) return; e.preventDefault(); const { href } = e.currentTarget; setAsking(() => () => { window.location.href = href; }); }}>{tap.label}</KeyLink>
            : <Key data-take-tap="" onClick={press}>{tap.label}</Key>}
        {other ? <Key tone={tap.disabled ? "plain" : "quiet"} className={tap.disabled ? "mt-5" : "mt-2"} data-take-links="" onClick={() => goes(() => onLink(other))}>{other.label}</Key> : null}
      </div>
      {/* the page has said what it was as it came (app/rep/page.tsx); this is what it has become since */}
      <p role="status" data-take-said="" className="sr-only">{agreed && came.then ? `${outcome.title}. ${outcome.body}` : ""}</p>
      {asking ? <Confirm title={LET_IT_GO.title} line={LET_IT_GO.line} action={LET_IT_GO.action} keep={LET_IT_GO.keep} look="let-it-go" onYes={async () => { asking(); return null; }} onClose={() => setAsking(null)} /> : null}
    </>
  );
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
