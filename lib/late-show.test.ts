import { afterEach, describe, expect, it, vi } from "vitest";
import { holdLate, isLateShow, lateSeen, lateShow, recordingHref, sendHref } from "./late-show";
import type { OutboxRep } from "./rep-outbox";

const who = vi.hoisted(() => ({ me: "a" as string | null }));
vi.mock("./phone-session", () => ({ phoneAccount: () => who.me, phoneUser: () => null }));

const rep = (over: Partial<OutboxRep["fields"]> = {}): OutboxRep => ({ id: "k1", createdAt: 1, audio: new Blob(["x"]), filename: "rep.webm", fields: { lessonId: "topic:t7", mode: "daily", ...over }, owner: "a" });
const answer = (over: object = {}) => ({ repId: "r1", ethosIndex: 674, metrics: { stars: 2 }, ...over });
afterEach(() => { lateSeen(); who.me = "a"; });

describe("one that was sent with nobody watching", () => {
  it("opens as its show, once, and after that as any other", () => {
    expect(recordingHref("r1", "today")).toBe("/rep/r1?from=today");
    holdLate(rep(), answer());
    expect(recordingHref("r1", "today")).toBe("/rep?topic=t7&back=%2F&ready=1&late=r1");
    expect(isLateShow(recordingHref("r1"))).toBe(true);
    expect(lateShow("r1")?.rep.id).toBe("k1");
    lateSeen("r1");
    expect(recordingHref("r1")).toBe("/rep/r1");
  });
  it("is only for one that was scored, and never for a game, a boss or an upload", () => {
    for (const a of [null, {}, answer({ ethosIndex: null }), answer({ duplicate: true }), answer({ metrics: undefined }), answer({ repId: null })]) holdLate(rep(), a);
    for (const lessonId of ["game:interruption", "boss:t3", "hostile-take:x", "upload:y"]) holdLate(rep({ lessonId }), answer());
    holdLate(rep({ mode: "boss" }), answer());
    expect(lateShow("r1")).toBeNull();
  });
  it("is nobody else's on the same phone", () => {
    holdLate(rep(), answer());
    who.me = "b";
    expect(lateShow("r1")).toBeNull();
    expect(recordingHref("r1")).toBe("/rep/r1");
  });
  it("one they press is sent from the recorder, where its show is", () => {
    expect(sendHref(rep())).toBe("/rep?topic=t7&back=%2F&ready=1&send=k1");
    for (const lessonId of ["game:interruption", "boss:t3", "hostile-take:x", "upload:y"]) expect(sendHref(rep({ lessonId })), lessonId).toBeNull();
  });
  it("keeps the sound of no more than three", () => {
    for (const n of [1, 2, 3, 4]) holdLate(rep(), answer({ repId: `r${n}` }));
    expect([1, 2, 3, 4].map((n) => !!lateShow(`r${n}`))).toEqual([false, true, true, true]);
  });
});
