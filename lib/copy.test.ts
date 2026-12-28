import { readdirSync, readFileSync, statSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { DRILLS } from "./drills";
import { computeMetrics, type RepMetrics } from "./metrics";
import { scoreView } from "./score-view";
import { INTERVIEW, ROOM_COPY } from "./room-script";
import { ASKS, EASY, QUICK, REAL } from "./welcome-steps";
import { AGE_BANDS, CONTEXTS, GOALS, LEVELS, PAINS } from "@/content/portfolio";
import { SKILL_STEPS, saysOf } from "./skill-walk";
import { TRAITS } from "@/content/traits";
import { SHOP, SHOP_PICTURE } from "./shop";
import { repSource } from "./test-stubs/rep-source";
import { SOUND_IDS } from "./sound-recipes";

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
  it("says one thing wherever a stranger meets Ethos: a search, a link, an install, the landing", () => {
    for (const file of ["app/layout.tsx", "app/manifest.ts", "app/(marketing)/about/page.tsx", "app/welcome/layout.tsx", "app/welcome/Landing.tsx"]) {
      expect(readFileSync(file, "utf8"), file).toMatch(/speaking practice that counts your ums/i);
    }
  });

  /**
   * The approved opening: the sentence everybody has said, each um in it
   * counted, and then Demos (docs/duo/plan.md, section 4). It was the room from
   * #475 until December, whose first line is still the interviewer's own.
   */
  it("opens the first run on a sentence with its ums counted, and then on Demos", () => {
    const landing = readFileSync("app/welcome/Landing.tsx", "utf8");
    expect(landing).toContain("<Opening>");
    expect(readFileSync("components/press/Pitch.tsx", "utf8")).toContain('aria-label="Um, so I, like, just wanted to um, say"');
    expect(landing).toContain("Speaking practice that counts your ums.");
    expect(readFileSync("app/welcome/FirstRun.tsx", "utf8")).toContain('say: "Hi, I’m Demos.\\nI’ll listen, then tell you what I heard."');
    expect(INTERVIEW.beats[0]).toMatchObject({ kind: "line", text: "Sell me this pen." });
    expect(readFileSync("app/interview/page.tsx", "utf8")).toMatch(/<Room\b/);
  });

  /**
   * #561: "Nobody is doing daily, streak-driven, gamified practice with video"
   * was an absolute claim about every other product, which nobody can prove, and
   * naming one to stand beside is the same argument. About says what Ethos does.
   */
  it("names no other product, and never says what no one else does", () => {
    const shown = ["app/(marketing)/about/page.tsx", "app/(marketing)/about/Shown.tsx", "app/(marketing)/about/Plans.tsx", "app/(marketing)/about/Price.tsx"].map((f) => readFileSync(f, "utf8").replace(/\/\*[\s\S]*?\*\//g, "")).join("\n");
    expect(shown).not.toMatch(/Yoodli|Toastmasters|Duolingo|Orai|Speeko/i);
    expect(shown).not.toMatch(/\b(No one|no other app|the only|unlike)\b/i);
    /* "a minute nobody's said yet" is about the minute. */
    expect(shown.match(/\bnobody\b/gi) ?? []).toHaveLength(1);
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
   * onboarding, the skills and the baseline — because those are
   * the strings voice.md governs. The rest of the drill library has
   * three strings at 16 words, listed in the handoff report rather
   * than rewritten here: rewriting copy is exactly what this pass was
   * told not to do.
   */
  it("keeps every approved string inside the word budget", () => {
    const over: string[] = [];

    // The first run: what he asks, and the two he offers.
    for (const s of [QUICK, ...Object.values(ASKS), EASY.note, ...Object.values(REAL).map((r) => r.note)]) {
      if (count(s) > WORDS) over.push(s);
    }

    // The room's lines (#475): every one said in a bubble, and short.
    for (const b of INTERVIEW.beats) if (b.kind === "line") for (const s of [b.text, ...(b.more ?? []), ...(b.silence ? [b.silence.text] : [])]) if (count(s) > WORDS) over.push(s);
    for (const s of [...Object.values(INTERVIEW.verdict), INTERVIEW.froze, ...INTERVIEW.after, ...Object.values(ROOM_COPY)]) {
      if (count(s) > WORDS) over.push(s);
    }

    // Every answer that can be picked (#232) walks the same template.
    for (const list of [AGE_BANDS, GOALS, PAINS, LEVELS, CONTEXTS]) {
      for (const o of list) if (count(o.label) > WORDS) over.push(o.label);
    }

    // A skill, told (app/practice/[trait]): what he says is a sentence, and what stands beside it is two short ones at most.
    for (const t of TRAITS) {
      for (const s of [t.walkthrough.ask, t.walkthrough.before.name, t.walkthrough.after.name, ...t.howTo]) if (count(s) > WORDS) over.push(s);
      for (const step of SKILL_STEPS) if (count(saysOf(t.id, step)) > WORDS + 2) over.push(saysOf(t.id, step));
      if (count(t.walkthrough.note) > 20) over.push(t.walkthrough.note);
    }

    const baseline = DRILLS.find((d) => d.id === "f1")!;
    for (const s of [baseline.prompt, ...baseline.tips]) {
      if (count(s) > WORDS) over.push(s);
    }

    expect(over).toEqual([]);
  });

  /**
   * 2 to 3 tactics. A fourth bullet is a paragraph with dots on it, and
   * fewer than two is not a list. A skill's last screen is its three as
   * keys, and he counts them on his fingers, so there are always three.
   */
  it("keeps the how-to lists to three tactics", () => {
    for (const t of TRAITS) expect(t.howTo, t.id).toHaveLength(3);
    for (const drill of DRILLS) {
      expect(drill.tips.length).toBeLessThanOrEqual(3);
      expect(drill.tips.length).toBeGreaterThanOrEqual(2);
    }
  });

  /**
   * The recording screen's hero is the TOPIC since the feedback round
   * of 25 Sep, and never the tactics: a first-time user said she would not read three numbered tactics. So the
   * topic is the biggest words on it, one thing to do is under it, and the
   * other two come while they talk (lib/rep-screen.ts askOf, lib/live-tips.ts).
   */
  it("gives the recording screen the topic as the hero and one thing to do", () => {
    const page = readFileSync("app/rep/page.tsx", "utf8");
    expect(page).toMatch(/const ask = first \? \{ \.\.\.askOf\(config\), tip: live \? FIRST_LIVE : FIRST_ASK \} : askOf\(config, warmCue\);/);
    /* all three are written out only for somebody who pressed "Think first", with the mic off */
    expect(page).toMatch(/<Topic\s+tip=\{thinking \? \(thinks \? THINK_SAYS : THOUGHT_SAYS\) : tip\}/);
    expect(page).toMatch(/\{thinking \? <Think things=\{things\} \/> : null\}/);
    expect(page).not.toMatch(/TipStrip|config\.tips\.map/);
    expect(readFileSync("components/rep/Minute.tsx", "utf8")).toMatch(/<h1 className="topic" data-boss=/);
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

  it("wears a pose as your picture, and says so to somebody who cannot see it", () => {
    // The pose names carry a comma ("Demos, on the clock"), so a note that
    // led with the name read as Demos being spoken to. It names no item.
    expect(SHOP_PICTURE.bought).toBe("It’s yours, and it’s your picture now.");
    expect(page).toMatch(/<p role="status" className="sr-only">\{got \? gotWords\(/);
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
      expect(item.blurb, item.id).toMatch(/^Your picture, /);
      expect(item.blurb, item.id).not.toMatch(/\bon You\b/);
    }
  });
});

/*
 * No reward waits for tomorrow (the reel's honest wins, build 6;
 * closure.md row 16). A surprise is earned on the take it comes from, so
 * no line holds a number back to pull someone in later: no "unlock to
 * see", no "see your score tomorrow", no "come back tomorrow to find out".
 * "More at midnight." says when the allowance resets, a real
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
    const { SCORED_BACK } = await import("./allowance-copy");
    expect(SCORED_BACK).not.toMatch(DEFERRED_REVEAL);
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

  it("names every sound once on the workbench, and never says coin: none is heard", () => {
    const page = sources[0];
    for (const id of SOUND_IDS) {
      expect(page.match(new RegExp(`id: "${id}"`, "g"))?.length ?? 0, id).toBe(1);
    }
    expect(lines.filter((t) => /coin/i.test(t))).toEqual([]);
  });
});

describe("what the weekly boss is held against (plan row 13)", () => {
  /* read from where they are said (lib/score-view.ts), held to COPY-RULES and the wave's guardrails */
  const metrics = { ...computeMetrics([], 62), stars: 2 } as RepMetrics;
  const under = (last: number | null | undefined) => scoreView({ metrics, scorable: true, index: 665, trait: "fillers", usual: 600, boss: { last } }).under;

  it("is the last boss, whenever it was, a first where there was none, and nothing at all where nobody knows", () => {
    expect(under(690)).toBe("Your last boss score was 690");
    expect(under(640)).toBe("Your last boss score was 640");
    expect(under(null).replace(/\u00a0/g, " ")).toBe("Your first boss score, out of 1000");
    expect(under(undefined).replace(/\u00a0/g, " ")).toBe("Your score, out of 1000");
  });

  it("keeps hype, the gym, the em dash, the exclamation mark and how far under it they were out", () => {
    const banned = /\b(gyms?|workouts?|drills?|reps?|training|unstoppable|beast|grind|discipline|crush(ed)?|smash(ed)?|destroy(ed)?|last week|short of|under|below)\b|—|!/i;
    for (const line of [640, null, undefined, 700].map(under)) expect(line).not.toMatch(banned);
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
    expect(FREEZE_CHIP).toBe("+1 day off");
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
 * Settings' Sounds and Buzz when I press are a name and a switch each. They had a note
 * under them that listed what plays (YAY, WP7), and every change to the kit made
 * one of those lists untrue. "True or gone" (COPY-RULES): turning one on plays it,
 * which says what it does better than a list, and claims nothing.
 */
describe("Settings' Sounds and Buzz when I press", () => {
  const page = readFileSync("app/settings/page.tsx", "utf8");
  const row = (label: string) => {
    const at = page.indexOf(`label="${label}"`);
    return at < 0 ? "" : page.slice(at, page.indexOf("/>", at));
  };

  it("claim nothing under them", () => {
    for (const label of ["Sounds", "Buzz when I press"]) {
      expect(row(label), label).not.toBe("");
      expect(row(label), label).not.toMatch(/note=/);
    }
  });

  it("play the thing itself from the press that turns them on, and nothing from the one that turns them off", () => {
    expect(row("Sounds")).toMatch(/if \(v\) \{\s*unlockSound\(\);\s*playSound\("star-1", \{ force: true \}\);/);
    expect(row("Buzz when I press")).toMatch(/if \(v\) \{\s*haptic\("toggle"\);\s*hapticAt\("starLand"/);
    expect(readFileSync("lib/sound-recipes.ts", "utf8")).toContain('"star-1"');
  });

  it("the buzz is offered only where this phone can make one", () => {
    expect(page).toMatch(/setCanBuzz\(hapticsHere\(\)\)/);
    expect(page).toMatch(/\{canBuzz \? \(\s*<Toggle\s*label="Buzz when I press"/);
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
  const page = repSource();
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
