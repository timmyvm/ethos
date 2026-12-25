"use client";

/**
 * The reminder, asked for on the way out of the day's first scored recording,
 * when this phone has none the server holds (lib/reminder-ask.ts, #430, #554): what it
 * will look like, the hour they have just spoken at, as one row that changes it, and him
 * on the key that says yes. Where nothing could ring it is never asked at all: there is
 * no key here that would change that. What is said about a phone that refuses is said to
 * somebody who has just been asked by it and said no.
 *
 * Whether it is due is decided once, as the results open, because the tap has to
 * raise the phone's own prompt inside itself and the registration it subscribes
 * on has to be ready by then. It is only spent when it is seen.
 *
 * There is no cross here, no back and no tab, so the quiet key goes on whatever is
 * happening. A browser that asks from a bell in its address bar can be left standing
 * for ever, and so can a network: what was asked for finishes behind them.
 */

import { useCallback, useEffect, useRef, useState, type CSSProperties } from "react";
import { Go, TOP } from "@/components/press/Flow";
import { Key } from "@/components/press/Key";
import { Notice } from "@/components/press/Notice";
import { UNPLUGGED } from "@/components/ui/ErrorState";
import { StandsOn } from "@/components/ui/StandsOn";
import { dayKey } from "@/lib/days";
import { inAppBrowser } from "@/lib/in-app";
import { haptic } from "@/lib/haptics";
import { isNativeApp } from "@/lib/native";
import { readPrefs } from "@/lib/prefs";
import { saveAccountHour } from "@/lib/reminder-account";
import { ASK_COPY, askHour, askHours, askPlatform, askedOn, clearNotNow, declined, deniedLine, markAnswered, markAsked, markNotNow, markSwitchedOff, markUnanswered, notificationState, reminderAsk, restUntil, settleUnanswered } from "@/lib/reminder-ask";
import { reminderCopy, type LastTake } from "@/lib/reminder-copy";
import { armedHere, armInTap, readyRegistration, type ArmResult } from "@/lib/reminders";
import type { Cue } from "@/lib/carried-cue";
import { testerNote } from "@/lib/tester-signal";
import { useWindowLabel } from "@/lib/time-label";
import { curly } from "@/lib/typeset";

interface ReminderDue {
  /** the hour first offered: the one already chosen, else this recording's */
  hour: number;
  ios: boolean;
  hours: number[];
  reg: ServiceWorkerRegistration | null;
}

