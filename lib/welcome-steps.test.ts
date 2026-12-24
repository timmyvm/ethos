import { readFileSync } from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";
import { GOALS, LEVELS, PAINS, PAINS_FULL, UNSURE, AGE_REPLY } from "@/content/portfolio";
import { LESSONS } from "@/content/lessons";
import { AGE_FLOOR } from "./age-gate";
import { EMPTY_ANSWERS, WALK_LAYOUT, stepFromStore, type Answers } from "./answers";
import { lifeOf } from "./life";
import { traitForSaid } from "./lesson-up-next";
import { resolveRepConfig } from "./rep-config";
import { PER_RECORD } from "./record";
import { MAX_NAME } from "./answers";
import { sendHour, windowHours } from "./send-time";
import { TOPICS } from "./topics";
import {
  ASKED, ASKS, EASY, FIRST_LESSON, KNOCK_HOUR, QUICK, REAL, TOPIC_COUNT, WALK, backward, barAt, countAt, firstRecordingHref,
  firstSkill, hisPick, inAWeek, inThreeMonths, knock, onward, openAt, reelFor, startsFor, stepNo, type Kept, type WalkId,
} from "./welcome-steps";

const words = (s: string) => s.replace(/\*\*|##/g, "");
/** a card says a topic short, and the recorder says it whole: every word that matters is the topic's own */
const isShortFor = (short: string, prompt: string) => {
  const said = prompt.toLowerCase().replace(/[’'-]/g, "");
  return short.toLowerCase().replace(/[’'-]/g, "").replace(/[^a-z ]/g, "").split(" ").filter((w) => w.length > 4).filter((w) => !said.includes(w));
};
const kept = (k: Partial<Kept> & { ageBand?: Answers["ageBand"] }): Kept => ({ step: 0, done: false, answers: { ageBand: k.ageBand === undefined ? "18_24" : k.ageBand }, daily: null, start: null, ...k });

describe("the order", () => {
  it("is the plan's, and the age is asked before anything is recorded", () => {
    expect(WALK).toEqual(["landing", "hello", "quick", "goal", "building", "level", "pains", "age", "routine", "daily", "remind", "months", "start", "ready"]);
    expect(stepNo("age")).toBeLessThan(stepNo("start"));
  });
  it("goes forward through all of it, and past the reminder where none can ring", () => {
    const walk = (knock: boolean) => { const seen: WalkId[] = ["landing"]; while (seen.at(-1) !== "ready") seen.push(onward(seen.at(-1)!, knock)); return seen; };
    expect(walk(true)).toEqual([...WALK]);
    expect(walk(false)).toEqual(WALK.filter((id) => id !== "remind"));
    expect(onward("ready", true)).toBe("ready");
  });
  it("goes back past the wait that moves on by itself, and past a reminder that is not there", () => {
    expect(backward("level", true)).toBe("goal");
    expect(backward("months", true)).toBe("remind");
    expect(backward("months", false)).toBe("daily");
    expect(backward("landing", true)).toBe("landing");
  });
});

describe("what he counts", () => {
  it("says how many questions there are, from the list", () => {
    expect(ASKED).toHaveLength(6);
    expect(words(QUICK)).toBe("Six questions.\nThen you talk and I count.");
    for (const q of ASKED) expect(ASKS[q].length, q).toBeGreaterThan(8);
  });
  it("clicks once for every question answered, and never goes down on the way", () => {
    let last = 0;
    for (const id of WALK) for (const answered of [false, true]) {
      const n = countAt(id, answered && (ASKED as readonly string[]).includes(id));
      expect(n).toBeGreaterThanOrEqual(last);
      last = n;
    }
    expect(countAt("start", true)).toBe(6);
  });
  it("opens the line with a few bars up, takes the rest in equal steps, and never fills it", () => {
    const bars = WALK.map((id) => barAt(id)).filter((n): n is number => n !== undefined);
    expect(bars[0]).toBeGreaterThan(0.05);
    expect(Math.max(...bars)).toBeLessThan(1);
    const steps = bars.slice(1).map((n, i) => n - bars[i]);
    for (const s of steps) expect(s).toBeCloseTo(steps[0], 9);
    /* none on a line of his own, where there is nothing to be part way through */
    for (const id of ["landing", "hello", "quick", "building", "ready"] as const) expect(barAt(id), id).toBeUndefined();
  });
});

describe("where a stored walk opens", () => {
  it("opens where it was left", () => {
    for (const id of WALK) expect(openAt(kept({ step: stepNo(id) }))).toBe(id);
  });
  it("is never past the age without one", () => {
    for (const id of WALK) {
      const at = openAt(kept({ step: stepNo(id), ageBand: null }));
      expect(stepNo(at)).toBeLessThanOrEqual(stepNo("age"));
    }
    for (const daily of [null, 2] as const) for (const start of [null, "easy"] as const) expect(openAt(kept({ done: true, ageBand: null, daily, start }))).toBe("age");
  });
  it("asks a finished one only for what it was never asked", () => {
    expect(openAt(kept({ done: true }))).toBe("routine");
    expect(openAt(kept({ done: true, daily: 2 }))).toBe("start");
    expect(openAt(kept({ done: true, daily: 2, start: "easy" }))).toBe("ready");
  });
  it("lands an old half-finished walk somewhere it can go on from", () => {
    /* the room's walk: the door, the name, the age, what they notice, the level, the hour, the plan, the account */
    const now = [0, 1, 2, 3, 4, 5, 6, 7].map((step) => openAt(kept({ step: stepFromStore(step, 3) })));
    expect(now).toEqual(["landing", "goal", "goal", "goal", "goal", "goal", "routine", "routine"]);
    expect(WALK_LAYOUT).toBe(4);
    for (const layout of [undefined, 1, 2, 3, 4]) for (let step = 0; step < 30; step++) expect(WALK).toContain(openAt(kept({ step: stepFromStore(step, layout) })));
  });
});

describe("the first recording", () => {
  const goals = [...GOALS.map((g) => g.id), null];
  it("is one of the two he offers, all of them among the 365, as long as it says", () => {
    expect(TOPIC_COUNT).toBe(TOPICS.length);
    for (const s of [EASY, ...Object.values(REAL)]) {
      const topic = TOPICS.find((t) => t.id === s.topic);
      expect(topic, s.topic).toBeTruthy();
      expect(isShortFor(s.label, topic!.prompt), s.label).toEqual([]);
      /* on a card, beside its length and "my pick" */
      expect(s.label.length, s.label).toBeLessThanOrEqual(23);
      expect(s.seconds, s.label).toBe(s === EASY ? 30 : 60);
      expect(s.note, s.label).toMatch(s === EASY ? /^Easy\. / : /^Real\. /);
      /* one that needs a job, or a subject, is not one for a seventeen year old with nothing prepared */
      expect(topic!.not ?? [], s.label).toEqual([]);
      expect(["opinion", "pitch", "explain"], s.label).toContain(topic!.shape);
    }
  });
  it("is a real one of their own for each thing they may want, and the easy one is everybody's", () => {
    expect(new Set(goals.map((g) => startsFor(g).real.topic)).size).toBe(goals.length);
    for (const g of goals) expect(startsFor(g).easy).toBe(EASY);
    expect(startsFor("anyone").real.label).toBe("Is small talk a waste?");
  });
  it("is his pick of the two: the harder one only for somebody who talks to rooms most weeks", () => {
    expect([null, "never", "some", "often"].map((l) => hisPick(l as Answers["level"]))).toEqual(["easy", "easy", "easy", "real"]);
  });
  it("is filed under the first thing they said they notice, by the one rule the rest of the app has", () => {
    for (const p of PAINS) {
      expect(firstSkill([p.id])).toBe(p.trait);
      expect(traitForSaid(p.said), p.said).toBe(p.trait);
    }
    expect(firstSkill(["freezing", "fillers"])).toBe("pause");
    /* not sure yet: where the app starts anybody */
    expect(firstSkill([])).toBe("fillers");
  });
  it("is the first practice of that skill, which is what Today would have offered them", () => {
    for (const [trait, lesson] of Object.entries(FIRST_LESSON)) {
      expect(LESSONS.find((l) => l.trait === trait)!.id).toBe(lesson);
      expect(lifeOf([], { focus: trait as never }).next.lesson.id).toBe(lesson);
    }
  });
  it("opens the recorder on that lesson and that topic, and says it is their first", () => {
    const href = firstRecordingHref({ goal: "feet", pains: ["rushing"] }, "real");
    expect(href).toBe("/rep?lesson=room-to-land&q=1&topic=t97&goal=60&first=1");
    const p = new URLSearchParams(href.split("?")[1]);
    const c = resolveRepConfig({ lesson: p.get("lesson"), q: p.get("q"), topic: p.get("topic") });
    expect(c.prompt).toBe(TOPICS.find((t) => t.id === "t97")!.prompt);
    expect(c.lessonId).toMatch(/^lesson:room-to-land:/);
    /* nothing picked, however they got here, is the easy one */
    expect(firstRecordingHref({ goal: null, pains: [] }, null)).toContain("topic=t95&goal=30&first=1");
  });
});

describe("the topics going by", () => {
  it("are real ones, no two the same, and it stops on the two he is about to offer, with something after each", () => {
    for (const goal of [...GOALS.map((g) => g.id), null]) {
      const { topics, stops } = reelFor(goal);
      expect(new Set(topics.map((r) => r.id)).size, `${goal}`).toBe(topics.length);
      for (const r of topics) {
        const topic = TOPICS.find((t) => t.id === r.id);
        expect(topic, r.id).toBeTruthy();
        expect(isShortFor(r.text, topic!.prompt), `${r.text} / ${topic!.prompt}`).toEqual([]);
        expect(r.text.length, r.text).toBeLessThanOrEqual(27);
      }
      const { easy, real } = startsFor(goal);
      expect(stops.map((n) => topics[n])).toEqual([{ id: easy.topic, text: easy.label }, { id: real.topic, text: real.label }]);
      expect(topics.length - 1 - stops[1]).toBeGreaterThanOrEqual(2);
    }
  });
});

describe("the reminder he asks for is the reminder that comes", () => {
  const now = new Date(2026, 11, 23, 9, 0);
  it("asks for the hours it can come in, and shows tomorrow's own", () => {
    const k = knock({ quietFrom: 22, quietTo: 7, now })!;
    const hours = windowHours(KNOCK_HOUR, 22, 7);
    expect(k.say).toBe(`Can I knock between ${hours[0] - 12} and ${hours.at(-1)! - 12}?\nOnce a day, tops.`);
    expect(k.title).toContain(String(sendHour(hours, false, []) - 12));
  });
  it("is not asked for when they keep every one of those hours quiet", () => {
    expect(knock({ quietFrom: 17, quietTo: 7, now })).toBeNull();
  });
  it("says one hour when quiet hours leave only one", () => {
    const k = knock({ quietFrom: 19, quietTo: 7, now })!;
    expect(k.say).toMatch(/^Can I knock at \d+\?/);
  });
});

describe("the sums", () => {
  it("a week is seven days from today, by the day before today comes round again", () => {
    for (let d = 20; d < 27; d++) {
      const now = new Date(2026, 11, d);
      const w = inAWeek(2, now);
      const last = new Date(2026, 11, d + 6);
      expect(words(w.say)).toBe(`14 minutes out loud by ${["Sunday", "Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday"][last.getDay()]}.`);
      expect(w.days).toHaveLength(7);
    }
  });
  it("three months is that many grooves, and forty five of them fill a record", () => {
    for (const m of [1, 2, 3] as const) {
      const { minutes, records } = inThreeMonths(m);
      expect(minutes).toBe(m * 90);
      expect(minutes / PER_RECORD).toBe({ two: 2, four: 4, six: 6 }[records]);
    }
  });
});

describe("what he says back", () => {
  const replies: string[] = [...[...GOALS, ...LEVELS, ...PAINS, UNSURE].map((o) => o.reply), AGE_REPLY, PAINS_FULL];
  it("is one short line, dry, with nothing he does not measure and nothing that is not a word of ours", () => {
    for (const r of replies) {
      expect(r.split(/\s+/).length, r).toBeLessThanOrEqual(12);
      expect(r, r).not.toMatch(/[!—]|\b(gym|workout|drill|reps?|training|exercise|journey|unlock|AI)\b/i);
    }
  });
  it("says why the rest have gone down, once three are ticked: he starts with the first, whichever they are", () => {
    expect(PAINS_FULL).toBe("Three will do.\nI’ll start with the first.");
    for (const p of PAINS) for (const q of PAINS) if (p !== q) expect(firstSkill([p.id, q.id])).toBe(p.trait);
    expect(readFileSync(path.join(__dirname, "../app/welcome/FirstRun.tsx"), "utf8")).toContain("full ? PAINS_FULL :");
  });
  it("promises only what a recording is really counted for", () => {
    /* each is a number in the results: fillers, words a minute, restarts, where the pauses fall, words used again */
    expect(PAINS.map((p) => [p.id, p.reply])).toEqual([
      ["fillers", "I’ll count every filler. Nothing personal."], ["rushing", "I’ll clock your words a minute."], ["trailing", "I’ll count the ones you don’t finish first time."],
      ["freezing", "I’ll mark where every pause falls."], ["flat", "I’ll count the words you repeat."], ["rambling", "One claim, one example, an ending."],
    ]);
  });
  it("never answers Under 16: the row is neutral, and pressing it changes nothing he says", () => {
    const run = readFileSync(path.join(__dirname, "../app/welcome/FirstRun.tsx"), "utf8");
    expect(run).toContain("say: answers.ageBand ? AGE_REPLY : ASKS.age,");
    expect(run).toContain("answer({ ageBand: isAgeBand(band) ? band : null });");
    expect(AGE_FLOOR).toEqual({ id: "u16", label: "Under 16" });
  });
});

it("a name is asked for with the account, and never in the walk", () => {
  expect((ASKED as readonly string[]).includes("name")).toBe(false);
  expect(EMPTY_ANSWERS.name).toBeNull();
  expect(readFileSync(path.join(__dirname, "../components/account/PutYourName.tsx"), "utf8")).toContain("maxLength={MAX_NAME}");
  expect(MAX_NAME).toBe(24);
});
