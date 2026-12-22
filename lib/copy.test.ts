import { readdirSync, readFileSync, statSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { DRILLS } from "./drills";
import { ACCOUNT_LINE, PLAN_COPY, QUESTIONS } from "./onboarding";
import { INTERVIEW, ROOM_COPY } from "./room-script";
import { AGE_BANDS, CONTEXTS, GOALS, LEVELS, PAINS } from "@/content/portfolio";
import { UNITS } from "./path";
import { SHOP, SHOP_PICTURE } from "./shop";

/**
 * Copy rules, asserted rather than remembered (decisions 11 Aug, §8).
 *
 * "Confidence" is banned from all copy: every competitor uses it, it's
 * the vaguest possible promise, and it names the outcome rather than the
 * thing being trained. A ban that lives only in a document comes back
 * the first time someone writes a paywall headline in a hurry.
 */
const ROOTS = ["app", "components"];

function tsxFiles(dir: string): string[] {
  return readdirSync(dir).flatMap((entry) => {
    const full = join(dir, entry);
    if (statSync(full).isDirectory()) return tsxFiles(full);
    return full.endsWith(".tsx") ? [full] : [];
  });
}

/**
 * Reduce a file to roughly what a user reads. Comments come out (the
 * ban is on copy, and the reason for the ban has to be writable next to
 * the code enforcing it), and so do the places the stem is an
 * identifier: `coach.dimensions.confidence.score`, or `confidence:` as
 * an object or type key. The Index dimension keeps its key everywhere —
 * §8 governs the label, not the schema.
 */
function copyOnly(source: string): string {
  return source
    .replace(/\/\*[\s\S]*?\*\//g, "")
    .replace(/^\s*\/\/.*$/gm, "")
    .replace(/\.\s*confiden\w*/gi, "")
    .replace(/\bconfiden\w*\s*:/gi, "");
}

describe("banned words", () => {
  const files = ROOTS.flatMap(tsxFiles);

  it("has files to check (so a bad glob can't pass silently)", () => {
    expect(files.length).toBeGreaterThan(20);
  });

  for (const file of files) {
    it(`keeps "confidence" out of ${file}`, () => {
      const found = copyOnly(readFileSync(file, "utf8")).match(/confiden\w*/i);
      expect(found?.[0] ?? null).toBeNull();
    });
  }
});

/**
 * COPY-RULES.md, asserted rather than remembered.
 *
 * **No em dash reaches the user.** It was the house's favourite mark and
 * that was the problem: thirteen of them on the rep screen alone, which
 * is a tic, and a tic is what "written by a language model" reads like.
 * Zero is a rule anyone can check; "one per screen" was a rule that
 * needed a spreadsheet. Full stops, commas and colons do the work, and
 * they're shorter (DECISIONS #154).
 *
 * The same ban is written into the coach's system prompt, since half the
 * copy in a finished rep is generated.
 *
 * Counting is conservative. Comments come out, including trailing ones,
 * because the reason for a rule has to be writable next to the code
 * enforcing it. And a dash only counts as prose when whitespace and a
 * word surround it, so `{coins ?? "—"}` stays legal: a number nobody
 * could read is a dash in every style guide there is.
 */
const PROSE_EM_DASH = /[A-Za-z0-9,;:)"'’]\s+—\s+\S/g;

/** Copy lives in lib too: drills, coaching, the pause notes. */
const COPY_ROOTS = ["app", "components", "lib"];

function sourceFiles(dir: string): string[] {
  return readdirSync(dir).flatMap((entry) => {
    const full = join(dir, entry);
    if (statSync(full).isDirectory()) return sourceFiles(full);
    if (full.endsWith(".test.ts") || full.endsWith(".test.tsx")) return [];
    return full.endsWith(".tsx") || full.endsWith(".ts") ? [full] : [];
  });
}

/** `copyOnly`, plus trailing `// …` comments on a line of code. */
function proseOnly(source: string): string {
  return copyOnly(source).replace(/\s+\/\/(?![^\n]*["'`]).*$/gm, "");
}

describe("copy rules", () => {
  const files = COPY_ROOTS.flatMap(sourceFiles);

  it("has files to check (so a bad glob can't pass silently)", () => {
    expect(files.length).toBeGreaterThan(60);
  });

  for (const file of files) {
    it(`keeps em dashes out of ${file}`, () => {
      const found = proseOnly(readFileSync(file, "utf8")).match(PROSE_EM_DASH);
      expect(found ?? []).toEqual([]);
    });
  }

  it("says the mantra once per screen or not at all", () => {
    for (const file of files) {
      const hits = copyOnly(readFileSync(file, "utf8")).match(/never money/gi);
      expect(hits?.length ?? 0).toBeLessThanOrEqual(1);
    }
  });

  it("tells the coach the same thing", () => {
    const prompt = readFileSync("lib/coach.ts", "utf8");
    expect(prompt).toMatch(/NEVER use an em dash/);
  });
});

/**
 * DECISIONS #164 — "rep" left the interface. Timothy's call: the word
 * was gym-brand shorthand the user had to be taught, and the teaching
 * text went with it (#163). Lessons, recordings and plain time do the
 * naming now; the identifiers (repHref, RepRow) keep the word because
 * nobody reads them aloud.
 *
 * Scans prose only: string literals and JSX text that contain a space,
 * skipping path-like strings ("/rep?lesson=f1" is a URL, not copy).
 */
describe("retired vocabulary", () => {
  const files = COPY_ROOTS.flatMap(sourceFiles);

  /**
   * JSX entities carry a semicolon (`today&apos;s`), and the code filter
   * below rejects anything holding one — so every apostrophe in the
   * interface was hiding its whole sentence from these tests. That is
   * how "← Back to today's drill" sat on the floor through two passes
   * that were looking for exactly that word.
   */
  function decode(s: string): string {
    return s
      .replace(/&apos;|&#39;/g, "'")
      .replace(/&quot;/g, '"')
      .replace(/&amp;/g, "&")
      .replace(/&mdash;|&ndash;/g, "-")
      .replace(/&nbsp;/g, " ");
  }

  function proseStrings(source: string): string[] {
    const src = decode(copyOnly(source));
    const out: string[] = [];
    const literal = /(["'`])((?:\\.|(?!\1)[\s\S])*?)\1/g;
    // JSX text runs are bounded by tags OR interpolation braces, so
    // "{reps.length} reps." can't hide its tail behind the expression.
    const jsxText = /[>}]\s*([^<>{}]+?)\s*[<{]/g;
    for (const re of [literal, jsxText]) {
      let m;
      while ((m = re.exec(src))) {
        // Interpolations read as one word of prose ("${n} reps" is
        // prose); code fragments the JSX regex catches are rejected by
        // their punctuation. A copy string carrying `=` or parens slips
        // this net, which is the accepted cost of no false alarms.
        const s = (m[2] ?? m[1]).trim().replace(/\$\{[^}]*\}/g, "N");
        if (!s.includes(" ") || /[(){};=[\]<]|&&|\?\./.test(s)) continue;
        if (!s.includes("/")) out.push(s);
      }
    }
    return out;
  }

  for (const file of files) {
    it(`keeps "rep" out of ${file}`, () => {
      const hits = proseStrings(readFileSync(file, "utf8")).filter((s) =>
        /\breps?\b/i.test(s)
      );
      expect(hits).toEqual([]);
    });
  }

  /*
   * The whole gym register, not just the one word (CLAUDE.md, the one
   * banned thing). Ethos is not a gym, a workout, a drill or training:
   * the words are practice, lesson, recording, session, the road, the
   * floor. "rep" already had a test and the other four did not, so they
   * came back one at a time — a "training log" in the log's empty
   * state, a "not training" in the mod picker, a shop item called
   * "in training". Same prose-only scan, same reason.
   *
   * "Model training" survives: it is what the privacy page is actually
   * talking about, and no reader hears a gym in it.
   */
  const GYM = /\b(gyms?|workouts?|drills?|training)\b/i;

  /*
   * And the verb (you-1): "Trains deciding before speaking." sat on
   * Settings because the scan above only knew the noun. "Train" about a
   * model ("never used to train a model") is the privacy page talking
   * about machine learning, not a gym, and stays legal.
   */
  const TRAIN = /\btrain(?:s|ed)?\b/i;
  const MODEL_SENSE = /\b(models?|AI|machine learning)\b/i;
  const gymWords = (s: string) =>
    (GYM.test(s) && !/model training/i.test(s)) || (TRAIN.test(s) && !MODEL_SENSE.test(s));

  it("catches the verb as well as the noun", () => {
    expect(gymWords("30 seconds of think-time. Trains deciding before speaking.")).toBe(true);
    expect(gymWords("The road trains it.")).toBe(true);
    expect(gymWords("You trained for this.")).toBe(true);
    expect(gymWords("Your recordings never train a model.")).toBe(false);
    expect(gymWords("The train left.")).toBe(true); // a noun, still not our word
    expect(gymWords("Constrained, strained, trainee")).toBe(false);
  });

  /*
   * The prompts too (CLAUDE.md: not in the interface, the docs, the
   * marketing, THE PROMPTS, or your own reasoning). Half the copy in a
   * finished recording is generated, so a model told it works for "a
   * daily speech gym" writes gym copy back into the product — which is
   * exactly what `lib/hostile-server.ts` had been doing.
   */
  it("never tells a model that Ethos is a gym", () => {
    for (const file of ["lib/coach.ts", "lib/accuracy.ts", "lib/hostile-server.ts", "lib/words-server.ts"]) {
      const source = readFileSync(file, "utf8");
      // Prompts are template literals; the ban is on what they SAY.
      const prompts = [...source.matchAll(/`([^`]{120,})`/g)].map((m) => m[1]);
      expect(prompts.length).toBeGreaterThan(0);
      for (const prompt of prompts) {
        expect([file, prompt.match(GYM)?.[0] ?? null]).toEqual([file, null]);
      }
    }
  });

  for (const file of files) {
    it(`keeps the gym out of ${file}`, () => {
      const hits = proseStrings(readFileSync(file, "utf8")).filter(gymWords);
      expect(hits).toEqual([]);
    });
  }
});

describe("the two headlines", () => {
  it("puts the clarity line on acquisition surfaces", () => {
    const line = "Practice being worth listening to";
    for (const file of ["app/layout.tsx", "app/manifest.ts"]) {
      expect(readFileSync(file, "utf8")).toContain(line);
    }
  });

  /**
   * #86 gave onboarding "Earn the room."; #209 took it back out.
   * Timothy's own voice guide is the reason: the line names no action
   * and no number, so it can't be cashed out ("what does earn the room
   * even mean?"), and the screen it sat on now opens on an
   * acknowledgement instead. The clarity line above is unaffected and
   * still holds the acquisition surfaces.
   *
   * What replaces the assertion is the thing worth protecting: the
   * approved opening. Since #475 that is the room, Timothy's words
   * verbatim: one hold, and the interviewer's first line.
   */
  it("opens onboarding on the room, in Timothy's words", () => {
    expect(ROOM_COPY.hold).toBe("Hold to step in");
    expect(INTERVIEW.beats[0]).toMatchObject({ kind: "line", text: "Sell me this pen." });
    const welcome = readFileSync("app/welcome/page.tsx", "utf8");
    expect(welcome).not.toContain("Earn the room.");
    expect(welcome).toMatch(/<Room\b/);
  });

  /**
   * §7 — the differentiator is format, not features. Yoodli does body
   * language over webcam and is well funded enough that claiming
   * otherwise is both false and checkable.
   */
  it("never claims nobody does body language", () => {
    const marketing = readFileSync("app/(marketing)/about/page.tsx", "utf8");
    expect(marketing).toMatch(/Yoodli/);
    /* #561: "Nobody is doing daily, streak-driven, gamified practice
       with video" (#164) was still an absolute claim about every other
       product, which nobody can prove. The format is said as Ethos's
       own, and no sentence says what no one else does. */
    expect(marketing).toMatch(/five minutes,\s+every day/);
    const shown = marketing.replace(/\/\*[\s\S]*?\*\//g, "").replace(/\{\s*\/\*[\s\S]*?\*\/\s*\}/g, "");
    expect(shown).not.toMatch(/\b(Nobody|No one|no other app|the only)\b/i);
  });
});

/**
 * The screen template (DECISIONS #209, docs/voice.md Part 2).
 *
 * Two rules, both of them structural, because the failure mode they
 * guard against is not malice: it is the next session deciding a screen
 * "needs a bit more context" and adding one helpful sentence. One
 * sentence is how the last version of these screens got to three
 * paragraphs, and by then nobody was reading any of them.
 */
describe("the screen template", () => {
  const WORDS = 15;
  const count = (s: string) => s.trim().split(/\s+/).filter(Boolean).length;

  /**
   * The prose block budget. Scoped to the copy this pass approved —
   * onboarding, the unit intros and the baseline — because those are
   * the strings voice.md governs. The rest of the drill library has
   * three strings at 16 words, listed in the handoff report rather
   * than rewritten here: rewriting copy is exactly what this pass was
   * told not to do.
   */
  it("keeps every approved string inside the word budget", () => {
    const over: string[] = [];

    /* The plan's guide (#501); the beat went with it, its line now the hour's. */
    for (const s of [PLAN_COPY.next, ACCOUNT_LINE]) {
      if (count(s) > WORDS) over.push(s);
    }

    // The room's lines (#475): every one said in a bubble, and short.
    for (const b of INTERVIEW.beats) if (b.kind === "line" && count(b.text) > WORDS) over.push(b.text);
    for (const s of [...Object.values(INTERVIEW.verdict), ...INTERVIEW.after, INTERVIEW.noMic, ...Object.values(ROOM_COPY)]) {
      if (count(s) > WORDS) over.push(s);
    }

    // The questions and every tappable answer (#232) walk the same template.
    for (const q of QUESTIONS) {
      for (const s of [q.title, q.line]) {
        if (s !== undefined && count(s) > WORDS) over.push(s);
      }
    }
    for (const list of [AGE_BANDS, GOALS, PAINS, LEVELS, CONTEXTS]) {
      for (const o of list) if (count(o.label) > WORDS) over.push(o.label);
    }

    for (const unit of UNITS) {
      if (!unit.intro) continue;
      for (const s of [unit.intro.title, unit.intro.line, ...unit.intro.howTo]) {
        if (count(s) > WORDS) over.push(s);
      }
    }

    const baseline = DRILLS.find((d) => d.id === "f1")!;
    for (const s of [baseline.prompt, ...baseline.tips]) {
      if (count(s) > WORDS) over.push(s);
    }

    expect(over).toEqual([]);
  });

  /**
   * 2 to 3 tactics. A fourth bullet is a paragraph with dots on it, and
   * fewer than two is not a list. Since #212 the tactics are the hero of
   * a lesson screen, so a lesson that quietly drops to one line loses
   * the block the screen is built around.
   */
  it("keeps the how-to lists to three tactics", () => {
    for (const unit of UNITS) {
      if (!unit.intro) continue;
      expect(unit.intro.howTo.length).toBeLessThanOrEqual(3);
      expect(unit.intro.howTo.length).toBeGreaterThanOrEqual(2);
    }
    for (const drill of DRILLS) {
      expect(drill.tips.length).toBeLessThanOrEqual(3);
      expect(drill.tips.length).toBeGreaterThanOrEqual(2);
    }
  });

  /**
   * The hero is decided by `lead`, and the two lesson screens have to
   * pass it: without it the lesson NAME wins the screen on size while
   * the only actionable text sits under it in grey, which is the exact
   * thing #212 fixed.
   */
  it("gives the lesson screens their tactics as the hero", () => {
    expect(readFileSync("app/lesson/[unit]/page.tsx", "utf8")).toMatch(/lead="howTo"/);
  });

  /**
   * The recording screen's hero is the TOPIC since the feedback round
   * of 25 Sep, which overrides the line above for that one screen: a
   * first-time user said she would not read three numbered tactics, so
   * the topic takes the card and the tactics become tiles (five words
   * and a glyph each, the sentence on a tap).
   */
  it("gives the recording screen the topic as the hero and the tactics as tiles", () => {
    const source = readFileSync("app/rep/page.tsx", "utf8");
    expect(source).toMatch(/<TopicCard/);
    expect(source).toMatch(/<TipStrip/);
  });

  /**
   * The placeholder never reaches a screen (#214).
   *
   * `TODO: copy` is the handoff's marker for a string the copy pass
   * could not source from docs/voice.md, and it did its job: it made
   * the gap impossible to miss in the report. What it could not do was
   * stop itself shipping, and it went to production on the floor's
   * headline. This is the half that was missing. Leaving the marker in
   * during a pass is still right; leaving it in is now a red test
   * rather than a live screen reading TODO.
   */
  it("never ships a copy placeholder", () => {
    const offenders = ["app", "components"]
      .flatMap(tsxFiles)
      .filter((f) => /TODO:\s*copy/i.test(copyOnly(readFileSync(f, "utf8"))));
    expect(offenders).toEqual([]);
  });

  /**
   * #213 — the log's day-zero screen never shows the sleeping mascot.
   * A sad Demos on the one screen that says "you have not started" is
   * the shame state brand.md bans, and it was the art on it.
   */
  it("keeps the sad mascot off the empty log", () => {
    expect(readFileSync("app/history/page.tsx", "utf8")).not.toContain(
      "demos-asleep"
    );
  });

  /**
   * The component must stay incapable of rendering a paragraph. A
   * `children` or `description` prop is the whole distance between this
   * template and the screens it replaced, so the ban is asserted rather
   * than remembered. Prose has one home, the `why` disclosure, and it
   * opens closed.
   */
  it("gives LessonScreen no way to render prose", () => {
    const source = readFileSync("components/LessonScreen.tsx", "utf8");
    // The public surface only. `WhyThisWorks` below it takes children
    // on purpose: it IS the one place prose is allowed to live, and it
    // is not exported.
    const api = source
      .slice(0, source.indexOf("function WhyThisWorks"))
      .replace(/\/\*[\s\S]*?\*\//g, "")
      .replace(/^\s*\/\/.*$/gm, "");
    expect(api).not.toMatch(/\bchildren\b/);
    expect(api).not.toMatch(/\bdescription\b/);
    // The disclosure starts closed on every mount, and is never read
    // back from storage.
    expect(source).toMatch(/useState\(false\)/);
    expect(source).not.toMatch(/localStorage/);
  });
});

/**
 * Where a bought pose shows, said where it is sold. #393 took Demos off
 * Today, and the Shop went on selling poses "on your card" with no card
 * left to wear them; #485 took him off You's stage, and the Shop went on
 * selling them "on You". Since #488 a pose is worn as your picture, the
 * one every surface draws (lib/picture.ts), and every string the Shop
 * shows about where a pose goes says so, in as few words as it can.
 */
describe("the shop names where a pose shows", () => {
  const page = readFileSync("app/shop/page.tsx", "utf8");
  const shop = copyOnly(page);

  it("wears a pose as your picture, and says so on the button and in the note", () => {
    expect(SHOP_PICTURE.wear).toBe("Wear it as your picture");
    expect(SHOP_PICTURE.worn).toBe("Your picture");
    // The pose names carry a comma ("Demos, on the clock"), so a note that
    // led with the name read as Demos being spoken to. It names no item.
    expect(SHOP_PICTURE.bought).toBe("It's yours, and it's your picture now.");
    expect(page).toMatch(/SHOP_PICTURE\.worn : SHOP_PICTURE\.wear/);
    expect(page).toMatch(/\? SHOP_PICTURE\.bought/);
    expect(shop).not.toMatch(/\bon You\b|"On You"/);
    expect(shop).not.toMatch(/\$\{item\.name\} bought, and/);
  });

  it("never sends a pose to a card that is gone", () => {
    expect(shop).not.toMatch(/\b(your|the|floor|home) card\b/i);
    for (const item of SHOP) {
      expect(item.blurb, item.id).not.toMatch(/\b(card|floor|Today)\b/i);
    }
  });

  it("sells every pose as your picture, never on a place that does not draw it", () => {
    for (const item of SHOP.filter((i) => i.kind === "cosmetic")) {
      expect(item.blurb, item.id).toBe("Wear it as your picture.");
      expect(item.blurb, item.id).not.toMatch(/\bon You\b/);
    }
  });
});

/*
 * No reward waits for tomorrow (the reel's honest wins, build 6;
 * closure.md row 16). A surprise is earned on the take it comes from, so
 * no line holds a number back to pull someone in later: no "unlock to
 * see", no "see your score tomorrow", no "come back tomorrow to find out".
 * "Ethos score back at midnight." says when the allowance resets, a real
 * limit with its real time (#514; the premium-states plan, S1), and is
 * not a reveal held back.
 */
const DEFERRED_REVEAL = /to see the rest|unlock to see|see (it|your \w+) tomorrow|tomorrow to (see|find out)/i;

/** Every string a module exports, and the strings inside an exported object. */
function exportedStrings(mod: Record<string, unknown>): string[] {
  return Object.values(mod).flatMap((v) =>
    typeof v === "string"
      ? [v]
      : v && typeof v === "object"
        ? Object.values(v as Record<string, unknown>).filter((x): x is string => typeof x === "string")
        : []
  );
}

describe("no deferred reveal", () => {
  it("catches the shapes it bans", () => {
    for (const s of [
      "Unlock to see your score",
      "See your score tomorrow",
      "Come back tomorrow to see how you did.",
      "Tomorrow to find out",
      "Go Premium to see the rest",
    ]) {
      expect(s).toMatch(DEFERRED_REVEAL);
    }
  });

  it("lets the allowance say when it resets", async () => {
    const { SCORED_BACK, CAPPED_SHEET } = await import("./allowance-copy");
    expect(SCORED_BACK).not.toMatch(DEFERRED_REVEAL);
    expect(CAPPED_SHEET).not.toMatch(DEFERRED_REVEAL);
  });

  it("is in no line of the allowance's or the reminder's", async () => {
    const allowance = (await import("./allowance-copy")) as Record<string, unknown>;
    const reminder = await import("./reminder-copy");
    const lines = [
      ...exportedStrings(allowance),
      ...exportedStrings(reminder as Record<string, unknown>),
      ...[null, { fillers: 0, seconds: 40 }, { fillers: 4, seconds: 62 }].flatMap((last) =>
        Object.values(reminder.reminderCopy({ hour: 18, onTime: true, last }))
      ),
    ];
    expect(lines.length).toBeGreaterThan(8);
    expect(lines.filter((s) => DEFERRED_REVEAL.test(s))).toEqual([]);
  });

  const files = ROOTS.flatMap(tsxFiles);
  for (const file of files) {
    it(`is in no copy of ${file}`, () => {
      const found = copyOnly(readFileSync(file, "utf8")).match(DEFERRED_REVEAL);
      expect(found?.[0] ?? null).toBeNull();
    });
  }
});

/*
 * The YAY wave, WP1: the sound workbench's names and notes (and the
 * audition page's), under COPY-RULES. Ledger register: what each sound
 * is, the number it plays at, no hype, no em dash, no gym word, at most
 * one "!" (none here: a workbench is not a celebration).
 */
describe("the sound workbench's words (YAY, WP1)", () => {
  const sources = ["app/workbench/sound/page.tsx", "scripts/sound-audition.mjs"].map((f) => readFileSync(f, "utf8"));
  /* The quoted strings a person reads: a space in them, no path, no code. */
  const lines = sources.flatMap((s) =>
    [...copyOnly(s).matchAll(/"((?:[^"\\\n]|\\.)*)"/g)].map((m) => m[1]).filter((t) => /\s/.test(t) && /^[A-Z0-9]/.test(t) && !/[{}=;<>/\\]|\$\{/.test(t))
  );

  it("has lines to check", () => {
    expect(lines.length).toBeGreaterThan(40);
    expect(lines).toContain("Three stars and the boss beaten");
    expect(lines).toContain("A glass layer under the boss, mastered, and the streak at 50, 100 and 200 days and each year.");
  });

  it("keeps hype, the gym, the em dash and the exclamation mark out", () => {
    const banned = /\b(gyms?|workouts?|drills?|reps?|training|unstoppable|beast|grind|discipline|payout|jackpot|casino)\b|—|!/i;
    expect(lines.filter((t) => banned.test(t))).toEqual([]);
  });

  it("names every sound once on the workbench, and never says coin where no coin is credited", () => {
    const page = sources[0];
    for (const id of ["line", "star-1", "star-2", "star-3", "three", "round", "record", "best", "lesson", "level", "boss", "mastered", "coin", "comeback", "streak", "streak-best", "streak-milestone", "streak-century", "streak-year", "tick", "close", "pact", "ding"]) {
      expect(page.match(new RegExp(`id: "${id}"`, "g"))?.length ?? 0, id).toBe(1);
    }
    expect(lines.filter((t) => /coin/i.test(t) && !/day's coin|A coin|coins for coming back|coin credited/i.test(t))).toEqual([]);
  });
});

describe("the glance's choreography words (YAY, WP5)", () => {
  /* The weekly boss's comparison and a first boss (plan row 13), read from
     where they are written, held to COPY-RULES and the wave's guardrails. */
  const glance = readFileSync("lib/glance.ts", "utf8");
  const said = (name: string) => new RegExp(`export const ${name} = "([^"]+)";`).exec(glance)?.[1] ?? "";
  const lines = [said("BOSS_AGAINST"), said("FIRST_BOSS")];

  it("has its lines", () => {
    expect(lines).toEqual(["on your last boss", "Your first weekly boss"]);
  });

  it("keeps hype, the gym, the em dash, the exclamation mark and a title's full stop out", () => {
    const banned = /\b(gyms?|workouts?|drills?|reps?|training|unstoppable|beast|grind|discipline|crush(ed)?|smash(ed)?|destroy(ed)?)\b|—|!|\.$/i;
    expect(lines.filter((t) => banned.test(t))).toEqual([]);
  });

  it("names what the boss is against, never last week alone, where the glance knows your last", () => {
    const page = readFileSync("app/rep/page.tsx", "utf8");
    expect(page).toMatch(/bossKnown \? BOSS_AGAINST/);
    expect(readFileSync("components/RepResult.tsx", "utf8")).toMatch(/bossAgainst \? BOSS_AGAINST/);
  });
});

/*
 * The YAY wave, WP6: the streak moment's new words, under the guardrails
 * (plan section 4). Demos's voice for the cheers on the days the streak
 * changes shape, the ledger for the best run's line and the freeze's
 * chip: cite the number where there is one, understate, no "!" (the
 * count is the celebration), no em dash, no hype, no gym, no promise
 * about who you are (#561), never a word about losing it.
 */
describe("the streak moment's words (YAY, WP6)", async () => {
  const { bestLine, FREEZE_CHIP, streakCheer } = await import("./streak-moment");
  const cheers = [50, 100, 200, 365, 730].map(streakCheer);
  const lines = [...cheers, bestLine(12), FREEZE_CHIP];
  const banned = /\b(gyms?|workouts?|drills?|reps?|training|unstoppable|beast|grind|discipline|legend|crushing|savage|alpha|hustle)\b|—|!/i;

  it("has a line for every new day, each its own", () => {
    expect(new Set(cheers).size).toBe(cheers.length);
    expect(bestLine(12)).toBe("Longest run yet, past your 12.");
    expect(FREEZE_CHIP).toBe("+1 streak freeze");
  });

  it("keeps hype, the gym, the em dash and the exclamation mark out", () => {
    expect(lines.filter((t) => banned.test(t))).toEqual([]);
  });

  it("promises nothing about who you are and never mentions losing it", () => {
    expect(lines.filter((t) => /\byou('| a)re\b|\bspeaker\b|\bconfiden|\blose|\blost|\bbreak|\bmiss|\balive|\brisk/i.test(t))).toEqual([]);
  });

  it("cites the number where one is said, and never restates the count in a cheer", () => {
    expect(bestLine(12)).toMatch(/\b12\b/);
    expect(FREEZE_CHIP).toMatch(/^\+1 /);
    expect(cheers.filter((t) => /\d/.test(t))).toEqual([]);
  });
});

/*
 * The YAY wave, WP7: Settings' Sound and Haptics notes, rewritten with
 * the code they describe (COPY-RULES "True or gone": a setting does
 * what its label and note say). Ledger register: plain, no hype, no em
 * dash, no "!", no gym word. The kit now plays for what is earned
 * (stars, coins where credited, levels, the streak), every win is felt
 * in the app and on Android, and an iPhone's Safari ticks only under a
 * tap, so the notes say exactly that.
 */
describe("Settings' Sound and Haptics notes (YAY, WP7)", () => {
  const page = readFileSync("app/settings/accessibility/page.tsx", "utf8");
  const note = (name: string) => page.match(new RegExp(`const ${name} = "([^"]+)";`))?.[1] ?? "";
  const notes = { sound: note("SOUND_NOTE"), haptics: note("HAPTICS_NOTE"), tick: note("TICK_NOTE") };

  it("has its three notes, each a sentence", () => {
    expect(notes).toEqual({
      sound: "For what you earn: stars, coins, levels and your streak.",
      haptics: "For your taps, and everything you earn.",
      tick: "A tick when you tap.",
    });
    for (const n of Object.values(notes)) expect(n).toMatch(/^[A-Z].*\.$/);
  });

  it("keeps hype, the gym, the em dash and the exclamation mark out", () => {
    const banned = /\b(gyms?|workouts?|drills?|reps?|training|unstoppable|beast|grind|discipline|dopamine|jackpot)\b|—|!/i;
    expect(Object.values(notes).filter((t) => banned.test(t))).toEqual([]);
  });

  it("says only what the kit plays: every sound it names is one the kit has", () => {
    const recipes = readFileSync("lib/sound-recipes.ts", "utf8");
    for (const id of ["star-1", "coin", "level", "streak"]) expect(recipes, id).toContain(`"${id}"`);
  });

  it("tells Safari its tick is under a tap, and nobody else", () => {
    expect(notes.tick).toMatch(/tick when you tap/i);
    expect(notes.haptics).not.toMatch(/tick/i);
    expect(page).toMatch(/note=\{tapOnly \? TICK_NOTE : HAPTICS_NOTE\}/);
    expect(page).toMatch(/note=\{SOUND_NOTE\}/);
  });
});

/*
 * The recorder after Stop (the premium-states plan, P1): a take that did
 * not come back scored is never told it "didn't score" with "Score it
 * again" under it, the allowance says when it is back as a time (never
 * "tomorrow" or "about N hours"), and a take too short to score names the
 * one bar it missed, never "60 to 90 seconds".
 */
describe("the recorder's outcomes (P1)", () => {
  const page = readFileSync("app/rep/page.tsx", "utf8");
  const outcomes = readFileSync("lib/take-outcome.ts", "utf8");
  const allowance = readFileSync("lib/allowance-copy.ts", "utf8");
  const screen = readFileSync("lib/rep-screen.ts", "utf8");

  it("never says a take didn't score, or offers Score it again", () => {
    for (const src of [page, outcomes]) {
      expect(copyOnly(src)).not.toMatch(/didn't score|Score it again/);
    }
  });

  it("says when the score is back as a time", async () => {
    const mod = (await import("./allowance-copy")) as Record<string, unknown>;
    for (const s of exportedStrings(mod)) expect(s).not.toMatch(/back tomorrow|about \d+ hours|or go Premium/);
    expect(copyOnly(allowance)).not.toMatch(/back tomorrow/);
    expect(copyOnly(outcomes)).not.toMatch(/about \d+ hours/);
  });

  it("names the 20-word bar, never 60 to 90 seconds, on the recorder's own lines", () => {
    expect(copyOnly(screen)).not.toMatch(/60 to 90 seconds/);
    expect(copyOnly(page)).not.toMatch(/60 to 90 seconds/);
  });

  it("says this device, never this phone, on the recorder's outcomes", () => {
    expect(copyOnly(outcomes)).not.toMatch(/this phone/i);
  });
});
