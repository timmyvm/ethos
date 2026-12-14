"use client";

import { useCallback, useEffect, useRef, useState, type ReactNode } from "react";
import { DemosArt } from "@/components/DemosArt";
import { IconCheck, IconChevron } from "@/components/Icon";
import { Overlay, useOverlayClose } from "@/components/ui/Overlay";
import { TapTick } from "@/components/ui/TapTick";
import { dayKey } from "@/lib/challenge";
import { inAppBrowser } from "@/lib/in-app";
import { haptic } from "@/lib/haptics";
import { isNativeApp } from "@/lib/native";
import { prefersReducedMotion, readPrefs } from "@/lib/prefs";
import { saveAccountHour } from "@/lib/reminder-account";
import {
  ASK_COPY,
  askHour,
  askHours,
  askPlatform,
  askedOn,
  askIsMoment,
  clearNotNow,
  declined,
  deniedLine,
  deniedTold,
  installTold,
  markAnswered,
  markAsked,
  markDeniedTold,
  markInstallTold,
  markNotNow,
  markSwitchedOff,
  markUnanswered,
  notificationState,
  reminderAsk,
  restUntil,
  settleUnanswered,
  type AskKind,
} from "@/lib/reminder-ask";
import { armedHere, armInTap, readyRegistration, type ArmResult } from "@/lib/reminders";
import { testerNote } from "@/lib/tester-signal";
import { useWindowLabel } from "@/lib/time-label";
import { ACTION_CLASS } from "@/lib/ui";

type Status = "ask" | "saving" | "saved" | "failed" | "denied" | "install" | "gone";

interface Setup {
  kind: AskKind;
  /** The hour first offered: the one already chosen, else this take's. */
  hour: number;
  /** That hour was already chosen (the introduction, Settings, the account). */
  chosen: boolean;
  ios: boolean;
  hours: number[];
  /**
   * The first time this phone is ever asked (#554, Timothy, 4 Dec: "after
   * the first lesson. ask when. straight away"): its own sheet once the
   * score has landed, Demos with his clock, the hour as the field, one
   * tap. Every ask after it is the quiet line in the cue's slot.
   */
  moment: boolean;
}

/** The score's count, its stars and his line land in about this long; the sheet rises after. */
const MOMENT_AFTER_MS = 2400;
/** A saved reminder says so this long before the sheet goes. */
const SAVED_HOLD_MS = 1500;

/**
 * The reminder ask on the glance (DECISIONS #430): Demos's cue for next
 * time gives its slot to it on the person's first scored take of the
 * day, when this phone has no reminder the server holds
 * (lib/reminder-ask.ts). Grey, never the tap's fill: the screen's one tap
 * stays the way on.
 *
 * `words` is what it puts on screen, so the glance's budget can name it
 * (lib/glance.ts GLANCE_WORDS_ASK); `node` is the slot, or null.
 *
 * `hold` keeps it off screen, and unspent, while another question is
 * open: a tester's glance asks "Did 665 feel right?" first and this
 * after the answer saves, one question at a time (#430 review). Nothing
 * is marked until it shows.
 *
 * The first ask this phone ever shows is not in the slot (#554,
 * `askIsMoment`): `sheet` rises over the glance once the score has
 * landed, and the slot keeps his cue. `defer` holds it while something
 * else is over the glance.
 */
