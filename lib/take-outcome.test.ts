import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { clockTime } from "./time-label";
import { GUEST_TOO_BIG_COPY } from "./account-way";
import { limitWindow, reopensAt, takeClock, takeOutcome, type TakeOutcome } from "./take-outcome";

/*
 * The recorder after Stop (the premium-states plan, S2): every outcome
 * names what happened, what is safe and the next step, in exact words.
 */
const now = new Date(2026, 11, 22, 15, 0, 0);
const au = (d: Date) => clockTime(d, "en-AU");
const base = { online: true, tries: 1, now, seconds: 6, leave: { href: "/", label: "Today" }, clock: au };
const out = (o: Partial<Parameters<typeof takeOutcome>[0]> & { status: number }) => takeOutcome({ data: null, ...base, ...o });
const words = (o: TakeOutcome) => [o.title, o.body, o.tap.label, o.tap.ariaLabel ?? "", o.play, ...o.links.map((l) => l.label)];

describe("a take kept on this device", () => {
  it("offline: saved, sends itself when back, Send it again waits for a connection", () => {
    const o = out({ status: 0, online: false });
    expect(o.cause).toBe("offline");
    expect(o.kept).toBe(true);
    expect(o.title).toBe("Saved on this device");
    expect(o.body).toBe("You’re offline. It sends itself when you’re back, then lands in your Log.");
    expect(o.tap).toEqual({ kind: "send", label: "Waiting for a connection", disabled: true });
    expect(o.links.map((l) => l.label)).toEqual(["Record a new one", "Delete this recording"]);
    expect(o.held).toBe(true);
  });

  it("5xx through the ladder: the tries actually made, a live Send it again, Email us", () => {
    const o = out({ status: 500, tries: 4 });
    expect(o.cause).toBe("server");
    expect(o.title).toBe("Saved on this device");
    expect(o.body).toBe("The scoring server failed 4 times. Send it again now, or it sends itself next time Ethos opens.");
    expect(o.tap).toEqual({ kind: "send", label: "Send it again", disabled: false });
    expect(o.links.map((l) => l.label)).toEqual(["Record a new one", "Email us", "Delete this recording"]);
    const mail = o.links.find((l) => l.kind === "email");
    expect(mail?.href).toMatch(/^mailto:/);
    expect(decodeURIComponent(mail?.href ?? "")).toContain("(Sent from the recorder, scoring failed)");
  });

  it("an empty body is the server failing too, said for the tries it took", () => {
    const o = out({ status: 200, tries: 1 });
    expect(o.cause).toBe("server");
    expect(o.body).toBe("The scoring server failed once. Send it again now, or it sends itself next time Ethos opens.");
  });

  it("no answer while online says the server was not reached", () => {
    expect(out({ status: 0, tries: 4 }).body).toBe(
      "Ethos couldn’t reach the scoring server in 4 tries. Send it again now, or it sends itself next time Ethos opens."
    );
  });

  it("503: scoring is down, the same tap and links", () => {
    const o = out({ status: 503, tries: 4 });
    expect(o.cause).toBe("down");
    expect(o.title).toBe("Saved on this device");
    expect(o.body).toBe("Scoring is down right now. Send it again, or it sends itself next time Ethos opens.");
    expect(o.tap.label).toBe("Send it again");
    expect(o.tap.disabled).toBe(false);
    expect(o.links.map((l) => l.label)).toEqual(["Record a new one", "Email us", "Delete this recording"]);
  });

  it("429, the day's window: when it opens, a waiting tap, Back to Today and no Record", () => {
    const o = out({ status: 429, data: { error: "That’s the practice limit for today. It resets in about 40 minutes.", retryAfterS: 2400 }, retryAfterS: 2400 });
    expect(o.cause).toBe("limit-day");
    expect(o.title).toBe("Saved on this device");
    expect(o.body).toMatch(/^That’s today’s practice limit\. Scoring opens again at 3:40\spm\.$/);
    expect(o.tap.label).toMatch(/^Sends at 3:40\spm$/);
    expect(o.tap.disabled).toBe(true);
    expect(o.links).toEqual([{ kind: "leave", label: "Back to Today", href: "/" }, { kind: "delete", label: "Delete this recording" }]);
    expect(o.sendsAt?.getTime()).toBe(new Date(2026, 11, 22, 15, 40).getTime());
  });

  it("429, the hour's window, read from the body's retryAfterS", () => {
    const o = out({ status: 429, data: { error: "That’s a lot of practice in one hour. It opens again in about 40 minutes.", retryAfterS: 2400 } });
    expect(o.cause).toBe("limit-hour");
    expect(o.body).toMatch(/^That’s a lot of practice in one hour\. Scoring opens again at 3:40\spm\.$/);
    expect(o.tap.label).toMatch(/^Sends at 3:40\spm$/);
    expect(o.links.map((l) => l.label)).toEqual(["Back to Today", "Delete this recording"]);
  });

  it("429 past midnight says tomorrow, never about N hours", () => {
    const o = out({ status: 429, data: { error: "That's the practice limit for today.", retryAfterS: 18 * 3600 + 300 } });
    expect(o.body).toMatch(/^That’s today’s practice limit\. Scoring opens again tomorrow at 9:05\sam\.$/);
    expect(o.body).not.toMatch(/about|hours/);
  });

  it("a guest's full 429 keeps the server's line, with Create an account", () => {
    const o = out({ status: 429, data: { error: "Ethos is full of guests right now. Create an account to keep going.", guestFull: true, retryAfterS: 3600 } });
    expect(o.cause).toBe("guest-full");
    expect(o.body).toBe("Ethos is full of guests right now. Create an account to keep going.");
    expect(o.tap).toEqual({ kind: "go", label: "Create an account", disabled: false, href: "/signup" });
  });

  it("the address's shared limit (lib/rate-limit.ts addressLimitMessage) keeps its way on: Create an account", () => {
    const o = out({ status: 429, data: { error: "That’s a lot of practice in one hour. It opens again in about 40 minutes. Create an account to keep going.", retryAfterS: 2400 } });
    expect(o.cause).toBe("limit-hour");
    expect(o.body).toMatch(/^That’s a lot of practice in one hour\. Scoring opens again at 3:40\spm\. Create an account to keep going\.$/);
    expect(o.tap).toEqual({ kind: "go", label: "Create an account", disabled: false, href: "/signup" });
    expect(o.sendsAt?.getTime()).toBe(new Date(2026, 11, 22, 15, 40).getTime());
  });

  it("a guest's file over 4 MB: kept, the server's line, Create an account", () => {
    const o = out({ status: 413, data: { error: GUEST_TOO_BIG_COPY, tooBig: true } });
    expect(o.cause).toBe("too-long");
    expect(o.kept).toBe(true);
    expect(o.title).toBe("Too long to send without an account");
    expect(o.body).toBe("Without an account, a recording can be up to 4 MB. Create an account to send a longer one.");
    expect(o.tap).toEqual({ kind: "go", label: "Create an account", disabled: false, href: "/signup" });
    expect(o.links.map((l) => l.label)).toEqual(["Record a new one", "Delete this recording"]);
  });

  it("401 after the refresh: signed out, Sign in with the held address", () => {
    const o = out({ status: 401, email: "tim@example.com" });
    expect(o.cause).toBe("signed-out");
    expect(o.title).toBe("Saved on this device");
    expect(o.body).toBe("You’re signed out. This recording sends once you sign in again.");
    expect(o.tap).toEqual({ kind: "go", label: "Sign in", disabled: false, href: "/signin?email=tim%40example.com" });
    expect(out({ status: 401 }).tap.href).toBe("/signin");
  });

  it("428: the yes to the AI services, then it sends", () => {
    const o = out({ status: 428 });
    expect(o.cause).toBe("consent");
    expect(o.body).toBe("Ethos sends recordings to its AI services only with your yes. This one sends once you agree.");
    expect(o.tap).toEqual({ kind: "agree", label: "Agree", disabled: false });
  });
});

