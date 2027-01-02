import { useEffect, useRef, type CSSProperties, type ReactNode } from "react";
import { limb } from "@/components/demos/rig";
import { VIEW_BOX } from "./geometry";
import s from "./room.module.css";

/*
 * The man with the pen, in the hand that draws Demos: a big head on a wide body, two tones to
 * a shape and the same again a little up and to the left in the light, no outline and nothing
 * that fades. He is a man in an office who has heard it before.
 *
 * What he thinks is in his brows, his lids and his arms, and in nothing else of him:
 *
 *   idle          hands on his stomach, half asleep
 *   listening     his cheek on a fist, one brow up
 *   unimpressed   arms folded, brows down
 *   verdict       his feet are off the desk, one hand is on it, and the other says where the door is
 *
 * He is drawn round x = 390, a little left of the middle, so there is room for a door.
 */

export type Mood = "idle" | "listening" | "unimpressed" | "verdict";
type Pt = readonly [number, number];

/* One light, from the top left: each thing and its own shade. The dark red is Demos's own legs. */
const SUIT = ["#2b3264", "#1f254d"] as const;
const LAPEL = ["#3a427c", "#2f3669"] as const;
const SHIRT = ["#f6eddf", "#ddcfc0"] as const;
const TIE = ["#8a2f20", "#6e2518"] as const;
const SKIN = ["#f2b78f", "#d8946b"] as const;
const HAIR = ["#2a1310", "#1a0b09"] as const;
const CHAIR = ["#3a2f63", "#30264f"] as const;
const SHOE = ["#7a4a33", "#5d3626"] as const;
const SOLE = ["#c99a72", "#a97a55"] as const;
/** A darker brown than the sole it is on. In ink, as it was, a shoe this small was a slipper, and that the way into it. */
const HEEL = ["#8f6244", "#754c33"] as const;
const INK = "#2a1310";

const ALL = "M-200-200H1100V1800H-200Z";
/** a shape: its base, and its shade wherever it does not reach itself moved towards the light */
function Form({ id, d, of, by = [-16, -11], children }: { id: string; d: string; of: readonly [string, string]; by?: Pt; children?: ReactNode }) {
  return (
    <>
      <clipPath id={`man-${id}`}><path d={d} /></clipPath>
      <clipPath id={`man-${id}--shade`}><path d={`${ALL}${d}`} clipRule="evenodd" transform={`translate(${by[0]} ${by[1]})`} /></clipPath>
      <path d={d} fill={of[0]} />
      <g clipPath={`url(#man-${id})`}><g clipPath={`url(#man-${id}--shade)`}><path d={ALL} fill={of[1]} /></g>{children}</g>
    </>
  );
}

const half = (a: Pt, b: Pt): Pt => [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2];
/** A sleeve down to the elbow and one on from it, the mitt on the end of them and the cuff between. `turn` is the way the mitt points, in degrees, and `thumb` which side its thumb is. */
function Arm({ id, s: from, e, p, turn, thumb = 1, fist = false }: { id: string; s: Pt; e: Pt; p: Pt; turn: number; thumb?: 1 | -1; fist?: boolean }) {
  const wrist: Pt = [p[0] - Math.cos((turn * Math.PI) / 180) * 72, p[1] - Math.sin((turn * Math.PI) / 180) * 72];
  return (
    <>
      <Form id={`${id}-upper`} of={SUIT} d={limb(from, half(from, e), e, 122, 110)} />
      <Form id={`${id}-sleeve`} of={SUIT} d={limb(e, half(e, wrist), wrist, 110, 94)} />
      <g transform={`translate(${p[0]} ${p[1]}) rotate(${turn})`}>
        <Form id={`${id}-thumb`} of={SKIN} by={[-7, -6]} d={`M-6 ${-22 * thumb}C-8 ${-58 * thumb} 12 ${-80 * thumb} 32 ${-74 * thumb}C52 ${-68 * thumb} 50 ${-42 * thumb} 40 ${-22 * thumb}Z`} />
        <Form id={`${id}-mitt`} of={SKIN} by={[-9, -8]} d={fist ? "M-30-42H24C58-42 72-22 72 2 72 30 56 46 24 46H-30Z" : "M-30-40H40C74-40 94-24 94-2 94 24 74 40 40 40H-30Z"} />
        <Form id={`${id}-cuff`} of={SHIRT} by={[-6, -7]} d="M-58-51H-30Q-20-51-20-41V41Q-20 51-30 51H-58Q-66 51-66 41V-41Q-66-51-58-51Z" />
      </g>
    </>
  );
}

