import { repHref } from "./rep-href";
import { RUN_BACK } from "./run-back";
import type { RepairState } from "./streak";

/**
 * The keys on the last screen of a result, and what each one does.
 *
 * The orange key is Continue: out, by way of his tail and at most one ask, to where
 * they came from. It has been Continue on every screen before this one, in the same
 * place, so it never turns into another recording under a thumb on its way out.
 * Today's own recording is the next practice of the skill they are on, so the home
 * it goes to already has the next one on it, and nothing here has to name it.
 *
 * Another recording is the small one under it:
 *   a close finish        Say it again, inside the day's first three.
 *   a win                 somewhere harder, once a day (lib/ride-win.ts).
 *   a game                Another round, while there is one; once the day's free one is
 *                         spent it is in the colour of what costs money, where there is Premium to have.
 * and the orange one only where it is what they are in the middle of:
 *   too short to score    Try again. The way out is under it. It is the only key where that was
 *                         the day's free round of a Premium game.
 *   the day after a miss  One more keeps the run (lib/streak.ts repairState), and that is the title.
 *   a lesson, walked      its next practice, when they came from its own page.
 *
 * After words the support line came up for there is the way home, and nothing else: Today, or Games
 * after a game, wherever they had come from. The page of a skill opens on the number the recording
 * made and can say "That's better" with his arms up, and it is never told what was said.
 */
export type Does =
  /** out: his tail, at most one ask, then there */
  | { do: "leave"; href: string }
  /** the same topic again, in place */
  | { do: "again" }
  /** another recording, straight there */
  | { do: "go"; href: string }
  /** the same game, a question they have not had lately */
  | { do: "round" }
  /** the day's free round is spent: what Premium would add */
  | { do: "premium" };

interface Way { label: string; does: Does; /** it goes further in, so it is a small key; without it, it is a way out, in grey words (components/result/Under.tsx) */ further?: true }
interface WayOn {
  key: Way;
  /** the one under it, only where there is a second thing worth offering */
  quiet: Way | null;
  /** why, over the key */
  line: string | null;
}

/** The tap on the day after a miss, once its first recording of 20+ words is in (closure.md row 14). */
export const ONE_MORE = "One more";
/** What the second recording does that day, by the run it keeps: it is the title of the record it would go on (lib/groove-note.ts). */
export const oneMoreLine = (run: number) => `One more keeps your ${run}\u00a0days`;

export function wayOn(p: {
  scorable: boolean;
  /** words the support line came up for */
  heavy: boolean;
  /** something can be bought where this is running (lib/use-on-sale.ts) */
  onSale?: boolean;
  /** nobody has an account yet. One recording is theirs, so nothing here offers another. */
  guest: boolean;
  game: { /** the day's free round of a Premium game was this one */ spent: boolean } | null;
  boss: boolean;
  /** the day after a miss, as this recording left it */
  repair: RepairState | null;
  /** a slip or two off the next star, or a whisker under their usual (closeFinish) */
  close: boolean;
  /** after a win, once a day: somewhere harder (lib/ride-win.ts) */
  ride: { tap: string; href: string } | null;
  /** walking a lesson from its own page: which it is, how many it has, and the one after this */
  walk: { lesson: string; of: number; next: number | null; back: string } | null;
  /** where they came from, when that was not Today */
  from: string | null;
}): WayOn {
  const out: Does = { do: "leave", href: p.from ?? (p.game ? "/games" : "/") };
  const on: Way = { label: "Continue", does: out };
  const only = (key: Way): WayOn => ({ key, quiet: null, line: null });

  if (p.heavy) return only({ label: "Continue", does: { do: "leave", href: p.game ? "/games" : "/" } });
  /* the day's free round of a Premium game was this one, however short: "Try again" would only take them to Games to be told so */
  if (!p.scorable && p.game?.spent) return only({ label: out.href === "/games" ? "Back to Games" : "Continue", does: out });
  if (!p.scorable) return { key: { label: "Try again", does: { do: "again" } }, quiet: { label: "Leave it", does: out }, line: null };
  if (p.guest) return only(on);
  if (p.game) return { key: on, quiet: !p.game.spent ? { label: "Another round", does: { do: "round" }, further: true } : p.onSale ? { label: "Another round", does: { do: "premium" }, further: true } : null, line: null };
  if (p.boss) return only(on);
  if (p.walk?.next) {
    const { lesson, of, next, back } = p.walk;
    return {
      key: { label: `Practice ${next} of ${of}`, does: { do: "go", href: repHref({ lesson, q: String(next), back }) } },
      quiet: { label: "Done for now", does: out },
      line: null,
    };
  }
  if (p.repair?.counted === 1) {
    return { key: { label: ONE_MORE, does: { do: "again" } }, quiet: { label: "Done for today", does: out }, line: oneMoreLine(p.repair.run) };
  }
  if (p.close) return { key: on, quiet: { label: RUN_BACK, does: { do: "again" }, further: true }, line: null };
  return { key: on, quiet: p.ride ? { label: p.ride.tap, does: { do: "leave", href: p.ride.href }, further: true } : null, line: null };
}

/**
 * The lesson somebody is walking: the recording was one of its practices and
 * they came from its own page. Today's recording is filed under a lesson too
 * (`lesson:<id>:<n>`), and that one goes home.
 */
export function walked(p: { lesson: { id: string; practices: readonly unknown[] } | null; practice: number | null; back: string | null; /** its practices that have a recording, this one with them */ done: readonly number[] }): { lesson: string; of: number; next: number | null; back: string } | null {
  if (!p.lesson || p.practice === null || !p.back || !/^\/lessons\/[^/?#]+/.test(p.back)) return null;
  const of = p.lesson.practices.length;
  /* the next after this one that has none yet, else any that has none */
  const open = Array.from({ length: of }, (_, i) => i + 1).filter((n) => n !== p.practice && !p.done.includes(n));
  const next = open.find((n) => n > p.practice!) ?? open[0] ?? null;
  return { lesson: p.lesson.id, of, next, back: p.back };
}
