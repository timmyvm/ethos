"use client";

/**
 * How things get about on the one screen a round is played on (Floor.tsx). There is one of
 * him, one line and one claim on it from beginning to end, and between two moments each of
 * them goes from where it was to where it is. React asks for the place in the moment before
 * it touches the page, so one that is still on its way goes on from where it had got to.
 */

import { Component, createRef, type CSSProperties, type ReactNode } from "react";
import { boxOf, type Box } from "@/components/press/carry";
import { still } from "@/components/press/still";

const ride = (duration = 400): KeyframeAnimationOptions => ({ duration, easing: getComputedStyle(document.documentElement).getPropertyValue("--move").trim() || "ease-out" });

/** From there to here, on the one spring. */
export function glide(el: HTMLElement, from: Box): void {
  const to = boxOf(el);
  if (!to.width || !to.height) return;
  el.animate([{ transformOrigin: "0 0", transform: `translate(${from.left - to.left}px, ${from.top - to.top}px) scale(${from.width / to.width}, ${from.height / to.height})` }, { transformOrigin: "0 0", transform: "none" }], ride());
}

/** He walks. He is not dragged (components/press/carry.ts). */
const STEP: Keyframe[] = [{ transform: "none" }, { transform: "scale(1.04, 0.95)", offset: 0.1 }, { transform: "translateY(-7%) scale(0.98, 1.03)", offset: 0.4 }, { transform: "scale(1.05, 0.94)", offset: 0.76 }, { transform: "none" }];
const bodyOf = (el: HTMLElement) => el.firstElementChild as HTMLElement | null;
export function walk(el: HTMLElement, from: Box): void {
  glide(el, from);
  bodyOf(el)?.animate(STEP, { duration: 400, easing: "ease-in-out" });
}

/** All of him, and what is left of him once he is behind the two keys (`.hq-him[data-at="lean"]` in app/globals.css has the second as well). */
const seen = (down: number) => `polygon(-20% -20%, 120% -20%, 120% ${down}%, 58% ${down}%, 58% 120%, 41% 120%, 41% ${down}%, -20% ${down}%)`;
/** Back behind them: he is whole until he is nearly there. */
export function lean(el: HTMLElement, from: Box): void {
  walk(el, from);
  el.animate([{ clipPath: seen(120) }, { clipPath: seen(120), offset: 0.62 }, { clipPath: seen(76.5) }], { duration: 400 });
}

/** From the press to both his feet on the other key: a look and a crouch, and then he is in the air. */
export const HOP_MS = 420;
const CROUCH = 0.24;
/** where his feet are in the box he is drawn in (components/demos/rig.ts) */
const FEET = { x: 208 / 420, y: 430 / 450 };
/** He goes over the edge of the keys and comes down on one of them, and the key goes down with him. */
export function hop(el: HTMLElement, from: Box): void {
  const to = boxOf(el);
  if (!to.width) return;
  const at = (b: Box) => ({ x: b.left + b.width * FEET.x, y: b.top + b.height * FEET.y });
  const [a, b, k] = [at(from), at(to), from.width / to.width];
  const up = Math.max(28, to.height * 0.24);
  const N = 20;
  const path = Array.from({ length: N + 1 }, (_, i): Keyframe => {
    const t = i / N, p = Math.max(0, (t - CROUCH) / (1 - CROUCH));
    /* he gets to his size on the way up, and is that size as he comes down */
    const s = k + (1 - k) * Math.min(1, p * 1.5);
    return { offset: t, transform: `translate(${a.x + (b.x - a.x) * p - b.x}px, ${a.y + (b.y - a.y) * p - up * 4 * p * (1 - p) - b.y}px) scale(${s})` };
  });
  el.style.transformOrigin = `${FEET.x * 100}% ${FEET.y * 100}%`;
  el.animate(path, { duration: HOP_MS });
  /* he crouches behind them, so what they hide of him stays hidden until he is in the air */
  el.animate([{ clipPath: seen(76.5) }, { clipPath: seen(76.5), offset: CROUCH }, { clipPath: seen(120), offset: CROUCH + 0.12 }, { clipPath: seen(120) }], { duration: HOP_MS });
  const lands = 200;
  const ms = (t: number) => t / (HOP_MS + lands);
  bodyOf(el)?.animate([
    { transform: "none", offset: 0 },
    { transform: "scale(1.05, 0.91)", offset: ms(HOP_MS * CROUCH * 0.8) },
    { transform: "scale(0.95, 1.06)", offset: ms(HOP_MS * 0.5) },
    { transform: "scale(0.98, 1.03)", offset: ms(HOP_MS - 16) },
    { transform: "scale(1.12, 0.85)", offset: ms(HOP_MS + 50) },
    { transform: "scale(0.97, 1.04)", offset: ms(HOP_MS + 125) },
    { transform: "none", offset: 1 },
  ], { duration: HOP_MS + lands });
}

/** Something he said, going: it is let go of where it stands while everything round it is already on its way (the cleanup of a ref, so it is still on the page). */
export function letGo(el: HTMLElement): void {
  if (still()) return;
  const at = boxOf(el), copy = el.cloneNode(true) as HTMLElement;
  if (!at.width) return;
  copy.inert = true;
  copy.setAttribute("aria-hidden", "true");
  Object.assign(copy.style, { position: "fixed", zIndex: "3", left: `${at.left}px`, top: `${at.top}px`, right: "auto", bottom: "auto", width: `${at.width}px`, animation: "none" });
  for (const word of copy.querySelectorAll<HTMLElement>(".word")) word.style.animation = "none";
  document.body.append(copy);
  copy.animate([{ opacity: 1 }, { opacity: 0, transform: "scale(0.9)" }], { duration: 120, easing: "ease-in", fill: "forwards" }).finished.then(() => copy.remove(), () => copy.remove());
}

