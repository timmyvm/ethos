"use client";

import { Bubble } from "@/components/press/Bubble";

/**
 * He cuts in (Q&A, Interview): what he says comes out of him, over the clock,
 * and their voice carries on under it. Not a sound, because the mic is open: his
 * mouth moves and the words land. The page says the line once to a screen reader.
 */
export function CutIn({ line, onTalk }: { line: string; onTalk?: (on: boolean) => void }) {
  return <div className="cut-in" aria-hidden="true"><Bubble key={line} say={line} tail="right" from={90} mute told onTalk={onTalk} /></div>;
}
