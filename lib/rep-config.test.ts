import { LESSONS } from "@/content/lessons";
import { describe, expect, it } from "vitest";
import { TRAIT } from "@/content/traits";
import { lessonById } from "@/content/lessons";
import { topicById } from "./topics";
import {
  BOSS_XP_BASE,
  DAILY_MAX_SECONDS,
  TIGHT_MAX_SECONDS,
  repKey,
  sameRepScreen,
  resolveRepConfig,
  topicFromLessonId,
} from "./rep-config";
import { againHref, repHref } from "./rep-href";
import {
  MAX_XP_MULTIPLIER,
  parseMods,
  xpMultiplier,
} from "./stress-mods";

const NOW = new Date(2026, 7, 9, 12);
const topicOfPractice = (lesson: string, n: number) => lessonById(lesson)!.practices[n - 1].topicId;

describe("resolveRepConfig", () => {
  it("falls back to the daily rotation", () => {
    const c = resolveRepConfig({}, NOW);
    expect(c.kind).toBe("daily");
    expect(c.maxSeconds).toBe(DAILY_MAX_SECONDS);
    expect(c.xpMultiplier).toBe(1);
    expect(c.topic).toBeNull();
  });

  it("honours a requested lesson", () => {
    expect(resolveRepConfig({ lesson: "h2" }, NOW).title).toBe(
      "Land the ending"
    );
  });

  /* Today's other topic: the lesson, its practice and its two tactics stay, and only
     what they talk about changes (lib/next-practice.ts talkHref). */
  it("keeps a lesson and takes the topic beside it, filed under both", () => {
    const own = resolveRepConfig({ lesson: "the-landing", q: "2", pool: "all" }, NOW);
    const other = resolveRepConfig({ lesson: "the-landing", q: "2", topic: "t212", pool: "all" }, NOW);
    expect(own.lessonId).toBe("lesson:the-landing:2");
    expect(other).toMatchObject({ lessonId: "lesson:the-landing:2:t212", title: own.title, kind: own.kind, maxSeconds: own.maxSeconds, prompt: topicById("t212")!.prompt });
    expect(other.tips).toHaveLength(3);
    expect(other.tips.slice(0, 2)).toEqual(own.tips.slice(0, 2));
  });
  it("takes no notice of a topic beside a lesson that is not one, or is the practice's own", () => {
    const own = resolveRepConfig({ lesson: "the-landing", q: "2", pool: "all" }, NOW);
    for (const topic of ["t9999", "", "constructor", own.lessonId, topicOfPractice("the-landing", 2)]) {
      expect(resolveRepConfig({ lesson: "the-landing", q: "2", topic, pool: "all" }, NOW)).toMatchObject({ lessonId: own.lessonId, prompt: own.prompt });
    }
    /* nor beside a lesson that is not one: a topic by itself is a topic */
    expect(resolveRepConfig({ topic: "t212", pool: "all" }, NOW).lessonId).toBe("topic:t212");
  });

  it("ignores an unknown lesson instead of erroring", () => {
    expect(resolveRepConfig({ lesson: "nope" }, NOW).kind).toBe("daily");
  });

  it("builds a boss rep with a boss lesson id", () => {
    const c = resolveRepConfig({ boss: "crispr" }, NOW);
    expect(c.kind).toBe("boss");
    expect(c.lessonId).toBe("boss:crispr");
    expect(c.topic?.id).toBe("crispr");
    expect(c.xpMultiplier).toBe(BOSS_XP_BASE);
  });

  it("round-trips the boss lesson id back to a topic", () => {
    expect(topicFromLessonId("boss:jevons")?.title).toBe("The Jevons paradox");
    expect(topicFromLessonId("f1")).toBeNull();
    expect(topicFromLessonId(null)).toBeNull();
  });

  it("keeps a link's own mod on a lesson's practice, and the practice's beside it", () => {
    const lesson = LESSONS[0];
    const plain = resolveRepConfig({ lesson: lesson.id, q: "1", mods: "tight", premium: true }, NOW);
    expect(plain.mods.map((m) => m.id)).toEqual(["tight"]);
    const last = lesson.practices.length;
    expect(resolveRepConfig({ lesson: lesson.id, q: String(last), mods: "tight", premium: true }, NOW).mods.map((m) => m.id)).toEqual(["tight", ...(lesson.practices[last - 1].mods ?? [])]);
  });

  it("drops premium mods without an entitlement", () => {
    const free = resolveRepConfig({ mods: "tight,no-notes" }, NOW);
    expect(free.maxSeconds).toBe(DAILY_MAX_SECONDS);
    expect(free.hidePrompt).toBe(true);
    expect(free.mods.map((m) => m.id)).toEqual(["no-notes"]);
  });

  it("applies premium mod effects when entitled", () => {
    const c = resolveRepConfig(
      { mods: "tight,crowd", premium: true },
      NOW
    );
    expect(c.maxSeconds).toBe(TIGHT_MAX_SECONDS);
    expect(c.crowdNoise).toBe(true);
    expect(c.xpMultiplier).toBe(2.25);
  });

  /* The games plan, item 16: the boss is the week's benchmark, the same
     90 seconds every week, so a link's mods never reach it. (It used to
     stack them with the boss's ×1.5 under the ceiling.) */
  it("runs the boss with no mods, whatever the link carries", () => {
    const c = resolveRepConfig(
      { boss: "crispr", mods: "interrupt,tight,crowd,no-notes", premium: true },
      NOW
    );
    expect(c.mods).toEqual([]);
    expect(c.maxSeconds).toBe(DAILY_MAX_SECONDS);
    expect(c.interrupt).toBe(false);
    expect(c.hidePrompt).toBe(false);
    expect(c.crowdNoise).toBe(false);
    expect(c.cutIns).toEqual([]);
    expect(c.xpMultiplier).toBe(BOSS_XP_BASE);
    expect(c.prompt.replace(/ /g, " ")).toBe(
      "Notes are gone. 4 points, from memory. Not sure of one? Say so: a wrong fact costs less accuracy that way."
    );
  });
});

