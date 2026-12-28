/**
 * What Demos does when nobody has asked him anything.
 *
 * He breathes and his tail swings for as long as somebody can see him, and
 * both are whole drawings the phone moves without painting him again. All the
 * rest is one small thing at a time with a rest after it: a blink, two, a
 * glance, an ear. The rests are drawn afresh, so he has no beat and never
 * pulls the eye.
 *
 * He stops altogether when there is nobody to see him: off the screen, in a
 * tab that is hidden, under a sheet (lib/overlay-layers.ts), and where somebody
 * has asked for less motion. Under Lite graphics (lib/graphics.ts) he holds still:
 * he waves when he arrives and he talks, and nothing goes on by itself.
 */

import { underLayer, onLayers } from "@/lib/overlay-layers";
import type { DemosPose } from "./rig";

/** Each thing he does by himself, and how long it takes (demos.css plays it). */
export const ACTS = { blink: 160, twice: 320, slow: 360, ear: 560, glance: 1300, wave: 1550, hop: 1400 } as const;
export type Act = keyof typeof ACTS;

/** What he does as he arrives in a pose, once. */
export const OPENING: Partial<Record<DemosPose, Act>> = { hello: "wave", celebrate: "hop" };

/** Two to five seconds between one thing and the next. */
export const REST_MS: readonly [number, number] = [1900, 5200];
export const restMs = (random = Math.random()) => REST_MS[0] + Math.min(1, Math.max(0, random)) * (REST_MS[1] - REST_MS[0]);

/** his eyes are shut, or two happy lines: nothing to blink */
const SHUT = new Set<DemosPose>(["celebrate", "pleased", "beaten", "asleep", "snoozing"]);
/** and he is listening to somebody, so his ears are theirs */
const LISTENS = new Set<DemosPose>(["listen", "attablelistens", "buried"]);
/** he is looking at something, so he does not look away from it */
const LOOKING = new Set<DemosPose>(["think", "peek", "clock", "build", "unplugged", "tangled", "opened", "bargesin", "buriedlooks"]);

/** What he does next. Mostly he blinks, and now and then a slow one. Listening, his ears are the voice's and he does nothing at all. */
export function nextAct(pose: DemosPose, random = Math.random()): Act | null {
  if (LISTENS.has(pose)) return null;
  if (SHUT.has(pose)) return "ear";
  if (random < 0.52) return "blink";
  if (random < 0.6) return "twice";
  if (random < 0.68) return "slow";
  return random < 0.84 || LOOKING.has(pose) ? "ear" : "glance";
}

/** Fast up and slow down, so the start of a word is caught and the end of it let go of: 0.35 and 0.08 of the way in a sixtieth of a second, whatever the screen runs at. */
export const smooth = (from: number, to: number, ms: number) => from + (to - from) * (1 - (1 - (to > from ? 0.35 : 0.08)) ** (Math.max(0, Math.min(ms, 64)) / (1000 / 60)));

export interface Life {
  wear(pose: DemosPose): void;
  /** somebody has a finger on him (poke.ts): he stops whatever he was doing by himself, */
  hold(): void;
  /** and goes on once that is over */
  go(): void;
  end(): void;
}

/** Brings one drawing of him to life. `data-idle` is on it while he is awake, and `data-does` names the one thing he is doing. `calm`: Lite graphics, so only what he does as he arrives. */
export function live(node: HTMLElement, calm = false): Life {
  let pose: DemosPose = "neutral";
  let opening: Act | undefined;
  let seen = false;
  let awake = false;
  let timer = 0;
  let clock = 0;
  let hand = 0;
  let held = false;

  const stop = () => {
    window.clearTimeout(timer);
    window.clearInterval(clock);
    delete node.dataset.does;
  };
  const rest = () => {
    if (calm) return;
    timer = window.setTimeout(() => {
      const act = nextAct(pose);
      if (act) play(act);
    }, restMs());
  };
  const play = (act: Act) => {
    node.dataset.does = act;
    timer = window.setTimeout(() => {
      delete node.dataset.does;
      rest();
    }, ACTS[act]);
  };
  const begin = () => {
    stop();
    if (!awake || held) return;
    const first = opening;
    opening = undefined;
    if (first) play(first);
    else rest();
    /* the watch he holds goes, a second at a time */
    if (pose === "clock") clock = window.setInterval(() => node.style.setProperty("--hand", String(++hand)), 1000);
  };
  const look = () => {
    const now = seen && !document.hidden && !underLayer(node);
    if (now === awake) return;
    awake = now;
    if (now && !calm) node.dataset.idle = "";
    else delete node.dataset.idle;
    begin();
  };

  const watch = new IntersectionObserver(([entry]) => {
    seen = entry.isIntersecting;
    look();
  }, { threshold: 0.2 });
  watch.observe(node);
  document.addEventListener("visibilitychange", look);
  const off = onLayers(look);

  return {
    wear(next) {
      pose = next;
      opening = OPENING[next];
      if (awake) begin();
    },
    hold() {
      held = true;
      stop();
    },
    go() {
      held = false;
      begin();
    },
    end() {
      watch.disconnect();
      document.removeEventListener("visibilitychange", look);
      off();
      stop();
      delete node.dataset.idle;
    },
  };
}
