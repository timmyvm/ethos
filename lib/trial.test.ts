import { describe, expect, it } from "vitest";
import type { StoreIntroOffer, StoreProduct, TrialFacts } from "./native-store";
import {
  CANCEL_MARGIN_MS,
  REMINDER_HOUR,
  REMINDER_MIN_LEAD_MS,
  cancelBy,
  cancelByLabel,
  lengthOf,
  parseIsoPeriod,
  reminderAt,
  rowTrialEnd,
  sandboxTrialRow,
  shownEnd,
  trialDay,
  trialEnd,
  trialOffer,
  trialSpan,
  type TrialLength,
} from "./trial";

/*
 * The free trial's dates (docs/paywall-v2/plan.md, 4.1). Instants are
 * written with their offset ("2026-12-16T10:00:00+11:00" is Wed 16 Dec,
 * 10 am in Melbourne), and a result is read back through Intl alone, so
 * nothing here leans on lib/trial.ts to check lib/trial.ts.
 */

const MEL = "Australia/Melbourne";
const SYD = "Australia/Sydney";
const H = 3_600_000;
const D = 24 * H;
const at = (iso: string) => Date.parse(iso);

const parts = (zone: string, t: number) => {
  const f = new Intl.DateTimeFormat("en-US", {
    timeZone: zone,
    hourCycle: "h23",
    weekday: "short",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
  });
  const p = Object.fromEntries(f.formatToParts(t).map((x) => [x.type, x.value]));
  return p as Record<"weekday" | "year" | "month" | "day" | "hour" | "minute", string>;
};
/** "Mon 2026-12-21 09:00" in `zone`. */
const clock = (zone: string, t: number | Date | null) => {
  if (t === null) return null;
  const p = parts(zone, typeof t === "number" ? t : t.getTime());
  return `${p.weekday} ${p.year}-${p.month}-${p.day} ${p.hour}:${p.minute}`;
};

const WEEK: StoreIntroOffer = { price: 0, priceString: "A$0.00", paymentMode: 0, periods: 1, period: { unit: "week", count: 1 } };
const product = (intro: StoreIntroOffer | null, introEligibility: 0 | 1 | 2): Pick<StoreProduct, "intro" | "introEligibility"> => ({
  intro,
  introEligibility,
});
const DAYS = (count: number): TrialLength => ({ unit: "day", count });
const MONTH: TrialLength = { unit: "month", count: 1 };

describe("trialOffer: a free trial only at price 0 with eligibility 2 (plan 3.4, 5.2)", () => {
  it("reads each eligibility StoreKit answers", () => {
    expect(trialOffer(product(WEEK, 2))).toEqual({ intro: WEEK, length: DAYS(7) });
    // Ineligible, and unknown: v1's terms, and we never say why.
    expect(trialOffer(product(WEEK, 1))).toBeNull();
    expect(trialOffer(product(WEEK, 0))).toBeNull();
  });

  it("decides on the price, never the payment mode (R5): mode 0 and 2 read the same at price 0", () => {
    expect(trialOffer(product({ ...WEEK, paymentMode: 0 }, 2))?.length).toEqual(DAYS(7));
    expect(trialOffer(product({ ...WEEK, paymentMode: 2 }, 2))?.length).toEqual(DAYS(7));
    expect(trialOffer(product({ ...WEEK, paymentMode: -1 }, 2))?.length).toEqual(DAYS(7));
    // A paid introductory price is no free trial, whatever its mode says.
    expect(trialOffer(product({ ...WEEK, price: 1.99, priceString: "A$1.99", paymentMode: 0 }, 2))).toBeNull();
  });

  it("has none without an offer, or without a product", () => {
    expect(trialOffer(product(null, 2))).toBeNull();
    expect(trialOffer(product(null, 0))).toBeNull();
    expect(trialOffer(null)).toBeNull();
    expect(trialOffer(undefined)).toBeNull();
  });

  it("reads all four units, a week as 7 days", () => {
    const of = (period: StoreIntroOffer["period"], periods = 1) => trialOffer(product({ ...WEEK, period, periods }, 2))?.length;
    expect(of({ unit: "day", count: 3 })).toEqual(DAYS(3));
    expect(of({ unit: "week", count: 1 })).toEqual(DAYS(7));
    expect(of({ unit: "week", count: 2 })).toEqual(DAYS(14));
    expect(of({ unit: "week", count: 1 }, 2)).toEqual(DAYS(14));
    expect(of({ unit: "month", count: 1 })).toEqual(MONTH);
    expect(of({ unit: "year", count: 1 })).toEqual({ unit: "year", count: 1 });
  });

  it("is the no-trial shelf for a unit it can't read (that would be a bug, so it is tested)", () => {
    const odd = { ...WEEK, period: { unit: "fortnight", count: 1 } } as unknown as StoreIntroOffer;
    expect(trialOffer(product(odd, 2))).toBeNull();
    expect(trialOffer(product({ ...WEEK, period: { unit: "week", count: 0 } }, 2))).toBeNull();
    expect(trialOffer(product({ ...WEEK, periods: 0 }, 2))).toBeNull();
    expect(lengthOf({ unit: "day", count: 1.5 })).toBeNull();
  });

  it("reads Apple's ISO periods, one unit only", () => {
    expect(parseIsoPeriod("P1W")).toEqual(DAYS(7));
    expect(parseIsoPeriod("P3D")).toEqual(DAYS(3));
    expect(parseIsoPeriod("P2W")).toEqual(DAYS(14));
    expect(parseIsoPeriod("P1M")).toEqual(MONTH);
    expect(parseIsoPeriod("P1Y")).toEqual({ unit: "year", count: 1 });
    expect(parseIsoPeriod("P0Y1M")).toEqual(MONTH);
    for (const bad of ["P1Y2M", "P0D", "P", "1W", "PT24H", "", null, undefined]) expect(parseIsoPeriod(bad)).toBeNull();
  });
});

