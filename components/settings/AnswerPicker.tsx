"use client";

import { useCallback, useEffect, useLayoutEffect, useRef, useState, type ReactNode } from "react";
import { Demos, type DemosHandle, type DemosPose } from "@/components/demos/Demos";
import { Bubble, SaidWords, plainLine } from "@/components/press/Bubble";
import { ErrorLine } from "@/components/ui/ErrorState";
import { BackBar } from "@/components/ui/ScreenHeader";
import { syncOnboarding } from "@/lib/answers-sync";

/**
 * One of the first run's questions, asked again so it can be answered
 * differently. It is the same question, in the same words, with the same
 * answers, on the same page: he asks, and leans on the first of them, and he
 * answers what they say as he did then (components/press/Walk.tsx): the
 * question draws in to one grey line, and under it is what he says to it.
 *
 * There is no Save. An answer is kept as it is pressed: this phone has it at
 * once, because every screen reads it from here, and the account hears it next
 * (lib/answers-sync.ts). Only where that did not work is anything said about it.
 */
export function AskedPage<T extends string | number>({ title, back, say, pose = "neutral", reply, replies, line, onPick, children }: {
  /** what the page is called: in the bar once the question has gone up under it, and for somebody who cannot see him ask */
  title: string;
  back: { href: string; label: string };
  say: string;
  pose?: DemosPose;
  /** what he says to the answer it has now. Said once they have pressed one, and never to an answer from before. */
  reply: string | null;
  /** everything he may say: there is room for the longest of it before anybody has answered, so no answer moves under a finger */
  replies: readonly string[];
  /** what the answer comes to, under what he says. Its room is there from the start, so no answer moves under a finger. */
  line?: string;
  /** keeps it on this phone */
  onPick: (id: T) => void;
  /** the answers, given what to do with one */
  children: (pick: (id: T) => void) => ReactNode;
}) {
  const him = useRef<DemosHandle>(null);
  const [talking, setTalking] = useState(false);
  const [answered, setAnswered] = useState(false);
  const [beat, setBeat] = useState(0);
  const [failed, setFailed] = useState(false);
  useEffect(() => { if (beat) him.current?.beat("nod"); }, [beat]);

  const push = useCallback(async () => {
    const after = await syncOnboarding().catch(() => null);
    /* Somebody still in the first run keeps its answers on the phone, and they go up when it is over. */
    setFailed(!(after && (after.synced || !after.done)));
  }, []);
  function pick(id: T) {
    onPick(id);
    setAnswered(true);
    setBeat((n) => n + 1);
    void push();
  }

  const said = answered ? reply : null, over = plainLine(say);
  return (
    <main className="fills-page px-4 pt-7">
      <BackBar back={back} title={title} />
      <h1 className="sr-only">{title}. {over}</h1>
      <p className="sr-only" aria-live="polite">{said ? plainLine(said) : ""}</p>
      <div className="asks">
        {/* without his tail: it stood out past the edge of the answer he leans on */}
        <span className="asks-him"><Demos ref={him} pose={pose} size="100%" talking={talking} days={-1} /></span>
        <div className="walk-says">
          <div className="walk-room" aria-hidden="true" data-line={line === undefined ? undefined : ""}><SaidWords say={say} />{replies.map((r) => <div key={r}><p className="walk-asked">{over}</p><SaidWords say={r} /></div>)}</div>
          <div className="walk-now">
            {said ? <><p className="walk-asked">{over}</p><div className="walk-was" aria-hidden="true"><SaidWords say={say} /></div></> : null}
            {/* they have heard him ask it, in the first run: here it stands there whole, and only his answer is said */}
            <Bubble key={said ?? ""} told say={said ?? say} said={!said} from={90} onTalk={setTalking} bare />
            {line === undefined ? null : <p key={`line ${said ?? ""}`} className="asks-line" role="status" data-answers={said ? "" : undefined}>{line}</p>}
          </div>
        </div>
      </div>
      {children(pick)}
      {failed ? <ErrorLine className="mt-4" onRetry={() => void push()}>Kept on this phone. It didn’t reach your account.</ErrorLine> : null}
    </main>
  );
}

/** An answer that lives on the phone: null in the page the server sent, and there before the first paint after it wakes. */
export function useKept<T>(read: () => T): [T | null, (v: T) => void] {
  const [v, setV] = useState<T | null>(null);
  // eslint-disable-next-line react-hooks/exhaustive-deps
  useLayoutEffect(() => setV(read()), []);
  return [v, setV];
}
