import { describe, expect, it } from "vitest";
import { recordingName } from "./log";
import { landedLine, type OutboxRep } from "./rep-outbox";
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
    expect(today.name).toBe("Today's practice");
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

describe("landedLine: the toast when a held take lands", () => {
  const at = 0;
  it("says the length, the score and where it is", () => {
    expect(landedLine([{ id: "a", repId: "r", seconds: 34, ethosIndex: 665, at }])).toBe("Your 0:34 recording scored 665. It's in your Log.");
    expect(landedLine([{ id: "a", repId: "r", seconds: 34, ethosIndex: null, at }])).toBe("Your 0:34 recording is in your Log.");
    expect(landedLine([{ id: "a", repId: "r", seconds: null, ethosIndex: 612, at }])).toBe("Your recording scored 612. It's in your Log.");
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
      "Ethos heard no speech in your 0:06 recording, so it wasn't kept."
    );
    expect(landedLine([{ id: "a", repId: null, seconds: null, ethosIndex: null, dropped: true, at }])).toBe(
      "Your recording couldn't be read, so it wasn't kept."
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
