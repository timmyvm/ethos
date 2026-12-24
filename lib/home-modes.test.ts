import { readFileSync } from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";
import { BOSS_ASK_LINE, BOSS_NAME, heldWords, waitingAction, waitingState } from "./home-modes";

const src = (f: string) => readFileSync(path.resolve(__dirname, "..", f), "utf8");

describe("the weekly boss's one name", () => {
  /* #494: it had three names on four screens. #486: "they don't need to know any time frame". */
  it("is said by Today, Games and its own screen from here, with what it asks and no countdown", () => {
    expect(BOSS_NAME).toBe("Weekly boss");
    for (const f of ["lib/home.ts", "components/games/BossKey.tsx"]) expect(src(f), f).toMatch(/\bBOSS_NAME\b/);
    expect(BOSS_ASK_LINE).not.toMatch(/day|second|minute|\d/i);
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

  it("says what is so on its line, and has the good act on its key", () => {
    const says = (p: Parameters<typeof at>[0]) => { const { line, key } = heldWords(at(p)); return [line, key]; };
    expect(says({})).toEqual(["Not sent yet", "Send it"]);
    expect(says({ failed: true })).toEqual(["Didn’t go through", "Send again"]);
    expect(says({ consent: true })).toEqual(["Needs your yes first", "Agree"]);
    expect(says({ sending: true })[0]).toBe("Sending now");
    expect(says({ online: false })[0]).toBe("Sends itself when you’re online");
    for (const s of ALL) expect(heldWords(s).line).not.toContain(heldWords(s).key);
  });

  it("has a key that does nothing only where nothing would come of it", () => {
    expect(ALL.filter((s) => !heldWords(s).can)).toEqual(["offline"]);
  });

  it("names that key by which recording it is about", () => {
    expect(waitingAction({ name: "Your first sentence", seconds: 12 }, "Send it")).toBe("Send it, 0:12 of Your first sentence");
    expect(waitingAction({ name: "Your first sentence", seconds: null }, "Send again")).toBe("Send again, Your first sentence");
  });

  it("speaks plainly", () => {
    for (const s of ALL) for (const words of [heldWords(s).line, heldWords(s).key]) {
      expect(words).not.toMatch(/—|–|'|\.$/);
      expect(words).not.toMatch(/\b(gym|workout|drill|reps?|training|confidence|phone)\b/i);
    }
  });

  it("is deleted in the Log and never on Today, where its words lead there", () => {
    const today = src("components/home/Today.tsx") + src("components/home/Row.tsx") + src("components/home/useToday.ts");
    expect(today).not.toMatch(/WAITING_DELETE|useDeleteWaiting|\bdanger\b/);
    expect(src("components/home/Today.tsx")).toMatch(/<Row look="waiting"[^\n]*href="\/history"/);
    expect(src("components/log/DailyLog.tsx")).toMatch(/data-waiting-delete/);
  });
});
