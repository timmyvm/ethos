"use client";

import { useEffect, useRef, useState, type ReactNode } from "react";
import { Key } from "@/components/press/Key";
import { useOverlayClose } from "@/components/ui/Overlay";
import { SheetPage } from "@/components/ui/SheetPage";
import { useKeyboardUp } from "@/lib/keyboard-up";

export interface ConfirmProps {
  /** What this is, in a few words. It is not the key's words again. */
  title: string;
  /** What stops being there. */
  goes: ReactNode;
  /** What does not. */
  stays?: ReactNode;
  /** Why it is asked at all, last: "There’s no undo." The title is for what it is, because that is all there is room for over a keyboard. */
  final?: string;
  /** The key: the verb, and the thing. "Delete 38 recordings". */
  action: string;
  /** The way back, in words under it. */
  keep: string;
  /** Red is only for deleting what they asked to delete. Anything else that is asked twice is the orange one. */
  tone?: "bad" | "go";
  /** false: there is something to do first, and the key is down until it is done */
  ready?: boolean;
  /**
   * It was pressed. The key goes down with its three dots until this answers:
   *   null       it is done, and the sheet leaves
   *   a line     it did not work, and why: it is said over the key, which comes back up
   *   nothing    the page itself is on its way out: the key stays down
   */
  onYes: () => Promise<string | null | void>;
  onClose: () => void;
  /** between what it says and the keys: something to type, another way */
  children?: ReactNode;
  look?: string;
}

/**
 * "Are you sure", once, for the whole app.
 *
 * A sheet that says what goes and what stays, so nobody has to guess at either,
 * with the verb and the thing on the key. The way back is under it, in words. It
 * opens with nothing pressed for them: no key has the focus, and one stray Enter
 * does nothing.
 *
 * It is not a game: no picture, no bounce, nobody asking them to stay.
 */
export function Confirm({ title, goes, stays, final, action, keep, tone = "bad", ready = true, onYes, onClose, children, look = "confirm" }: ConfirmProps) {
  const [busy, setBusy] = useState(false);
  const [wrong, setWrong] = useState<string | null>(null);
  const said = useRef<HTMLDivElement>(null);
  const keys = useKeysHeight(said);
  /* A small phone with its keyboard up has room for what is being typed and the key it is for. The way back is there again when the keyboard goes. */
  const tight = keys > 0 && window.innerHeight - keys < SHORT;

  /** true when it is over and the sheet can go */
  async function yes(): Promise<boolean> {
    setBusy(true);
    setWrong(null);
    const answer = await onYes().catch(() => "That didn’t go through. Try again.");
    if (answer === undefined) return false;
    setBusy(false);
    if (answer !== null) setWrong(answer);
    return answer === null;
  }

  return (
    <SheetPage
      id="sure"
      label={title}
      title={title}
      cross={false}
      look={look}
      onClose={onClose}
      toEnd={wrong !== null}
      foot={<><Keys action={action} keep={tight ? null : keep} tone={tone} busy={busy} ready={ready} onYes={yes} onClose={onClose} />{keys ? <div aria-hidden="true" style={{ height: keys }} /> : null}</>}
    >
      <div ref={said}>
        <dl className="mt-1 grid grid-cols-[auto_minmax(0,1fr)] gap-x-4 gap-y-3 text-body">
          <dt className="text-ink-2">Goes</dt>
          <dd className="text-pretty">{goes}</dd>
          {stays ? <><dt className="text-ink-2">Stays</dt><dd className="text-pretty">{stays}</dd></> : null}
        </dl>
        {final ? <p className="mt-4 text-row">{final}</p> : null}
        {children}
        {wrong ? <p role="alert" className="mt-5 text-row text-pretty">{wrong}</p> : null}
      </div>
    </SheetPage>
  );
}

/** What a title, a field and two keys need between them. */
const SHORT = 420;

/** Inside the sheet, so both ways out play its own way out. */
function Keys({ action, keep, tone, busy, ready, onYes, onClose }: { action: string; keep: string | null; tone: "bad" | "go"; busy: boolean; ready: boolean; onYes: () => Promise<boolean>; onClose: () => void }) {
  const close = useOverlayClose(onClose);
  return (
    <>
      <Key tone={tone} busy={busy} disabled={!ready} onClick={() => void onYes().then((over) => { if (over) close(); })}>{action}</Key>
      {keep === null ? null : <Key tone="quiet" disabled={busy} onClick={close}>{keep}</Key>}
    </>
  );
}

/** A keyboard lies over the foot of the phone, where a sheet stands. The sheet stands on it instead, and what is being typed in stays in view. */
export function useKeysHeight(box: React.RefObject<HTMLElement | null>): number {
  const up = useKeyboardUp();
  const [h, setH] = useState(0);
  useEffect(() => {
    const visual = window.visualViewport;
    if (!up || !visual) return setH(0);
    const read = () => setH(Math.max(0, Math.round(window.innerHeight - visual.height)));
    read();
    visual.addEventListener("resize", read);
    return () => visual.removeEventListener("resize", read);
  }, [up]);
  useEffect(() => {
    const on = document.activeElement;
    if (h && on instanceof HTMLInputElement && box.current?.contains(on)) on.scrollIntoView({ block: "center" });
  }, [h, box]);
  return h;
}