type Pose = { body: string; head: string; browL: string; browR: string; look: Pt; lid: number; arms: "belly" | "cheek" | "folded" | "door"; feet: boolean };
const POSES: Record<Mood, Pose> = {
  idle: { body: "none", head: "rotate(3deg)", browL: "translate(0px, 2px) rotate(3deg)", browR: "translate(0px, 2px) rotate(-3deg)", look: [-4, 4], lid: 0.52, arms: "belly", feet: true },
  listening: { body: "none", head: "translate(18px, 6px) rotate(8deg)", browL: "translate(0px, 4px) rotate(4deg)", browR: "translate(2px, -19px) rotate(-7deg)", look: [0, 0], lid: 0.24, arms: "cheek", feet: true },
  unimpressed: { body: "none", head: "rotate(0deg)", browL: "translate(8px, 14px) rotate(15deg)", browR: "translate(-8px, 14px) rotate(-15deg)", look: [0, 2], lid: 0.4, arms: "folded", feet: true },
  verdict: { body: "translate(0px, -18px) scale(1.02)", head: "rotate(-3deg)", browL: "translate(4px, 10px) rotate(8deg)", browR: "translate(-4px, 10px) rotate(-8deg)", look: [4, 0], lid: 0.33, arms: "door", feet: false },
};

/** the crown of his head in each, for the bubble to come down to */
const CROWN: Record<Mood, Pt> = { idle: [398, 372], listening: [452, 384], unimpressed: [390, 372], verdict: [378, 352] };
/** Where the bubble's bottom left corner goes, in parts of the stage: over his head, its tail (26 in) on the crown of it. */
export const BUBBLE_AT: Record<Mood, { x: number; y: number }> = Object.fromEntries((Object.keys(CROWN) as Mood[]).map((m) => [m, { x: (CROWN[m][0] - 70) / 900, y: (CROWN[m][1] - 40) / 1600 }])) as Record<Mood, { x: number; y: number }>;

const cls = (...names: (string | false | undefined)[]) => names.filter(Boolean).join(" ");
const middle: CSSProperties = { transformBox: "fill-box", transformOrigin: "center" };

const BODY = "M390 712C478 712 560 724 612 756 650 780 664 830 668 884L680 1120H100L112 884C116 830 130 780 168 756 220 724 302 712 390 712Z";
const HEAD = "M250 540C250 440 296 396 390 396 484 396 530 440 530 540V600C530 676 474 712 390 712 306 712 250 676 250 600Z";
const SLICK = "M240 566C216 430 276 352 392 350 512 348 568 430 540 566 536 516 524 480 500 458 440 470 352 466 304 442 270 468 246 510 240 566Z";

const Eye = ({ x, id, lid, look }: { x: number; id: string; lid: number; look: Pt }) => (
  <>
    <clipPath id={`man-eye${id}`}><ellipse cx={x} cy="566" rx="29.5" ry="31.5" /></clipPath>
    <g className={s.blink}>
      <ellipse cx={x} cy="566" rx="28" ry="30" fill="#fff" />
      <g clipPath={`url(#man-eye${id})`}><g className={s.move} style={{ transform: `translate(${look[0]}px, ${look[1]}px)` }}><ellipse cx={x + 2} cy="568" rx="18" ry="21" fill={INK} /><circle cx={x - 4} cy="560" r="6.5" fill="#fff" /></g>
        {/* the lid comes down over it, with the line of his lashes on its edge */}
        <g className={s.move} style={{ transform: `translateY(${(lid - 1) * 64}px)` }}><path d={`M${x - 36} 520H${x + 36}V598H${x - 36}Z`} fill={SKIN[0]} /><path d={`M${x - 36} 598H${x + 36}`} stroke={INK} strokeWidth="10" /></g>
      </g>
    </g>
  </>
);

