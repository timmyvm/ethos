/*
 * The room's drawing space. Everything is drawn on one 900 by 1600 stage (9:16), and what
 * matters sits inside x 100 to 800, which every phone from 320x568 to 430x932 shows; the rest
 * is there for the crop and the tilt.
 */

const VIEW_W = 900;
const VIEW_H = 1600;
export const VIEW_BOX = `0 0 ${VIEW_W} ${VIEW_H}`;

/** Where the desk's far edge runs. */
export const DESK_EDGE = 1000;

/** How far each layer travels at full tilt, in CSS px. */
export const DEPTH = { wall: 10, door: 16, man: 30, desk: 44, front: 48, pen: 64 } as const;

/** The pen's roll at full tilt, in degrees. */
export const PEN_ROLL = 1.5;
