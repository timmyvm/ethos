"use client";

import { flushSync } from "react-dom";
import { still } from "@/components/press/still";
import { applyTheme } from "@/components/Theme";
import type { Theme } from "@/lib/prefs";

const LIGHT = { ground: "#ffffff", ink: "#1c1a19", line: "#e6e3e1", booth: "#1c1a19", ring: "#302c2b", gold: "#fff2cc", figure: "#8a5a00", lit: "#f3f1ef" };
const DARK = { ground: "#121212", ink: "#f3f1ef", line: "#383533", booth: "#232120", ring: "#343130", gold: "#3a2c08", figure: "#ffd062", lit: "#f3f1ef" };
/** the skills' colours, from the rim in (components/record/record.css) */
const CUT = ["#ff4d90", "#4b86ff", "#ffb02e", "#19c2cf", "#a672ff"];

/** The record is the same in both, so it is drawn once: cut in two with the rest of the page it had a seam down the middle of it. */
const Record = () => (
  <>
    <circle cx="48" cy="107.500" r="31" fill="#bf4300" />
    <circle cx="48" cy="104.500" r="31" fill="#f5600a" />
    <circle cx="48" cy="104.500" r="27.500" fill="#2a2523" />
    {CUT.map((hue, i) => <circle key={hue} cx="48" cy="104.500" r={25.4 - i * 3} fill="none" stroke={hue} strokeWidth="2" strokeDasharray={`${22 - i * 2.6} 2.2`} transform={`rotate(${i * 47} 48 104.500)`} />)}
    <circle cx="48" cy="104.500" r="9.500" fill="#f5600a" />
  </>
);

/** Today in that theme, as small as a stamp: its two figures, the topic, the record in its booth and the tabs. The phone's own is both, one half each. */
export function Looks({ theme }: { theme: Theme }) {
  const page = (c: typeof LIGHT) => (
    <>
      <rect width="96" height="168" fill={c.ground} />
      <rect x="8" y="12" width="38" height="24" rx="5" fill={c.booth} />
      <rect x="13" y="18" width="19" height="6" rx="2" fill={c.lit} />
      <rect x="50" y="12" width="38" height="24" rx="5" fill={c.gold} />
      <rect x="55" y="18" width="8" height="6" rx="2" fill={c.figure} />
      {[0, 1, 2, 3, 4].map((i) => <rect key={i} x={55 + i * 5.6} y="27.500" width="4" height="5" rx="1.2" fill="#ffb800" />)}
      <rect x="8" y="45" width="66" height="6.500" rx="3.250" fill={c.ink} />
      <rect x="8" y="55" width="45" height="6.500" rx="3.250" fill={c.ink} />
      <rect x="8" y="69" width="80" height="73" rx="8" fill={c.booth} />
      <path d="M12.500 71.300A8 8 0 0 1 16 69h64a8 8 0 0 1 3.500 2.300A42 42 0 0 1 88 80v48a42 42 0 0 1-8 14H16a42 42 0 0 1-8-14V80a42 42 0 0 1 4.500-8.700z" fill={c.ring} />
      <rect y="150" width="96" height="1.500" fill={c.line} />
      {[0, 1, 2, 3].map((i) => <circle key={i} cx={15 + i * 22} cy="159.500" r="3.200" fill={i ? c.line : c.ink} />)}
    </>
  );
  return (
    <svg viewBox="0 0 96 168" aria-hidden="true" className="looks-page">
      {page(theme === "dark" ? DARK : LIGHT)}
      {theme === "system" ? <svg x="48" width="48" height="168" viewBox="48 0 48 168">{page(DARK)}</svg> : null}
      <Record />
    </svg>
  );
}

/** How long a new theme takes to reach the furthest corner. */
const SPREADS_MS = 420;

/**
 * A theme is put on from the picture of it that was pressed: it spreads out of that one until
 * the page is in it. `keep` is what else is to be true once it is on. Where a phone cannot
 * (Safari before 18), or less motion is asked for, it is simply on.
 */
export function putOn(theme: Theme, from: Element | null, keep: () => void): void {
  const on = () => { flushSync(keep); applyTheme(theme); };
  const page = document.documentElement, was = page.dataset.theme;
  if (!from || !document.startViewTransition || still()) return on();
  const { left, top, width, height } = from.getBoundingClientRect(), x = left + width / 2, y = top + height / 2;
  const far = Math.hypot(Math.max(x, innerWidth - x), Math.max(y, innerHeight - y));
  page.dataset.themeSpreads = "";
  const spread = document.startViewTransition(on);
  spread.ready
    .then(() => {
      /* the phone's own is what is on already, and there is nothing to spread */
      if (page.dataset.theme === was) return spread.skipTransition();
      page.animate({ clipPath: [`circle(0px at ${x}px ${y}px)`, `circle(${far}px at ${x}px ${y}px)`] }, { duration: SPREADS_MS, easing: "cubic-bezier(0.45, 0, 0.25, 1)", pseudoElement: "::view-transition-new(root)" });
    })
    /* the page was left, or something else began: the theme is on all the same */
    .catch(() => {});
  spread.finished.finally(() => { delete page.dataset.themeSpreads; }).catch(() => {});
}