/** He shifts in his chair: down, and up in the new pose. His arms are the new ones from the bottom of it (`.part`, 110 ms). */
const SHIFTS = [{ transform: "none" }, { transform: "translateY(1.2%) scale(1.014, 0.972)", offset: 0.34 }, { transform: "translateY(-0.4%) scale(0.996, 1.01)", offset: 0.68 }, { transform: "none" }];
const SHIFTS_MS = 330;

/** The man himself, behind his desk. `calm`: with less motion asked for, one pose fades into the next. */
export function Man({ mood, talking, calm = false }: { mood: Mood; talking: boolean; calm?: boolean }) {
  const p = POSES[mood];
  const him = useRef<SVGSVGElement>(null);
  const was = useRef(mood);
  useEffect(() => {
    if (was.current === mood) return;
    was.current = mood;
    if (!calm) him.current?.animate(SHIFTS, { duration: SHIFTS_MS, easing: "ease-in-out" });
  }, [mood, calm]);
  const arms = (which: Pose["arms"], drawn: ReactNode) => <g className={cls(s.part, p.arms !== which && s.off)}>{drawn}</g>;
  return (
    <svg ref={him} viewBox={VIEW_BOX} aria-hidden="true" focusable="false" style={{ transformOrigin: "43% 62.5%" }}>
      <Form id="chair" of={CHAIR} d="M124 1120V700C124 640 164 604 224 604H556C616 604 656 640 656 700V1120Z" />
      <g className={s.move} style={{ transform: p.body, transformOrigin: "390px 1000px" }}>
        <g className={s.breathe} style={{ transformOrigin: "390px 1000px" }}>
          <Form id="body" of={SUIT} by={[-26, -10]} d={BODY}>
            <path d="M318 700H462L390 934Z" fill={SHIRT[0]} /><path d="M418 700H462L390 934 384 912Z" fill={SHIRT[1]} />
            <path d="M366 742H414L406 776H374Z" fill={TIE[1]} /><path d="M374 776H406L424 906 390 944 356 906Z" fill={TIE[0]} /><path d="M396 776H406L424 906 390 944 396 900Z" fill={TIE[1]} />
          </Form>
          <Form id="lapl" of={LAPEL} by={[-8, -8]} d="M322 706L390 940 372 1000 296 846 246 824 274 730Z" />
          <Form id="lapr" of={LAPEL} by={[-8, -8]} d="M458 706L390 940 408 1000 484 846 534 824 506 730Z" />
          {arms("belly", <><Arm id="belly-l" s={[178, 818]} e={[156, 938]} p={[310, 940]} turn={4} /><Arm id="belly-r" s={[602, 818]} e={[624, 938]} p={[474, 948]} turn={176} thumb={-1} /></>)}
          {arms("folded", <><Arm id="folded-r" s={[602, 818]} e={[624, 940]} p={[330, 930]} turn={184} thumb={-1} /><Arm id="folded-l" s={[178, 818]} e={[156, 926]} p={[470, 872]} turn={-10} /></>)}
          {arms("cheek", <Arm id="cheek-l" s={[178, 818]} e={[156, 938]} p={[340, 950]} turn={4} />)}
          {arms("door", <Arm id="door-l" s={[178, 818]} e={[142, 940]} p={[250, 1000]} turn={16} />)}
          <g className={s.move} style={{ transform: p.head, transformOrigin: "390px 700px" }}>
            <Form id="neck" of={[SKIN[1], "#c07f58"]} d="M338 660H442V736C420 756 360 756 338 736Z" />
            <Form id="earl" of={SKIN} by={[-7, -6]} d="M250 540C226 528 208 546 210 578 212 610 232 628 256 618Z" />
            <Form id="earr" of={SKIN} by={[-7, -6]} d="M530 540C554 528 572 546 570 578 568 610 548 628 524 618Z" />
            <Form id="head" of={SKIN} by={[-24, -10]} d={HEAD} />
            <Form id="hair" of={HAIR} by={[-14, 0]} d={SLICK}><path d="M300 392C350 362 430 360 486 388" fill="none" stroke="#5a322b" strokeWidth="13" strokeLinecap="round" /></Form>
            <Eye id="l" x={326} lid={p.lid} look={p.look} /><Eye id="r" x={454} lid={p.lid} look={p.look} />
            <rect x="284" y="496" width="82" height="22" rx="11" fill={INK} className={s.move} style={{ ...middle, transform: p.browL }} />
            <rect x="414" y="496" width="82" height="22" rx="11" fill={INK} className={s.move} style={{ ...middle, transform: p.browR }} />
            <Form id="nose" of={[SKIN[1], "#c9845c"]} by={[-8, -4]} d="M390 566C404 566 408 590 418 612 428 634 414 648 390 648 366 648 352 634 362 612 372 590 376 566 390 566Z" />
            <g className={talking ? s.talking : undefined}>
              <path className={s.mouthRest} d="M352 676Q392 688 430 670" fill="none" stroke={INK} strokeWidth="9" strokeLinecap="round" />
              <ellipse className={s.mouthA} cx="391" cy="678" rx="17" ry="9" fill={INK} />
              <path className={s.mouthB} d="M358 668Q391 660 424 668 422 700 391 700 360 700 358 668Z" fill={INK} />
            </g>
          </g>
          {/* in front of his face: the fist his cheek is on, and the hand that has the door */}
          {arms("cheek", <Arm id="cheek-r" s={[602, 818]} e={[664, 970]} p={[572, 742]} turn={-108} thumb={-1} fist />)}
          {arms("door", <Arm id="door-r" s={[602, 818]} e={[632, 936]} p={[730, 778]} turn={-46} />)}
        </g>
      </g>
    </svg>
  );
}

