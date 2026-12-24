/**
 * One resolver for "what is this recording": which prompt, how long, under what
 * conditions, at what XP. The recorder, the analyze route and the results all ask it, so
 * it is one pure function instead of three near copies.
 *
 * A recording is 90 seconds at most. The weekly boss (DECISIONS #13) carries a base
 * multiplier because it is harder, not because it is paid.
 */

import { COLD_TOPICS, weeklyTopic, type ColdTopic } from "./cold-topics";
import { DRILLS, todaysDrill } from "./drills";
import { lessonById, lessonFor } from "@/content/lessons";
import { pathItemById, type PathItem } from "@/content/path";
import type { Pool } from "@/content/portfolio";
import { TRAIT } from "@/content/traits";
import { parsePracticeId, practiceLessonId } from "./lesson-progress";
import { UNKNOWN_POOL } from "./pool";
import {
  clampLevel,
  dailyQuestion,
  gameById,
  gameLessonId,
  gameLevel,
  gameModIds,
  gameXpMultiplier,
  questionById,
  type LevelN,
} from "./games";
import { topicById, TOPIC_SHAPES, type Topic } from "./topics";
import {
  parseMods,
  xpMultiplier,
  type StressMod,
} from "./stress-mods";

export const DAILY_MAX_SECONDS = 90;
/** 30 since 27 Aug (#194, Timothy's call) — 45 wasn't tight enough to
 *  force the compression the mod is there for. */
export const TIGHT_MAX_SECONDS = 30;

/** Boss recordings earn more XP for the same stars — effort, not quality. */
export const BOSS_XP_BASE = 1.5;

type RepKind = "daily" | "boss";

export interface RepConfig {
  kind: RepKind;
  /** Stored on the recording. Boss recordings use `boss:<topicId>`. */
  lessonId: string;
  title: string;
  prompt: string;
  maxSeconds: number;
  mods: StressMod[];
  xpMultiplier: number;
  topic: ColdTopic | null;
  /** Structure tips for the shape of answer being asked for. */
  tips: string[];
  /** The topic itself, when the address names one (`/rep?topic=`). */
  rouletteTopic: Topic | null;
  /** The practice of the old order the address named beside its topic (content/path.ts), where there is one. */
  practice?: PathItem | null;
  /** no-notes: the prompt vanishes the moment recording starts. */
  hidePrompt: boolean;
  crowdNoise: boolean;
  interrupt: boolean;
  /** The game's level (1 to 3, clamped); null for anything that is not a game. */
  level: LevelN | null;
  /**
   * When Demos cuts in, one `[aimLo, forceBy]` window per cut-in, seconds
   * into the take (lib/games.ts GameLevel.cutIns). A game's level names
   * its own; any other take with the interruption on gets the middle of
   * its clock, `defaultCutInWindow`. Empty when nobody cuts in.
   */
  cutIns: [number, number][];
  /** The question shows when Record is pressed, not before (Interview, levels 2 and 3). */
  revealOnRecord: boolean;
}

interface RepConfigInput {
  lesson?: string | null;
  boss?: string | null;
  /**
   * A topic. With a `lesson` it is the one they swapped to: the practice, its
   * tactics and where it is filed stay the lesson's, and only what they talk
   * about changes. Alone, it is a topic of its own and is for no lesson.
   */
  topic?: string | null;
  /**
   * A practice of the old order (content/path.ts), which links in old reminders carry
   * beside its topic: the recorder says its title and its tips. Ignored unless its
   * topic is `topic`.
   */
  item?: string | null;
  /** A game id from the Games tab, with `q` naming the drawn question. */
  game?: string | null;
  q?: string | null;
  /**
   * With a `lesson`, which of its skill's three ways to do it they picked to try
   * (app/practice/[trait]), counting from nought. It leads, and nothing else about
   * the recording changes.
   */
  tip?: string | null;
  /** The game's level, from the link's `level`; clamped to 1 to 3. */
  level?: string | number | null;
  mods?: string | null;
  premium?: boolean;
  /**
   * The person's topic pool (lib/pool.ts, the recorder passes
   * `poolHere()`): a lesson practice whose topic the pool drops speaks
   * on the lesson's stand-in (#492, content/lessons.ts `lessonFor`).
   * Left out, it is `UNKNOWN_POOL`, an age never given, which is school.
   */
  pool?: Pool;
}

