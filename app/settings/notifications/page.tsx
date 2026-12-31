"use client";

import { useRouter } from "next/navigation";
import { useEffect, useLayoutEffect, useMemo, useRef, useState, type CSSProperties } from "react";
import { Demos, type DemosHandle } from "@/components/demos/Demos";
import { Key } from "@/components/press/Key";
import { Tick } from "@/components/press/icons";
import { Notice } from "@/components/press/Notice";
import { still } from "@/components/press/still";
import { HourKeys } from "@/components/settings/Hours";
import { PAGE_CLASS, Section, Toggle } from "@/components/settings/Rows";
import { ErrorLine } from "@/components/ui/ErrorState";
import { ScreenHeader } from "@/components/ui/ScreenHeader";
import { StandsOn } from "@/components/ui/StandsOn";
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
import { openAppSettings } from "@/lib/open-settings";
import { DEFAULT_PREFS, readPrefs, writePrefs, type Prefs } from "@/lib/prefs";
import { saveAccountHour } from "@/lib/reminder-account";
import { askHours, askPlatform, markSwitchedOff } from "@/lib/reminder-ask";
import { lastTake, titleFor } from "@/lib/reminder-copy";
import {
  armInTap,
  armReminder,
  cancelReminder,
  currentTier,
  disarmPush,
  readyRegistration,
  reminderTier,
  sendTestPush,
  type ReminderTier,
  type TestOutcome,
} from "@/lib/reminders";
import { localDayKey } from "@/lib/scored-left";
import { windowHours } from "@/lib/send-time";
import { ringsWords } from "@/lib/settings-index";
import { computeStreak } from "@/lib/streak";
import { testerNote } from "@/lib/tester-signal";
import { formatHour } from "@/lib/time-label";
import { useNativeApp } from "@/lib/use-native";

/** Where the switch lands when it goes on for the first time: the evening, after the day. */
const DEFAULT_HOUR = 20;

/**
 * Reminder: one a day, and when. The message is at the top, as it will arrive, so nobody
 * turns on something they have not seen, and under it the switch and what it does in one
 * sentence. None of them moves. What the switch does is in the booth under it, which is
 * there in both, as big: he is asleep in it with the watch in his arms, and turned on he
 * wakes and gets up, and the hour comes up beside him, over its minus and its plus
 * (components/settings/Hours.tsx). The hand of his watch goes with it. The last thing in
 * it is a small key that sends one now.
 *
 * What the switch says is what is true on this phone. It is on when something will ring (or
 * would, but for quiet hours that have covered the hour since, which the words under the
 * switch say). An hour somebody picked on another phone, or in the first run, that this one has
 * never been asked about is not on, and pressing the switch asks. One that did not reach the
 * server goes back to off and says so. Where the phone or the browser says no, that is the
 * page, with the way to let it in again. And where nothing could ever ring there is no page:
 * Settings has no row for it, and an old link goes back there.
 *
 * Only the daily reminder is here: nothing else is ever sent without being asked
 * for (app/api/push/cron, and a free trial's last day, which is on Plan).
 *
 * Two of these pages, one drawing (`Ringing`). In a browser the server rings it;
 * in the iPhone app, which has no Web Push, the phone does (lib/native-reminders.ts).
 */
export default function ReminderPage() {
  const native = useNativeApp();
  return native ? <OnThePhone /> : <InABrowser />;
}

const BACK = { href: "/settings", label: "Settings" };

/* ------------------------------------------------------------------ the page */

interface Shown {
  /** whether something will ring: null while the phone is asked */
  on: boolean | null;
  /** it heard them, and is asking the phone or the server */
  busy: boolean;
  /** it was asked to and did not */
  failed: { says: string; retry: () => void } | null;
  prefs: Prefs;
  onHour: (h: number | null) => void;
  /** the server, this phone, or a browser of its own, which rings on the very hour they picked */
  rings: "server" | "phone" | "tab";
  test: { says: string | null; /** it is on its way; or it is not, and that is all right, or it is wrong */ how?: "sent" | "not yet" | "wrong"; busy: boolean; send: () => void } | null;
}

