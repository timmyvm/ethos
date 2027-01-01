"use client";

import { useEffect, useRef, useState, type ReactNode } from "react";
import { AuthPage, HIS } from "@/components/auth/AuthPage";
import type { Theirs } from "@/components/auth/theirs";
import { Sentences } from "@/components/auth/Sentences";
import { Demos } from "@/components/demos/Demos";
import { Key, KeyLink } from "@/components/press/Key";
import { Address } from "@/components/settings/Address";
import type { AuthResult } from "@/lib/auth";
import { LINK_LASTS } from "@/lib/auth-words";
import { theirMail } from "@/lib/their-mail";
import { onSeenAgain } from "@/lib/seen-again";
import { curly } from "@/lib/typeset";
import { useNativeApp } from "@/lib/use-native";
import { AGAIN_MS, useSecondsLeft } from "@/lib/use-seconds-left";

interface To { href: string; label: string }

/** How long the words under the key say that there is no signal, before they are what they were. */
const NO_SIGNAL_MS = 2000;

/**
 * A letter is on its way. The next thing happens in their inbox and not here, so the key
 * opens their inbox, where its address says whose that is (lib/their-mail.ts), and he is
 * standing on it with the letter in his paws. For any other address there is nothing here
 * that is the next thing to do, so there is no orange key.
 *
 * Under the key, for a letter that never came, the letter again: down for the minute the
 * auth server makes everybody wait, and it says how much of it is left. It is this page's
 * own minute, from when the first one was asked for, and the same whoever it was for. On a
 * forgotten password, a server that says "too soon" is telling whoever asks that the
 * address has an account.
 */
export function Inbox({ to, theirs, onFix, said = "", children, note, asked, onAgain, went, onward, thenSignIn = false, inside = false, onBack }: {
  /** the address it went to */
  to: string;
  /** what a guest has made here, and the letter is about: it is in sight for as long as they wait */
  theirs?: Theirs | null;
  /** back to the field it was typed in */
  onFix: () => void;
  /** what is so about that address, said straight after it, where it is not only that a letter went to it */
  said?: string;
  /** what to do with it */
  children: ReactNode;
  /** the post is slow today */
  note?: string | null;
  /** when the last one was asked for (ms) */
  asked: number;
  /** sends it again: what it came to, or null when this page is on its way to another */
  onAgain: () => Promise<AuthResult | null>;
  /** what is said once it has (lib/auth-words.ts WENT_AGAIN) */
  went: string;
  /** where there is to go meanwhile */
  onward: To;
  /** once its link is open, what is left to do is here: `onward` is that, and it is the orange key once they have been away and are back */
  thenSignIn?: boolean;
  /** another app's browser: their mail would open in here, where they are signed in to nothing, and its link opens in the browser they carry on in */
  inside?: boolean;
  onBack: () => void;
}) {
  const [from, setFrom] = useState(asked);
  const [times, setTimes] = useState(0);
  const [busy, setBusy] = useState(false);
  const [answer, setAnswer] = useState<{ line: string; wrong: boolean } | null>(null);
  const [offline, setOffline] = useState(false);
  const [beenAway, setBeenAway] = useState(false);
  const app = useNativeApp();
  const left = useSecondsLeft(from + AGAIN_MS);
  const timer = useRef(0);
  useEffect(() => setFrom(asked), [asked]);
  useEffect(() => onSeenAgain(() => setBeenAway(true)), []);
  useEffect(() => () => window.clearTimeout(timer.current), []);
  async function again() {
    if (navigator.onLine === false) {
      setOffline(true);
      window.clearTimeout(timer.current);
      timer.current = window.setTimeout(() => setOffline(false), NO_SIGNAL_MS);
      return;
    }
    setBusy(true);
    const r = await onAgain();
    if (!r) return;
    setBusy(false);
    if (!r.ok) return setAnswer({ line: r.error ?? "That didn’t go through. Try again.", wrong: true });
    setFrom(Date.now());
    setTimes((n) => n + 1);
    setAnswer({ line: r.note ?? went, wrong: false });
  }
  const mail = inside ? null : theirMail(to, app);
  const now = thenSignIn && beenAway && !inside;
  const words = answer?.line ?? note ?? LINK_LASTS;
  return (
    <AuthPage
      title="Check your inbox"
      line={<>
        <span className="block">{said ? null : "A link is on its way to "}<Address strong then={said ? undefined : "."}>{to}</Address>{said ? ` ${said}` : null}{" "}<button type="button" className="text-link" onClick={onFix}>Change it</button></span>
        <span className="mt-2 block"><Sentences>{children}</Sentences></span>
        <span role={answer?.wrong ? "alert" : "status"} className={`mt-2 block text-caption ${answer?.wrong ? "text-bad-ink" : ""}`}><Sentences>{curly(words)}</Sentences></span>
      </>}
      onBack={onBack}
      theirs={theirs}
      /* he drops in once more, with the new one, for each that goes */
      stands={<Demos key={times} pose="letter" size={HIS} arrive />}
      foot={<>
        {mail && !now
          ? <KeyLink key="mail" href={mail.href} target="_blank" rel="noopener" data-outside="">{mail.label}</KeyLink>
          : <KeyLink key="onward" href={onward.href} tone={now ? "go" : "plain"}>{onward.label}</KeyLink>}
        <Key tone="quiet" danger={offline} disabled={left > 0 && !offline} busy={busy} onClick={() => void again()}>{offline ? "You’re offline" : <Counting left={left}>Send it again</Counting>}</Key>
      </>}
    />
  );
}

/** What a key says while it waits for a minute to be over, and how much of it is left. Aloud it is only what it does: nobody is read a clock. */
export const Counting = ({ left, children }: { left: number; children: string }) => <span>{children}{left > 0 ? <span aria-hidden="true" className="figures-fixed"> in {Math.floor(left / 60)}:{String(left % 60).padStart(2, "0")}</span> : null}</span>;
