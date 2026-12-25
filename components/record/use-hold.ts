"use client";

import { useCallback, useEffect, useRef, useState, type PointerEvent } from "react";
import type { DemosHandle } from "@/components/demos/Demos";
import { haptic } from "@/lib/haptics";
import { R } from "@/lib/record";
import type { useTurn } from "./use-turn";

/** Longer than anybody presses a key they mean to press. */
const HOLD_MS = 400;
/** A fingertip is this many px wider than a groove, whatever size the record is. It has also just come up under it, by its lip. */
const REACH_PX = 14;
/** It stays on the ring it is on until another is nearer by this, on the record's own grid of 400: a hand is never quite still. */
const STICKS = 0.7;

/**
 * A finger that rests on a ring is asking whose it is. The record comes up under it, so that it can
 * be seen that letting go will start nothing, and which ring it is on is handed back: sliding goes
 * from one to the next, with a tick for each. Lifted, the record is a key again and nothing was
 * pressed. Where there is no groove under the finger it is a slow press, and stays one.
 *
 *   const turn = useTurn(…), { held, bind } = useHold(places, turn, he);
 */
export function useHold(places: readonly { r: number; wide: number }[] | null, turn: ReturnType<typeof useTurn>, he?: { current: DemosHandle | null }) {
  const [held, setHeld] = useState<{ ring: number; /** how the record lies, for what is drawn over it */ lies: string } | null>(null);
  const at = useRef({ id: -1, x: 0, y: 0, timer: 0, ring: -1, on: null as HTMLElement | null });

  const near = (x: number, y: number): number => {
    const { on, ring } = at.current;
    /* what it lies in, and not the record: that is down under the finger until it is known what the finger wants */
    const box = (on?.parentElement ?? on)?.getBoundingClientRect();
    if (!box || !places) return -1;
    const u = box.width / 400, from = Math.hypot(x - box.left - box.width / 2, y - box.top - box.width / 2) / u;
    /* the label says what pressing it does, and is only ever pressed */
    if (from < R.label + 4) return -1;
    const off = (i: number) => Math.max(0, Math.abs(from - places[i].r) - places[i].wide / 2);
    let best = -1, miss = REACH_PX / u;
    for (let i = 0; i < places.length; i++) if (off(i) < miss) { miss = off(i); best = i; }
    return ring >= 0 && best >= 0 && off(ring) - miss < STICKS ? ring : best;
  };
  const read = () => {
    const a = at.current;
    if (!a.on || a.on.hasAttribute("data-turning")) return;
    const ring = near(a.x, a.y);
    if (ring < 0) return;
    a.ring = ring;
    turn.give();
    a.on.setPointerCapture?.(a.id);
    he?.current?.look(a.x, a.y);
    haptic("detent");
    setHeld({ ring, lies: a.on.querySelector<HTMLElement>(".rc-spin")?.style.transform ?? "" });
  };
  const off = useCallback(() => {
    const a = at.current;
    window.clearTimeout(a.timer);
    a.id = -1;
    if (a.ring < 0) return;
    a.ring = -1;
    he?.current?.look(null);
    setHeld(null);
  }, [he]);
  useEffect(() => off, [off]);

  const onPointerDown = (e: PointerEvent<HTMLElement>) => {
    turn.bind.onPointerDown(e);
    if (!places?.length || !e.isPrimary || e.button !== 0) return;
    off();
    Object.assign(at.current, { id: e.pointerId, x: e.clientX, y: e.clientY, on: e.currentTarget, timer: window.setTimeout(read, HOLD_MS) });
  };
  const onPointerMove = (e: PointerEvent<HTMLElement>) => {
    const a = at.current;
    if (e.pointerId === a.id) { a.x = e.clientX; a.y = e.clientY; }
    if (e.pointerId !== a.id || a.ring < 0) return turn.bind.onPointerMove(e);
    if (!e.buttons) return off();
    he?.current?.look(a.x, a.y);
    const ring = near(a.x, a.y);
    if (ring < 0 || ring === a.ring) return;
    a.ring = ring;
    haptic("detent");
    setHeld((was) => was && { ...was, ring });
  };
  const onPointerUp = (e: PointerEvent<HTMLElement>) => {
    if (e.pointerId === at.current.id) off();
    turn.bind.onPointerUp(e);
  };
  return { held, bind: { onPointerDown, onPointerMove, onPointerUp, onPointerCancel: onPointerUp } };
}
