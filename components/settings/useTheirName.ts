"use client";

import { useCallback, useEffect, useLayoutEffect, useState } from "react";
import { cleanName, nameHere, readOnboarding, writeOnboarding } from "@/lib/answers";
import { fetchProfile, heldProfile, updateDisplayName } from "@/lib/client-data";
import { PROFILE_KEY, forgetFlight, phoneAccount } from "@/lib/held";
import type { ProfileRead } from "@/lib/use-plan";

export interface TheirName {
  /** Null is nobody's name: none yet where it is `known`, and not read where it is not. */
  name: string | null;
  known: boolean;
  /** The account's own row, for whatever else is on it (lib/use-plan.ts). */
  profile: ProfileRead;
  again: () => Promise<void>;
  /** On the account, and among this phone's own answers, so no page greets the old one. */
  keep: (next: string | null) => Promise<boolean>;
}

/**
 * What somebody is called, on the front page of Settings and on the page about them.
 * The first frame has what this phone knows: the account's as this visit last read it, or
 * what they said in the first run. The account's own takes its place when it lands. A read
 * that failed with nothing held is not known, and is never "no name yet" over a name that
 * may exist.
 */
export function useTheirName(): TheirName {
  const [name, setName] = useState<string | null>(null);
  const [known, setKnown] = useState(false);
  const [profile, setProfile] = useState<ProfileRead>("loading");

  useLayoutEffect(() => {
    const held = heldProfile(), here = nameHere(phoneAccount());
    if (held === undefined && !here) return;
    setName(cleanName(held?.display_name) ?? here);
    setKnown(true);
  }, []);

  const read = useCallback(async () => {
    try {
      const row = await fetchProfile();
      setProfile(row);
      setName(cleanName(row?.display_name) ?? nameHere(phoneAccount()));
      setKnown(true);
    } catch {
      setProfile("failed");
    }
  }, []);
  useEffect(() => void read(), [read]);
  /* Asked afresh, and never by sharing a request that stalled (lib/held.ts). */
  const again = useCallback(() => { forgetFlight(PROFILE_KEY); return read(); }, [read]);

  const keep = useCallback(async (next: string | null) => {
    if (!(await updateDisplayName(next ?? "").catch(() => false))) return false;
    const { answers, synced } = readOnboarding();
    writeOnboarding({ answers: { ...answers, name: next }, synced });
    setName(next);
    setKnown(true);
    return true;
  }, []);

  return { name, known, profile, again, keep };
}
