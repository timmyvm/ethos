"use client";

/** What stands under his words on the first run beside the answers: each one a sum or a promise, drawn from what they just said. */

import { useLayoutEffect, useMemo, useRef, type CSSProperties } from "react";
import { AppIcon } from "@/components/press/brand";
import { still } from "@/components/press/still";
import type { Answers } from "@/lib/answers";
import type { Daily } from "@/lib/daily-goal";
import { haptic } from "@/lib/haptics";
import { TOPIC_COUNT, inAWeek, reelFor } from "@/lib/welcome-steps";

/** The wait, with the real thing being chosen: topics go by, slow down and stop on one, and go on to the other. They are the two they are about to be offered. */
export function Wheel({ goal }: { goal: Answers["goal"] }) {
  const { topics, stops: [easy, real] } = useMemo(() => reelFor(goal), [goal]);
  const box = useRef<HTMLDivElement>(null);
  useLayoutEffect(() => {
    const lines = [...(box.current?.children ?? [])] as HTMLElement[];
    const draw = (at: number) => lines.forEach((el, i) => {
      const d = i - at;
      const far = Math.min(1, Math.abs(d));
      el.style.transform = `translateY(${d * 40 - Math.sign(d) * far * 2}px) scale(${1 - 0.2 * far})`;
      el.style.opacity = String(Math.max(0, 1 - Math.abs(d) * 0.42));
    });
    if (still()) return draw(real);
    /* from when, for how long, from which to which, and how it gets there: the first is going already, and the second starts from rest */
    const legs = [
      { at: 380, ms: 1150, from: 0, to: easy, ease: (p: number) => 1 - (1 - p) ** 3.2 },
      { at: 1820, ms: 800, from: easy, to: real, ease: (p: number) => (p < 0.4 ? (p / 0.4) ** 2 * 0.28 : 1 - 0.72 * (1 - (p - 0.4) / 0.6) ** 2.6) },
    ];
    let raf = 0;
    const t0 = performance.now();
    const step = (t: number) => {
      const { at, ms, from, to, ease } = legs[0];
      const p = Math.min(1, Math.max(0, (t - t0 - at) / ms));
      draw(from + (to - from) * ease(p));
      if (p === 1) { legs.shift(); haptic("reelLand"); }
      if (legs.length) raf = requestAnimationFrame(step);
    };
    draw(0);
    raf = requestAnimationFrame(step);
    return () => cancelAnimationFrame(raf);
  }, [easy, real]);
  return (
    <>
      <div ref={box} className="wheel">{topics.map((t) => <p key={t.id}>{t.text}</p>)}</div>
      <p className="tip" style={{ padding: "14px var(--gutter) 0" }}>{TOPIC_COUNT} topics. I’m picking you two.</p>
    </>
  );
}

/** Half the height of each bar of a minute's talking, which is never the same minute twice. */
const TALK = [[4, 9, 6, 3], [6, 3, 8, 5], [3, 7, 10, 4], [8, 5, 3, 7], [5, 10, 4, 6]];
const slot = (i: number) => 2.5 + i * 9.3;
const DOTS = [0, 1, 2, 3].map((i) => `M${slot(i)} 15h.01`).join("");
const voice = (n: number) => TALK[n % TALK.length].map((h, i) => `M${slot(i)} ${15 - h * 1.25}v${h * 2.5}`).join("");

/** The week under the answer, a column a day from today and a row a minute. A minute they have not said yes to is the line's dots, and one they have stands up into a voice. */
export function FirstWeek({ minutes, now }: { minutes: Daily | null; now: Date }) {
  return (
    <div className="week" aria-hidden="true">
      {inAWeek(1, now).days.map((day, i) => (
        <span key={day} style={{ "--i": i } as CSSProperties}>
          {[3, 2, 1].map((row) => (
            <svg key={row} viewBox="0 0 33 30" fill="none" strokeWidth="5" strokeLinecap="round" data-on={minutes !== null && row <= minutes ? "" : undefined} style={{ "--row": row } as CSSProperties}>
              <path d={DOTS} stroke="var(--off)" /><g><path d={voice(i * 2 + row * 3)} stroke="var(--voice)" /></g>
            </svg>
          ))}
          <b>{day[0]}</b>
        </span>
      ))}
    </div>
  );
}

/** The reminder itself, word for word as it will arrive, and never a drawing of the phone's own question. */
export function Knock({ title, body }: { title: string; body: string }) {
  return (
    <div style={{ paddingTop: 40 }}>
      <div className="flat ring-in flex items-center" style={{ gap: 13, padding: "13px 15px", borderRadius: 22 }} role="img" aria-label={`${title}. ${body}`}>
        <AppIcon size={46} />
        <span className="min-w-0 flex-1" aria-hidden="true">
          <span className="flex" style={{ font: "700 16px/21px var(--font-lexend)", justifyContent: "space-between", gap: 10 }}>{title}<span style={{ font: "400 14px/21px var(--font-lexend)", color: "var(--ink-2)" }}>now</span></span>
          <span className="block" style={{ font: "400 15px/21px var(--font-lexend)", color: "var(--ink-2)", textWrap: "balance" }}>{body}</span>
        </span>
      </div>
      <p className="tip" style={{ fontSize: 16, lineHeight: "24px", marginTop: 20 }}>Only on a day you haven’t talked yet.</p>
    </div>
  );
}
