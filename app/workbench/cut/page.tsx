"use client";

import { Suspense, useMemo, useState } from "react";
import { useSearchParams } from "next/navigation";
import { Mic } from "@/components/press/brand";
import { Flow } from "@/components/press/Flow";
import { Disc } from "@/components/record/Disc";
import { Dial } from "@/components/ui/Dial";
import { doneWords } from "@/lib/home";
import { haptic } from "@/lib/haptics";
import { PER_RECORD, grooveOf, onRecord, seeded, type Hue } from "@/lib/record";
import { playSound } from "@/lib/sound";

/**
 * The groove being cut into Today's record (components/record/Disc.tsx, `fresh`), by itself, to be
 * filmed and pressed again: Today only does it once for each recording.
 *
 *   /workbench/cut?n=14        how many recordings there are with it on
 *   &deck=lit                  a day that is not done yet: the record is lit again after it
 *   &seconds=87  &ums=4        what they said
 *   &wait=1                    nothing until the words are pressed
 */
const HUES: Hue[] = ["pink", "blue", "blue", "amber", "cream"];
const made = (i: number, seconds = 62, ums = 3) => {
  const r = seeded(i + 3);
  return grooveOf({ seconds, pauses: Array.from({ length: 2 + Math.floor(r() * 5) }, () => ({ t: 2 + r() * (seconds - 6), len: 0.9 + r() * 1.8 })), ums: Array.from({ length: ums }, () => 1 + r() * (seconds - 3)) }, i + 11, HUES[Math.floor(i / 6) % HUES.length]);
};

function Bench() {
  const q = useSearchParams();
  const n = Number(q.get("n") ?? 14), seconds = Number(q.get("seconds") ?? 87), ums = Number(q.get("ums") ?? 4), deck = q.get("deck") === "lit" ? "lit" : "done";
  const { gold, cut } = onRecord(n);
  const grooves = useMemo(() => Array.from({ length: cut }, (_, i) => (i === cut - 1 ? made(gold * PER_RECORD + i, seconds, ums) : made(gold * PER_RECORD + i, 50 + (i * 7) % 40, (i * 5) % 7))), [cut, gold, seconds, ums]);
  const golds = useMemo(() => Array.from({ length: gold }, (_, k) => (k === gold - 1 ? Array.from({ length: PER_RECORD }, (_, i) => made(k * PER_RECORD + i)) : [])), [gold]);
  const [take, setTake] = useState(q.get("wait") ? 0 : 1);
  const [on, setOn] = useState(false);
  const words = doneWords({ seconds, groove: cut });
  return (
    <Flow className="today">
      <header className="today-top bento">
        <p className="today-number pane booth" data-dark=""><span className="today-reads"><b className="fig">746</b><span className="cap">last score</span></span><Dial value={746} usual={702} best={771} size={66} /></p>
        {/* the week as the page has it on a day that is done: the last four spoken, and today's among them */}
        <div className="today-seven pane"><ol className="today-week" aria-label="The last seven days">{["S", "M", "T", "W", "T", "F", "S"].map((label, i) => <li key={i}><i aria-hidden="true" data-spoken={i > 2 ? "" : undefined} data-today={i === 6 ? "" : undefined} /><span>{label}</span></li>)}</ol></div>
      </header>
      <button type="button" className="today-ask" data-words="" data-again="" style={{ textAlign: "left" }} onClick={() => { setOn(false); setTake((x) => x + 1); }}>
        <span className="today-says min-w-0 flex-1"><b className="head block">{words.title}</b><span key={on ? "on" : "cuts"} className={`tip block ${on ? "rise" : ""}`} style={{ visibility: on ? undefined : "hidden" }}>{words.line}</span></span>
      </button>
      <div className="rc-deck booth" data-dark="">
        <span className="booth-rings" aria-hidden="true" />
        <Disc key={take} shy grooves={take ? grooves : grooves.slice(0, -1)} gold={golds} deck={deck} fresh={take ? `take-${take}` : null} pose={on || !take ? "pleased" : "waiting"} label="One more" onCut={() => { setOn(true); playSound("ding"); haptic("ding"); }} onPress={() => {}}>
          <span data-two=""><Mic /><span>{deck === "lit" ? "Talk" : "One more"}</span></span>
        </Disc>
      </div>
      <div className="today-foot" />
    </Flow>
  );
}

export default function Page() {
  return <Suspense fallback={null}><Bench /></Suspense>;
}
