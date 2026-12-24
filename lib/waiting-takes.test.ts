import { describe, expect, it } from "vitest";
import { recordingName } from "./log";
import { readFileSync } from "node:fs";
import { stripsOf } from "@/components/OutboxRetry";
import { againHref } from "./rep-config";
import { giveBackLandings, landedLine, takeLandings, type Landing, type OutboxRep } from "./rep-outbox";
import { waitingFrom } from "./waiting-takes";

/*
 * The takes waiting to send (the premium-states plan, S4): the outbox's
 * rows as Today and the Log show them, the account's own only, named as
 * a kept take is named, with the length the envelope carries.
 */
const envelope = (seconds: number) => JSON.stringify({ rate: 20, clock: true, levels: Array(seconds * 20).fill(0.3) });
function held(id: string, owner: string | null | undefined, fields: Record<string, string>, createdAt = 1_000): OutboxRep {
  return {
    id,
    createdAt,
    audio: new Blob(["a"], { type: "audio/webm" }),
    filename: "rep.webm",
    fields,
    ...(owner === undefined ? {} : { owner }),
  };
}

describe("waitingFrom", () => {
  it("keeps the account's own takes, and one made with no session; never another account's", () => {
    const reps = [
      held("mine", "u1", { lessonId: "topic:t1" }),
      held("theirs", "u2", { lessonId: "topic:t1" }),
      held("no-session", null, { lessonId: "topic:t1" }),
    ];
    expect(waitingFrom(reps, "u1").map((t) => t.id).sort()).toEqual(["mine", "no-session"]);
    expect(waitingFrom(reps, null).map((t) => t.id)).toEqual(["no-session"]);
  });

  it("names it as a kept take is named, and titles it by its topic", () => {
    const [today] = waitingFrom([held("a", "u1", { lessonId: "topic:t1", mode: "daily" })], "u1");
    expect(today.name).toBe("Today’s practice");
    expect(today.name).toBe(recordingName({ lesson_id: "topic:t1", mode: "daily" }));
    expect(today.topic).toBe("The most overrated piece of advice you've been given");
    const [boss] = waitingFrom([held("b", "u1", { lessonId: "boss:great-vowel-shift", mode: "boss" })], "u1");
    expect(boss.name).toBe("Weekly boss");
  });

  it("measures its length off the envelope, samples over rate, and says none without one", () => {
    const [a, b] = waitingFrom(
      [held("a", "u1", { lessonId: "topic:t1", envelope: envelope(34) }, 2), held("b", "u1", { lessonId: "topic:t1" }, 1)],
      "u1"
    );
    expect(a.seconds).toBe(34);
    expect(b.seconds).toBeNull();
  });

  it("puts the newest first, by when it was spoken", () => {
    const reps = [
      held("older", "u1", { lessonId: "topic:t1", recordedAt: "5000" }, 9_000),
      held("newer", "u1", { lessonId: "topic:t1" }, 6_000),
    ];
    const out = waitingFrom(reps, "u1");
    expect(out.map((t) => t.id)).toEqual(["newer", "older"]);
    expect(out[1].at).toBe(5_000);
  });

  it("carries the hold for the yes and what this tab is sending", () => {
    const [t] = waitingFrom([held("a", "u1", { lessonId: "topic:t1" })], "u1", { consent: true, inFlight: (id) => id === "a" });
    expect(t).toMatchObject({ consent: true, sending: true });
  });
});

