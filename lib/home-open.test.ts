import { describe, expect, it } from "vitest";
import { dayOf, lastSpokeOn, onWall, talkNow, todayHref, todayHrefOn, type Who } from "./home";
import { lifeOf, type Filed } from "./life";
import { recordingText, repKey, resolveRepConfig } from "./rep-config";

/*
 * Open straight into speaking (#431). Testers who did not record opened Today, stayed
 * a median 6.7 seconds and left without starting. So the page is one key, pressing it
 * opens the recorder ready to go on a day nobody has spoken, somebody back after a
 * break is met without a count, and a reminder opens the same recording the page does.
 */
let n = 0;
const take = (at: Date, over: Partial<Filed> = {}): Filed => ({ id: `r${++n}`, created_at: at.toISOString(), lesson_id: "lesson:the-landing:1", ...over });
/** A day in November 2026, at the hour given (local). Monday is the 9th. */
const nov = (d: number, h = 18) => new Date(2026, 10, d, h, 12);
const NOW = nov(9, 8);
const WHO: Who = { pool: "all", focus: "pause" };
const params = (href: string) => new URL(href, "http://ethos.local").searchParams;

describe("the day, from the newest recording", () => {
  it("is spoken today, open after yesterday, and back after a missed day or more", () => {
    expect(dayOf(null, NOW)).toBe("none");
    expect(dayOf("2026-11-09", NOW)).toBe("spoken");
    expect(dayOf("2026-11-08", NOW)).toBe("open");
    // One missed day: the flame falls to 0, the welcome is needed most.
    expect(dayOf("2026-11-07", NOW)).toBe("back");
    expect(dayOf("2026-11-05", NOW)).toBe("back");
    expect(dayOf("2026-10-01", NOW)).toBe("back");
  });

  it("reads the newest recording's local day, whatever order the rows come in", () => {
    expect(lastSpokeOn([])).toBeNull();
    const rows = [take(nov(4)), take(nov(8, 23)), take(nov(6))];
    expect(lastSpokeOn(rows)).toBe("2026-11-08");
  });

  it("turns over at local midnight, not at UTC's", () => {
    expect(dayOf("2026-11-08", new Date(2026, 10, 9, 0, 5))).toBe("open");
    expect(dayOf("2026-11-09", new Date(2026, 10, 9, 23, 55))).toBe("spoken");
  });
});

describe("where pressing the record goes, and where a reminder goes", () => {
  const history = [take(nov(5)), take(nov(6), { lesson_id: "lesson:the-landing:2" }), take(nov(8), { lesson_id: "lesson:the-landing:3" })];

  it("is the next practice of the lesson they are on, and says which", () => {
    const q = params(todayHref(history, NOW, WHO));
    expect(Object.fromEntries(q)).toEqual({ lesson: "inside-or-after", q: "1", ready: "1", back: "/" });
    expect(todayHref(history, NOW, WHO)).toBe(talkNow(lifeOf(history, WHO).next, history, NOW, WHO).href);
  });

  it("opens ready on a day not yet spoken, and not once they have: the same recording either way", () => {
    const open = params(todayHref(history, NOW, WHO));
    const spoken = [...history, take(nov(9, 7), { lesson_id: "topic:t40" })];
    const again = params(todayHref(spoken, NOW, WHO));
    expect([open.get("ready"), again.get("ready")]).toEqual(["1", null]);
    expect([again.get("lesson"), again.get("q")]).toEqual([open.get("lesson"), open.get("q")]);
    /* ready is how the screen opens, and no part of which recording it is */
    expect(repKey(again)).toBe(repKey(open));
  });

  it("opens Today with no recording yet, where the first one starts", () => {
    expect(todayHref([], NOW, WHO)).toBe("/");
  });

  it("still goes on when nothing they said measured anything", () => {
    const short = [take(nov(8), { scorable: false })];
    expect(params(todayHref(short, NOW, WHO)).get("lesson")).toBe("the-landing");
    expect(params(todayHref(short, NOW, { pool: "all", focus: null })).get("lesson")).toBe("the-cold-open");
  });

  it("files what they say under that lesson, which is what moves the record", () => {
    const q = params(todayHref(history, NOW, WHO));
    const c = resolveRepConfig({ lesson: q.get("lesson"), q: q.get("q"), pool: "all" });
    expect(c.lessonId).toBe("lesson:inside-or-after:1");
    expect(recordingText(c).topic).toBe(c.prompt);
    const after = lifeOf([...history, take(nov(9), { lesson_id: c.lessonId })], WHO);
    expect(after.skills.pause).toBe(4);
    expect(after.next).toMatchObject({ practice: 2, skill: "pause", left: 5 });
  });
});

describe("the reminder on the subscriber's calendar", () => {
  /* push_subscriptions.tz_offset is getTimezoneOffset's sign: Melbourne in
     November is UTC+11, stored as -660. */
  const MEL = -660;

  it("reads an instant on the subscriber's wall clock wherever the server runs", () => {
    // 21:30 UTC on 8 Nov is 08:30 on 9 Nov in Melbourne.
    const w = onWall(new Date(Date.UTC(2026, 10, 8, 21, 30)), MEL);
    expect([w.getFullYear(), w.getMonth(), w.getDate(), w.getHours(), w.getMinutes()]).toEqual([2026, 10, 9, 8, 30]);
    const ny = onWall(new Date(Date.UTC(2026, 10, 9, 3, 0)), 300);
    expect([ny.getDate(), ny.getHours()]).toEqual([8, 22]);
  });

  it("opens what the record would on their day, on any server's clock", () => {
    /* Recordings at 18:12 in Melbourne on the 5th, 6th and 8th; the reminder rings
       at 08:30 there on the 9th, which is 21:30 UTC on the 8th. */
    const mel = (d: number, h: number, m = 12) => new Date(Date.UTC(2026, 10, d, h - 11, m));
    const stored = [5, 6, 8].map((d, i) => take(mel(d, 18), { lesson_id: `lesson:the-landing:${i + 1}` }));
    const tick = mel(9, 8, 30);
    const onPhone = stored.map((r) => ({ ...r, created_at: onWall(new Date(r.created_at), MEL).toISOString() }));
    expect(todayHrefOn(stored, tick, MEL, WHO)).toBe(todayHref(onPhone, onWall(tick, MEL), WHO));
    expect(params(todayHrefOn(stored, tick, MEL, WHO)).get("ready")).toBe("1");
    /* and once they have spoken that morning it is not ready */
    expect(params(todayHrefOn([...stored, take(mel(9, 7))], tick, MEL, WHO)).get("ready")).toBeNull();
  });
});
