"use client";

import { useEffect } from "react";
import { Key } from "@/components/press/Key";
import { useOverlayClose } from "@/components/ui/Overlay";
import { SheetPage } from "@/components/ui/SheetPage";

/**
 * With something said, on the way out of it or about to start it over: "Leave without this one?",
 * "Start over?". It is asked as everything in the app is asked twice (components/ui/Confirm.tsx): the
 * key does it, red where what they said goes for good and orange where it is kept, and the quiet words
 * go back to talking.
 *
 * What is its own is that a recording is waiting under it. It goes on the moment the sheet starts to
 * go and not when it has gone, by every way out but the key; a round does not wait at all, so a sheet
 * whose question has been answered meanwhile goes down by itself (`settled`).
 */
export function LeaveSheet(p: {
  title: string;
  line: string;
  /** the way back, where there is nothing to keep saying */
  stay?: string;
  /** what the key does, and whether what they said goes for good if they press it: only then is it red */
  go?: string;
  goes?: boolean;
  /** what it asked has been answered, or no longer matters, and the page stays: it goes down by itself */
  settled?: boolean;
  /** the mic is open under it, so nothing about it is felt */
  hot?: boolean;
  onStay: () => void;
  onGone: () => void;
  onLeave: () => void;
  /** What was drawn of the recording, before this was a question like any other. Nothing reads them. */
  seconds?: number;
  bars?: number[];
  to?: number;
  gold?: number;
}) {
  return (
    <SheetPage id="leave" label={p.title} title={p.title} cross={false} look="leave" felt={!p.hot} onLeave={p.onStay} onClose={p.onGone} foot={<Keys {...p} />}>
      <p className="text-body text-pretty text-ink-2">{p.line}</p>
    </SheetPage>
  );
}

function Keys({ stay = "Keep talking", go = "Leave", goes = true, settled = false, onGone, onLeave }: Parameters<typeof LeaveSheet>[0]) {
  const back = useOverlayClose(onGone);
  useEffect(() => { if (settled) back(); }, [settled, back]);
  return (
    <>
      <Key tone={goes ? "bad" : "go"} data-leave="" onClick={onLeave}>{go}</Key>
      <Key tone="quiet" data-stay="" onClick={back}>{stay}</Key>
    </>
  );
}
