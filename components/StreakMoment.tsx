"use client";

/**
 * The days in a row, on his tail (DECISIONS #480, lib/streak-moment.ts). Today's
 * stripe comes out of the end of it, and the number turns over on the same frame
 * as the note it lands on. Once a day, on the way out.
 *
 * It is You's hero brought to the moment it is about (components/you/Tail.tsx): one booth,
 * from the top of the phone to its key. The count is at the top of it, as big as it allows,
 * with the stretch to the next mark and one line under it. He stands at its foot, as tall as
 * the room that leaves him, and his tail comes out from behind him, goes along the foot and up
 * the edge of the phone, which is where it breaks the booth's, and from the eighth day or so
 * back over the top of all of it (components/you/tail-hero.ts). Every four weeks are woven into
 * one band in front of the person (components/demos/BigTail.tsx), and from the first of them on
 * the tail goes all the way round, every day. A day that something else covered is a stripe with
 * nothing in it, as it is wherever his tail can be pressed, and on the day it was saved that is
 * what is said first.
 *
 * The light in the booth is off the new stripe: its rings come out from where that landed, on
 * the frame it did, and until then there are none.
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
import { Lies, StripeDays } from "@/components/demos/BigTail";
import { Demos, type DemosHandle, type DemosPose } from "@/components/demos/Demos";
import { WAVE_MS, WEAVES, coils, lengthOf, newest, swung, weave, type Shape } from "@/components/demos/tail";
import { wovenSays } from "@/components/demos/tail-days";
import { art, Coin } from "@/components/press/art";
import { useShow } from "@/components/press/beats";
import { plainLine } from "@/components/press/Bubble";
import { Flow, Foot, Go } from "@/components/press/Flow";
import { Tick } from "@/components/press/icons";
import { still } from "@/components/press/still";
import { dayBand, dayLie, heroLies } from "@/components/you/tail-hero";
import { haptic, hapticAt, preloadHaptics, type Moment } from "@/lib/haptics";
import { holdAwake, playSound, type Playing } from "@/lib/sound";
import { FREEZE_CHIP, markMomentShown, savedBy, savedDays, stretchTo, stripeClock, stripeSay, tierCues, type StreakMomentView } from "@/lib/streak-moment";
import { inkAt, wideAt } from "@/lib/you";

/** What the booth keeps between its foot and his feet, and between what is said and his ears. */
const INSET = 8;
const CLEAR = 12;
/** him, as tall as the room he is left: no smaller than he is anywhere he stands (DESIGN.md, section 6), and no bigger than leaves the count the biggest thing there: 236 on any phone, and a third of the booth on what is taller than one. Where the count is on the page beside it the booth is his. */
const TALL = { least: 120, most: (h: number, his: boolean) => (his ? h * 0.6 : Math.max(236, h * 0.34)) } as const;
/** how thick his tail is where it has the booth with him, and nothing is said in there: an eighth of how tall that is, and no more of its width than leaves him his own */
const bandBeside = (w: number, h: number) => Math.round(Math.min(h * 0.125, w * 0.17));

/** the room beside him for what the day paid, with what is on either side of it: two of them over one another, or lying down */
const BESIDE = { up: 82, low: 104 } as const;
/** how much of its size a line of the count takes (app/look/result.css), and how much of that the count gives before two things beside him have to lie down */
const ROW = 0.76;
const GIVES = 14;

