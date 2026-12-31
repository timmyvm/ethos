"use client";

/**
 * The room a round is argued in, behind and round everything else on the page: his cover on
 * Games, grown to the whole phone. A wall from the very top, a ledge, and the front of it,
 * where the line and what there is to press are (components/rep/Room.tsx is the same for the
 * three rooms on the recorder, and its wall, its ledge and how they come and go are used here).
 *
 * What is in it is one lamp on a wire. Its light falls on whoever has to answer: on him while
 * he reads and while he asks, on their end of the ledge from then on. So whose turn it is can
 * be seen from across a room, with the sound off and nothing read. When something did not
 * reach him, or he is asleep, it is out.
 *
 * It is flat, like everything else: the light is one paler wedge on the wall, and the dark is
 * one sheet over the wall and over him with that same wedge cut out of it, so the edge of the
 * light goes across his face where he stands half in it. Both are pictures the phone has
 * already, turned about the hook the wire hangs from, and nothing is painted again.
 */

import { useEffect, useLayoutEffect, useRef, useState, type CSSProperties, type Ref } from "react";
import { comeFrom, isComing, landIn } from "@/components/press/carry";
import { still } from "@/components/press/still";
import { HOOK, lampIn, SWING_MS, swings, type LampAt } from "@/lib/hostile-view";

/** Where the light is: at one end of the ledge, in the middle of it, or nowhere. */
export interface Light { at: "left" | "middle" | "right"; on: boolean }

/** The lights come up, and what stood in it is behind the ledge before they have. */
const GOES_MS = 220;

export function Room({ light, ref }: { /** null as soon as the round is over, or this is no page of the room's; it goes by itself */ light: Light | null; ref?: Ref<HTMLDivElement> }) {
  const last = useRef(light);
  if (light) last.current = light;
  const [here, setHere] = useState(!!light);
  /* not the first thing on this page: the lights go down on the one that was */
  const [after, setAfter] = useState(false);
  if (light && !here) { setHere(true); setAfter(true); }
  useEffect(() => {
    if (light || !here) return;
    const id = window.setTimeout(() => setHere(false), still() ? 0 : GOES_MS);
    return () => window.clearTimeout(id);
  }, [light, here]);
  const on = light ?? (here ? last.current : null);
  return on ? <Standing ref={ref} light={on} gone={!light} after={after} /> : null;
}

/** Where the ledge is: over the front of a round (Floor.tsx), or under his feet on a page that has only him and a key on it. */
const LEDGES = "[data-ledge], .safe-room, .stands-room";
/** and where that is with two keys on the front, for the frame the server draws, which can measure nothing (`.hq-foot[data-foot="pair"]`, app/globals.css) */
const TWO_KEYS = "calc(100% - 132px - var(--safe-b))";
/** The page in it, in its own points: how big it is, how far down the ledge is, and where the row with the cross begins. */
type Drawn = Required<Parameters<typeof lampIn>[0]>;