function Ringing({ on, busy, failed, prefs, onHour, rings, test }: Shown) {
  /* Only the phone knows whether its clock says 6 pm or 18:00: until it has woken, an hour holds its place and says nothing. */
  const [awake, setAwake] = useState(false);
  useLayoutEffect(() => setAwake(true), []);
  const say = (h: number) => (awake ? formatHour(h) : "\u00a0");
  const picked = prefs.reminderHour ?? DEFAULT_HOUR;
  /** the one they have got to, until they have stopped on one */
  const [over, setOver] = useState<number | null>(null);
  const hour = over ?? picked;
  /** They have just switched it off: the hour that was still settling goes with it, or the keys, on their way out, handed it over and had it on again. */
  const off = useRef(false);
  const comes = (h: number) => windowHours(h, prefs.quietFrom, prefs.quietTo);
  const notice = useNotice(comes(picked).length ? picked : DEFAULT_HOUR, prefs, rings === "tab");
  /* Not known yet, and there is an hour it may be on at: the page is as it was, and the switch says that it is being asked. */
  const up = on === null ? prefs.reminderHour !== null && awake : on;
  const { him, woke: out } = useWakes(up, awake);
  const woke = out && over === null;
  /* he looks at the finger, and the hand of his watch goes to the hour */
  const eyes = useRef<DemosHandle>(null);
  return (
    <main className={`${PAGE_CLASS} fills-page`}>
      <ScreenHeader title="Reminder" back={BACK} />

      {/* its room is there before its words are, and at an hour when nothing would come it says none */}
      <div className="ring-notice">{notice ? <Notice title={notice.title} body={notice.body} when={comes(hour).length ? say(hour) : ""} /> : null}</div>

      <Section held className="ring-switch">
        <Toggle label="Daily reminder" on={awake ? on : null} busy={busy} onChange={(v) => { off.current = !v; onHour(v ? hour : null); }} />
        <div className="ring-says">
          {/* the room for the longest of them is there from the start, or a key would move out from under a thumb that holds it */}
          {awake ? <div className="ring-longest" aria-hidden="true">{askHours(prefs).map((h) => <p key={h}><AtTheComma>{ringsWords(rings, h, comes(h), say)}</AtTheComma></p>)}</div> : null}
          {failed ? <ErrorLine onRetry={failed.retry}>{failed.says}</ErrorLine> : <p role="status">{up ? <AtTheComma>{ringsWords(rings, hour, comes(hour), say)}</AtTheComma> : awake ? <AtTheComma>One a day, and only if you haven’t talked.</AtTheComma> : null}</p>}
        </div>
      </Section>
      {busy ? <p role="status" className="sr-only">Saving</p> : null}

      <div className="ring-room booth" data-dark="" data-on={up ? "" : undefined}>
        <span className="booth-rings" aria-hidden="true" />
        <span className="ring-wall"><span ref={him} className="ring-him" style={{ "--hour": hour } as CSSProperties}>{awake ? <Demos ref={eyes} pose={up ? "clock" : "snoozing"} size="100%" /> : null}</span></span>
        {up ? <div className="ring-hour" data-woke={woke ? "" : undefined}><HourKeys hours={askHours(prefs)} value={hour} say={say} onOver={setOver} onHour={(h) => { if (off.current) return; setOver(null); if (h !== prefs.reminderHour) onHour(h); }} onPress={(x, y) => { if (x === null) eyes.current?.look(null); else eyes.current?.look(x, y!); }} /></div> : null}
        {up && test ? <div className="ring-test" data-woke={woke ? "" : undefined}><span role="status" className="ring-came" data-how={test.how}>{test.how === "sent" ? <Tick size={14} /> : null}{test.says}</span><Key tone="card" size="s" busy={test.busy} onClick={test.send}>Send me one now</Key></div> : null}
      </div>
    </main>
  );
}

/** How long he takes to be up: as long as he takes to change from the one into the other (components/demos/Demos.tsx). */
const WAKES_MS = 420;
/** And until the hour is there as well. */
const OUT_MS = 700;
/**
 * Asleep he has the whole of the booth, and awake what the hour leaves. He goes from the one
 * to the other as he changes. `woke`: it was turned on while they looked, so the hour comes up; and
 * once it is up that is over. On a page that opens with it on, all of it is there.
 */
function useWakes(up: boolean, awake: boolean) {
  const him = useRef<HTMLSpanElement>(null);
  const was = useRef<{ up: boolean; at: DOMRect } | null>(null);
  const [woke, setWoke] = useState(false);
  useLayoutEffect(() => {
    const el = him.current, from = was.current;
    if (!el || !awake) return;
    const to = el.getBoundingClientRect();
    was.current = { up, at: to };
    if (!from || from.up === up) return;
    setWoke(up);
    if (still() || !to.width || !from.at.width) return;
    el.animate(
      [
        { transformOrigin: "50% 100%", transform: `translate(${from.at.left + from.at.width / 2 - to.left - to.width / 2}px, ${from.at.bottom - to.bottom}px) scale(${from.at.width / to.width})` },
        { transformOrigin: "50% 100%", transform: "none" },
      ],
      { duration: WAKES_MS, easing: "cubic-bezier(0.5, 0, 0.18, 1)" },
    );
  }, [up, awake]);
  useEffect(() => {
    if (!woke) return;
    const id = window.setTimeout(() => setWoke(false), OUT_MS);
    return () => window.clearTimeout(id);
  }, [woke]);
  /* where he is at rest, for when he next goes: the page may have been turned on its side since */
  useEffect(() => {
    const look = () => { if (him.current && was.current && !him.current.getAnimations().length) was.current.at = him.current.getBoundingClientRect(); };
    const watch = new ResizeObserver(look);
    if (him.current) watch.observe(him.current);
    return () => watch.disconnect();
  }, []);
  return { him, woke };
}