/**
 * The interruption's window on a take that names none of its own (a mod
 * in the address, or an extra stacked on a game without a cut-in):
 * the middle fifth of the clock, 40% to 60%, where it always fell.
 */
function defaultCutInWindow(maxSeconds: number): [number, number] {
  return [Math.round(maxSeconds * 0.4), Math.round(maxSeconds * 0.6)];
}

/** The cut-in windows of a take that is not a game's: the default one when it interrupts. */
function plainCutIns(interrupt: boolean, maxSeconds: number): [number, number][] {
  return interrupt ? [defaultCutInWindow(maxSeconds)] : [];
}

/** The fact-check's rule, said on the boss's recording screen: a score may not mark somebody down for what the screen never said. */
export const BOSS_RULE = "Not sure of one? Say so: a wrong fact costs less accuracy that way.";

/**
 * The boss's direction on the recording screen: "Notes are gone. 5 points,
 * from memory.", then its rule. How many there are to cover, because that is
 * what beats it, and not how long there is (#486): the line of dots ends where
 * the time does. The number keeps its unit on its line.
 */
export function bossPrompt(topic: ColdTopic): string {
  return `Notes are gone. ${topic.truth.length}\u00a0points, from memory. ${BOSS_RULE}`;
}

function bossLessonId(topicId: string): string {
  return `boss:${topicId}`;
}

export function topicFromLessonId(lessonId: string | null): ColdTopic | null {
  if (!lessonId?.startsWith("boss:")) return null;
  const id = lessonId.slice(5);
  return COLD_TOPICS.find((t) => t.id === id) ?? null;
}

/**
 * `boss` may be a topic id or the bare flag "1" — the boss screen links
 * with the id so a bookmarked run keeps its topic across the week roll.
 */
