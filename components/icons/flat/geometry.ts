/**
 * The flat set in one place: the stat drawings, for the readers that need
 * them all (the export script, the workbench at app/workbench/icons,
 * tests). The method and the primitives are in primitives.ts. The
 * lessons' objects left the set in #559 (scripts/draw-lesson-glyphs.mjs).
 */
import { drawingMarkup } from "./primitives";
import { STAT_ICONS } from "./stat-drawings";

export * from "./primitives";
export { STAT_ICONS, STAT_FLAT_KINDS, type StatFlatKind } from "./stat-drawings";

export const FLAT_ICONS = { ...STAT_ICONS } as const;
export type FlatKind = keyof typeof FLAT_ICONS;
export const FLAT_KINDS = Object.keys(FLAT_ICONS) as FlatKind[];

/**
 * The whole icon as one SVG string, its colours read from CSS variables
 * (`--fi-<kind>-<role>`), clip ids prefixed with `uid`. Every layer the
 * size keeps is drawn (under 24px the light leaves).
 */
export function iconMarkup(kind: FlatKind, size: number, uid: string): string {
  return drawingMarkup(kind, FLAT_ICONS[kind], size, uid);
}
