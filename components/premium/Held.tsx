import type { CSSProperties } from "react";
import { heldShape } from "@/lib/app-store-terms";

/**
 * Words about money that are not known yet, where nothing round them may move when they
 * come: dots as long as they will be, that turn where they will turn, with no word in
 * them to be found, selected or heard. `now` is for a place that has said already that
 * this is a wait (components/ui/Skeleton.tsx).
 */
export const Held = ({ of, now = false }: { of: string; now?: boolean }) => (
  <span aria-hidden className="skeleton skeleton-text tracking-[0.018em] select-none" style={now ? ({ "--skeleton-wait": "0ms" } as CSSProperties) : undefined}>{heldShape(of)}</span>
);