/**
 * The next one, worded by what words the real one (lib/native-reminders.ts planReminders), from
 * their own last recording. `sharp`: it comes at the hour they picked and no other. Undefined until
 * that has been read; and from then on it stays the same one, or its title, which is the day's,
 * would change under a thumb that only moved the hour.
 */
function useNotice(hour: number, prefs: Prefs, sharp: boolean): { title: string; body: string } | null | undefined {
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
  const kept = useRef<{ title: string; body: string } | null>(null);
  const next = useMemo(() => {
    if (!now || !reps) return undefined;
    const spokeOn = reps.some((r) => localDayKey(new Date(r.created_at)) === localDayKey(now)) ? localDayKey(now) : null;
    const starts = reps.map((r) => new Date(Date.parse(r.created_at) - (Number(r.duration_s) || 0) * 1000));
    const first = planReminders({ hour, quietFrom: prefs.quietFrom, quietTo: prefs.quietTo, now, spokeOn, starts, last: lastTake([...reps].reverse()), days: 3 })[0];
    if (!first) return null;
    return { title: sharp ? titleFor(first.day) : first.title, body: first.body };
  }, [hour, prefs.quietFrom, prefs.quietTo, sharp, now, reps]);
  useEffect(() => { kept.current ??= next ?? null; }, [next]);
  return kept.current ?? next;
}

/** Words that go on to a second line at their last comma, wherever there is the room for that: "and only if you haven’t talked" is one thing said, and two words of it by themselves were none. */
function AtTheComma({ children }: { children: string }) {
  const at = children.lastIndexOf(", and ");
  return at < 0 ? children : <>{children.slice(0, at + 1)} <span className="inline-block max-[374px]:inline">{children.slice(at + 2)}</span></>;
}

/** What will not let one in, and where that is changed. */
const HOW = {
  app: { who: "Your phone", how: "Let notifications in, and I can remind you.", byHand: "In your phone’s own Settings, open Notifications, then Ethos, and turn them on." },
  home: { who: "Your phone", how: "In your phone’s own Settings, open Notifications, then Ethos, and turn them on.", byHand: null },
  browser: { who: "This browser", how: "Allow notifications for this site in the browser’s settings, and I can remind you.", byHand: null },
} as const;

/**
 * The phone, or the browser, says no. Nothing on this page can change that, so the page is the
 * way to what can: in the app the phone's own page for Ethos, one press away; in a browser how to
 * get there. Whoever comes back from there having let it in finds the reminder and not this.
 */
function Blocked({ at, look }: { at: keyof typeof HOW; /** asks again what it says, and answers whether it still says no */ look: () => Promise<boolean> }) {
  const [byHand, setByHand] = useState(false);
  const [no, setNo] = useState(0);
  const [busy, setBusy] = useState(false);
  const { who, how } = HOW[at], opens = at === "app" && !byHand;
  async function press() {
    setBusy(true);
    if (opens) setByHand(!(await openAppSettings()));
    else if (await look()) setNo((n) => n + 1);
    setBusy(false);
  }
  return (
    <main className={`${PAGE_CLASS} fills-page`}>
      <ScreenHeader title={no ? "Still blocked" : `${who} is blocking it`} back={BACK} />
      <p className="mt-1 text-body text-pretty text-ink-2"><AtTheComma>{byHand ? HOW.app.byHand : how}</AtTheComma></p>
      <StandsOn pose="unplugged" no={no}><Key busy={busy} onClick={() => void press()}>{opens ? "Open Settings" : "Look again"}</Key></StandsOn>
    </main>
  );
}

/** Nothing could ever ring one here (lib/settings-index.ts canEverRing): Settings has no row for it, so only an old link lands on this page, and it goes back. */
function NoReminder() {
  const router = useRouter();
  useEffect(() => router.replace("/settings"), [router]);
  return <main className={PAGE_CLASS}><ScreenHeader title="Reminder" back={BACK} /></main>;
}

/* -------------------------------------------------------------- in the iPhone app */

