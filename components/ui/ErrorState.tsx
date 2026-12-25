"use client";

import { useCallback, useEffect, useRef, useState, type ReactNode } from "react";
import type { DemosPose } from "@/components/demos/Demos";
import { Key, KeyLink } from "@/components/press/Key";
import { ScreenHeader } from "@/components/ui/ScreenHeader";
import { StandsOn } from "@/components/ui/StandsOn";
import { problemMailto } from "@/content/settings-help";
import { triedAgain, tryOnce } from "@/lib/again";
import { noSignal } from "@/lib/load";
import { curly } from "@/lib/typeset";
import { useOnline } from "@/lib/use-online";

/** Something did not reach him, and he shows which end of it: he is holding the plug of his own headphones. */
export const UNPLUGGED: DemosPose = "unplugged";
/** Trying takes this long to look at, however fast the answer was: a key that comes straight back up was never heard. */
const TRY_MS = 400;
/** A signal that has just come back is tried before it is believed. */
const SETTLES_MS = 700;
/** What has just come up under a thumb that was pressing something else does not answer it. */
const NEW_MS = 700;

/**
 * Trying again, wherever it is done. `busy` from the press until it is over and it could be seen;
 * `twice` from when it has failed again after that, and for good. It is over when what `onRetry`
 * hands back has settled, and `trying` says so for a page whose read is in a hook. And it does it by
 * itself when the network comes back, because then there is something to try.
 */
function useAgain(what: string, onRetry: (() => unknown) | undefined, trying: boolean) {
  const [held, setHeld] = useState(false);
  const [tried, setTried] = useState(() => triedAgain(what));
  const live = useRef(true);
  const retry = useRef(onRetry);
  useEffect(() => { retry.current = onRetry; });
  useEffect(() => { live.current = true; return () => { live.current = false; }; }, []);
  const again = useCallback(async () => {
    setHeld(true);
    setTried(tryOnce(what));
    const least = new Promise((over) => window.setTimeout(over, TRY_MS));
    try { await retry.current?.(); } catch { /* said below, by still being here */ }
    await least;
    if (live.current) setHeld(false);
  }, [what]);
  const busy = held || trying;
  useEffect(() => {
    if (busy) return;
    const back = () => void again();
    window.addEventListener("online", back);
    return () => window.removeEventListener("online", back);
  }, [busy, again]);
  const [over, setOver] = useState(false);
  if (tried > 0 && !busy && !over) setOver(true);
  return { busy, twice: over, again };
}

/**
 * For a page: true from its first failure until what it was reading is here, and all the while it
 * tries again. A page that puts its dots back up at every try falls away and climbs back to say the
 * same thing.
 *
 *   const stuck = useStuck(plan.failed, plan.view.kind !== "unknown");
 *   if (stuck) return <main className={PAGE_CLASS}><ErrorState page {...stuck} … /></main>;
 */
export function useStuck(failed: boolean, here: boolean): { trying: boolean } | null {
  const [stuck, setStuck] = useState(failed);
  if (failed && !stuck) setStuck(true);
  if (!failed && here && stuck) setStuck(false);
  return stuck || failed ? { trying: !failed } : null;
}

/**
 * A page that did not load. It is the page: what did not load is its title, one line under it is
 * true of that page ("Nothing about it has changed"), and he stands on the one key, in all the room
 * there is. While it tries, the key is down with its three dots. When it has failed twice, somebody
 * to write to comes in under it. Never the raw error, and never nothing: a dead connection that
 * looks like an empty Log tells somebody who has done plenty that they have done nothing.
 *
 *   <main className={PAGE_CLASS}>
 *     <ErrorState page back={{ href: "/settings", label: "Settings" }} title="Your plan didn’t load"
 *       body="Nothing about it has changed." where="Settings, Plan" onRetry={plan.retry} {...stuck} />
 *   </main>
 *
 * `onRetry` hands back the promise of the read where it can; where the read is in a hook, `useStuck`
 * says how it is going. A part of a page is `ErrorLine`. A form says it in red under the field, and a
 * press says it on its own key, which then says "Try again". There is no other way of trying again.
 */
