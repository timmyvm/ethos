"use client";

/**
 * The reminder, asked for on the way out of the day's first scored recording,
 * when this phone has none the server holds (lib/reminder-ask.ts, #430, #554): the
 * hour they have just spoken at, as one key to change and one to say yes. In an
 * iPhone's Safari it says once what would make it possible: how to put Ethos on the
 * Home Screen. Where they turned notifications off it is not asked at all, because
 * nothing on this screen could change that; it is only said to somebody who has just
 * been asked by the phone and said no.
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
import { Ask, plainLine } from "@/components/press/Bubble";
import { Foot, Go, TOP } from "@/components/press/Flow";
import { Key } from "@/components/press/Key";
import { Notice } from "@/components/press/Notice";
import { Stand } from "@/components/press/Stand";
import { dayKey } from "@/lib/days";
import { inAppBrowser } from "@/lib/in-app";
import { haptic } from "@/lib/haptics";
import { isNativeApp } from "@/lib/native";
import { readPrefs } from "@/lib/prefs";
import { saveAccountHour } from "@/lib/reminder-account";
import { ASK_COPY, askHour, askHours, askPlatform, askedOn, clearNotNow, declined, deniedLine, homeScreenSteps, installTold, markAnswered, markAsked, markInstallTold, markNotNow, markSwitchedOff, markUnanswered, notificationState, reminderAsk, restUntil, settleUnanswered, type AskKind } from "@/lib/reminder-ask";
import { reminderCopy, type LastTake } from "@/lib/reminder-copy";
import { armedHere, armInTap, readyRegistration, type ArmResult } from "@/lib/reminders";
import type { Cue } from "@/lib/carried-cue";
import { testerNote } from "@/lib/tester-signal";
import { useWindowLabel } from "@/lib/time-label";
import { curly } from "@/lib/typeset";
import { knock } from "@/lib/welcome-steps";

interface ReminderDue {
  kind: AskKind;
  /** the hour first offered: the one already chosen, else this recording's */
  hour: number;
  /** that hour was already chosen (the introduction, Settings, the account) */
  chosen: boolean;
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
    const kind = reminderAsk({
      scored, firstToday, armed: armedHere(prefs), declined: declined(), notifications: notificationState(),
      push: plat.push, ios: plat.ios, standalone: plat.standalone, askedOn: askedOn(), today, restUntil: restUntil(),
      installTold: installTold(), inApp: inAppBrowser(navigator.userAgent) !== null,
      /* the iPhone app's reminder is the phone's own, set in Settings (#570) */
      native: isNativeApp(),
    });
    if (!kind) return;
    const hour = askHour(new Date(startedAt || Date.now()), prefs.reminderHour, prefs);
    setDue({ kind, hour, chosen: prefs.reminderHour === hour, ios: plat.ios, hours: askHours(prefs), reg: null });
    if (kind === "ask") void readyRegistration().then((reg) => setDue((d) => (d ? { ...d, reg } : d)));
    // Once: the recording does not change under its results.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  return due;
}

type Status = "ask" | "saving" | "saved" | "failed" | "denied" | "install";

/** Everything after its first sentence, for a screen whose title is that sentence. */
const rest = (line: string) => line.replace(/^[^.]*\.\s*/, "");

