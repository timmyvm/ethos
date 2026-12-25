"use client";

/**
 * The days in a row, on his tail (DECISIONS #480, lib/streak-moment.ts). Today's
 * stripe comes out of the end of it, and the number turns over on the same frame
 * as the note it lands on. Once a day, on the way out.
 *
 * Up to twelve stripes it is along the floor beside him and up the side of the
 * phone. After that it goes round him, and the camera steps back until all of it
 * is on the screen.
 *
 * A tap brings the stripe early, with the short note on it. Motion off, it is all
 * there from the start; the sound and what is felt keep their own time.
 */

import { useEffect, useLayoutEffect, useRef, useState, type CSSProperties, type ReactNode } from "react";
import { BigTail } from "@/components/demos/BigTail";
import { Demos } from "@/components/demos/Demos";
import { COILED, MIDDLE, reach } from "@/components/demos/tail";
import { art } from "@/components/press/art";
import { useShow } from "@/components/press/beats";
import { plainLine } from "@/components/press/Bubble";
import { Flow, Foot, Go, TOP } from "@/components/press/Flow";
import { still } from "@/components/press/still";
import { haptic, hapticAt, preloadHaptics, type Moment } from "@/lib/haptics";
import { holdAwake, playSound, type Playing } from "@/lib/sound";
import { FREEZE_CHIP, markMomentShown, stripeClock, stripeSay, tierCues, type StreakMomentView } from "@/lib/streak-moment";

/** How big a thing is, for as long as it is there. */
function useRoom(first: { w: number; h: number }) {
  const box = useRef<HTMLDivElement>(null);
  const [room, setRoom] = useState(first);
  useLayoutEffect(() => {
    const el = box.current;
    if (!el) return;
    const look = () => setRoom({ w: el.clientWidth, h: el.clientHeight });
    const watch = new ResizeObserver(look);
    watch.observe(el);
    look();
    return () => watch.disconnect();
  }, []);
  return [box, room] as const;
}

/** Him on the bare floor, with all of his tail: along it and up the side of the phone. */
function Stand({ days, struck }: { days: number; struck: boolean }) {
  const [box, { w, h }] = useRoom({ w: 393, h: 640 });
  const him = useRef<HTMLDivElement>(null);
  const [size, setSize] = useState(186);
  useLayoutEffect(() => { if (him.current) setSize(him.current.offsetWidth); }, [w, h]);
  const k = size / 186;
  const feet = Math.round(h - 40 * k);
  /* A new stripe comes out of him with some force. */
  const wore = useRef(days);
  useEffect(() => {
    const before = wore.current;
    wore.current = days;
    if (days <= before || still()) return;
    him.current?.animate([{ transform: "none" }, { transform: "scale(1.07, 0.92)", offset: 0.16 }, { transform: "scale(0.955, 1.065)", offset: 0.42 }, { transform: "scale(1.02, 0.98)", offset: 0.72 }, { transform: "none" }], { duration: 560, easing: "ease-out" });
  }, [days]);
  return (
    <div ref={box} className="relative flex-1" style={{ minHeight: 0, overflow: "hidden" }}>
      <span className="bare" data-on="" style={{ top: feet }} aria-hidden="true" />
      <BigTail grows days={days} w={w} feet={feet - 13 * k} k={k} cx={12 + size / 2} />
      <div ref={him} style={{ position: "absolute", left: 12, top: feet - size * (430 / 420), width: "min(186px, 23cqh)", transformOrigin: "50% 95.5%", zIndex: 2 }}><Demos pose={struck ? "pleased" : "peek"} days={-1} size="100%" /></div>
    </div>
  );
}

/** Too long to stand beside him: the camera steps back until all of it is on the screen, with him in the middle of it. */
function Coil({ days, of }: { days: number; of: number }) {
  const [box, { w, h }] = useRoom({ w: 361, h: 400 });
  const k = Math.min(w - 20, h - 12) / 2 / reach(of);
  return <div ref={box} className="relative flex-1" style={{ minHeight: 0 }}><div style={{ position: "absolute", left: w / 2 - (MIDDLE[0] + 8) * k, top: h / 2 - MIDDLE[1] * k }}><Demos pose="proud" days={days} size={420 * k} /></div></div>;
}

/** All of his tail in whatever room there is: beside him, or, once it is too long for that, round him. */
export const Tail = ({ days, struck = false }: { days: number; struck?: boolean }) => (days > COILED ? <Coil days={days} of={days} /> : <Stand days={days} struck={struck} />);

/** What the day paid, once and quietly. */
const Paid = ({ picture, ink, children }: { picture: ReactNode; ink: string; children: ReactNode }) => <span className="flex items-center" style={{ gap: 7, color: ink }}><span style={{ width: 20, height: 20, flex: "none" }}>{picture}</span>{children}</span>;