/** Wed 16 Dec 2026, 10 am in Melbourne. */
const BOUGHT = at("2026-12-16T10:00:00+11:00");

describe("trialEnd: now plus the trial", () => {
  it("adds the four periods; 7 days is 168 hours", () => {
    expect(clock(MEL, trialEnd(DAYS(3), BOUGHT, MEL))).toBe("Sat 2026-12-19 10:00");
    expect(trialEnd(DAYS(7), BOUGHT, MEL)!.getTime() - BOUGHT).toBe(168 * H);
    expect(clock(MEL, trialEnd(DAYS(7), BOUGHT, MEL))).toBe("Wed 2026-12-23 10:00");
    expect(clock(MEL, trialEnd(DAYS(14), BOUGHT, MEL))).toBe("Wed 2026-12-30 10:00");
    expect(clock(MEL, trialEnd(MONTH, BOUGHT, MEL))).toBe("Sat 2027-01-16 10:00");
    // A TrialOffer is read for its length.
    expect(trialEnd({ intro: WEEK, length: DAYS(7) }, BOUGHT, MEL)!.getTime()).toBe(BOUGHT + 168 * H);
    expect(trialEnd({ unit: "week", count: 1 }, BOUGHT, MEL)!.getTime()).toBe(BOUGHT + 168 * H);
  });

  it("rolls into the new year", () => {
    expect(clock(MEL, trialEnd(DAYS(7), at("2026-12-28T10:00:00+11:00"), MEL))).toBe("Mon 2027-01-04 10:00");
  });

  it("takes the earlier of the calendar week and 168 hours across a clock change", () => {
    // Sydney springs forward on Sun 3 Oct 2027: that calendar week is 167 hours.
    const oct = at("2027-10-02T10:00:00+10:00");
    expect(trialEnd(DAYS(7), oct, SYD)!.getTime() - oct).toBe(167 * H);
    expect(clock(SYD, trialEnd(DAYS(7), oct, SYD))).toBe("Sat 2027-10-09 10:00");
    // It falls back on Sun 4 Apr 2027: that calendar week is 169, so 168 is the earlier.
    const apr = at("2027-04-03T10:00:00+11:00");
    expect(trialEnd(DAYS(7), apr, SYD)!.getTime() - apr).toBe(168 * H);
    expect(clock(SYD, trialEnd(DAYS(7), apr, SYD))).toBe("Sat 2027-04-10 09:00");
  });

  it("clamps a month to its last day, on the device's calendar and on UTC's, and takes the earlier", () => {
    // 31 Jan in Melbourne is still 30 Jan in UTC: a month on is 28 Feb in Melbourne, 1 Mar there by UTC's.
    expect(clock(MEL, trialEnd(MONTH, at("2027-01-31T10:00:00+11:00"), MEL))).toBe("Sun 2027-02-28 10:00");
  });

  it("answers null for a start it can't read", () => {
    expect(trialEnd(DAYS(7), NaN, MEL)).toBeNull();
    expect(trialEnd({ unit: "week", count: 0 }, BOUGHT, MEL)).toBeNull();
  });
});