/** One foot up on the desk, its sole to us. */
const Foot = ({ id, x, y, turn, tap }: { id: string; x: number; y: number; turn: number; tap?: boolean }) => (
  <g transform={`translate(${x} ${y}) rotate(${turn})`}>
    <g className={tap ? s.tap : undefined} style={{ transformOrigin: "0px 70px" }}>
      <Form id={`${id}-shoe`} of={SHOE} by={[-10, -8]} d="M0-104C44-104 70-72 68-28 66 6 56 26 56 52 56 78 36 92 0 92-36 92-56 78-56 52-56 26-66 6-68-28-70-72-44-104 0-104Z" />
      <Form id={`${id}-sole`} of={SOLE} by={[-8, -7]} d="M0-90C34-90 56-64 54-28 52 0 42 16 42 26H-42C-42 16-52 0-54-28-56-64-34-90 0-90Z" />
      <Form id={`${id}-heel`} of={HEEL} by={[-6, -5]} d="M-40 38H40V54C40 70 26 78 0 78-26 78-40 70-40 54Z" />
    </g>
  </g>
);

/** What of him is on the desk: his feet, for as long as he has nothing to get up for. */
export function Front({ mood }: { mood: Mood }) {
  const { feet } = POSES[mood];
  return (
    <svg viewBox={VIEW_BOX} aria-hidden="true" focusable="false">
      <g className={cls(s.drop, !feet && s.off)} style={{ transform: feet ? "none" : "translateY(-64px) scale(0.96, 0.8)", transformOrigin: "340px 1010px" }}>
        <Form id="legl" of={SUIT} d={limb([326, 1034], [306, 1064], [244, 1122], 148, 112)} />
        <Form id="legr" of={SUIT} d={limb([454, 1034], [444, 1064], [410, 1114], 148, 112)} />
        <Foot id="foot-l" x={232} y={1168} turn={-9} /><Foot id="foot-r" x={411} y={1160} turn={7} tap />
      </g>
    </svg>
  );
}
