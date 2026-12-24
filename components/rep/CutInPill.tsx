"use client";

import { useState } from "react";
import { Demos } from "@/components/demos/Demos";
import { Bubble } from "@/components/press/Bubble";

/**
 * Demos cutting in where there is no room for all of him: on a phone under
 * 600pt tall, and in Voice + Video, where your own picture stands in his place.
 * His head, his mouth moving, and the line beside it in the same bubble he
 * always speaks from. It never stands over Stop, and it is seen, not read (the
 * page announces the line once).
 */
export function CutInPill({ line }: { line: string }) {
  const [talking, setTalking] = useState(false);
  return (
    <div aria-hidden="true" className="speak flex w-max max-w-full items-center gap-5" data-from="left">
      <Demos pose="speak" crop="head" size={50} talking={talking} arrive />
      <Bubble key={line} say={line} tail="left" mute told onTalk={setTalking} />
    </div>
  );
}