const cancelOn = (zone: string, length: TrialLength, bought: number) => {
  const c = cancelBy(trialEnd(length, bought, zone)!, bought, zone);
  return c && cancelByLabel(c, bought, zone);
};

describe("cancelBy: the latest local date whose next midnight is at or before the end less 25 hours", () => {
  it("gives each period's date, in the words the sheet uses", () => {
    expect(cancelOn(MEL, DAYS(3), BOUGHT)).toBe("Thu 17 Dec");
    expect(cancelOn(MEL, DAYS(7), BOUGHT)).toBe("Mon 21 Dec");
    expect(cancelOn(MEL, DAYS(14), BOUGHT)).toBe("Mon 28 Dec");
    expect(cancelOn(MEL, MONTH, BOUGHT)).toBe("Thu 14 Jan");
    // A purchase on 28 Dec gives a January date.
    expect(cancelOn(MEL, DAYS(7), at("2026-12-28T10:00:00+11:00"))).toBe("Sat 2 Jan");
  });

  it("answers the start of that local day", () => {
    const c = cancelBy(BOUGHT + 7 * D, BOUGHT, MEL);
    expect(clock(MEL, c)).toBe("Mon 2026-12-21 00:00");
    // Its next midnight is 34 hours before the end: acting on any part of it is more than 24 hours ahead.
    expect(BOUGHT + 7 * D - (c!.getTime() + D)).toBe(34 * H);
  });

  it("purchases at 23:59 and 00:01 either side of a midnight", () => {
    expect(cancelOn(MEL, DAYS(7), at("2026-12-16T23:59:00+11:00"))).toBe("Mon 21 Dec");
    expect(cancelOn(MEL, DAYS(7), at("2026-12-17T00:01:00+11:00"))).toBe("Mon 21 Dec");
    // An hour later the limit has crossed Wednesday's midnight.
    expect(cancelOn(MEL, DAYS(7), at("2026-12-17T01:01:00+11:00"))).toBe("Tue 22 Dec");
  });

  it("holds across Sydney's switch back in April (first Sunday), a 25-hour day", () => {
    // 00:15 on Sun 4 Apr 2027, before the clocks go back at 3.
    expect(cancelOn(SYD, DAYS(7), at("2027-04-04T00:15:00+11:00"))).toBe("Thu 8 Apr");
    expect(cancelOn(SYD, DAYS(7), at("2027-04-03T23:59:00+11:00"))).toBe("Thu 8 Apr");
    expect(cancelOn(SYD, DAYS(7), at("2027-04-04T00:01:00+11:00"))).toBe("Thu 8 Apr");
    expect(cancelOn(SYD, DAYS(7), at("2027-04-04T02:30:00+10:00"))).toBe("Fri 9 Apr");
  });

  it("holds across Sydney's switch forward in October (first Sunday), a 23-hour day", () => {
    expect(cancelOn(SYD, DAYS(7), at("2027-10-02T10:00:00+10:00"))).toBe("Thu 7 Oct");
    expect(cancelOn(SYD, DAYS(7), at("2027-10-02T23:59:00+10:00"))).toBe("Thu 7 Oct");
    // By 168 hours this would be Fri 8 Oct, with a minute to spare if Apple counts the calendar week.
    expect(cancelOn(SYD, DAYS(7), at("2027-10-03T00:01:00+10:00"))).toBe("Thu 7 Oct");
  });

  it("is never before today: no date at all, so no line and no reminder", () => {
    // An end a day away would give yesterday.
    expect(cancelBy(BOUGHT + D, BOUGHT, MEL)).toBeNull();
    // Today itself is still said; the boundary is the limit crossing today's midnight.
    expect(clock(MEL, cancelBy(BOUGHT + 2 * D, BOUGHT, MEL))).toBe("Wed 2026-12-16 00:00");
    expect(cancelBy(at("2026-12-18T00:59:00+11:00"), BOUGHT, MEL)).toBeNull();
    expect(clock(MEL, cancelBy(at("2026-12-18T01:00:00+11:00"), BOUGHT, MEL))).toBe("Wed 2026-12-16 00:00");
    expect(clock(MEL, cancelBy(BOUGHT + 3 * D, BOUGHT, MEL))).toBe("Thu 2026-12-17 00:00");
    expect(cancelBy(NaN, BOUGHT, MEL)).toBeNull();
  });

  it("uses the margin it names", () => {
    expect(CANCEL_MARGIN_MS).toBe(25 * H);
  });
});

