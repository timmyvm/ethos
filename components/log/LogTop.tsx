"use client";

import { useCallback, useEffect, useMemo, useRef, useState, type CSSProperties, type KeyboardEvent, type PointerEvent } from "react";
import { playNote } from "@/components/log/notes";
import { Roll } from "@/components/log/Roll";
import { Line } from "@/components/press/Line";
import { still } from "@/components/press/still";
import { Skeleton } from "@/components/ui/Skeleton";
import { haptic } from "@/lib/haptics";
import { upSaid, type Caption, type LineScale } from "@/lib/log";

/** One recording on the line: how tall it stands, from nought to one, and whether it was won, where it is a game. */
export interface Bar { id: string; h: number; won?: boolean }
/** What a mark on the line means, said once under it: the dashes are their usual score, a green bar was won, and on the games' side the taller a bar, the closer it came. */
export interface Meant { mark: "usual" | "good" | "tall"; says: string; /** the figure it stands at, for somebody who cannot see where the dashes are */ at?: number }
/** What is said of the one that is chosen: its number, its day and what it was for, and what else there is to say of it. */
export interface Told {
  number: string;
  /** "Yesterday, Pausing" */
  when: string;
  more?: { says: string; tone?: "gold" | "good"; onPress?: () => void };
}
/** aloud, one with no number of its own is not called a dash */
export const toldAloud = ({ number, when, more }: Told) => [number === "—" ? null : number, when, more?.says].filter(Boolean).join(", ");

/** In a page that scrolls, a scroll that starts on the line must not light it (as in components/press/engine.ts). */
const SCROLL_WAIT_MS = 45;
/** And a thumb that sets off along it has said what it wants. */
const ALONG_PX = 4;
/** Back to now, from the first of them or from the one that is chosen: so long a bar, and never more than half a second for all of it. */
const RUN = { least: 150, each: 38, most: 520 } as const;

/** Under so many a line of them is no climb yet. */
const FEW = 5;

/** The line has stood up once this visit. */
let stood = false;

/**
 * The top of the Log, in its booth (DESIGN.md, sections 3 and 5): a score, and under it the line
 * of it all as an instrument, a bar a recording, each as tall as its score. Its inks are the
 * booth's own and none of them is orange, because all of it is read. A bar is the booth's ink at
 * rest and at full strength where it is the one the number is about, and their best is gold, in
 * both themes. A dot is one nobody has made yet. (On the games' side the ones they won are green,
 * and the number is about all of them, so none is at full strength until it is chosen.)
 *
 * Green is what went up, and it is one big shape: how far up they are since day 1 is a figure of
 * its own across from the score (`caption.up`), where the way back to now is under a thumb. A
 * green cap on every bar that stood over the one before it was fifteen specks on twenty two bars,
 * and said again what two bars side by side already show.
 *
 * It has a scale (`scale`, lib/log.ts): three hairlines at round scores with their figures at the
 * right, their usual score as a line of dashes, the first and the last day under the floor
 * (`ends`), and between those, or under them where there are two, what each mark means, said once
 * (`meant`). The judges could not say what its colours meant when nothing did.
 *
 * A thumb on the line has the line, and the page under it stays where it is. The full strength
 * goes with it, the number rolls to that recording's, and its day and what it was for stand under
 * that. Let go, and it stays, and the list under it goes on from there; where they are now stands
 * across from it, and pressing either number runs along the line to now.
 *
 * Its bars are the same object as one recording's own line (components/press/Line.tsx), and they
 * stand on a floor: it is a climb, and not a voice.
 *
 * With no `line` it is still being read: a row of dots on their floor, and the bars stand up out
 * of those. What is known without asking anybody is there already, as itself: what the number is
 * (`caption`), and what the dashes mean (`meant`). The number, its day, and the days at the two
 * ends of the line are dots where they will be.
 */