function Standing({ light, gone, after, ref }: { light: Light; gone: boolean; after: boolean; ref?: Ref<HTMLDivElement> }) {
  const el = useRef<HTMLDivElement | null>(null);
  const wall = useRef<HTMLDivElement>(null);
  const front = useRef<HTMLDivElement>(null);
  const hangs = useRef<HTMLDivElement>(null);
  /* the tile they pressed is this room in small: it grows to be the room, and the lamp on it goes to where the lamp hangs here */
  const [covered] = useState(() => isComing("cover") && !still());
  /* the phone's own clock and battery stand on the wall as well, whatever theme they are in */
  useEffect(() => {
    const root = document.documentElement, bar = document.querySelector('meta[name="theme-color"]');
    if (gone || !el.current) return;
    root.setAttribute("data-wall", "dark");
    const wall = getComputedStyle(el.current).getPropertyValue("--wall").trim(), paint = () => bar?.setAttribute("content", wall);
    paint();
    /* and once more after the theme has: it writes the same thing as the app opens, where this is the page it opens on */
    const id = window.setTimeout(paint, 0);
    return () => {
      window.clearTimeout(id);
      root.removeAttribute("data-wall");
      bar?.setAttribute("content", root.dataset.theme === "dark" ? "#121212" : "#ffffff");
    };
  }, [gone]);
  /* The ledge is wherever the page has it (`data-ledge`): before it is painted, and again whenever that changes. When it goes up or down it is seen to go, with what is on it. */
  const [drawn, setDrawn] = useState<Drawn | null>(null);
  const was = useRef<number | null>(null);
  useLayoutEffect(() => {
    const room = el.current, flow = room?.parentElement;
    if (!room || !flow || gone) return;
    const look = () => {
      const edge = flow.querySelector<HTMLElement>(LEDGES);
      if (!edge) return;
      let top = 0;
      for (let at: HTMLElement | null = edge; at && at !== flow; at = at.offsetParent as HTMLElement | null) top += at.offsetTop;
      /* the front is a thing of its own, and he stands on the end of a room he is given */
      const ledge = Math.round(top + (edge.dataset.ledge === undefined ? edge.offsetHeight : 0));
      const from = was.current;
      was.current = ledge;
      for (const part of [room, front.current]) part?.style.setProperty("--ledge-top", `${ledge}px`);
      /* how much wall there is between the words and the ledge: under a long question on an old phone the figures on it step down */
      const free = flow.querySelector<HTMLElement>(".hq");
      if (free) flow.style.setProperty("--wall-free", `${free.offsetHeight}px`);
      /* what is on the front goes up and down with it (`data-rides`), and so does he, who stands on it (Floor.tsx) */
      if (from !== null && from !== ledge && !still()) {
        const how = { duration: 400, easing: getComputedStyle(document.documentElement).getPropertyValue("--move").trim() || "ease-out" };
        for (const part of [front.current, ...flow.querySelectorAll<HTMLElement>("[data-rides]:not([data-out])")]) part?.animate([{ transform: `translateY(${from - ledge}px)` }, { transform: "none" }], how);
      }
      const next = { w: flow.offsetWidth, h: flow.offsetHeight, ledge, bar: parseFloat(getComputedStyle(flow.querySelector(".flow-bar") ?? flow).paddingTop) || 0, wall: Math.max(flow.offsetWidth, room.offsetWidth) };
      setDrawn((d) => (d && d.w === next.w && d.h === next.h && d.ledge === next.ledge && d.bar === next.bar && d.wall === next.wall ? d : next));
    };
    look();
    const watch = new ResizeObserver(look);
    for (const child of [flow, ...flow.querySelectorAll(LEDGES)]) watch.observe(child);
    /* another page of it has a ledge of its own */
    const changed = new MutationObserver(look);
    changed.observe(flow, { childList: true, subtree: true });
    return () => { watch.disconnect(); changed.disconnect(); };
  }, [gone]);
  const lamp = drawn ? lampIn(drawn) : null, hung = !!lamp;
  /* once the ledge is where it is, because the one on the tile goes there; and the lamp's place is known a moment after that */
  useLayoutEffect(() => { if (covered) comeFrom("cover", wall.current); }, [covered]);
  useLayoutEffect(() => { if (hung) landIn(hangs.current); }, [hung]);
  const how = { "data-gone": gone ? "" : undefined, "data-covered": covered ? "" : undefined, "data-after": after ? "" : undefined, "aria-hidden": true, style: { "--ledge-top": TWO_KEYS } as CSSProperties } as const;
  return (
    <>
      <div ref={(node) => { el.current = node; if (typeof ref === "function") ref(node); else if (ref) ref.current = node; }} className="game-room hq-room" data-of="hostile" {...how}>
        <div ref={wall} className="game-wall" data-grows="hostile" />
        {lamp ? <Lamp lamp={lamp} light={light} part="light" /> : null}
      </div>
      <div ref={hangs} className="hq-over" {...how}>{lamp ? <Lamp lamp={lamp} light={light} part="lamp" /> : null}</div>
      <div ref={front} className="hq-front" data-front="" {...how}>{lamp ? <Lamp lamp={lamp} light={light} part="ledge" /> : null}</div>
    </>
  );
}

/**
 * The lamp, in the three places it is drawn: its light on the wall behind him, the light along
 * the ledge, and, in front of him, the dark with the lamp itself. They go over together, on
 * one hook. Sent somewhere else while it still swings it goes on from where it hangs.
 */