describe("cancelByLabel: weekday and shortDate", () => {
  it("adds the year more than 300 days out (lib/plan-view.ts shortDate)", () => {
    const year = cancelBy(trialEnd({ unit: "year", count: 1 }, BOUGHT, MEL)!, BOUGHT, MEL)!;
    expect(cancelByLabel(year, BOUGHT, MEL)).toBe("Tue 14 Dec 2027");
    expect(cancelByLabel(at("2027-10-01T12:00:00+10:00"), BOUGHT, MEL)).toBe("Fri 1 Oct");
  });

  it("reads the date in the zone it is given, so {endShort} is the end's own local date", () => {
    const end = at("2026-12-23T10:00:00+11:00");
    expect(cancelByLabel(end, BOUGHT, MEL)).toBe("Wed 23 Dec");
    expect(cancelByLabel(end, BOUGHT, "America/Los_Angeles")).toBe("Tue 22 Dec");
    expect(cancelByLabel(NaN, BOUGHT, MEL)).toBe("");
  });
});

describe("reminderAt: 9 am on the cancel-by date", () => {
  const day = cancelBy(BOUGHT + 7 * D, BOUGHT, MEL)!;

  it("rings at 9 local", () => {
    expect(REMINDER_HOUR).toBe(9);
    expect(clock(MEL, reminderAt(day, BOUGHT, MEL))).toBe("Mon 2026-12-21 09:00");
  });

  it("books nothing less than an hour away", () => {
    const nine = at("2026-12-21T09:00:00+11:00");
    expect(REMINDER_MIN_LEAD_MS).toBe(H);
    expect(reminderAt(day, nine - 30 * 60_000, MEL)).toBeNull();
    expect(reminderAt(day, nine - H + 1, MEL)).toBeNull();
    expect(reminderAt(day, nine + H, MEL)).toBeNull();
    expect(reminderAt(day, nine - H, MEL)?.getTime()).toBe(nine);
    expect(reminderAt(day, nine - 61 * 60_000, MEL)?.getTime()).toBe(nine);
  });

  it("finds 9 on a day a clock changes", () => {
    const sunday = at("2027-04-04T00:00:00+11:00");
    expect(clock(SYD, reminderAt(sunday, sunday - 2 * D, SYD))).toBe("Sun 2027-04-04 09:00");
    expect(reminderAt(sunday, sunday - 2 * D, SYD)!.getTime()).toBe(at("2027-04-04T09:00:00+10:00"));
  });
});

const trialFacts = (over: Partial<TrialFacts>): TrialFacts => ({
  offer: "free_trial",
  expiresAt: "2026-12-22T23:00:00.000Z",
  purchasedAt: "2026-12-15T23:00:00.000Z",
  offerPeriod: "P1W",
  environment: "Production",
  ...over,
});
const PURCHASED = at("2026-12-15T23:00:00.000Z");

