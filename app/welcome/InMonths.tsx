"use client";

/**
 * "In three months you can play day one back", shown: the record their minutes
 * would make, made in front of them. It is the first one anybody sees, so it says
 * what one is by being made and not in words. Day one is on it alone, with its
 * name beside it; the rest are cut after it, the newest the one wide enough to
 * read, as on their own; and each time one is full it goes gold and slides
 * behind, the first with day one still on it.
 *
 * Under it is the finished picture all along (components/record/Disc.tsx). What
 * is not cut yet is a sheet of bare vinyl over that, drawn in to the middle, so
 * a phone only moves pictures it already has. A tap brings the rest at once.
 * With less motion, and for somebody who has come back to it, it is simply there.
 */

import { useLayoutEffect, useMemo, useRef } from "react";
import type { TraitId } from "@/content/traits";
import { NEW_MS, still } from "@/components/press/still";
import { Disc, PRESSED } from "@/components/record/Disc";
import type { Daily } from "@/lib/daily-goal";
import { haptic } from "@/lib/haptics";
import { PER_RECORD, R, bars, lay, swing } from "@/lib/record";
import { cutTimes, pretend } from "@/lib/welcome-record";
import { inThreeMonths } from "@/lib/welcome-steps";

/** its own way in (`.slide`), and then day one alone, until he gets to it in what he is saying */
const COMES_MS = 480;
const ALONE_MS = 420;
/** the gold goes out from the label to the rim, and then behind */
const GILDS_MS = 110;
const SLIDES_MS = 340;

export function InMonths({ minutes, skill }: { minutes: Daily; skill: TraitId }) {
  const { minutes: all, records } = inThreeMonths(minutes);
  const { on, golds } = useMemo(() => pretend(all, skill), [all, skill]);
  const box = useRef<HTMLDivElement>(null);
  /** the only groove on a record with one recording on it, as it is drawn on theirs */
  const one = useMemo(() => { const { r, wide } = lay(1).at[0]; return bars(golds[0][0], r, wide, swing(r).at); }, [golds]);

  useLayoutEffect(() => {
    const el = box.current!;
    const the = (q: string) => el.querySelector<HTMLElement>(q)!;
    const [rc, name, count, bare, gilt] = [".rc", ".day-one", ".rc-label > b", ".bare-vinyl", ".going-gold"].map(the);
    const behind = [...el.querySelectorAll<HTMLElement>(".rc-gold > *")];
    const u = rc.offsetWidth / 400;
    /* Its name stands clear of whatever it is beside, by the corner of it that comes nearest: over the first record's rim, and then over the gold one's, which is the last of the fan. */
    const far = behind.length - 1;
    const over = (cx: number, cy: number, r: number) => cy - Math.sqrt(Math.max(0, r ** 2 - (name.offsetLeft / u + name.offsetWidth / u - cx) ** 2)) - 9 - name.offsetHeight / u;
    const at = { first: over(200, 200, 200) * u, gold: over(119 + 3.4 * far, 99 - 9 * far, 125) * u - 12 };
    name.style.top = `${at.gold}px`;

    const slide = el.closest<HTMLElement>(".slide");
    if (still() || slide?.dataset.way === "-1" || slide?.hasAttribute("data-sudden")) return;
    const last = behind.length;
    const times = cutTimes(last + 1, ALONE_MS + GILDS_MS * last);
    const press = (k: number) => { const [vinyl, ghost] = PRESSED[k % PRESSED.length]; rc.style.setProperty("--vinyl", vinyl); rc.style.setProperty("--ghost", ghost); };
    /** so much of the one that is on */
    const cut = (k: number, p: number) => {
      bare.style.transform = `scale(${1 - p * (1 - R.label / R.vinyl)})`;
      bare.style.color = `var(--cut-${on[Math.min(PER_RECORD - 1, Math.floor(p * PER_RECORD))].hue})`;
      count.textContent = String(Math.max(1, Math.round((k + p) * PER_RECORD)));
    };
    let raf = 0;
    const born = performance.now();
    const whole = () => {
      cancelAnimationFrame(raf);
      document.removeEventListener("pointerdown", hurry, true);
      el.removeAttribute("data-making");
      press(last);
      count.textContent = String(all);
      name.style.transform = "";
      behind.forEach((g) => { g.style.visibility = ""; });
    };
    const hurry = () => { if (performance.now() - born > NEW_MS) whole(); };
    let k = 0;
    let from = born + COMES_MS + ALONE_MS;
    let gold = false;
    const step = (t: number) => {
      const p = Math.min(1, Math.max(0, (t - from) / times[k]));
      cut(k, k < last ? p : 1 - (1 - p) ** 2);
      if (p === 1 && k === last) return whole();
      if (p === 1) {
        if (!gold) { gold = true; haptic("detent"); }
        const g = Math.min(1, (t - from - times[k]) / GILDS_MS);
        gilt.style.visibility = "visible";
        gilt.style.transform = `scale(${0.3 + 0.7 * (1 - (1 - g) ** 2)})`;
        if (g === 1) {
          /* the next is on, and it comes out from behind it */
          const ease = { duration: SLIDES_MS, easing: "cubic-bezier(0.3, 0.7, 0.25, 1)" };
          behind[k].style.visibility = "";
          behind[k].animate([{ transform: `translate(${81 * u}px, ${101 * u + 12}px) scale(1.55)` }, { transform: getComputedStyle(behind[k]).transform }], ease);
          if (!k) { name.style.transform = ""; name.animate([{ transform: `translateY(${at.first - at.gold}px)` }, { transform: "none" }], ease); }
          press(++k);
          cut(k, 0);
          gilt.style.visibility = "";
          gold = false;
          from = t;
        }
      }
      raf = requestAnimationFrame(step);
    };
    el.dataset.making = "";
    behind.forEach((g) => { g.style.visibility = "hidden"; });
    name.style.transform = `translateY(${at.first - at.gold}px)`;
    press(0);
    cut(0, 0);
    raf = requestAnimationFrame(step);
    document.addEventListener("pointerdown", hurry, true);
    return whole;
  }, [all, on]);

  return (
    <div ref={box} className="in-months absolute inset-0 flex flex-col">
      <p className="tip" style={{ padding: "min(16px, 1.8cqh) 30cqw 0 var(--gutter)", fontSize: "min(18px, 4.7cqw)" }}>That’s {all} minutes of you.</p>
      <div className="rc-deck" style={{ paddingBottom: "min(38px, 4.2cqh)" }}>
        <Disc grooves={on} gold={golds} him={false} plain label={`${records} whole records, and day one is the first groove on them`}>
          <span className="making">
            <svg className="bare-vinyl rc-layer" viewBox="0 0 400 400" fill="none" strokeLinecap="round">
              <circle cx="200" cy="200" r={R.vinyl} fill="var(--vinyl)" />
              <path d={one.quiet} stroke="currentColor" strokeWidth={one.dot} /><path d={one.talk} stroke="currentColor" strokeWidth={one.fat} /><path d={one.ums} stroke="#fff" strokeWidth={one.fat} />
            </svg>
            <span className="going-gold" />
            <span className="rc-paper" />
          </span>
          <b style={{ animation: "none", position: "relative", fontSize: all > 99 ? "calc(var(--u) * 44)" : undefined }}>{all}</b>
          <span className="day-one">day one</span>
        </Disc>
      </div>
    </div>
  );
}