describe("a take the server will never take", () => {
  it("unheard: how long nobody was heard for, the likeliest reason, Record", () => {
    const o = out({ status: 422, data: { error: "unheard", unheard: true }, seconds: 6.2 });
    expect(o.cause).toBe("unheard");
    expect(o.kept).toBe(false);
    expect(o.title).toBe("6 seconds of nothing");
    expect(o.body).toBe("Is something covering the mic?");
    /* what the mic caught can still be heard, while it is on this screen */
    expect(o.play).toBe("Play it");
    expect(o.tap).toEqual({ kind: "record", label: "Record", disabled: false });
    expect(o.links).toEqual([]);
    const said = (seconds: number) => out({ status: 422, data: { unheard: true }, seconds }).title;
    expect([1, 59.4, 72].map(said)).toEqual(["1 second of nothing", "59 seconds of nothing", "1:12 of nothing"]);
  });

  it.each([400, 422])("%i: can't be scored, Email us, Record", (status) => {
    const o = out({ status, data: { error: "unreadable" } });
    expect(o.cause).toBe("unreadable");
    expect(o.title).toBe("This one can’t be scored");
    expect(o.body).toBe("The file arrived empty or unreadable. Record it again.");
    expect(o.tap.kind).toBe("record");
    expect(o.links.map((l) => l.label)).toEqual(["Email us"]);
  });

  it("an account's 413: over the 25 MB a score reads, said as that, with Record a shorter one", () => {
    const o = out({ status: 413, data: { error: "Audio exceeds 25MB limit." } });
    expect(o.cause).toBe("too-long");
    expect(o.kept).toBe(false);
    expect(o.title).toBe("Too long to score");
    expect(o.body).toBe("It’s over 25 MB. Record a shorter one.");
    expect(o.tap).toEqual({ kind: "record", label: "Record a shorter one", disabled: false });
    expect(o.links).toEqual([]);
  });

  it("a final reject is said even offline: it was the answer", () => {
    expect(out({ status: 422, online: false }).cause).toBe("unreadable");
    expect(out({ status: 413, online: false }).cause).toBe("too-long");
  });
});

