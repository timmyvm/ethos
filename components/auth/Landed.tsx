"use client";

import type { ReactNode } from "react";
import { Demos, type DemosPose } from "@/components/demos/Demos";
import { AuthPage, HIS } from "@/components/auth/AuthPage";
import type { Theirs } from "@/components/auth/theirs";
import { KeyLink } from "@/components/press/Key";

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

/** What each thing that did not get through looks like on him: it never reached him, or its letter is empty. */
export type Wrong = "unplugged" | "expired";

/**
 * What a link or another company answered: what happened, one line, and the key that
 * does the next thing. There is one of these and every answer is it, and he is standing on
 * its key whatever the answer was.
 *
 * The key was down while it was being found out (`Waiting`), and comes up with the answer.
 * When it went well he is holding their record up: the one recording that has their name on it
 * now, or all of them. When it did not he shows what let them down, the lead that came out or
 * the letter that is spent, and what they have made is there beside him
 * (components/auth/Made.tsx `RecordBooth`). `pose` is for an answer that is neither: it is on
 * its way, and there is one more thing to do.
 */
export function Landed({ title, line, pose, wrong, theirs, action, quiet }: { title: string; line: ReactNode; /** it went well */ pose?: DemosPose; /** it did not */ wrong?: Wrong; theirs?: Theirs | null; action: To; quiet?: To }) {
  const held = !wrong && (pose ?? "celebrate") === "celebrate";
  return (
    <AuthPage
      title={title}
      line={line}
      theirs={theirs}
      held={held}
      stands={wrong ? LET_DOWN[wrong](HIS) : <Demos pose={pose ?? "celebrate"} size={held ? "66.7%" : HIS} arrive />}
      foot={<>
        <KeyLink href={action.href} className="comes-up">{action.label}</KeyLink>
        {quiet ? <KeyLink tone="quiet" href={quiet.href}>{quiet.label}</KeyLink> : null}
      </>}
    />
  );
}

const LET_DOWN: Record<Wrong, (size: string) => ReactNode> = {
  unplugged: (size) => <Demos pose="unplugged" size={size} arrive />,
  expired: (size) => <Demos pose="letter" open size={size} arrive />,
};