export function resolveRepConfig(
  input: RepConfigInput = {},
  now = new Date()
): RepConfig {
  const mods = parseMods(input.mods, { premium: input.premium });
  const has = (effect: StressMod["effect"]) =>
    mods.some((m) => m.effect === effect);

  const tight = has("tight-timer");
  const base = {
    mods,
    hidePrompt: has("hide-prompt"),
    crowdNoise: has("crowd-noise"),
    interrupt: has("interrupt"),
    level: null,
    revealOnRecord: false,
  };
  const plainMax = tight ? TIGHT_MAX_SECONDS : DAILY_MAX_SECONDS;

  /*
   * The boss is the week's benchmark (the games plan, item 16): the same
   * 90 seconds every week, so it runs no mods whatever the link carries,
   * and its number compares with last week's. The reading is over by the
   * time this screen opens, which is what the direction says; the
   * fact-check's rule follows it.
   */
  if (input.boss) {
    const topic =
      COLD_TOPICS.find((t) => t.id === input.boss) ?? weeklyTopic(now);
    return {
      ...base,
      mods: [],
      hidePrompt: false,
      crowdNoise: false,
      interrupt: false,
      kind: "boss",
      lessonId: bossLessonId(topic.id),
      title: topic.title,
      prompt: bossPrompt(topic),
      maxSeconds: DAILY_MAX_SECONDS,
      cutIns: [],
      xpMultiplier: BOSS_XP_BASE,
      topic,
      tips: TOPIC_SHAPES.explain.tips,
      rouletteTopic: null,
    };
  }

  /*
   * A game IS its conditions, and its conditions come WITH it (#194):
   * the staged mods are parsed as entitled, because premium gates the
   * mod PICKER, not the games — reported live as "Demos doesn't cut in"
   * plus the game losing its name and ending like a lesson, both from
   * the entitlement (or its fetch race) silently dropping the staged
   * interruption. User-added extras still respect the entitlement.
   * Staged first so a stacked extra can never squeeze one out of the
   * two-mod cap; the name still never outruns the conditions.
   */
  /*
   * The level (the games plan, item 2) changes only the staging: its own
   * clock, its cut-in windows, when the question shows, and Interview's
   * follow-up at level 3, which stages the interruption. The XP shown
   * here is the level's at full staging; the server pays what actually
   * ran (lib/games.ts `gameXpMultiplier`, Interruption only once he cut in).
   */
  const game = gameById(input.game);
  if (game) {
    const level = clampLevel(input.level);
    const lvl = gameLevel(game, level);
    const stagedIds = gameModIds(game, level);
    const staged = parseMods(
      [
        ...stagedIds,
        ...parseMods(input.mods, { premium: input.premium }).map((m) => m.id),
      ].join(","),
      { premium: true }
    );
    const ran = (id: string) => staged.some((m) => m.id === id);
    if (stagedIds.every(ran)) {
      const q = questionById(game, input.q) ?? dailyQuestion(game, now);
      const stagedHas = (effect: StressMod["effect"]) =>
        staged.some((m) => m.effect === effect);
      const interrupt = stagedHas("interrupt");
      const maxSeconds =
        lvl.capS ??
        (stagedHas("tight-timer") ? TIGHT_MAX_SECONDS : DAILY_MAX_SECONDS);
      return {
        mods: staged,
        hidePrompt: stagedHas("hide-prompt"),
        crowdNoise: stagedHas("crowd-noise"),
        interrupt,
        kind: "daily",
        lessonId: gameLessonId(game, q),
        title: q.prompt,
        prompt: lvl.direction,
        maxSeconds,
        xpMultiplier: gameXpMultiplier(game, level, true, staged),
        topic: null,
        tips: game.tips,
        rouletteTopic: null,
        level,
        cutIns: lvl.cutIns.length
          ? lvl.cutIns.map(([lo, hi]) => [lo, hi] as [number, number])
          : plainCutIns(interrupt, maxSeconds),
        revealOnRecord: lvl.reveal === "record",
      };
    }
  }

  /* A lesson with a topic beside it is that lesson, on another topic (below). */
  const roulette = lessonById(input.lesson) ? null : topicById(input.topic);
  if (roulette) {
    /*
     * An old link can name a practice beside its topic (E52): then the recorder says that
     * practice's title and tips. A topic alone keeps its shape's tips. The recording is
     * the topic's either way (`topic:<id>`).
     */
    const item = pathItemById(input.item);
    const practice = item && item.topicId === roulette.id ? item : null;
    return {
      ...base,
      kind: "daily",
      lessonId: `topic:${roulette.id}`,
      title: roulette.prompt,
      /* The recorder sets this as its heading over the tactics, and a
         heading takes no full stop (#454), as a practice's title has none. */
      prompt: practice ? practice.title : "Sixty to ninety seconds",
      maxSeconds: plainMax,
      cutIns: plainCutIns(base.interrupt, plainMax),
      xpMultiplier: xpMultiplier(mods),
      topic: null,
      tips: practice ? practice.tips : TOPIC_SHAPES[roulette.shape].tips,
      rouletteTopic: roulette,
      practice,
    };
  }

  /*
   * A LESSON PRACTICE, when `lesson` names one of content/lessons.ts
   * and `q` says which of its three. `lessonId` is namespaced so
   * lib/lesson-progress.ts can read the practice back out of the log:
   * there is no progress table, and a counter that can drift from the
   * recordings would.
   */
  /* The lesson as this person is shown it (#492): the same practices,
     ids and mod, a stand-in topic where their pool drops its own. */
  const found = lessonById(input.lesson);
  const lesson = found ? lessonFor(found, input.pool ?? UNKNOWN_POOL) : null;
  if (lesson) {
    const n = Math.min(
      Math.max(1, Number(input.q) || 1),
      lesson.practices.length
    );
    const practice = lesson.practices[n - 1];
    /* Another topic than its own: the lesson's two tactics stand, and the third,
       which is the shape's, is the new topic's shape. */
    const asked = topicById(input.topic);
    const swapped = asked && asked.id !== practice.topicId ? asked : null;
    /* The practice's own mod on top of whatever the screen had on.
       Always the FREE one on a lesson's last practice, so finishing a
       lesson never needs a subscription (#14). */
    const withMod = parseMods(
      [input.mods ?? "", ...(practice.mods ?? [])].join(","),
      { premium: input.premium }
    );
    const picked = /^[012]$/.test(input.tip ?? "") ? TRAIT[lesson.trait].howTo[Number(input.tip)] : undefined;
    const led = (tips: string[]) => (picked ? [picked, ...tips.filter((t) => t !== picked)].slice(0, 3) : tips);
    const tightNow = withMod.some((m) => m.effect === "tight-timer");
    const lessonInterrupt = withMod.some((m) => m.effect === "interrupt");
    const lessonMax = tightNow ? TIGHT_MAX_SECONDS : DAILY_MAX_SECONDS;
    return {
      ...base,
      mods: withMod,
      hidePrompt: withMod.some((m) => m.effect === "hide-prompt"),
      crowdNoise: withMod.some((m) => m.effect === "crowd-noise"),
      interrupt: lessonInterrupt,
      cutIns: plainCutIns(lessonInterrupt, lessonMax),
      kind: "daily",
      lessonId: practiceLessonId(lesson.id, n, swapped?.id),
      title: lesson.title,
      prompt: swapped?.prompt ?? practice.prompt,
      tips: led(swapped ? [...practice.tips.slice(0, 2), TOPIC_SHAPES[swapped.shape].tips[(n - 1) % 3]] : practice.tips),
      maxSeconds: lessonMax,
      xpMultiplier: xpMultiplier(withMod),
      topic: null,
      rouletteTopic: null,
    };
  }

  const drill = input.lesson
    ? (DRILLS.find((d) => d.id === input.lesson) ?? null)
    : todaysDrill(now);

  if (!drill) {
    /* An id nobody knows is namespaced and never guessed at: `practice:<id>` can collide
       with nothing, so no other lesson is credited with it. The prompt is the old order's
       for the day, a real one rather than a blank. */
    const rotation = todaysDrill(now);
    return {
      ...base,
      kind: "daily",
      lessonId: `practice:${input.lesson}`,
      title: rotation.title,
      prompt: rotation.prompt,
      tips: rotation.tips,
      maxSeconds: plainMax,
      cutIns: plainCutIns(base.interrupt, plainMax),
      xpMultiplier: xpMultiplier(mods),
      topic: null,
      rouletteTopic: null,
    };
  }

  return {
    ...base,
    kind: "daily",
    lessonId: drill.id,
    title: drill.title,
    prompt: drill.prompt,
    maxSeconds: plainMax,
    cutIns: plainCutIns(base.interrupt, plainMax),
    xpMultiplier: xpMultiplier(mods),
    topic: null,
    // The lesson's own technique, not the generic shape tips: a lesson
    // that names a target without saying how to hit it is a test.
    tips: drill.tips,
    rouletteTopic: null,
  };
}

