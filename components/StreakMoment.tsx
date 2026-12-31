"use client";

/**
 * The days in a row, on his tail (DECISIONS #480, lib/streak-moment.ts). Today's
 * stripe comes out of the end of it, and the number turns over on the same frame
 * as the note it lands on. Once a day, on the way out.
 *
 * Up to twelve stripes it is along the floor beside him and up the side of the
 * phone. After that it goes round him, and he stands in the middle of it. When
 * there are four weeks of them they are woven into one band in front of the person
 * (components/demos/BigTail.tsx), and it is a short tail again with a pattern on it. A day
 * that something else covered is a stripe with nothing in it, as it is wherever
 * his tail can be pressed, and on the day it was saved that is what is said first.
 *
 * Under the count is the stretch to the next mark and no other (lib/streak-moment.ts `stretchTo`): a
 * row of capsules the shape of a stripe, gold for a day they talked, only its gold edge for one a day
 * off saved, an outline for a day to come, and the mark's number at the end of it. The day it is
 * reached that number is the count itself, so a gold tick lands in its place. One mark: it is a meter,
 * and never a map of stops.
 *
 * A tap brings the stripe early, with the short note on it. Motion off, it is all
 * there from the start; the sound and what is felt keep their own time.
 *
 * It is a party, so everything on it answers: he does as he does everywhere, and a press
 * on his tail sends a wave through it (components/demos/BigTail.tsx).
 */

import { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState, type CSSProperties, type ReactNode, type RefObject } from "react";
import { BigTail, Lies, StripeDay } from "@/components/demos/BigTail";
import { Demos, type DemosHandle, type DemosPose } from "@/components/demos/Demos";
import { WAVE_MS, WEAVES, coils, side, weave, wound } from "@/components/demos/tail";
import { wovenSays } from "@/components/demos/tail-days";
import { art, Coin } from "@/components/press/art";
import { useShow } from "@/components/press/beats";
import { plainLine } from "@/components/press/Bubble";
import { Flow, Foot, Go, TOP } from "@/components/press/Flow";
import { Tick } from "@/components/press/icons";
import { still } from "@/components/press/still";
import { haptic, hapticAt, preloadHaptics, type Moment } from "@/lib/haptics";
import { holdAwake, playSound, type Playing } from "@/lib/sound";
import { FREEZE_CHIP, markMomentShown, savedBy, savedDays, stretchTo, stripeClock, stripeSay, tierCues, type StreakMomentView } from "@/lib/streak-moment";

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

interface Tailed {
  /** the stripes that are out, and how many there will be */
  stripes: number;
  of?: number;
  hollow?: readonly number[];
  /** which day a stripe was, beside it */
  named?: readonly { at: number; says: string }[];
  pose: DemosPose;
}
/** A new stripe comes out of him with some force. */
function useForce(stripes: number) {
  const him = useRef<HTMLDivElement>(null);
  const wore = useRef(stripes);
  useEffect(() => {
    const before = wore.current;
    wore.current = stripes;
    if (stripes <= before || still()) return;
    him.current?.animate([{ transform: "none" }, { transform: "scale(1.02)", offset: 0.45 }, { transform: "none" }], { duration: 280, easing: "ease-out" });
  }, [stripes]);
  return him;
}
const FEET = "50% 95.5%";
/** His eyes go with a wave through his tail, and home when it is over. */
function useCrest(demos: RefObject<DemosHandle | null>) {
  const home = useRef(0);
  useEffect(() => () => window.clearTimeout(home.current), []);
  return useCallback((x: number, y: number) => {
    demos.current?.look(x, y);
    window.clearTimeout(home.current);
    home.current = window.setTimeout(() => demos.current?.look(null), WAVE_MS / 2);
  }, [demos]);
}
/** Which day a stripe was, beside it. Where two are closer than two words are tall they are said together. */
function Days({ named, lies }: { named: readonly { at: number; says: string }[]; lies: Parameters<typeof StripeDay>[0]["lies"] }) {
  if (!named.length) return null;
  const all = lies.pitch < 26 ? [{ at: (named[0].at + named[named.length - 1].at) / 2, says: named.map((d) => d.says).join(", ") }] : named;
  return all.map((d) => <StripeDay key={d.at} lies={lies} day={d.at + 1}>{d.says}</StripeDay>);
}

