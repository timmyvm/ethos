"use client";

import { TakeLedger, TakePanel } from "@/components/rep/TakePanel";

/**
 * A take kept on screen after a send that did not go through (the
 * premium-states plan, S2), standing alone: Hostile Q&A's take or answer
 * that did not send. The recorder draws the same take at rest in place of
 * its scoring wait (components/rep/ScoringStage.tsx, `rest`), on the same
 * panel (components/rep/TakePanel.tsx), so the two screens hold one
 * object for one moment: "Recorded" in the panel's caps, the length at
 * the hero size, the wave at rest, and Play on the take's own audio
 * (the review of the premium-states round: Hostile's held take had no
 * Play, a sentence-case eyebrow and a smaller clock).
 *
 * Under it, the ledger: the title that names the state and one line on
 * what happened and what is safe. The tap and the links stand on the
 * screen's FooterShelf.
 */
export function TakeAtRest({
  audioUrl,
  seconds,
  levels,
  play,
  title,
  body,
}: {
  audioUrl: string | null;
  seconds: number;
  levels: number[];
  /** Play's words: "Play", or "Play what the mic caught" on a take that can't be scored. */
  play: string;
  title: string;
  body: string;
}) {
  return (
    <div data-take-at-rest="" className="arrive flex w-full flex-1 flex-col">
      <TakePanel mode="rest" levels={levels} seconds={seconds} audioUrl={audioUrl} play={play} />
      <TakeLedger title={title} body={body} />
    </div>
  );
}