describe("parseMods", () => {
  it("returns nothing for empty input", () => {
    expect(parseMods(null)).toEqual([]);
    expect(parseMods("")).toEqual([]);
  });

  it("drops unknown ids and duplicates", () => {
    const mods = parseMods("no-notes,fake,no-notes", { premium: true });
    expect(mods.map((m) => m.id)).toEqual(["no-notes"]);
  });

  it("caps the stack at two", () => {
    const mods = parseMods("no-notes,tight,crowd,interrupt", {
      premium: true,
    });
    expect(mods).toHaveLength(2);
  });

  it("never exceeds the multiplier ceiling", () => {
    const mods = parseMods("interrupt,tight", { premium: true });
    expect(xpMultiplier(mods, 2)).toBe(MAX_XP_MULTIPLIER);
  });
});

describe("the way of doing it somebody picked (app/practice/[trait])", () => {
  const at = (tip: string | null) => resolveRepConfig({ lesson: "the-landing", q: "2", tip });
  it("leads the three, and changes nothing else about the recording", () => {
    const own = at(null);
    for (const tip of ["0", "1", "2"]) {
      const c = at(tip);
      expect(c.tips[0]).toBe(TRAIT.pause.howTo[Number(tip)]);
      expect(new Set(c.tips).size).toBe(3);
      expect({ ...c, tips: null }).toEqual({ ...own, tips: null });
    }
  });
  it("is one of the skill's three or nothing", () => {
    for (const none of [null, "", "3", "-1", "01", "x"]) expect(at(none), String(none)).toEqual(at(null));
  });
});