/**
 * The switch asks iOS from the press, and nothing says it is on until the phone
 * has booked it. Nothing about it leaves the phone, so the hour is not put on
 * the account as the web's is.
 */
function OnThePhone() {
  const [prefs, setPrefs] = useState<Prefs>(DEFAULT_PREFS);
  /* What iOS holds; null until it has answered. */
  const [perm, setPerm] = useState<Permission | null>(null);
  const [state, setState] = useState<"idle" | "saving" | "failed">("idle");
  const [test, setTest] = useState<"idle" | "sending" | "sent" | "failed">("idle");
  /* While it is being booked the switch says what it said before the press. */
  const [was, setWas] = useState(false);

  function show(r: Outcome) {
    // Off says nothing about a press still asking iOS (the page's own first booking, landing late).
    if (r.state === "off") return;
    if (r.state === "set") setState("idle");
    else if (r.state === "failed") setState("failed");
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
  if (perm === "denied" && state !== "saving") return <Blocked at="app" look={async () => { const p = await permission(); setPerm(p); return p === "denied"; }} />;

  return (
    <Ringing
      on={state === "saving" ? was : hour !== null && perm === null ? null : rings}
      busy={state === "saving"}
      failed={state === "failed" ? { says: "It didn’t save.", retry: () => turnOn(hour ?? DEFAULT_HOUR) } : null}
      prefs={prefs}
      onHour={setHour}
      rings="phone"
      test={state === "failed" ? null : { busy: test === "sending", send: sendTest, says: test === "sent" ? `In ${TEST_DELAY_S} seconds` : test === "failed" ? "That didn’t send" : null, how: test === "sent" ? "sent" : test === "failed" ? "wrong" : undefined }}
    />
  );
}

/* ------------------------------------------------------------------- in a browser */

const TEST_SAYS: Record<TestOutcome, string | null> = {
  sent: "On its way",
  wait: "One a minute",
  gone: null,
  failed: "That didn’t send",
};

function InABrowser() {
  const [prefs, setPrefs] = useState<Prefs>(DEFAULT_PREFS);
  const [perm, setPerm] = useState<string | null>(null);
  /* An iPhone's Safari tab has no notifications to turn on, and another app's browser never lets one through. */
  const [never, setNever] = useState(false);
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

  useLayoutEffect(() => setPrefs(readPrefs()), []);
  useEffect(() => {
    if (typeof Notification === "undefined" || inAppBrowser(navigator.userAgent) !== null) return setNever(true);
    setPerm(Notification.permission);
    setTier(reminderTier());
    currentTier()
      .then(setTier)
      .catch(() => {})
      .finally(() => setTierRead(true));
    setPlat(askPlatform());
    void readyRegistration().then(setReg);
    /* Back from the phone's or the browser's own settings, where they have just allowed it. */
    const back = () => { if (document.visibilityState === "visible" && typeof Notification !== "undefined") setPerm(Notification.permission); };
    document.addEventListener("visibilitychange", back);
    return () => document.removeEventListener("visibilitychange", back);
  }, []);

  const hour = prefs.reminderHour;
  const granted = perm === "granted";
  /* On a phone's Home Screen only the server can ring it, and it has let it go or never had it: never "install it" there (#430). */
  const byServer = plat.standalone && plat.push;
  const lapsed = granted && byServer && tierRead && tier !== "push";
  const unread = hour !== null && (perm === null || (granted && byServer && !tierRead));
  const on = arm === "saving" ? was : unread ? null : hour !== null && granted && !lapsed && (arm === "idle" || was);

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

  if (never) return <NoReminder />;
  if (perm === "denied" && arm !== "saving") {
    return <Blocked at={plat.ios ? "home" : "browser"} look={async () => { const p = Notification.permission; setPerm(p); return p === "denied"; }} />;
  }

  return (
    <Ringing
      on={on}
      busy={arm === "saving"}
      failed={arm === "failed" || (arm === "idle" && lapsed && hour !== null) ? { says: test === "gone" ? "It had stopped on this phone, so nothing would have come." : "It didn’t get through, so nothing will come.", retry: () => { setTest("idle"); turnOn(hour ?? DEFAULT_HOUR); } } : null}
      prefs={prefs}
      onHour={setHour}
      rings={on ? (tier === "push" ? "server" : "tab") : plat.push ? "server" : "tab"}
      test={arm !== "failed" && tier === "push" ? { busy: test === "sending", send: sendTest, says: test === "idle" || test === "sending" ? null : TEST_SAYS[test], how: test === "sent" ? "sent" : test === "wait" ? "not yet" : test === "failed" ? "wrong" : undefined } : null}
    />
  );
}
