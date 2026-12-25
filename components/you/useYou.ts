"use client";

/**
 * Everything You knows, and when it knows it. Nothing here is drawn: the page is
 * app/you/page.tsx, and what any of it says is lib/you.ts and lib/trait-sheet.ts.
 *
 * It opens on what this visit last read (lib/held.ts), and on a fresh open on what
 * the phone kept: the name, the days in a row and the recordings are there in the
 * first frame, with or without a network. The reads run behind it, each by itself,
 * and one that fails leaves its place as it was on the way, dots, and is said once for
 * all of them. Nothing that has not been read is ever drawn as a nought.
 */

import { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from "react";
import { tailRun } from "@/components/demos/tail-days";
import type { TraitId } from "@/content/traits";
import type { Pool } from "@/content/portfolio";
import { readAccountState } from "@/lib/account-gate";
import { cleanName, nameHere, readOnboarding, writeOnboarding, type OnboardingState } from "@/lib/answers";
import { syncOnboarding } from "@/lib/answers-sync";
import { localSessionState } from "@/lib/auth";
import { fetchProfile, fetchRep, fetchReps, fetchRepSpine, fetchXp, heldPremium, heldProfile, heldReps, heldSpine, heldXp, updateDisplayName, type RepRow, type RepSpine, type XpRead } from "@/lib/client-data";
import { heldCoins, syncCoins } from "@/lib/coin-sync";
import { emailAsked, type EmailAsked } from "@/lib/email-asked";
import { heldFreezes, syncFreezes } from "@/lib/freeze-sync";
import { GUEST_KEY, held, heldMark, hold, phoneAccount, restoreHeld } from "@/lib/held";
import { weakestOf } from "@/lib/kept-grooves";
import { isOnRecord, lifeOf } from "@/lib/life";
import { readable, withTimeout } from "@/lib/load";
import { focusOf } from "@/lib/next-practice";
import { poolFor, poolHere } from "@/lib/pool";
import { dayOf, sayLists } from "@/lib/say";
import { fetchSay, heldSay, type SayRead } from "@/lib/say-store";
import { computeStreak } from "@/lib/streak";
import type { ProfileRead } from "@/lib/use-plan";
import { useRevalidate } from "@/lib/use-revalidate";
import { useWarm } from "@/lib/use-warm";
import { useCounted } from "./useCounted";

/** A read that is out, one that did not come, or what it brought. */
export type Told<T> = T | null | "failed";
interface Me { pool: Pool; focus: TraitId | null }
const meOf = (s: OnboardingState): Me => ({ pool: poolFor(s.answers), focus: focusOf(s.answers.pains) });
/** The account's, else the one they gave in the first run, and never the last person's: Settings says the same (app/settings/page.tsx). */
const nameOf = (p: { display_name?: string | null } | null | undefined) => cleanName(p?.display_name) ?? nameHere(phoneAccount());
/** The days in a row, and the days nobody spoke that carry them (lib/freeze-sync.ts). It is said once those have been into it: a day one covered joins two runs into one, so the bare count is a smaller number that would jump. */
type Run = Pick<NonNullable<ReturnType<typeof heldFreezes>>, "streak" | "frozenDays" | "keptDays">;

/** Their very first recording, once it has been asked for by itself: it does not change. */
let first: RepRow | null = null;

export function useYou() {
  /* Never while the server's page wakes up: that was drawn without any of it, and the two have to agree. */
  const warm = useWarm();
  const account = warm ? heldProfile() : undefined;

  /* ------------------------------------------------------------- who they are */
  const [name, setName] = useState<string | null>(() => (account === undefined ? null : nameOf(account)));
  /** null until the profile answers, so "Add your name" can never stand over a name that has only not arrived */
  const [nameKnown, setNameKnown] = useState(account !== undefined);
  const [profile, setProfile] = useState<ProfileRead>(account === undefined ? "loading" : account);
  /** null is not known, and is never free (#353) */
  const [premium, setPremium] = useState<boolean | null>(() => (warm ? heldPremium() : null));
  const [guest, setGuest] = useState<boolean | null>(() => (warm ? (held<boolean>(GUEST_KEY) ?? null) : null));
  /** a guest who has given an email, and has not opened the link in it yet: which one and when, as far as this phone knows */
  const [asked, setAsked] = useState<EmailAsked | null>(null);
  const [me, setMe] = useState<Me>(() => ({ pool: warm ? poolHere() : "all", focus: warm ? focusOf(readOnboarding().answers.pains) : null }));

  /* --------------------------------------------------------- what they have said */
  /** every recording, a few columns each */
  const [spine, setSpine] = useState<RepSpine[] | null>(() => (warm ? heldSpine() : null));
  /** the newest ninety, whole */
  const [rows, setRows] = useState<RepRow[] | null>(() => (warm && heldSpine() ? heldReps() : null));
  const [run, setRun] = useState<Run | null>(() => (warm && heldSpine() ? heldFreezes() : null));
  const drawn = useRef(rows !== null);
  const [failed, setFailed] = useState(false);

  const [xp, setXp] = useState<Told<XpRead>>(() => (warm ? heldXp() : null));
  const [coins, setCoins] = useState<Told<number>>(() => (warm ? (heldCoins()?.balance ?? null) : null));
  const [say, setSay] = useState<Told<SayRead>>(() => (warm ? heldSay() : null));

  /* A fresh open: what the phone kept, before the first paint. */
  const cold = useRef(!warm);
  useLayoutEffect(() => {
    if (!cold.current) return;
    setMe({ pool: poolHere(), focus: focusOf(readOnboarding().answers.pains) });
    if (!restoreHeld()) return;
    const [all, p] = [heldSpine(), heldProfile()];
    if (all) { setSpine(all); setRun(heldFreezes()); }
    if (p === undefined) return;
    setName(nameOf(p));
    setNameKnown(true);
    setPremium(p?.premium ?? false);
  }, []);

  const load = useCallback(async () => {
    const read = await readable(() => Promise.all([fetchReps(), fetchRepSpine()]));
    if (!read.ok) {
      /* what is owed for a day is paid from the recordings, so the coins are not known either */
      setCoins((was) => was ?? "failed");
      /* numbers on the screen stay there while they are read again (#433) */
      if (!drawn.current) setFailed(true);
      return;
    }
    drawn.current = true;
    setFailed(false);
    const [newest, all] = read.data;
    setSpine(all);
    setRows(newest);
    const run = readable(() => syncFreezes(all)).then((f) => setRun((was) => (f.ok ? f.data : was ?? { streak: computeStreak(all.map((r) => new Date(r.created_at))), frozenDays: [], keptDays: [] })));
    /* It pays the days that are owed, and those are always among the newest. */
    await readable(() => syncCoins(newest.map((r) => new Date(r.created_at)))).then((c) => setCoins((was) => (c.ok ? c.data.balance : typeof was === "number" ? was : "failed")));
    await run;
  }, []);
  const loadXp = useCallback(async () => {
    const read = await readable(fetchXp);
    setXp((was) => (read.ok ? read.data : was ?? "failed"));
  }, []);
  const loadSay = useCallback(async () => {
    const read = await readable(() => fetchSay());
    setSay((was) => (read.ok ? read.data : was ?? "failed"));
  }, []);
  const loadProfile = useCallback(async () => {
    /* It says code or free for the plan, so it has the page's own ceiling: one that never answers ends in the plan's retry. */
    try {
      const p = await withTimeout(fetchProfile());
      setName(nameOf(p));
      setNameKnown(true);
      setPremium(p?.premium ?? false);
      setProfile(p);
    } catch {
      /* the name and the plan stay unknown: never "Add your name" over one there is, never the door to buy over a plan there is */
      setProfile((was) => (was === "loading" ? "failed" : was));
    }
  }, []);

  useEffect(() => {
    void load();
    void loadXp();
    void loadSay();
    /* The answers follow the account (#232), so what a skill opens here is what Today would. */
    void loadProfile().then(() => syncOnboarding()).then((s) => setMe(meOf(s))).catch(() => {});
    /* From the session this phone holds, never the auth server (#508): a line on a screen, not a decision. */
    const mark = heldMark();
    localSessionState().then((s) => {
      const is = s.signedIn ? s.anonymous : null;
      if (is !== null) hold(GUEST_KEY, is, mark);
      setGuest(is);
      return is ? readAccountState().then((a) => { if (a?.pendingEmail) setAsked(emailAsked() ?? { user: phoneAccount() ?? "", email: "", at: 0 }); }) : undefined;
    }).catch(() => {});
  }, [load, loadXp, loadSay, loadProfile]);
  /* Looked at again after a while, or back on the network: read again, quietly. */
  useRevalidate(() => { void load(); void loadXp(); void loadSay(); });

  /* ------------------------------------------------------------ worked out of it */
  const life = useMemo(() => (spine ? lifeOf(spine, { focus: me.focus, weakest: weakestOf(rows ?? []) }) : null), [spine, rows, me.focus]);

  /* Day one is what every skill is held against. Past ninety recordings it is not among the newest, and is read by itself. */
  const firstId = useMemo(() => spine?.find(isOnRecord)?.id ?? null, [spine]);
  const here = useMemo(() => rows?.find((r) => r.id === firstId) ?? null, [rows, firstId]);
  const [fetched, setFetched] = useState<RepRow | null>(first);
  useEffect(() => {
    if (!firstId || !rows || here || first?.id === firstId) return;
    let live = true;
    fetchRep(firstId).then((r) => { first = r; if (live) setFetched(r); }, () => {});
    return () => { live = false; };
  }, [firstId, rows, here]);
  const dayOne = here ?? (fetched?.id === firstId ? fetched : null);

  const bridged = useMemo(() => run && [...run.frozenDays, ...run.keptDays], [run]);
  /* His tail, a stripe a day. Not before it is known which days something covered: one it joins on is a longer tail, and it would jump. */
  const tail = useMemo(() => (spine && run ? tailRun({ spine, rows, frozenDays: run.frozenDays, keptDays: run.keptDays, best: run.streak.longest, premium }) : null), [spine, rows, run, premium]);
  const counted = useCounted(rows, spine, bridged);

  const saying = useMemo(() => {
    if (say === null || say === "failed") return say;
    const l = sayLists(say.items, dayOf(new Date()));
    return { saved: l.m, due: l.due.length };
  }, [say]);

  /** Their name, kept. False, and nothing changed, where it did not save. */
  const rename = async (typed: string): Promise<boolean> => {
    const next = cleanName(typed);
    if (!(await updateDisplayName(next ?? ""))) return false;
    /* the first run's copy follows, so no screen greets the old one */
    const now = readOnboarding();
    writeOnboarding({ answers: { ...now.answers, name: next }, synced: now.synced });
    setName(next);
    return true;
  };

  /* What did not come keeps its place, and is said once, under his tail. It is "failed" until it is here, so the line stays where it is while it is tried again. */
  const nothing = failed && rows === null;
  const missing = nothing || xp === "failed" || profile === "failed" || coins === "failed" || say === "failed" || counted.badges === "failed";
  /** All of it that did not come, asked for again. It is over when every one of them has answered. */
  const retry = () => Promise.all([
    nothing || coins === "failed" ? load() : null,
    xp === "failed" ? loadXp() : null,
    say === "failed" ? loadSay() : null,
    profile === "failed" ? loadProfile() : null,
    counted.badges === "failed" ? counted.retry() : null,
  ]);

  return {
    name, nameKnown, rename, guest, asked, premium, setPremium, profile, loadProfile,
    spine, rows, tail, life, dayOne, badges: counted.badges, ways: counted.ways, pool: me.pool,
    /** nothing of theirs could be read */
    nothing,
    missing, retry, xp, coins, saying,
  };
}
export type You = ReturnType<typeof useYou>;