describe("landedLine: what the strip says when a held one lands", () => {
  const at = 0;
  it("says the length and the score, or where it is when it has none", () => {
    expect(landedLine([{ id: "a", repId: "r", seconds: 34, ethosIndex: 665, at }])).toBe("Your 0:34 recording scored 665.");
    expect(landedLine([{ id: "a", repId: "r", seconds: 34, ethosIndex: null, at }])).toBe("Your 0:34 recording is in your Log.");
    expect(landedLine([{ id: "a", repId: "r", seconds: null, ethosIndex: 612, at }])).toBe("Your recording scored 612.");
  });

  it("counts several", () => {
    const two = [
      { id: "a", repId: "r1", seconds: 34, ethosIndex: 665, at },
      { id: "b", repId: "r2", seconds: 20, ethosIndex: null, at },
    ];
    expect(landedLine(two)).toBe("Your 2 recordings are in your Log.");
  });

  it("says a take let go, and why where it knows", () => {
    expect(landedLine([{ id: "a", repId: null, seconds: 6, ethosIndex: null, dropped: true, unheard: true, at }])).toBe(
      "Ethos heard no speech in your 0:06 recording, so it wasn’t kept."
    );
    expect(landedLine([{ id: "a", repId: null, seconds: null, ethosIndex: null, dropped: true, at }])).toBe(
      "Your recording couldn’t be read, so it wasn’t kept."
    );
  });

  it("says nothing of nothing, and every line plainly", () => {
    expect(landedLine([])).toBeNull();
    const lines = [
      landedLine([{ id: "a", repId: "r", seconds: 34, ethosIndex: 665, at }]),
      landedLine([{ id: "a", repId: null, seconds: 6, ethosIndex: null, dropped: true, unheard: true, at }]),
    ];
    for (const l of lines) {
      expect(l).not.toMatch(/—|–/);
      expect(l).not.toMatch(/\b(gym|workout|drill|reps?|training|confidence|phone)\b/i);
    }
  });
});

describe("stripsOf: what Today says of the ones that went on without them, and what can be done about each", () => {
  const one = (over: Partial<Landing>): Landing => ({ id: "a", repId: "r", seconds: 34, ethosIndex: 665, at: 0, ...over });
  const lost = (over: Partial<Landing>) => one({ id: "b", repId: null, ethosIndex: null, dropped: true, lessonId: "lesson:the-landing:2:t9", ...over });
  const says = (fresh: Landing[]) => stripsOf(fresh, againHref).map(({ line, key, href }) => ({ line, key, href }));

  it("opens the one that landed: it is the score they waited for", () => {
    expect(says([one({ repId: "r7" })])).toEqual([{ line: "Your 0:34 recording scored 665.", key: "See it", href: "/rep/r7" }]);
    /* stored, and the answer never said under what: it is the newest in the Log */
    expect(says([one({ repId: null })])[0].href).toBe("/history");
    expect(says([one({}), one({ id: "c" })])).toEqual([{ line: "Your 2 recordings are in your Log.", key: "See them", href: "/history" }]);
  });

  it("offers one that was lost again, on what it was about, and says it before any score", () => {
    expect(says([one({}), lost({ unheard: true, seconds: 6 })])).toEqual([
      { line: "Ethos heard no speech in your 0:06 recording, so it wasn’t kept.", key: "Record it again", href: "/rep?lesson=the-landing&q=2&topic=t9&back=%2F&ready=1" },
      { line: "Your 0:34 recording scored 665.", key: "See it", href: "/rep/r" },
    ]);
  });

  it("never leaves one lost unsaid behind another, and says nothing of nothing", () => {
    expect(says([lost({ seconds: 12 }), lost({ seconds: 40 })]).map((s) => s.line)).toEqual(["Your 0:12 recording couldn’t be read, so it wasn’t kept.", "Your 0:40 recording couldn’t be read, so it wasn’t kept."]);
    expect(says([])).toEqual([]);
  });

  it("stands on Today until it is pressed or they leave, and only on the Log, where the recording has just come in, does it go by itself", () => {
    const strip = readFileSync("components/OutboxRetry.tsx", "utf8");
    expect(strip).toMatch(/const goes = passing && !!now && !now\.lost;/);
    expect(strip).toMatch(/if \(!goes\) return;\s+const out = window\.setTimeout/);
    expect(readFileSync("components/home/Today.tsx", "utf8")).toContain("<OutboxLandedToast again={againHref} />");
    expect(readFileSync("app/history/page.tsx", "utf8")).toContain("<OutboxLandedToast again={againHref} passing />");
  });

  it("is said when they are back, if its key took them away from one behind it", () => {
    takeLandings();
    giveBackLandings([one({ at: Date.now() })]);
    expect(takeLandings()).toHaveLength(1);
    expect(takeLandings()).toEqual([]);
  });
});