export function useGlanceReminder({
  scored,
  firstToday,
  startedAt,
  compact = false,
  hold = false,
  defer = false,
}: {
  scored: boolean;
  firstToday: boolean;
  /** When this take started (ms), for the hour it offers. */
  startedAt: number;
  /**
   * The glance also holds a tester's question: under 700pt Demos stands
   * beside a narrow bubble, so the tap there is a line of its own words,
   * not a pill (the pill wrapped "Remind me at 3 / pm" and scrolled).
   */
  compact?: boolean;
  /** Another question is open on the glance: wait until it is answered. */
  hold?: boolean;
  /** Something is over the glance (a sheet, a question before the score): the first ask's sheet waits for it. */
  defer?: boolean;
}): { kind: AskKind | null; words: string; node: ReactNode; sheet: ReactNode } {
  /* "Remind me 6 to 8 pm": the window the push comes in (#529). */
  const hourLabel = useWindowLabel();
  const [setup, setSetup] = useState<Setup | null>(null);
  const [status, setStatus] = useState<Status>("ask");
  const [hour, setHour] = useState(0);
  const [reg, setReg] = useState<ServiceWorkerRegistration | null>(null);
  const [shown, setShown] = useState(false);
  /* The first ask's sheet: up, then gone for good once it leaves. */
  const [open, setOpen] = useState(false);
  const [over, setOver] = useState(false);
  /* What the sheet's way out reads: a choice made, or a Not now. */
  const statusRef = useRef<Status>("ask");
  useEffect(() => {
    statusRef.current = status;
  }, [status]);

  /* Decided once, after mount: everything it reads is this phone's. */
  useEffect(() => {
    const prefs = readPrefs();
    const today = dayKey(new Date());
    const plat = askPlatform();
    // A showing on an earlier day that got no tap was a Not now.
    settleUnanswered(today);
    const kind = reminderAsk({
      scored,
      firstToday,
      armed: armedHere(prefs),
      declined: declined(),
      notifications: notificationState(),
      push: plat.push,
      ios: plat.ios,
      standalone: plat.standalone,
      askedOn: askedOn(),
      today,
      restUntil: restUntil(),
      installTold: installTold(),
      deniedTold: deniedTold(),
      inApp: inAppBrowser(navigator.userAgent) !== null,
      // The iPhone app has no reminder to arm yet (#570).
      native: isNativeApp(),
    });
    if (!kind) return;
    const h = askHour(new Date(startedAt || Date.now()), prefs.reminderHour, prefs);
    setSetup({
      kind,
      hour: h,
      chosen: prefs.reminderHour === h,
      ios: plat.ios,
      hours: askHours(prefs),
      moment: askIsMoment(kind, askedOn()),
    });
    setHour(h);
    setStatus(kind);
    if (kind === "ask") {
      // The registration the tap subscribes on, ready before the tap.
      void readyRegistration().then(setReg);
    }
    // Once, on mount: the take does not change under the results.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  /* Marked when it first shows, not when it is decided: a held ask that
     never showed has not spent the day. No hour goes on the account from
     the Safari tab (#430 review): nobody chose it there, and the
     installed app read it back as "picked". */
  /* The first ask rises once the score has landed, and waits while
     anything else is over the glance. */
  useEffect(() => {
    if (!setup?.moment || hold || defer || open || over) return;
    const t = window.setTimeout(() => setOpen(true), prefersReducedMotion() ? 600 : MOMENT_AFTER_MS);
    return () => window.clearTimeout(t);
  }, [setup, hold, defer, open, over]);

  useEffect(() => {
    if (!setup || hold || shown) return;
    if (setup.moment && !open) return;
    setShown(true);
    const today = dayKey(new Date());
    markAsked(today);
    if (setup.kind === "ask") markUnanswered(today);
    if (setup.kind === "install") {
      markInstallTold();
      testerNote("Reminder: Home Screen steps shown");
    }
    if (setup.kind === "denied") {
      markDeniedTold();
      testerNote("Reminder: blocked line shown");
    }
  }, [setup, hold, shown, open]);

  const settle = useCallback((h: number, r: ArmResult) => {
    if (r.ok) {
      clearNotNow();
      markSwitchedOff(false);
      /* Saved is felt as done (#571); a reminder that did not save, as the error. */
      haptic("saved");
      setStatus("saved");
      testerNote(`Reminder: saved for ${h}:00`);
    } else if (r.why === "denied") {
      markDeniedTold();
      setStatus("denied");
      testerNote("Reminder: denied");
    } else if (r.why === "dismissed") {
      setStatus("ask");
      testerNote("Reminder: prompt dismissed");
    } else {
      haptic("error");
      setStatus("failed");
      testerNote(`Reminder: failed, ${r.why}${r.status ? ` ${r.status}` : ""}`);
    }
  }, []);

  /* The tap: armInTap is called before anything is awaited, so the
     subscribe that raises the iPhone's Allow prompt is inside it. */
  const remind = () => {
    const h = hour;
    markAnswered();
    setStatus("saving");
    void armInTap(h, reg, (x) => saveAccountHour(x)).then((r) => settle(h, r));
  };
  const notNow = () => {
    markNotNow(dayKey(new Date()));
    setStatus("gone");
    testerNote("Reminder: not now");
  };

  if (setup?.moment) {
    const label = hourLabel(hour);
    return {
      kind: setup.kind,
      words: "",
      node: null,
      sheet:
        open && !over ? (
          <Overlay
            label={setup.chosen ? ASK_COPY.momentChosen : ASK_COPY.fresh}
            onLeave={() => {
              /* Any way out with nothing chosen (Not now, the scrim, a
                 drag, Escape) is a Not now: it rests as one does. */
              if (statusRef.current === "ask") {
                markNotNow(dayKey(new Date()));
                testerNote("Reminder: not now");
              }
            }}
            onClose={() => {
              setOpen(false);
              setOver(true);
            }}
            className="w-full max-w-[430px]"
          >
            <ReminderMoment
              title={setup.chosen ? ASK_COPY.momentChosen : ASK_COPY.fresh}
              label={label}
              hour={hour}
              hours={setup.hours}
              hourLabel={hourLabel}
              status={status}
              ios={setup.ios}
              onHour={setHour}
              onRemind={remind}
            />
          </Overlay>
        ) : null,
    };
  }
  if (!setup || hold || status === "gone") return { kind: null, words: "", node: null, sheet: null };
  const label = hourLabel(hour);
  const question = setup.chosen ? ASK_COPY.chosen : ASK_COPY.fresh;

  let words = "";
  let node: ReactNode = null;
  if (status === "ask" || status === "saving") {
    words = `${question} ${ASK_COPY.button(label)} ${ASK_COPY.notNow}`;
    /* The hour, as the phone's own picker; `reach` grows its target to 44pt where the glyph is small. */
    const picker = (className: string, size: number, reach = "inset-0") => (
      <label className={`press relative flex items-center justify-center text-stone-500 focus-within:outline-2 focus-within:-outline-offset-2 focus-within:outline-ink ${className}`}>
        <span className="sr-only">{ASK_COPY.picker}</span>
        <IconChevron size={size} />
        <select
          data-reminder-hour
          value={hour}
          disabled={status === "saving"}
          onChange={(e) => setHour(Number(e.target.value))}
          className={`absolute ${reach} cursor-pointer appearance-none opacity-0`}
        >
          {setup.hours.map((h) => (
            <option key={h} value={h}>
              {hourLabel(h)}
            </option>
          ))}
        </select>
      </label>
    );
    node = (
      <div data-reminder-ask className="mt-1.5 flex flex-col items-center font-display [@media(max-height:599px)]:mt-0 [@media(min-height:600px)_and_(max-height:700px)]:mt-1">
        {/* A phone under 700pt keeps the tap and drops the question: the
            tap already says it, and Demos keeps his 88 (the review's floor). */}
        <p className="font-body text-detail leading-[24px] font-normal text-stone-500 [@media(max-height:700px)]:hidden">{question}</p>
        <div
          className={`mt-2 flex flex-wrap items-center justify-center gap-x-1 gap-y-1 [@media(max-height:700px)]:mt-0 ${
            compact ? "[@media(max-height:700px)]:hidden" : ""
          }`}
        >
          {/* One pill read as one sentence: the tap, and the hour it names
              as a picker (the phone's own wheel), split by a hairline. */}
          <div
            className={`flex items-stretch overflow-hidden rounded-tap border border-edge bg-surface ${
              status === "saving" ? "opacity-60" : ""
            }`}
          >
            <button
              type="button"
              data-reminder-remind
              onClick={remind}
              disabled={status === "saving"}
              aria-busy={status === "saving"}
              className="press min-h-11 whitespace-nowrap pl-4 pr-2 text-row"
            >
              {ASK_COPY.button(label)}
            </button>
            {picker("min-h-11 w-10 border-l border-edge", 18)}
          </div>
          {/* Lexend (#557) set "Remind me at 5 to 7 pm" 5px past the row
              at 390; 2px off the pill's end and 8px off the decline's
              sides keep the pair on one line, the decline still 71px.
              The window now drops its "at" ("Remind me 5 to 7 pm",
              ASK_COPY.button), which gives the row more room still. */}
          <button
            type="button"
            onClick={notNow}
            disabled={status === "saving"}
            className="press min-h-11 whitespace-nowrap rounded-tap px-2 text-link text-stone-500"
          >
            {ASK_COPY.notNow}
          </button>
        </div>
        {compact && (
          /* The narrow bubble beside Demos: the same two taps as words in
             his line's grey, each with a 44pt reach of its own. */
          /* On the bubble's own text edge, as its line is (#430 review);
             under 600pt there is no bubble and the line is centred. */
          <p className={`hidden flex-wrap items-center justify-start gap-x-3 self-stretch [@media(max-height:599px)]:justify-center font-body text-detail leading-[24px] text-stone-500 [@media(max-height:599px)]:leading-[20px] [@media(max-height:700px)]:flex ${status === "saving" ? "opacity-60" : ""}`}>
            <span className="inline-flex items-center gap-0.5 whitespace-nowrap">
              <button
                type="button"
                onClick={remind}
                disabled={status === "saving"}
                aria-busy={status === "saving"}
                className="relative font-semibold text-stone-600 underline underline-offset-2 after:absolute after:-inset-x-1 after:-inset-y-[10px] after:content-['']"
              >
                {ASK_COPY.button(label)}
              </button>
              {picker("h-6 w-6 [@media(max-height:599px)]:h-5", 16, "-inset-[10px]")}
            </span>
            {/* The cue's weight: the decline never reads louder than the accept. */}
            <button
              type="button"
              onClick={notNow}
              disabled={status === "saving"}
              className="relative whitespace-nowrap font-normal text-stone-500 after:absolute after:-inset-x-2 after:-inset-y-[10px] after:content-['']"
            >
              {ASK_COPY.notNow}
            </button>
          </p>
        )}
      </div>
    );
  } else if (status === "saved") {
    words = ASK_COPY.saved(label);
    node = (
      <p data-reminder-ask role="status" className="mt-0.5 [@media(max-height:700px)]:mt-0 text-detail leading-[24px] font-normal text-stone-500">
        {ASK_COPY.saved(label)}
      </p>
    );
  } else if (status === "failed") {
    words = `${ASK_COPY.failed} ${ASK_COPY.retry}`;
    /* The cue's own size, so the slot reads as one voice in every state;
       Try again is a new tap, so it can raise the prompt again. */
    node = (
      <p data-reminder-ask role="alert" className="mt-0.5 [@media(max-height:700px)]:mt-0 text-detail leading-[24px] font-normal text-stone-500">
        {ASK_COPY.failed}{" "}
        <button
          type="button"
          onClick={remind}
          className="relative font-semibold text-stone-600 underline underline-offset-2 after:absolute after:-inset-x-2 after:-inset-y-[10px] after:content-['']"
        >
          {ASK_COPY.retry}
        </button>
      </p>
    );
  } else if (status === "denied") {
    words = deniedLine(setup.ios);
    node = (
      <p data-reminder-ask role="status" className="mt-0.5 [@media(max-height:700px)]:mt-0 text-detail leading-[24px] font-normal text-pretty text-stone-500">
        {deniedLine(setup.ios)}
      </p>
    );
  } else if (status === "install") {
    words = `${ASK_COPY.install} ${ASK_COPY.installSteps}`;
    node = (
      <p data-reminder-ask className="mt-0.5 [@media(max-height:700px)]:mt-0 text-detail leading-[24px] font-normal text-pretty text-stone-500">
        {ASK_COPY.install} <span className="font-semibold text-stone-600">{ASK_COPY.installSteps}</span>
      </p>
    );
  }
  return { kind: setup.kind, words, node, sheet: null };
}

/**
 * The first ask's sheet (#554). Demos with his clock, the question, what
 * a reminder does in one line, the hour as the field (the phone's own
 * wheel under it), and one tap. Not now, the scrim, a drag and Escape all
 * leave the same way, and each is a Not now. Saved, it says when the
 * first one comes and goes by itself; the room for the tap is held, so
 * nothing jumps.
 */
function ReminderMoment({
  title,
  label,
  hour,
  hours,
  hourLabel,
  status,
  ios,
  onHour,
  onRemind,
}: {
  title: string;
  label: string;
  hour: number;
  hours: number[];
  hourLabel: (h: number) => string;
  status: Status;
  ios: boolean;
  onHour: (h: number) => void;
  onRemind: () => void;
}) {
  const close = useOverlayClose(() => {});
  useEffect(() => {
    if (status !== "saved") return;
    const t = window.setTimeout(close, SAVED_HOLD_MS);
    return () => window.clearTimeout(t);
  }, [status, close]);
  const saving = status === "saving";
  const denied = status === "denied";
  return (
    <div
      data-reminder-moment
      className="elev-3 w-full max-w-[430px] rounded-t-sheet bg-raised px-6 pb-[max(1.25rem,env(safe-area-inset-bottom))] pt-2"
    >
      <div aria-hidden className="mx-auto h-1 w-10 rounded-full bg-stone-300" />
      <div className="mt-3 flex justify-center">
        <DemosArt pose="clock" size={120} pop halo={{ tone: "sky", kind: "coin" }} />
      </div>
      <h2 className="font-display mt-4 text-center text-title font-extrabold text-balance">{title}</h2>
      <p className="mx-auto mt-1.5 max-w-[30ch] text-center text-read text-balance text-stone-600">
        {denied ? deniedLine(ios) : ASK_COPY.momentLine}
      </p>
      {!denied && (
        /* The hour is the field: the window the push comes in, as the
           phone's own wheel. Disabled once it is saving or saved. */
        <label
          className={`press relative mt-5 flex min-h-14 items-center justify-center gap-1.5 rounded-control border border-edge bg-surface font-display text-detail font-bold focus-within:outline-2 focus-within:-outline-offset-2 focus-within:outline-ink ${
            saving || status === "saved" ? "opacity-60" : ""
          }`}
        >
          <span className="sr-only">{ASK_COPY.picker}</span>
          <span aria-hidden>{label}</span>
          <span aria-hidden className="text-stone-500">
            <IconChevron size={18} />
          </span>
          <select
            data-reminder-hour
            value={hour}
            disabled={saving || status === "saved"}
            onChange={(e) => onHour(Number(e.target.value))}
            className="absolute inset-0 cursor-pointer appearance-none opacity-0"
          >
            {hours.map((h) => (
              <option key={h} value={h}>
                {hourLabel(h)}
              </option>
            ))}
          </select>
        </label>
      )}
      {status === "failed" && (
        <p role="alert" className="mt-3 text-center text-detail text-stone-500">
          {ASK_COPY.failed}
        </p>
      )}
      <div className="mt-4">
        {status === "saved" ? (
          <p role="status" className="flex min-h-12 items-center justify-center gap-2 font-display text-detail font-bold">
            <IconCheck size={20} />
            {ASK_COPY.saved(label)}
          </p>
        ) : denied ? (
          <button type="button" onClick={close} className={`${ACTION_CLASS} relative`}>
            {ASK_COPY.done}
            <TapTick moment="primary" />
          </button>
        ) : (
          <button
            type="button"
            data-reminder-remind
            onClick={onRemind}
            disabled={saving}
            aria-busy={saving}
            className={`${ACTION_CLASS} relative ${saving ? "opacity-60" : ""}`}
          >
            {status === "failed" ? ASK_COPY.retry : ASK_COPY.remind}
            {!saving && <TapTick moment="primary" />}
          </button>
        )}
        {/* Not now's row is held when it goes, so the sheet never shrinks under a finger. */}
        <button
          type="button"
          onClick={close}
          disabled={saving}
          className={`press mt-1 min-h-11 w-full text-link font-semibold text-stone-500 ${
            status === "saved" || denied ? "invisible" : ""
          }`}
        >
          {ASK_COPY.notNow}
        </button>
      </div>
    </div>
  );
}
