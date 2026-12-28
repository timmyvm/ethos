import { describe, expect, it } from "vitest";
import { accountAsk, after, HOME, leaving, nextUp, ORDER, owedNext, sitting, type Beat, type TakeFacts } from "./result-steps";

/** one that won something, which is all of it; an ordinary one is `plain` */
const all: TakeFacts = { scorable: true, tester: null, said: true, won: true };
const plain: TakeFacts = { ...all, won: false };

describe("what comes after a recording, in order", () => {
  it("is the score and what to do about it, and the record only where something was won", () => {
    expect(sitting(plain)).toEqual(["score", "heard"]);
    expect(sitting(all)).toEqual(["score", "heard", "groove"]);
  });

  it("is one screen for one too short to score, whoever they are", () => {
    for (const tester of [null, "asked", "paused"] as const) expect(sitting({ ...all, scorable: false, tester })).toEqual(["score"]);
  });

  it("leaves out what he has nothing to say about: then it is the score, and home", () => {
    expect(sitting({ ...all, said: false })).toEqual(["score", "groove"]);
    expect(sitting({ ...plain, said: false })).toEqual(["score"]);
  });

  it("asks a tester how it felt before there is a number, and whether it was right straight after", () => {
    expect(sitting({ ...all, tester: "asked" })).toEqual(["felt", "score", "match", "heard", "groove"]);
    expect(sitting({ ...all, tester: "paused" })).toEqual(["score", "match", "heard", "groove"]);
  });

  it("says who won before there is a number, after a game and after the boss", () => {
    expect(sitting({ ...all, round: true })).toEqual(["round", "score", "heard", "groove"]);
    expect(sitting({ ...all, round: true, said: false })).toEqual(["round", "score", "groove"]);
    expect(sitting({ ...all, round: false })).toEqual(["score", "heard", "groove"]);
    /* a tester is asked how it felt before anything is said about it */
    expect(sitting({ ...all, round: true, tester: "asked" })).toEqual(["felt", "round", "score", "match", "heard", "groove"]);
    /* nobody is told they lost something too short to tell, or after words like those */
    for (const not of [{ scorable: false }, { heavy: true }]) expect(sitting({ ...all, round: true, ...not })).not.toContain("round");
  });

  it("goes on from wherever they are, as things stand when they press", () => {
    expect(after("score", all)).toBe("heard");
    expect(after("groove", all)).toBeNull();
    /* what it won was read while they read what he heard */
    expect(after("heard", plain)).toBeNull();
    expect(after("heard", all)).toBe("groove");
    /* found out to be a tester with a number already on the screen: only the second question */
    expect(after("score", { ...all, tester: "asked" })).toBe("match");
    /* a screen that is no longer one of them still knows what is after it */
    expect(after("match", all)).toBe("heard");
  });
});

/* Moving a screen is moving it in the list, and nowhere else. */
describe("the order", () => {
  const at = (all: readonly string[]) => all.map((s) => (ORDER as readonly string[]).indexOf(s));
  const inOrder = (all: readonly string[]) => expect([...at(all)].sort((a, b) => a - b)).toEqual(at(all));
  it("is one list, and everything that is due comes in it", () => {
    expect(new Set(ORDER).size).toBe(ORDER.length);
    for (const tester of [null, "asked", "paused"] as const) for (const said of [false, true]) for (const won of [false, true]) for (const scorable of [false, true]) for (const round of [false, true]) {
      const t = { scorable, tester, said, won, round };
      const all = sitting(t);
      inOrder(all);
      /* and going on from each, one after another, is the same row */
      all.forEach((s, i) => expect(after(s, t)).toBe(all[i + 1] ?? null));
    }
    inOrder(leaving({ stripe: true, since: true }));
  });
});

describe("after words the support line came up for", () => {
  it("never reads them back, wins nothing and asks nothing, whoever they are", () => {
    for (const tester of [null, "asked", "paused"] as const) expect(sitting({ ...all, heavy: true, tester })).toEqual(["score"]);
    /* the day still counts, and Today shows it: nobody is told a joke about it on the way there */
    expect(leaving({ stripe: true, heavy: true, name: true, save: true, reminder: true, since: true })).toEqual([]);
    expect(leaving({ stripe: false, heavy: true, since: true })).toEqual([]);
  });
});

describe("the way out", () => {
  it("is his tail when a stripe is owed, then at most one ask", () => {
    expect(leaving({ stripe: false })).toEqual([]);
    expect(leaving({ stripe: true })).toEqual(["stripe"]);
    expect(leaving({ stripe: true, name: true, save: true, reminder: true, since: true })).toEqual(["stripe", "name"]);
    for (const asks of [{ save: true, since: true }, { reminder: true, since: true }, { since: true }]) expect(leaving({ stripe: false, ...asks })).toHaveLength(1);
  });

  it("asks in the order the app always has: an account, a reminder, how far they have come. Nothing is sold there.", () => {
    expect(leaving({ stripe: false, reminder: true, since: true })).toEqual(["reminder"]);
    expect(leaving({ stripe: false, since: true })).toEqual(["since"]);
    expect(leaving({ stripe: false, save: true, reminder: true })).toEqual(["save"]);
    expect(ORDER.join(" ")).not.toMatch(/taste|premium|offer/);
  });

  it("asks for a name on the first recording and says what a run of days would lose nowhere else", () => {
    expect(accountAsk("rep1")).toEqual({ name: true });
    expect(accountAsk("streak")).toEqual({ save: true });
    expect(accountAsk(null)).toEqual({});
  });
});