function Lamp({ lamp, light, part }: { lamp: LampAt; light: Light; part: "light" | "ledge" | "lamp" }) {
  const el = useRef<HTMLDivElement>(null);
  const x = lamp.x[light.at];
  const was = useRef(x);
  const run = useRef<{ from: number; at: number; frames: ReturnType<typeof swings> } | null>(null);
  useLayoutEffect(() => {
    const node = el.current, from = was.current;
    was.current = x;
    if (!node || from === x || still()) return;
    /* half way through the last one: where it had got to, and how far it was leaning */
    let [dx, leans] = [from - x, 0];
    if (run.current) {
      const { at, frames, from: base } = run.current, i = Math.round(((performance.now() - at) / SWING_MS) * (frames.length - 1));
      if (i < frames.length - 1) { dx = base + frames[Math.max(0, i)].x - x; leans = frames[Math.max(0, i)].turn; }
    }
    const frames = swings(dx, leans);
    run.current = { from: x, at: performance.now(), frames };
    node.getAnimations().forEach((a) => a.cancel());
    const reach = lamp.ledge + HOOK;
    node.animate(frames.map(({ x: on, turn }) => ({ transform: part === "ledge" ? `translateX(${(on - reach * Math.tan((turn * Math.PI) / 180)).toFixed(2)}px)` : `translateX(${on.toFixed(2)}px) rotate(${turn.toFixed(3)}deg)` })), { duration: SWING_MS, easing: "linear" });
  }, [x, part, lamp.ledge]);
  return (
    <div ref={el} className="hq-lamp" data-part={part} data-on={light.on ? "" : undefined} style={{ left: `calc(50% + ${x}px)`, transformOrigin: `0 ${-HOOK}px` }}>
      {part === "light" ? <svg {...drawnIn(lamp.boxes.wedge)}><path d={lamp.wedge} fill="var(--lamp)" /></svg>
        : part === "ledge" ? <i style={{ left: -lamp.foot, width: lamp.foot * 2 }} />
        : (
          <>
            <svg className="hq-dark" {...drawnIn(lamp.boxes.dark)}><path d={light.on ? lamp.dark : lamp.out} fill="#3a0d05" fillRule="evenodd" /></svg>
            <Shade {...lamp} />
          </>
        )}
    </div>
  );
}

/** An svg that is as big as what is in it, and lies where that is. */
const drawnIn = ([x, y, w, h]: LampAt["boxes"]["dark"]) => ({ width: w, height: h, viewBox: `${x} ${y} ${w} ${h}`, style: { left: x, top: y }, "aria-hidden": true }) as const;

/** What hangs: a wire, a shade of black enamel, and the bulb looking out from under it. */
function Shade({ shade: { half: r, top, rim }, boxes }: LampAt) {
  const h = rim - top, k = r / 52;
  return (
    <svg className="hq-shade" data-along="" {...drawnIn(boxes.shade)}>
      <path d={`M0 ${-HOOK}V${top + 2}`} stroke="#1d0704" strokeWidth={3 * k} />
      <circle className="hq-bulb" cx="0" cy={rim - 1.5 * k} r={12.5 * k} />
      <path d={`M${-8 * k} ${top + 7 * k}V${top + 2 * k}Q${-8 * k} ${top - 2 * k} ${-4 * k} ${top - 2 * k}H${4 * k}Q${8 * k} ${top - 2 * k} ${8 * k} ${top + 2 * k}V${top + 7 * k}Z`} fill="#1d0704" />
      <path data-lands="lamp" d={`M${-r} ${rim}C${-r + 1} ${rim - h * 0.62} ${-r * 0.5} ${top + 6 * k} ${-11 * k} ${top + 6 * k}H${11 * k}C${r * 0.5} ${top + 6 * k} ${r - 1} ${rim - h * 0.62} ${r} ${rim}Z`} fill="#2f0d08" />
      {/* the side away from the light of the room, and the one stroke of it on the other */}
      <path d={`M${r} ${rim}C${r - 1} ${rim - h * 0.62} ${r * 0.5} ${top + 6 * k} ${11 * k} ${top + 6 * k}H${2 * k}C${r * 0.34} ${top + 12 * k} ${r * 0.62} ${rim - h * 0.44} ${r * 0.62} ${rim}Z`} fill="#1d0704" />
      <path d={`M${-r * 0.8} ${rim - 7 * k}C${-r * 0.76} ${rim - h * 0.52} ${-r * 0.5} ${top + 13 * k} ${-16 * k} ${top + 12 * k}`} fill="none" stroke="#8a4030" strokeWidth={3.5 * k} strokeLinecap="round" />
      <path className="hq-rim" d={`M${-r - 1.5 * k} ${rim}H${r + 1.5 * k}`} strokeWidth={5 * k} strokeLinecap="round" />
    </svg>
  );
}
