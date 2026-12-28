"use client";

import { useEffect, useRef, useState, type ReactNode } from "react";
import { Key } from "@/components/press/Key";
import { useSecondTap } from "@/components/press/second-tap";
import { useOverlayClose } from "@/components/ui/Overlay";
import { SheetPage } from "@/components/ui/SheetPage";
import { useKeyboardUp } from "@/lib/keyboard-up";

/** Under the ones that cannot be taken back: one recording can be (components/result/JustDeleted.tsx), so nobody is left to think that the rest can. */
export const NO_UNDO = "There’s no undo.";

export interface ConfirmProps {
  /** The question, with the thing in it: "Delete this recording?", "Sign out everywhere?" */
  title: string;
  /** What there is to know, in one line or two, where it is not a matter of something going and something staying. */
  line?: ReactNode;
  /** What stops being there, and what does not. Where there is only one of them it is a `line`. */
  goes?: ReactNode;
  stays?: ReactNode;
  /** The deed in its own words: "Delete it", "Sign out everywhere", "Stop". */
  action: string;
  /** The way back, in the quiet words under it: how things are now. */
  keep?: string;
  /** Red cannot be undone. Orange can. */
  tone?: "bad" | "go";
  /** false: there is something to do first, and the key is down until it is done */
  ready?: boolean;
  /** and says what that is: "Type DELETE" */
  wants?: string;
  /**
   * It was pressed. The key goes down with its three dots until this answers:
   *   null       it is done, and the sheet leaves
   *   a line     it did not work, and why: it is said in red over the key, which comes back up
   *   nothing    the page itself is on its way out: the key stays down
   */
  onYes: () => Promise<string | null | void>;
  onClose: () => void;
  /** between what it says and the keys: something to type */
  children?: ReactNode;
  look?: string;
  /** The old way of saying that it cannot be undone. The red key says it now. */
  final?: string;
}

/**
 * "Are you sure", once, for the whole app.
 *
 * The title is the question with the thing in it. The key does the deed, in its own words, and is red
 * if it cannot be undone and orange if it can; the quiet words under it leave things as they are. So
 * a thumb that has learnt one of these has learnt all of them. Under the title are two lines at the
 * most, or two rows that say what goes and what stays.
 *
 *   <Confirm title="Delete all 22 recordings?" goes="Your record, stars and days in a row."
 *     stays="Your account, coins and saved phrases." action="Delete them" keep="Keep them"
 *     onYes={wipe} onClose={…} />
 *
 * It opens with nothing pressed for them: no key has the focus, and one stray Enter does nothing. No
 * cross, no picture, no bounce, and nobody asking them to stay. What it is opened from is a `RedRow`,
 * where it deletes something.
 */
export function Confirm({ title, line, goes, stays, action, keep = "Keep it", tone = "bad", ready = true, wants, onYes, onClose, children, look = "confirm", final }: ConfirmProps) {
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
      foot={<><Keys action={action} keep={tight ? null : keep} tone={tone} busy={busy} ready={ready} wants={wants} onYes={yes} onClose={onClose} />{keys ? <div aria-hidden="true" style={{ height: keys }} /> : null}</>}
    >
      <div ref={said}>
        {line ? <p className="text-body text-pretty text-ink-2">{line}</p> : null}
        <GoesAndStays goes={goes} stays={stays} />
        {final ? <p className="mt-4 text-row">{final}</p> : null}
        {children}
        {wrong ? <p role="alert" className="mt-4 text-row text-pretty text-bad-ink">{wrong}</p> : null}
      </div>
    </SheetPage>
  );
}

/** What goes and what stays, for a sheet that asks on a page of its own (your plan). */
export function GoesAndStays({ goes, stays }: { goes?: ReactNode; stays?: ReactNode }) {
  if (!goes && !stays) return null;
  return (
    <dl className="goes-stays">
      {goes ? <><dt>Goes</dt><dd>{goes}</dd></> : null}
      {stays ? <><dt>Stays</dt><dd>{stays}</dd></> : null}
    </dl>
  );
}

/**
 * The only thing in the app that deletes: a row, the last one of its page, 56 tall, its words red and
 * nothing at its right end. It opens the question, and there is one of these for each thing that can
 * go and no other door to it.
 *
 *   <RedRow ask={{ title: "Delete this recording?", line: "Its sound, its words and its number.", action: "Delete it", onYes: remove }}>
 *     Delete this recording
 *   </RedRow>
 *
 * Where the question is a page of the sheet it stands in, `onPress` turns to it and `ask` is left out.
 */
export function RedRow({ children, ask, onPress, busy = false, look }: { children: ReactNode; ask?: Omit<ConfirmProps, "onClose">; onPress?: () => void; /** something has to be read before it can be asked */ busy?: boolean; look?: string }) {
  const [asking, setAsking] = useState(false);
  const second = useSecondTap();
  return (
    <>
      <button type="button" className="go-row" data-danger="" data-look={look} aria-busy={busy || undefined} aria-haspopup={ask ? "dialog" : undefined} onClick={(e) => { if (busy || second(e)) return; onPress?.(); if (ask) setAsking(true); }}>
        <span className="min-w-0 flex-1">{children}</span>
        {busy ? <span className="dots" aria-hidden="true"><i /><i /><i /></span> : null}
      </button>
      {asking && ask ? <Confirm {...ask} onClose={() => setAsking(false)} /> : null}
    </>
  );
}

/** What a title, a field and two keys need between them. */
const SHORT = 420;

/** Inside the sheet, so both ways out play its own way out. */
function Keys({ action, keep, tone, busy, ready, wants, onYes, onClose }: { action: string; keep: string | null; tone: "bad" | "go"; busy: boolean; ready: boolean; wants?: string; onYes: () => Promise<boolean>; onClose: () => void }) {
  const close = useOverlayClose(onClose);
  return (
    <>
      <Key tone={tone} busy={busy} disabled={!ready} wants={wants} onClick={() => void onYes().then((over) => { if (over) close(); })}>{action}</Key>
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
