import { describe, expect, it, vi } from "vitest";
import { recordingName } from "./log";
import type { OutboxRep } from "./rep-outbox";
import { waitingFrom, waitingTakes, waitsSay, type WaitingTake } from "./waiting-takes";
import type { WaitingState } from "./home-modes";

const phone = vi.hoisted(() => ({ kept: [] as unknown[], answer: null as Promise<boolean> | null, said: true }));
vi.mock("./rep-outbox", async (real) => ({ ...(await real<typeof import("./rep-outbox")>()), outboxAll: async () => phone.kept }));
vi.mock("./ai-consent", async (real) => ({ ...(await real<typeof import("./ai-consent")>()), saidYes: () => phone.said, waitsForYes: () => phone.answer }));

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

/* On the kind of signal that has a recording waiting, the server's answer about the yes can be a long time coming, or never come. */
describe("waitingTakes: what the phone knows is said at once", () => {
  const told = () => { const all: WaitingTake[][] = []; return { all, say: (t: WaitingTake[]) => void all.push(t) }; };
  /* "It sends itself when you're back" was said to somebody who had not said yes, so it never did. First, because what a server last answered is held after this. */
  it("says from the first that one is waiting for them, where this phone knows of no yes", async () => {
    phone.kept = [held("mine", "u1", { lessonId: "topic:t1" })];
    phone.said = false;
    phone.answer = new Promise(() => {});
    const { all, say } = told();
    void waitingTakes("u1", undefined, say);
    await new Promise((r) => setTimeout(r, 0));
    expect(all.map((t) => t[0].consent)).toEqual([true]);
    phone.said = true;
  });
  it("says one is waiting before the server has said a word", async () => {
    phone.kept = [held("mine", "u1", { lessonId: "topic:t1" })];
    phone.answer = new Promise(() => {});
    const { all, say } = told();
    void waitingTakes("u1", undefined, say);
    await new Promise((r) => setTimeout(r, 0));
    expect(all.map((t) => t.map((x) => [x.id, x.consent]))).toEqual([[["mine", false]]]);
  });
  it("says it again only when it is waiting on something else than it said", async () => {
    phone.kept = [held("mine", "u1", { lessonId: "topic:t1" })];
    phone.answer = Promise.resolve(false);
    const same = told();
    await waitingTakes("u1", undefined, same.say);
    expect(same.all).toHaveLength(1);
    phone.answer = Promise.resolve(true);
    const asks = told();
    await waitingTakes("u1", undefined, asks.say);
    expect(asks.all.map((t) => t[0].consent)).toEqual([false, true]);
    /* and the next time it is said right the first time */
    const again = told();
    await waitingTakes("u1", undefined, again.say);
    expect(again.all.map((t) => t[0].consent)).toEqual([true]);
    phone.answer = Promise.resolve(false);
    await waitingTakes("u1", undefined, told().say);
  });
  it("is said to the read that stands, when an older one has already learnt it", async () => {
    phone.kept = [held("mine", "u1", { lessonId: "topic:t1" })];
    phone.answer = Promise.resolve(true);
    const older = told(), newer = told();
    await Promise.all([waitingTakes("u1", undefined, older.say), waitingTakes("u1", undefined, newer.say)]);
    expect(newer.all.map((t) => t[0].consent)).toEqual([false, true]);
    phone.answer = Promise.resolve(false);
    await waitingTakes("u1", undefined, told().say);
  });
  it("says there are none, and asks nobody anything", async () => {
    phone.kept = [held("theirs", "u2", { lessonId: "topic:t1" })];
    phone.answer = Promise.reject(new Error("asked"));
    phone.answer.catch(() => {});
    const { all, say } = told();
    await waitingTakes("u1", undefined, say);
    expect(all).toEqual([[]]);
  });
});

describe("waitsSay: what the Log's box says of one", () => {
  const ALL: WaitingState[] = ["send", "offline", "consent", "sending", "failed"];
  it("has a key only where something would come of pressing it", () => {
    expect(ALL.filter((s) => waitsSay(s).key === null)).toEqual(["offline", "sending"]);
    expect(waitsSay("offline").line).toBe("It sends itself when you’re online.");
    /* the key opens the question, and does not answer it. Nobody is told that it is on its way while it is waiting for them. */
    expect(waitsSay("consent")).toEqual({ title: "It needs your yes", line: "It goes once you agree.", key: "Read and agree" });
    for (const s of ALL) if (s !== "sending") expect(waitsSay(s).title).not.toMatch(/on its way/);
  });
  it("says what will happen to it in one sentence or two, and never blames anybody", () => {
    for (const s of ALL) {
      const { title, line } = waitsSay(s);
      expect(title).not.toMatch(/[.!]$|number/);
      expect(line).toMatch(/\.$/);
      expect(line).not.toMatch(/\u2014|server|error|sorry|\btake\b|'/i);
      expect(line.length).toBeLessThanOrEqual(40);
    }
  });
});
