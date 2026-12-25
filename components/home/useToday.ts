"use client";

/**
 * Everything Today knows, and when it knows it. Nothing here is drawn: the page is
 * components/home/Today.tsx, and what any of it says is lib/home.ts.
 *
 * The record is in the first frame. Coming back along the tabs it is drawn from
 * what this visit last read (lib/held.ts), and on a fresh open from what the phone
 * kept (lib/kept-grooves.ts), so it is never seen empty by somebody who has
 * recordings, and an open with no network has all of it. The reads run behind it.
 * Where the phone has only counted them (lib/kept-count.ts), that is what it says:
 * how many there are, and not yet what is on them.
 */

import { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { NAME_PAGE, accountState, gateTo, readAccountState, readGuest, resting } from "@/lib/account-gate";
import { readOnboarding } from "@/lib/answers";
import { syncOnboarding } from "@/lib/answers-sync";
import { fetchProfile, fetchRepSpine, fetchReps, heldPremium, heldReps, heldSpine, type RepSpine } from "@/lib/client-data";
import { readDaily } from "@/lib/daily-goal";
import { EMAIL_ASKED_KEY } from "@/lib/email-asked";
import { expectDraw, markDrawn, whenIdle } from "@/lib/first-draw";
import { heldFreezes, syncFreezes } from "@/lib/freeze-sync";
import { heldMark, phoneAccount, restoreHeld } from "@/lib/held";
import { dayTurned } from "@/lib/home";
import { keptCount } from "@/lib/kept-count";
import { asHeard, heldGrooves, keepGrooves, weakestOf, type KeptGrooves } from "@/lib/kept-grooves";
import { KEPT_EVENT, dropKept, keptTakes, keptToday, pastMidnight, type KeptTake } from "@/lib/kept-take";
import { isOnRecord } from "@/lib/life";
import { readable } from "@/lib/load";
import { dayKey } from "@/lib/days";
import { focusOf } from "@/lib/next-practice";
import { firstRun, markWelcomed } from "@/lib/onboarding";
import { phoneUser } from "@/lib/phone-session";
import { poolFor, poolHere } from "@/lib/pool";
import { armReminder } from "@/lib/reminders";
import { LANDED_EVENT } from "@/lib/rep-outbox";
import { readScoredLeft, scoredUsedToday } from "@/lib/scored-left";
import { phoneStore } from "@/lib/store";
import { computeStreak, repairState, type StreakState } from "@/lib/streak";
import type { Goal } from "@/lib/topics";
import { useRevalidate } from "@/lib/use-revalidate";
import { useWarm } from "@/lib/use-warm";
import { useSendWaiting, useWaitingTakes, type WaitingTake } from "@/lib/waiting-takes";
import { warmYou } from "@/lib/warm-you";
import type { Pool } from "@/content/portfolio";
import type { TraitId } from "@/content/traits";

/** This phone's own answers: who they are to a topic, what they notice first, what they want to be able to do, and the minutes they said they would talk. */
interface Me { pool: Pool; focus: TraitId | null; goal: Goal | null; minutes: number }
const meHere = (): Me => { const { pains, goal } = readOnboarding().answers; return { pool: poolHere(), focus: focusOf(pains), goal, minutes: readDaily() }; };

const daysOf = (rows: readonly RepSpine[]) => rows.map((r) => new Date(r.created_at));
/** What this visit last read, or what the phone kept: the newest recordings as grooves. */
function heldSaid(): KeptGrooves | null {
  const rows = heldReps();
  return rows ? { rows: asHeard(rows), weakest: weakestOf(rows) } : heldGrooves();
}
const heldRun = (all: readonly RepSpine[]): StreakState => heldFreezes()?.streak ?? computeStreak(daysOf(all));

/** The newest one that was waiting when this page last looked. It takes a moment to be read from the phone, and in that moment today is not still to be done. */
let waited: WaitingTake | null = null;

type Whose = Awaited<ReturnType<typeof readAccountState>>;
/** Whose session is on this phone, in the first frame. What the auth client says of it a moment later is the same, but for a guest whose email was asked for on another phone. */
function whoseHere(): Whose {
  const id = phoneAccount(), user = phoneUser();
  return accountState({ data: { session: id && user ? { user: { id, is_anonymous: user.is_anonymous } } : null }, error: null }, phoneStore.getItem(EMAIL_ASKED_KEY));
}
/** Whether the record would open "Put your name on it" and not the recorder. The gate decides that (lib/account-gate.ts), so it is asked, and the page says so before anybody presses. */
function wouldSign(whose: Whose, spoken: boolean, online: boolean): boolean {
  if (!whose?.anonymous) return false;
  const guest = readGuest(whose);
  return gateTo(whose, "/rep", false, { ...guest, scored: guest.scored || spoken }, online, resting())?.startsWith(NAME_PAGE) ?? false;
}

export function useToday() {
  const router = useRouter();
  /* Never while the server's page wakes up: that was drawn without any of it, and the two have to agree. */
  const warm = useWarm();
  /** every recording, a few columns of each: what is on the record, what is next, the number, the days in a row */
  const [spine, setSpine] = useState<RepSpine[] | null>(() => {
    if (!warm) return null;
    /* from a tab that had no need of all this, it is still only on the phone */
    if (!heldSpine()) restoreHeld();
    return heldSpine();
  });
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
  const [whose, setWhose] = useState<Whose>(() => (warm ? whoseHere() : null));
  /** how many there are by the phone's own count, for as long as they are not here themselves. Null: it has never counted them. */
  const [counted, setCounted] = useState<number | null>(() => (warm ? (keptCount(phoneAccount())?.of ?? null) : null));
  const [me, setMe] = useState<Me>(() => (warm ? meHere() : { pool: "all", focus: null, goal: null, minutes: 1 }));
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
    setWhose(whoseHere());
    setCounted(keptCount(phoneAccount())?.of ?? null);
    /* With nobody's session on the phone there is nothing to be read of theirs: the record is empty, and not on its way. */
    if (!phoneAccount()) {
      setSpine([]);
      setSaid({ rows: [], weakest: [] });
      setStreak(computeStreak([]));
      drawn.current = "kept";
      return leave;
    }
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

  /** One that has landed and is not among what has been read: it was made today all the same. It goes in the same step as the read that has it on the record comes. */
  const [landing, setLanding] = useState<WaitingTake | null>(null);
  /** the day the screen belongs to */
  const loadedAt = useRef<Date | null>(null);
  const load = useCallback(async (again = false) => {
    loadedAt.current = new Date();
    const quiet = drawn.current !== "no";
    const mark = heldMark();
    /* The newest ninety as the lists have them, and every one a few columns each. */
    const read = await readable(() => Promise.all([fetchReps(), fetchRepSpine()]));
    setLanding(null);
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
    void readAccountState().then((w) => { if (w) setWhose(w); });
    fetchProfile()
      /* A failed read leaves the plan unknown, never free (#353). */
      .then((p) => setPremium(p?.premium ?? false), () => {})
      /* The answers follow the account (#232), so what is next here is what a reminder would open. */
      .then(() => syncOnboarding())
      .then((s) => setMe({ pool: poolFor(s.answers), focus: focusOf(s.answers.pains), goal: s.answers.goal, minutes: readDaily() }))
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
  /* The row that says it did not load stays while it is asked for again, and does the counting (components/ui/ErrorState.tsx). */
  const retry = useCallback(() => load(), [load]);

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
  useEffect(() => { if (waiting.takes) waited = waiting.takes[0] ?? null; }, [waiting.takes]);
  useEffect(() => {
    const landed = () => { setLanding(waited && { ...waited, sending: true }); refresh(); void load(true); };
    window.addEventListener(LANDED_EVENT, landed);
    return () => window.removeEventListener(LANDED_EVENT, landed);
  }, [load, refresh]);

  /** today's scored recordings used, as the recorder counts them (lib/scored-left.ts) */
  const used = useMemo(() => (now ? scoredUsedToday({ entry: readScoredLeft(), uid: phoneAccount(), now, rows: spine }) : null), [now, spine]);
  /** the days in a row that one more recording today keeps, the day after one was missed (lib/streak.ts repairState), or nought */
  const saves = useMemo(() => {
    const repair = spine && now ? repairState(spine, heldFreezes()?.frozenDays ?? [], now) : null;
    return repair?.counted === 1 ? repair.run : 0;
    // the days off come with the streak
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [spine, now, streak]);
  const spokenEver = !!spine?.some(isOnRecord);
  const signs = useMemo(() => wouldSign(whose, spokenEver, waiting.online), [whose, spokenEver, waiting.online]);

  return {
    spine, said, streak, now, me, premium, used, rescued, counted, saves, signs,
    /** nothing to draw yet and still asking; and nothing to draw, because it did not come. What is drawn already is never called failed: a read behind it that did not come leaves it as it is. */
    reading: !there && !failed,
    failed: failed && !there,
    retry,
    online: waiting.online,
    kept: after ? null : kept,
    waiting: waiting.takes ? (waiting.takes[0] ?? landing) : waited,
    /** the phone has been asked whether one is waiting */
    asked: waiting.takes !== null,
    refresh,
    send,
  };
}
export type TodayState = ReturnType<typeof useToday>;
