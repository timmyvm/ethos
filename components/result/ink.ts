import type { Ink } from "@/lib/score-view";

/** A skill's own colour, as words are set in it (lib/life.ts SKILLS). */
export const INK: Record<Ink, string> = { pink: "var(--pink-ink)", blue: "var(--blue-ink)", amber: "var(--amber-ink)", teal: "var(--teal-ink)", violet: "var(--violet-ink)", ink: "var(--ink)" };
