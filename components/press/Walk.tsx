"use client";

/**
 * The walk: one stage that never empties.
 *
 * Demos is on it from the first line to the last. For a line on its own he
 * stands on the key, as big as the room his words leave him, and goes down and
 * comes up with it. When there is something to answer he goes and leans on it, a
 * paw over its edge, the way he leans on the record. What he says is the heading of
 * the screen and starts at one height on every screen. The first thing he asks he
 * says, word by word; after that a question is simply there (`whole`), and only what
 * he answers is said.
 *
 * From one question to the next nobody waits. What was there sets out to the left, and
 * 80ms after it what comes is on its way in from the right: there is nothing between them
 * for a frame or two, and he, his paw, the line at the top and the key are there the whole
 * time. Going back it is the other way about.
 *
 * He answers what they say. The question draws in to one grey line at the top, and
 * what he says to it comes in under that at the size the question was, so both can be
 * read. There is room for the longest thing he may say from the first frame, and the
 * answers never move under a finger.
 *
 * The key at the foot is one object the whole way. Press it and it goes down
 * and stays down while the next scene arrives; it comes up again when the scene has
 * settled (a statement, or a question that opens on an answer) or when you have answered,
 * and until then it says what it is waiting for. So moving on is felt as one physical event,
 * never as a tap and then a wait, and nobody ever waits for him to finish talking.
 *
 * On a computer (`halves`) there is room for both of them: he stands at the left, whole, on a
 * floor that runs across the window, and looks at what there is to answer; at the right are the
 * words, the answers and the key, one under another, and the key stands on the same floor. All
 * of where is the stylesheet's then (app/globals.css, the door).
 */

import { useEffect, useLayoutEffect, useRef, useState, type CSSProperties, type ReactNode } from "react";
import { Demos, type DemosHandle, type DemosPose } from "@/components/demos/Demos";
import { Line, SLOTS } from "./Line";
import { Bubble, SaidWords, plainLine, spokenIn } from "./Bubble";
import { comeFrom, isComing } from "./carry";
import { TOP } from "./Flow";
import { Key, KeyLink } from "./Key";
import { BackIcon } from "./icons";
import { PITCHED } from "./Pitch";
import { still } from "./still";
import { BIG, stageOf, type Place, type Room } from "@/lib/walk-stage";

