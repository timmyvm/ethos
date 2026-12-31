import { describe, expect, it } from "vitest";
import { oneMoreLine, walked, wayOn } from "./way-on";

const day = { scorable: true, heavy: false, guest: false, game: null, boss: false, repair: null, close: false, ride: null, walk: null, from: null } as const;
const repair = { run: 5, missed: new Date(2026, 11, 22), counted: 1 as const };
const ride = { tap: "Take the weekly boss", href: "/boss?from=today" };

describe("the last key on a result", () => {
  it("goes home on an ordinary day, by way of whatever is on the way out", () => {
    expect(wayOn(day)).toEqual({ key: { label: "Continue", does: { do: "leave", href: "/" } }, quiet: null, line: null });
  });

  it("goes back to whatever sent them", () => {
    expect(wayOn({ ...day, from: "/say" }).key.does).toEqual({ do: "leave", href: "/say" });
  });

  it("offers the same one again when it was too short to score, and nobody is stuck there", () => {
    const w = wayOn({ ...day, scorable: false });
    expect(w.key).toEqual({ label: "Try again", does: { do: "again" } });
    expect(w.quiet).toEqual({ label: "Leave it", does: { do: "leave", href: "/" } });
    /* one too short never moves a lesson on, and never says it keeps a run */
    expect(wayOn({ ...day, scorable: false, repair, walk: { lesson: "the-landing", of: 3, next: 2, back: "/lessons/the-landing" } }).key.label).toBe("Try again");
    // the day's one free round of a Premium game was this one: there is nothing to try again with
    expect(wayOn({ ...day, scorable: false, game: { spent: true } })).toEqual({ key: { label: "Back to Games", does: { do: "leave", href: "/games" } }, quiet: null, line: null });
    expect(wayOn({ ...day, scorable: false, game: { spent: false } }).key.label).toBe("Try again");
  });

  it("offers a guest one recording, and only the way on from it", () => {
    for (const more of [{}, { close: true }, { repair }, { game: { spent: false } }, { ride }]) expect(wayOn({ ...day, guest: true, ...more })).toMatchObject({ key: { label: "Continue", does: { do: "leave" } }, quiet: null });
  });

  it("goes back to the games, with another round under it while there is one, and Premium only where there is Premium to have", () => {
    for (const spent of [false, true]) expect(wayOn({ ...day, game: { spent } }).key).toEqual({ label: "Continue", does: { do: "leave", href: "/games" } });
    expect(wayOn({ ...day, game: { spent: false } }).quiet).toEqual({ label: "Another round", does: { do: "round" }, further: true });
    expect(wayOn({ ...day, onSale: true, game: { spent: true } }).quiet).toEqual({ label: "Another round", does: { do: "premium" }, further: true });
    expect(wayOn({ ...day, game: { spent: true } }).quiet).toBeNull();
  });

  it("keeps the day after a miss: one more, and what it does", () => {
    const w = wayOn({ ...day, repair });
    expect(w.key).toEqual({ label: "One more", does: { do: "again" } });
    expect(w.quiet?.label).toBe("Done for today");
    expect(w.line).toBe(oneMoreLine(5));
    /* neither of them in yet: the first does not say it is the second */
    expect(wayOn({ ...day, repair: { ...repair, counted: 0 } }).key.label).toBe("Continue");
  });

  it("offers a close finish again, and a win somewhere harder, never both", () => {
    expect(wayOn({ ...day, close: true, ride })).toMatchObject({ key: { label: "Continue" }, quiet: { label: "Say it again", does: { do: "again" }, further: true } });
    expect(wayOn({ ...day, ride })).toMatchObject({ key: { label: "Continue" }, quiet: { label: ride.tap, does: { do: "leave", href: ride.href }, further: true } });
    /* grey words are only ever a way out or a no */
    for (const p of [{ ...day, scorable: false }, { ...day, repair: { counted: 1, run: 5 } as never }, { ...day, walk: { lesson: "the-landing", of: 3, next: 2, back: "/lessons/the-landing" } }]) expect(wayOn(p).quiet).toMatchObject({ label: expect.stringMatching(/^(Leave it|Done for)/) });
    for (const p of [{ ...day, scorable: false }, { ...day, repair: { counted: 1, run: 5 } as never }]) expect(wayOn(p).quiet).not.toHaveProperty("further");
  });

  it("walks a lesson to its next practice only when they came from its page", () => {
    const w = wayOn({ ...day, walk: { lesson: "the-landing", of: 3, next: 2, back: "/lessons/the-landing" }, close: true });
    expect(w.key.label).toBe("Practice 2 of 3");
    expect(w.key.does).toMatchObject({ do: "go", href: expect.stringContaining("lesson=the-landing") });
    expect(w.quiet?.label).toBe("Done for now");
    expect(wayOn({ ...day, walk: { lesson: "the-landing", of: 3, next: null, back: "/lessons/the-landing" }, from: "/lessons/the-landing" }).key).toEqual({ label: "Continue", does: { do: "leave", href: "/lessons/the-landing" } });
  });

  it("offers nothing after the boss but the way on: it is once a week", () => {
    expect(wayOn({ ...day, boss: true, close: true, ride, repair })).toMatchObject({ key: { label: "Continue" }, quiet: null });
  });

  /* It has been Continue twice by then, in the same place under the same thumb. */
  it("is the way on, for anybody who did not come for the next recording", () => {
    for (const close of [false, true]) for (const r of [null, ride]) for (const game of [null, { spent: false }, { spent: true }]) for (const boss of [false, true]) for (const guest of [false, true]) {
      expect(wayOn({ ...day, close, ride: r, game, boss, guest }).key).toMatchObject({ label: "Continue", does: { do: "leave" } });
    }
  });

  it("asks nobody the support line came up for to say anything again, whatever they were in the middle of", () => {
    const walk = { lesson: "the-landing", of: 3, next: 2, back: "/lessons/the-landing" };
    for (const more of [{}, { scorable: false }, { close: true }, { repair }, { ride }, { walk }, { boss: true }, { guest: true }, { game: { spent: false } }, { game: { spent: true } }]) {
      expect(wayOn({ ...day, heavy: true, ...more })).toEqual({ key: { label: "Continue", does: { do: "leave", href: "game" in more ? "/games" : "/" } }, quiet: null, line: null });
    }
  });

  /* A skill's page opens on the number the recording just made: "That's better", a ding, and his arms up. It is never told the words, so nobody the support line came up for is sent there. */
  it("takes nobody the support line came up for to a page that would praise the recording", () => {
    for (const from of ["/practice/pause?done=1", "/practice/pause?done=1&from=you", "/lessons/the-landing", "/boss", "/say", "/history"]) {
      expect(wayOn({ ...day, from }).key.does, from).toEqual({ do: "leave", href: from });
      expect(wayOn({ ...day, heavy: true, from }).key.does, from).toEqual({ do: "leave", href: "/" });
    }
  });

  it("never blames, threatens or shouts", () => {
    const said = [day, { ...day, scorable: false }, { ...day, repair }, { ...day, close: true }, { ...day, game: { spent: true } }].flatMap((p) => { const w = wayOn(p); return [w.key.label, w.quiet?.label ?? "", w.line ?? ""]; });
    for (const s of said) expect(s).not.toMatch(/!|\.$|lose|lost|miss|last chance|don.t|\b(OK|Yes|No|Submit)\b/i);
  });
});

describe("walking a lesson", () => {
  const lesson = { id: "the-landing", practices: [1, 2, 3] };
  it("is only what a lesson's own page sent", () => {
    expect(walked({ lesson, practice: 1, back: null, done: [1] })).toBeNull();
    expect(walked({ lesson, practice: 1, back: "/", done: [1] })).toBeNull();
    expect(walked({ lesson: null, practice: null, back: "/lessons/the-landing", done: [] })).toBeNull();
    expect(walked({ lesson, practice: 1, back: "/lessons/the-landing", done: [1] })).toEqual({ lesson: "the-landing", of: 3, next: 2, back: "/lessons/the-landing" });
  });
  it("goes to the next with no recording, and round to one that was skipped", () => {
    expect(walked({ lesson, practice: 1, back: "/lessons/x", done: [1, 2] })?.next).toBe(3);
    expect(walked({ lesson, practice: 3, back: "/lessons/x", done: [3] })?.next).toBe(1);
    expect(walked({ lesson, practice: 2, back: "/lessons/x", done: [1, 2, 3] })?.next).toBeNull();
  });
});
