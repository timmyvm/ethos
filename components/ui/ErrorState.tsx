"use client";

import { Key, KeyLink } from "@/components/press/Key";
import { problemMailto } from "@/content/settings-help";
import { curly } from "@/lib/typeset";

/**
 * The only way a failure reaches anybody.
 *
 * It is said where it happened, in the place of what it stopped, on the same
 * ground as everything else: no red slab, no box. Name what did not load, say
 * what it means for their recordings, always offer the retry. Never the raw
 * error: `Failed to fetch` is the network's words, not ours. And never nothing:
 * a dead connection that looks like an empty log tells somebody who has done
 * plenty that they have done nothing.
 *
 * The retry is a second key, not the orange one: a failure is not what this
 * screen wants you to do.
 */
export function ErrorState({ title, body, onRetry, help = null, className = "" }: { title: string; body: string; onRetry?: () => void; /** where the mail says it came from: with it, "Email us" stands under the key. Never offline, where the cause is the phone's. */ help?: string | null; className?: string }) {
  return (
    <div role="alert" className={`py-5 ${className}`}>
      <p className="text-lead">{curly(title)}</p>
      <p className="mt-1 text-body text-ink-2">{curly(body)}</p>
      {onRetry ? <Key tone="plain" onClick={onRetry} className="mt-4">Try again</Key> : null}
      {help ? <KeyLink tone="quiet" href={problemMailto(help)} data-error-email="" className="mt-2">Email us</KeyLink> : null}
    </div>
  );
}

/**
 * The same in one line, for a part of a screen that otherwise works.
 */
export function ErrorLine({ children, onRetry, className = "" }: { children: React.ReactNode; onRetry: () => void; className?: string }) {
  return (
    <p role="alert" data-error-line="" className={`text-body text-ink-2 ${className}`}>
      {typeof children === "string" ? curly(children) : children}{" "}
      <button type="button" onClick={onRetry} className="text-link">Try again</button>
    </p>
  );
}