describe("shownEnd: Apple's end, or a customer's where Sandbox shortened it (plan 4.1, R13)", () => {
  it("is Apple's signed expiresAt in Production", () => {
    expect(shownEnd(trialFacts({}), null, MEL)!.toISOString()).toBe("2026-12-22T23:00:00.000Z");
    const odd = trialFacts({ expiresAt: "2026-12-22T23:00:07.000Z" });
    expect(shownEnd(odd, null, MEL)!.toISOString()).toBe("2026-12-22T23:00:07.000Z");
  });

  it("a 3-minute Sandbox expiry and a 1-day TestFlight expiry both give purchasedAt plus 7 days", () => {
    const week = PURCHASED + 7 * D;
    const sandbox = trialFacts({ environment: "Sandbox", expiresAt: "2026-12-15T23:03:00.000Z" });
    const testflight = trialFacts({ environment: "Sandbox", expiresAt: "2026-12-16T23:00:00.000Z" });
    expect(shownEnd(sandbox, null, MEL)!.getTime()).toBe(week);
    expect(shownEnd(testflight, null, MEL)!.getTime()).toBe(week);
    // A period that ran plainly short is recomputed in any environment.
    expect(shownEnd(trialFacts({ expiresAt: "2026-12-16T23:00:00.000Z" }), null, MEL)!.getTime()).toBe(week);
    // And the cancel-by the reviewer reads is a customer's, never one already gone.
    const now = PURCHASED + 5 * 60_000;
    for (const t of [sandbox, testflight]) {
      const c = cancelBy(shownEnd(t, null, MEL)!, now, MEL);
      expect(cancelByLabel(c!, now, MEL)).toBe("Mon 21 Dec");
    }
  });

  it("never shows a Sandbox cancel-by before today", () => {
    const old = trialFacts({ environment: "Sandbox", expiresAt: "2026-12-15T23:03:00.000Z" });
    expect(cancelBy(shownEnd(old, null, MEL)!, PURCHASED + 6 * D, MEL)).toBeNull();
  });

  it("takes the period StoreKit showed when the route sent none", () => {
    const facts = trialFacts({ environment: "Sandbox", expiresAt: "2026-12-15T23:03:00.000Z", offerPeriod: null });
    expect(shownEnd(facts, { unit: "week", count: 1 }, MEL)!.getTime()).toBe(PURCHASED + 7 * D);
    expect(shownEnd(facts, DAYS(3), MEL)!.getTime()).toBe(PURCHASED + 3 * D);
    // With no period at all, a Sandbox end can't be known: no date rather than a wrong one.
    expect(shownEnd(facts, null, MEL)).toBeNull();
    // In Production Apple's own end still stands.
    expect(shownEnd(trialFacts({ offerPeriod: null }), null, MEL)!.toISOString()).toBe("2026-12-22T23:00:00.000Z");
  });

  it("follows the server, never the shelf: a paid answer is no trial, whatever the shelf showed", () => {
    // The shelf read eligibility 2 and showed a week; Apple charged.
    const shelf = trialOffer(product(WEEK, 2))!;
    expect(shownEnd(trialFacts({ offer: "none", offerPeriod: null }), shelf.length, MEL)).toBeNull();
    // The shelf read eligibility 0 (unknown) and showed none; Apple gave the free week.
    expect(trialOffer(product(WEEK, 0))).toBeNull();
    expect(shownEnd(trialFacts({}), null, MEL)!.toISOString()).toBe("2026-12-22T23:00:00.000Z");
    expect(shownEnd(null)).toBeNull();
    expect(shownEnd(undefined)).toBeNull();
  });

  it("answers null when Production sent neither an end nor a start", () => {
    expect(shownEnd(trialFacts({ expiresAt: null, purchasedAt: null }), null, MEL)).toBeNull();
    expect(shownEnd(trialFacts({ expiresAt: null }), null, MEL)!.getTime()).toBe(PURCHASED + 7 * D);
  });
});

/* ---- the property: every zone with a clock change --------------------------------- */

/*
 * An absolute-time model of each zone, built apart from lib/trial.ts:
 * Intl's offset sampled every two days across the window, each change
 * found to the second by bisection, then held as a table. Local dates,
 * midnights and calendar weeks are read off the table by arithmetic.
 */
type Seg = { from: number; offset: number };

const WINDOW_START = Date.UTC(2026, 9, 1);
const WINDOW_END = Date.UTC(2028, 3, 1);
const YEAR_START = Date.UTC(2027, 0, 1);
const YEAR_END = Date.UTC(2028, 0, 1);

function intlOffset(f: Intl.DateTimeFormat, t: number): number {
  const p: Record<string, number> = {};
  for (const x of f.formatToParts(t)) if (x.type !== "literal") p[x.type] = Number(x.value);
  return Date.UTC(p.year, p.month - 1, p.day, p.hour, p.minute, p.second) - Math.floor(t / 1000) * 1000;
}

const fmt = (zone: string) =>
  new Intl.DateTimeFormat("en-US", { timeZone: zone, hourCycle: "h23", year: "numeric", month: "numeric", day: "numeric", hour: "numeric", minute: "numeric", second: "numeric" });

function tableOf(zone: string): Seg[] {
  const f = fmt(zone);
  const segs: Seg[] = [{ from: -Infinity, offset: intlOffset(f, WINDOW_START) }];
  let last = WINDOW_START;
  for (let t = WINDOW_START + 2 * D; t <= WINDOW_END; t += 2 * D) {
    const o = intlOffset(f, t);
    const prev = segs[segs.length - 1].offset;
    if (o !== prev) {
      let lo = last;
      let hi = t;
      while (hi - lo > 1000) {
        const mid = lo + Math.floor((hi - lo) / 2000) * 1000;
        if (intlOffset(f, mid) === prev) lo = mid;
        else hi = mid;
      }
      segs.push({ from: hi, offset: o });
    }
    last = t;
  }
  return segs;
}

