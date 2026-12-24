"use client";

import { useEffect, useState, type ReactNode } from "react";
import { AuthPage, HIS } from "@/components/auth/AuthPage";
import { Demos } from "@/components/demos/Demos";
import { Key, KeyLink } from "@/components/press/Key";
import { Notice } from "@/components/press/Notice";
import { Stand } from "@/components/press/Stand";
import type { AuthResult } from "@/lib/auth";
import { LINK_LASTS } from "@/lib/auth-words";
import { curly } from "@/lib/typeset";
import { AGAIN_MS, useSecondsLeft } from "@/lib/use-seconds-left";

interface To { href: string; label: string }

/**
 * A letter is on its way. The next thing happens in their inbox and not here, so
 * the page shows them what to look for: who it is from and what it is called, as
 * it will arrive. Then the one thing there is to do meanwhile, with Demos on it.
 *
 * Under it, for a letter that never came, the letter again: down for the minute the
 * auth server makes everybody wait, and it says how much of it is left. It is this
 * page's own minute, from when the first one was asked for, and the same whoever it
 * was for. On a forgotten password, a server that says "too soon" is telling whoever
 * asks that the address has an account.
 */
export function Inbox({ subject, children, note, asked, onAgain, went, action, quiet, onBack }: {
  /** what the letter is called (lib/auth-words.ts LETTER) */
  subject: string;
  children: ReactNode;
  /** the post is slow today */
  note?: string | null;
  /** when the last one was asked for (ms) */
  asked: number;
  /** sends it again: what it came to, or null when this page is on its way to another */
  onAgain: () => Promise<AuthResult | null>;
  /** what is said once it has (lib/auth-words.ts WENT_AGAIN) */
  went: string;
  /** null: there is nothing to do on this page */
  action: To | null;
  quiet?: To;
  onBack: () => void;
}) {
  const [from, setFrom] = useState(asked);
  const [times, setTimes] = useState(0);
  const [busy, setBusy] = useState(false);
  const [said, setSaid] = useState<{ line: string; wrong: boolean } | null>(null);
  const left = useSecondsLeft(from + AGAIN_MS);
  useEffect(() => setFrom(asked), [asked]);
  async function again() {
    setBusy(true);
    const r = await onAgain();
    if (!r) return;
    setBusy(false);
    if (!r.ok) return setSaid({ line: r.error ?? "That didn’t go through. Try again.", wrong: true });
    setFrom(Date.now());
    setTimes((n) => n + 1);
    setSaid({ line: r.note ?? went, wrong: false });
  }
  return (
    <AuthPage
      title="Check your inbox"
      line={children}
      onBack={onBack}
      him={action ? <Demos pose="speak" size={HIS} arrive /> : undefined}
      foot={<>
        {action ? <KeyLink href={action.href}>{action.label}</KeyLink> : null}
        <Key tone={action ? "quiet" : "plain"} disabled={left > 0} busy={busy} onClick={() => void again()}><Counting left={left}>Send it again</Counting></Key>
        {quiet ? <KeyLink tone="quiet" href={quiet.href}>{quiet.label}</KeyLink> : null}
      </>}
    >
      {/* it drops in once more for each one that goes */}
      <Notice key={times} title="Ethos" body={subject} className="arrives mt-5 flex-none" />
      <p role={said?.wrong ? "alert" : "status"} className={`mt-3 flex-none text-caption text-balance ${said?.wrong ? "text-bad-ink" : "text-ink-2"}`}>{curly(said?.line ?? note ?? LINK_LASTS)}</p>
      {action ? null : <Stand pose="speak" />}
    </AuthPage>
  );
}

/** What a key says while it waits for a minute to be over, and how much of it is left. Aloud it is only what it does: nobody is read a clock. */
export const Counting = ({ left, children }: { left: number; children: string }) => <span>{children}{left > 0 ? <span aria-hidden="true" className="figures-fixed"> in {left}{"\u00a0"}s</span> : null}</span>;
