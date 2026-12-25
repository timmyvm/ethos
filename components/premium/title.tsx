import type { ReactNode } from "react";
import { PAYWALL_COPY } from "@/lib/plan-view";

/** Two sentences, each on a line of its own, so a number never parts from its unit. One is as it is. */
export function onTwoLines(words: string): ReactNode {
  const at = words.indexOf(". ");
  if (at < 0) return words;
  return (
    <>
      <span className="block">{words.slice(0, at + 1)}</span> <span className="block">{words.slice(at + 2)}</span>
    </>
  );
}

/** What the sheet is called where there is no trial: what they pressed ("Interview, any day"), or what Premium is. */
export const sheetTitle = (headline: string = PAYWALL_COPY.title): ReactNode => onTwoLines(headline);

/** The line under it. A sheet that opens on what they pressed still says what it is selling. */
export function underTitle(headline?: string, taste?: string): string | null {
  const named = /premium/i.test(`${headline ?? PAYWALL_COPY.title} ${taste ?? ""}`);
  return [taste, named ? null : `${PAYWALL_COPY.title}.`].filter(Boolean).join(" ") || null;
}
