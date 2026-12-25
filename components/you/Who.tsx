"use client";

import Link from "next/link";
import { useEffect, useLayoutEffect, useRef, useState, type FormEvent, type ReactNode } from "react";
import { Counting } from "@/components/auth/Inbox";
import { Key, KeyLink } from "@/components/press/Key";
import { GearIcon, PencilIcon } from "@/components/press/icons";
import { still } from "@/components/press/still";
import { RollNumber } from "@/components/premium/RollNumber";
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
import type { XpRead } from "@/lib/client-data";
import type { EmailAsked } from "@/lib/email-asked";
import { haptic } from "@/lib/haptics";
import { claimLevel, owedLevelFrom } from "@/lib/owed-once";
import { playSound } from "@/lib/sound";
import { useOnline } from "@/lib/use-online";
import { AGAIN_MS, useSecondsLeft } from "@/lib/use-seconds-left";
import { xpStanding } from "@/lib/xp";
import type { Told } from "./useYou";

/**
 * Who am I here: their picture, their name as big as the names of the other tabs,
 * and one line under it. The name is the heading of the page, and pressing it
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

/** What is in the heading: the name with its pencil, a place for one, or a row of dots where one is on its way. */
export function Name({ name, known, onEdit }: { name: string | null; known: boolean; onEdit: () => void }) {
  if (!known) return <><span className="sr-only">You</span><Skeleton type="large-title" lines={[148]} /></>;
  const words = name ?? "Add your name";
  return (
    <button type="button" data-press="" data-look="you-name" onClick={onEdit} aria-haspopup="dialog" aria-label={name ? `${name}. Change your name` : words} className="you-name">
      <OneLine>{words}</OneLine><PencilIcon />
    </button>
  );
}

/** A name on one line whatever it is: as big as a title, a step smaller where that does not fit, and two dots short of the end where nothing would. It is measured before it is seen. */
function OneLine({ children }: { children: string }) {
  const el = useRef<HTMLSpanElement>(null);
  useLayoutEffect(() => {
    const it = el.current;
    if (!it) return;
    const fit = () => { delete it.dataset.long; if (it.scrollWidth > it.clientWidth + 1) it.dataset.long = ""; };
    fit();
    /* the face may come in after the words */
    void document.fonts?.ready.then(fit);
    window.addEventListener("resize", fit);
    return () => window.removeEventListener("resize", fit);
  }, [children]);
  return <span ref={el} className="one-line">{children}</span>;
}

/** They see the page they came to first. */
const SETTLE_MS = 600;
/**
 * The level and what the next one takes, and the only place either is said. One reached
 * since this phone last showed them one rolls over to it here, once, when nothing is over
 * the page (lib/owed-once.ts): an account's first look is only written down, because
 * whatever level that is, it was not reached just now.
 */
export function Level({ xp, free }: { xp: Told<XpRead>; /** nothing is up over the page, and this is somebody's own */ free: boolean }) {
  const total = xp && xp !== "failed" ? xp.total : null;
  const now = total === null ? null : xpStanding(total);
  const level = now?.level ?? null;
  /** the one they last saw, until it has rolled on */
  const [was, setWas] = useState<number | null>(null);
  /** and it did, on this page: it is gold for as long as they are here */
  const [won, setWon] = useState(false);
  useLayoutEffect(() => { if (level !== null && free && !still()) setWas(owedLevelFrom(level)); }, [level, free]);
  useEffect(() => {
    if (level === null || !free || owedLevelFrom(level) === null) return;
    const id = window.setTimeout(() => {
      setWas(null);
      if (!claimLevel(level)) return;
      setWon(true);
      playSound("ding");
      haptic("ding");
    }, SETTLE_MS);
    return () => window.clearTimeout(id);
  }, [level, free]);
  if (!now) return <p className="you-line" aria-hidden="true"><Skeleton type="text-caption" lines={[172]} /></p>;
  /* as it stood the moment before: nothing to go */
  const at = was === null ? now : { level: was, toNext: 0, next: was + 1 };
  const n = (value: number) => <RollNumber text={value.toLocaleString("en-AU")} value={value} />;
  return <p className="you-line" data-look="you-level"><span data-won={won ? "" : undefined}>Level {n(at.level)}</span>, <span className="inline-block">{n(at.toNext)} XP to level {n(at.next)}</span></p>;
}

/* ---------------------------------------------------------- somebody with no account */

/** What is under "Put your name on it": the one sentence there is about it anywhere (lib/auth-words.ts), or, once they have given an email, that there is a letter to open, and to whom it went. */
export function Unsigned({ asked, wrong }: { asked: EmailAsked | null; /** the letter did not go again, and why */ wrong: string | null }) {
  if (wrong) return <p className="you-line" role="alert" data-wrong="">{wrong}</p>;
  if (!asked) return <p className="you-line text-balance">{NEXT_ONE}</p>;
  return <p className="you-line">{asked.email ? <>Open the link we sent to <Address strong>{asked.email}</Address></> : "Open the link in your email"}</p>;
}

/** One key: the first run's own page for a name (app/welcome/name), or, once a letter is on its way, that letter again, down for the minute the auth server makes everybody wait. */
export function KeepIt({ asked, onWrong }: { asked: EmailAsked | null; onWrong: (why: string | null) => void }) {
  const [from, setFrom] = useState(asked?.at ?? 0);
  const [busy, setBusy] = useState(false);
  const [went, setWent] = useState(false);
  const left = useSecondsLeft(from + AGAIN_MS);
  const online = useOnline();
  useEffect(() => { if (asked) setFrom((was) => Math.max(was, asked.at)); }, [asked]);
  if (!asked) return <KeyLink href={`${NAME_PAGE}?next=/you`} className="mt-5">Keep it</KeyLink>;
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
function Save({ busy, disabled, wants, onSave, onClose }: { busy: boolean; disabled: boolean; wants: string; onSave: () => Promise<boolean>; onClose: () => void }) {
  const close = useOverlayClose(onClose);
  return <Key busy={busy} disabled={disabled} wants={wants} onClick={() => void onSave().then((ok) => { if (ok) close(); })}>Save</Key>;
}
