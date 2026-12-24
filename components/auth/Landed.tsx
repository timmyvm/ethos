"use client";

import type { ReactNode } from "react";
import { Demos, type DemosPose } from "@/components/demos/Demos";
import { AuthPage, HIS } from "@/components/auth/AuthPage";
import { HeldUp, Signed, type Theirs } from "@/components/auth/Made";
import { SoFar } from "@/components/auth/Waiting";
import { KeyLink } from "@/components/press/Key";
import { Notice } from "@/components/press/Notice";

interface To { href: string; label: string }

/**
 * The keys of a page a letter opened. One the iPhone app sent opens in Safari, where they
 * are signed in now and were not going (lib/auth.ts `backToApp`), so its key is the app
 * itself, and carrying on here is the quiet one, for a phone that no longer has it.
 */
export function waysOn(outside: { app: string | null } | null, onward: To): { action: To; quiet?: To } {
  if (!outside) return { action: onward };
  const here = { href: onward.href, label: "Carry on here" };
  return outside.app ? { action: { href: outside.app, label: "Open the app" }, quiet: here } : { action: here };
}

/**
 * What a link or another company answered: what happened, one line, and the key that
 * does the next thing. There is one of these and every answer is it.
 *
 * The key was down while it was being found out (`Waiting`), and comes up with the
 * answer. Demos is on it when it went well; and if what went well is that somebody's
 * recording has their name on it now, he is holding it up. When it did not he is not
 * here. Their recording is, if they have made one, because whether that is safe is the
 * only question they have. With nothing to be anxious about it is what let them down:
 * the letter they opened, spent, or the line, stopped where the other company did.
 */
export function Landed({ title, line, pose, theirs, letter, so = 0, action, quiet }: { title: string; line: ReactNode; /** none: it did not go well */ pose?: DemosPose; theirs?: Theirs | null; /** the letter whose link is dead (lib/auth-words.ts LETTER) */ letter?: string; /** how much of it had been done, of the line's forty eight */ so?: number; action: To; quiet?: To }) {
  return (
    <AuthPage
      title={title}
      line={line}
      him={!pose ? undefined : theirs ? <HeldUp theirs={theirs} /> : <Demos pose={pose} size={HIS} arrive />}
      foot={<>
        <KeyLink href={action.href} className="comes-up">{action.label}</KeyLink>
        {quiet ? <KeyLink tone="quiet" href={quiet.href}>{quiet.label}</KeyLink> : null}
      </>}
    >
      {pose ? null : theirs ? <Signed theirs={theirs} /> : letter ? <div className="flex flex-1 flex-col justify-center"><Notice title="Ethos" body={letter} when="expired" className="spent" /></div> : <SoFar to={so} />}
    </AuthPage>
  );
}
