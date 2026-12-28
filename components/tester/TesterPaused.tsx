"use client";

import { KeyLink } from "@/components/press/Key";
import { TesterChip } from "@/components/tester/TesterChip";
import { PAUSED_COPY } from "@/content/tester";

/**
 * Where a tester's questions would be, for a tester on an older consent
 * (lib/tester.ts pausedTester, review D1): nothing is asked or kept until they
 * agree to the one this app shows, and the ask on the way in comes once a device,
 * so one reflex tap past it otherwise left a tester answering nothing for the rest
 * of the test with no sign of it. Never the orange key: the screen's one is its
 * own. Agreeing comes back to `back` (lib/tester.ts askedFrom).
 */
export function TesterPaused({ back, className = "", big = false }: { back: string; className?: string; /** the whole of a screen, where the question would have been */ big?: boolean }) {
  const href = `/tester?from=open&back=${encodeURIComponent(back)}`;
  if (big) {
    return (
      <section aria-label={PAUSED_COPY.line} className={className}>
        <TesterChip />
        <h1 className="topic" style={{ marginTop: 10 }}>{PAUSED_COPY.line.replace(/\.$/, "")}</h1>
        <p className="tip" style={{ margin: "8px 0 20px", textWrap: "balance" }}>The consent changed, so nothing’s asked or kept until you agree again.</p>
        <KeyLink tone="plain" href={href}>{PAUSED_COPY.action}</KeyLink>
      </section>
    );
  }
  return (
    <section aria-label={PAUSED_COPY.line} className={`flex min-h-11 items-center justify-between gap-3 ${className}`}>
      <p className="text-body text-ink-2">{PAUSED_COPY.line}</p>
      <KeyLink tone="plain" size="s" href={href}>{PAUSED_COPY.action}</KeyLink>
    </section>
  );
}
