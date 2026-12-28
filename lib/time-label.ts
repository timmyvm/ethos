import { useCallback, useEffect, useState } from "react";
import { windowHours, windowWords } from "@/lib/send-time";

/**
 * An hour of the day, said the way this device says it (you-21,
 * recording-21, intro-b-19): "9 pm" in Melbourne, "21" in Berlin, "9 PM"
 * in New York. Intl picks the words, so the app never decides whether a
 * person reads a 12 or a 24 hour clock.
 *
 * The server cannot know the device's locale, and a label that differs
 * between the server's HTML and the first client render is a hydration
 * error (#418). So `useHourLabel` says the padded 24 hour form ("21:00"),
 * which reads in every locale, until the component has mounted, and the
 * device's own form after that. Both renders agree, then it settles.
 */

/** "9 pm", "21", "9 PM": the device's hour for `h` (0 to 23). */
export function formatHour(h: number, locale?: string): string {
  return new Intl.DateTimeFormat(locale, { hour: "numeric" }).format(new Date(2000, 0, 1, h));
}

/** The locale-free form both renders can agree on: "09:00", "21:00". */
export function padHour(h: number): string {
  return `${String(h).padStart(2, "0")}:00`;
}

/**
 * A labeller for hours: `padHour` until mounted, `formatHour` after.
 *
 *   const hour = useHourLabel();
 *   <span>{hour(21)}</span>   // "21:00" on the server, "9 pm" on the device
 */
export function useHourLabel(): (h: number) => string {
  const [mounted, setMounted] = useState(false);
  useEffect(() => setMounted(true), []);
  return useCallback((h: number) => (mounted ? formatHour(h) : padHour(h)), [mounted]);
}

/**
 * A clock time, said the way this device says it (the premium-states
 * plan, S1): "3:40 pm" in Melbourne, "15:40" in Berlin, "3:40 PM" in New
 * York. When something comes back is a time on the person's own clock,
 * never "about 5 hours".
 */
export function clockTime(d: Date, locale?: string): string {
  return new Intl.DateTimeFormat(locale, { hour: "numeric", minute: "2-digit" }).format(d);
}

/** The locale-free form both renders can agree on: "09:05", "15:40". */
export function padClock(d: Date): string {
  return `${String(d.getHours()).padStart(2, "0")}:${String(d.getMinutes()).padStart(2, "0")}`;
}

/** A labeller for clock times: `padClock` until mounted, `clockTime` after (as `useHourLabel`). */
export function useClockLabel(): (d: Date) => string {
  const [mounted, setMounted] = useState(false);
  useEffect(() => setMounted(true), []);
  return useCallback((d: Date) => (mounted ? clockTime(d) : padClock(d)), [mounted]);
}

/** Calendar days from `a` to `b` on the device's own calendar (a clock change never counts). */
function daysBetween(a: Date, b: Date): number {
  const day = (d: Date) => Date.UTC(d.getFullYear(), d.getMonth(), d.getDate());
  return Math.round((day(b) - day(a)) / 86_400_000);
}

/**
 * When something is back, said from `now`: "at 3:40 pm" later today,
 * "at midnight" for the next midnight (the free meter's top-up,
 * lib/metering.ts), "tomorrow at 9:05 am", "on Thursday" two to six days
 * on, and the date past that. `clock` says the time ("3:40 pm"; the
 * padded form until mount, `useClockLabel`).
 */
export function backAt(at: Date, now: Date, clock: (d: Date) => string = clockTime, locale?: string): string {
  const days = daysBetween(now, at);
  if (days <= 0) return `at ${clock(at)}`;
  if (days === 1 && at.getHours() === 0 && at.getMinutes() === 0) return "at midnight";
  if (days === 1) return `tomorrow at ${clock(at)}`;
  if (days <= 6) return `on ${new Intl.DateTimeFormat(locale, { weekday: "long" }).format(at)}`;
  return `on ${new Intl.DateTimeFormat(locale, { day: "numeric", month: "long" }).format(at)}`;
}

/** The same for the key under the sentence that has said the day: "Sends at 12:27 am" is one line on the smallest phone, and "Sends tomorrow at 12:27 am" is not. */
export const onKey = (when: string): string => when.replace(/^tomorrow /, "");

/**
 * The reminder's window from its hour (#529): "5 to 7 pm", the hours the
 * push may come in (lib/send-time.ts), less quiet hours.
 */
export function useWindowLabel(quietFrom = 22, quietTo = 7): (h: number) => string {
  const hour = useHourLabel();
  return useCallback((h: number) => windowWords(hour, windowHours(h, quietFrom, quietTo)), [hour, quietFrom, quietTo]);
}
