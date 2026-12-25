import { describe, expect, it } from "vitest";
import { dayKey } from "./days";
import { DAY_ROTATION, gameOfTheDay } from "./games";
import { canSayAgain } from "./say-again";

const NOW = new Date(2026, 11, 25, 15, 0);
const free = gameOfTheDay(dayKey(NOW)), other = DAY_ROTATION.find((g) => g !== free)!;
const said = (id: string, over = {}) => canSayAgain(`game:${id}:x1`, { premium: false, rounds: [], now: NOW, ...over });
const row = (id: string) => ({ lesson_id: `game:${id}:x1`, created_at: new Date(2026, 11, 25, 9, 0).toISOString() }) as never;

describe("an old recording, said again", () => {
  it("is offered for everything that is not a round of a Premium game, whatever the plan is", () => {
    for (const filed of ["lesson:the-cold-open:1", "topic:x", "game:qa:q4", "boss:el-nino", "hostile-take", null, undefined])
      for (const premium of [true, false, null]) expect(canSayAgain(filed, { premium, rounds: [], now: NOW }), `${filed} ${premium}`).toBe(true);
  });
  it("a Premium game is offered on Premium, and on a free plan on the day it is free, once", () => {
    expect(said(other, { premium: true })).toBe(true);
    expect(said(free)).toBe(true);
    expect(said(other)).toBe(false);
    expect(said(free, { rounds: [row(free)] })).toBe(false);
    expect(said(free, { rounds: [row(other)] })).toBe(true);
  });
  it("is offered where the plan is not known: that is never held against them", () => {
    expect(said(other, { premium: null })).toBe(true);
  });
});
