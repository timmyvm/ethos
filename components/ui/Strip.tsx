"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useCallback, useEffect, useLayoutEffect, useRef, useState, type MouseEvent, type PointerEvent, type ReactNode, type Ref } from "react";
import { Key, KeyLink } from "@/components/press/Key";
import { Chevron } from "@/components/press/icons";
import { useSecondTap } from "@/components/press/second-tap";
import { still } from "@/components/press/still";
import { haptic } from "@/lib/haptics";
import { DURATION } from "@/lib/motion";
import { joinLine } from "@/lib/strip-line";

/** How long one that goes by itself is up: long enough to read twice. */
export const STRIP_MS = 6000;
/** And what is left of that when a finger or a keyboard lets go of it. */
const LET_GO_MS = 2500;
/** News waits for the page to settle, and then for somewhere to be said. */
const SOON_MS = 400;
const AGAIN_MS = 800;
/** One that takes the place of another within this comes with its words only: the strip is up already. */
const TOOK_MS = 120;
/** Pulled this far down, or let go of on its way down at this speed (px a ms), it goes back behind the tabs. */
const PULL = 22;
const FLICK = 0.45;

/** About as tall as one gets. */
const TALL = 72;
/** A key as wide as the page standing where the strip would lie is what the page is there for (the Shop's, or "Try again" where nothing loaded): news does not lie over it. */
const onKey = () => {
  const at = document.querySelector(".toast-dock[data-strip]")?.getBoundingClientRect();
  return !!at && [...document.querySelectorAll("main .key")].some((key) => { const k = key.getBoundingClientRect(); return k.width > at.width / 2 && k.bottom > at.bottom - TALL && k.top < at.bottom; });
};
/** Over the tabs, and never over an open microphone, a sheet or the key of the page. */
const hasRoom = () => !!document.querySelector("nav.tabs") && !document.querySelector("[data-live], [role='dialog']") && !onKey();

/** Whether it is this one's turn: its place in the line is kept from page to page, for as long as there is room for it. */
function useTurn(now: boolean, over: boolean): boolean {
  const path = usePathname();
  const [mine, setMine] = useState(false);
  const look = useRef(() => {});
  useEffect(() => {
    if (over) return;
    let leave: (() => void) | null = null;
    let id = 0;
    const from = (wait: number) => {
      window.clearTimeout(id);
      id = window.setTimeout(() => {
        if (leave) { if (!document.querySelector("nav.tabs")) { leave(); leave = null; setMine(false); from(AGAIN_MS); } return; }
        if (hasRoom()) leave = joinLine(setMine);
        else from(AGAIN_MS);
      }, wait);
    };
    if (now) leave = joinLine(setMine, true);
    else { from(SOON_MS); look.current = () => from(leave ? 0 : SOON_MS); }
    return () => { window.clearTimeout(id); leave?.(); setMine(false); look.current = () => {}; };
  }, [now, over]);
  /* another page, which may have no tabs for it to come out from behind */
  useEffect(() => look.current(), [path]);
  return mine;
}

/** When the last one went without leaving: another has taken its place. */
let wentAt = -Infinity;

/**
 * The strip that comes out from behind the tabs. Everything that has happened without
 * somebody is said on it, and everything they have just done that can be taken back, one
 * at a time (lib/strip-line.ts). It moves nothing on the page and takes no focus.
 *
 * It goes by itself, or it `stays` for as long as it is on the page. Either way it can be
 * pulled down behind the tabs with a finger, which is where it came from.
 *
 * Where it is about something that can be opened, all of it is what is pressed. Where
 * there is something to do about it, that is a key at its end. Never both.
 */
