"use client";

/**
 * A recording that did not come back with a score, and is still here. The wait
 * it was on simply stops: the same line in the same place with Demos beside it,
 * and over it what happened and what is safe (lib/take-outcome.ts has every
 * word). Its own two keys, hear it and let it go, are with it; the one thing that
 * can work now is at the foot, and it is down and grey for as long as it cannot.
 */

import { useEffect, useRef, type ReactNode, type Ref } from "react";
import { FlowBar, FlowBody, Foot } from "@/components/press/Flow";
import { Key, KeyLink } from "@/components/press/Key";
import { PlayTake } from "@/components/rep/PlayTake";
import { TakeStage } from "@/components/rep/TakeStage";
import type { TakeLink, TakeOutcome, TakeTap } from "@/lib/take-outcome";

export function Kept({ outcome, levels, seconds, gold, audioUrl, onLeave, leaveLabel, onTap, onLink, row, perch }: {
  outcome: TakeOutcome;
  levels: number[];
  seconds: number;
  /** how much of its line is the minute they reached */
  gold?: number;
  audioUrl: string | null;
  onLeave: () => void;
  leaveLabel: string;
  onTap: (tap: TakeTap) => void;
  onLink: (link: TakeLink) => void;
  row?: Ref<HTMLDivElement>;
  perch?: Ref<HTMLDivElement>;
}) {
  const { tap, links } = outcome;
  const email = links.find((l) => l.kind === "email");
  const drop = links.find((l) => l.kind === "delete");
  /* one quiet way on under the key: another recording if one could be scored, or the way out */
  const other = links.find((l) => l.kind === "record") ?? links.find((l) => l.kind === "leave");
  return (
    <>
      <FlowBar onClose={onLeave} label={leaveLabel} />
      <FlowBody>
        <div data-take-outcome={outcome.cause} className="flex flex-1 flex-col">
          <About title={outcome.title}>
            {outcome.body}
            {email ? <>{" "}<a href={email.href} className="text-link whitespace-nowrap">{email.label}</a></> : null}
          </About>
          <div className="flex-1" />
          <TakeStage levels={levels} seconds={seconds} gold={gold} pose="neutral" row={row} perch={perch}>
            <div className="flex items-center" style={{ justifyContent: "space-between", gap: 12, marginTop: 14 }}>
              <PlayTake audioUrl={audioUrl} seconds={seconds}>{outcome.play}</PlayTake>
              {drop ? <Key tone="quiet" size="s" danger data-take-delete="" className="-mr-3.5 ml-auto" onClick={() => onLink(drop)}>{drop.label}</Key> : null}
            </div>
          </TakeStage>
        </div>
      </FlowBody>
      <Foot>
        {tap.kind === "go" && tap.href
          ? <KeyLink data-take-tap="" href={tap.href}>{tap.label}</KeyLink>
          : <Key data-take-tap="" disabled={tap.disabled} aria-label={tap.ariaLabel} onClick={() => onTap(tap)}>{tap.label}</Key>}
        <Quiet link={other} onLink={onLink} />
      </Foot>
    </>
  );
}

function Quiet({ link, onLink }: { link?: TakeLink; onLink: (link: TakeLink) => void }) {
  if (!link) return null;
  return link.kind === "leave" && link.href
    ? <KeyLink tone="quiet" href={link.href} data-take-links="">{link.label}</KeyLink>
    : <Key tone="quiet" data-take-links="" onClick={() => onLink(link)}>{link.label}</Key>;
}

/** What happened to a recording and what is safe, at the top left. The heading takes the focus as it lands, so a screen reader starts there and Tab goes on to the keys; the page's own live region says it. */
export function About({ title, children }: { title: string; children: ReactNode }) {
  const el = useRef<HTMLHeadingElement>(null);
  useEffect(() => { el.current?.focus({ preventScroll: true }); }, [title]);
  return (
    <div data-take-about="" className="rise">
      <h1 ref={el} tabIndex={-1} className="topic outline-none!" data-size="m">{title}</h1>
      <p className="tip" style={{ marginTop: "min(8px, 0.9cqh)" }}>{children}</p>
    </div>
  );
}
