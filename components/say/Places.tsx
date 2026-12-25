"use client";

import { useEffect, useLayoutEffect, useMemo, useRef, useState, type CSSProperties, type PointerEvent } from "react";
import { Line } from "@/components/press/Line";
import { haptic } from "@/lib/haptics";
import type { SwapView } from "@/lib/say";
import type { Place } from "@/lib/say-view";
import { curly } from "@/lib/typeset";

/** On a page that scrolls, a scroll that starts on the line must not light it (components/press/engine.ts). */
const SCROLL_WAIT_MS = 45;
/** How long the words of one that cannot be heard stand there once it is let go of: long enough to read. */
const READ_MS = 1700;
/** And of one that can: until its sound has begun, which holds them up from then on. */
const BEGINS_MS = 700;

/** They have stood up once this visit. */
let stood = false;

/**
 * The line of their phrases, a place each: a green bar for one they now say on their own, as
 * tall as the times they have, and a dot for one they do not say yet.
 *
 * A thumb on it has the line, and the page under it stays where it is. The words of the one
 * under it stand over it. Let go of a bar and they hear themselves say it, and the words stay
 * for as long as that lasts. Every one of them is a row further down with a key of its own, so
 * somebody who cannot see this is not told of it twice.
 */
export function Places<V extends SwapView>({ places, says, sounding, onPress }: {
  places: readonly Place<V>[];
  /** how many of them have stood up, over the line; the words of one that is pressed take its place */
  says: string;
  /** which of them is being heard, whoever asked for it */
  sounding: string | null;
  /** it was let go of on this one: true if there is something to hear */
  onPress: (v: V) => boolean;
}) {
  const n = places.length;
  const heights = useMemo(() => places.map((p) => p.h ?? 0), [places]);
  const stands = useMemo(() => places.filter((p) => p.h !== null).length, [places]);
  const [up, setUp] = useState(stood ? stands : 0);
  useEffect(() => {
    if (stood) return setUp(stands);
    /* a frame of the dots first, to be seen standing up from */
    let frame = requestAnimationFrame(() => { frame = requestAnimationFrame(() => { stood = true; setUp(stands); }); });
    return () => cancelAnimationFrame(frame);
  }, [stands]);

  /** the one under a thumb, or that has just been let go of */
  const [at, setAt] = useState<number | null>(null);
  const heard = sounding === null ? -1 : places.findIndex((p) => p.v.swap.key === sounding);
  const on = at ?? (heard < 0 ? null : heard);
  const row = useRef<HTMLDivElement>(null);
  const word = useRef<HTMLParagraphElement>(null);
  const held = useRef<{ id: number; x: number; wait: number } | null>(null);
  const rests = useRef(0);
  useEffect(() => () => { window.clearTimeout(rests.current); window.clearTimeout(held.current?.wait); }, []);

  /* Its words stand over it, and inside the page however long they are. */
  useLayoutEffect(() => {
    if (row.current) [...row.current.children].forEach((el, i) => el.toggleAttribute("data-this", i === on));
    const el = word.current, bar = on === null ? null : row.current?.children[on]?.getBoundingClientRect(), box = el?.offsetParent?.getBoundingClientRect();
    if (el && bar && box) el.style.left = `${Math.max(0, Math.min(box.width - el.offsetWidth, bar.left + bar.width / 2 - box.left - el.offsetWidth / 2))}px`;
  }, [on, up]);

  const place = (x: number) => {
    const first = row.current!.children[0].getBoundingClientRect(), last = row.current!.children[n - 1].getBoundingClientRect();
    return n < 2 ? 0 : Math.min(n - 1, Math.max(0, Math.round((x - first.left - first.width / 2) / Math.max(1, (last.left - first.left) / (n - 1)))));
  };
  const go = (x: number) => { const i = place(x); setAt((was) => { if (was !== i) haptic("detent"); return i; }); return i; };
  const rest = (ms: number) => { window.clearTimeout(rests.current); rests.current = window.setTimeout(() => setAt(null), ms); };

  const onPointerDown = (e: PointerEvent<HTMLDivElement>) => {
    if (!e.isPrimary || e.button !== 0) return;
    window.clearTimeout(rests.current);
    e.currentTarget.setPointerCapture?.(e.pointerId);
    const x = e.clientX;
    held.current = { id: e.pointerId, x, wait: 0 };
    if (e.pointerType === "touch" && document.documentElement.scrollHeight > window.innerHeight + 1) held.current.wait = window.setTimeout(() => { if (held.current) { held.current.wait = 0; go(held.current.x); } }, SCROLL_WAIT_MS);
    else go(x);
  };
  const over = (e: PointerEvent) => e.pointerType === "mouse" && !held.current;
  const onPointerMove = (e: PointerEvent<HTMLDivElement>) => {
    /* a mouse only has to be over one */
    if (over(e)) { window.clearTimeout(rests.current); return setAt(place(e.clientX)); }
    const h = held.current;
    if (!h || h.id !== e.pointerId) return;
    h.x = e.clientX;
    if (!h.wait) go(e.clientX);
  };
  const onPointerUp = (e: PointerEvent<HTMLDivElement>) => {
    const h = held.current;
    if (!h || h.id !== e.pointerId) return;
    window.clearTimeout(h.wait);
    held.current = null;
    /* the page was being scrolled after all */
    if (e.type === "pointercancel") return setAt(null);
    const sounds = onPress(places[go(e.clientX)].v);
    if (e.pointerType !== "mouse") rest(sounds ? BEGINS_MS : READ_MS);
  };

  const line = useMemo(() => <Line ref={row} stands bars={heights} to={up} slots={n} tone="var(--good-ink)" dot="var(--place)" height="100%" />, [heights, up, n]);
  return (
    <div className="say-line" data-on={on === null ? undefined : ""} aria-hidden="true">
      <p className="say-line-says">{says}</p>
      <p ref={word} key={on ?? "none"} className="say-line-word">{on === null ? null : curly(places[on].v.swap.better)}</p>
      <div className="say-line-bars" data-no-swipe="" style={{ "--places": n } as CSSProperties} onPointerDown={onPointerDown} onPointerMove={onPointerMove} onPointerUp={onPointerUp} onPointerCancel={onPointerUp} onPointerLeave={(e) => { if (over(e)) setAt(null); }}>{line}</div>
    </div>
  );
}
