"use client";

import { Foot } from "@/components/press/Flow";
import { Key } from "@/components/press/Key";
import type { Groove } from "@/lib/record";

/**
 * The account, asked for once somebody has something to put their name on: their
 * first recording, with its score on the label and "by" a blank. The first run's
 * builder owns this file; the results render it last, for somebody with no
 * account.
 */
export function PutYourName({ onLater }: { score: number | null; groove: Groove | null; /** where signing in comes back to */ returnTo: string; onLater: () => void }) {
  return (
    <>
      <div className="flex-1 px-4 pt-20"><h1 className="under">Put your name on it</h1></div>
      <Foot><Key>Add my name</Key><Key tone="quiet" onClick={onLater}>Later</Key></Foot>
    </>
  );
}