export function ErrorState({ title, body, onRetry, page = false, back, where, out, trying = false, children, help, className = "" }: {
  title: string;
  body?: string;
  onRetry?: () => unknown;
  /** It is the whole page, and its title is the page's. Without it, it stands under the title of a page that has one. */
  page?: boolean;
  /** One step in: where the arrow goes. */
  back?: { href: string; label: string };
  /** What the letter says it came from. Without it nobody is offered one. */
  where?: string;
  /** Quiet words under the key from the first, where there is no other way off the page. Writing to us takes their place. */
  out?: ReactNode;
  /** It is being tried now (`useStuck`). */
  trying?: boolean;
  /** What of the page still works, under the words: the two halves of the Log. */
  children?: ReactNode;
  /** The old name of `where`. */
  help?: string | null;
  className?: string;
}) {
  const { busy, twice, again } = useAgain(title, onRetry, trying);
  /* it was tried, and it is still this page */
  const [was, setWas] = useState(busy);
  const [no, setNo] = useState(0);
  if (was !== busy) { setWas(busy); if (was) setNo(no + 1); }
  const online = useOnline();
  /* with no signal the reason is known, and a page says that whatever it calls itself; for as long as it tries again once there is one, it goes on saying it */
  const [off, setOff] = useState(!online);
  useEffect(() => {
    if (!online) return setOff(true);
    const id = window.setTimeout(() => setOff(false), SETTLES_MS);
    return () => window.clearTimeout(id);
  }, [online]);
  const what = off ? /^(.+) didn’t load$/.exec(curly(title))?.[1] : undefined;
  const says = what ? noSignal(what) : { title, body };
  const from = where ?? help;
  /* after the second failure, and with a network to send it on */
  const open = twice && online;
  return (
    /* offline, this is where it is said (components/OfflineNote.tsx) */
    <div role="alert" data-stuck={page ? "page" : "part"} data-says={online ? undefined : "offline"} className={`stuck ${className}`}>
      {page
        ? <ScreenHeader title={curly(says.title)} subtitle={says.body ? curly(says.body) : undefined} back={back} />
        : <><p className="text-lead">{curly(says.title)}</p>{says.body ? <p className="mt-1 text-body text-ink-2">{curly(says.body)}</p> : null}</>}
      {children}
      {onRetry ? (
        <StandsOn pose={UNPLUGGED} no={no} open={open || !!out} says={out && !(open && from) ? out : from ? <WriteToUs from={from} open={open} /> : null}>
          <Key busy={busy} onClick={() => void again()}>Try again</Key>
        </StandsOn>
      ) : null}
    </div>
  );
}

/** Somebody to write to: under a key that has failed twice, wherever that is. */
export function WriteToUs({ from, open }: { from: string; open: boolean }) {
  const came = useRef(0);
  useEffect(() => { if (open) came.current = performance.now(); }, [open]);
  return <KeyLink tone="quiet" href={problemMailto(from)} data-error-email="" onClick={(e) => { if (e.detail && performance.now() - came.current < NEW_MS) e.preventDefault(); }}>Write to us</KeyLink>;
}

/** How the second failure of a part is said. */
const LEAVE_IT = "Still nothing. Leave it with me and look again later.";

/**
 * A part of a page that did not load, said in one line where the part would be: "Your skills
 * didn’t load. Try again". The line stays where it is while it tries, and only its last words
 * change. When it has failed twice it stops asking: it says so, and tries by itself when the network
 * comes back or they come back to the page.
 */
export function ErrorLine({ children, onRetry, trying = false, className = "" }: { children: ReactNode; onRetry: () => unknown; /** it is being tried now, where the read is in a hook */ trying?: boolean; className?: string }) {
  const words = typeof children === "string" ? curly(children) : children;
  const { busy, twice, again } = useAgain(typeof children === "string" ? children : "a part", onRetry, trying);
  useEffect(() => {
    if (!twice) return;
    const look = () => { if (document.visibilityState === "visible") void again(); };
    document.addEventListener("visibilitychange", look);
    return () => document.removeEventListener("visibilitychange", look);
  }, [twice, again]);
  return (
    <p role="alert" data-error-line="" aria-busy={busy || undefined} className={`text-body text-pretty text-ink-2 ${className}`}>
      {twice ? LEAVE_IT : <>{words}{" "}<button type="button" aria-disabled={busy || undefined} onClick={() => { if (!busy) void again(); }} className="text-link try-again" data-busy={busy ? "" : undefined}>Try again<span aria-hidden="true" className="dots"><i /><i /><i /></span></button></>}
    </p>
  );
}
