import { readFileSync } from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";
import { BOSS_NAME, waitingState } from "./home-modes";

const src = (f: string) => readFileSync(path.resolve(__dirname, "..", f), "utf8");

describe("the weekly boss's one name", () => {
  /* #494: it had three names on four screens. #486: "they don't need to know any time frame". */
  it("is the tab's title and the Log's from here. On Games and on Today he is this week's, because a new boss is a new manager to somebody at work", () => {
    expect(BOSS_NAME).toBe("Weekly boss");
    expect(src("components/games/BossKey.tsx")).toMatch(/\bBOSS_HERE\b/);
  });
});

/*
 * The row's boss, guest, freeze and spent states depend on the clock. It is read after
 * the page has woken up, so the server and the phone never disagree, and it moves on
 * every look at the page and every minute, not only when the day turns (#478 review: a
 * row at the cap still said "Next in about 2 hours" after the round had opened).
 */
describe("Today's clock", () => {
  const today = src("components/home/useToday.ts");
  it("is read after the page wakes, never in the render the server also makes", () => {
    expect(today).toMatch(/useState<Date \| null>\(\(\) => \(warm \? new Date\(\) : null\)\)/);
  });
  it("moves on every check, a return or the minute's tick, not only when the day turns", () => {
    const check = today.slice(today.indexOf("const check = () => {"), today.indexOf('addEventListener("visibilitychange", check)'));
    const moved = check.indexOf("setNow(new Date());");
    expect(moved).toBeGreaterThan(-1);
    expect(moved).toBeLessThan(check.indexOf("if (dayTurned("));
    expect(today).toMatch(/window\.setInterval\(check, 60_000\)/);
  });
});

/*
 * One that is still to be sent, on Today's row and in the Log. For a while the only thing
 * on it that looked like it could be pressed was a red Delete, and sending it was the grey
 * words beside that.
 */
describe("a recording waiting to be sent", () => {
  const at = (p: Partial<Parameters<typeof waitingState>[0]>) => waitingState({ sending: false, consent: false, online: true, failed: false, ...p });
  const ALL = [at({}), at({ online: false }), at({ consent: true }), at({ sending: true }), at({ failed: true })];

  it("is one of five things, and the yes comes before the network, and the network before the rest", () => {
    expect(new Set(ALL).size).toBe(5);
    expect(at({ consent: true, online: false })).toBe(at({ consent: true }));
    expect(at({ sending: true, consent: true })).toBe(at({ consent: true }));
    /* nothing is going while offline, whatever is still open */
    expect(at({ sending: true, online: false })).toBe(at({ online: false }));
    expect(at({ failed: true, online: false })).toBe(at({ online: false }));
  });

  it("is deleted in the Log and never on Today, where its words lead there", () => {
    const today = src("components/home/Today.tsx") + src("components/home/Row.tsx") + src("components/home/useToday.ts");
    expect(today).not.toMatch(/WAITING_DELETE|useDeleteWaiting|\bdanger\b/);
    expect(src("components/home/Today.tsx")).toMatch(/<Row look="waiting"[^\n]*href="\/history"/);
    /* and there on its own sheet, behind a question, and not beside the key that sends it */
    expect(src("components/log/Held.tsx")).toMatch(/<RedRow ask=\{\{ title: "Delete this recording\?"/);
  });
});
