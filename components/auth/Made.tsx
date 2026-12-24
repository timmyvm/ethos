"use client";

import { useEffect, useState, type CSSProperties, type ReactNode } from "react";
import { Demos } from "@/components/demos/Demos";
import { RecordFace } from "@/components/record/Face";
import { Groove as GrooveMark } from "@/components/record/Groove";
import { useFit } from "@/components/record/use-fit";
import { cleanName, readOnboarding } from "@/lib/answers";
import { localSessionState } from "@/lib/auth";
import type { Made } from "@/lib/auth-words";
import { fetchReps, heldReps, type RepRow } from "@/lib/client-data";
import { grooveFor, isOnRecord } from "@/lib/life";
import type { Groove } from "@/lib/record";

/**
 * What somebody has made here, while they are asked for an account or told how
 * asking for one went. It is the record they were shown a screen ago
 * (components/account/PutYourName.tsx), so it is drawn from the same recording,
 * their first, with the same score on its label and the name they wrote there.
 */
export interface Theirs extends Made {
  /** their first, and its groove */
  first: RepRow | null;
  groove: Groove | null;
  name: string | null;
}

export function theirsFrom(rows: readonly RepRow[]): Theirs | null {
  if (rows.length === 0) return null;
  const first = rows.find(isOnRecord) ?? null;
  return { recordings: rows.length, first, score: first?.ethos_index ?? null, groove: first ? grooveFor(first) : null, name: cleanName(readOnboarding().answers.name) };
}

/**
 * Read for a page that has something to say about it, and only then: `guest` where
 * only somebody with no account yet is in any doubt, `anyone` where they were that
 * a moment ago. Undefined until it is known, and for no longer than `cap`. Null for
 * nothing here, a read that failed or one that is late: the page then says nothing
 * about recordings, and never guesses.
 */
export function useTheirs(whose: "guest" | "anyone" | null, cap = 4000): Theirs | null | undefined {
  const [theirs, setTheirs] = useState<Theirs | null | undefined>(undefined);
  useEffect(() => {
    if (!whose) return;
    let live = true;
    const nothing = () => { if (live) setTheirs((was) => was ?? null); live = false; };
    const late = window.setTimeout(nothing, cap);
    void (async () => {
      if (whose === "guest" && !(await localSessionState()).anonymous) return nothing();
      const held = heldReps();
      if (held && live) setTheirs(theirsFrom(held));
      const rows = await fetchReps();
      window.clearTimeout(late);
      if (live) setTheirs(theirsFrom(rows));
    })().catch(nothing);
    return () => { live = false; window.clearTimeout(late); };
  }, [whose, cap]);
  return theirs;
}

/** Something is about to be decided about it, and there is no room for all of it: the record, small, and the one line that matters. */
export function AtStake({ theirs, children }: { theirs: Theirs; children: ReactNode }) {
  return (
    <div className="mt-7 flex flex-none items-center gap-3.5">
      <GrooveMark of={theirs.first} first size={52} className="flex-none" />
      <p className="text-caption text-pretty text-ink-2">{children}</p>
    </div>
  );
}

/** It has their name on it, and he is holding it up. */
export const HeldUp = ({ theirs }: { theirs: Theirs }) => <span className="held-up"><Signed theirs={theirs} /><Demos pose="celebrate" size="66.7%" arrive /></span>;

/** The record, signed. A picture: the name was written on the last screen, and this one has other things to ask. It is as big as the room it is given. */
export function Signed({ theirs: { groove, score, name } }: { theirs: Theirs }) {
  const { room, k } = useFit<HTMLSpanElement>(name ?? "");
  const label = [score === null ? "Your first recording" : `Your first recording, ${score}`, name ? `by ${name}` : ""].filter(Boolean).join(", ");
  return (
    <div className="signed" role="img" aria-label={label}>
      <div className="rise">
        <RecordFace groove={groove} />
        <span aria-hidden="true">
          {score === null ? null : <b>{score}</b>}
          <i><span>by</span><span ref={room} style={{ "--k": k } as CSSProperties}>{name ?? ""}</span></i>
        </span>
      </div>
    </div>
  );
}
