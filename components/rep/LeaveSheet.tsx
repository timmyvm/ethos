"use client";

import { useEffect } from "react";
import { Key } from "@/components/press/Key";
import { useOverlayClose } from "@/components/ui/Overlay";
import { SheetPage } from "@/components/ui/SheetPage";

/**
 * With something said, on the way out of it or about to start it over: "Leave without this one?",
 * "Start over?". Everywhere else that the app asks twice, the key does the deed (components/ui/Confirm.tsx).
 * Not here. They are in the middle of a sentence and press by reflex, so the orange key keeps them
 * talking, and what costs them the recording is red words under it, where the quiet ones stand.
 *
 * What else is its own is that a recording is waiting under it. It goes on the moment the sheet starts to
 * go and not when it has gone, by every way out but the red words; a round does not wait at all, so a sheet
 * whose question has been answered meanwhile goes down by itself (`settled`).
 */
export function LeaveSheet(p: {
  title: string;
  line: string;
  /** what the key says, where there is nothing to keep saying */
  stay?: string;
  /** the red words under it */
  go?: string;
  /** Whether what they said goes for good. It is in the line (lib/rep-screen.ts), and nothing is drawn from it here. */
  goes?: boolean;
  /** what it asked has been answered, or no longer matters, and the page stays: it goes down by itself */
  settled?: boolean;
  /** the mic is open under it, so nothing about it is felt */
  hot?: boolean;
  onStay: () => void;
  onGone: () => void;
  onLeave: () => void;
}) {
  return (
    <SheetPage id="leave" label={p.title} title={p.title} cross={false} look="leave" felt={!p.hot} onLeave={p.onStay} onClose={p.onGone} foot={<Keys {...p} />}>
      <p className="leave-line text-body text-pretty text-ink-2">{p.line}</p>
    </SheetPage>
  );
}

function Keys({ stay = "Keep talking", go = "Leave", settled = false, onGone, onLeave }: Parameters<typeof LeaveSheet>[0]) {
  const back = useOverlayClose(onGone);
  useEffect(() => { if (settled) back(); }, [settled, back]);
  return (
    <>
      <Key data-stay="" onClick={back}>{stay}</Key>
      <Key tone="quiet" danger data-leave="" onClick={onLeave}>{go}</Key>
    </>
  );
}