/* The screen (components/result/ResultFlow.tsx) asks one thing: what is next from here. So a list in another order is the same walk in that order. */
describe("the whole walk, pressing the orange key", () => {
  const walk = (t: TakeFacts, owed: Parameters<typeof leaving>[0], order: readonly Beat[] = ORDER) => {
    let asked = 0;
    const seen: Beat[] = [sitting(t)[0]];
    for (;;) {
      const at = seen[seen.length - 1];
      /* the last of the recording's own: its key is the way out, and stays so */
      const leaves = after(at, t, order) === null;
      const next = nextUp(at, leaves ? null : t, () => { asked++; return leaving(owed); }, order);
      if (!next) return { seen, asked };
      seen.push(next);
    }
  };
  const owed = { stripe: true, reminder: true, since: true };

  it("is two or three presses after an ordinary one", () => {
    expect(walk(plain, { stripe: true }, HOME).seen).toEqual(["score", "heard", "stripe"]);
    expect(walk(plain, { stripe: false }, HOME).seen).toEqual(["score", "heard"]);
    expect(walk({ ...plain, said: false }, { stripe: false }, HOME).seen).toEqual(["score"]);
  });

  it("is the recording, then what is owed on the way out", () => {
    expect(walk(all, owed).seen).toEqual(["score", "heard", "groove", "stripe", "reminder"]);
    expect(walk({ ...all, tester: "asked", round: true }, { stripe: false }).seen).toEqual(["felt", "round", "score", "match", "heard", "groove"]);
    expect(walk({ ...all, scorable: false }, owed).seen).toEqual(["score", "stripe", "reminder"]);
    expect(walk({ ...all, heavy: true }, { ...owed, heavy: true }).seen).toEqual(["score"]);
  });

  it("shows no more of the recording to somebody who has pressed a way out half way", () => {
    expect(nextUp("score", null, () => leaving(owed))).toBe("stripe");
    expect(nextUp("score", null, () => leaving({ stripe: false }))).toBeNull();
    /* a sheet over the screen they are leaving is on from itself, and not up again */
    expect(nextUp("since", null, () => leaving({ stripe: false, since: true }))).toBeNull();
  });

  it("asks what is owed only once it could come next", () => {
    const never = () => { throw new Error("asked too early"); };
    expect(nextUp("score", all, never)).toBe("heard");
    expect(nextUp("heard", all, never)).toBe("groove");
  });

  it("ends on the record where the next page is Today, which has that record on it", () => {
    expect(walk(all, owed, HOME).seen).toEqual(["score", "heard", "stripe", "reminder", "groove"]);
    expect(walk({ ...all, tester: "asked", round: true }, owed, HOME).seen).toEqual(["felt", "round", "score", "match", "heard", "stripe", "reminder", "groove"]);
    expect(walk(all, { stripe: false }, HOME).seen).toEqual(["score", "heard", "groove"]);
    expect(walk(plain, owed, HOME).seen).toEqual(["score", "heard", "stripe", "reminder"]);
    expect(walk({ ...all, scorable: false }, owed, HOME).seen).toEqual(["score", "stripe", "reminder"]);
    /* nothing comes between words like those and home */
    expect(walk({ ...all, heavy: true }, { ...owed, heavy: true }, HOME).seen).toEqual(["score"]);
  });

  it("shows somebody with no account the record before it asks whose it is", () => {
    expect(walk(all, { stripe: true, name: true, since: true }, HOME).seen).toEqual(["score", "heard", "stripe", "groove", "name"]);
    expect(walk(all, { stripe: false, name: true }, HOME).seen).toEqual(["score", "heard", "groove", "name"]);
  });

  it("is the same screens in either order, each of them once", () => {
    expect([...HOME].sort()).toEqual([...ORDER].sort());
  });

  it("knows when it has to be told what is owed before it can go on", () => {
    /* on the way home the tail and the one ask are before the record, so that is after the last thing said */
    expect(owedNext("score", all, HOME)).toBe(false);
    expect(owedNext("heard", all, HOME)).toBe(true);
    expect(owedNext("score", { ...all, said: false }, HOME)).toBe(true);
    expect(owedNext("score", { ...all, heavy: true }, HOME)).toBe(true);
    /* and anywhere else after the record */
    expect(owedNext("heard", all)).toBe(false);
    expect(owedNext("groove", all)).toBe(true);
    expect(owedNext("score", null)).toBe(true);
    expect(owedNext(HOME[HOME.length - 1], all, HOME)).toBe(false);
  });
});
