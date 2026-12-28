/**
 * Demos, pressed. Everybody presses the face first, so he knows you are there: he goes
 * down on the frame the finger lands with his eyes on it, stays down and goes on looking
 * for as long as it is there, and comes up past himself with one of his own blips. Do it
 * again and an ear flicks; a third time and he laughs; five times in three seconds and he
 * has had enough of it for a moment. Asleep, he opens one eye. With his counter out he has
 * been found counting, and puts a paw over it.
 *
 *  - It is inside `Demos`, on by itself wherever he is alive, and nobody writes another.
 *    `quiet` turns it off. In a coin, on a badge or in a list he is a picture.
 *  - Inside a key, a link or a card the press is the key's: he has no part in it. On top of
 *    a key (components/demos/OnKey.tsx) he answers, and the key stays up.
 *  - While a mic is open, or a recording sounds, he only looks: nothing is felt or heard.
 *  - He is not a stop for the keyboard and no name of his changes: there is nothing here
 *    that somebody who cannot see it misses.
 *  - Nothing is made ready for it. The first press makes this, and until there is one a page
 *    pays for it with one line a finger can land on (`d-hit`, rig.ts).
 *
 * This writes four things on his span, and demos.css does the moving: `data-pressed`, he is
 * under a finger; `data-poke`, what he does as he comes up; `data-see`, what his eyes do;
 * and which way each eye is turned.
 */

import { loadKit } from "@/components/SoundUnlock";
import { takePlaying } from "@/lib/audio-session";
import { pressFelt } from "@/lib/haptics";
import { prefersReducedMotion } from "@/lib/prefs";
import { eyesIn } from "./eyes";
import type { Life } from "./life";
import { eyesOf, type DemosPose } from "./rig";

export { follow, turned } from "./eyes";

/** What he is standing in when the press is not his. */
const THEIRS = "a,button,label,summary,[role='button'],[role='tab'],[role='radio'],[role='checkbox'],[role='switch'],[data-press]";
/** A quick tap is over before anybody has seen it, so he stays down for as long as a key does. */
const MIN_DOWN_MS = 90;
/** In something that scrolls, a scroll that starts on him must not press him. */
const SCROLL_WAIT_MS = 45;
/** Further than this and it is a finger going past, and not one pressing. */
const PAST_PX = 24;
/** After this long without one, the next press is a first again. */
const FORGETS_MS = 4000;
const ENOUGH = { presses: 5, ms: 3000 } as const;

export type Does = "up" | "ear" | "laugh" | "cross" | "caught";
/** How long each takes, from the finger's leaving. */
export const POKE_MS = { up: 320, ear: 560, laugh: 600, cross: 900, peep: 900, caught: 1250 } as const;

/** The presses he remembers: how many, when the first was and when the last. */
export interface Presses { n: number; first: number; last: number }
export const NOBODY: Presses = { n: 0, first: 0, last: -Infinity };

/** What this press is met with. After the fifth it begins again. */
export function met(was: Presses, now: number): { presses: Presses; does: Does } {
  const again = now - was.last < FORGETS_MS && was.n < ENOUGH.presses;
  let presses: Presses = again ? { n: was.n + 1, first: was.first, last: now } : { n: 1, first: now, last: now };
  if (presses.n === ENOUGH.presses && now - presses.first >= ENOUGH.ms) presses = { n: 1, first: now, last: now };
  return { presses, does: presses.n === 2 ? "ear" : presses.n === 3 ? "laugh" : presses.n === ENOUGH.presses ? "cross" : "up" };
}

/* His voice (lib/intro-sound.ts `TALK`), sixty milliseconds of it. The numbers are held to his by lib/demos-poke.test.ts: importing them would put the whole sound kit in every page he is on. */
export const BLIP = { freq: 600, endFreq: 470, peak: 0.045, attackS: 0.004 } as const;
const note = (k: number, at = 0, ms = 60) => ({ type: "sine" as const, freq: BLIP.freq * k, endFreq: BLIP.endFreq * k, peak: BLIP.peak, attackS: BLIP.attackS, decayS: ms / 1000 - BLIP.attackS, at });
const THIRD = 2 ** (4 / 12);
/** What each is heard as: his blip, a third higher, laughing, and low. */
export const HEARD = {
  up: [note(1)],
  ear: [note(THIRD)],
  laugh: [note(THIRD * 1.12, 0, 46), note(THIRD * 1.3, 0.105, 46), note(THIRD * 1.12, 0.21, 46)],
  cross: [note(0.56, 0, 90)],
  caught: [note(THIRD, 0, 50), note(0.75, 0.12, 80)],
} as const;

function blip(does: Does): void {
  void loadKit().then((kit) => {
    /* the first tap of a visit is still waking the sound as he comes up, so it is given a moment, and after that it is too late to be his */
    const say = (tries: number) => {
      if (kit.soundContext()?.state === "running" || tries === 0) kit.playBlips(HEARD[does]);
      else window.setTimeout(say, 40, tries - 1);
    };
    say(4);
  }, () => {});
}

