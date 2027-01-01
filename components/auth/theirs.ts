"use client";

import { useEffect, useState } from "react";
import { cleanName, readOnboarding } from "@/lib/answers";
import { localSessionState } from "@/lib/auth";
import type { Made } from "@/lib/auth-words";
import { fetchReps, heldReps, type RepRow } from "@/lib/client-data";
import { grooveFor, isOnRecord } from "@/lib/life";
import type { Groove } from "@/lib/record";

/*
 * Reading theirs, apart from drawing it (Made.tsx): every page with a form has a record beside
 * it, and only three of them read anybody's. Together they brought every topic there is to the
 * page for a forgotten password.
 */

/**
 * What somebody has made here, while they are asked for an account or told how
 * asking for one went. It is the record they were shown a screen ago
 * (components/account/PutYourName.tsx), so it is drawn from the same recording,
 * their first, with the same number on its label and the name they wrote there.
 */
export interface Theirs extends Made {
  groove: Groove | null;
  name: string | null;
}

/** Oldest first, as they are read. A guest's is their first; and where what a guest had has just been moved to an account (`came`, lib/bring.ts), it is the newest there with that number on it. */
export function theirsFrom(rows: readonly RepRow[], came: Made | null = null): Theirs | null {
  if (rows.length === 0) return null;
  const on = rows.filter(isOnRecord);
  const it = (came ? [...on].reverse().find((r) => r.ethos_index === came.score) ?? on[on.length - 1] : on[0]) ?? null;
  return { recordings: came?.recordings ?? rows.length, score: it?.ethos_index ?? null, groove: it ? grooveFor(it) : null, name: cleanName(readOnboarding().answers.name) };
}

/**
 * Read for a page that has something to say about it, and only then: `guest` where
 * only somebody with no account yet is in any doubt, `anyone` where they were that
 * a moment ago. Undefined until it is known, and for no longer than `cap`. Null for
 * nothing here, a read that failed or one that is late: the page then says nothing
 * about recordings, and never guesses.
 */
export function useTheirs(whose: "guest" | "anyone" | null, cap = 4000, came: Made | null = null): Theirs | null | undefined {
  const [theirs, setTheirs] = useState<Theirs | null | undefined>(undefined);
  useEffect(() => {
    if (!whose) return;
    let live = true;
    const nothing = () => { if (live) setTheirs((was) => was ?? null); live = false; };
    const late = window.setTimeout(nothing, cap);
    void (async () => {
      if (whose === "guest" && !(await localSessionState()).anonymous) return nothing();
      const held = came ? null : heldReps();
      if (held && live) setTheirs(theirsFrom(held));
      const rows = await fetchReps();
      window.clearTimeout(late);
      if (live) setTheirs(theirsFrom(rows, came));
    })().catch(nothing);
    return () => { live = false; window.clearTimeout(late); };
  }, [whose, cap, came]);
  return theirs;
}
