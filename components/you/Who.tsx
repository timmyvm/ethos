"use client";

import Link from "next/link";
import { useEffect, useRef, useState, type CSSProperties, type FormEvent, type ReactNode } from "react";
import { Key, KeyLink } from "@/components/press/Key";
import { GearIcon, PencilIcon } from "@/components/press/icons";
import { useKeysHeight } from "@/components/ui/Confirm";
import { ErrorLine } from "@/components/ui/ErrorState";
import { Field } from "@/components/ui/Field";
import { useOverlayClose } from "@/components/ui/Overlay";
import { SheetPage } from "@/components/ui/SheetPage";
import { Skeleton } from "@/components/ui/Skeleton";
import { NAME_PAGE } from "@/lib/account-gate";
import { MAX_NAME, NAME_OFFLINE, cleanName } from "@/lib/answers";
import type { XpRead } from "@/lib/client-data";
import { guestWords } from "@/lib/home";
import { isNativeApp } from "@/lib/native";
import { useOnline } from "@/lib/use-online";
import { levelLine, xpStanding } from "@/lib/xp";
import { LevelLine } from "./LevelUp";
import type { Told } from "./useYou";

/**
 * Who am I here: their picture, their name as big as the names of the other tabs,
 * and one quiet line under it. The name is the heading of the page, and pressing it
 * changes it. Somebody with recordings and no account has a name to put on them
 * where a name would be.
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

/** As long as it is, so a long one steps down and never runs into two dots. */
export const nameStyle = (words: string) => ({ "--n": words.length }) as CSSProperties;

/** What is in the heading: the name with its pencil, a place for one, or only the page's own name where nobody could say. */
export function Name({ name, known, failed, onEdit }: { name: string | null; known: boolean; failed: boolean; onEdit: () => void }) {
  if (!known) return failed ? <>You</> : <><span className="sr-only">You</span><Skeleton className="you-name-bone" /></>;
  const words = name ?? "Add your name";
  return (
    <button type="button" data-press="" data-look="you-name" onClick={onEdit} aria-haspopup="dialog" aria-label={name ? `${name}. Change your name` : words} className="you-name" style={nameStyle(words)}>
      <span>{words}</span>{" "}<PencilIcon />
    </button>
  );
}

/** The level and what the next one takes, and the way there as the line. Reaching one is a sheet of its own (./LevelUp.tsx). */
export function Level({ xp, said, onRetry }: { xp: Told<XpRead>; /** the page has already said that nothing came */ said: boolean; onRetry: () => void }) {
  if (xp === "failed") return said ? <p className="you-line" /> : <ErrorLine className="you-line" onRetry={onRetry}>Your level didn’t load.</ErrorLine>;
  return (
    <>
      {xp ? <p className="you-line" data-look="you-level">Level {xpStanding(xp.total).level}, <span className="inline-block">{levelLine(xp.total)}</span></p> : <p className="you-line" aria-hidden="true"><Skeleton className="h-4 w-44" /></p>}
      <LevelLine total={xp?.total ?? null} />
    </>
  );
}

/** Somebody with recordings and no account: whose they are is the one thing to settle here, on the first run's own page for it (app/welcome/name), or, once they have given an email, on the page about its letter, which can send another. */
export function NobodysYet({ recordings, asked }: { recordings: number; /** they have given an email, and its letter is on its way */ asked: boolean }) {
  return <KeyLink tone={asked ? "plain" : undefined} href={`${asked ? "/signup" : NAME_PAGE}?next=/you`} className="mt-5">{keepThem(recordings)}</KeyLink>;
}
const keepThem = (recordings: number) => `Keep ${recordings === 1 ? "it" : "them"}`;
/** "3 recordings, only on this phone": where they are, as Today says it. Once they have given an email what is left to do is in it, and that is the line. */
export const onlyHere = (recordings: number, asked: boolean) => (asked ? `Open the link in your email to ${keepThem(recordings).toLowerCase()}` : guestWords(recordings, isNativeApp() ? "on this phone" : "in this browser").title);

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
    <SheetPage id="name" label="Your name" title="Your name" look="name-sheet" onClose={onClose} foot={<><Save busy={busy} disabled={same || (!online && !busy)} onSave={save} onClose={onClose} />{keys ? <div aria-hidden="true" style={{ height: keys }} /> : null}</>}>
      <Typed box={box} ready={!same && !busy && online} onSave={save} onClose={onClose}>
        <Field
          id="you-name"
          name="displayName"
          label="Your name"
          named
          help={online || busy ? "What Demos calls you." : NAME_OFFLINE}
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
function Save({ busy, disabled, onSave, onClose }: { busy: boolean; disabled: boolean; onSave: () => Promise<boolean>; onClose: () => void }) {
  const close = useOverlayClose(onClose);
  return <Key busy={busy} disabled={disabled} onClick={() => void onSave().then((ok) => { if (ok) close(); })}>Save</Key>;
}