describe("repHref", () => {
  it("links a bare daily rep", () => {
    expect(repHref({})).toBe("/rep");
  });

  it("links a lesson's practice on another topic, and says when it is somebody's first ever", () => {
    expect(repHref({ lesson: "the-landing", q: "2" })).toBe("/rep?lesson=the-landing&q=2");
    expect(repHref({ lesson: "the-landing", q: "2", topic: "t212" })).toBe("/rep?lesson=the-landing&q=2&topic=t212");
    expect(repHref({ lesson: "the-landing", q: "1", first: true })).toBe("/rep?lesson=the-landing&q=1&first=1");
    /* which is how the screen opens, and no part of which recording it is; the topic is */
    const key = (h: string) => repKey(new URL(h, "http://x").searchParams);
    expect(key(repHref({ lesson: "the-landing", q: "1", first: true, ready: true, back: "/" }))).toBe(key(repHref({ lesson: "the-landing", q: "1" })));
    expect(key(repHref({ lesson: "the-landing", q: "1", topic: "t212" }))).not.toBe(key(repHref({ lesson: "the-landing", q: "1" })));
  });

  it("prefers the boss over a lesson", () => {
    expect(repHref({ boss: "crispr", lesson: "f1" })).toBe("/rep?boss=crispr");
  });

  it("links a game with its drawn question", () => {
    expect(repHref({ game: "qa", q: "qa3" })).toBe("/rep?game=qa&q=qa3");
    expect(repHref({ game: "rush", topic: "t1" })).toBe("/rep?game=rush");
  });

  it("carries a game's level past 1, clamped, and only on a game", () => {
    expect(repHref({ game: "qa", q: "qa3", level: 2 })).toBe("/rep?game=qa&q=qa3&level=2");
    expect(repHref({ game: "qa", q: "qa3", level: 9 })).toBe("/rep?game=qa&q=qa3&level=3");
    expect(repHref({ game: "qa", q: "qa3", level: 1 })).toBe("/rep?game=qa&q=qa3");
    expect(repHref({ lesson: "f1", level: 2 })).toBe("/rep?lesson=f1");
  });

  it("carries mods", () => {
    expect(repHref({ lesson: "f1", mods: ["no-notes", "tight"] })).toBe(
      "/rep?lesson=f1&mods=no-notes%2Ctight"
    );
  });
});

/* A recording nobody was heard in is not kept. The strip that says so offers it again, from what it was filed as. */
describe("againHref: the recorder, on what one that came to nothing was about", () => {
  it("is the same practice, on the topic they had swapped to", () => {
    expect(againHref("lesson:the-landing:2")).toBe("/rep?lesson=the-landing&q=2&back=%2F&ready=1");
    expect(againHref("lesson:the-landing:2:t212")).toBe("/rep?lesson=the-landing&q=2&topic=t212&back=%2F&ready=1");
    expect(againHref("topic:t9")).toBe("/rep?topic=t9&back=%2F&ready=1");
    expect(againHref("game:qa:qa3")).toBe("/rep?game=qa&q=qa3&back=%2F");
  });
  it("is the page it began on where that is not the recorder", () => {
    /* read first, then said */
    expect(againHref("boss:crispr")).toBe("/boss?from=today");
    expect(againHref("hostile-take")).toBe("/hostile");
    expect(againHref("upload")).toBe("/upload");
  });
  it("still opens the recorder when nothing is known", () => {
    for (const filed of [null, undefined, "", "practice:whatever", "f1"]) expect(againHref(filed)).toBe("/rep?back=%2F&ready=1");
  });
});

describe("repKey and sameRepScreen (Go again)", () => {
  const here = (s: string) => new URLSearchParams(s);

  it("keys on mods too, so dropping or changing them is a new screen", () => {
    expect(repKey(here("lesson=f1&mods=tight"))).not.toBe(
      repKey(here("lesson=f1"))
    );
  });

  it("keys on a game's level, so another level is another screen", () => {
    expect(repKey(here("game=qa&q=qa1&level=2"))).not.toBe(repKey(here("game=qa&q=qa1")));
    expect(sameRepScreen(repHref({ game: "qa", q: "qa1", level: 2 }), here("game=qa&q=qa1&level=2"))).toBe(true);
  });

  it("keys on the way of doing it they picked, so another one is another screen", () => {
    expect(repKey(here("lesson=the-landing&q=1&tip=2"))).not.toBe(repKey(here("lesson=the-landing&q=1")));
    expect(sameRepScreen(repHref({ lesson: "the-landing", q: "1", tip: 2 }), here("lesson=the-landing&q=1&tip=2"))).toBe(true);
  });

  it("ignores where the recording hands back to", () => {
    expect(repKey(here("lesson=f1&back=%2Flessons%2Fx"))).toBe(
      repKey(here("lesson=f1"))
    );
  });

  it("knows a push to the address already on screen goes nowhere", () => {
    expect(sameRepScreen(repHref({ lesson: "f1" }), here("lesson=f1"))).toBe(true);
    expect(sameRepScreen(repHref({ lesson: "p3" }), here("lesson=f1"))).toBe(false);
    expect(
      sameRepScreen(repHref({ lesson: "f1" }), here("lesson=f1&mods=tight"))
    ).toBe(false);
    expect(sameRepScreen("/", here("lesson=f1"))).toBe(false);
    expect(sameRepScreen("/games", here(""))).toBe(false);
  });
});