/*
 * The review's must-fix: with IndexedDB refusing every open (a private
 * window, a full disk, Lockdown Mode) the outbox holds nothing, and the
 * screen said "Saved on this device" over a take only in memory. Not held,
 * every line says what this screen does, and nothing a later open would.
 */
describe("a take only this screen holds (the outbox refused it)", () => {
  const notHeld = (o: Partial<Parameters<typeof takeOutcome>[0]> & { status: number }) => out({ ...o, held: false });
  const later = /next time Ethos opens|lands in your Log|saved on this device|Saved on this device/;

  it("offline: not sent yet, what there is to lose, and that it sends when back online", () => {
    const o = notHeld({ status: 0, online: false });
    expect(o.held).toBe(false);
    expect(o.title).toBe("Not sent yet");
    expect(o.body).toBe("It’s only on this screen, so keep it open. It sends when you’re back online.");
    expect(o.tap).toEqual({ kind: "send", label: "Waiting for a connection", disabled: true });
    expect(o.links.map((l) => l.label)).toEqual(["Delete this recording"]);
  });

  it("the server failing, unreached, down: keep the screen open and send it again", () => {
    expect(notHeld({ status: 500, tries: 4 }).body).toBe("The scoring server failed 4 times. It’s only on this screen, so keep it open and send it again.");
    expect(notHeld({ status: 0, tries: 2 }).body).toBe("Ethos couldn’t reach the scoring server in 2 tries. It’s only on this screen, so keep it open and send it again.");
    expect(notHeld({ status: 503 }).body).toBe("Scoring is down right now. It’s only on this screen, so keep it open and send it again.");
    expect(notHeld({ status: 500 }).links.map((l) => l.label)).toEqual(["Email us", "Delete this recording"]);
  });

  it("a limit: it sends at the time while the screen is open, or the tap is live", () => {
    const o = notHeld({ status: 429, data: { error: "for today", retryAfterS: 2400 } });
    expect(o.body).toMatch(/^That’s today’s practice limit\. It’s only on this screen, so keep it open\. It sends at 3:40\spm\.$/);
    const none = notHeld({ status: 429, data: { error: "one hour" } });
    expect(none.body).toBe("That’s a lot of practice in one hour. It’s only on this screen, so keep it open and send it again later.");
    expect(none.tap.disabled).toBe(false);
  });

  it("signed out and the yes: never a promise the next screen keeps it", () => {
    expect(notHeld({ status: 401 }).body).toBe("You’re signed out. Sign in, then record it again.");
    expect(notHeld({ status: 428 }).body).toBe("Ethos sends recordings to its AI services only with your yes. Agree, and it sends from this screen.");
  });

  it("says nothing an outbox would have to keep", () => {
    for (const status of [0, 500, 503, 401, 428, 429]) {
      const o = notHeld({ status, online: status !== 0, data: status === 429 ? { error: "today", retryAfterS: 600 } : null });
      expect(`${o.title} ${o.body}`).not.toMatch(later);
      expect(o.title).toBe("Not sent yet");
    }
  });
});

