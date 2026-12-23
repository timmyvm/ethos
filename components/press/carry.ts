"use client";

import { still } from "./still";

/**
 * Where something was on the last screen, so that on this one it comes from
 * there and never jumps: the line and Demos go from the recorder to the score,
 * and the line goes from the score to the record.
 */
const were = new Map<string, DOMRect>();
export const leaveAt = (name: "line" | "him", el: Element | null | undefined) => { if (el) were.set(name, el.getBoundingClientRect()); };
export function comeFrom(name: "line" | "him", el: HTMLElement | null) {
  const from = were.get(name);
  were.delete(name);
  if (!el || !from || still()) return;
  const to = el.getBoundingClientRect();
  if (!to.width || !to.height) return;
  /* a phone may be drawn smaller than it is laid out */
  const k = to.width / (el.offsetWidth || 1) || 1;
  const frames = [{ transformOrigin: "0 0", transform: `translate(${(from.left - to.left) / k}px, ${(from.top - to.top) / k}px) scale(${from.width / to.width}, ${from.height / to.height})` }, { transformOrigin: "0 0", transform: "none" }];
  try { el.animate(frames, { duration: 400, easing: getComputedStyle(el).getPropertyValue("--move").trim() }); }
  catch { el.animate(frames, { duration: 400, easing: "cubic-bezier(0.23, 1, 0.32, 1)" }); }
}
