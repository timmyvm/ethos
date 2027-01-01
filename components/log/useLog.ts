"use client";

/**
 * What the Daily side of the Log knows, and when (components/log/LogSides.tsx
 * draws it). Coming back along the tabs it is drawn from what this visit last read
 * (lib/held.ts), and on a fresh open from what the phone kept, as Today is
 * (components/home/useToday.ts): so an open with no network still has every
 * recording in it. The reads run behind it, and one that fails leaves it alone.
 */

import { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from "react";
import type { LogRep } from "@/components/log/LogList";
import { fetchProfile, fetchRepSpine, fetchReps, heldPremium, heldReps, heldSpine, type RepRow, type RepSpine } from "@/lib/client-data";
import { resting } from "@/lib/account-gate";
import { FREE_DAYS, freeFrom } from "@/lib/allowance-copy";
import { beatenBosses } from "@/lib/boss-fight";
import { limit } from "@/lib/entitlement";
import { forgetProfile, heldMark, restoreHeld } from "@/lib/held";
import { heldGrooves, keepGrooves } from "@/lib/kept-grooves";
import type { Said } from "@/lib/life";
import { readable } from "@/lib/load";
import { bestRecording, logLine, logList, logSum, scoredFrom } from "@/lib/log";
import { LANDED_EVENT, type Landing } from "@/lib/rep-outbox";
import { useRevalidate } from "@/lib/use-revalidate";
import { useWarm } from "@/lib/use-warm";
import { yourLine } from "@/lib/your-line";

const NONE: readonly RepRow[] = [];
const NOBODY: readonly RepSpine[] = [];
const NONE_BEATEN: ReadonlySet<string> = new Set();

export function useLog() {
  /* Never while the server's page wakes up: that was drawn without any of it, and the two have to agree. */
  const warm = useWarm();
  /** every recording, a few columns of each */
  const [spine, setSpine] = useState<readonly RepSpine[] | null>(() => (warm ? heldSpine() : null));
  /** the newest ninety as the lists read them, with a round's level and what Hostile Q&A was about */
  const [whole, setWhole] = useState<readonly RepRow[]>(() => (warm ? heldReps() ?? NONE : NONE));
  /** what the grooves are drawn from, where the newest ninety are not to hand yet */
  const [kept, setKept] = useState<readonly Said[]>(() => (warm && !heldReps() ? heldGrooves()?.rows ?? [] : []));
  /** drawn from this visit, from what the phone kept, or read just now */
  const drawn = useRef<"no" | "kept" | "read">(spine ? "read" : "no");
  const [failed, setFailed] = useState(false);
  /** the plan, null until the profile answers and on a failed read: unknown is never free (#353), so nothing is held back until it says so */
  const [premium, setPremium] = useState<boolean | null>(() => (warm ? heldPremium() : null));
  /** the clock the free plan's days are counted from: read when the recordings land, never while the server's page wakes up */
  const [now, setNow] = useState<Date | null>(() => (warm ? new Date() : null));
  /** one that landed while they were looking: its row arrives */
  const [landed, setLanded] = useState<string | null>(null);

  /*
   * Nothing held yet: what the phone kept, before the first paint. A fresh open here,
   * or one that opened on a page that has no use for it (Games, with no network).
   */
  const none = useRef(spine === null);
  useLayoutEffect(() => {
    if (!none.current) return;
    setNow(new Date());
    if (!restoreHeld()) return;
    const all = heldSpine();
    if (!all) return;
    drawn.current = "kept";
    setSpine(all);
    setWhole(heldReps() ?? NONE);
    setKept(heldGrooves()?.rows ?? []);
    const plan = heldPremium();
    if (plan !== null) setPremium(plan);
  }, []);

  const load = useCallback(async (asked = false) => {
    /* a quiet one changes nothing until it has an answer: what is said over the list would go and come back, and the list with it */
    if (asked || drawn.current === "no") setFailed(false);
    const mark = heldMark();
    const read = await readable(() => Promise.all([fetchReps(), fetchRepSpine()]));
    /* What is drawn stays drawn. From the last visit it is said to be, because there may be newer ones. */
    if (!read.ok) return drawn.current === "read" ? undefined : setFailed(true);
    drawn.current = "read";
    setFailed(false);
    keepGrooves(read.data[0], mark);
    setNow(new Date());
    setWhole(read.data[0]);
    setSpine(read.data[1].length ? read.data[1] : read.data[0]);
  }, []);
  const retry = useCallback(() => load(true), [load]);
  /* Looked at again after a while, or back on the network: read again, quietly. */
  useRevalidate(() => void load());
  const askPlan = useCallback(() => { fetchProfile().then((p) => setPremium(p?.premium ?? false), () => {}); }, []);
  /** Premium has come on, and the sheet that says so is still up: what was held back is here before it goes. */
  const nowOn = useCallback(() => { forgetProfile(); askPlan(); }, [askPlan]);
  useEffect(() => {
    void load();
    askPlan();
  }, [load, askPlan]);
  const [quiet, setQuiet] = useState(resting);
  useEffect(() => {
    const on = (e: Event) => {
      const id = (e as CustomEvent<Landing>).detail?.repId ?? null;
      if (id) setLanded(id);
      setQuiet(resting());
      void load();
    };
    window.addEventListener(LANDED_EVENT, on);
    return () => window.removeEventListener(LANDED_EVENT, on);
  }, [load]);

  const days = premium === false ? limit(FREE_DAYS, false) : null;
  const cutoff = days === null || !now ? -Infinity : freeFrom(now, days).getTime();
  const list = useMemo(() => logList<LogRep>(spine ?? [], whole, cutoff), [spine, whole, cutoff]);
  const line = useMemo(() => logLine(spine ?? []), [spine]);
  /*
   * The support line came up in this visit for what they said (lib/account-gate.ts), and nothing on the
   * Log is held up as won: no best, nothing gold, nothing that went up. What they made and what it scored
   * are all there, plainly, for somebody who looks. It can begin while the Log is up, with a recording
   * that lands by itself.
   */
  const best = useMemo(() => (quiet ? null : bestRecording(spine ?? [])?.id ?? null), [spine, quiet]);
  /* what the line is held against, and the numbers held under it: from every recording there is, as the line is, so the page says one thing once */
  const usual = useMemo(() => yourLine(spine ?? []), [spine]);
  const sum = useMemo(() => (now ? logSum(spine ?? [], now, quiet) : null), [spine, now, quiet]);
  const from = useMemo(() => (now ? scoredFrom(spine ?? [], now) : null), [spine, now]);
  const beaten = useMemo(() => (quiet ? NONE_BEATEN : beatenBosses(spine ?? [])), [spine, quiet]);
  const said = useMemo(() => new Map<string, Said>([...kept, ...whole].map((r) => [r.id, r])), [kept, whole]);

  return {
    /** nothing to draw yet, and still asking */
    reading: spine === null && !failed,
    failed,
    /** there is a list to draw, whatever else has gone wrong */
    known: spine !== null,
    empty: spine !== null && spine.length === 0,
    retry,
    now: now ?? EPOCH,
    premium,
    nowOn,
    /** the newest ninety, whole, are among what `said` has */
    whole: whole.length > 0,
    /** every recording the account holds, the oldest first: the month marks all of them, whatever the plan opens */
    every: spine ?? NOBODY,
    list, line, best, usual, sum, beaten, said, landed,
    /** the day how far up they are is counted from, where that is not day 1 */
    from,
    /** nothing on the page is praised, in this visit */
    quiet,
  };
}
/** Never seen: there is no list before there is a clock. */
const EPOCH = new Date(0);
