import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { clockTime } from "./time-label";
import { GUEST_TOO_BIG_COPY } from "./account-way";
import { FIRST_STILL_SENDS, LET_IT_GO, MY_END, limitWindow, reopensAt, takeClock, takeOutcome, type TakeOutcome } from "./take-outcome";

/*
 * The recorder after Stop (the premium-states plan, S2): every outcome
 * names what happened, what is safe and the next step, in exact words.
 */
const now = new Date(2026, 11, 22, 15, 0, 0);
const au = (d: Date) => clockTime(d, "en-AU");
const base = { online: true, now, seconds: 41, leave: { href: "/", label: "Today" }, clock: au, yes: true };
const out = (o: Partial<Parameters<typeof takeOutcome>[0]> & { status: number }) => takeOutcome({ data: null, ...base, ...o });
const words = (o: TakeOutcome) => [o.title, o.body, o.tap.label, o.tap.ariaLabel ?? "", o.play, ...o.links.map((l) => l.label)];

/* "The red Delete is beside Play it, on the page that is there to say it is safe." (25 Dec) */
describe("a take kept on this device", () => {
  it("offline: safe, why, and that it sends itself; what it waits for is news, and there is nothing to press for it", () => {
    const o = out({ status: 0, online: false });
    expect(o.cause).toBe("offline");
    expect(o.kept).toBe(true);
    expect(o.title).toBe("Your 0:41 is safe");
    expect(o.body).toBe("You’re offline. It sends itself when you’re online.");
    expect(o.tap).toEqual({ kind: "send", label: "Waiting for a signal", disabled: true });
    expect(o.links.map((l) => l.label)).toEqual(["Record a new one"]);
    expect(o.held).toBe(true);
  });

  /* "It says I've got it and Trying again in 6. This one made me wonder if it was my fault." (the designer, 25 Dec) */
  it("whatever failed, it is safe, and whose trouble it was where that is known: never the word server, nor how often it was tried", () => {
    for (const status of [500, 502, 503]) {
      const o = out({ status, tries: 4 });
      expect(o.cause).toBe(status === 503 ? "down" : "server");
      expect(o.title).toBe("Your 0:41 is safe");
      expect(o.body).toBe("My end is having trouble. It sends itself next time you open Ethos.");
      expect(o.tap).toEqual({ kind: "send", label: "Send it now", disabled: false });
      expect(o.links.map((l) => l.label)).toEqual(["Record a new one"]);
    }
    /* nobody answered: that may as well have been their signal */
    for (const o of [out({ status: 200, tries: 1 }), out({ status: 0, tries: 4 })]) {
      expect(o.cause).toBe("server");
      expect(o.body).toBe("That didn’t go through. It sends itself next time you open Ethos.");
      expect(o.body).not.toContain(MY_END);
    }
  });

  /* "I would put the phone away and wait for something that is waiting for me." (somebody with a small old iPhone, 25 Dec) */
  it("without their yes nothing says that it sends itself, with a signal or without, and the key is the way to the yes", () => {
    for (const o of [out({ status: 0, online: false, yes: false }), out({ status: 500, yes: false }), out({ status: 503, yes: false }), out({ status: 428 }), out({ status: 428, yes: false })]) {
      expect(o.cause).toBe("consent");
      expect(o.title).toBe("Your 0:41 is safe");
      expect(o.body).toBe("It needs your yes before it can go.");
      expect(o.tap).toEqual({ kind: "agree", label: "Read and agree", disabled: false });
      expect(words(o).join(" ")).not.toMatch(/sends itself/);
    }
    /* and what it is once they have said it, there and then, with still no signal */
    expect(out({ status: 0, online: false, yes: false }).then).toEqual(out({ status: 0, online: false }));
    expect(out({ status: 0, online: false }).then).toBeUndefined();
  });

  it("the recorder says of the one left behind only what is so of any of them", () => {
    expect(`${FIRST_STILL_SENDS.title}. ${FIRST_STILL_SENDS.line}`).toBe("Your last one is safe. It’s on Today until it’s sent.");
  });

  it("there is one thing in quiet words under the key at the most, and never a delete or a letter: those are on its sheet in the Log", () => {
    for (const o of [out({ status: 0, online: false }), out({ status: 500 }), out({ status: 503 }), out({ status: 401 }), out({ status: 428 }), out({ status: 429, data: { retryAfterS: 60 } }), out({ status: 429, data: { guestFull: true } }), out({ status: 413, data: { tooBig: true } })]) {
      expect(o.links.length, o.cause).toBeLessThanOrEqual(1);
      expect(o.links.map((l) => l.kind), o.cause).not.toContain("delete");
      expect(o.links.map((l) => l.kind), o.cause).not.toContain("email");
    }
  });

  it("429, the day's window: when it goes, said once, and no way to record another that would not go either", () => {
    const o = out({ status: 429, data: { error: "That’s the practice limit for today. It resets in about 40 minutes.", retryAfterS: 2400 }, retryAfterS: 2400 });
    expect(o.cause).toBe("limit-day");
    expect(o.title).toBe("Your 0:41 is safe");
    expect(o.body).toBe("That’s today’s limit.");
    expect(o.tap.label).toMatch(/^It sends itself at 3:40\spm$/);
    expect(o.tap.disabled).toBe(true);
    /* the way out is the cross */
    expect(o.links).toEqual([]);
    expect(o.sendsAt?.getTime()).toBe(new Date(2026, 11, 22, 15, 40).getTime());
  });

  it("429, the hour's window, read from the body's retryAfterS", () => {
    const o = out({ status: 429, data: { error: "That’s a lot of practice in one hour. It opens again in about 40 minutes.", retryAfterS: 2400 } });
    expect(o.cause).toBe("limit-hour");
    expect(o.body).toBe("That’s a lot of talking in one hour.");
    expect(o.tap.label).toMatch(/^It sends itself at 3:40\spm$/);
  });

  it("429 past midnight says tomorrow, never about N hours", () => {
    const o = out({ status: 429, data: { error: "That's the practice limit for today.", retryAfterS: 18 * 3600 + 300 } });
    expect(o.tap.label).toMatch(/^It sends itself tomorrow at 9:05\sam$/);
    expect(`${o.body} ${o.tap.label}`).not.toMatch(/about|hours/);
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
    expect(o.body).toMatch(/^That’s a lot of talking in one hour\. I can score again at 3:40\spm\. Create an account to keep going\.$/);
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
    expect(o.links.map((l) => l.label)).toEqual(["Record a new one"]);
  });

  it("401 after the refresh: signed out, Sign in with the held address", () => {
    const o = out({ status: 401, email: "tim@example.com" });
    expect(o.cause).toBe("signed-out");
    expect(o.title).toBe("Your 0:41 is safe");
    expect(o.body).toBe("You’re signed out. This recording sends once you sign in again.");
    expect(o.tap).toEqual({ kind: "go", label: "Sign in", disabled: false, href: "/signin?email=tim%40example.com" });
    expect(out({ status: 401 }).tap.href).toBe("/signin");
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
    expect(o.body).toBe("It came through empty, or broken. Record it again.");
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
 * screen said it was saved over a take only in memory. Not held,
 * every line says what this screen does, and nothing a later open would.
 */
describe("a take only this screen holds (the outbox refused it)", () => {
  const notHeld = (o: Partial<Parameters<typeof takeOutcome>[0]> & { status: number }) => out({ ...o, held: false });
  const later = /next time Ethos opens|lands in your Log|sends itself|on this phone|is safe/;

  it("offline: not sent yet, what there is to lose, and that it sends when back online", () => {
    const o = notHeld({ status: 0, online: false });
    expect(o.held).toBe(false);
    expect(o.title).toBe("Your 0:41 isn’t sent yet");
    expect(o.body).toBe("It’s only on this screen, so keep it open. It sends when you’re online.");
    expect(o.tap).toEqual({ kind: "send", label: "Waiting for a signal", disabled: true });
  });

  it("failing, unreached, down: keep the screen open and send it again", () => {
    for (const status of [500, 503]) expect(notHeld({ status, tries: 4 }).body).toBe("My end is having trouble. It’s only on this screen, so keep it open and send it again.");
    expect(notHeld({ status: 0, tries: 2 }).body).toBe("That didn’t go through. It’s only on this screen, so keep it open and send it again.");
  });

  it("a new one takes its place, so that way on lets it go, and is asked about first", () => {
    expect(notHeld({ status: 500 }).links).toEqual([{ kind: "delete", label: "Record a new one" }]);
    expect(LET_IT_GO).toMatchObject({ title: "Leave without this one?", line: "It’s only on this screen, so it goes." });
  });

  it("a limit: it sends at the time while the screen is open, or the tap is live", () => {
    const o = notHeld({ status: 429, data: { error: "for today", retryAfterS: 2400 } });
    expect(o.body).toMatch(/^That’s today’s limit\. It’s only on this screen, so keep it open\. It sends at 3:40\spm\.$/);
    const none = notHeld({ status: 429, data: { error: "one hour" } });
    expect(none.body).toBe("That’s a lot of talking in one hour. It’s only on this screen, so keep it open and send it again later.");
    expect(none.tap.disabled).toBe(false);
  });

  it("signed out and the yes: never a promise the next screen keeps it", () => {
    expect(notHeld({ status: 401 }).body).toBe("You’re signed out. Sign in, then record it again.");
    expect(notHeld({ status: 428 }).body).toBe("It’s only on this screen, so keep it open. It needs your yes before it can go.");
    expect(notHeld({ status: 0, online: false, yes: false }).body).toBe(notHeld({ status: 428 }).body);
  });

  it("says nothing an outbox would have to keep", () => {
    for (const status of [0, 500, 503, 401, 428, 429]) {
      const o = notHeld({ status, online: status !== 0, data: status === 429 ? { error: "today", retryAfterS: 600 } : null });
      expect(`${o.title} ${o.body}`).not.toMatch(later);
      expect(o.title).toBe("Your 0:41 isn’t sent yet");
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
        expect(w).not.toMatch(/\bserver\b|\b\d+ (tries|times)\b/i);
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
    expect(limitWindow({ error: "That’s today’s limit. I can score again in about 5 hours." })).toBe("day");
    expect(limitWindow({ error: "That’s a lot of practice in one hour." })).toBe("hour");
    expect(limitWindow(null)).toBe("hour");
  });

  it("says a length", () => {
    expect(takeClock(6.4)).toBe("0:06");
    expect(takeClock(61)).toBe("1:01");
  });
});
