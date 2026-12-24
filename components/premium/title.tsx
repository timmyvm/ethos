import type { ReactNode } from "react";
import { PAYWALL_COPY } from "@/lib/plan-view";

/**
 * What the sheet is called: what they pressed ("Your first recording is still
 * here"), or what Premium is. After a taste of a game it is two sentences, the
 * game and its level, then the round's number, and each has its own line, so a
 * number never parts from its unit.
 */
export function sheetTitle(headline: string = PAYWALL_COPY.title): ReactNode {
  const at = headline.indexOf(". ");
  if (at < 0) return headline;
  return (
    <>
      <span className="block">{headline.slice(0, at + 1)}</span> <span className="block">{headline.slice(at + 2)}</span>
    </>
  );
}

/** The line under it. A sheet that opens on what they pressed still says what it is selling. */
export function underTitle(headline?: string, taste?: string): string | null {
  const named = /premium/i.test(`${headline ?? PAYWALL_COPY.title} ${taste ?? ""}`);
  return [taste, named ? null : `${PAYWALL_COPY.title}.`].filter(Boolean).join(" ") || null;
}
