"use client";

import { useEffect, useRef, useState, type CSSProperties } from "react";
import { Demos, type DemosPose } from "@/components/demos/Demos";
import { cropBox } from "@/components/demos/rig";
import { WEAR, isWear, type WearId } from "@/components/demos/wear";
import { still } from "@/components/press/still";
import { looksOf, pressedIn } from "@/components/shop/ItemArt";
import { PLACES, POSE_STAGE, type ShopItem } from "@/lib/shop";

/** out of the bottom of it, and up again in the next thing */
const DOWN_MS = 90;
const UP_MS = 140;
/** it goes over once, edge on */
export const TURN_MS = 260;
/** and he makes this much of it */
const SHOWS_MS = 1000;
/** gold thrown off the top of it as it lands, and none of it over the words underneath */
const SPARKS = Array.from({ length: 11 }, (_, i) => (i - 5) * 21);

/** What he is seen in: the thing that is chosen, or null while nothing is, and everything that is on him with it. */
export interface Look { item: ShopItem | null; wears: readonly WearId[] }
const same = (a: Look, b: Look) => a.item === b.item && a.wears.join() === b.wears.join();

/**
 * Him in the mirror with a thing on: what he has on already, and this in its place. `bare`: they
 * have just taken it off, so it is not tried on either until it is pressed again. A picture is
 * what it is and has nothing on it. With nothing chosen yet he is as he came in.
 */
export function lookOf(item: ShopItem | null, on: readonly WearId[], bare: boolean): Look {
  if (!item) return { item, wears: on };
  if (POSE_STAGE[item.id]) return { item, wears: [] };
  if (!isWear(item.id) || bare) return { item, wears: on };
  const { place } = WEAR[item.id];
  return { item, wears: [...on.filter((id) => WEAR[id].place !== place), item.id] };
}

/** All of him that a mirror shows somebody who stands close to it: his hat, and down to his knees. */
const CLOSE = "-16 -28 432 432";
/** How much of him is in the glass: a picture shows what its coin does. */
const boxOf = (id: string | undefined, pose: DemosPose) => (id === undefined || isWear(id) ? CLOSE : cropBox(pose, "bust"));

/** Where all of him has to hang for a round window to show that much of him, in hundredths of the window. */
function hangs(box: string): CSSProperties {
  const [x, y, side] = box.split(" ").map(Number);
  return { width: `${(420 / side) * 100}%`, left: `${((-8 - x) / side) * 100}%`, top: `${(-y / side) * 100}%` };
}

/**
 * The mirror in the Shop: him, with whatever is pressed under it on. All of him is there
 * behind a round window, so he can duck out of the bottom of it and come up in the next
 * thing, and he is here himself and not a picture of himself, so he answers a finger. What
 * is theirs has a gold rim round it.
 *
 * `look` is what is chosen, and what is in the window is that a moment later. `onSwap` says
 * when, so the name and the key change with him. `turns` going up by one turns the mirror
 * over for something that has just become theirs: the rim is on its other side, and then he
 * shows them what they got.
 */
export function Mirror({ look, mine, held, turns, onSwap }: {
  look: Look;
  /** whether a thing is theirs */
  mine: (item: ShopItem) => boolean;
  /** days off they have, or null where that did not load */
  held: number | null;
  turns: number;
  onSwap: (item: ShopItem) => void;
}) {
  const [on, setOn] = useState(look);
  /** the ground he goes down on, under the one he comes up with */
  const [was, setWas] = useState("");
  const [going, setGoing] = useState<"down" | "up" | null>(null);
  const said = useRef(onSwap);
  useEffect(() => { said.current = onSwap; });
  useEffect(() => {
    /* taken off and put on again while he was on his way down: he comes back up as he was */
    if (same(look, on)) return setGoing((g) => (g === "down" ? "up" : g));
    const swap = () => { setWas(looksOf(on.item?.id).ground); setOn(look); if (look.item) said.current(look.item); };
    if (still()) return swap();
    setGoing("down");
    const id = window.setTimeout(() => { swap(); setGoing("up"); }, DOWN_MS);
    return () => window.clearTimeout(id);
  }, [look, on]);
  useEffect(() => {
    if (going !== "up") return;
    const id = window.setTimeout(() => setGoing(null), UP_MS);
    return () => window.clearTimeout(id);
  }, [going, on]);

  const [first] = useState(turns);
  const [shows, setShows] = useState(false);
  useEffect(() => {
    if (turns === first) return;
    const wait = still() ? 0 : TURN_MS;
    const ids = [window.setTimeout(() => setShows(true), wait), window.setTimeout(() => setShows(false), wait + SHOWS_MS)];
    return () => ids.forEach((id) => window.clearTimeout(id));
  }, [turns, first]);

  const { item, wears } = on;
  const { pose, ground } = looksOf(item?.id);
  const turned = turns !== first;
  return (
    <span className="mirror" data-look="mirror" data-item={item?.id} data-wears={wears.join(" ")} data-going={going ?? undefined} data-shows={shows ? "" : undefined} aria-hidden="true">
      <span key={turns} className="mirror-glass" data-turns={turned ? "" : undefined} data-mine={item && item.kind !== "utility" && mine(item) ? "" : undefined}>
        <span className="mirror-sky" data-ground="colour" style={{ background: was || ground }}>
          <span key={item?.id} className="mirror-ground" style={{ background: ground }} />
          <span className="mirror-him" style={{ ...hangs(boxOf(item?.id, pose)), ...pressedIn(item?.id) }}><Demos key={`${item?.id} ${wears.join(" ")}`} pose={pose} days={-1} size="100%" talking={shows && pose === "mic"} wears={wears} /></span>
          {item?.kind === "utility" ? <Places held={held} just={turned} /> : null}
        </span>
      </span>
      {turned && shows ? <span className="mirror-sparks">{SPARKS.map((a) => <i key={a} style={{ transform: `rotate(${a}deg)` }} />)}</span> : null}
    </span>
  );
}

const MOON = "M9.7 4.1A9 9 0 1 0 19.7 15.3 7.6 7.6 0 0 1 9.7 4.1Z";
/** A place for each day off there is room for, and a moon in it for each they have. */
const Places = ({ held, just }: { held: number | null; /** the last of them has only now come */ just: boolean }) => (
  <span className="mirror-places">
    {Array.from({ length: PLACES }, (_, i) => (
      <svg key={i} viewBox="0 0 24 24"><path d={MOON} />{held !== null && i < held ? <path d={MOON} data-full="" data-just={just && i === held - 1 ? "" : undefined} /> : null}</svg>
    ))}
  </span>
);
