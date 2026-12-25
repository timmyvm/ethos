"use client";

import { flushSync } from "react-dom";
import { still } from "@/components/press/still";
import { applyTheme } from "@/components/Theme";
import type { Theme } from "@/lib/prefs";

const LIGHT = { ground: "#ffffff", ink: "#3a3633", line: "#e6e3e1" };
const DARK = { ground: "#121212", ink: "#f3f1ef", line: "#383533" };
/** the skills' colours, from the rim in (components/record/record.css) */
const CUT = ["#ff4d90", "#4b86ff", "#ffb02e", "#19c2cf", "#a672ff"];

/** Today in that theme, as small as a stamp: what it says, their record, the key and the tabs. The phone's own is both, one half each. */
export function Looks({ theme }: { theme: Theme }) {
  const page = (c: typeof LIGHT) => (
    <>
      <rect width="96" height="168" fill={c.ground} />
      <rect x="11" y="17" width="44" height="8" rx="4" fill={c.ink} />
      <rect x="11" y="31" width="62" height="5" rx="2.5" fill={c.line} />
      <circle cx="48" cy="78" r="33" fill="#2a2523" />
      {CUT.map((hue, i) => <circle key={hue} cx="48" cy="78" r={30.2 - i * 3.6} fill="none" stroke={hue} strokeWidth="2.5" strokeDasharray={`${26 - i * 3} 2.4`} transform={`rotate(${i * 47} 48 78)`} />)}
      <circle cx="48" cy="78" r="12" fill="#f6e9da" />
      <rect x="11" y="124" width="74" height="13" rx="5" fill="#bf4300" />
      <rect x="11" y="121.5" width="74" height="13" rx="5" fill="#f5600a" />
      <rect y="147" width="96" height="1.5" fill={c.line} />
      {[0, 1, 2, 3].map((i) => <circle key={i} cx={15 + i * 22} cy="158" r="3.2" fill={i ? c.line : c.ink} />)}
    </>
  );
  return (
    <svg viewBox="0 0 96 168" aria-hidden="true" className="looks-page">
      {page(theme === "dark" ? DARK : LIGHT)}
      {theme === "system" ? <svg x="48" width="48" height="168" viewBox="48 0 48 168">{page(DARK)}</svg> : null}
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