/** Him on the bare floor, with all of his tail along it and up the side of the phone. */
function Beside({ stripes, hollow, named = [], pose }: Tailed) {
  const [box, { w, h }] = useRoom({ w: 393, h: 640 });
  const him = useForce(stripes);
  const demos = useRef<DemosHandle>(null);
  const [size, setSize] = useState(186);
  useLayoutEffect(() => { if (him.current) setSize(him.current.offsetWidth); }, [him, w, h]);
  const k = size / 140;
  const feet = Math.round(h - 40 * k);
  const cx = 12 + size / 2;
  const lies = useMemo(() => side(w, feet - 13 * k, k, cx, 0, weave(stripes, hollow)), [w, feet, k, cx, stripes, hollow]);
  const crest = useCrest(demos);
  return (
    <div ref={box} className="relative flex-1" style={{ minHeight: 0, overflow: "hidden" }}>
      <span className="bare" data-on="" style={{ top: feet }} aria-hidden="true" />
      <BigTail grows days={stripes} hollow={hollow} w={w} feet={feet - 13 * k} k={k} cx={cx} onCrest={crest} />
      <Days named={named} lies={lies} />
      <div ref={him} style={{ position: "absolute", left: 12, top: feet - size * (430 / 420), width: "clamp(120px, 18cqh, 140px)", transformOrigin: FEET, zIndex: 2 }}><Demos ref={demos} pose={pose} days={-1} size="100%" /></div>
    </div>
  );
}

/** And with it round him: he watches it go. */
function Inside({ stripes, of = stripes, hollow, named = [], pose, comes }: Tailed & { comes: { after: number; ms: number } }) {
  const [box, { w, h }] = useRoom({ w: 393, h: 440 });
  const him = useForce(stripes);
  const demos = useRef<DemosHandle>(null);
  const feet = Math.round(h - Math.min(40, h * 0.09));
  const lay = useMemo(() => wound(of, w, feet, feet - 14, hollow), [of, w, feet, hollow]);
  const crest = useCrest(demos);
  const size = Math.min(140, (lay.him * 420) / 428);
  const looked = useRef(0);
  const follow = useCallback((x: number, y: number) => {
    const now = performance.now();
    if (now - looked.current < 70) return;
    looked.current = now;
    demos.current?.look(x, y);
  }, []);
  useEffect(() => { const id = window.setTimeout(() => demos.current?.look(null), comes.after + comes.ms + 80); return () => window.clearTimeout(id); }, [comes]);
  return (
    <div ref={box} className="relative flex-1" style={{ minHeight: 0 }}>
      <span className="bare" data-on="" style={{ top: feet }} aria-hidden="true" />
      <Lies days={stripes} lies={lay.shape} hollow={hollow} comes={comes} onEnd={follow} onCrest={crest} />
      <Days named={named} lies={lay.shape} />
      <div ref={him} style={{ position: "absolute", left: lay.cx - size * (208 / 420), top: feet - size * (430 / 420), width: size, transformOrigin: FEET, zIndex: 2 }}><Demos ref={demos} pose={pose} days={-1} size="100%" /></div>
    </div>
  );
}
const COMES = { after: 200, ms: 640 } as const;

/** All of his tail in whatever room there is: beside him, or, once it is too long for that, round him. */
export const Tail = ({ days }: { days: number; struck?: boolean }) => (coils(days) ? <Inside stripes={days} pose="pleased" comes={COMES} /> : <Beside stripes={days} pose="pleased" />);

/** What the day paid, once and quietly. */
const Paid = ({ picture, ink, children }: { picture: ReactNode; ink: string; children: ReactNode }) => <span className="flex items-center" style={{ gap: 7, color: ink }}>{picture}{children}</span>;

