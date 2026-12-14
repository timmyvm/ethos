/**
 * The kit's recorded layers (plan 5.1): the one sample the palette lays
 * under a recipe (`Recipe.layers`, lib/sound-recipes.ts), where the site
 * serves it, its level, and where it came from. Everything else the app
 * plays is synthesised in lib/sound.ts.
 *
 * `air` is the huge tier's shimmer (boss, mastered, the century and the
 * year): half a second of high bells, made for Ethos by a standalone
 * script and nothing else. Its path carries the first eight hex digits
 * of the file's SHA-256, so a re-cut is a new path and the service
 * worker's cache-first copy never goes stale.
 *
 * Until the player decodes it (lib/sound.ts), or when the fetch or the
 * decode fails, a recipe plays without its layer: its own notes are the
 * floor.
 */

import type { SampleId } from "./sound-recipes";

export type Sample = {
  /** Where the site serves it, content-hashed. */
  url: string;
  /** Its level before the layer's own `gainDb`. */
  gainDb: number;
  /** Where it came from, and what it may be used for. */
  licence: string;
};

export const SAMPLES: Record<SampleId, Sample> = {
  air: {
    url: "/sound/air.7802d307.mp3",
    gainDb: 0,
    licence: "original to Ethos; docs/sound-src/air.py run whole (seed 571); no samples, no reference audio",
  },
};