describe("the words", () => {
  const all = [
    out({ status: 0, online: false }),
    out({ status: 500, tries: 4 }),
    out({ status: 0, tries: 2 }),
    out({ status: 503, tries: 4 }),
    out({ status: 429, data: { error: "for today", retryAfterS: 2400 } }),
    out({ status: 429, data: { error: "one hour", retryAfterS: 2400 } }),
    out({ status: 401 }),
    out({ status: 428 }),
    out({ status: 422, data: { unheard: true } }),
    out({ status: 413 }),
    out({ status: 413, data: { error: GUEST_TOO_BIG_COPY, tooBig: true } }),
    out({ status: 400 }),
    out({ status: 0, online: false, held: false }),
    out({ status: 500, held: false }),
  ];

  it("follow COPY-RULES: no dash, no title stop, no banned words, never didn't score", () => {
    for (const o of all) {
      for (const w of words(o)) {
        expect(w).not.toMatch(/[—–]/);
        expect(w).not.toMatch(/didn't score|Score it again|back tomorrow|about \d+ hours?/i);
        expect(w).not.toMatch(/\b(gym|workout|drill|reps?|training|confidence)\b/i);
        expect(w).not.toMatch(/this phone/i);
      }
      expect(o.title).not.toMatch(/\.$/);
      expect(o.tap.label).not.toMatch(/\.$/);
    }
  });

  it("never offers two taps that cannot work: a disabled tap has no live twin", () => {
    for (const o of all) {
      if (o.tap.disabled) expect(o.links.some((l) => l.kind === "record" && o.cause.startsWith("limit"))).toBe(false);
    }
  });

  it("hold one negation at most a screen: the title and the line together", () => {
    for (const o of all) {
      const n = (`${o.title} ${o.body}`.match(/\b(no|not|never|nothing|can't|couldn't|didn't|isn't|won't)\b/gi) ?? []).length;
      expect(n, `${o.title} / ${o.body}`).toBeLessThanOrEqual(1);
    }
  });

  it("are all in lib/take-outcome.ts, and the screens that draw them have none of their own", () => {
    for (const file of ["app/rep/page.tsx", "components/rep/Kept.tsx"]) {
      const src = readFileSync(file, "utf8").replace(/\/\*[\s\S]*?\*\//g, "").replace(/^\s*\/\/.*$/gm, "");
      expect(src, file).not.toMatch(/Saved on this|Not sent yet|only on this screen|of nothing|can't be scored|Send it again/);
    }
  });
});

describe("helpers", () => {
  it("rounds a reopening up to the minute", () => {
    expect(reopensAt(2400, new Date(2026, 11, 22, 15, 0, 30))?.getTime()).toBe(new Date(2026, 11, 22, 15, 41).getTime());
    expect(reopensAt(null, now)).toBeNull();
  });

  it("reads a window from the body or its words", () => {
    expect(limitWindow({ window: "day" })).toBe("day");
    expect(limitWindow({ error: "That’s the practice limit for today. It resets in about 5 hours." })).toBe("day");
    expect(limitWindow({ error: "That’s a lot of practice in one hour." })).toBe("hour");
    expect(limitWindow(null)).toBe("hour");
  });

  it("says a length", () => {
    expect(takeClock(6.4)).toBe("0:06");
    expect(takeClock(61)).toBe("1:01");
  });
});
