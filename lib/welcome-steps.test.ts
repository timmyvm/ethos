import { readFileSync } from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";
import { AGE_REPLY, FLOOR_REPLY, GOALS, LEVELS, PAINS, PAINS_FULL, UNSURE } from "@/content/portfolio";
import { LESSONS } from "@/content/lessons";
import { SLOTS } from "@/components/press/sentence";
import { AGE_FLOOR } from "./age-gate";
import { EMPTY_ANSWERS, WALK_LAYOUT, stepFromStore, type Answers } from "./answers";
import { lifeOf } from "./life";
import { traitForSaid } from "./lesson-up-next";
import { resolveRepConfig } from "./rep-config";
import { PER_RECORD } from "./record";
import { MAX_NAME } from "./answers";
import { reminderCopy } from "./reminder-copy";
import { sendHour, windowHours } from "./send-time";
import { TOPICS } from "./topics";
import {
  ASKED, ASKS, EASY, FIRST_LESSON, FREE_ONE, KNOCK_HOUR, PHONE_ASKS, PICKED, QUICK, REAL, WALK, aDay, backward, barAt, firstRecordingHref,
  firstSkill, hisPick, inThreeMonths, knock, onward, openAt, startsFor, stepNo, type Kept, type WalkId,
} from "./welcome-steps";

