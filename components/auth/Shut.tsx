"use client";

import { HisBooth } from "@/components/auth/HisBooth";
import { Flow } from "@/components/press/Flow";
import { Walk } from "@/components/press/Walk";
import { AGE_STOP } from "@/lib/age-gate";

/**
 * A phone that has said it is under 16 (lib/age-gate.ts), wherever it is met: at the end of
 * the first run's question, and where an account is made. He says it, waving, and there is
 * one thing to do: write to me, for somebody who pressed the wrong one. Nothing here goes on
 * to a page that says what Ethos is, because it is not for them yet. `onBack` where there is
 * a page they came from.
 */
export function Shut({ onBack }: { onBack?: () => void }) {
  return (
    <Flow data-wide="" data-halves="" data-step="young">
      <Walk
        halves
        step={{ id: "young", at: "middle", pose: "neutral", last: !onBack, say: `**${AGE_STOP.title}.**\n${AGE_STOP.line.replace(". ", ".\n")}`, note: <Slipped />, cta: AGE_STOP.action, href: `mailto:${AGE_STOP.write}` }}
        onNext={() => {}}
        onBack={() => onBack?.()}
      />
      <HisBooth on="young" />
    </Flow>
  );
}

/** Somebody who pressed the wrong one, and who can help: the address stays with the words it belongs to (components/auth/Sentences.tsx). */
function Slipped() {
  const [asks, then] = AGE_STOP.slip.split("? ");
  return <><span className="by-sentence">{asks}?</span> <span className="by-sentence">{then} <a href={`mailto:${AGE_STOP.write}`} className="text-link">{AGE_STOP.write}</a>.</span></>;
}