/** How big the booth is, how far down it what is said in it ends, and whether what is beside him lies down there, for as long as it is there. As the server draws it: a phone of 393 by 852. He gives way first where there is little room; and once he is as small as he gets, or what stands beside him would be up among the words, the count does (`--less`). On a computer what is said stands on the page at the left of the booth (app/look/result.css), so nothing ends in there and all of it is his (`beside`). */
function useRoom() {
  const booth = useRef<HTMLDivElement>(null), said = useRef<HTMLDivElement>(null), paid = useRef<HTMLDivElement>(null);
  const [room, setRoom] = useState({ w: 361, h: 584, foot: 400, low: false, beside: false });
  const look = useCallback(() => {
    const [el, words, by] = [booth.current, said.current, paid.current];
    if (!el || !words) return;
    const h = el.clientHeight, beside = words.offsetLeft + words.offsetWidth <= 0, foot = () => (beside ? 0 : words.offsetTop + words.offsetHeight);
    /* each is asked how big it is as it is told: neither has a transition, not even less motion's millisecond (app/look/result.css) */
    const short = () => foot() + CLEAR + Math.max(TALL.least + INSET, by ? h - by.offsetTop : 0) - h;
    words.style.setProperty("--less", "0px");
    by?.removeAttribute("data-low");
    let over = short();
    const low = !!by && by.childElementCount > 1 && over > GIVES;
    if (low) { by.setAttribute("data-low", ""); over = short(); }
    if (over > 0) words.style.setProperty("--less", `${Math.ceil(over / ROW)}px`);
    const is = { w: el.clientWidth, h, foot: foot(), low, beside };
    setRoom((was) => (is.w === was.w && is.h === was.h && is.foot === was.foot && is.low === was.low && is.beside === was.beside ? was : is));
  }, []);
  useLayoutEffect(() => {
    const watch = new ResizeObserver(look);
    if (booth.current) watch.observe(booth.current);
    if (said.current) watch.observe(said.current);
    look();
    return () => watch.disconnect();
  }, [look]);
  return { booth, said, paid, room, look };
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

/** how much of his drawing is him, of how wide it is; how far in from its left edge the middle of him is, and his cheek, with nothing of him past it */
const HIS = { tall: 430 / 420, middle: 208 / 420, cheek: 0.86, left: 4 } as const;
type Named = readonly { at: number; says: string }[];
const COMES = { after: 200, ms: 640 } as const;
const NONE = { hollow: [] as readonly number[], named: [] as Named };

/**
 * The booth, with all of his tail in it and him at the root of it. `children` are what is said
 * in it, from the top, and the tail goes round them. `counts` are the numbers the count goes
 * through, so it is as big from the first frame as it can be in the last, and nothing is laid out
 * again as it turns over.
 */
export function DaysBooth({ stripes, of = stripes, hollow = NONE.hollow, named = NONE.named, says = true, pose, comes = COMES, lit = true, counts, beside, children }: {
  /** the stripes that are out, and how many there will be */
  stripes: number;
  of?: number;
  hollow?: readonly number[];
  /** which day a stripe was, beside it, and that it is time to say so */
  named?: Named;
  says?: boolean;
  pose: DemosPose;
  /** his tail comes out of him `after` so long, and takes `ms` */
  comes?: { after: number; ms: number };
  /** today's is out, and the light is off it */
  lit?: boolean;
  counts: readonly number[];
  /** what stands in the bend beside him, over his tail */
  beside?: ReactNode;
  children: ReactNode;
}) {
  const { booth, said, paid, room, look } = useRoom();
  const { w, h } = room, band = room.beside ? bandBeside(w, h) : dayBand(h);
  const how = useMemo(() => dayLie(band), [band]);
  /* whether it comes back over the top of what is said is the days' and the phone's, and not how tall he turns out to be: that is what is left under what is said */
  const over = useMemo(() => heroLies(of, w, h, band, hollow, { ...how, him: w * 0.26 }).back < w * 0.7, [of, w, h, band, hollow, how]);
  useLayoutEffect(look, [look, over, band]);
  /* under what is said in there, or under his own tail where that is over him; and no wider than leaves what stands beside him its own room */
  const under = room.beside && over ? INSET + band : room.foot;
  const size = Math.round(Math.min(Math.max(TALL.least, Math.min(TALL.most(h, room.beside), h - INSET - CLEAR - under)) / HIS.tall, w - band - (room.low ? BESIDE.low : BESIDE.up)));
  const lies = useMemo(() => heroLies(of, w, h, band, hollow, { ...how, him: HIS.left + size * HIS.middle }).shape, [of, w, h, band, hollow, how, size]);
  /* it swings with the weight of a new one, the more of it there is the more */
  const sways = useCallback((s: Shape, by: number) => swung(s, of, by * Math.min(20, (lengthOf(s, of) + s.tip) * 0.024)), [of]);
  const him = useForce(stripes);
  const demos = useRef<DemosHandle>(null);
  const crest = useCrest(demos);
  /* he watches the end of it go */
  const looked = useRef(0);
  const follow = useCallback((x: number, y: number) => {
    const now = performance.now();
    if (now - looked.current < 70) return;
    looked.current = now;
    demos.current?.look(x, y);
  }, []);
  useEffect(() => { const id = window.setTimeout(() => demos.current?.look(null), comes.after + comes.ms + 80); return () => window.clearTimeout(id); }, [comes]);
  const [x, y] = newest(lies, of);
  return (
    <div ref={booth} className="days-booth booth" data-dark="" data-over={over ? "" : undefined} data-lit={lit ? "" : undefined} data-places={Math.min(4, Math.max(...counts.map((n) => String(n).length)))} data-saved={named.length ? "" : undefined} style={{ "--band": `${band}px`, "--wide": Math.max(...counts.map(wideAt)), "--at-x": `${Math.round(x)}px`, "--at-y": `${Math.round(y)}px` } as CSSProperties}>
      <span className="booth-rings" aria-hidden="true" />
      {/* cut by the booth where it begins, and by nothing but the phone where it goes out */}
      <div className="days-tail">
        <Lies days={stripes} lies={lies} sways={sways} hollow={hollow} comes={comes} onEnd={follow} onCrest={crest} />
        {says && named.length ? <StripeDays lies={lies} days={named} /> : null}
      </div>
      {/* it is only read, and his tail goes up beside it: a finger on that is not on this. Where it stands on the page there is no bend of his tail beside it, and what the day paid is said under the rest. */}
      <div ref={said} className="days-said">{children}{beside && room.beside ? <div className="days-paid-by">{beside}</div> : null}</div>
      {beside && !room.beside ? <div ref={paid} className="days-beside" data-low={room.low ? "" : undefined} style={{ left: HIS.left + Math.round(size * (room.low ? 1 : HIS.cheek)), bottom: INSET + band }}>{beside}</div> : null}
      <div ref={him} className="days-him" style={{ left: HIS.left, bottom: INSET - size * (450 / 420 - HIS.tall), width: size, transformOrigin: FEET }}><Demos ref={demos} pose={pose} days={-1} size="100%" /></div>
    </div>
  );
}

/** The count, as big as the booth allows. Its ink begins where the words under it begin (lib/you.ts `inkAt`). */
export const Count = ({ n, out = true }: { n: number; /** it is today's, and not yesterday's still */ out?: boolean }) => (
  <span className="huge" style={{ marginLeft: `${-inkAt(n)}em`, color: out ? "var(--ink)" : "var(--ink-3)" }}>{out ? <span key="now" className="land" style={{ display: "inline-block", transformOrigin: "20% 60%" }}>{n}</span> : n}</span>
);
export const unitOf = (n: number) => (n === 1 ? "day" : n === 0 ? "days" : "days in a row");

export function Stripe({ moment, coins = null, under, onContinue }: { moment: StreakMomentView; /** "+1 coin": what the ledger paid for the day */ coins?: string | null; /** one thing in quiet words under the key */ under?: ReactNode; onContinue: () => void }) {
  const { to: days, from, tier, tail } = moment;
  const round = coils(tail.all);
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
  /* the stretch to the next mark: today's capsule is an outline until its stripe is out, and lands with the count */
  const reach = stretchTo(moment, now);
  /* the coin's place is kept from the start: the till may answer in the middle of the show, and nothing is laid out again for it */
  const paid = [...(moment.freezeEarned ? [{ says: FREEZE_CHIP as string | null, ink: "var(--blue-ink)", is: art.dayoff }] : []), { says: coins, ink: "var(--gold-ink)", is: <Coin /> }];
  return (
    <>
      <DaysBooth stripes={tail.all - (n ? 0 : 1)} of={tail.all} hollow={tail.hollow} named={savedDays(moment)} says={n > 1} pose={!n ? (round ? "neutral" : "peek") : tier === "century" || tier === "year" ? "celebrate" : "pleased"} comes={clock.comes} lit={n > 0} counts={[from, days]}
        beside={paid.map(({ says, ink, is }) => <p key={says ?? "none"} aria-hidden="true" className={says && n > 1 ? "days-paid land" : "days-paid"} style={{ color: ink, visibility: says && n > 1 ? undefined : "hidden" }}><span>{is}</span>{says ?? "\u00a0"}</p>)}>
        <div className="rise" style={{ "--i": 2 } as CSSProperties}>
          {/* the real number from the start, for somebody who cannot see it turn over */}
          <h1 ref={head} tabIndex={-1} className="sr-only">{saved ? `${saved}. ` : ""}{days} {unitOf(days)}. {say ? plainLine(say) : ""}{coins ? ` ${coins}.` : ""}{moment.freezeEarned ? ` ${FREEZE_CHIP}.` : ""}</h1>
          {saved ? <p className="topic" data-size="m" aria-hidden="true">{saved}</p> : null}
          {/* what it is of is of the number that is up: yesterday's until it turns over */}
          <div aria-hidden="true"><Count n={now} out={n > 0} /><p className="under streak-unit">{unitOf(now)}</p></div>
          <p className="streak-meter" role="img" aria-label={`${now} of ${reach.mark} days`}>
            {reach.days.map((day, i) => <i key={i} data-day={day} className={n && i === reach.today ? "land" : undefined} />)}
            {now >= reach.mark ? <b key="there" data-there="" className={n ? "land" : undefined}><Tick size={13} /></b> : <b key="mark">{reach.mark}</b>}
          </p>
          {say ? <p aria-hidden="true" className={n > 1 ? "tip rise" : "tip"} style={{ whiteSpace: "pre-line", visibility: n > 1 ? undefined : "hidden" }}>{say}</p> : null}
        </div>
      </DaysBooth>
      <Foot><Go after={0} ready={n >= 3} onClick={onContinue}>Continue</Go>{under}</Foot>
    </>
  );
}

/** The same as a screen of its own: a recorder left with a stripe still owed (app/rep/page.tsx). */
export function StreakMoment({ moment, onContinue }: { moment: StreakMomentView; onContinue: () => void }) {
  return <Flow data-streak-moment="" data-from={moment.from} data-to={moment.to} data-tier={moment.tier}><Stripe moment={moment} onContinue={onContinue} /></Flow>;
}
