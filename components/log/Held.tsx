"use client";

import { useEffect, useLayoutEffect, useRef, useState } from "react";
import { Key } from "@/components/press/Key";
import { Player, useRecording } from "@/components/press/Player";
import { still } from "@/components/press/still";
import { useOverlayClose } from "@/components/ui/Overlay";
import { News, OnItsWay } from "@/components/ui/OnItsWay";
import { RedRow } from "@/components/ui/Confirm";
import { SheetPage } from "@/components/ui/SheetPage";
import type { WaitingState } from "@/lib/home-modes";
import { keptClock } from "@/lib/kept-take";
import { dayWords } from "@/lib/log";
import { curly } from "@/lib/typeset";
import { waitingSound, waitsSay, type WaitingSound, type WaitingTake } from "@/lib/waiting-takes";

const ROOM_MS = 280;

/**
 * A recording that has not gone yet. There is nothing on the Log that matters more for as long as
 * it is there, so it is the first thing on it: that it is safe, what will happen to it, and one
 * key if there is anything to be done. The rest of what can be done with it (hear it, delete it) is
 * on its sheet, behind a press on the box: a red key beside "Send it" was the last thing somebody
 * wanted next to a recording they were afraid of losing. Where it is `alone`, and the Log has
 * nothing else on it, the page's own key is that key (components/log/LogSides.tsx).
 *
 * It makes its own room as it comes and gives it back as it goes, so the number under it is never
 * somewhere else from one frame to the next. In pixels, which every phone can do.
 */
export function Held({ take, state, alone = false, here, gone, onGone, onSend, onDelete }: { take: WaitingTake; state: WaitingState; alone?: boolean; /** it was there when the page was drawn */ here: boolean; /** it has been sent or deleted: what is left is to close up */ gone: boolean; onGone: () => void; onSend: () => void; onDelete: () => void }) {
  const [open, setOpen] = useState(false);
  const box = useRef<HTMLDivElement>(null);
  const comes = useRef(!here);
  const after = useRef(onGone);
  after.current = onGone;
  useLayoutEffect(() => {
    const el = box.current!;
    if (!gone && !comes.current) return;
    comes.current = true;
    if (still()) { if (gone) after.current(); return; }
    const [there, not] = [{ height: `${el.offsetHeight}px`, marginTop: getComputedStyle(el).marginTop, opacity: 1 }, { height: "0px", marginTop: "0px", opacity: 0 }];
    el.style.overflow = "hidden";
    const move = el.animate(gone ? [there, not] : [not, there], { duration: ROOM_MS, easing: "cubic-bezier(0.23, 1, 0.32, 1)", fill: gone ? "forwards" : "none" });
    move.onfinish = () => { el.style.overflow = ""; if (gone) after.current(); };
    return () => { move.cancel(); el.style.overflow = ""; };
  }, [gone]);
  const { line, key } = waitsSay(state);
  const called = take.seconds === null ? "Your recording" : `Your ${keptClock(take.seconds)}`;
  return (
    <div ref={box} className="log-waits" data-alone={alone ? "" : undefined} inert={gone} data-log-waiting={gone ? undefined : ""} data-state={state} data-says={state === "offline" ? "offline" : undefined}>
      <OnItsWay
        title={`${called} is safe`}
        line={line}
        right={state === "sending" ? "dots" : key && !alone ? <Key size="s" onClick={onSend}>{key}</Key> : undefined}
        onPress={() => setOpen(true)}
        opens={`${called}, ${curly(take.topic)}. Open it`}
      />
      {open && !gone ? <HeldSheet take={take} state={state} send={key} onSend={onSend} onDelete={onDelete} onClose={() => setOpen(false)} /> : null}
    </div>
  );
}

/** What it was about, the recording itself, and the two things that can be done with it. */
function HeldSheet({ take, state, send, onSend, onDelete, onClose }: { take: WaitingTake; state: WaitingState; send: string | null; onSend: () => void; onDelete: () => void; onClose: () => void }) {
  const day = dayWords(new Date(take.at).toISOString());
  return (
    <SheetPage id="waits" label="A recording that hasn’t been sent" title={curly(take.topic)} look="log-waiting" onClose={onClose} foot={<Send state={state} send={send} onSend={onSend} onClose={onClose} />}>
      <p className="text-body text-ink-2">{day}. {waitsSay(state).line}</p>
      <Hear take={take} />
      {/* on its way there is nothing to take back, and the page stands still while it goes */}
      <div className="log-delete" inert={state === "sending"}>
        <RedRow ask={{ title: "Delete this recording?", line: "It hasn’t been sent, so it’s only on this device.", action: "Delete it", onYes: async () => { onDelete(); onClose(); } }}>Delete this recording</RedRow>
      </div>
    </SheetPage>
  );
}

/** Its sound, off the phone itself, so it can be heard with no signal: in the booth a phrase is heard in (components/say/SwapSheet.tsx, app/look/say.css), its line across all of it. */
function Hear({ take }: { take: WaitingTake }) {
  const [sound, setSound] = useState<WaitingSound | null | undefined>(undefined);
  useEffect(() => {
    let live = true, url: string | null = null;
    void waitingSound({ id: take.id, seconds: take.seconds }).then((got) => { if (live) { url = got?.url ?? null; setSound(got); } else if (got) URL.revokeObjectURL(got.url); });
    return () => { live = false; if (url) URL.revokeObjectURL(url); };
  }, [take.id, take.seconds]);
  const playable = useRecording(sound === undefined ? null : sound?.url ?? null, take.seconds ?? 1);
  if (sound === null) return null;
  return <div className="say-both booth mt-5" data-dark=""><Player sound={playable} title="Your recording" bars={sound?.bars} length={take.seconds !== null} /></div>;
}

function Send({ state, send, onSend, onClose }: { state: WaitingState; send: string | null; onSend: () => void; onClose: () => void }) {
  const close = useOverlayClose(onClose);
  if (state === "sending") return <Key busy>Send it</Key>;
  /* there is nothing to press for a signal, so there is no key: it is news, and it is told */
  if (!send) return <News>Waiting for a signal</News>;
  return <Key onClick={() => { close(); onSend(); }}>{send}</Key>;
}
