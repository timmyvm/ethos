"use client";

/**
 * The walk: one stage that never empties.
 *
 * Demos is on it from the first line to the last. For a line on its own he
 * stands on the key, as big as the room his words leave him, and goes down and
 * comes up with it. When there is something to answer he goes and leans on it, a
 * paw over its edge, the way he leans on the record. While something is on its
 * way he stands on a line the width of the phone. Nothing cuts. What he says is
 * the heading of the screen, in his own voice, word by word, and it starts at
 * one height on every screen. What you answer slides in from the right and
 * leaves to the left, and going back it is the other way about.
 *
 * The key at the foot is one object the whole way. Press it and it goes down
 * and stays down, grey, while the next scene arrives; it comes up again when
 * the scene has settled (a statement) or when you have answered (a question).
 * So moving on is felt as one physical event, never as a tap and then a wait,
 * and nobody ever waits for him to finish talking.
 *
 * Timings are Duolingo's own order of play, a little quicker (docs/duo/plan.md).
 */

import { useEffect, useLayoutEffect, useRef, useState, type CSSProperties, type ReactNode } from "react";
import { Demos, type DemosHandle, type DemosPose } from "@/components/demos/Demos";
import { Line, SLOTS } from "./Line";
import { Bubble, plainLine } from "./Bubble";
import { boxOf, comeFrom, flyTo, isComing, type Box } from "./carry";
import { TOP } from "./Flow";
import { Key } from "./Key";
import { BackIcon } from "./icons";
import { PITCHED } from "./Pitch";
import { BIG, stageOf, type Place, type Room } from "./stage";
import { still } from "./still";

/** His forearm over the edge of what he leans on, and the paw at the end of it: the one he has on the record (components/record/Disc.tsx), in his own space. */
function Paw({ out, sudden, style }: { out: boolean; sudden: boolean; style: CSSProperties }) {
  return (
    <svg className="walk-paw" viewBox="-8 -60 420 120" data-out={out ? "" : undefined} data-sudden={sudden ? "" : undefined} style={style} aria-hidden="true" fill="none" strokeLinecap="round">
      <ellipse cx="75" cy="5" rx="42" ry="26" fill="var(--demos-dark-lo, #561A10)" />
      <path d="M117 -29Q103 -14 84 -4" stroke="var(--demos-dark, #6E2518)" strokeWidth="35" />
      <ellipse cx="72.5" cy="0" rx="41" ry="25.5" fill="var(--demos-dark, #6E2518)" />
      <path d="M58 9V21M81 10V22" stroke="var(--demos-dark-lo, #561A10)" strokeWidth="7" />
    </svg>
  );
}

export interface WalkStep {
  id: string;
  /** middle: a line on its own, said standing on the key. corner: he asks, and leans on what you answer with. */
  at: "middle" | "corner";
  pose: DemosPose;
  say?: string;
  body?: ReactNode;
  /** false while a question waits for its answer */
  ready?: boolean;
  cta?: string;
  /** how full the bar is; no value, no bar */
  bar?: number;
  /** nothing before this one: no way back */
  last?: boolean;
  /** pressed, and the phone is asking them something: the key stays down in its own colour until there is an answer */
  busy?: boolean;
  /** another way on, in words, in the slot under the key */
  other?: { label: string; onPress: () => void };
  /** something they should know before they press: under a line of his own, and over the key of a question */
  note?: ReactNode;
  /** `body` is something to look at and nothing to press: he stands whole beside it, and does not lean */
  whole?: boolean;
  /** he stands on the line the next page has, where it has it: the one that has been filling at the top comes down to be it (components/rep/Unsaid.tsx) */
  stands?: { him: Box; dots: readonly Box[] } | null;
  /** the face he has once he has said his line */
  then?: DemosPose;
  /** pressed, and the next page is this one gone on: nothing leaves, and the key stays down in its own colour until it is there */
  held?: boolean;
  /** what his counter says while this is up */
  count?: number;
  /** he is saying something that is in `body` and not in his line */
  talking?: boolean;
  /** a wait with something to watch: no line, no key, it moves on by itself. `say` is what a screen reader is told. */
  wait?: { say: string; show: ReactNode; ms: number };
}

const OUT_MS = 240;
/** from one place to another (app/globals.css `.walk-him`) */
const MOVE_MS = 560;
/** how long into his walk, or his first landing, he starts to speak */
const LATE_MS = 380;
/** from his first word to the key coming up */
const SETTLE_MS = 420;
const placeOf = (s: WalkStep): Place => (s.at === "corner" ? "corner" : s.wait ? "floor" : s.stands ? "line" : "key");

