"use client";

import { useEffect } from "react";
import { Key } from "@/components/press/Key";
import { Line } from "@/components/press/Line";
import { Overlay, useOverlayClose } from "@/components/ui/Overlay";
import { clock } from "@/lib/rep-screen";

/**
 * With something said, on the way out of it or about to start it over. What they
 * would be losing is on the sheet: the time, and the line they made. He is not: a
 * face at the way out is a plea. The recording waits (a round does not, and the
 * clock on the sheet goes on), and every way out of the sheet but its second key
 * goes back to it the moment the sheet starts to go, not when it has gone.
 */
export function LeaveSheet(p: {
  seconds: number;
  bars: number[];
  to: number;
  gold?: number;
  title: string;
  line: string;
  /** the way back, where there is nothing to keep saying */
  stay?: string;
  /** what the second key says it does, and whether what they said goes for good if they press it: only then is it red */
  go?: string;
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
    <Overlay label={p.title} className="w-full max-w-[var(--app)]" felt={!p.hot} onLeave={p.onStay} onClose={p.onGone}>
      <Inside {...p} />
    </Overlay>
  );
}

function Inside({ seconds, bars, to, gold, title, line, stay = "Keep talking", go = "Leave", goes = true, settled = false, onGone, onLeave }: Parameters<typeof LeaveSheet>[0]) {
  const back = useOverlayClose(onGone);
  useEffect(() => { if (settled) back(); }, [settled, back]);
  return (
    <div data-leave-sheet="" style={{ padding: "6px var(--gutter) calc(16px + var(--safe-b))" }}>
      <div aria-hidden="true" className="grab" style={{ marginBottom: 22 }} />
      <div className="flex items-center" style={{ gap: 16 }}>
        <b className="clock flex-none" data-on="" style={{ fontSize: 40, lineHeight: "48px" }}>{clock(seconds)}</b>
        <Line bars={bars} to={Math.max(2, to)} gold={gold} dot={3} height={54} />
      </div>
      <h2 className="text-title" style={{ marginTop: 20 }}>{title}</h2>
      <p className="tip" style={{ margin: "6px 0 24px", maxWidth: 330, textWrap: "balance" }}>{line}</p>
      <Key onClick={back}>{stay}</Key>
      <div style={{ height: 8 }} />
      <Key tone="quiet" danger={goes} data-leave="" onClick={onLeave}>{go}</Key>
    </div>
  );
}
