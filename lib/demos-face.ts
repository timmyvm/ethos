/**
 * Where each pose's eyes and closed mouth are (#531), as boxes in % of
 * its square [x, y, w, h]: the lids blink over the eyes, and the mouth
 * opens while he talks. Written by scripts/place-elephant.py; do not edit.
 */
export type FaceBox = readonly [number, number, number, number];
export type Face = { eyes: readonly FaceBox[]; mouth: FaceBox | null };

export const FACE: Readonly<Record<string, Face>> = {
  hello: { eyes: [[42.8, 26.8, 8.6, 10.0], [63.3, 26.6, 7.1, 9.3]], mouth: [46.1, 41.0, 8.5, 6.0] },
  wave: { eyes: [[40.2, 23.0, 8.8, 10.1], [60.7, 21.4, 7.2, 9.5]], mouth: null },
  speaking: { eyes: [[42.9, 26.8, 8.7, 10.0], [63.4, 26.6, 7.1, 9.3]], mouth: null },
  celebrate: { eyes: [], mouth: null },
  listening: { eyes: [[39.6, 24.5, 9.0, 9.8], [58.0, 30.9, 8.0, 9.2]], mouth: null },
  clock: { eyes: [[42.8, 26.8, 8.6, 10.0], [63.4, 26.6, 7.0, 9.3]], mouth: [46.1, 41.0, 8.5, 6.0] },
  clipboard: { eyes: [[42.8, 26.7, 8.6, 10.1], [63.3, 26.6, 7.1, 9.3]], mouth: [46.1, 41.0, 8.5, 6.1] },
  fingers: { eyes: [[42.8, 26.8, 8.6, 10.0], [63.3, 26.6, 7.1, 9.3]], mouth: [46.0, 41.0, 8.6, 6.0] },
  telescope: { eyes: [], mouth: null },
  mic: { eyes: [[42.7, 26.8, 8.7, 10.1], [63.3, 26.6, 7.1, 9.3]], mouth: null },
  headphones: { eyes: [[42.7, 32.0, 8.6, 4.4], [61.3, 32.1, 7.6, 3.9]], mouth: [46.2, 41.1, 8.4, 5.9] },
  master: { eyes: [[42.8, 26.8, 8.6, 10.0], [63.3, 26.6, 7.1, 9.3]], mouth: [46.1, 41.0, 8.5, 6.0] },
};

/**
 * The master split for the recording screen (public/demos-parts/): the
 * body, and the ears in 6 frames from rest to fully listening
 * (a 24 degree lift, 30% wider),
 * cropped to EARS_BOX, in % of the square [x, y, w, h]: it reaches past
 * the square (a fanned ear does), so x and y may be below 0.
 */
export const EAR_FRAMES = 6;
export const EARS_BOX = [5.57, -0.98, 88.77, 51.17] as const;