export function Walk({ step, beat = 0, way: sent, onNext, onBack }: { step: WalkStep; beat?: number; /** which way they went to get here, where it was not a key of this stage that took them. Nought is the phone's own back, a swipe that has already drawn the last screen: it is there at once, and nothing plays. */ way?: 1 | -1 | 0; onNext: () => void; onBack: () => void }) {
  const [shown, setShown] = useState(step);
  const [leaving, setLeaving] = useState<0 | 1 | -1>(0);
  const [settled, setSettled] = useState(false);
  /** pressed on this scene: it stays down until there is a new one, even when the new one is somebody else's */
  /** which of the two was pressed: the one that was stays down in its own colour until the next screen is there */
  const [spent, setSpent] = useState<"on" | "other" | null>(null);
  const [talking, setTalking] = useState(false);
  /** he has said his line */
  const [told, setTold] = useState(false);
  /** he has further to go when he changes places, so his line waits for him */
  const [late, setLate] = useState(LATE_MS);
  /** the line this scene opened on; anything after it is a reply, and a reply is instant */
  const [opening, setOpening] = useState(step.say);
  /** this scene was simply there: the phone's own back drew it before we did */
  const [sudden, setSudden] = useState(false);
  const him = useRef<DemosHandle>(null);
  /** He was on the screen before this one (the landing, counting): he hops over from there, and changes on the way. */
  const [came, setCame] = useState(() => isComing("host"));
  const over = useRef<HTMLDivElement>(null);
  const feet = useRef<HTMLDivElement>(null);
  const way = useRef<1 | -1>(1);
  if (sent) way.current = sent;
  const stage = useRef<HTMLDivElement>(null);
  const shelf = useRef<HTMLDivElement>(null);
  /** He is drawn once this is known, so he never slides in from a guess. */
  const [room, setRoom] = useState<Room | null>(null);
  /** answers run under the key: the shelf draws its line only then */
  const [under, setUnder] = useState(false);
  /** the scene whose answers have been scrolled: they go under a line of their own, and he is behind it */
  const [scrolled, setScrolled] = useState("");
  const answers = useRef<HTMLDivElement>(null);
  const bar = useRef<HTMLDivElement>(null);
  const line = useRef<HTMLDivElement>(null);

  useLayoutEffect(() => {
    const el = stage.current;
    const foot = shelf.current;
    if (!el || !foot) return;
    const look = () => {
      const h = el.clientHeight;
      const key = foot.querySelector<HTMLElement>(".key"), { left, top } = el.getBoundingClientRect();
      setRoom({ at: [left, top], w: el.clientWidth, h, key: key ? [foot.offsetLeft + key.offsetLeft + key.offsetWidth / 2 - el.offsetLeft, h + foot.clientTop + key.offsetTop] : [el.clientWidth / 2, h], foot: h + foot.offsetHeight });
    };
    const watch = new ResizeObserver(look);
    watch.observe(el);
    look();
    return () => watch.disconnect();
  }, []);

  const place = placeOf(shown);
  // He hops from one place to another, and lands with some weight: he is walking, not being dragged.
  const hop = () => {
    if (still()) return;
    feet.current?.animate(
      [{ transform: "none" }, { transform: "scale(1.06, 0.93)", offset: 0.12 }, { transform: "translateY(-15%) scale(0.97, 1.04) rotate(-3deg)", offset: 0.48 }, { transform: "scale(1.08, 0.91)", offset: 0.84 }, { transform: "none" }],
      { duration: MOVE_MS + 90, easing: "ease-in-out" },
    );
  };
  const stood = useRef(place);
  useEffect(() => {
    if (stood.current === place) return;
    stood.current = place;
    if (!sudden) hop();
  }, [place, sudden]);
  useLayoutEffect(() => {
    if (!room || !came) return;
    comeFrom("host", over.current, { duration: MOVE_MS, easing: "cubic-bezier(0.5, 0, 0.18, 1)" });
    hop();
    setCame(false);
  }, [room, came]);

  // A new step: what is there leaves, then the next line arrives. The same step with new words (his reply) changes in place.
  const gone = useRef(false);
  const atOnce = sent === 0;
  useLayoutEffect(() => {
    if (step.id === shown.id) {
      /* Back again before the last scene had left: it simply stays. */
      if (gone.current) { gone.current = false; setLeaving(0); setSpent(null); }
      setShown(step);
      return;
    }
    const arrive = () => {
      gone.current = false;
      setSudden(atOnce);
      setSettled(atOnce);
      setSpent(null);
      setTalking(false);
      setTold(false);
      setLeaving(0);
      setScrolled("");
      setLate(placeOf(step) !== place && !atOnce ? LATE_MS : 0);
      setOpening(step.say);
      setShown(step);
    };
    if (atOnce) return arrive();
    gone.current = true;
    setLeaving(way.current);
    const id = window.setTimeout(arrive, OUT_MS);
    return () => window.clearTimeout(id);
  }, [step, shown.id, place, atOnce]);
  useEffect(() => { if (beat) him.current?.beat("click"); }, [beat]);
  /* a wait is as long as it says, however often it is drawn meanwhile */
  const goOn = useRef(onNext);
  goOn.current = onNext;
  const waits = shown.wait?.ms;
  useEffect(() => {
    if (waits === undefined || leaving) return;
    const id = window.setTimeout(() => { way.current = 1; goOn.current(); }, waits);
    return () => window.clearTimeout(id);
  }, [shown.id, waits, leaving]);

  /* What they have been filling is the minute they are about to speak: it has lain down, and it drops to where that is. Going back it goes up again, and fills. */
  const dots = shown.stands?.dots, lies = !!dots;
  const lay = useRef<readonly Box[] | undefined>(undefined);
  useLayoutEffect(() => {
    const were = lay.current;
    lay.current = dots;
    if (sudden || !were === !dots) return;
    const top = [...(bar.current?.querySelector(".line")?.children ?? [])];
    if (dots) flyTo(top.map(boxOf), line.current?.children);
    else flyTo(were, top);
  }, [dots, sudden]);

  const words = useRef<HTMLDivElement>(null);
  /** how far down his words come: the answers start under them, and on the key he has the room that is left */
  const [said, setSaid] = useState(0);
  useLayoutEffect(() => {
    const look = () => { const el = words.current; if (el) setSaid(el.offsetTop + el.offsetHeight); };
    look();
    /* opened cold, before Lexend is in */
    if (document.fonts && document.fonts.status !== "loaded") void document.fonts.ready.then(look);
  }, [shown, room]);
  useLayoutEffect(() => {
    const el = answers.current;
    setUnder(!!el && el.scrollHeight - el.clientHeight > 1);
  }, [shown, room, said]);

  const moving = leaving !== 0 || step.id !== shown.id;
  useEffect(() => {
    if (moving) return;
    const id = window.setTimeout(() => setSettled(true), late + SETTLE_MS);
    return () => window.clearTimeout(id);
  }, [moving, shown.id, late]);
  const next = () => { way.current = 1; setSpent("on"); onNext(); };
  const other = () => { way.current = 1; setSpent("other"); shown.other?.onPress(); };
  const back = () => { way.current = -1; onBack(); };

  const middle = place !== "corner";
  const at = stageOf(room ?? { w: 393, h: 600, key: [196, 614], foot: 712 }, place, said, shown.whole, shown.stands?.him);
  const [ox, oy] = room?.at ?? [0, 0];
  /* the line he waits on stays where it was as he leaves it: it goes from under his feet, and never after him */
  const ground = useRef(0);
  if (place === "floor") ground.current = at.feet;
  /* he puts his counter down between two questions, and it keeps its count */
  const count = useRef(came ? PITCHED : 0);
  if (shown.count !== undefined) count.current = shown.count;
  const live = !moving && !spent && shown.ready !== false && (settled || shown.ready === true);
  const barShown = shown.bar !== undefined;
  /* on its way to being that line, everything on it lies down */
  const down = lies || !!step.stands;
  /* The bar goes away as full as it was. */
  const full = useRef(0.03);
  if (shown.bar !== undefined) full.current = shown.bar;
  const wait = { "--late": `${late}ms` } as CSSProperties;

  return (
    <>
      <div className="flex items-center" style={{ flex: "none", gap: 18, padding: `${TOP} var(--gutter) 0`, minHeight: 44, boxSizing: "content-box" }}>
        <button type="button" className="ico" aria-label="Back" onClick={back} style={{ visibility: shown.wait || shown.last ? "hidden" : undefined }}><BackIcon /></button>
        <div ref={bar} className="flex-1" data-lies={down ? "" : undefined} aria-hidden={barShown ? undefined : true} style={{ opacity: barShown || lies ? 1 : 0, visibility: lies ? "hidden" : undefined, transition: "opacity 260ms" }}><Line height={26} dot={3.5} to={down ? 0 : Math.max(1, Math.round(full.current * SLOTS))} progress={full.current} label="How far through" /></div>
      </div>
      {/* what he says is the heading of every screen, and is said once, whole, as it changes */}
      <h1 className="sr-only" aria-live="polite">{shown.say ? plainLine(shown.say) : shown.wait?.say ?? ""}</h1>
      <div ref={stage} className="relative flex-1" data-gap-stage={middle ? "" : undefined}>
        <span className="bare" data-on={place === "floor" ? "" : undefined} style={{ top: ground.current }} aria-hidden="true" />
        {dots ? <div ref={line} className="walk-line" aria-hidden="true">{dots.map((d, i) => <i key={i} style={{ left: d.left - ox, top: d.top - oy, width: d.width, height: d.height }} />)}</div> : null}
        {room ? (
          <div className="walk-him" data-place={place} style={{ width: BIG, transform: `translate(${at.him.x}px, ${at.him.y}px) scale(${at.him.size / BIG})`, transition: sudden ? "none" : undefined, visibility: at.him.shown ? undefined : "hidden" }}>
            <div ref={over}><div ref={feet} style={{ transformOrigin: "50% 95%" }}><Demos ref={him} pose={came ? "count" : (told && shown.then) || shown.pose} count={count.current} size={BIG} talking={(talking || !!shown.talking) && !moving && !shown.wait} arrive={!came} /></div></div>
          </div>
        ) : null}
        {shown.say && !shown.wait ? (
          <div
            ref={words}
            key={`${shown.id}-${shown.at}`}
            className="speak"
            data-from={middle ? "down" : "left"}
            data-out={leaving ? "" : undefined}
            data-sudden={sudden ? "" : undefined}
            style={{ position: "absolute", left: 16, right: middle ? 28 : at.lean + 12, top: at.words, ...wait }}
          >
            <Bubble told say={shown.say} tail={middle ? "down" : "left"} from={shown.say === opening && !sudden ? late + 240 : 0} onTalk={(on) => { setTalking(on); if (!on) setTold(true); }} bare />
            {middle && shown.note && !shown.stands ? <div className="tip rise walk-note" style={{ "--i": 9 } as CSSProperties}>{shown.note}</div> : null}
          </div>
        ) : null}
        {/* under the line, where the recorder has its key, and there by the time this one comes up */}
        {shown.stands && shown.note ? <div key={`${shown.id}-note`} className="tip rise walk-note walk-under" data-out={leaving ? "" : undefined} data-sudden={sudden ? "" : undefined} style={{ top: shown.stands.dots[0].top - oy, ...wait }}>{shown.note}</div> : null}
        {shown.wait ? <div key={shown.id} className="rise" data-out={leaving ? "" : undefined} aria-hidden="true" style={{ position: "absolute", left: 0, right: 0, top: ground.current + 20, "--i": 6 } as CSSProperties}>{shown.wait.show}</div> : null}
        {shown.body ? (
          <div ref={answers} key={shown.id} className="slide walk-body" data-body="" data-way={way.current} data-over={scrolled === shown.id ? "" : undefined} data-out={leaving ? "" : undefined} data-sudden={sudden ? "" : undefined} onScroll={(e) => setScrolled(e.currentTarget.scrollTop > 0 && !shown.whole ? shown.id : "")} style={{ top: at.edge - (shown.whole ? 10 : 2), paddingTop: shown.whole ? 8 : 0, ...wait }}>{shown.body}</div>
        ) : null}
        {/* one paw over the edge of it, as on the record */}
        {place === "corner" && room && shown.body && !shown.whole && shown.pose === "count" ? <Paw key={`${shown.id}-paw`} out={leaving !== 0} sudden={sudden} style={{ left: at.him.x, top: at.edge, width: at.lean, ...wait }} /> : null}
      </div>
      <div ref={shelf} className="shelf relative flex flex-col" data-ruled={under && !moving ? "" : undefined} style={{ flex: "none", gap: 8, transition: "opacity 200ms, visibility 200ms", ...(shown.wait ? { opacity: 0, visibility: "hidden" } : null) }}>
        {!middle && shown.note ? <p key={shown.id} className="tip rise" data-out={leaving ? "" : undefined} style={{ paddingBottom: 10, fontSize: 16, lineHeight: "23px", "--i": 9 } as CSSProperties}>{shown.note}</p> : null}
        <Key busy={shown.busy} data-held={shown.held || spent === "on" ? "" : undefined} disabled={!live && !shown.busy && !shown.held} onClick={shown.held ? undefined : next}>{shown.cta ?? "Continue"}</Key>
        {/* the way past it is never dead, not even while the phone is being asked */}
        {shown.other ? <Key tone="quiet" disabled={moving || (spent !== null && !shown.busy)} onClick={other}>{shown.other.label}</Key> : null}
      </div>
    </>
  );
}