function offsetIn(segs: Seg[], t: number): number {
  let o = segs[0].offset;
  for (const s of segs) {
    if (s.from <= t) o = s.offset;
    else break;
  }
  return o;
}
const wallIn = (segs: Seg[], t: number) => t + offsetIn(segs, t);
/** The local date at `t`, as the UTC midnight that names it. */
const dayIn = (segs: Seg[], t: number) => Math.floor(wallIn(segs, t) / D) * D;

/** Every instant the clock passes wall time `w` going forward. */
function passings(segs: Seg[], w: number): number[] {
  const out: number[] = [];
  segs.forEach((s, i) => {
    const next = segs[i + 1]?.from ?? Infinity;
    const t = w - s.offset;
    const droppedOnto = i > 0 && t === s.from && s.from - 1 + segs[i - 1].offset >= w;
    if (t >= s.from && t < next && !droppedOnto) out.push(t);
    if (i > 0 && s.from - 1 + segs[i - 1].offset < w && s.from + s.offset > w) out.push(s.from);
  });
  return out.sort((a, b) => a - b);
}
/** The day named by midnight `day` ends when the clock last passes the next midnight. */
const nextMidnight = (segs: Seg[], day: number) => passings(segs, day + D).at(-1)!;
const startOf = (segs: Seg[], day: number) => passings(segs, day)[0];

/** `length` added on the zone's calendar, by the table, and in absolute time. */
function modelEnds(segs: Seg[], bought: number, length: TrialLength): number[] {
  const wall = wallIn(segs, bought);
  const w = new Date(wall);
  const plus = (y: number, m: number, d: number) => {
    if (length.unit === "day") return Date.UTC(y, m, d + length.count);
    const months = m + (length.unit === "year" ? 12 : 1) * length.count;
    const yy = y + Math.floor(months / 12);
    const mm = months % 12;
    return Date.UTC(yy, mm, Math.min(d, new Date(Date.UTC(yy, mm + 1, 0)).getUTCDate()));
  };
  const time = wall - Math.floor(wall / D) * D;
  const local = passings(segs, plus(w.getUTCFullYear(), w.getUTCMonth(), w.getUTCDate()) + time)[0];
  const u = new Date(bought);
  const utc = plus(u.getUTCFullYear(), u.getUTCMonth(), u.getUTCDate()) + (bought - Math.floor(bought / D) * D);
  return [local, utc];
}

/** One case: what's wrong with cancelBy(end), or null. `others` are ends Apple might count instead. */
function fault(zone: string, segs: Seg[], end: number, now: number, others: number[] = []): string | null {
  const c = cancelBy(end, now, zone);
  const where = `${zone} end ${new Date(end).toISOString()} now ${new Date(now).toISOString()}`;
  if (!c) return `${where}: no date`;
  const t = c.getTime();
  const day = dayIn(segs, t);
  if (startOf(segs, day) !== t) return `${where}: ${c.toISOString()} is not the start of its day`;
  const midnight = nextMidnight(segs, day);
  if (midnight > end - 24 * H) return `${where}: next midnight ${new Date(midnight).toISOString()} is within 24 hours of the end`;
  if (midnight > end - CANCEL_MARGIN_MS) return `${where}: next midnight is within 25 hours of the end`;
  if (nextMidnight(segs, day + D) <= end - CANCEL_MARGIN_MS) return `${where}: a later day also qualifies`;
  for (const o of others) if (midnight > o - 24 * H) return `${where}: within 24 hours of ${new Date(o).toISOString()}`;
  if (day < dayIn(segs, now)) return `${where}: before today`;
  return null;
}

const zones = (Intl as unknown as { supportedValuesOf(key: string): string[] }).supportedValuesOf("timeZone");
const tables = new Map(zones.map((z) => [z, tableOf(z)]));
const changesIn2027 = (segs: Seg[]) => segs.filter((s) => s.from >= YEAR_START && s.from < YEAR_END).map((s) => s.from);
const changing = zones.filter((z) => changesIn2027(tables.get(z)!).length > 0);

