"use client";

import { useEffect, useRef, useState, type CSSProperties } from "react";
import { Demos, type DemosPose } from "@/components/demos/Demos";
import { cropBox } from "@/components/demos/rig";
import { still } from "@/components/press/still";
import { DAY_OFF, DRAWN } from "@/lib/picture";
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

/** What a thing looks like on him: the pose and the ground of the coin it becomes (components/picture/PictureCoin.tsx), so what is tried on is what is worn. */
const looks = (item: ShopItem) => (POSE_STAGE[item.id] ? DRAWN[POSE_STAGE[item.id]] : DAY_OFF);

/** Where all of him has to hang for a round window to show what a coin shows, in hundredths of the window: his head and shoulders, or all of him where he sleeps, with the night over him for the days he holds. */
function hangs(pose: DemosPose): CSSProperties {
  const [x, y, side] = cropBox(pose, "bust").split(" ").map(Number);
  return { width: `${(420 / side) * 100}%`, left: `${(-x / side) * 100}%`, top: `${(-y / side) * 100}%` };
}

/**
 * The mirror in the Shop: them, with whatever is pressed under it on. All of him is there
 * behind a round window, so he can duck out of the bottom of it and come up in the next
 * thing, and he is here himself and not a picture of himself, so he answers a finger. What
 * is theirs has a gold rim round it.
 *
 * `item` is what is chosen, and what is in the window is that a moment later. `onSwap` says
 * when, so the name and the key change with him. `turns` going up by one turns the mirror
 * over for something that has just become theirs: the rim is on its other side, and then he
 * shows them what they got. With nothing read yet there is only the disc.
 */
export function Mirror({ item, mine, held, turns, onSwap }: {
  item: ShopItem | null;
  /** whether a thing is theirs */
  mine: (item: ShopItem) => boolean;
  /** days off they have, or null where that did not load */
  held: number | null;
  turns: number;
  onSwap: (item: ShopItem) => void;
}) {
  const [on, setOn] = useState(item);
  /** the ground he goes down on, under the one he comes up with */
  const [was, setWas] = useState("");
  const [going, setGoing] = useState<"down" | "up" | null>(null);
  const said = useRef(onSwap);
  useEffect(() => { said.current = onSwap; });
  useEffect(() => {
    if (item === on || !item) return;
    const swap = () => { setWas(on ? looks(on).ground : ""); setOn(item); said.current(item); };
    /* the first of them was never anything else */
    if (!on || still()) return swap();
    setGoing("down");
    const id = window.setTimeout(() => { swap(); setGoing("up"); }, DOWN_MS);
    return () => window.clearTimeout(id);
  }, [item, on]);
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

  if (!on) return <span className="mirror" aria-hidden="true"><span className="mirror-glass" /></span>;
  const { pose, ground } = looks(on);
  const turned = turns !== first;
  return (
    <span className="mirror" data-look="mirror" data-item={on.id} data-going={going ?? undefined} data-shows={shows ? "" : undefined} aria-hidden="true">
      <span key={turns} className="mirror-glass" data-turns={turned ? "" : undefined} data-mine={on.kind === "cosmetic" && mine(on) ? "" : undefined}>
        <span className="mirror-sky" data-ground="colour" style={{ background: was || ground }}>
          <span key={on.id} className="mirror-ground" style={{ background: ground }} />
          <span className="mirror-him" style={hangs(pose)}><Demos key={on.id} pose={pose} days={-1} size="100%" talking={shows && pose === "mic"} /></span>
          {on.kind === "utility" ? <Places held={held} just={turned} /> : null}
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
