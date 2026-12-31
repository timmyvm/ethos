"use client";

import Link from "next/link";
import { useEffect, useLayoutEffect, useRef, useState, type FormEvent, type ReactNode } from "react";
import { Counting } from "@/components/auth/Inbox";
import { Key, KeyLink } from "@/components/press/Key";
import { GearIcon, PencilIcon } from "@/components/press/icons";
import { Address } from "@/components/settings/Address";
import { useKeysHeight } from "@/components/ui/Confirm";
import { Field } from "@/components/ui/Field";
import { useOverlayClose } from "@/components/ui/Overlay";
import { SheetPage } from "@/components/ui/SheetPage";
import { Skeleton } from "@/components/ui/Skeleton";
import { NAME_PAGE } from "@/lib/account-gate";
import { MAX_NAME, NAME_OFFLINE, cleanName } from "@/lib/answers";
import { createAccount } from "@/lib/auth";
import { NEXT_ONE } from "@/lib/auth-words";
import type { RepSpine } from "@/lib/client-data";
import type { EmailAsked } from "@/lib/email-asked";
import { useOnline } from "@/lib/use-online";
import { AGAIN_MS, useSecondsLeft } from "@/lib/use-seconds-left";
import { recordedSince } from "@/lib/you";

/**
 * Who am I here: their picture, their name as big as the names of the other tabs,
 * and one line under it. The name is the heading of the page, and pressing it
 * changes it. Somebody with recordings and no account has no name yet, which is what
 * it says, and what the next recording takes.
 */
export function Who({ coin, heading, children }: { coin: ReactNode; /** the page's own heading (components/ui/ScreenHeader.tsx `around`) */ heading: ReactNode; /** what is under the name */ children: ReactNode }) {
  return (
    <div className="you-who">
      {coin}
      <div className="you-named">{heading}{children}</div>
    </div>
  );
}

/** Settings, on the bar, so it is still there once the page has gone under it. It goes to another page: no lip, and it only gives a little. */
export const Gear = () => <Link href="/settings" aria-label="Settings" data-look="settings-gear" className="ico"><GearIcon /></Link>;

/** What is in the heading: the name with its pencil, a place for one, or a row of dots where one is on its way. */
export function Name({ name, known, onEdit }: { name: string | null; known: boolean; onEdit: () => void }) {
  if (!known) return <><span className="sr-only">You</span><Skeleton type="large-title" lines={[148]} /></>;
  const words = name ?? "Add your name";
  return (
    <button type="button" data-press="" data-look="you-name" onClick={onEdit} aria-haspopup="dialog" aria-label={name ? `${name}. Change your name` : words} className="you-name">
      <OneLine end={<PencilIcon />}>{words}</OneLine>
    </button>
  );
}

/**
 * A name on one line as big as a title, and all of it whatever it is. One too long for that is a step smaller on its one line;
 * then it turns onto a second line; and only then does it step down again, until its longest word fits
 * (app/look/you.css `.one-line[data-long]`). Nobody's name is cut short on their own page. Its pencil stays with its last word,
 * wherever that is. It is measured before it is seen.
 */
function OneLine({ children, end }: { children: string; /** what stands after its last word */ end: ReactNode }) {
  const el = useRef<HTMLSpanElement>(null);
  useLayoutEffect(() => {
    const it = el.current;
    if (!it) return;
    /* a size read inside a transition is the size before it, and with less motion every change is one (lib/topic-lines.ts) */
    it.style.setProperty("transition", "none", "important");
    /* there is more of it than its one line shows, or, once it may turn, one of its lines is wider than what it is in */
    const over = () => { const room = it.parentElement?.clientWidth ?? 0; return it.scrollWidth > it.clientWidth + 1 || [...it.getClientRects()].some((r) => r.width > room + 1); };
    const fit = () => {
      delete it.dataset.long;
      if (!over()) return;
      for (const step of ["fits", "", "2", "3", "4"]) { it.dataset.long = step; if (!over()) break; }
    };
    fit();
    /* the face may come in after the words */
    void document.fonts?.ready.then(fit);
    window.addEventListener("resize", fit);
    return () => window.removeEventListener("resize", fit);
  }, [children]);
  const cut = children.lastIndexOf(" ") + 1;
  return <span ref={el} className="one-line">{children.slice(0, cut)}<span className="you-name-end">{children.slice(cut)}{end}</span></span>;
}

/** Under their name, and only to be read: how much they have said here, and since when (lib/you.ts). Dots until it is known, and where it could not be read. */
export function Since({ spine }: { spine: readonly RepSpine[] | null }) {
  if (!spine) return <p className="you-line" aria-hidden="true"><Skeleton type="text-caption" lines={[196]} /></p>;
  return <p className="you-line" data-look="you-since">{recordedSince(spine)}</p>;
}

/* ---------------------------------------------------------- somebody with no account */

