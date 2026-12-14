import { describe, expect, it } from "vitest";
import { objectBoxSize } from "@/components/rep/TopicCard";

/*
 * The recorder card's lesson glyph grows with a tall card (#566). The
 * bands and rooms are the ones the camera measured (DECISIONS #566):
 * a 390x844 ready card with a typical topic has a 247 band, a 430x932
 * one 375, and the room right of "Today's practice" is about 200 at 390
 * and 240 at 430.
 */
describe("the recorder card's object box", () => {
  it("keeps 390x844's ready box at 160 for a typical topic", () => {
    expect(objectBoxSize({ display: true, narrow: false, band: 247, room: 200 }).size).toBe(160);
  });

  it("grows a 430x932 ready box to its band's share, up to 240", () => {
    expect(objectBoxSize({ display: true, narrow: false, band: 375, room: 240 }).size).toBe(240);
    expect(objectBoxSize({ display: true, narrow: false, band: 340, room: 240 }).size).toBe(218);
  });

  it("keeps a ready box right of the eyebrow, as before", () => {
    expect(objectBoxSize({ display: true, narrow: false, band: 375, room: 150 }).size).toBe(150);
    expect(objectBoxSize({ display: true, narrow: false, band: 250, room: 92 }).size).toBe(92);
  });

  it("never stands a box taller than its band (a short phone)", () => {
    expect(objectBoxSize({ display: true, narrow: false, band: 92, room: 200 }).size).toBe(92);
    expect(objectBoxSize({ display: false, narrow: false, band: 31, room: 200 }).size).toBe(31);
  });

  it("grows an idle box on a tall card, never under its 112", () => {
    expect(objectBoxSize({ display: false, narrow: false, band: 165, room: 200 }).size).toBe(112);
    expect(objectBoxSize({ display: false, narrow: false, band: 280, room: 240 }).size).toBe(179);
    expect(objectBoxSize({ display: false, narrow: false, band: 280, room: 100 }).size).toBe(112);
  });

  it("leaves a narrow phone's boxes as they were", () => {
    expect(objectBoxSize({ display: true, narrow: true, band: 400, room: 300 })).toEqual({ size: 112, base: 112 });
    expect(objectBoxSize({ display: false, narrow: true, band: 400, room: 300 })).toEqual({ size: 96, base: 96 });
  });
});