interface GoesProps {
  /** which place it is in: when this changes it goes there */
  at: string;
  /** how, and `was` is where it was */
  how?: (el: HTMLElement, from: Box, was: string) => void;
  className?: string;
  style?: CSSProperties;
  children?: ReactNode;
}
/** Something that is in more than one place, one after the other. */
export class Goes extends Component<GoesProps> {
  private el = createRef<HTMLDivElement>();
  getSnapshotBeforeUpdate(was: GoesProps): Box | null {
    return was.at !== this.props.at && this.el.current ? boxOf(this.el.current) : null;
  }
  componentDidUpdate(was: GoesProps, _: unknown, from: Box | null): void {
    const el = this.el.current;
    if (!el || !from) return;
    for (const a of [...el.getAnimations(), ...(bodyOf(el)?.getAnimations() ?? [])]) a.cancel();
    if (!still() && from.width) (this.props.how ?? glide)(el, from, was.at);
  }
  render() {
    const { at, className, style, children } = this.props;
    return <div ref={this.el} className={className} data-at={at} style={style}>{children}</div>;
  }
}

/** What is said at the top of the screen. When it changes, what was said goes as the next thing comes: words that are there one frame and gone the next look like a fault. */
export class Fades extends Component<{ /** which of them it is */ at: string; children: ReactNode }> {
  private el = createRef<HTMLDivElement>();
  private gone = createRef<HTMLDivElement>();
  getSnapshotBeforeUpdate(was: { at: string }): HTMLElement | null {
    if (was.at === this.props.at || !this.el.current || still()) return null;
    const copy = this.el.current.cloneNode(true) as HTMLElement;
    for (const e of copy.querySelectorAll("[id]")) e.removeAttribute("id");
    return copy;
  }
  componentDidUpdate(_: unknown, __: unknown, copy: HTMLElement | null): void {
    if (!copy) return;
    this.gone.current?.replaceChildren(copy);
    /* long after it is out of sight: what comes next waits for as long as this is here (`.hq-was` in app/globals.css) */
    window.setTimeout(() => copy.remove(), 600);
  }
  render() { return <div className="hq-says-top"><div ref={this.el} className="hq-is">{this.props.children}</div><div ref={this.gone} className="hq-was" aria-hidden="true" inert /></div>; }
}

const ease = (x1: number, y1: number, x2: number, y2: number) => (t: number) => {
  /* the curve of a cubic-bezier, near enough for a word on its way */
  let [lo, hi] = [0, 1];
  const at = (a: number, b: number, u: number) => 3 * a * u * (1 - u) ** 2 + 3 * b * u * u * (1 - u) + u ** 3;
  for (let i = 0; i < 14; i++) { const m = (lo + hi) / 2; if (at(x1, x2, m) < t) lo = m; else hi = m; }
  return at(y1, y2, lo);
};
const goesLate = ease(0.5, 0, 0.18, 1);
const SETS_MS = 380;
/**
 * One word from where it was to where it is. It is its new size long before it is there, or on
 * the way to being bigger it is there before it grows: words that shrink and move together run
 * over each other in the middle.
 */
function set(el: HTMLElement, from: Box, to: Box): void {
  if (!from.width || !to.width) return;
  const k = from.height / to.height, shrinks = k > 1;
  const N = 14;
  el.animate(Array.from({ length: N + 1 }, (_, i): Keyframe => {
    const t = i / N, soon = Math.min(1, t / 0.45);
    const size = shrinks ? 1 - (1 - soon) ** 3 : goesLate(Math.max(0, (t - 0.35) / 0.65));
    const go = shrinks ? goesLate(t) : 1 - (1 - Math.min(1, t / 0.7)) ** 3;
    return { offset: t, transformOrigin: "0 0", transform: `translate(${(from.left - to.left) * (1 - go)}px, ${(from.top - to.top) * (1 - go)}px) scale(${k + (1 - k) * size})` };
  }), { duration: SETS_MS });
}
/** The same words set another way (big, and then as a line over the mic): each of them (`Words`) goes to where it is now. */
export class Resets extends Component<{ /** how they are set, and which they are */ at: string; className?: string; children: ReactNode }> {
  private el = createRef<HTMLDivElement>();
  private words = () => [...(this.el.current?.querySelectorAll<HTMLElement>("[data-word]") ?? [])];
  getSnapshotBeforeUpdate(was: { at: string }): Box[] | null {
    return was.at !== this.props.at ? this.words().map(boxOf) : null;
  }
  componentDidUpdate(_: unknown, __: unknown, from: Box[] | null): void {
    const now = this.words();
    if (!from?.length || from.length !== now.length || still()) return;
    const to = now.map(boxOf);
    now.forEach((el, i) => set(el, from[i], to[i]));
  }
  render() { return <div ref={this.el} className={this.props.className}>{this.props.children}</div>; }
}
/** Words that can be taken one at a time (`Resets`). A screen reader is given the line itself, whole. */
export const Words = ({ children }: { children: string }) => <>{children.split(" ").map((w, i) => <span key={i}>{i ? " " : ""}<span className="hq-word" data-word="">{w}</span></span>)}</>;
