import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { clockTime } from "./time-label";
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
    expect(o.body).toBe("You're offline. It sends itself when you're back, then lands in your Log.");
    expect(o.tap).toEqual({ kind: "send", label: "Send it again", disabled: true, ariaLabel: "Waiting for a connection" });
    expect(o.links.map((l) => l.label)).toEqual(["Record a new one"]);
  });

  it("5xx through the ladder: the tries actually made, a live Send it again, Email us", () => {
    const o = out({ status: 500, tries: 4 });
    expect(o.cause).toBe("server");
    expect(o.title).toBe("Saved on this device");
    expect(o.body).toBe("The scoring server failed 4 times. Send it again now, or it sends itself next time Ethos opens.");
    expect(o.tap).toEqual({ kind: "send", label: "Send it again", disabled: false });
    expect(o.links.map((l) => l.label)).toEqual(["Record a new one", "Email us"]);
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
      "Ethos couldn't reach the scoring server in 4 tries. Send it again now, or it sends itself next time Ethos opens."
    );
  });

  it("503: scoring is down, the same tap and links", () => {
    const o = out({ status: 503, tries: 4 });
    expect(o.cause).toBe("down");
    expect(o.title).toBe("Saved on this device");
    expect(o.body).toBe("Scoring is down right now. Send it again later, or it sends itself next time Ethos opens.");
    expect(o.tap.label).toBe("Send it again");
    expect(o.tap.disabled).toBe(false);
    expect(o.links.map((l) => l.label)).toEqual(["Record a new one", "Email us"]);
  });

  it("429, the day's window: when it opens, a waiting tap, Back to Today and no Record", () => {
    const o = out({ status: 429, data: { error: "That's the practice limit for today. It resets in about 40 minutes.", retryAfterS: 2400 }, retryAfterS: 2400 });
    expect(o.cause).toBe("limit-day");
    expect(o.title).toBe("Saved on this device");
    expect(o.body).toMatch(/^That's today's practice limit\. Scoring opens again at 3:40\spm\.$/);
    expect(o.tap.label).toMatch(/^Sends at 3:40\spm$/);
    expect(o.tap.disabled).toBe(true);
    expect(o.links).toEqual([{ kind: "leave", label: "Back to Today", href: "/" }]);
    expect(o.sendsAt?.getTime()).toBe(new Date(2026, 11, 22, 15, 40).getTime());
  });

  it("429, the hour's window, read from the body's retryAfterS", () => {
    const o = out({ status: 429, data: { error: "That's a lot of practice in one hour. The floor reopens in about 40 minutes.", retryAfterS: 2400 } });
    expect(o.cause).toBe("limit-hour");
    expect(o.body).toMatch(/^That's a lot of practice in one hour\. Scoring opens again at 3:40\spm\.$/);
    expect(o.tap.label).toMatch(/^Sends at 3:40\spm$/);
    expect(o.links.map((l) => l.label)).toEqual(["Back to Today"]);
  });

  it("429 past midnight says tomorrow, never about N hours", () => {
    const o = out({ status: 429, data: { error: "That's the practice limit for today.", retryAfterS: 18 * 3600 + 300 } });
    expect(o.body).toMatch(/^That's today's practice limit\. Scoring opens again tomorrow at 9:05\sam\.$/);
    expect(o.body).not.toMatch(/about|hours/);
  });

  it("a guest's full 429 keeps the server's line, with Create an account", () => {
    const o = out({ status: 429, data: { error: "Recording without an account is full for now. Create an account to keep going.", guestFull: true, retryAfterS: 3600 } });
    expect(o.cause).toBe("guest-full");
    expect(o.body).toBe("Recording without an account is full for now. Create an account to keep going.");
    expect(o.tap).toEqual({ kind: "go", label: "Create an account", disabled: false, href: "/signup" });
  });

  it("401 after the refresh: signed out, Sign in with the held address", () => {
    const o = out({ status: 401, email: "tim@example.com" });
    expect(o.cause).toBe("signed-out");
    expect(o.title).toBe("Saved on this device");
    expect(o.body).toBe("You're signed out. This recording sends once you sign in again.");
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
  it("unheard: its length in the title, play what the mic caught, Record", () => {
    const o = out({ status: 422, data: { error: "unheard", unheard: true }, seconds: 6.2 });
    expect(o.cause).toBe("unheard");
    expect(o.kept).toBe(false);
    expect(o.title).toBe("No speech heard in 0:06");
    expect(o.body).toBe("Play it back. If it's silent here too, the mic is muted or another app is using it.");
    expect(o.play).toBe("Play what the mic caught");
    expect(o.tap).toEqual({ kind: "record", label: "Record", disabled: false });
    expect(o.links).toEqual([]);
  });

  it.each([400, 413, 422])("%i: can't be scored, Email us, Record", (status) => {
    const o = out({ status, data: { error: "unreadable" } });
    expect(o.cause).toBe("unreadable");
    expect(o.title).toBe("This one can't be scored");
    expect(o.body).toBe("Ethos couldn't read this recording. Record it again.");
    expect(o.play).toBe("Play what the mic caught");
    expect(o.tap.kind).toBe("record");
    expect(o.links.map((l) => l.label)).toEqual(["Email us"]);
  });

  it("a final reject is said even offline: it was the answer", () => {
    expect(out({ status: 413, online: false }).cause).toBe("unreadable");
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

  it("are all in this file", () => {
    const src = readFileSync("lib/take-outcome.ts", "utf8");
    expect(src).toContain("Saved on this device");
    expect(src).toContain("No speech heard in");
  });
});

describe("helpers", () => {
  it("rounds a reopening up to the minute", () => {
    expect(reopensAt(2400, new Date(2026, 11, 22, 15, 0, 30))?.getTime()).toBe(new Date(2026, 11, 22, 15, 41).getTime());
    expect(reopensAt(null, now)).toBeNull();
  });

  it("reads a window from the body or its words", () => {
    expect(limitWindow({ window: "day" })).toBe("day");
    expect(limitWindow({ error: "That's the practice limit for today. It resets in about 5 hours." })).toBe("day");
    expect(limitWindow({ error: "That's a lot of practice in one hour." })).toBe("hour");
    expect(limitWindow(null)).toBe("hour");
  });

  it("says a length", () => {
    expect(takeClock(6.4)).toBe("0:06");
    expect(takeClock(61)).toBe("1:01");
  });
});