export function ReminderAsk({ due, last, cue, busy = false, onDone }: { due: ReminderDue; /** pressed, and what comes next is still being read */ busy?: boolean; /** the one they have just made, and what they carry out of it: what tomorrow's says is worked out from them (lib/reminder-copy.ts) */ last: LastTake | null; cue: Pick<Cue, "kind" | "word" | "last"> | null; onDone: () => void }) {
  const hourLabel = useWindowLabel();
  const [hour, setHour] = useState(due.hour);
  const [status, setStatus] = useState<Status>(due.kind);
  const head = useRef<HTMLHeadingElement>(null);
  const asks = status === "ask" || status === "saving" || status === "failed";
  useEffect(() => { head.current?.focus({ preventScroll: true }); }, [asks]);
  /* Seen is spent, whatever is pressed. */
  useEffect(() => {
    const today = dayKey(new Date());
    markAsked(today);
    if (due.kind === "ask") markUnanswered(today);
    if (due.kind === "install") { markInstallTold(); testerNote("Reminder: Home Screen steps shown"); }
    // eslint-disable-next-line react-hooks/exhaustive-deps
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
    /* On an iPhone's browser there is nothing to say yes to here, so it is not asked. */
    const title = status === "saved" ? "That’s set" : status === "denied" ? "Notifications are off" : "I can nudge you tomorrow";
    const steps = homeScreenSteps();
    const line = curly(status === "saved" ? `Tomorrow, ${label}. I’ll come and find you.` : status === "denied" ? `${rest(deniedLine(due.ios))} Then I can knock.` : `Only from your Home Screen. ${steps[0].toUpperCase()}${steps.slice(1)}`);
    return (
      <>
        <div data-reminder-ask={status} className="flex min-h-0 flex-1 flex-col overflow-y-auto" style={{ padding: `${TOP} var(--gutter) 18px` }}>
          <h1 ref={head} tabIndex={-1} className="topic" style={{ marginTop: "min(26px, 3cqh)", outline: "none" }}>{title}</h1>
          <p className="tip" role="status" style={{ marginTop: 8, textWrap: "balance" }}>{line}</p>
          <Stand pose={status === "saved" ? "pleased" : "neutral"} arrive={status !== "saved"} />
        </div>
        <Foot><Go key={status} onClick={onDone}>Continue</Go></Foot>
      </>
    );
  }
  /* The same words and the same picture as the introduction's (app/welcome), with what tomorrow's would really say. */
  const { quietFrom, quietTo } = readPrefs();
  const now = new Date();
  const say = `${due.chosen ? "Your reminder isn’t on yet.\n" : ""}${knock({ hour, quietFrom, quietTo, now })?.say ?? ASK_COPY.fresh}`;
  const { title, body } = reminderCopy({ hour, onTime: true, last, cue, day: dayKey(new Date(now.getFullYear(), now.getMonth(), now.getDate() + 1)) });
  return (
    <>
      <div data-reminder-ask={status} className="flex min-h-0 flex-1 flex-col overflow-y-auto" style={{ padding: `${TOP} var(--gutter) 18px` }}>
        <h1 ref={head} tabIndex={-1} className="sr-only">{plainLine(say)}</h1>
        <div aria-hidden="true" style={{ paddingTop: "min(14px, 1.6cqh)" }}><Ask pose="clock" say={say} /></div>
        <div className="rise relative" style={{ "--i": 4 } as CSSProperties}><Notice title={title} body={body} when={label} /></div>
        <label className="choice rise" data-press="" style={{ marginTop: 14, "--i": 6 } as CSSProperties} aria-disabled={status === "saving" || undefined}>
          <span className="min-w-0"><span className="sr-only">{ASK_COPY.picker}</span>{label}</span>
          <span className="aside" aria-hidden="true">Change</span>
          {/* the phone's own wheel */}
          <select data-reminder-hour="" value={hour} disabled={status === "saving"} onChange={(e) => setHour(Number(e.target.value))} className="absolute inset-0 cursor-pointer appearance-none opacity-0">
            {due.hours.map((h) => <option key={h} value={h}>{hourLabel(h)}</option>)}
          </select>
        </label>
        {status === "failed"
          ? <p role="alert" className="tip" style={{ marginTop: 14, fontSize: 16, lineHeight: "24px", color: "var(--bad-ink)" }}>{curly(ASK_COPY.failed)}</p>
          : <p className="tip" style={{ marginTop: 14, fontSize: 16, lineHeight: "24px" }}>Only on a day you haven’t talked yet.</p>}
      </div>
      <Foot>
        <Key data-reminder-remind="" busy={status === "saving"} onClick={remind}>{status === "failed" ? ASK_COPY.retry : ASK_COPY.remind}</Key>
        <Key tone="quiet" busy={busy} onClick={goOn}>{ASK_COPY.notNow}</Key>
      </Foot>
    </>
  );
}
