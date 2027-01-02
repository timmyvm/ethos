/**
 * The evening the pictures are of: the last Sunday there has been that was the fifteenth or later, at ten
 * past seven in Melbourne. Her first week ends on it (marketing/store/screens.mjs), so whenever the
 * pictures are taken the Log has one month's name over one month's days, and every day in it is one the
 * free plan opens.
 *
 * It is imported before anything else the camera uses: the app's stand-in server dates her recordings as
 * it loads. The phone is moved to the same evening (`moved`, in the page, before the app's own scripts).
 */
const parts = (z) => Object.fromEntries(new Intl.DateTimeFormat("en-AU", { timeZone: "Australia/Melbourne", year: "numeric", month: "numeric", day: "numeric", hour: "numeric", minute: "numeric", hourCycle: "h23" }).formatToParts(z).map((p) => [p.type, Number(p.value)]));
const p = parts(new Date()), here = Date.UTC(p.year, p.month - 1, p.day, p.hour, p.minute);
const then = new Date(Date.UTC(p.year, p.month - 1, p.day, 19, 10));
do then.setUTCDate(then.getUTCDate() - 1); while (then.getUTCDay() !== 0 || then.getUTCDate() < 15);

/** how far that is from now, in milliseconds: less than nothing, because it has been */
export const AWAY = then.getTime() - here;

/** Move every clock that says the date. The ones that only say how long something took are left alone. */
export function moved(away) {
  const Real = Date, now = Real.now.bind(Real);
  Real.now = () => now() + away;
  globalThis.Date = new Proxy(Real, { construct: (D, args, as) => Reflect.construct(D, args.length ? args : [D.now()], as) });
}
moved(AWAY);