/** A seeded generator, so a failure is the same failure every run. */
function rng(seed: number) {
  let a = seed;
  return () => {
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

describe("rowTrialEnd: a Sandbox trial row on a plan surface reads a customer's end, as the sheet does (#779)", () => {
  const row = (over: Record<string, unknown> = {}) => ({
    environment: "Sandbox",
    in_trial: true,
    trial_started_at: new Date(PURCHASED).toISOString(),
    // Apple's own end in Sandbox: a week run in 3 minutes.
    expires_at: new Date(PURCHASED + 3 * 60_000).toISOString(),
    ...over,
  });

  it("is the trial's start plus the offer's period, so Settings, Plan says the date the sheet said", () => {
    const end = rowTrialEnd(row(), { unit: "week", count: 1 }, MEL)!;
    expect(end.getTime()).toBe(PURCHASED + 7 * D);
    const now = PURCHASED + 2 * 60_000;
    expect(cancelByLabel(cancelBy(end, now, MEL)!, now, MEL)).toBe("Mon 21 Dec");
    // The same date the sheet's "You’re in" reads from the verify answer.
    const sheet = shownEnd(trialFacts({ environment: "Sandbox", expiresAt: "2026-12-15T23:03:00.000Z", offerPeriod: null }), { unit: "week", count: 1 }, MEL)!;
    expect(end.getTime()).toBe(sheet.getTime());
  });

  it("asks for the period only for a running Sandbox trial with its start", () => {
    expect(sandboxTrialRow(row())).toBe(true);
    expect(sandboxTrialRow(row({ environment: "Production" }))).toBe(false);
    expect(sandboxTrialRow(row({ in_trial: false }))).toBe(false);
    expect(sandboxTrialRow(row({ in_trial: undefined }))).toBe(false);
    expect(sandboxTrialRow(row({ trial_started_at: null }))).toBe(false);
    for (const r of [null, undefined, "billed"] as const) expect(sandboxTrialRow(r)).toBe(false);
  });

  it("is null for any other row, or with no period: then Apple's own end stands", () => {
    expect(rowTrialEnd(row({ environment: "Production" }), { unit: "week", count: 1 }, MEL)).toBeNull();
    expect(rowTrialEnd(row({ in_trial: false }), { unit: "week", count: 1 }, MEL)).toBeNull();
    expect(rowTrialEnd(row(), null, MEL)).toBeNull();
    expect(rowTrialEnd("billed", { unit: "week", count: 1 }, MEL)).toBeNull();
    expect(rowTrialEnd(undefined, { unit: "week", count: 1 }, MEL)).toBeNull();
  });
});

describe("the property: the next local midnight after cancelBy is at or before the end less 24 hours", () => {
  it("has a model that agrees with Intl, over every zone that changes its clocks", () => {
    // A runtime without the time zone data would pass the rest vacuously.
    expect(changing.length).toBeGreaterThan(100);
    // Sydney and Melbourne; London; Troll, whose clocks move two hours; and
    // the zones whose midnight itself is skipped or repeated (Cairo, Beirut,
    // Santiago, Havana, the Azores), where "next midnight" is hardest to find.
    expect(changing).toEqual(
      expect.arrayContaining([SYD, MEL, "Europe/London", "Antarctica/Troll", "Africa/Cairo", "Asia/Beirut", "America/Santiago", "America/Havana", "Atlantic/Azores"])
    );
    const random = rng(7);
    for (const z of changing) {
      const f = fmt(z);
      for (let i = 0; i < 20; i++) {
        const t = WINDOW_START + Math.floor(random() * (WINDOW_END - WINDOW_START));
        expect(offsetIn(tables.get(z)!, t), z).toBe(intlOffset(f, t));
      }
    }
  });

  it("holds within 2 hours either side of every 2027 change, in every such zone", () => {
    const faults: string[] = [];
    let cases = 0;
    for (const z of changing) {
      const segs = tables.get(z)!;
      for (const change of changesIn2027(segs)) {
        for (let k = -8; k <= 8; k++) {
          const s = change + k * 15 * 60_000;
          // Bought at s: the end trialEnd gives, checked against both ways Apple might count.
          const end = trialEnd(DAYS(7), s, z)!.getTime();
          const [local, utc] = modelEnds(segs, s, DAYS(7));
          if (end !== Math.min(local, utc)) faults.push(`${z} bought ${new Date(s).toISOString()}: trialEnd ${end} is not the earlier of ${local} and ${utc}`);
          // Ends near the change, and limits near it (end less 24 or 25 hours at s).
          for (const [e, now, others] of [
            [end, s, [local, utc]],
            [s, s - 7 * D, []],
            [s + CANCEL_MARGIN_MS, s + CANCEL_MARGIN_MS - 7 * D, []],
            [s + 24 * H, s + 24 * H - 7 * D, []],
          ] as const) {
            const f = fault(z, segs, e, now, [...others]);
            if (f) faults.push(f);
            cases++;
          }
        }
      }
    }
    expect(cases).toBeGreaterThan(8000);
    expect(faults.slice(0, 5)).toEqual([]);
  });

  it("holds at 10,000 random instants, for each of the four trial lengths", () => {
    const random = rng(2027);
    const lengths = [DAYS(3), DAYS(7), DAYS(14), MONTH];
    const faults: string[] = [];
    for (let i = 0; i < 10_000; i++) {
      const z = changing[Math.floor(random() * changing.length)];
      const segs = tables.get(z)!;
      const bought = YEAR_START + Math.floor(random() * (YEAR_END - YEAR_START));
      const length = lengths[i % lengths.length];
      const end = trialEnd(length, bought, z)!.getTime();
      const ends = modelEnds(segs, bought, length);
      if (end !== Math.min(...ends)) faults.push(`${z} bought ${new Date(bought).toISOString()} ${length.count} ${length.unit}: trialEnd off the model`);
      const f = fault(z, segs, end, bought, ends);
      if (f) faults.push(f);
    }
    expect(faults.slice(0, 5)).toEqual([]);
  });
});

/* The 2-week trial (Timothy, 17 Dec): "Day 12 we remind you; Day 14 we charge you". */
describe("a free 14 days: Day 12 and Day 14", () => {
  const ZONE = "Australia/Melbourne";
  const FOURTEEN = { unit: "week" as const, count: 2 };
  const at = (d: number, h: number, m = 0) => {
    // A wall time in Melbourne (AEDT, UTC+11, in December), as an instant.
    return new Date(Date.UTC(2026, 11, d, h - 11, m));
  };

  it("bought at any hour but the first after midnight, the cancel-by date is day 12 and the end day 14", () => {
    for (const hour of [1, 9, 12, 18, 23]) {
      const now = at(17, hour, 30);
      const end = trialEnd(FOURTEEN, now, ZONE) as Date;
      const by = cancelBy(end, now, ZONE) as Date;
      expect(trialDay(by, now, ZONE), `bought ${hour}:30`).toBe(12);
      expect(trialDay(end, now, ZONE), `bought ${hour}:30`).toBe(14);
    }
  });

  it("bought in the hour after midnight, day 11: its end less 25 hours falls on day 12's own early hours, and the timeline says 11", () => {
    const now = at(17, 0, 30);
    const end = trialEnd(FOURTEEN, now, ZONE) as Date;
    const by = cancelBy(end, now, ZONE) as Date;
    expect(trialDay(by, now, ZONE)).toBe(11);
    expect(trialDay(end, now, ZONE)).toBe(14);
  });

  it("the reminder rings at 9 am on the cancel-by day, more than 24 hours before the end", () => {
    const now = at(17, 15);
    const end = trialEnd(FOURTEEN, now, ZONE) as Date;
    const ring = reminderAt(cancelBy(end, now, ZONE) as Date, now, ZONE) as Date;
    expect(ring.toISOString()).toBe(at(29, 9).toISOString());
    expect(end.getTime() - ring.getTime()).toBeGreaterThan(24 * 3_600_000);
  });

  it("trialDay counts local dates from today, never below 0", () => {
    expect(trialDay(at(17, 23), at(17, 1), ZONE)).toBe(0);
    expect(trialDay(at(18, 0, 5), at(17, 23, 55), ZONE)).toBe(1);
    expect(trialDay(at(10, 9), at(17, 9), ZONE)).toBe(0);
  });

  it("trialSpan: whole weeks as weeks, the rest as StoreKit gave it", () => {
    expect(trialSpan({ unit: "day", count: 14 })).toEqual({ noun: "2 weeks", adjective: "2-week" });
    expect(trialSpan({ unit: "day", count: 7 })).toEqual({ noun: "1 week", adjective: "1-week" });
    expect(trialSpan({ unit: "day", count: 3 })).toEqual({ noun: "3 days", adjective: "3-day" });
    expect(trialSpan({ unit: "month", count: 1 })).toEqual({ noun: "1 month", adjective: "1-month" });
    expect(trialSpan(lengthOf(FOURTEEN) as TrialLength)).toEqual({ noun: "2 weeks", adjective: "2-week" });
  });
});
