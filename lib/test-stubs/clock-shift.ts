/**
 * The suite on another day (#812). `ETHOS_TEST_NOW=2027-03-01 npm test`
 * loads this file first (vitest.config.ts): every `Date.now()` and
 * `new Date()` reads that day, and the clock runs on from there as the
 * real one does. A test that pins a fixed date and then reads the real
 * clock (a fixture "a week from today" written as 23 Dec 2026) fails
 * here before it fails on its own on that day.
 *
 * Timers, `performance.now()` and a date given in full are untouched.
 * Fake timers start from the shifted time (vitest reads `Date.now()`
 * when it installs them) and hand it back when they are taken off; a
 * test that mocks Date alone (`vi.setSystemTime` without fake timers)
 * hands back the real Date, so the shift is put back before each test.
 */
import { beforeEach } from "vitest";

const at = Date.parse(process.env.ETHOS_TEST_NOW ?? "");
if (!Number.isFinite(at)) throw new Error(`ETHOS_TEST_NOW is not a date: ${process.env.ETHOS_TEST_NOW}`);

const RealDate = globalThis.Date;
const realNow = RealDate.now;
const offset = at - realNow.call(RealDate);
const shiftedNow = () => realNow.call(RealDate) + offset;

/* `Date.now` is set on Date itself, so a test that spies on it
   (`vi.spyOn(Date, "now")`) replaces the shifted one, as it would the
   real one, and its restore puts the shifted one back. */
RealDate.now = shiftedNow;
const ShiftedDate: DateConstructor = new Proxy(RealDate, {
  construct(target, args, newTarget) {
    return Reflect.construct(target, args.length ? args : [shiftedNow()], newTarget === ShiftedDate ? target : newTarget);
  },
  // `Date()` called bare is today as a string.
  apply() {
    return new RealDate(shiftedNow()).toString();
  },
});

globalThis.Date = ShiftedDate;
beforeEach(() => {
  if (globalThis.Date === RealDate) globalThis.Date = ShiftedDate;
});