/** What is under "No name yet": what the page behind the key says too (lib/auth-words.ts), or, once they have given an email, that there is a letter to open, and to whom it went. */
export function Unsigned({ asked, wrong }: { asked: EmailAsked | null; /** the letter did not go again, and why */ wrong: string | null }) {
  if (wrong) return <p className="you-line" role="alert" data-wrong="">{wrong}</p>;
  if (!asked) return <p className="you-line text-balance">{NEXT_ONE}</p>;
  return <p className="you-line">{asked.email ? <>Open the link I sent to <Address strong>{asked.email}</Address></> : "Open the link in your email"}</p>;
}

/** One key: the first run's own page for a name (app/welcome/name), or, once a letter is on its way, that letter again, down for the minute the auth server makes everybody wait. */
export function KeepIt({ asked, onWrong }: { asked: EmailAsked | null; onWrong: (why: string | null) => void }) {
  const [from, setFrom] = useState(asked?.at ?? 0);
  const [busy, setBusy] = useState(false);
  const [went, setWent] = useState(false);
  const left = useSecondsLeft(from + AGAIN_MS);
  const online = useOnline();
  useEffect(() => { if (asked) setFrom((was) => Math.max(was, asked.at)); }, [asked]);
  if (!asked) return <KeyLink href={`${NAME_PAGE}?next=/you`} className="mt-5">Create an account</KeyLink>;
  /* no address of it on this phone, so there is nowhere to send one from here */
  if (!asked.email) return <KeyLink tone="plain" href="/signup?next=/you" className="mt-5">Send it again</KeyLink>;
  const again = async () => {
    setBusy(true);
    onWrong(null);
    const r = await createAccount(asked.email, "", "/you").catch(() => null);
    setBusy(false);
    if (!r?.ok) return onWrong(r?.error ?? "That didn’t go through. Try again.");
    setFrom(Date.now());
    setWent(true);
  };
  return (
    <>
      <Key tone="plain" className="mt-5" busy={busy} disabled={left > 0 || (!online && !busy)} wants={online ? undefined : "You’re offline"} onClick={() => void again()}><Counting left={left}>Send it again</Counting></Key>
      <p role="status" className="sr-only">{went ? "Another one is on its way" : ""}</p>
    </>
  );
}

/* ----------------------------------------------------------------- the name */

/** Their name, on a sheet with one field. It is saved with a key, and one that does not save says so under what they typed. */
export function NameSheet({ name, onSave, onClose }: { name: string | null; onSave: (typed: string) => Promise<boolean>; onClose: () => void }) {
  const [draft, setDraft] = useState(name ?? "");
  const [busy, setBusy] = useState(false);
  const [wrong, setWrong] = useState(false);
  const box = useRef<HTMLFormElement>(null);
  const keys = useKeysHeight(box);
  const same = cleanName(draft) === (name ?? null);
  /* It says so before it is pressed, and the key comes up by itself with the connection. */
  const online = useOnline();
  /** true when it is kept and the sheet can go */
  const save = async () => {
    setBusy(true);
    setWrong(false);
    const ok = await onSave(draft).catch(() => false);
    setBusy(false);
    setWrong(!ok);
    return ok;
  };
  return (
    <SheetPage id="name" label="Your name" title="Your name" look="name-sheet" onClose={onClose} foot={<><Save busy={busy} disabled={same || (!online && !busy)} wants={!online ? "You’re offline" : draft.trim() ? "Change it first" : "Write your name"} onSave={save} onClose={onClose} />{keys ? <div aria-hidden="true" style={{ height: keys }} /> : null}</>}>
      <Typed box={box} ready={!same && !busy && online} onSave={save} onClose={onClose}>
        <Field
          id="you-name"
          name="displayName"
          label="Your name"
          named
          help={online || busy ? "What I call you." : NAME_OFFLINE}
          error={wrong && online ? "That didn’t save. Try again." : undefined}
          autoFocus
          autoComplete="nickname"
          autoCapitalize="words"
          autoCorrect="off"
          enterKeyHint="done"
          spellCheck={false}
          maxLength={MAX_NAME}
          value={draft}
          onChange={(e) => { setDraft(e.target.value); setWrong(false); }}
        />
      </Typed>
    </SheetPage>
  );
}

/* Both are inside the sheet, so what closes it is its own way out. */
function Typed({ box, ready, onSave, onClose, children }: { box: React.RefObject<HTMLFormElement | null>; ready: boolean; onSave: () => Promise<boolean>; onClose: () => void; children: ReactNode }) {
  const close = useOverlayClose(onClose);
  const send = (e: FormEvent) => { e.preventDefault(); if (ready) void onSave().then((ok) => { if (ok) close(); }); };
  return <form ref={box} noValidate onSubmit={send} className="mt-2">{children}</form>;
}
function Save({ busy, disabled, wants, onSave, onClose }: { busy: boolean; disabled: boolean; wants: string; onSave: () => Promise<boolean>; onClose: () => void }) {
  const close = useOverlayClose(onClose);
  return <Key busy={busy} disabled={disabled} wants={wants} onClick={() => void onSave().then((ok) => { if (ok) close(); })}>Save</Key>;
}
