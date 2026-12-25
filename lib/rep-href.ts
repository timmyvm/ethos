/**
 * The recorder's addresses, and nothing else: what every page may have to link to a recording,
 * without the lessons and the topics that lib/rep-config.ts reads an address back with
 * (lib/client-bundle.test.ts holds that no page carries those).
 */

import { parsePracticeId } from "./lesson-progress";

/** As lib/games.ts has it, which would bring the games: one of a game's three levels. */
const levelOf = (n: unknown): 1 | 2 | 3 => { const v = Math.floor(Number(n)); return v >= 3 ? 3 : v === 2 ? 2 : 1; };

/** Query string for a configured recording: one place builds the link. */
export function repHref(opts: {
  lesson?: string;
  boss?: string;
  /** With a `lesson`, the topic they swapped to; alone, a topic for no lesson. */
  topic?: string;
  /** A practice of the old order, with its `topic`. */
  item?: string;
  game?: string;
  /** The drawn question, so a shared game link repeats the same recording. */
  q?: string;
  /** With a `lesson`, which of its skill's three ways they picked to try, from nought. */
  tip?: number;
  /** A game's level. Level 1 is the default and is left off the link. */
  level?: number;
  mods?: string[];
  /** Where the recorder hands them back to (#258): a lesson, so that it can show what the recording changed. */
  back?: string;
  /**
   * Opened ready to record (#431): Talk on Today, and the reminder. The screen shows the
   * topic, one tactic and Record. Never part of the recording.
   */
  ready?: boolean;
  /**
   * Their very first recording: no count of what is left, no Video switch, and
   * Not now goes home. Never part of the take.
   */
  first?: boolean;
}): string {
  const q = new URLSearchParams();
  if (opts.boss) q.set("boss", opts.boss);
  else if (opts.game) {
    q.set("game", opts.game);
    if (opts.q) q.set("q", opts.q);
    if (opts.level != null && levelOf(opts.level) > 1) {
      q.set("level", String(levelOf(opts.level)));
    }
  } else if (opts.lesson) {
    q.set("lesson", opts.lesson);
    /* A lesson practice carries WHICH of its three. `q` used to be
       bound to the game branch alone, so a lesson could only ever
       send its first. */
    if (opts.q) q.set("q", opts.q);
    if (opts.topic) q.set("topic", opts.topic);
    if (opts.tip !== undefined) q.set("tip", String(opts.tip));
  } else if (opts.topic) {
    q.set("topic", opts.topic);
    if (opts.item) q.set("item", opts.item);
  }
  if (opts.mods?.length) q.set("mods", opts.mods.join(","));
  if (opts.back) q.set("back", opts.back);
  if (opts.ready) q.set("ready", "1");
  if (opts.first) q.set("first", "1");
  const s = q.toString();
  return s ? `/rep?${s}` : "/rep";
}

/** Where to make one again that came to nothing. All that is left of it is what it was filed as. */
export function againHref(filed: string | null | undefined): string {
  const practice = parsePracticeId(filed);
  if (practice) return repHref({ lesson: practice.lessonId, q: String(practice.practice), topic: practice.topicId, ready: true, back: "/" });
  const [kind, id, q] = (filed ?? "").split(":");
  if (kind === "topic" && id) return repHref({ topic: id, ready: true, back: "/" });
  if (kind === "game" && id) return repHref({ game: id, q, back: "/" });
  /* a boss is read before it is said, and these two begin on a page of their own */
  return { boss: "/boss?from=today", "hostile-take": "/hostile", upload: "/upload" }[kind] ?? repHref({ ready: true, back: "/" });
}
