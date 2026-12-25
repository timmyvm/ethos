/**
 * Where Demos looks. His two eyes turn to a thing each by itself, so a finger on his nose is
 * looked at by both, and his head goes a little after them. Everybody who gives him
 * something to look at does it here: a finger on him (poke.ts), one that is turning a record
 * while he watches (`follow`), a topic running past him (`DemosHandle.look`).
 *
 * It writes `data-see` and which way each eye is turned on his span; demos.css draws it.
 */

import { prefersReducedMotion } from "@/lib/prefs";
import type { Life } from "./life";
import { eyesOf, type DemosPose } from "./rig";

/** How far an eye turns to a thing that is `dx`, `dy` from the middle of it, all in his own units. On the eye itself it hardly does. */
export function turned(dx: number, dy: number): [number, number] {
  const far = Math.hypot(dx, dy);
  if (!far) return [0, 0];
  const much = Math.min(1, far / 46);
  return [(dx / far) * 11 * much, (dy / far) * 12 * much];
}

export interface Eyes {
  /** where they are on the page, measured once and not at every move */
  find(): void;
  /** both of them to a point on the screen */
  to(x: number, y: number): void;
  /** which of them a point is nearer to */
  nearer(x: number): "l" | "r";
}

export function eyesIn(node: HTMLElement, pose: () => DemosPose): Eyes {
  let at: DOMRect[] = [];
  let unit = 1;
  const middle = (b: DOMRect) => b.left + b.width / 2;
  return {
    find() {
      unit = node.getBoundingClientRect().width / 420 || 1;
      /* his own, or the pair he has on instead while the last thing is not over */
      at = ["l", "r"].flatMap((e) => [...node.querySelectorAll(`.d-${e}:is(.d-own, .d-other)`)].map((g) => g.getBoundingClientRect()).filter((b) => b.width).slice(0, 1));
    },
    to(x, y) {
      if (at.length < 2) return;
      const rest = eyesOf(pose()).look;
      const turn = at.map((b) => turned((x - middle(b)) / unit, (y - b.top - b.height / 2) / unit));
      turn.forEach(([dx, dy], i) => {
        node.style.setProperty(i ? "--rx" : "--lx", `${(dx - rest[0]).toFixed(1)}px`);
        node.style.setProperty(i ? "--ry" : "--ly", `${(dy - rest[1]).toFixed(1)}px`);
      });
      node.style.setProperty("--hx", `${((turn[0][0] + turn[1][0]) * 0.2).toFixed(1)}px`);
      node.style.setProperty("--hy", `${((turn[0][1] + turn[1][1]) * 0.2).toFixed(1)}px`);
    },
    nearer: (x) => (at.length < 2 || Math.abs(x - middle(at[0])) < Math.abs(x - middle(at[1])) ? "l" : "r"),
  };
}

/** Each of him on the page, and what he is doing: so that somebody who has only his span can ask. */
const here = new WeakMap<Element, () => { pose: DemosPose; talking: boolean; life: Life | null }>();
export const isHere = (node: Element, now: () => { pose: DemosPose; talking: boolean; life: Life | null }) => { here.set(node, now); };

export interface Follows {
  /** where it is on the screen, as often as it moves */
  to(x: number, y: number): void;
  /** it is going too fast for him: his eyes are screwed up and his ears go back, until it is not */
  wince(on: boolean): void;
  /** it has gone: his eyes go home, and he goes on with what he was doing */
  end(): void;
}

/** He watches something that is not on him: a record under somebody's finger. Nothing is heard or felt for it. A pose whose eyes are shut opens them. `node` is his span, `[data-demos]`. */
export function follow(node: HTMLElement): Follows {
  const now = () => here.get(node)?.();
  const eyes = eyesIn(node, () => now()?.pose ?? "neutral");
  const data = node.dataset;
  /* a finger that is on him already has his eyes, and he is given back to it */
  const mine = () => !("pressed" in data) && !("poke" in data);
  let seen = false;
  now()?.life?.hold();
  eyes.find();
  return {
    to(x, y) {
      if (!mine()) return;
      if (data.see === undefined) { data.see = "look"; seen = true; }
      eyes.to(x, y);
    },
    wince(on) {
      if (!seen || !mine() || prefersReducedMotion()) return;
      data.see = on ? "wince" : "look";
      if (now()?.talking) return;
      if (on) data.mouth = "flat";
      else delete data.mouth;
    },
    end() {
      if (seen && mine()) { if (data.see === "wince" && !now()?.talking) delete data.mouth; delete data.see; }
      seen = false;
      now()?.life?.go();
    },
  };
}
