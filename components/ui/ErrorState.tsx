"use client";

import { Key } from "@/components/press/Key";
import { problemMailto } from "@/content/settings-help";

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
export function ErrorState({ title, body, onRetry, retryLabel = "Try again", busy = false, className = "" }: { title: string; body: string; onRetry?: () => void; retryLabel?: string; busy?: boolean; className?: string }) {
  return (
    <div role="alert" className={`py-5 ${className}`}>
      <p className="text-lead">{title}</p>
      <p className="mt-1 text-body text-ink-2">{body}</p>
      {onRetry ? <Key tone="plain" busy={busy} onClick={onRetry} className="mt-4">{retryLabel}</Key> : null}
    </div>
  );
}

/**
 * The same in one line, for a part of a screen that otherwise works. With `help`
 * (where the mail says it came from, content/settings-help.ts) it offers "Email
 * us" after Try again; never offline, where the cause is the phone's.
 */
export function ErrorLine({ children, onRetry, help = null, className = "" }: { children: React.ReactNode; onRetry: () => void; help?: string | null; className?: string }) {
  return (
    <p role="alert" data-error-line="" className={`text-body text-ink-2 ${className}`}>
      {children}{" "}
      <button type="button" onClick={onRetry} className="text-link">Try again</button>
      {help ? <>{" "}<a href={problemMailto(help)} data-error-email="" className="text-link ml-3">Email us</a></> : null}
    </p>
  );
}