const scrolls = (k: Element) => {
  for (let x = k.parentElement; x; x = x.parentElement) if (x.scrollHeight - x.clientHeight > 1 && (x === document.scrollingElement || /auto|scroll/.test(getComputedStyle(x).overflowY))) return true;
  return false;
};

export interface Poked { press(e: PointerEvent): void; end(): void }

/** `now`: what he has on, and whether he is in the middle of saying something. */
export function poked(node: HTMLElement, now: () => { pose: DemosPose; talking: boolean; life: Life | null }): Poked {
  let presses = NOBODY;
  let timer = 0;
  let wait = 0;
  let downAt = 0;
  let from = { x: 0, y: 0 };
  let going = false;
  let past = false;
  /** he only looks */
  let still = false;
  const eyes = eyesIn(node, () => now().pose);
  const data = node.dataset;

  const later = (fn: () => void, ms: number) => { window.clearTimeout(timer); timer = window.setTimeout(fn, ms); };
  const asleep = () => now().pose === "asleep" || now().pose === "snoozing";
  const say = (mouth?: "open" | "o" | "flat") => {
    if (now().talking) return;
    if (mouth) data.mouth = mouth;
    else delete data.mouth;
  };

  const over = () => {
    for (const k of ["poke", "see", "peep", "pressed"]) delete data[k];
    say();
    now().life?.go();
  };

  const down = () => {
    window.clearTimeout(timer);
    downAt = performance.now();
    still = !!document.querySelector("[data-live]") || takePlaying();
    now().life?.hold();
    const { shut } = eyesOf(now().pose);
    eyes.find();
    eyes.to(from.x, from.y);
    /* asleep, or listening to somebody: one eye, the one the finger is nearer to */
    const peeps = shut && (still || asleep());
    if (data.poke !== "cross") {
      delete data.poke;
      data.see = peeps ? "peep" : "look";
      if (peeps) data.peep = eyes.nearer(from.x);
      if (!still && !peeps) say("o");
    }
    if (still) return;
    if (!prefersReducedMotion()) data.pressed = "";
    pressFelt("tap");
  };

  const up = (quietly: boolean) => {
    const held = performance.now() - downAt;
    if (held < MIN_DOWN_MS) return later(() => up(quietly), MIN_DOWN_MS - held);
    const calm = prefersReducedMotion();
    const rises = "pressed" in data;
    delete data.pressed;
    if (data.poke === "cross") return later(over, POKE_MS.cross);
    if (rises) data.poke = "up";
    if (data.see === "peep") return later(over, Math.max(POKE_MS.peep - held, POKE_MS.up));
    say();
    if (still || quietly) return later(over, POKE_MS.up);
    const { presses: next, does: asks } = met(presses, performance.now());
    presses = next;
    const does: Does = asks === "up" && now().pose === "count" ? "caught" : asks;
    if (does === "caught") { data.see = does; say("flat"); }
    if (does === "laugh" || does === "cross") { data.see = does; say(does === "laugh" ? "open" : "flat"); }
    if (does === "cross") {
      const { left, width } = node.getBoundingClientRect();
      node.style.setProperty("--lean", from.x < left + width / 2 ? "7deg" : "-7deg");
    }
    if (does === "ear") data.peep = eyes.nearer(from.x);
    if (!calm) data.poke = does;
    blip(does);
    later(over, POKE_MS[does]);
  };

  const move = (e: PointerEvent) => {
    if (!e.isPrimary) return;
    if (!past && Math.hypot(e.clientX - from.x, e.clientY - from.y) > PAST_PX) {
      past = true;
      if (wait) { window.clearTimeout(wait); wait = 0; return leave(); }
      delete data.pressed;
      if (data.poke !== "cross" && !prefersReducedMotion() && !still) data.poke = "up";
      say();
    }
    if (!wait) eyes.to(e.clientX, e.clientY);
  };
  const lift = (e: PointerEvent) => {
    if (!e.isPrimary) return;
    /* lifted before the wait was over: a tap, so he still goes down and comes up */
    if (wait) { window.clearTimeout(wait); wait = 0; down(); }
    leave();
    up(past);
  };
  const cancel = () => {
    const waited = wait;
    window.clearTimeout(wait);
    wait = 0;
    leave();
    if (!waited) up(true);
  };
  const how = { passive: true } as const;
  function leave() {
    going = false;
    window.removeEventListener("pointermove", move);
    window.removeEventListener("pointerup", lift);
    window.removeEventListener("pointercancel", cancel);
    window.removeEventListener("blur", cancel);
  }

  return {
    press(e) {
      if (!e.isPrimary || e.button !== 0 || going || node.closest(THEIRS)) return;
      going = true;
      past = false;
      from = { x: e.clientX, y: e.clientY };
      window.addEventListener("pointermove", move, how);
      window.addEventListener("pointerup", lift, how);
      window.addEventListener("pointercancel", cancel, how);
      window.addEventListener("blur", cancel);
      if (e.pointerType === "touch" && scrolls(node)) wait = window.setTimeout(() => { wait = 0; down(); }, SCROLL_WAIT_MS);
      else down();
    },
    end() {
      window.clearTimeout(timer);
      window.clearTimeout(wait);
      leave();
    },
  };
}