export function LogTop({ number, caption, back, line, said, tell, chosen = null, onChoose, scale = null, ends = null, meant = NOTHING_MEANT, look = "log-top" }: {
  /** What stands there while nobody touches it; null until it is known. */
  number: string | null;
  caption: Caption | null;
  /** The way back to it, across from the one that is chosen: "614 now". */
  back?: string;
  /** `now` is whose number that is, and there is nothing to go back to from that one. Without it, it is about all of them. */
  line: { bars: readonly Bar[]; places: number; now: number | null; best: number | null } | null;
  /** All of the line in words, for somebody who cannot see it. */
  said?: string;
  tell: (i: number) => Told;
  /** The one they have left it on; null is now. */
  chosen?: string | null;
  /** It was let go of, on this one, or it is back at now. */
  onChoose?: (id: string | null) => void;
  /** What the bars are read against: round scores, and their usual one. The games' bars are not scores, and have none. */
  scale?: LineScale | null;
  /** The day of the first bar and of the last, under the floor: "5 Dec", "30 Dec". With one bar there is only the first. */
  ends?: readonly [string, string | null] | null;
  /** What the marks mean, under the line. */
  meant?: readonly Meant[];
  look?: string;
}) {
  const bars = line?.bars ?? NONE;
  const n = bars.length;
  const places = line?.places ?? 7;
  const now = line?.now ?? null;
  /** the one they left it on. By its name, so a recording that lands while it stands there does not make it another one. */
  const left = useMemo(() => (chosen === null ? -1 : bars.findIndex((b) => b.id === chosen)), [bars, chosen]);
  /** which of them is under the thumb now, or is being run past on the way to now */
  const [live, setLive] = useState<{ i: number; past: boolean } | null>(null);
  const on = live && live.i < n ? live.i : left;
  const past = !!live?.past;
  /* The first time they stand up out of the dots, with a frame of the dots to be seen standing up from. After that they are there. */
  const [up, setUp] = useState(() => (stood ? n : 0));
  const [half, setHalf] = useState(look);
  if (half !== look) { setHalf(look); setLive(null); }
  useEffect(() => {
    if (!n || stood) return setUp(n);
    let frame = requestAnimationFrame(() => { frame = requestAnimationFrame(() => { stood = true; setUp(n); }); });
    return () => cancelAnimationFrame(frame);
  }, [n, half]);

  const track = useRef<HTMLDivElement>(null);
  const row = useRef<HTMLDivElement>(null);
  const lit = useRef<number | null>(left < 0 ? null : left);
  /** The finger that has the line. */
  const held = useRef<{ id: number; x: number; y: number; wait: number } | null>(null);
  /** Where the bars are: neither moves the other, so it is asked once, as something comes on to them. */
  const lies = useRef({ left: 0, pitch: 1 });
  const running = useRef(0);

  /** Straight to the page, on the frame it happens: which bar is dark. With none chosen it is the one the number is about, and that one stands no taller than it is. */
  const light = useCallback((i: number | null) => {
    lit.current = i;
    track.current?.toggleAttribute("data-on", i !== null);
    if (row.current) [...row.current.children].forEach((el, k) => el.toggleAttribute("data-this", k === (i ?? now)));
  }, [now]);
  useEffect(() => { light(on < 0 ? null : on); }, [on, light, up]);

  const go = useCallback((i: number, past = false) => {
    light(i);
    setLive({ i, past });
    haptic("detent");
    playNote(bars[i].h, line?.best === i);
  }, [bars, line, light]);
  const halt = () => { cancelAnimationFrame(running.current); running.current = 0; };
  useEffect(() => halt, [half]);
  /** It is let go of, on this one, or at now. */
  const settle = useCallback((i: number | null) => { light(i); setLive(null); onChoose?.(i === null ? null : bars[i].id); }, [bars, light, onChoose]);

  /** Along the line to now, from the one that is chosen, or from day 1. */
  const run = useCallback(() => {
    if (!n) return;
    halt();
    if (still()) return settle(null);
    const from = Math.max(0, left), to = now ?? n - 1, ms = Math.min(RUN.most, RUN.least + RUN.each * Math.abs(to - from)), t0 = performance.now();
    if (from !== lit.current || from === to) go(from, true);
    const step = () => {
      const t = Math.min(1, (performance.now() - t0) / ms), i = from + Math.round((to - from) * t);
      if (i !== lit.current) go(i, true);
      if (t < 1) running.current = requestAnimationFrame(step);
      else { running.current = 0; settle(null); }
    };
    running.current = requestAnimationFrame(step);
  }, [n, now, left, go, settle]);

  /** Whose place this is. Past the last bar there is only what nobody has said, so it is the last one. */
  const at = (x: number) => Math.min(n - 1, Math.max(0, Math.round((x - lies.current.left) / lies.current.pitch)));
  const find = (line: Element) => {
    const r = line.getBoundingClientRect(), wide = row.current?.children[0]?.getBoundingClientRect().width ?? 0;
    lies.current = { left: r.left + wide / 2, pitch: Math.max(1, (r.width - wide) / (places - 1)) };
  };
  const take = (x: number) => {
    const h = held.current;
    if (!h) return;
    if (h.wait) { window.clearTimeout(h.wait); h.wait = 0; return go(at(x)); }
    const i = at(x);
    if (i !== lit.current) go(i);
  };
  const onPointerDown = (e: PointerEvent<HTMLDivElement>) => {
    if (!n || !e.isPrimary || e.button !== 0) return;
    halt();
    e.currentTarget.setPointerCapture?.(e.pointerId);
    const x = e.clientX;
    find(e.currentTarget);
    held.current = { id: e.pointerId, x, y: e.clientY, wait: 0 };
    if (e.pointerType === "touch" && document.documentElement.scrollHeight > window.innerHeight + 1) held.current.wait = window.setTimeout(() => take(held.current?.x ?? x), SCROLL_WAIT_MS);
    else go(at(x));
  };
  /* A mouse only has to be over one: the same is said, without a sound, and it is as it was once the mouse is off it. */
  const over = (e: PointerEvent) => e.pointerType === "mouse" && !held.current && n > 0;
  const onPointerEnter = (e: PointerEvent<HTMLDivElement>) => { if (over(e)) { halt(); find(e.currentTarget); } };
  const onPointerLeave = (e: PointerEvent<HTMLDivElement>) => { if (over(e)) setLive(null); };
  const onPointerMove = (e: PointerEvent<HTMLDivElement>) => {
    const h = held.current;
    if (over(e)) { const i = at(e.clientX); if (i !== lit.current || !live) { light(i); setLive({ i, past: false }); } return; }
    if (!h || h.id !== e.pointerId) return;
    if (h.wait) {
      const [dx, dy] = [Math.abs(e.clientX - h.x), Math.abs(e.clientY - h.y)];
      if (dx < ALONG_PX || dx < dy) return;
    }
    take(e.clientX);
  };
  const onPointerUp = (e: PointerEvent<HTMLDivElement>) => {
    const h = held.current;
    if (!h || h.id !== e.pointerId) return;
    if (e.type === "pointercancel") {
      window.clearTimeout(h.wait);
      held.current = null;
      /* the page was being scrolled after all: it is as it was */
      if (!h.wait) setLive(null);
      return;
    }
    if (h.wait) take(e.clientX);
    held.current = null;
    if (lit.current !== null) settle(lit.current);
  };
  const onKeyDown = (e: KeyboardEvent) => {
    const here = lit.current ?? now ?? n - 1;
    const to = { ArrowRight: here + 1, ArrowUp: here + 1, ArrowLeft: here - 1, ArrowDown: here - 1, Home: 0, End: n - 1 }[e.key];
    if (e.key === "Escape" && left >= 0) { e.preventDefault(); return run(); }
    if (to === undefined || !n) return;
    e.preventDefault();
    halt();
    const i = Math.min(n - 1, Math.max(0, to));
    if (i === left) return;
    go(i);
    settle(i);
  };

  const told = on < 0 ? null : tell(on);
  /** they have one in their hand, or left it there: not one the number is only running past */
  const picked = past ? null : told;
  const shown = told ? told.number : number;
  const here = on < 0 ? now ?? n - 1 : on;
  const best = line?.best ?? null;
  /* At rest, under what the number is: that it is their best, as the one thing there is to say; or else its day and what it was for, in the same small words that say it under a thumb. The best there has been has a pane of its own under the booth. */
  const rest = caption?.news ?? (now !== null && n ? tell(now).when : null);
  /* how far up they are since day 1, across from the score: only where that is the news, and not while one of them is in their hand */
  const far = !picked && shown !== null && typeof caption?.up === "number" ? caption.up : null;
  /* it is there with the number it is about, from the first frame of the page, and comes back only where it has made way for one of them */
  const away = useRef(false);
  if (picked) away.current = true;
  /* a game that was won is green, all of it */
  const hues = useMemo(() => new Map(bars.flatMap((b, i) => (b.won ? [[i, "var(--good-ink)"] as const] : []))), [bars]);
  const heights = useMemo(() => bars.map((b) => b.h), [bars]);
  const drawn = useMemo(() => <Line ref={row} stands bars={heights} to={up} slots={places} hues={hues} best={best} dot="var(--bar-wide)" height="100%" />, [heights, up, places, hues, best]);

  return (
    /* with only a few of them the line is no taller than it is wide, on a window that has room for more */
    <section data-look={look} className="log-top booth" data-dark="" data-few={n && n < FEW ? "" : undefined}>
      {shown === null ? (
        <div className="log-number"><Skeleton type="" lines={["1.8em"]} /></div>
      ) : (
        <button type="button" className="log-number" data-press="number" aria-label={picked ? `${picked.number}. Back to ${back}` : [number, caption?.is, far === null ? null : upSaid(far, caption?.since), rest].filter(Boolean).join(", ")} onClick={run}>
          <Roll text={shown} ms={told ? (past ? 60 : 90) : 260} />
          {picked && on !== now ? <span className="log-now text-link" aria-hidden="true">{back}</span> : far === null ? null : <span className="log-up" data-again={away.current ? "" : undefined}><b className="fig">+{far}</b><span className="cap">since {caption?.since ?? "day\u00a01"}</span></span>}
        </button>
      )}
      {/* two lines of it, whatever they say, so nothing under a thumb moves as it goes along */}
      <div className="log-said">
        {picked ? <><p className="cap">{picked.when}</p><More {...picked.more} /></> : !caption ? <Skeleton type="" lines={["62%", "44%"]} /> : <><p className="cap">{caption.is}</p>{caption.news ? <p className="log-news" data-tone={caption.gold ? "gold" : undefined}>{caption.news}</p> : rest ? <p className="cap">{rest}</p> : line ? null : <Skeleton type="" lines={["44%"]} />}</>}
      </div>
      {/* the scale stands behind the bars, and its figures beside them: neither is the line's own, so a thumb on the line has only the bars */}
      <div className="log-plot">
        {scale && n ? (
          <div className="log-scale" aria-hidden="true">
            {scale.lines.map((l) => <i key={l.v} style={{ "--at": c3(l.at) } as CSSProperties}><b>{l.v}</b></i>)}
            {scale.usual ? <i data-usual="" style={{ "--at": c3(scale.usual.at) } as CSSProperties}><b>{scale.usual.v}</b></i> : null}
          </div>
        ) : null}
        <div
          ref={track}
          className="log-line"
          style={{ "--places": places, "--n": n } as CSSProperties}
          data-no-swipe=""
          {...(n ? { role: "slider", tabIndex: 0, "aria-label": said, "aria-valuemin": 1, "aria-valuemax": n, "aria-valuenow": here + 1, "aria-valuetext": toldAloud(tell(here)), onPointerEnter, onPointerDown, onPointerMove, onPointerUp, onPointerCancel: onPointerUp, onPointerLeave, onKeyDown } : { "aria-hidden": true })}
        >
          {drawn}
        </div>
      </div>
      {/* both are there from the first frame, so nothing under them moves when the bars come: the two days are dots until they are read, and what a mark means is known before any of it is. On Daily what the dashes mean stands between the two days, in one row (app/look/log.css). */}
      <div className="log-foot">
        <div className="log-ends" aria-hidden="true">{ends && n ? <><span>{ends[0]}</span>{ends[1] ? <span>{ends[1]}</span> : null}</> : line ? null : <><Skeleton type="" lines={[40]} /><Skeleton type="" lines={[46]} /></>}</div>
        <p className="log-meant" aria-hidden={meant.length ? undefined : true}>
          {meant.map((m) => <span key={m.mark} data-mark={m.mark}>{m.says}{m.at === undefined ? null : <span className="sr-only">, {m.at}</span>}</span>)}
        </p>
      </div>
    </section>
  );
}
const NONE: readonly Bar[] = [];
const NOTHING_MEANT: readonly Meant[] = [];
const c3 = (n: number) => Math.round(n * 1000) / 1000;

/** What else there is to say of the one that is chosen: that it is their best, how a round of it went, that it is kept safe, or what opens it. */
const More = ({ says, tone, onPress }: Partial<NonNullable<Told["more"]>>) =>
  !says ? null : onPress ? <p><button type="button" className="text-link" onClick={onPress}>{says}</button></p> : <p className="log-news" data-tone={tone}>{says}</p>;