/** What is due, or null. Everything it reads is this phone's, so it is read after the first paint, once. */
export function useReminderDue({ scored, firstToday, startedAt }: { scored: boolean; firstToday: boolean; /** when the recording started (ms), for the hour it offers */ startedAt: number }): ReminderDue | null {
  const [due, setDue] = useState<ReminderDue | null>(null);
  useEffect(() => {
    const prefs = readPrefs();
    const today = dayKey(new Date());
    const plat = askPlatform();
    /* one shown on an earlier day that got no answer was a Not now */
    settleUnanswered(today);
    if (!reminderAsk({
      scored, firstToday, armed: armedHere(prefs), declined: declined(), notifications: notificationState(),
      push: plat.push, askedOn: askedOn(), today, restUntil: restUntil(), inApp: inAppBrowser(navigator.userAgent) !== null,
      /* the iPhone app's reminder is the phone's own, set in Settings (#570) */
      native: isNativeApp(),
    })) return;
    setDue({ hour: askHour(new Date(startedAt || Date.now()), prefs.reminderHour, prefs), ios: plat.ios, hours: askHours(prefs), reg: null });
    void readyRegistration().then((reg) => setDue((d) => (d ? { ...d, reg } : d)));
    // Once: the recording does not change under its results.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  return due;
}

type Status = "ask" | "saving" | "saved" | "failed" | "denied";

/** There is no bar over it, and its first line is where every other page of the walk has its own. */
const UP = { paddingTop: `calc(${TOP} + min(4px, 0.4cqh))` };

/** Everything after its first sentence, for a screen whose title is that sentence. */
const rest = (line: string) => line.replace(/^[^.]*\.\s*/, "");

export function ReminderAsk({ due, last, cue, busy = false, onDone }: { due: ReminderDue; /** pressed, and what comes next is still being read */ busy?: boolean; /** the one they have just made, and what they carry out of it: what tomorrow's says is worked out from them (lib/reminder-copy.ts) */ last: LastTake | null; cue: Pick<Cue, "kind" | "word" | "last"> | null; onDone: () => void }) {
  const hourLabel = useWindowLabel();
  const [hour, setHour] = useState(due.hour);
  const [status, setStatus] = useState<Status>("ask");
  const head = useRef<HTMLHeadingElement>(null);
  const asks = status === "ask" || status === "saving" || status === "failed";
  useEffect(() => { head.current?.focus({ preventScroll: true }); }, [asks]);
  /* Seen is spent, whatever is pressed. */
  useEffect(() => {
    const today = dayKey(new Date());
    markAsked(today);
    markUnanswered(today);
  }, []);

  /* They have gone on. What they asked for may still be saved, and it is not said, or felt, on the page they are on by then. */
  const gone = useRef(false);
  useEffect(() => { gone.current = false; return () => { gone.current = true; }; }, []);
  const settle = useCallback((h: number, r: ArmResult) => {
    if (r.ok) { clearNotNow(); markSwitchedOff(false); testerNote(`Reminder: saved for ${h}:00`); }
    if (gone.current) return;
    if (r.ok) { haptic("saved"); setStatus("saved"); }
    else if (r.why === "denied") { setStatus("denied"); testerNote("Reminder: denied"); }
    else if (r.why === "dismissed") { setStatus("ask"); testerNote("Reminder: prompt dismissed"); }
    else { haptic("error"); setStatus("failed"); testerNote(`Reminder: failed, ${r.why}${r.status ? ` ${r.status}` : ""}`); }
  }, []);
  /* armInTap is called before anything is awaited, so the phone's own prompt is raised inside the tap. */
  const remind = () => {
    markAnswered();
    setStatus("saving");
    void armInTap(hour, due.reg, (x) => saveAccountHour(x)).then((r) => settle(hour, r));
  };
  /* Going on while it is being saved is not a refusal: they said yes. */
  const goOn = () => {
    if (gone.current) return;
    gone.current = true;
    if (status !== "saving") { markNotNow(dayKey(new Date())); testerNote("Reminder: not now"); }
    onDone();
  };

  const label = hourLabel(hour);
  if (!asks) {
    const line = curly(status === "saved" ? `Tomorrow, ${label}, unless you’ve talked by then.` : `${rest(deniedLine(due.ios))} Then I can remind you.`);
    return (
      <div key="told" data-reminder-ask={status} className="flow-stands" style={UP}>
        <div className="flow-stands-words">
          <h1 ref={head} tabIndex={-1} className="topic rise" style={{ outline: "none" }}>{status === "saved" ? "That’s set" : "Notifications are off"}</h1>
          <p className="tip rise" role="status" style={{ marginTop: 8, textWrap: "balance", "--i": 1 } as CSSProperties}>{line}</p>
        </div>
        <StandsOn pose={status === "saved" ? "pleased" : UNPLUGGED}><Go onClick={onDone}>Continue</Go></StandsOn>
      </div>
    );
  }
  /* what tomorrow's would really say */
  const now = new Date();
  const { title, body } = reminderCopy({ hour, onTime: true, last, cue, day: dayKey(new Date(now.getFullYear(), now.getMonth(), now.getDate() + 1)) });
  return (
    <div key="asks" data-reminder-ask={status} className="flow-stands" style={UP}>
      <div className="flow-stands-words">
        <h1 ref={head} tabIndex={-1} className="topic rise" style={{ outline: "none" }}>{ASK_COPY.title}</h1>
        <div className="rise" style={{ marginTop: "min(20px, 2.4cqh)", "--i": 2 } as CSSProperties}><Notice title={title} body={body} /></div>
        <label className="choice rise" data-press="" style={{ marginTop: "min(14px, 1.7cqh)", "--i": 3 } as CSSProperties} aria-disabled={status === "saving" || undefined}>
          <span className="min-w-0"><span className="sr-only">{ASK_COPY.picker}</span>{label}</span>
          <span className="aside" aria-hidden="true" style={status === "saving" ? { color: "inherit" } : undefined}>Change</span>
          {/* the phone's own wheel */}
          <select data-reminder-hour="" value={hour} disabled={status === "saving"} onChange={(e) => setHour(Number(e.target.value))} className="absolute inset-0 cursor-pointer appearance-none opacity-0">
            {due.hours.map((h) => <option key={h} value={h}>{hourLabel(h)}</option>)}
          </select>
        </label>
        <p key={status === "failed" ? "failed" : "when"} role={status === "failed" ? "alert" : undefined} className="tip rise" style={{ marginTop: 14, ...(status === "failed" ? { color: "var(--bad-ink)" } : null), "--i": status === "failed" ? 0 : 4 } as CSSProperties}>{curly(status === "failed" ? ASK_COPY.failed : ASK_COPY.line)}</p>
      </div>
      <StandsOn pose="clock" says={<Key tone="quiet" busy={busy} onClick={goOn}>{ASK_COPY.notNow}</Key>}>
        <Key data-reminder-remind="" busy={status === "saving"} onClick={remind}>{status === "failed" ? ASK_COPY.retry : ASK_COPY.remind}</Key>
      </StandsOn>
    </div>
  );
}
