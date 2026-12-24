"use client";

import { useEffect, useLayoutEffect, useMemo, useState, type ReactNode } from "react";
import { useRouter } from "next/navigation";
import { Notice } from "@/components/press/Notice";
import { KeyRow, PAGE_CLASS, Section, Toggle } from "@/components/settings/Rows";
import { ErrorLine } from "@/components/ui/ErrorState";
import { ScreenHeader } from "@/components/ui/ScreenHeader";
import { Segmented } from "@/components/ui/Segmented";
import { fetchReps, heldReps, type RepRow } from "@/lib/client-data";
import { inAppBrowser } from "@/lib/in-app";
import {
  askPermission,
  permission,
  planReminders,
  remindersOffered,
  reschedule,
  sendNativeTest,
  TEST_DELAY_S,
  type Outcome,
  type Permission,
} from "@/lib/native-reminders";
import { DEFAULT_PREFS, readPrefs, writePrefs, type Prefs } from "@/lib/prefs";
import { saveAccountHour } from "@/lib/reminder-account";
import { ASK_COPY, askHours, askPlatform, deniedLine, markSwitchedOff } from "@/lib/reminder-ask";
import { lastTake, titleFor } from "@/lib/reminder-copy";
import {
  armInTap,
  armReminder,
  cancelReminder,
  currentTier,
  disarmPush,
  nextFireTime,
  noNotificationsNote,
  readyRegistration,
  reminderTier,
  sendTestPush,
  type ReminderTier,
  type TestOutcome,
} from "@/lib/reminders";
import { localDayKey } from "@/lib/scored-left";
import { computeStreak } from "@/lib/streak";
import { testerNote } from "@/lib/tester-signal";
import { formatHour, useWindowLabel } from "@/lib/time-label";
import { useNativeApp } from "@/lib/use-native";

/** Where the switch lands when it goes on for the first time: the evening, after the day. */
const DEFAULT_HOUR = 20;
/** An iPhone keeps a switch of its own that outranks this one, in a Settings that is not this Settings. */
const OFF_ON_THIS_PHONE = "Your iPhone has notifications off for Ethos. Turn them on in its Settings, Notifications, Ethos.";

/**
 * Reminder: one a day, and when. The message is at the top, as it will arrive,
 * so nobody turns on something they have not seen. Under it a switch, and the
 * hours are inside it: there while it is on, and turning it on is seen to open
 * them.
 *
 * What the switch says is what is true on this phone. It is on when something
 * will ring (or would, but for quiet hours that have covered the hour since, which
 * the line under the hours says: they have to be up for another to be pressed). An hour somebody picked on another phone, or in the first run, that
 * this one has never been asked about is not on, and pressing the switch asks.
 * One that did not reach the server goes back to off and says so. Where the
 * phone or the browser says no, the switch itself is down, and the line under it
 * says what would change that.
 *
 * Only the daily reminder is here: nothing else is ever sent without being asked
 * for (app/api/push/cron, and a free trial's last day, which is on Plan).
 *
 * Two of these pages, one drawing (`Ringing`). In a browser the server rings it;
 * in the iPhone app, which has no Web Push, the phone does (lib/native-reminders.ts).
 * Either way it comes at the hour in the two after theirs when they are likeliest
 * to be home (lib/send-time.ts). The phone has booked it, so it says which; the
 * server has not chosen yet, so it says between when and when.
 */
export default function ReminderPage() {
  const native = useNativeApp();
  return native ? <OnThePhone /> : <InABrowser />;
}

/* ------------------------------------------------------------------ the page */

interface Shown {
  /** whether something will ring: null while the phone is asked */
  on: boolean | null;
  /** it heard them, and is asking the phone or the server */
  busy: boolean;
  /** this phone, or this browser, will not let one ring, and what would change that */
  cannot: ReactNode;
  /** it was asked to and did not */
  failed: { says: string; retry: () => void } | null;
  prefs: Prefs;
  onHour: (h: number | null) => void;
  /** the server, this phone, or a browser of its own, which rings on the very hour they picked */
  rings: "server" | "phone" | "tab";
  /** when it comes next, and what rings it */
  next: { at: Date | null; by: string } | null;
  test: { says: string; busy: boolean; send: () => void } | null;
}