const words = (s: string) => s.replace(/\*\*|##/g, "");
/** a card says a topic short, and the recorder says it whole: every word that matters is the topic's own */
const isShortFor = (short: string, prompt: string) => {
  const said = prompt.toLowerCase().replace(/[’'-]/g, "");
  return short.toLowerCase().replace(/[’'-]/g, "").replace(/[^a-z ]/g, "").split(" ").filter((w) => w.length > 4).filter((w) => !said.includes(w));
};
const kept = (k: Partial<Kept> & { ageBand?: Answers["ageBand"] }): Kept => ({ step: 0, done: false, answers: { ageBand: k.ageBand === undefined ? "18_24" : k.ageBand }, daily: null, start: null, ...k });

describe("the order", () => {
  it("is a hello, six questions and the microphone, and the age is asked before anything is recorded", () => {
    expect(WALK).toEqual(["landing", "hello", "goal", "level", "pains", "age", "daily", "remind", "start"]);
    expect(stepNo("age")).toBeLessThan(stepNo("start"));
  });
  it("has no page that only wants Continue: fourteen presses, and fifteen where the reminder is asked for", () => {
    const presses = (knock: boolean) => WALK.filter((id) => id !== "remind" || knock).reduce((n, id) => n + ((ASKED as readonly string[]).includes(id) ? 2 : 1), 0);
    expect([presses(false), presses(true)]).toEqual([14, 15]);
  });
  it("goes forward through all of it, and past the reminder where none can ring", () => {
    const walk = (knock: boolean) => { const seen: WalkId[] = ["landing"]; while (seen.at(-1) !== "start") seen.push(onward(seen.at(-1)!, knock)); return seen; };
    expect(walk(true)).toEqual([...WALK]);
    expect(walk(false)).toEqual(WALK.filter((id) => id !== "remind"));
    expect(onward("start", true)).toBe("start");
  });
  it("goes back past a reminder that is not there", () => {
    expect(backward("level", true)).toBe("goal");
    expect(backward("start", true)).toBe("remind");
    expect(backward("start", false)).toBe("daily");
    expect(backward("landing", true)).toBe("landing");
  });
});

describe("the line at the top", () => {
  it("says what is coming under his hello, and does not count it: the app has one more, and somebody did count", () => {
    expect(ASKED).toHaveLength(6);
    expect(QUICK).toBe("A few questions, then you talk and I\u00a0count.");
    for (const q of ASKED) expect(ASKS[q].length, q).toBeGreaterThan(8);
  });
  it("opens with a bar or two, stands up seven or eight more as each answer is given, waits for the next, and is never full", () => {
    const bars = (n: number | undefined) => Math.round(n! * SLOTS);
    expect(bars(barAt("goal"))).toBe(2);
    let last = bars(barAt("goal"));
    for (const id of ASKED) {
      /* pressing the key moves nothing: the answer did */
      expect(bars(barAt(id)), id).toBe(last);
      const now = bars(barAt(id, true));
      expect([7, 8], id).toContain(now - last);
      last = now;
    }
    expect(barAt("remind")).toBe(barAt("daily", true));
    expect(last).toBeLessThan(SLOTS);
    /* none on a line of his own, where there is nothing to be part way through */
    for (const id of ["landing", "hello"] as const) expect(barAt(id), id).toBeUndefined();
  });
});

describe("where a stored walk opens", () => {
  it("opens where it was left, and past a reminder that is not asked for here", () => {
    for (const id of WALK) expect(openAt(kept({ step: stepNo(id) }), true)).toBe(id);
    expect(openAt(kept({ step: stepNo("remind") }))).toBe("start");
  });
  it("is never past the age without one", () => {
    for (const id of WALK) {
      const at = openAt(kept({ step: stepNo(id), ageBand: null }), true);
      expect(stepNo(at)).toBeLessThanOrEqual(stepNo("age"));
    }
    for (const daily of [null, 2] as const) for (const start of [null, "easy"] as const) expect(openAt(kept({ done: true, ageBand: null, daily, start }))).toBe("age");
  });
  it("asks a finished one only for what it was never asked, and then it is on the two topics", () => {
    expect(openAt(kept({ done: true }))).toBe("daily");
    expect(openAt(kept({ done: true, daily: 2 }))).toBe("start");
    expect(openAt(kept({ done: true, daily: 2, start: "easy" }))).toBe("start");
  });
  it("lands whoever was half way through the last walk on the page that took theirs up", () => {
    const was = ["landing", "hello", "quick", "goal", "building", "level", "pains", "age", "routine", "daily", "remind", "months", "start", "ready"];
    const now = was.map((_, step) => openAt(kept({ step: stepFromStore(step, 4) }), true));
    expect(Object.fromEntries(was.map((id, i) => [id, now[i]]))).toEqual({
      landing: "landing", hello: "hello", quick: "hello", goal: "goal", building: "level", level: "level", pains: "pains", age: "age",
      routine: "daily", daily: "daily", remind: "remind", months: "daily", start: "start", ready: "start",
    });
  });
  it("lands an older half-finished walk somewhere it can go on from", () => {
    /* the room's walk: the door, the name, the age, what they notice, the level, the hour, the plan, the account */
    const now = [0, 1, 2, 3, 4, 5, 6, 7].map((step) => openAt(kept({ step: stepFromStore(step, 3) })));
    expect(now).toEqual(["landing", "goal", "goal", "goal", "goal", "goal", "daily", "daily"]);
    expect(WALK_LAYOUT).toBe(5);
    for (const layout of [undefined, 1, 2, 3, 4, 5]) for (let step = 0; step < 30; step++) expect(WALK).toContain(openAt(kept({ step: stepFromStore(step, layout) })));
  });
});

describe("the first recording", () => {
  const goals = [...GOALS.map((g) => g.id), null];
  it("is one of the two he offers, all of them among the topics, as long as it says", () => {
    for (const s of [EASY, ...Object.values(REAL)]) {
      const topic = TOPICS.find((t) => t.id === s.topic);
      expect(topic, s.topic).toBeTruthy();
      expect(isShortFor(s.label, topic!.prompt), s.label).toEqual([]);
      /* one line of a poster, at the size a poster has it */
      expect(s.label.length, s.label).toBeLessThanOrEqual(23);
      expect(s.seconds, s.label).toBe(s === EASY ? 30 : 60);
      expect(s.note, s.label).toMatch(s === EASY ? /^Easy\. / : /^Real\. /);
      /* one that needs a job, or a subject, is not one for a seventeen year old with nothing prepared */
      expect((topic as { not?: unknown }).not ?? [], s.label).toEqual([]);
      expect(["opinion", "pitch", "explain"], s.label).toContain(topic!.shape);
    }
  });
  it("is about what they said they want to be able to do: the first of the topics that are there for it, which Today goes on from", () => {
    expect(new Set(goals.map((g) => startsFor(g).real.topic)).size).toBe(goals.length);
    for (const g of goals) expect(startsFor(g).easy).toBe(EASY);
    for (const g of GOALS) expect(startsFor(g.id).real.topic, g.id).toBe(TOPICS.find((t) => (t as { goal?: string }).goal === g.id)!.id);
    expect(startsFor("present").real).toMatchObject({ label: "Open your next talk", note: "Real. Just the first minute." });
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
    expect(href).toBe("/rep?lesson=room-to-land&q=1&topic=t374&goal=60&first=1");
    const p = new URLSearchParams(href.split("?")[1]);
    const c = resolveRepConfig({ lesson: p.get("lesson"), q: p.get("q"), topic: p.get("topic") });
    expect(c.prompt).toBe(TOPICS.find((t) => t.id === "t374")!.prompt);
    expect(c.lessonId).toMatch(/^lesson:room-to-land:/);
    /* nothing picked, however they got here, is the easy one */
    expect(firstRecordingHref({ goal: null, pains: [] }, null)).toContain("topic=t95&goal=30&first=1");
  });
});

describe("before the first recording, and not after it", () => {
  it("they are told what this one costs and what the next one does", () => {
    expect(FREE_ONE).toBe("This one needs no account. The\u00a0next one does, and it’s\u00a0free.");
    const run = readFileSync(path.join(__dirname, "../app/welcome/FirstRun.tsx"), "utf8");
    /* on the page itself, over the small print; and not to somebody who has an account */
    expect(run).toMatch(/\{account \? null : <p className="posters-free"><Sentences>\{FREE_ONE\}<\/Sentences><\/p>\}/);
  });
});

describe("the reminder he asks for is the reminder that comes", () => {
  const now = new Date(2026, 11, 23, 9, 0);
  it("asks for the hours it can come in, and shows tomorrow's own", () => {
    const k = knock({ quietFrom: 22, quietTo: 7, now })!;
    const hours = windowHours(KNOCK_HOUR, 22, 7);
    expect(k.say).toBe("Shall I remind you in the evening?");
    expect(k.line).toBe(`One message a day at the most, between ${hours[0] - 12} and\u00a0${hours.at(-1)! - 12}, and never on a day you’ve talked.`);
    /* word for word what the phone will say tomorrow, by the function that says it */
    const { title, body } = reminderCopy({ hour: sendHour(hours, false, []), onTime: true, last: null, day: "2026-12-24" });
    expect([k.title, k.body]).toEqual([title, body]);
  });
  it("is not asked for when they keep every one of those hours quiet", () => {
    expect(knock({ quietFrom: 17, quietTo: 7, now })).toBeNull();
  });
  it("says one hour when quiet hours leave only one", () => {
    const k = knock({ quietFrom: 19, quietTo: 7, now })!;
    expect(k.line).toMatch(/, at\u00a0\d+, and never on a day you’ve talked\.$/);
  });
  it("says whose question comes next, and that it can be refused, because there is one key", () => {
    expect(PHONE_ASKS).toBe("Your phone asks you next. You can say no there.");
    expect(readFileSync(path.join(__dirname, "../app/welcome/Knock.tsx"), "utf8")).toContain("<small>{PHONE_ASKS}</small>");
  });
});

describe("the sums", () => {
  it("three months is that many grooves, forty five of them fill a record, and the day is ninety from today", () => {
    const now = new Date(2026, 11, 25, 23, 30);
    for (const m of [1, 2, 3] as const) {
      const { minutes, records, by, say } = inThreeMonths(m, now);
      expect(minutes).toBe(m * 90);
      expect(records).toBe(minutes / PER_RECORD);
      /* he says it in hours: nobody has met a record of theirs yet */
      expect(say).toBe(`That’s ${{ 1: "an hour and a half", 2: "three hours", 3: "four and a half hours" }[m]} of you talking.`);
      /* by when is on the record's label, where whoever goes straight on from one minute sees it too */
      expect(by).toBe("by\u00a025\u00a0Mar");
      expect(aDay(m)).toBe(`${m} minute${m > 1 ? "s" : ""} a day`);
    }
    expect(inThreeMonths(2, new Date(2027, 5, 30)).by).toMatch(/^by\u00a028\u00a0Sept?$/);
  });
});

describe("what he says back", () => {
  const replies: string[] = [...[...GOALS, ...LEVELS, ...PAINS, UNSURE].map((o) => o.reply), AGE_REPLY, FLOOR_REPLY, PAINS_FULL, PICKED];
  it("is one short line, dry, with nothing he does not measure and nothing that is not a word of ours", () => {
    for (const r of replies) {
      expect(r.split(/\s+/).length, r).toBeLessThanOrEqual(12);
      expect(r, r).not.toMatch(/[!—]|\b(gym|workout|drill|reps?|training|exercise|journey|unlock|AI)\b/i);
    }
  });
  it("says why the rest have gone down, once three are ticked: he starts with the first, whichever they are", () => {
    expect(PAINS_FULL).toBe("Three will do.\nI’ll start with the first.");
    for (const p of PAINS) for (const q of PAINS) if (p !== q) expect(firstSkill([p.id, q.id])).toBe(p.trait);
    expect(readFileSync(path.join(__dirname, "../app/welcome/FirstRun.tsx"), "utf8")).toMatch(/full \? PAINS_FULL :/);
  });
  it("promises only what a recording is really counted for", () => {
    /* each is a number in the results: fillers, words a minute, restarts, where the pauses fall, words used again */
    expect(PAINS.map((p) => [p.id, p.reply])).toEqual([
      ["fillers", "I’ll count every filler. Nothing personal."], ["rushing", "I’ll clock your words a minute."], ["trailing", "I’ll count the ones you don’t finish first time."],
      ["freezing", "I’ll mark where every pause falls."], ["flat", "I’ll count the words you repeat."], ["rambling", "One claim, one example, an ending."],
    ]);
  });
  it("answers every age the same way, Under 16 too, and the key reads back whichever it was: nothing says which of them gets in", () => {
    const run = readFileSync(path.join(__dirname, "../app/welcome/FirstRun.tsx"), "utf8");
    expect(run).toContain("young ? FLOOR_REPLY : answers.ageBand ? AGE_REPLY : null");
    expect(run).toContain("cta: mine(young ? AGE_FLOOR.label :");
    expect(run).toContain("answer({ ageBand: isAgeBand(band) ? band : null });");
    /* the same short voice for every age, Under 16 too: nothing says which of them gets in */
    expect(AGE_REPLY).toBe("Thanks.");
    expect(FLOOR_REPLY).toBe("Under 16, then.");
    expect(AGE_REPLY).not.toMatch(/four|asks/i);
    expect(FLOOR_REPLY).not.toMatch(/four|asks/i);
    expect(AGE_FLOOR).toEqual({ id: "u16", label: "Under 16" });
    /* the bands first, and then it, apart from them: it was where a thumb lands */
    expect(run).toMatch(/const AGES[^=]*= \[\.\.\.AGE_BANDS\.map\([^\n]*\{ \.\.\.AGE_FLOOR, apart: true \}\];/);
  });
  it("says to somebody who is not sure that he will listen, over the next question, and does not make them press anything after it", () => {
    const run = readFileSync(path.join(__dirname, "../app/welcome/FirstRun.tsx"), "utf8");
    expect(UNSURE.label).toBe("I’m not sure yet");
    expect(run).toMatch(/other: \{ label: UNSURE\.label, onPress: notSure \}/);
    expect(run).toMatch(/before: unsure && !answers\.pains\.length \? UNSURE\.reply : null/);
  });
});

it("a name is asked for with the account, and never in the walk", () => {
  expect((ASKED as readonly string[]).includes("name")).toBe(false);
  expect(EMPTY_ANSWERS.name).toBeNull();
  expect(readFileSync(path.join(__dirname, "../components/account/PutYourName.tsx"), "utf8")).toContain("maxLength={MAX_NAME}");
  expect(MAX_NAME).toBe(24);
});