export function Strip({ title, line, number, picture, href, act, stays = false, now = false, alert = false, done = false, look, onUp, onGone }: {
  title?: ReactNode;
  /** one line of small words under it */
  line?: ReactNode;
  /** a number that landed: the biggest thing on it */
  number?: ReactNode;
  /** what it is about, 36 across, at the front */
  picture?: ReactNode;
  href?: string;
  act?: { says: ReactNode; onPress?: () => void; href?: string };
  /** until it is pressed, pulled away, or they leave the page */
  stays?: boolean;
  /** it answers a press they have just made, so it does not wait in line */
  now?: boolean;
  /** something they were told has turned out not to be so */
  alert?: boolean;
  /** what it says is no longer so, or the page says it by now: it goes back behind the tabs */
  done?: boolean;
  /** which of them this is, for a camera */
  look: string;
  onUp?: () => void;
  /** it has gone, by itself or because they pulled it away */
  onGone?: () => void;
}) {
  const [leaving, setLeaving] = useState(false);
  const [away, setAway] = useState(false);
  const mine = useTurn(now, away);
  const [held, setHeld] = useState(false);
  const it = useRef<HTMLElement | null>(null);
  const once = useRef(false);
  const left = useRef(false);
  const told = useRef({ onUp, onGone });
  useEffect(() => { told.current = { onUp, onGone }; });
  const second = useSecondTap(mine);

  useLayoutEffect(() => {
    if (!mine) return;
    if (performance.now() - wentAt < TOOK_MS) it.current?.setAttribute("data-took", "");
    told.current.onUp?.();
    return () => { wentAt = left.current ? -Infinity : performance.now(); };
  }, [mine]);

  const leave = useCallback(() => { left.current = true; setLeaving(true); }, []);
  useEffect(() => { if (done) leave(); }, [done, leave]);
  useEffect(() => {
    if (!leaving) return;
    const id = window.setTimeout(() => { setAway(true); told.current.onGone?.(); }, still() ? 0 : DURATION.base);
    return () => window.clearTimeout(id);
  }, [leaving]);
  useEffect(() => {
    if (!mine || stays || held || leaving) return;
    const id = window.setTimeout(leave, once.current ? LET_GO_MS : STRIP_MS);
    return () => window.clearTimeout(id);
  }, [mine, stays, held, leaving, leave]);

  /* a finger has it: it follows down, never up, and what was under the finger is not pressed */
  const drag = useRef<{ y: number; at: number; by: number; v: number; id: number } | null>(null);
  const pulled = useRef(false);
  const hold = () => { once.current = true; setHeld(true); };
  const onPointerDown = (e: PointerEvent<HTMLElement>) => {
    pulled.current = false;
    if (!e.isPrimary || e.button !== 0) return;
    hold();
    drag.current = { y: e.clientY, at: e.timeStamp, by: 0, v: 0, id: e.pointerId };
  };
  const onPointerMove = (e: PointerEvent<HTMLElement>) => {
    const d = drag.current, el = it.current;
    if (!d || !el || e.pointerId !== d.id) return;
    const by = Math.max(0, e.clientY - d.y);
    d.v = (by - d.by) / Math.max(1, e.timeStamp - d.at);
    d.by = by;
    d.at = e.timeStamp;
    if (by > 6 && !pulled.current) { pulled.current = true; try { el.setPointerCapture(d.id); } catch {} }
    if (pulled.current) { el.style.transition = "none"; el.style.transform = `translateY(${by}px)`; }
  };
  const letGo = () => {
    const d = drag.current, el = it.current;
    drag.current = null;
    setHeld(false);
    if (!d || !el || !pulled.current) return;
    if (d.by > PULL || d.v > FLICK) { haptic("detent"); return leave(); }
    el.style.transition = "";
    el.style.transform = "";
  };

  const onClickCapture = (e: MouseEvent) => { if (pulled.current || second(e)) { e.preventDefault(); e.stopPropagation(); } };
  const inside = (
    <>
      {picture ? <span className="toast-pic" aria-hidden="true">{picture}</span> : null}
      {number !== undefined ? <b className="toast-number">{number}</b> : null}
      <span className="toast-text">{title}{line ? <small>{line}</small> : null}</span>
      {href ? <Chevron /> : null}
      {act?.href ? <KeyLink tone="plain" size="s" href={act.href}>{act.says}</KeyLink> : act ? <Key tone="plain" size="s" onClick={act.onPress}>{act.says}</Key> : null}
    </>
  );
  const shared = {
    className: "toast",
    "data-leaving": leaving || undefined,
    "data-stays": stays || undefined,
    onPointerDown,
    onPointerMove,
    onPointerUp: letGo,
    onPointerCancel: letGo,
    onPointerEnter: (e: PointerEvent) => { if (e.pointerType === "mouse") hold(); },
    onPointerLeave: (e: PointerEvent) => { if (e.pointerType === "mouse" && !drag.current) setHeld(false); },
    onFocus: hold,
    onBlur: () => setHeld(false),
    onClickCapture,
  } as const;
  /* The place it is said in is on the page before the words are, or a screen reader would not say them. */
  return (
    <div className="toast-dock" role={alert ? "alert" : "status"} data-strip={look}>
      {!mine ? null : href ? <Link ref={it as Ref<HTMLAnchorElement>} href={href} prefetch={false} draggable={false} data-press="row" {...shared}>{inside}</Link> : <div ref={it as Ref<HTMLDivElement>} {...shared}>{inside}</div>}
    </div>
  );
}