function Ringing({ on, busy, cannot, failed, prefs, onHour, rings, next, test }: Shown) {
  /* Only the phone knows whether its clock says 6 pm or 18:00: until it has woken, an hour holds its place and says nothing. */
  const [awake, setAwake] = useState(false);
  useLayoutEffect(() => setAwake(true), []);
  const hour = (h: number) => (awake ? formatHour(h) : "\u00a0");
  const span = useWindowLabel(prefs.quietFrom, prefs.quietTo);
  const picked = prefs.reminderHour ?? DEFAULT_HOUR;
  const notice = useNotice(picked, prefs, rings === "tab");
  const up = !!on && !cannot;
  /* Not known yet, and there is an hour it may be on at: they hold their place, down. */
  const there = up || (on === null && !cannot && prefs.reminderHour !== null);
  const [opened, setOpened] = useState(false);
  /* An hour kept from before that quiet hours have since covered is still listed: the page never shows a time it does not hold. */
  const open = askHours(prefs);
  const hours = open.includes(picked) ? open : [...open, picked].sort((a, b) => a - b);
  return (
    <main className={PAGE_CLASS}>
      <ScreenHeader title="Reminder" back={{ href: "/settings", label: "Settings" }} />

      {notice === null ? null : <div className="mt-4 min-h-[91px]">{notice ? <Notice title={notice.title} body={notice.body} when={rings === "server" ? span(picked) : hour(notice.at)} /> : null}</div>}

      <div className="mt-3">
        <Toggle label="Daily reminder" note="One a day, if you haven’t talked yet." on={awake ? on : null} busy={busy} disabled={!!cannot} onChange={(v) => { if (v) setOpened(true); onHour(v ? picked : null); }} />
        {busy ? <p role="status" className="sr-only">Saving</p> : null}
        {cannot ? <p data-reminder-line="" className="text-body text-pretty text-ink-2">{cannot}</p> : failed ? <div data-reminder-line=""><ErrorLine onRetry={failed.retry}>{failed.says}</ErrorLine></div> : null}
      </div>

      {there ? (
        <Section title="What time?" look="reminder-hours" className={opened ? "mt-3 opens" : "mt-3"}>
          <Segmented className="hours pt-1.5" label="Reminder time" columns={4} options={hours.map((h) => ({ value: h, label: hour(h), disabled: !up }))} value={up ? picked : null} onChange={onHour} />
          {up && next ? (
            <p data-reminder-line="" className="mt-4 text-body text-pretty text-ink-2">
              {next.at ? <><b className="font-semibold text-ink">Next: {next.at.toLocaleString(undefined, { weekday: "short" })}, {rings === "server" ? span(picked) : hour(next.at.getHours())}.</b> {next.by}</> : <>{hour(picked)} is in your quiet hours, {hour(prefs.quietFrom)} to {hour(prefs.quietTo)}, so nothing comes. Pick another.</>}
            </p>
          ) : null}
        </Section>
      ) : null}
      {up && test ? <div className="mt-1"><KeyRow label="Try it" note={test.says} said action="Send" name="Send a test" busy={test.busy} onClick={test.send} /></div> : null}
    </main>
  );
}

