"use client";

import { useState } from "react";
import { Demos } from "@/components/demos/Demos";
import { Bubble } from "@/components/press/Bubble";

/**
 * Demos cutting in with the camera on, where your own picture stands in his place.
 * His head, his mouth moving, and the line beside it in the same bubble he always
 * speaks from, over the tip (components/rep/Minute.tsx `Topic`): beside the picture it
 * ran under it, and what he asked was the thing nobody could read. Every line he has is
 * one line here on the narrowest phone. It is seen, not read (the page announces it once).
 */
export function CutInPill({ line }: { line: string }) {
  const [talking, setTalking] = useState(false);
  return (
    <div aria-hidden="true" className="cut-said speak" data-from="left">
      <Demos pose="speak" crop="head" size={42} talking={talking} arrive />
      <Bubble key={line} say={line} tail="left" mute told onTalk={setTalking} />
    </div>
  );
}