export function Stripe({ moment, coins = null, under, onContinue }: { moment: StreakMomentView; /** "+1 coin": what the ledger paid for the day */ coins?: string | null; /** one thing in quiet words under the key */ under?: ReactNode; onContinue: () => void }) {
  const { to: days, from, tier, tail } = moment;
  const round = coils(tail.all, tail.hollow);
  /* four weeks full, today: there is a second thing to see before anything is said or pressed */
  const bands = weave(tail.all, tail.hollow);
  const full = bands.at(-1) === tail.all;
  const [clock] = useState(() => { const c = stripeClock(tier, round), more = full ? WEAVES.before + WEAVES.ms : 0; return { ...c, sayAt: c.sayAt + more, keyAt: c.keyAt + more }; });
  const { sound, haptic: felt } = tierCues(tier);
  const say = full ? wovenSays(bands.length) : stripeSay(moment);
  const saved = savedBy(moment);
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
  const digits = String(days).length;
  const unit = now === 0 ? "days" : now === 1 ? "day" : "days in a row";
  const count = (big: string) => <span className="huge" style={{ "--big": big, color: n ? "var(--ink)" : "var(--ink-3)" } as CSSProperties}>{n ? <span key="now" className="land" style={{ display: "inline-block", transformOrigin: "20% 60%" }}>{days}</span> : now}</span>;
  /* from the fifth his tail is up beside the words, so they keep to their side of it */
  const besides = !round && tail.all > 4 ? "calc(100% - min(112px, 15cqh))" : undefined;
  /* the stretch to the next mark: today's capsule is an outline until its stripe is out, and lands with the count */
  const reach = stretchTo(moment, now);
  const meter = (
    <p className="streak-meter" role="img" aria-label={`${now} of ${reach.mark} days`} style={{ maxWidth: besides }}>
      {reach.days.map((day, i) => <i key={i} data-day={day} className={n && i === reach.today ? "land" : undefined} />)}
      {now >= reach.mark ? <b key="there" data-there="" className={n ? "land" : undefined}><Tick size={13} /></b> : <b key="mark">{reach.mark}</b>}
    </p>
  );
  const words = (
    /* they are only read, and his tail goes up beside them: a finger on it is not on them */
    <div style={{ position: "relative", zIndex: 3, padding: `${TOP} var(--gutter) 0`, pointerEvents: "none" }}>
      <div className="rise" style={{ paddingTop: "min(14px, 1.6cqh)", "--i": 2 } as CSSProperties}>
        {/* the real number from the start, for somebody who cannot see it turn over */}
        <h1 ref={head} tabIndex={-1} className="sr-only">{saved ? `${saved}. ` : ""}{days} {days === 1 ? "day" : "days in a row"}. {say ? plainLine(say) : ""}{coins ? ` ${coins}.` : ""}{moment.freezeEarned ? ` ${FREEZE_CHIP}.` : ""}</h1>
        {saved ? (
          <div aria-hidden="true">
            <p className="topic" data-size="m" style={{ maxWidth: besides }}>{saved}</p>
            <p className="saved-count" style={{ maxWidth: besides }}>{count("min(96px, 12cqh)")}<span>{unit}</span></p>
          </div>
        ) : (
          <div aria-hidden="true">
            <p>{count(digits > 3 ? "min(120px, 15cqh)" : digits > 1 ? "min(150px, 18cqh)" : "min(190px, 23cqh)")}</p>
            {/* of the number that is up: yesterday's until it turns over */}
            <p className="under streak-unit" style={{ marginTop: 6 }}>{unit}</p>
          </div>
        )}
        {meter}
        <div aria-hidden="true" className={n > 1 ? "rise" : ""} style={{ marginTop: 8, maxWidth: besides, visibility: n > 1 ? undefined : "hidden" }}>
          {say ? <p className="tip" style={{ whiteSpace: "pre-line" }}>{say}</p> : null}
          {coins || moment.freezeEarned ? <p className="flex" style={{ flexWrap: "wrap", gap: "4px 18px", marginTop: 8, font: "700 16px/22px var(--font-lexend)" }}>{coins ? <Paid picture={<Coin size={20} />} ink="var(--gold-ink)">{coins}</Paid> : null}{moment.freezeEarned ? <Paid picture={<span style={{ width: 20, height: 20, flex: "none" }}>{art.dayoff}</span>} ink="var(--blue-ink)">{FREEZE_CHIP}</Paid> : null}</p> : null}
        </div>
      </div>
    </div>
  );
  const out = tail.all - (n ? 0 : 1);
  const his = { stripes: out, of: tail.all, hollow: tail.hollow, named: n > 1 ? savedDays(moment) : [] };
  return (
    <>
      {round
        ? <>{words}<Inside {...his} pose={!n ? "neutral" : tier === "century" || tier === "year" ? "celebrate" : "pleased"} comes={clock.comes} /></>
        : <div className="relative flex flex-1 flex-col" style={{ minHeight: 0 }}><div style={{ position: "absolute", inset: "0 0 auto 0" }}>{words}</div><Beside {...his} pose={n ? "pleased" : "peek"} /></div>}
      <Foot><Go after={0} ready={n >= 3} onClick={onContinue}>Continue</Go>{under}</Foot>
    </>
  );
}

/** The same as a screen of its own: a recorder left with a stripe still owed (app/rep/page.tsx). */
export function StreakMoment({ moment, onContinue }: { moment: StreakMomentView; onContinue: () => void }) {
  return <Flow data-streak-moment="" data-from={moment.from} data-to={moment.to} data-tier={moment.tier}><Stripe moment={moment} onContinue={onContinue} /></Flow>;
}