/** The next one and its hour, worded by what words the real one (lib/native-reminders.ts planReminders), from their own last recording. `sharp`: it comes at the hour they picked and no other. Undefined until that has been read, and null at an hour nothing would come. */
function useNotice(hour: number, prefs: Prefs, sharp: boolean): { title: string; body: string; at: number } | null | undefined {
  const [reps, setReps] = useState<RepRow[] | null>(null);
  const [now, setNow] = useState<Date | null>(null);
  useEffect(() => {
    let live = true;
    setNow(new Date());
    const held = heldReps();
    if (held) setReps(held);
    /* not read: the words for somebody with nothing to quote, which are true as well */
    fetchReps().then((r) => live && setReps(r), () => live && setReps((was) => was ?? []));
    return () => { live = false; };
  }, []);
  return useMemo(() => {
    if (!now || !reps) return undefined;
    const spokeOn = reps.some((r) => localDayKey(new Date(r.created_at)) === localDayKey(now)) ? localDayKey(now) : null;
    const starts = reps.map((r) => new Date(Date.parse(r.created_at) - (Number(r.duration_s) || 0) * 1000));
    const first = planReminders({ hour, quietFrom: prefs.quietFrom, quietTo: prefs.quietTo, now, spokeOn, starts, last: lastTake([...reps].reverse()), days: 3 })[0];
    if (!first) return null;
    return sharp ? { title: titleFor(hour, first.day), body: first.body, at: hour } : { title: first.title, body: first.body, at: first.at.getHours() };
  }, [hour, prefs.quietFrom, prefs.quietTo, sharp, now, reps]);
}

/* -------------------------------------------------------------- in the iPhone app */

/** A build that cannot ring one (TestFlight 5.1 and 7): Settings has no row for it, so only an old link lands here, and it goes back. */
function NoReminder() {
  const router = useRouter();
  useEffect(() => router.replace("/settings"), [router]);
  return <main className={PAGE_CLASS}><ScreenHeader title="Reminder" back={{ href: "/settings", label: "Settings" }} /></main>;
}

/**
 * The switch asks iOS from the press, and nothing says it is on until the phone
 * has booked it. Nothing about it leaves the phone, so the hour is not put on
 * the account as the web's is.
 */
function OnThePhone() {
  const [prefs, setPrefs] = useState<Prefs>(DEFAULT_PREFS);
  /* What iOS holds; null until it has answered. */
  const [perm, setPerm] = useState<Permission | null>(null);
  const [next, setNext] = useState<Date | null>(null);
  const [state, setState] = useState<"idle" | "saving" | "failed">("idle");
  const [test, setTest] = useState<"idle" | "sending" | "sent" | "failed">("idle");
  /* While it is being booked the switch says what it said before the press. */
  const [was, setWas] = useState(false);

  function show(r: Outcome) {
    // Off says nothing about a press still asking iOS (the page's own first booking, landing late).
    if (r.state === "off") return setNext(null);
    if (r.state === "set") {
      setNext(r.next);
      setState("idle");
    } else if (r.state === "failed") setState("failed");
    else {
      setState("idle");
      if (r.state === "unavailable") setPerm("unavailable");
      if (r.state === "waiting") setPerm(r.permission);
    }
  }

  /* Before the first paint after it wakes, so the switch never says off and then on. */
  useLayoutEffect(() => setPrefs(readPrefs()), []);
  useEffect(() => {
    // Loads the plugin too, so a press on the switch waits on nothing.
    void permission().then(setPerm);
    void reschedule().then(show);
    /* Back from the iPhone's own Settings, where they have just allowed it: the switch comes up by itself. */
    const back = () => {
      if (document.visibilityState !== "visible") return;
      void permission().then((p) => setPerm((held) => {
        if (held !== null && held !== "granted" && p === "granted") void reschedule().then(show);
        return p;
      }));
    };
    document.addEventListener("visibilitychange", back);
    return () => document.removeEventListener("visibilitychange", back);
  }, []);

  /* Off is an answer the results respect (markSwitchedOff), as on the web. */
  function setHour(h: number | null) {
    setPrefs(writePrefs({ reminderHour: h }));
    markSwitchedOff(h === null);
    setTest("idle");
    if (h === null) {
      setNext(null);
      setState("idle");
      void reschedule().then(show);
      return;
    }
    turnOn(h);
  }

  const hour = prefs.reminderHour;
  const rings = hour !== null && perm === "granted" && state !== "failed";

  /** From the press: iOS's own question first, then the booking. */
  function turnOn(h: number) {
    setWas(rings);
    setState("saving");
    void askPermission().then(async (p) => {
      setPerm(p);
      if (p !== "granted") {
        setState("idle");
        testerNote(`Reminder: ${p} in the app’s Settings`);
        return;
      }
      const r = await reschedule();
      show(r);
      testerNote(`Reminder: ${r.state === "set" ? `booked for ${h}:00` : r.state} in the app’s Settings`);
    });
  }

  function sendTest() {
    setTest("sending");
    void sendNativeTest().then((ok) => {
      setTest(ok ? "sent" : "failed");
      testerNote(`Reminder: app test ${ok ? "sent" : "failed"}`);
    });
  }

  if (perm === "unavailable" || remindersOffered() === "no") return <NoReminder />;

  return (
    <Ringing
      on={state === "saving" ? was : hour !== null && perm === null ? null : rings}
      busy={state === "saving"}
      cannot={perm === "denied" && state !== "saving" ? OFF_ON_THIS_PHONE : null}
      failed={state === "failed" ? { says: "The reminder didn’t save.", retry: () => turnOn(hour ?? DEFAULT_HOUR) } : null}
      prefs={prefs}
      onHour={setHour}
      rings="phone"
      next={state === "idle" ? { at: next, by: "It rings on this phone with Ethos closed." } : null}
      test={state === "idle" ? {
        busy: test === "sending",
        send: sendTest,
        says: test === "sent" ? `Sent. It arrives in ${TEST_DELAY_S} seconds.` : test === "failed" ? "That didn’t send." : `One arrives in ${TEST_DELAY_S} seconds.`,
      } : null}
    />
  );
}

