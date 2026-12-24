"use client";

/**
 * Everything Today knows, and when it knows it. Nothing here is drawn: the page is
 * components/home/Today.tsx, and what any of it says is lib/home.ts.
 *
 * The record is in the first frame. Coming back along the tabs it is drawn from
 * what this visit last read (lib/held.ts), and on a fresh open from what the phone
 * kept (lib/kept-grooves.ts), so it is never seen empty by somebody who has
 * recordings, and an open with no network has all of it. The reads run behind it.
 */

import { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { readOnboarding } from "@/lib/answers";
import { syncOnboarding } from "@/lib/answers-sync";
import { localSessionState } from "@/lib/auth";
import { fetchProfile, fetchRepSpine, fetchReps, heldPremium, heldReps, heldSpine, type RepSpine } from "@/lib/client-data";
import { readDaily } from "@/lib/daily-goal";
import { expectDraw, markDrawn, whenIdle } from "@/lib/first-draw";
import { heldFreezes, syncFreezes } from "@/lib/freeze-sync";
import { heldMark, phoneAccount, restoreHeld } from "@/lib/held";
import { dayTurned } from "@/lib/home";
import { asHeard, heldGrooves, keepGrooves, weakestOf, type KeptGrooves } from "@/lib/kept-grooves";
import { KEPT_EVENT, dropKept, keptTakes, keptToday, pastMidnight, type KeptTake } from "@/lib/kept-take";
import { readable } from "@/lib/load";
import { dayKey } from "@/lib/days";
import { focusOf } from "@/lib/next-practice";
import { firstRun, markWelcomed } from "@/lib/onboarding";
import { poolFor, poolHere } from "@/lib/pool";
import { armReminder } from "@/lib/reminders";
import { LANDED_EVENT } from "@/lib/rep-outbox";
import { readScoredLeft, scoredUsedToday } from "@/lib/scored-left";
import { computeStreak, type StreakState } from "@/lib/streak";
import { useRevalidate } from "@/lib/use-revalidate";
import { useWarm } from "@/lib/use-warm";
import { useSendWaiting, useWaitingTakes } from "@/lib/waiting-takes";
import { warmYou } from "@/lib/warm-you";
import type { Pool } from "@/content/portfolio";
import type { TraitId } from "@/content/traits";

/** This phone's own answers: who they are to a topic, what they notice first, and the minutes they said they would talk. */
interface Me { pool: Pool; focus: TraitId | null; minutes: number }
const meHere = (): Me => ({ pool: poolHere(), focus: focusOf(readOnboarding().answers.pains), minutes: readDaily() });

const daysOf = (rows: readonly RepSpine[]) => rows.map((r) => new Date(r.created_at));
/** What this visit last read, or what the phone kept: the newest recordings as grooves. */
function heldSaid(): KeptGrooves | null {
  const rows = heldReps();
  return rows ? { rows: asHeard(rows), weakest: weakestOf(rows) } : heldGrooves();
}
const heldRun = (all: readonly RepSpine[]): StreakState => heldFreezes()?.streak ?? computeStreak(daysOf(all));

export function useToday() {
  const router = useRouter();
  /* Never while the server's page wakes up: that was drawn without any of it, and the two have to agree. */
  const warm = useWarm();
  /** every recording, a few columns of each: what is on the record, what is next, the number, the days in a row */
  const [spine, setSpine] = useState<RepSpine[] | null>(() => (warm ? heldSpine() : null));
  /** the newest of them with their pauses and their ums: what the grooves are drawn from */
  const [said, setSaid] = useState<KeptGrooves | null>(() => (warm && heldSpine() ? heldSaid() : null));
  const [streak, setStreak] = useState<StreakState | null>(() => {
    const all = warm ? heldSpine() : null;
    return all ? heldRun(all) : null;
  });
  /** the freezes have answered, or failed: the days in a row on the screen are the ones that stay */
  const [settled, setSettled] = useState(false);
  /** drawn from this visit, from what the phone kept, or read just now. A later read is quiet, and its failure leaves the screen alone. */
  const drawn = useRef<"no" | "kept" | "read">(spine && said ? "read" : "no");
  const [failed, setFailed] = useState(false);
  const [rescued, setRescued] = useState(0);
  const [premium, setPremium] = useState<boolean | null>(() => (warm ? heldPremium() : null));
  const [anon, setAnon] = useState(false);
  const [me, setMe] = useState<Me>(() => (warm ? meHere() : { pool: "all", focus: null, minutes: 1 }));
  /** the device's clock, never read while the server's page wakes up */
  const [now, setNow] = useState<Date | null>(() => (warm ? new Date() : null));

  /* A fresh open: what the phone kept, before the first paint. */
  const cold = useRef(!warm);
  useLayoutEffect(() => {
    /* The splash lands on a drawn page (lib/first-draw.ts), and leaving before it is drawn lets what waited go. */
    const leave = expectDraw();
    if (!cold.current) return leave;
    setNow(new Date());
    setMe(meHere());
    if (!restoreHeld()) return leave;
    const all = heldSpine();
    const kept = all ? heldSaid() : null;
    if (all) {
      setSpine(all);
      setSaid(kept);
      setStreak(heldRun(all));
      if (kept) drawn.current = "kept";
      if (heldFreezes()) setSettled(true);
    }
    const plan = heldPremium();
    if (plan !== null) setPremium(plan);
    return leave;
  }, []);

  /** the day the screen belongs to */
  const loadedAt = useRef<Date | null>(null);
  const load = useCallback(async (again = false) => {
    loadedAt.current = new Date();
    const quiet = drawn.current !== "no";
    const mark = heldMark();
    /* The newest ninety as the lists have them, and every one a few columns each. */
    const read = await readable(() => Promise.all([fetchReps(), fetchRepSpine()]));
    if (!read.ok) return drawn.current === "read" ? undefined : setFailed(true);
    drawn.current = "read";
    setFailed(false);
    const [rows, all] = read.data;
    setSaid({ rows: asHeard(rows), weakest: keepGrooves(rows, mark).weakest });
    setSpine(all);
    /* A run a freeze has already been counted into never dips to the bare count and back. */
    if (!quiet || !heldFreezes()) setStreak(computeStreak(daysOf(all)));
    const sync = await readable(() => syncFreezes(all));
    setSettled(true);
    if (!sync.ok) return;
    setStreak(sync.data.streak);
    /* A freeze is said by the load that spent it; a quiet one never unsays it. */
    if (!again || sync.data.rescued.length > 0) setRescued(sync.data.rescued.length);
    if (again) return;
    void armReminder({ streak: sync.data.streak.current, didToday: sync.data.streak.didToday });
  }, []);
  /* Looked at again after a while, or back on the network: read again, quietly. */
  useRevalidate(() => void load(true));

  useEffect(() => {
    /*
     * Somebody who has never been here gets the first run (#133). Before any
     * read: the reads make a guest's session, and this device would stop
     * looking new before the decision was made.
     */
    if (firstRun()) {
      router.replace("/welcome");
      markDrawn();
      return;
    }
    markWelcomed();
    localSessionState().then((s) => setAnon(s.signedIn && s.anonymous)).catch(() => {});
    fetchProfile()
      /* A failed read leaves the plan unknown, never free (#353). */
      .then((p) => setPremium(p?.premium ?? false), () => {})
      /* The answers follow the account (#232), so what is next here is what a reminder would open. */
      .then(() => syncOnboarding())
      .then((s) => setMe({ pool: poolFor(s.answers), focus: focusOf(s.answers.pains), minutes: readDaily() }))
      .catch(() => {});
    void load();
  }, [load, router]);

  /*
   * Left open across midnight. A phone locked on Today at 23:50 and woken the next
   * morning resumes the page without a reload, with yesterday's minutes on it. A
   * look at it on a new day reads again, and the minute's check covers one left
   * open and in front of somebody through midnight.
   */
  useEffect(() => {
    const check = () => {
      if (document.visibilityState !== "visible") return;
      setNow(new Date());
      if (dayTurned(loadedAt.current, new Date())) void load();
    };
    document.addEventListener("visibilitychange", check);
    window.addEventListener("pageshow", check);
    window.addEventListener("focus", check);
    const minute = window.setInterval(check, 60_000);
    return () => {
      document.removeEventListener("visibilitychange", check);
      window.removeEventListener("pageshow", check);
      window.removeEventListener("focus", check);
      window.clearInterval(minute);
    };
  }, [load]);

  const there = spine !== null && said !== null;
  /* With nothing drawn, asking again is the page reading again. With last time's under it, the row says so, for long enough to be seen. */
  const [trying, setTrying] = useState(false);
  const retry = useCallback(() => {
    if (!there) setFailed(false);
    setTrying(true);
    void Promise.all([load(), new Promise((done) => window.setTimeout(done, 600))]).finally(() => setTrying(false));
  }, [there, load]);

  /* The splash may lift once the page is drawn, and waits for the days in a row that stay (its own cap still bounds it). */
  useEffect(() => {
    if (!failed && !(there && settled)) return;
    markDrawn();
    /* You's own reads, once this is drawn and the phone is idle, so its first open is drawn from them. */
    if (there) return whenIdle(warmYou, 4000);
  }, [there, failed, settled]);

  /* One they left part way, on this phone until its midnight, and not once a newer one exists. */
  const [kept, setKept] = useState<KeptTake | null>(null);
  useEffect(() => {
    let live = true;
    const read = () =>
      void keptTakes().then((takes) => {
        const today = dayKey(new Date());
        for (const t of pastMidnight(takes, today)) void dropKept(t.id);
        if (live) setKept(keptToday(takes, today, phoneAccount()));
      });
    read();
    /* The screen just left may still be writing it as this one opens. */
    window.addEventListener(KEPT_EVENT, read);
    return () => { live = false; window.removeEventListener(KEPT_EVENT, read); };
  }, []);
  /* They have recorded another since, and that is as long as it was promised (lib/rep-screen.ts leaveSays): it goes from the phone too. */
  const after = kept !== null && (spine ?? []).some((r) => Date.parse(r.created_at) > kept.rep.createdAt);
  useEffect(() => { if (kept && after) void dropKept(kept.id); }, [kept, after]);

  /* One that has not been sent: the newest, until it lands (lib/waiting-takes.ts). */
  const waiting = useWaitingTakes();
  const { refresh } = waiting;
  const send = useSendWaiting(refresh);
  useEffect(() => {
    const landed = () => { refresh(); void load(true); };
    window.addEventListener(LANDED_EVENT, landed);
    return () => window.removeEventListener(LANDED_EVENT, landed);
  }, [load, refresh]);

  /** today's scored recordings used, as the recorder counts them (lib/scored-left.ts) */
  const used = useMemo(() => (now ? scoredUsedToday({ entry: readScoredLeft(), uid: phoneAccount(), now, rows: spine }) : null), [now, spine]);

  return {
    spine, said, streak, now, me, premium, anon, used, rescued,
    /** nothing to draw yet and still asking; nothing to draw and it did not come; what is drawn is from the last visit and the rest did not come */
    reading: !there && !failed,
    failed,
    retry,
    /** asked again, over a page that is already drawn */
    trying,
    online: waiting.online,
    kept: after ? null : kept,
    waiting: waiting.takes?.[0] ?? null,
    refresh,
    send,
  };
}
export type TodayState = ReturnType<typeof useToday>;
