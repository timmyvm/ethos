"use client";

import { SLOTS } from "@/components/press/Line";
import { still } from "@/components/press/still";
import { ENVELOPE_RATE } from "@/lib/envelope";
import { earOf, place, type Ear } from "@/lib/voice-line";

/** how often it takes another look at how loud this room and this voice are, in samples: half a second */
const LISTEN = 10;

/** How many of the row, from the first, are what was asked of them, once they have gone past it. */
const got = (goal: number, seconds: number) => (seconds > goal ? Math.round((goal / seconds) * SLOTS) : 0);

/**
 * Stands the dots of a line up as somebody talks. It writes the page itself, one
 * bar at a time and never more than twenty times a second, so a mic that is open
 * costs React nothing.
 *
 * The row stands for `goal` seconds. Past that it draws in to make room, and
 * stops nobody. Where that is a thing to reach (`prize`), and not only the end of
 * the time there is, the bars that reached it are gold.
 */
export function pen(goal: number, prize = false): (row: HTMLElement | null, levels: number[]) => void {
  let ear: Ear | null = null;
  let heard = 0;
  let on: HTMLElement | null = null;
  return (row, levels) => {
    if (!row || (levels.length === heard && row === on)) return;
    const before = ear;
    if (!ear || levels.length < 2 * LISTEN || Math.floor(levels.length / LISTEN) !== Math.floor(heard / LISTEN)) ear = earOf(levels);
    /* a new row, or a louder voice than there has been, or no room left: all of it moves */
    const moved = !before || Math.abs(before.voice - ear.voice) > before.voice * 0.05 || Math.abs(before.room - ear.room) > ear.voice * 0.05;
    const seconds = levels.length / ENVELOPE_RATE;
    const each = (Math.max(goal, seconds) * ENVELOPE_RATE) / SLOTS;
    const last = Math.min(SLOTS - 1, Math.floor((levels.length - 1) / each));
    const from = row !== on || moved || seconds > goal ? 0 : Math.min(last, Math.max(0, Math.floor((heard - 1) / each)));
    if (!moved) ear = before;
    const gold = prize ? got(goal, seconds) : 0;
    for (let i = from; i <= last; i++) {
      const bar = row.children[i] as HTMLElement | undefined;
      if (!bar) continue;
      bar.style.setProperty("--h", place(levels, i * each, (i + 1) * each, ear!).toFixed(3));
      bar.dataset.up = "";
      if (i < gold) bar.dataset.got = "";
      else delete bar.dataset.got;
    }
    heard = levels.length;
    on = row;
  };
}

/** A line that has stopped growing, as it was the moment it did: which places had been reached, how tall each was, and how many of them are gold. */
export function reached(levels: number[], goal: number, prize = false): { bars: number[]; to: number; gold: number } {
  const bars = Array<number>(SLOTS).fill(0);
  if (levels.length === 0) return { bars, to: 0, gold: 0 };
  const ear = earOf(levels);
  const each = (Math.max(goal, levels.length / ENVELOPE_RATE) * ENVELOPE_RATE) / SLOTS;
  const to = Math.min(SLOTS, Math.floor((levels.length - 1) / each) + 1);
  for (let i = 0; i < to; i++) bars[i] = place(levels, i * each, (i + 1) * each, ear);
  return { bars, to, gold: prize ? got(goal, levels.length / ENVELOPE_RATE) : 0 };
}

/** They are starting over: every bar lies down into its dot again, and the minute is one nobody has spoken. */
export function lieDown(row: HTMLElement | null) {
  const up = [...(row?.children ?? [])].filter((bar): bar is HTMLElement => (bar as HTMLElement).dataset.up !== undefined);
  const look = (bar: HTMLElement) => { const c = getComputedStyle(bar); return { height: c.height, width: c.width, backgroundColor: c.backgroundColor }; };
  const was = still() ? null : up.map(look);
  for (const bar of up) {
    delete bar.dataset.up;
    delete bar.dataset.got;
    bar.style.setProperty("--h", "0");
  }
  if (!was || up.length === 0) return;
  const dot = look(up[0]);
  up.forEach((bar, i) => bar.animate([was[i], { ...dot, height: dot.width }], { duration: 260, easing: "cubic-bezier(0.23, 1, 0.32, 1)" }));
}