/* ------------------------------------------------------------------- in a browser */

const TEST_SAYS: Record<TestOutcome | "idle", string> = {
  idle: "One arrives in a few seconds.",
  sent: "Sent. It arrives in a few seconds.",
  wait: "One test a minute.",
  gone: "This phone’s reminder had lapsed.",
  failed: "That didn’t send.",
};

function InABrowser() {
  const [prefs, setPrefs] = useState<Prefs>(DEFAULT_PREFS);
  const [perm, setPerm] = useState<string | null>(null);
  const [canNotify, setCanNotify] = useState(true);
  const [app, setApp] = useState<string | null>(null);
  const [tier, setTier] = useState<ReminderTier>("unsupported");
  /* The tier the browser really holds has been read (a push subscription
     takes an async look): until then nothing says it failed. */
  const [tierRead, setTierRead] = useState(false);
  /* An iPhone or not, from the Home Screen or not, push or not (#430). */
  const [plat, setPlat] = useState({ ios: false, standalone: false, push: false });
  /* The registration a press subscribes on, fetched before the press. */
  const [reg, setReg] = useState<ServiceWorkerRegistration | null>(null);
  const [arm, setArm] = useState<"idle" | "saving" | "failed">("idle");
  /* While the server is asked the switch says what it said before the press. */
  const [was, setWas] = useState(false);
  const [test, setTest] = useState<"idle" | "sending" | TestOutcome>("idle");
  const [didToday, setDidToday] = useState(false);
  /* When it rings next, read after mount and after every change that moves it, never while drawing (#418). */
  const [fireAt, setFireAt] = useState<Date | null>(null);

  useLayoutEffect(() => setPrefs(readPrefs()), []);
  useEffect(() => {
    if (typeof Notification !== "undefined") setPerm(Notification.permission);
    else {
      setCanNotify(false);
      setPerm("default");
    }
    setApp(inAppBrowser(navigator.userAgent));
    setTier(reminderTier());
    currentTier()
      .then(setTier)
      .catch(() => {})
      .finally(() => setTierRead(true));
    setPlat(askPlatform());
    void readyRegistration().then(setReg);
    fetchReps()
      .then((reps) => setDidToday(computeStreak(reps.map((r) => new Date(r.created_at))).didToday))
      .catch(() => {});
    /* Back from the phone's or the browser's own settings, where they have just allowed it. */
    const back = () => { if (document.visibilityState === "visible" && typeof Notification !== "undefined") setPerm(Notification.permission); };
    document.addEventListener("visibilitychange", back);
    return () => document.removeEventListener("visibilitychange", back);
  }, []);

  useEffect(() => {
    setFireAt(prefs.reminderHour !== null ? nextFireTime(prefs.reminderHour, new Date(), prefs, didToday) : null);
  }, [prefs, didToday]);

  const hour = prefs.reminderHour;
  const granted = perm === "granted";
  /* On a phone's Home Screen only the server can ring it, and it has let it go or never had it: never "install it" there (#430). */
  const byServer = plat.standalone && plat.push;
  const lapsed = granted && byServer && tierRead && tier !== "push";
  const unread = hour !== null && (perm === null || (granted && byServer && !tierRead));
  const on = arm === "saving" ? was : unread ? null : hour !== null && granted && !lapsed && (arm === "idle" || was);
  const noWay = plat.ios && !plat.standalone && !app ? <>{ASK_COPY.install} {ASK_COPY.installSteps} Then open Ethos from there.</> : noNotificationsNote(app);

  /* Off is an answer the results respect (markSwitchedOff). */
  function setHour(h: number | null) {
    setPrefs(writePrefs({ reminderHour: h }));
    markSwitchedOff(h === null);
    setTest("idle");
    if (h === null) {
      cancelReminder();
      void disarmPush();
      setTier(reminderTier());
      setArm("idle");
      return;
    }
    turnOn(h);
  }

  function turnOn(h: number) {
    if (typeof Notification === "undefined") return;
    if (Notification.permission === "denied") {
      setPerm("denied");
      return;
    }
    if (!plat.push) {
      // No push here (an old desktop browser): its own question, in the
      // press, then the local tiers.
      void Notification.requestPermission().then((p) => {
        setPerm(p);
        if (p === "granted") void rearm();
      });
      return;
    }
    setWas(!!on);
    setArm("saving");
    void armInTap(h, reg, (x) => saveAccountHour(x)).then((r) => {
      if (typeof Notification !== "undefined") setPerm(Notification.permission);
      if (r.ok) {
        setArm("idle");
        setTier("push");
        testerNote(`Reminder: saved for ${h}:00 in Settings`);
        return;
      }
      testerNote(`Reminder: ${r.why === "denied" || r.why === "dismissed" ? r.why : `failed, ${r.why}${r.status ? ` ${r.status}` : ""}`} in Settings`);
      if (r.why === "denied" || r.why === "dismissed") {
        setArm("idle");
        return;
      }
      setArm("failed");
      // A desktop tab keeps its own timer while the server is away; a
      // phone has none worth offering.
      if (!plat.ios) void rearm();
    });
  }

  async function rearm() {
    const reps = await fetchReps().catch(() => []);
    const s = computeStreak(reps.map((r) => new Date(r.created_at)));
    setDidToday(s.didToday);
    const armed = await armReminder({ streak: s.current, didToday: s.didToday });
    if (armed) setTier(armed);
  }

  function sendTest() {
    setTest("sending");
    void sendTestPush(reg).then((o) => {
      setTest(o);
      if (o === "gone") setTier(reminderTier());
      testerNote(`Reminder: test ${o}`);
    });
  }

  return (
    <Ringing
      on={on}
      busy={arm === "saving"}
      cannot={arm === "saving" || perm === null ? null : !canNotify ? noWay : perm === "denied" ? (plat.ios ? OFF_ON_THIS_PHONE : deniedLine(false)) : null}
      failed={arm === "failed" || (arm === "idle" && lapsed && hour !== null) ? { says: test === "gone" ? "This phone’s reminder had lapsed, so nothing would have come." : "The reminder didn’t reach the server.", retry: () => { setTest("idle"); turnOn(hour ?? DEFAULT_HOUR); } } : null}
      prefs={prefs}
      onHour={setHour}
      rings={on ? (tier === "push" ? "server" : "tab") : plat.push ? "server" : "tab"}
      next={arm === "idle" ? { at: fireAt, by: tier === "open-tab" ? "This browser can only ring it while Ethos is open in a tab." : "It rings with Ethos closed." } : null}
      test={arm === "idle" && tier === "push" ? { busy: test === "sending", send: sendTest, says: TEST_SAYS[test === "sending" ? "idle" : test] } : null}
    />
  );
}