export function Stripe({ moment, coins = null, onContinue }: { moment: StreakMomentView; /** "+1 coin": what the ledger paid for the day */ coins?: string | null; onContinue: () => void }) {
  const { to: days, from, tier } = moment;
  const [clock] = useState(() => stripeClock(tier));
  const { sound, haptic: felt } = tierCues(tier);
  const say = stripeSay(moment);
  const head = useRef<HTMLHeadingElement>(null);
  useEffect(() => { head.current?.focus({ preventScroll: true }); }, []);
  /* Shown is shown, once a day on this phone, whatever is tapped. */
  useEffect(() => { markMomentShown(moment.day); }, [moment.day]);

  const { n, hurried } = useShow([clock.at, clock.sayAt, clock.keyAt]);
  /* The long one leads up to the stripe, so it starts before it. Both are laid ahead on their own clocks, once, as the screen opens. */
  const ring = useRef<Playing | null>(null);
  const offs = useRef<(() => void)[]>([]);
  const cut = () => { ring.current?.drop(); ring.current?.stop(); ring.current = null; offs.current.forEach((off) => off()); offs.current = []; };
  useEffect(() => holdAwake(), []);
  useLayoutEffect(() => {
    ring.current = playSound(sound, { delayS: clock.soundAt / 1000 });
    return () => { ring.current?.drop(); };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  useEffect(() => {
    const names: Moment[] = moment.freezeEarned ? [felt, "freezeEarned"] : [felt];
    preloadHaptics(names);
    offs.current = [hapticAt(felt, clock.soundAt), ...(moment.freezeEarned ? [hapticAt("freezeEarned", clock.sayAt)] : [])];
    return () => { offs.current.forEach((off) => off()); offs.current = []; };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  /* By the time there is a key to press it has all been felt. To call one off then would be to stop the key's own tap (lib/haptics.ts, one vibrator). */
  useEffect(() => { if (n >= 3) offs.current = []; }, [n]);
  /* A tap that brings the stripe early gets the short one, on it. */
  useEffect(() => { if (hurried) { cut(); playSound("ding"); haptic("ding"); } }, [hurried]);

  const now = n ? days : from;
  const coil = days > COILED;
  const digits = String(days).length;
  const words = (
    <div style={{ position: "relative", zIndex: 3, padding: `${TOP} var(--gutter) 0` }}>
      <div className="rise" style={{ paddingTop: coil ? 0 : "min(26px, 3cqh)", "--i": 2 } as CSSProperties}>
        {/* the real number from the start, for somebody who cannot see it turn over */}
        <h1 ref={head} tabIndex={-1} className="sr-only">{days} {days === 1 ? "day" : "days in a row"}. {plainLine(say)}{coins ? ` ${coins}.` : ""}{moment.freezeEarned ? ` ${FREEZE_CHIP}.` : ""}</h1>
        <p aria-hidden="true" className="huge" style={{ "--big": coil ? "min(112px, 13.5cqh)" : digits > 1 ? "min(150px, 18cqh)" : "min(190px, 23cqh)", color: n ? "var(--ink)" : "var(--ink-3)" } as CSSProperties}>{n ? <span key="now" className="land" style={{ display: "inline-block", transformOrigin: "20% 60%" }}>{days}</span> : now}</p>
        {/* of the number that is up: yesterday's until it turns over */}
        <p aria-hidden="true" className="under" style={{ marginTop: 6 }}>{now === 0 ? "days" : now === 1 ? "day" : "days in a row"}</p>
        {/* from the fifth his tail is up beside the words, so they keep to their side of it */}
        <div aria-hidden="true" className={n > 1 ? "rise" : ""} style={{ marginTop: 8, maxWidth: !coil && days > 4 ? "calc(100% - min(112px, 15cqh))" : undefined, visibility: n > 1 ? undefined : "hidden" }}>
          <p className="tip" style={{ whiteSpace: "pre-line" }}>{say}</p>
          {coins || moment.freezeEarned ? <p className="flex" style={{ flexWrap: "wrap", gap: "4px 18px", marginTop: 8, font: "700 16px/22px var(--font-lexend)" }}>{coins ? <Paid picture={art.coin} ink="var(--gold-ink)">{coins}</Paid> : null}{moment.freezeEarned ? <Paid picture={art.pillow} ink="var(--blue-ink)">{FREEZE_CHIP}</Paid> : null}</p> : null}
        </div>
      </div>
    </div>
  );
  return (
    <>
      {coil ? <>{words}<Coil days={now} of={days} /></> : <div className="relative flex flex-1 flex-col" style={{ minHeight: 0 }}><div style={{ position: "absolute", inset: "0 0 auto 0" }}>{words}</div><Stand days={now} struck={n > 0} /></div>}
      <Foot><Go after={0} ready={n >= 3} onClick={onContinue}>Continue</Go></Foot>
    </>
  );
}

/** The same as a screen of its own: a recorder left with a stripe still owed (app/rep/page.tsx). */
export function StreakMoment({ moment, onContinue }: { moment: StreakMomentView; onContinue: () => void }) {
  return <Flow data-streak-moment="" data-from={moment.from} data-to={moment.to} data-tier={moment.tier}><Stripe moment={moment} onContinue={onContinue} /></Flow>;
}