/** His forearm over the edge of what he leans on, and the paw at the end of it: the one he has on the record (components/record/Disc.tsx), in his own space. */
function Paw({ sudden, style }: { sudden: boolean; style: CSSProperties }) {
  return (
    <svg className="walk-paw" viewBox="-8 -60 420 120" data-sudden={sudden ? "" : undefined} style={style} aria-hidden="true" fill="none" strokeLinecap="round">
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
  /** what he says. Where he asks, it is the question. */
  say?: string;
  /** what he says to their answer. The question stays over it, as one grey line. */
  reply?: string | null;
  /** everything he may say to an answer here: there is room for the longest of it before there is one */
  replies?: readonly string[];
  /** over a question nobody has answered yet: what he had left to say about the last one */
  before?: string | null;
  body?: ReactNode;
  /** false while a question waits for its answer */
  ready?: boolean;
  /** and what the key says meanwhile: "Pick one" */
  wants?: string;
  cta?: string;
  /** the key is a link out of the app, and not the next thing to do: it is plain */
  href?: string;
  /** how full the bar is; no value, no bar */
  bar?: number;
  /** nothing before this one: no way back */
  last?: boolean;
  /** pressed, and something is on its way: the key stays down in its own colour until there is an answer */
  busy?: boolean;
  /** pressed, and it came to nothing, for the so manieth time: the key is up again, and he shakes his head */
  up?: number;
  /** another way on, in words, in the slot under the key */
  other?: { label: string; onPress: () => void };
  /** something they should know before they press: under a line of his own, and over the key of a question */
  note?: ReactNode;
  /** at the middle: a picture he is in, in place of him standing on the key. It has the room between his words and the key, and `him` says where in a box of that size he is, and how, so that he goes on from there. */
  scene?: { show: ReactNode; him: (w: number, h: number) => { x: number; y: number; size: number; pose: DemosPose } };
  /** what stands at the foot in place of the key, handed the stage's own for when it is its turn: two halves of an answer first, and the key once one is pressed */
  foot?: (key: ReactNode) => ReactNode;
  /** he does not say it word by word: it is there, all of it, with what there is to answer */
  whole?: boolean;
  /** what his counter says while this is up */
  count?: number;
  /** he is saying something that is in `body` and not in his line */
  talking?: boolean;
}

/** what was there has gone, and is taken away (app/globals.css `.walk-scene[data-out]`) */
const OUT_MS = 200;
/** from one place to another (app/globals.css `.walk-him`) */
const MOVE_MS = 560;
/** how long into his walk, or his first landing, he starts to speak */
const LATE_MS = 260;
/** from his first word to the key coming up, and from a question that is simply there */
const SETTLE_MS = 420;
const THERE_MS = 250;
/** the question gets out of the way of what he says to the answer */
const CLEARS_MS = 90;
/** and before his first word on a page, once he is where he is going */
const BREATH_MS = 240;
const placeOf = (s: WalkStep): Place => (s.at === "corner" ? "corner" : "key");

/** The question drawn in to one grey line, over what he says to the answer. */
const Over = ({ children }: { children: string }) => <p className="walk-asked">{plainLine(children)}</p>;

/** The scene before this one, for as long as it takes to go: where its answers stood and how tall the stage was, so that nothing of it moves but the way it leaves. */
interface Gone { step: WalkStep; edge: number; tall: number; way: 1 | -1 }

/** Whether this window has room for him at one side and the page at the other. */
function useHalves(may: boolean): boolean {
  const room = "(min-width: 900px)";
  const [are, setAre] = useState(() => may && typeof window !== "undefined" && window.matchMedia(room).matches);
  useEffect(() => {
    if (!may) return;
    const wide = window.matchMedia(room), look = () => setAre(wide.matches);
    look();
    wide.addEventListener("change", look);
    return () => wide.removeEventListener("change", look);
  }, [may]);
  return are;
}

export function Walk({ step, beat = 0, way: sent, halves = false, onNext, onBack }: { step: WalkStep; beat?: number; /** which way they went to get here, where it was not a key of this stage that took them. Nought is the phone's own back, a swipe that has already drawn the last screen: it is there at once, and nothing plays. */ way?: 1 | -1 | 0; /** on a computer he stands beside it (its flow has `data-halves`) */ halves?: boolean; onNext: () => void; onBack: () => void }) {
  const beside = useHalves(halves);
  const [shown, setShown] = useState(step);
  const [gone, setGone] = useState<Gone | null>(null);
  const [settled, setSettled] = useState(false);
  /** this scene opened with nothing to answer, or on an answer: its key comes up by itself */
  const [rises, setRises] = useState(step.ready !== false);
  /** Which of the two keys was pressed on this scene. That one stays down in its own colour until the next screen is there, even when that screen is somebody else's. */
  const [spent, setSpent] = useState<"on" | "other" | null>(null);
  const [talking, setTalking] = useState(false);
  /** he has further to go when he changes places, so his line waits for him */
  const [late, setLate] = useState(LATE_MS);
  /** the line this scene opened on; anything after it is a reply, and a reply is instant */
  const [opening, setOpening] = useState(step.reply ?? step.say);
  /** this scene was simply there: the phone's own back drew it before we did */
  const [sudden, setSudden] = useState(false);
  const him = useRef<DemosHandle>(null);
  /** He was on the screen before this one (the landing, counting): he hops over from there, and changes on the way. */
  const [came, setCame] = useState(() => isComing("host"));
  /** he is behind the edge of what he leans on: from there down he is not drawn, whatever goes and comes in front of him */
  const [leans, setLeans] = useState(false);
  const over = useRef<HTMLDivElement>(null);
  const feet = useRef<HTMLDivElement>(null);
  const way = useRef<1 | -1>(1);
  if (sent) way.current = sent;
  const stage = useRef<HTMLDivElement>(null);
  const shelf = useRef<HTMLDivElement>(null);
  /** when the last scene gave way to this one */
  const turned = useRef(-Infinity);
  /** He is drawn once this is known, so he never slides in from a guess. */
  const [room, setRoom] = useState<Room | null>(null);
  /** answers run under the key: the shelf draws its line only then */
  const [under, setUnder] = useState(false);
  /** the scene whose answers have been scrolled: they go under a line of their own, and he is behind it */
  const [scrolled, setScrolled] = useState("");
  const answers = useRef<HTMLDivElement>(null);

  useLayoutEffect(() => {
    const el = stage.current;
    const foot = shelf.current;
    if (!el || !foot) return;
    let was = 0;
    const look = () => {
      const h = el.clientHeight;
      const key = foot.querySelector<HTMLElement>(".key:not([data-pair])") ?? foot.querySelector<HTMLElement>(".key");
      /* a page with quiet words under its key has the key higher up: it goes there, and is not suddenly there */
      const now = key?.matches('[data-tone="go"]') ? foot.offsetTop + key.offsetTop : 0;
      if (was && now && was !== now && !still() && performance.now() - turned.current < 120) key!.animate([{ translate: `0 ${was - now}px` }, { translate: "0 0" }], { duration: MOVE_MS / 2, easing: "cubic-bezier(0.23, 1, 0.32, 1)" });
      was = now;
      setRoom({ w: el.clientWidth, h, key: key ? [foot.offsetLeft + key.offsetLeft + key.offsetWidth / 2 - el.offsetLeft, h + foot.clientTop + key.offsetTop] : [el.clientWidth / 2, h], foot: h + foot.offsetHeight });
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
    if (!sudden && !beside) hop();
  }, [place, sudden, beside]);
  useLayoutEffect(() => {
    if (!room || !came) return;
    comeFrom("host", over.current, { duration: MOVE_MS, easing: "cubic-bezier(0.5, 0, 0.18, 1)" });
    hop();
    setCame(false);
  }, [room, came]);
  /* behind the edge once he has got there, and out in front of it the moment he leaves */
  const behind = place === "corner" && !beside;
  useEffect(() => {
    if (!behind) return setLeans(false);
    const id = window.setTimeout(() => setLeans(true), sudden || still() ? 0 : MOVE_MS);
    return () => window.clearTimeout(id);
    // eslint-disable-next-line react-hooks/exhaustive-deps -- only how he got here, and not how the scene after it does
  }, [behind]);

  // A new step: what was there sets out, and the next is on its way in after it. The same step with new words (his reply) changes in place.
  const edge = useRef(0);
  const atOnce = sent === 0;
  useLayoutEffect(() => {
    if (step.id === shown.id) return setShown(step);
    turned.current = performance.now();
    setGone(atOnce ? null : { step: shown, edge: edge.current, tall: stage.current?.clientHeight ?? 0, way: way.current });
    setSudden(atOnce);
    setSettled(atOnce);
    setRises(step.ready !== false);
    setSpent(null);
    setTalking(false);
    setScrolled("");
    setLate(placeOf(step) !== place && !atOnce && !beside ? LATE_MS : 0);
    setOpening(step.reply ?? step.say);
    setShown(step);
  }, [step, shown, place, atOnce, beside]);
  useEffect(() => {
    if (!gone) return;
    const id = window.setTimeout(() => setGone(null), OUT_MS);
    return () => window.clearTimeout(id);
  }, [gone]);
  /* he heard them: where he has his counter out he clicks it, and everywhere else he nods */
  const counts = useRef(false);
  counts.current = shown.pose === "count";
  useEffect(() => { if (beat) him.current?.beat(counts.current ? "click" : "nod"); }, [beat]);
  /* beside them he has his eyes on what there is to answer, and on the one they pressed */
  useEffect(() => {
    if (!beside) return;
    const look = () => { const at = (answers.current?.querySelector('[aria-checked="true"]') ?? answers.current ?? words.current)?.getBoundingClientRect(); if (at) him.current?.look(at.left + at.width / 2, at.top + at.height / 2); };
    const id = window.setTimeout(look, beat ? 60 : THERE_MS);
    return () => { window.clearTimeout(id); him.current?.look(null); };
  }, [beside, shown.id, beat]);

  const words = useRef<HTMLDivElement>(null);
  /** how far down his words come, and the grey line over them: the answers start under the first, and on the key he has the room that is left */
  const [[said, above], setSaid] = useState([0, 0]);
  useLayoutEffect(() => {
    const look = () => { const el = words.current, line = el?.querySelector<HTMLElement>(".walk-asked"); if (el) setSaid([el.offsetTop + el.offsetHeight, line ? el.offsetTop + line.offsetHeight : 0]); };
    look();
    /* opened cold, before Lexend is in */
    if (document.fonts && document.fonts.status !== "loaded") void document.fonts.ready.then(look);
  }, [shown, room]);
  useLayoutEffect(() => {
    const el = answers.current;
    setUnder(!!el && el.scrollHeight - el.clientHeight > 1);
  }, [shown, room, said]);

  useEffect(() => { if (!shown.up) return; setSpent(null); him.current?.beat("no"); }, [shown.up]);

  useEffect(() => {
    const id = window.setTimeout(() => setSettled(true), shown.whole && !late ? THERE_MS : late + SETTLE_MS);
    return () => window.clearTimeout(id);
    // eslint-disable-next-line react-hooks/exhaustive-deps -- once for a scene, however often its words change
  }, [shown.id, late]);
  const next = () => { way.current = 1; setSpent("on"); onNext(); };
  const other = () => { way.current = 1; setSpent("other"); shown.other?.onPress(); };
  const back = () => { way.current = -1; onBack(); };

  const middle = place !== "corner";
  const phone = room ?? { w: 393, h: 600, key: [196, 614] as const, foot: 712 };
  const at = stageOf(phone, place, said, above);
  edge.current = at.edge;
  /* in a picture he is drawn by it: this one is out of sight, exactly where that one is, until the picture goes and he walks on from there */
  const pictured = middle ? shown.scene : undefined, box = { left: 16, top: said + 12, w: phone.w - 32, h: Math.max(0, phone.key[1] - 16 - said - 12) }, inIt = pictured?.him(box.w, box.h);
  if (inIt) at.him = { size: inIt.size, x: box.left + inIt.x, y: box.top + inIt.y, shown: false };
  const picture = useRef(box);
  if (inIt) picture.current = box;
  /* he puts his counter down between two questions, and it keeps its count */
  const count = useRef(came ? PITCHED : 0);
  if (shown.count !== undefined) count.current = shown.count;
  const answered = shown.ready !== false;
  const live = !spent && answered && (settled || !rises);
  const barShown = shown.bar !== undefined;
  /* The bar goes away as full as it was. */
  const full = useRef(0.03);
  if (shown.bar !== undefined) full.current = shown.bar;

  /** Everything of a scene but him: what he says, and what there is to answer or to look at. The one that is on its way out is the same one, as it stood. */
  const scene = (s: WalkStep, out: Gone | null) => {
    const mid = placeOf(s) !== "corner", there = out !== null || sudden;
    /* what he says now, and what is over it in grey: the question once it is answered, and before that whatever he had left to say */
    const replied = s.reply ?? null, line = replied ?? s.say, over_ = replied !== null ? s.say : s.before;
    const first = !out && line === opening;
    const top = out ? stageOf(phone, placeOf(s), 0).words : at.words;
    const box_ = out ? picture.current : box;
    return (
      <div key={s.id} className="walk-scene" data-out={out ? "" : undefined} data-whole={s.whole ? "" : undefined} data-sudden={!out && sudden ? "" : undefined} inert={out ? true : undefined} style={{ "--way": out?.way ?? way.current, "--late": out ? "0ms" : `${late}ms` } as CSSProperties}>
        {line ? (
          <div
            ref={out ? undefined : words}
            className="speak walk-says"
            data-from={mid ? "down" : "left"}
            data-sudden={!out && sudden ? "" : undefined}
            style={beside ? undefined : { position: "absolute", left: 16, right: 16, top, "--beside": mid ? "0px" : `${at.lean - 4}px` } as CSSProperties}
          >
            {/* as tall as the longest of it, and never seen */}
            {s.replies ? <div className="walk-room" aria-hidden="true"><SaidWords say={s.say!} />{s.replies.map((r) => <div key={r}><Over>{s.say!}</Over><SaidWords say={r} /></div>)}</div> : null}
            <div className="walk-now">
              {over_ ? <Over key={over_}>{over_}</Over> : null}
              {/* the question goes up into that line */}
              {replied !== null && !there && opening === s.say ? <div key="was" className="walk-was" aria-hidden="true"><SaidWords say={s.say!} /></div> : null}
              <Bubble told say={line} tail={mid ? "down" : "left"} said={out !== null || (first && (s.whole || sudden))} from={first && !sudden ? late + BREATH_MS : replied !== null ? CLEARS_MS : 0} onTalk={out ? undefined : setTalking} bare />
            </div>
            {/* small words are read after big ones, so they come in as he is getting to the end of his */}
            {mid && s.note ? <div className="tip rise walk-note" style={{ "--said": s.whole ? "120ms" : `${Math.round(late + BREATH_MS + spokenIn(line) * 0.66)}ms` } as CSSProperties}>{s.note}</div> : null}
          </div>
        ) : null}
        {mid && s.scene ? <div className="rise walk-picture" data-sudden={!out && sudden ? "" : undefined} style={{ position: "absolute", left: box_.left, top: box_.top, width: box_.w, height: box_.h, "--i": 6 } as CSSProperties}>{s.scene.show}</div> : null}
        {s.body ? (
          <div ref={out ? undefined : answers} className={`walk-body ${s.whole ? "" : "slide"}`} data-body="" data-way={out?.way ?? way.current} data-over={!out && scrolled === s.id ? "" : undefined} data-sudden={!out && sudden ? "" : undefined} onScroll={out ? undefined : (e) => setScrolled(e.currentTarget.scrollTop > 0 ? s.id : "")} style={beside ? undefined : out ? { top: out.edge - 2, bottom: "auto", height: out.tall - out.edge + 2 } : { top: at.edge - 2 }}>{s.body}</div>
        ) : null}
      </div>
    );
  };

  const key = shown.href
    ? <KeyLink tone="plain" href={shown.href}>{shown.cta}</KeyLink>
    : <Key busy={shown.busy} data-held={spent === "on" || (rises && answered && !settled && !spent) ? "" : undefined} wants={shown.wants} disabled={!live && !shown.busy} onClick={next}>{shown.cta ?? "Continue"}</Key>;

  return (
    <>
      <div className="walk-top flex items-center" style={{ flex: "none", gap: 18, padding: `${TOP} var(--gutter) 0`, minHeight: 44, boxSizing: "content-box" }}>
        <button type="button" className="ico" aria-label="Back" onClick={back} style={{ visibility: shown.last ? "hidden" : undefined }}><BackIcon /></button>
        <div className="walk-bar flex-1" aria-hidden={barShown ? undefined : true} style={{ opacity: barShown ? 1 : 0, transition: "opacity 260ms" }}><Line height={26} dot={3.5} to={Math.max(1, Math.round(full.current * SLOTS))} progress={full.current} label="How far through" /></div>
      </div>
      {/* the question is the heading of its screen, and what he says to an answer is told once, whole, as he says it */}
      <h1 className="sr-only" aria-live="polite">{shown.say ? plainLine(shown.say) : ""}</h1>
      <p className="sr-only" aria-live="polite">{shown.reply ? plainLine(shown.reply) : ""}</p>
      <div ref={stage} className="walk-stage relative flex-1" data-gap-stage={middle ? "" : undefined}>
        {room ? (
          <div className="walk-him" data-place={beside ? "beside" : place} data-leans={leans ? "" : undefined} style={beside ? undefined : { width: BIG, transform: `translate(${at.him.x}px, ${at.him.y}px) scale(${at.him.size / BIG})`, transition: sudden ? "none" : undefined, visibility: at.him.shown ? undefined : "hidden", clipPath: leans && behind ? `inset(-25% -25% calc(100% - ${Math.round(((at.edge + 8 - at.him.y) * BIG) / at.him.size)}px) -25%)` : undefined }}>
            {/* leaning, all there is to see of his tail is a dark nub at the end of the card */}
            <div ref={over}><div ref={feet} style={{ transformOrigin: "50% 95%" }}><Demos ref={him} pose={came ? "count" : inIt?.pose ?? shown.pose} count={count.current} size={beside ? "100%" : BIG} days={leans && behind ? -1 : undefined} talking={talking || !!shown.talking} arrive={!came} /></div></div>
          </div>
        ) : null}
        {gone && gone.step.id !== shown.id ? [scene(gone.step, gone), scene(shown, null)] : [scene(shown, null)]}
        {/* one paw over the edge of it, as on the record */}
        {behind && room && shown.body && shown.pose !== "speak" && shown.pose !== "pleased" ? <Paw sudden={sudden} style={{ left: at.him.x, top: at.edge, width: at.lean, "--late": `${late}ms` } as CSSProperties} /> : null}
      </div>
      <div ref={shelf} className="shelf relative flex flex-col" data-ruled={under ? "" : undefined} style={{ flex: "none", gap: 8 }}>
        {!middle && shown.note ? <p key={shown.id} className="tip rise" style={{ paddingBottom: 10, fontSize: 16, lineHeight: "23px", "--i": 9 } as CSSProperties}>{shown.note}</p> : null}
        {shown.foot ? shown.foot(key) : key}
        {/* the way past it is never dead, not even while the phone is being asked */}
        {shown.other ? <Key tone="quiet" disabled={spent !== null && !shown.busy} onClick={other}>{shown.other.label}</Key> : null}
      </div>
    </>
  );
}
