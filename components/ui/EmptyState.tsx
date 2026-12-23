import type { ReactNode } from "react";

/**
 * A screen before it has anything on it, which is every screen on day one.
 *
 *  - it says what the space is FOR, not that it is empty
 *  - Demos is here, because an empty screen is a moment
 *  - it offers exactly one thing to do
 *
 * It stands on the ground with no box round it: words at the left, him under
 * them, the key at the foot of it.
 */
export function EmptyState({ art, title, body, action, className = "" }: { art?: ReactNode; title: string; body: string; action?: ReactNode; className?: string }) {
  return (
    <div className={`py-6 ${className}`}>
      <p className="text-title">{title}</p>
      <p className="mt-2 max-w-[34ch] text-read text-ink-2">{body}</p>
      {art ? <div className="mt-6 flex justify-center">{art}</div> : null}
      {action ? <div className="mt-6">{action}</div> : null}
    </div>
  );
}