/**
 * Which string is the TOPIC and which the heading under it. A lesson or a
 * practice names itself in `title` and puts what you will talk about in
 * `prompt`; a topic by itself, a game question
 * and a boss put the topic in `title` and the direction in `prompt`.
 */
export function recordingText(
  config: Pick<RepConfig, "kind" | "rouletteTopic" | "lessonId" | "title" | "prompt">
): { topic: string; heading: string } {
  const topicFirst =
    config.kind === "boss" ||
    config.rouletteTopic !== null ||
    config.lessonId.startsWith("game:");
  return topicFirst
    ? { topic: config.title, heading: config.prompt }
    : { topic: config.prompt, heading: config.title };
}

/** Query string for a configured recording — one place builds the link. */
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
    if (opts.level != null && clampLevel(opts.level) > 1) {
      q.set("level", String(clampLevel(opts.level)));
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

/**
 * Which recording a /rep address asks for: everything that changes the
 * take or what its screen says (lesson, topic, tip, item, boss, game,
 * question, level, mods), and nothing that only
 * says where to go after it (`back`). The recording screen resets when
 * this changes, and only then.
 */
const REP_KEY_PARAMS = ["lesson", "topic", "tip", "item", "boss", "game", "q", "level", "mods"] as const;

export function repKey(params: { get(k: string): string | null }): string {
  return REP_KEY_PARAMS.map((k) => params.get(k) ?? "").join("|");
}

/**
 * True when `href` is the recording already on screen. Pushing it is a
 * no-op in Next (same route, same key, nothing remounts or resets), so
 * a caller resets in place instead: "Go again" on the address you are on.
 */
export function sameRepScreen(
  href: string,
  current: { get(k: string): string | null }
): boolean {
  const u = new URL(href, "http://ethos.local");
  return u.pathname === "/rep" && repKey(u.searchParams) === repKey(current);
}
