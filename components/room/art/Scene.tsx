import { DESK_EDGE, VIEW_BOX } from "./geometry";
import s from "./room.module.css";

/*
 * The office round him: one flat dusk, one window with four squares of it lit, a door, the
 * slab of the desk and the pen that is on it. Everything but the pen is quiet, so the pen is
 * what you see. The same light as on him, from the top left.
 */

const WALL = "#5a45a0";
const FRAME = "#443380";
const SHADE = "#38296b";

/** One of its windows: the end of the day, in four panes. */
const Pane = () => (
  <>
    <rect x="94" y="430" width="156" height="232" rx="10" fill={FRAME} />
    <path d="M108 444H165V540H108Z" fill="#8f7fc0" /><path d="M179 444H236V540H179Z" fill="#9b87c4" />
    <path d="M108 554H165V648H108Z" fill="#b48fc0" /><path d="M179 554H236V648H179Z" fill="#c79bbd" />
    <path d="M80 660H264V674Q264 682 256 682H88Q80 682 80 674Z" fill={SHADE} />
  </>
);

/**
 * The wall, and the window in it. What is `wide` is only drawn where the window they look at it in is wider than a
 * phone (room.module.css): the skirting going on past both edges of it, the rest of the row of windows, and beyond the
 * door what he has sold, in a frame. No phone ever sees that far along the wall.
 */
export function Wall() {
  return (
    <svg viewBox={VIEW_BOX} aria-hidden="true" focusable="false">
      <rect x="-400" y="-200" width="1700" height="2000" fill={WALL} />
      <path d="M-400 1000V930H1300V1000Z" fill={FRAME} />
      <Pane />
      <g className={s.wide}>
        <path d="M-2400 1000V930H3300V1000Z" fill={FRAME} />
        {[-1752, -1168, -584].map((x) => <g key={x} transform={`translate(${x} 0)`}><Pane /></g>)}
        <rect x="1096" y="452" width="292" height="208" rx="10" fill={FRAME} />
        <path d="M1112 468H1372V644H1112Z" fill={SHADE} />
        <path d="M1136 620V588H1160V620ZM1176 620V566H1200V620ZM1216 620V574H1240V620ZM1256 620V540H1280V620ZM1296 620V516H1320V620Z" fill="#6b57b3" />
        <path d="M1332 620V492H1352V620Z" fill="#9b87c4" />
      </g>
    </svg>
  );
}

/** The door, on our right. It is shut, until it is what he is pointing at: then it is open, and there is a light on out there. */
export function Door({ open }: { open: boolean }) {
  return (
    <svg viewBox={VIEW_BOX} aria-hidden="true" focusable="false">
      <path d="M704 1000V452Q704 436 720 436H934Q950 436 950 452V1000Z" fill={FRAME} />
      <path d="M728 1000V468Q728 460 736 460H926V1000Z" fill="#f7c98b" />
      <g className={s.move} style={{ transform: open ? "scaleX(0.34)" : "none", transformOrigin: "930px 700px" }}>
        <path d="M728 1000V468Q728 460 736 460H930V1000Z" fill="#503e8f" />
        <path d="M756 494H902V690H756ZM756 720H902V1000H756Z" fill={FRAME} />
        <circle cx="750" cy="744" r="12" fill="#b58a55" />
      </g>
    </svg>
  );
}

/** The desk: a slab, and its far edge where the light is on it. */
export function Desk() {
  return (
    <svg viewBox={VIEW_BOX} aria-hidden="true" focusable="false">
      <rect x="-400" y={DESK_EDGE} width="1700" height="800" fill="#392a5e" />
      <rect x="-400" y={DESK_EDGE} width="1700" height="12" fill="#5c4791" />
      <rect x="-400" y={DESK_EDGE + 430} width="1700" height="400" fill="#2e214c" />
      <g className={s.wide}>
        <rect x="-2400" y={DESK_EDGE} width="5700" height="2600" fill="#392a5e" />
        <rect x="-2400" y={DESK_EDGE} width="5700" height="12" fill="#5c4791" />
        <rect x="-2400" y={DESK_EDGE + 430} width="5700" height="2170" fill="#2e214c" />
      </g>
    </svg>
  );
}

/** The pen: big, blue and gold, and the only bright thing in the room (the same one as on its key in Games, `art.pen`). */
export function Pen() {
  return (
    <svg viewBox={VIEW_BOX} aria-hidden="true" focusable="false">
      <g data-lands="pen" transform="translate(580 1272) rotate(-16)">
        <path d="M-196 40H214Q226 40 226 50 226 62 206 62H-150Q-196 62-196 40Z" fill="#2c2138" />
        <path d="M-244 0L-164-27V27Z" fill="#e8edf4" /><path d="M-244 0L-164 8V27Z" fill="#b9c3d1" /><path d="M-252 0L-222-9V9Z" fill="#6d7988" />
        <path d="M-166-34H-132V34H-166Z" fill="#ffc21a" /><path d="M-166 12H-132V34H-166Z" fill="#d18f00" />
        <path d="M-134-38H156V38H-134Z" fill="#2b66ff" /><path d="M-134 14H156V38H-134Z" fill="#1c49c4" />
        <path d="M-108-22H20" stroke="#8fb0ff" strokeWidth="11" strokeLinecap="round" />
        <path d="M156-38H206Q232-38 232-12V12Q232 38 206 38H156Z" fill="#2b66ff" /><path d="M156 14H231Q228 38 206 38H156Z" fill="#1c49c4" />
        <path d="M148-40H168V40H148Z" fill="#ffc21a" /><path d="M148 14H168V40H148Z" fill="#d18f00" />
        <path d="M66-58H196Q208-58 208-48 208-38 196-38H66Q56-38 56-48 56-58 66-58Z" fill="#ffc21a" /><path d="M58-43H206Q203-38 196-38H66Q61-38 58-43Z" fill="#d18f00" />
      </g>
    </svg>
  );
}
