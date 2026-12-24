import type { ReactNode } from "react";
import { art } from "@/components/press/art";
import { Skeleton } from "@/components/ui/Skeleton";
import type { Fact } from "@/lib/you";
import { EARNED, GoldRecord, Vinyl } from "./pictures";

/** The mark beside each: his tail as it is at the top of Today, what a recording is cut on, the record that is full of them, and his tail at its longest. A star is a score's, and is on none of them. */
const MARK: Record<Fact["kind"], (n: number) => ReactNode> = {
  run: (n) => art.tail(n > 0),
  recordings: () => <Vinyl />,
  gold: () => <GoldRecord />,
  best: () => EARNED.fortnight,
};
const COMING = ["days in a row", "recordings", "best run"];

/** Three numbers in a row on the ground, each beside its mark. Null is still being read: the words are there, and a bar where each number will be. */
export function Facts({ facts }: { facts: readonly Fact[] | null }) {
  return (
    <div role="group" aria-label="Your numbers" aria-busy={facts ? undefined : true} data-look="you-facts" className="you-facts">
      {facts
        ? facts.map((f) => <p key={f.kind} className="fact"><b><span className="you-mark" aria-hidden="true">{MARK[f.kind](f.n)}</span>{f.n.toLocaleString("en-AU")}</b>{" "}{f.words}</p>)
        : COMING.map((words) => <p key={words} className="fact" aria-hidden="true"><b><Skeleton className="you-fact-bone" /></b>{words}</p>)}
    </div>
  );
}
