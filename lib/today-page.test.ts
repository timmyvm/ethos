import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import type { TodayState } from "@/components/home/useToday";
import type { RepSpine } from "./client-data";
import { ROW_ORDER, bestScore, scoreBefore, weekStrip, type RowKind } from "./home";
import { bestRecording } from "./log";
import type { Said } from "./life";

/*
 * Today itself (components/home/Today.tsx), drawn for every state its reads can be in.
 * What each line says is lib/home.test.ts; this holds the page to its one shape: a
 * record that is always the key, named by what pressing it does, over one row and never
 * two; lit while there is something left to say today, and white once there is not. How it
 * looks is scripts/look-today.mjs, and what a finger does is scripts/check-today.mjs.
 */
const at = vi.hoisted(() => ({ state: null as unknown, resting: false, lost: null as unknown, /** they have come here from the recorder or from what came of a recording (components/press/carry.ts) */ crossing: false, /** motion is off: as it is wherever there is no window */ still: true }));
vi.mock("next/navigation", () => ({ useRouter: () => ({ push() {}, replace() {}, prefetch() {} }), useSearchParams: () => new URLSearchParams(), usePathname: () => "/" }));
vi.mock("@/components/home/useToday", () => ({ useToday: () => at.state }));
vi.mock("@/components/OutboxRetry", async (real) => ({ ...(await real<typeof import("@/components/OutboxRetry")>()), useUnheard: () => ({ landing: at.lost, done() {} }) }));
vi.mock("./account-gate", async (real) => ({ ...(await real<typeof import("./account-gate")>()), resting: () => at.resting }));
vi.mock("./supabase-browser", () => ({ supabaseBrowser: () => null, sessionToken: async () => null, currentSession: async () => null }));
vi.mock("@/components/press/carry", async (real) => ({ ...(await real<typeof import("@/components/press/carry")>()), isCrossing: () => at.crossing }));
vi.mock("@/components/press/still", async (real) => ({ ...(await real<typeof import("@/components/press/still")>()), still: () => at.still }));
const { Today } = await import("@/components/home/Today");
/** what the page behind it says, word for word */

/** Six in the evening on a Tuesday. They were here on the Monday, so they have met this week's boss (lib/once-a-day.ts). */
const NOW = new Date(2026, 10, 10, 18);
const day = (ago: number) => new Date(NOW.getTime() - ago * 86_400_000).toISOString();
const PRACTICES = ["the-cold-open", "closed-mouth", "the-crutch", "the-landing", "inside-or-after", "the-long-one", "finish-it", "know-the-landing", "or-rather", "room-to-land", "one-gear-down", "change-gear", "name-it-once", "short-and-concrete", "second-pass"].flatMap((l) => [1, 2, 3].map((n) => `lesson:${l}:${n}`));
function spoken(n: number, last = 1) {
  const spine = Array.from({ length: n }, (_, i) => ({ id: `r${i}`, created_at: day(n - 1 - i + last), lesson_id: PRACTICES[i % 45], stars: 2, ethos_index: 600 + i, mode: "daily", scorable: true })) as unknown as RepSpine[];
  const rows = spine.map((r) => ({ ...r, duration_s: 60, fillers: [{ word: "um", t: 4 }], pauses: [{ t: 20, len: 1.5 }] })) as unknown as Said[];
  return { spine, said: { rows, weakest: [] as never[] } };
}
const state = (over: Partial<TodayState> = {}): TodayState => ({
  ...spoken(12), streak: { current: 12, longest: 12, atRisk: true, didToday: false, frozenInRun: 0 } as never, now: NOW, me: { pool: "all", focus: null, goal: null, minutes: 1 }, premium: false, used: 0, rescued: 0, counted: null, saves: 0, signs: false,
  reading: false, failed: false, retry: async () => {}, online: true, kept: null, waiting: null, asked: true, refresh() {}, send: { sending: null, failed: null, send: async () => {} } as never, ...over,
});
const NOT_READ = { spine: null, said: null, streak: null } as const;
type Over = Partial<TodayState> & { unheard?: unknown; /** the last day they had Today open */ here?: string };
const draw = ({ unheard = null, here = "2026-11-09", ...over }: Over = {}) => {
  at.state = state(over);
  at.lost = unheard;
  localStorage.setItem("ethos.today.once", JSON.stringify({ day: here, said: ["lit"] }));
  const html = renderToStaticMarkup(createElement(Today));
  return {
    html,
    rows: [...html.matchAll(/data-look="today-row" data-row="(\w+)"/g)].map((m) => m[1]),
    row: html.match(/<(?:a|button|div)[^>]*data-look="today-row"[\s\S]*$/)?.[0] ?? "",
    deck: html.match(/<div class="rc"[^>]*data-deck="(\w+)"/)?.[1] ?? null,
    record: html.match(/<button[^>]*class="rc-disc"[^>]*>/)?.[0] ?? "",
    says: html.match(/<span class="rc-label"><span[^>]*>[\s\S]*?<span>([^<]*)<\/span>/)?.[1] ?? null,
    talk: html.match(/data-talk="([^"]*)"/)?.[1].replace(/&amp;/g, "&") ?? null,
    text: html.replace(/<svg[\s\S]*?<\/svg>/g, "").replace(/<[^>]+>/g, " ").replace(/&nbsp;|\u00a0/g, " ").replace(/\s+/g, " ").replace(/&#x27;/g, "'").trim(),
  };
};
const label = (record: string) => record.match(/aria-label="([^"]*)"/)?.[1];
const TAKE = { id: "1-x", name: "Your first sentence", topic: "x", seconds: 62, at: 0, consent: false, sending: false };
const LEFT = { id: "2-x", href: "/rep?lesson=the-landing&q=1", name: "x", seconds: 14, keptOn: "2026-11-10", rep: { createdAt: NOW.getTime() } } as never;
const LOST = { id: "3-x", repId: null, lessonId: "lesson:the-landing:1", seconds: 14, ethosIndex: null, dropped: true, unheard: true, at: NOW.getTime() };

beforeEach(() => {
  at.resting = false;
  at.crossing = false;
  at.still = true;
  const disk = new Map<string, string>();
  vi.stubGlobal("localStorage", { getItem: (k: string) => disk.get(k) ?? null, setItem: (k: string, v: string) => void disk.set(k, v), removeItem: (k: string) => void disk.delete(k), key: () => null, length: 0 });
});
afterEach(() => vi.unstubAllGlobals());

/** Each kind of row, by the state that brings it. */
const BRINGS: Record<RowKind, Over> = {
  unheard: { unheard: LOST }, waiting: { waiting: TAKE }, kept: { kept: LEFT }, failed: { failed: true, ...NOT_READ }, frozen: { rescued: 1 }, spent: { used: 3 }, offline: { online: false },
  boss: { here: "2026-11-08" }, today: spoken(12, 0), lessons: {},
};

describe("Today is one thing to do", () => {
  it("has one row under the record, whatever is so, and the one lib/home.ts puts first", () => {
    for (const [i, first] of ROW_ORDER.entries()) {
      /* everything from this one down, all at once */
      const all = Object.assign({}, ...ROW_ORDER.slice(i).map((k) => BRINGS[k]).reverse()) as Over;
      expect(draw(all).rows, first).toEqual([first]);
    }
  });

  it("has the record as its key in every one of them, named by what pressing it does", () => {
    for (const k of ROW_ORDER.filter((k) => k !== "failed" && k !== "today")) {
      const { record, talk, deck, says } = draw(BRINGS[k]);
      expect(label(record), k).toBe("Talk for a minute about: A time you were completely wrong in public");
      expect(record, k).not.toMatch(/aria-disabled|data-low/);
      expect([deck, says], k).toEqual(["lit", "Talk"]);
      expect(talk, k).toMatch(/^\/rep\?lesson=inside-or-after&q=1&/);
    }
  });

  it("says one heading, and it is the topic", () => {
    const { html } = draw();
    expect(html.match(/<h1\b/g)).toHaveLength(1);
    expect(html).toMatch(/<h1[^>]*>A time you were completely wrong in public<\/h1>/);
  });
});

describe("a day that is done", () => {
  const done = (over: Partial<TodayState> = {}) => draw({ ...spoken(12, 0), ...over });

  it("is white, and says so where the topic was; the record is still a key, for one more", () => {
    const { deck, says, text, html, record, talk } = done();
    expect([deck, says]).toEqual(["done", "One more"]);
    expect(text).toContain("That’s today done");
    expect(text).toContain("Your 1:00 is groove 12 of 45.");
    expect(html).not.toMatch(/Another topic|today-topic/);
    expect(html.match(/<h1\b/g)).toHaveLength(1);
    expect(label(record)).toMatch(/^One more, a minute/);
    expect(record).not.toMatch(/aria-disabled/);
    expect(talk).toMatch(/^\/rep\?/);
  });

  it("has no orange on the record: no place waiting for the next one, and the needle on what they said", () => {
    const disc = done().html.match(/<div class="rc"[\s\S]*?<div class="today-foot"/)![0];
    expect(disc).not.toMatch(/var\(--go\)/);
    expect(disc).not.toMatch(/class="[^"]*rc-next/);
    expect(draw().html).toMatch(/rc-next/);
  });

  it("is not done part of the way through two or three minutes, nor while one more keeps a run", () => {
    const part = done({ me: { pool: "all", focus: null, goal: null, minutes: 3 } });
    expect([part.deck, part.says]).toEqual(["lit", "Talk"]);
    expect(part.text).toContain("1:00 of 3:00 so far");
    const saves = done({ saves: 5 });
    expect(saves.deck).toBe("lit");
    expect(saves.text).toContain("One more keeps your 5 days");
  });

  it("is done as well when what they said is still waiting to be sent, and does not say that it is on the record", () => {
    const { deck, text, rows } = draw({ waiting: { ...TAKE, at: NOW.getTime() } });
    expect(deck).toBe("done");
    expect(text).toContain("It goes on the record once it’s sent.");
    expect(rows).toEqual(["waiting"]);
    expect(draw({ waiting: { ...TAKE, at: NOW.getTime() - 86_400_000 } }).deck).toBe("lit");
  });
});

describe("what it says when it does not know", () => {
  it("says nothing of theirs while it reads, and never looks wiped: rings of dots, on a record that is lit and can be pressed", () => {
    const { text, record, rows, deck, html } = draw({ ...NOT_READ, reading: true });
    /* both panes are dots where their numbers and their words will stand, the arrows are there and down with their word beside them, and nothing else is said */
    expect(text).toBe("Talk Another");
    /* the days' pane is the one it will be, and its week is seven outlines: nobody knows yet which were spoken on, and the phone knows which is today */
    expect(html).toMatch(/<div class="today-days pane" aria-hidden="true">/);
    const week = html.match(/<span class="today-week" data-unread="">[\s\S]*?<\/span>/)![0];
    expect(week.match(/<i\b/g)).toHaveLength(7);
    expect(week).not.toMatch(/data-spoken|data-saved|data-lands/);
    expect(week.match(/data-today/g)).toHaveLength(1);
    expect(deck).toBe("lit");
    expect(label(record)).toBe("Talk for a minute");
    expect(record).not.toMatch(/aria-disabled|data-low/);
    expect(html).toMatch(/rc-unread/);
    expect(rows).toEqual([]);
  });

  it("has as many rings of dots as the phone has counted, and the gold ones behind it", () => {
    const rings = (counted: number | null) => { const { html } = draw({ ...NOT_READ, reading: true, counted }); return { rings: (html.match(/rc-unread[\s\S]*?<\/svg>/)?.[0].match(/<circle/g) ?? []).length, gold: /class="rc-gold"/.test(html) }; };
    expect(rings(12)).toEqual({ rings: 12, gold: false });
    expect(rings(51)).toEqual({ rings: 6, gold: true });
    expect(rings(45)).toEqual({ rings: 45, gold: false });
    /* and some, where it has counted nothing */
    expect(rings(null)).toEqual({ rings: 9, gold: false });
  });

  it("never prints a nought for something it could not read, and still lets them talk", () => {
    const { text, record, talk, rows, html } = draw({ ...NOT_READ, failed: true });
    expect(text).not.toMatch(/\d/);
    expect(text).not.toMatch(/days?\b/);
    expect(rows).toEqual(["failed"]);
    expect(text).toContain("Your record didn’t load It’s safe. Try again");
    /* and a week that could not be read is not seven days that were missed: it is outlines, and says that it is unread */
    expect(html).toMatch(/<ol class="today-week" data-unread="" aria-label="The last seven days">/);
    expect(html).toMatch(/rc-unread/);
    expect(label(record)).toMatch(/^Talk for a minute/);
    /* a topic by itself: it does not know which lesson is next, so it files it under none */
    expect(talk).toMatch(/^\/rep\?topic=t2&/);
  });

  it("offers to try again only where there is something to try it on", () => {
    expect(draw({ ...NOT_READ, failed: true, online: false }).text).not.toMatch(/try again/i);
  });

  it("is a record with nothing on it for somebody who has never spoken, and starts their first", () => {
    const { text, talk, rows, html } = draw({ spine: [], said: { rows: [], weakest: [] }, streak: { current: 0 } as never });
    expect(rows).toEqual(["lessons"]);
    expect(text).toContain("Your first sentence Your first lesson");
    expect(text).not.toMatch(/\b0\b|days/);
    expect(talk).toMatch(/&first=1/);
    expect(html).toContain('data-name=""');
    expect(html).not.toMatch(/rc-unread/);
  });
});

describe("the score at the top", () => {
  it("says that it is their last one, and is the way to the Log", () => {
    const { html, text } = draw();
    /* a number, held: a pane in the booth's own ink, and it is pressed */
    expect(html).toMatch(/<a[^>]*data-dark=""[^>]*class="today-number pane booth"[^>]*href="\/history"/);
    expect(html).toContain('aria-label="Your last score, 611 out of 1000. Open the Log"');
    expect(text).toMatch(/^611 last score/);
  });
  it("stands beside its dial, which holds it against their best, one gold tick, without a word about it or about their usual score", () => {
    const dial = (over: Over = {}) => draw(over).html.match(/<a[^>]*class="today-number pane booth"[\s\S]*?<\/a>/)?.[0] ?? "";
    /* twelve scores, 600 to 611: the last is the best */
    expect(dial()).toMatch(/class="dial-tick"[^>]*data-best=""/);
    /* their usual score is the Log's line's: on a dial this small its dot was a speck beside the tick */
    expect(dial()).not.toMatch(/dial-usual/);
    expect(dial().match(/data-on=""/g)).toHaveLength(Math.round((611 / 1000) * 24));
    expect(draw().text).not.toMatch(/usual|best|under|over your/i);
    /* one score is not yet a best */
    expect(dial(spoken(1))).not.toMatch(/data-best/);
    /* and after words the support line came up for it is held against nothing */
    at.resting = true;
    const after = dial(spoken(12, 0));
    expect(after).not.toMatch(/data-best|dial-usual/);
  });
  it("is our name until there is one, beside the dial with nothing lit on it: where the page is an instrument, the instrument is there before there is anything to read on it", () => {
    const { html } = draw({ spine: [], said: { rows: [], weakest: [] }, streak: { current: 0 } as never });
    const pane = html.match(/<p[^>]*class="today-number pane booth"[\s\S]*?<\/p>/)?.[0] ?? "";
    expect(pane).toContain('<b data-name="">ethos</b><span class="dial"');
    expect(pane).toMatch(/dial-tick/);
    /* no tick is lit, no best is marked, and no nought is said */
    expect(pane).not.toMatch(/data-on|data-best|dial-usual|>0</);
    /* and the days before a first recording are outlines: six solid grey ones said six days had been missed, to somebody who had had the app for a minute */
    expect(html).toMatch(/<div class="today-seven pane"><ol class="today-week" data-unread="" aria-label="The last seven days">/);
  });
  it("is not moved by the boss, a game or Hostile Q&A, and is not there with only those", () => {
    const { spine, said } = spoken(3, 0);
    const lost = (rows: RepSpine[]) => rows.map((r, i) => (i === rows.length - 1 ? { ...r, lesson_id: "boss:el-nino", mode: "boss", ethos_index: 401 } : r)) as RepSpine[];
    expect(draw({ spine: lost(spine), said }).text).toMatch(/^601 last score/);
    expect(draw({ spine: lost(spine.slice(0, 1)), said: { ...said, rows: said.rows.slice(0, 1) } }).text).toMatch(/^ethos /);
  });
});

describe("the days in a row", () => {
  const days = (over: Partial<TodayState>) => draw(over).html.match(/<button[^>]*class="today-days pane"[^>]*>/)?.[0] ?? null;
  const run = (current: number) => ({ streak: { current } as never });

  it("open his whole tail, and say whether today is one of them", () => {
    expect(days({})).toMatch(/aria-label="12 days in a row, not yet today"/);
    expect(days({})).toMatch(/aria-haspopup="dialog"/);
    /* days in a row are earned, so their pane is gold */
    expect(days({})).toMatch(/data-hue="gold"/);
    expect(days({})).not.toMatch(/data-today/);
    expect(days(spoken(12, 0))).toMatch(/data-today=""/);
    expect(days(spoken(12, 0))).toMatch(/aria-label="12 days in a row"/);
    expect(days({ ...spoken(1, 0), ...run(1) })).toMatch(/aria-label="1 day in a row"/);
  });

  /* the last seven days in the days' own pane, oldest first: "s" a gold stripe, "v" one that is only its gold edge, "-" a grey one, and "t" on today's */
  const week = (over: Over) => [...(draw(over).html.match(/class="today-week"[\s\S]*?<\/(?:span|ol)>/)?.[0] ?? "").matchAll(/<i[^>]*>/g)].map(([i]) => `${/data-spoken/.test(i) ? "s" : /data-saved/.test(i) ? "v" : "-"}${/data-today/.test(i) ? "t" : ""}${/data-lands/.test(i) ? "!" : ""}`);
  it("are seen to change: the stripe at the end is only its ring until they have spoken, and then it is gold and lands", () => {
    expect(week({})).toEqual(["s", "s", "s", "s", "s", "s", "-t"]);
    expect(week(spoken(12, 0))).toEqual(["s", "s", "s", "s", "s", "s", "st!"]);
    /* nothing lands after words the support line came up for: but a day they spoke on is a day they spoke on */
    at.resting = true;
    expect(week(spoken(12, 0))).toEqual(["s", "s", "s", "s", "s", "s", "st"]);
  });

  it("are a week of stripes in his tail's own language: gold for a day they spoke on, grey for one they did not, and no green dot or curled tail", () => {
    /* three in a row, the last of them yesterday */
    expect(week({ ...spoken(3), ...run(3) })).toEqual(["-", "-", "-", "s", "s", "s", "-t"]);
    const { html } = draw();
    expect(html).not.toMatch(/week-strip|today-tail|#1F4A44/i);
    /* inside the key they are a picture of what its name says */
    expect(html).toMatch(/<span class="today-week" aria-hidden="true">/);
  });

  it("are not there when there are none, and nothing says it failed", () => {
    const back = draw({ ...spoken(12, 5), ...run(0) });
    expect(back.html).not.toMatch(/today-tail|today-days/);
    /* the pane is the week by itself: its letters, and no number at all. Nothing in a row has been earned, so it is not gold; and it was read, so a day with nothing on it is one that was missed */
    expect(back.html).toMatch(/<div class="today-seven pane"><ol class="today-week" aria-label="The last seven days">/);
    expect(back.html).not.toMatch(/data-hue="gold"|data-unread/);
    expect(back.html.match(/<div class="today-seven pane">[\s\S]*?<\/div>/)![0].replace(/<[^>]+>/g, "")).toMatch(/^[SMTWF]{7}$/);
    expect(back.text).toContain("There you are.");
    expect(back.text).not.toMatch(/broke|lost|missed|again|ended|\bago\b/i);
  });

  it("say why today does not count yet when its only recording has not been sent", () => {
    expect(days({ waiting: { ...TAKE, at: NOW.getTime() } })).toContain("12 days in a row. Today counts once it’s sent");
    expect(days({ waiting: { ...TAKE, at: NOW.getTime() - 86_400_000 } })).toContain("not yet today");
    expect(days({ ...spoken(12, 0), waiting: { ...TAKE, at: NOW.getTime() } })).toContain('aria-label="12 days in a row"');
  });
});

describe("the week's boss", () => {
  it("has the row on the first day they are here in his week, whichever that is, and never over a guest who has a name to sign", () => {
    expect(draw({ here: "2026-11-08" }).rows).toEqual(["boss"]);
    expect(draw({ here: "2026-11-09" }).rows).toEqual(["lessons"]);
    expect(draw({ ...spoken(1, 1), here: "2026-11-08", signs: true }).rows).toEqual(["sign"]);
  });
  it("is a key of its own: his face on its cover, what it is over what it is about, and all of it in one name for somebody who cannot see it", () => {
    const { row, text } = draw({ here: "2026-11-08" });
    expect(row).toMatch(/^<a[^>]*data-cover=""[^>]*class="choice pk boss-key"/);
    expect(row).toMatch(/aria-label="This week’s boss: [^".]+\. Read it, then say it from memory"/);
    expect(row).toMatch(/<span class="pk-cover" aria-hidden="true"><span><svg/);
    /* two lines, with nine over them and nine under: the third, "Read it, then say it from memory", filled the key from edge to edge, and is the first thing his own page says */
    expect(row).toMatch(/<span class="cap">This week’s boss<\/span><b>[^<]+<\/b><\/span>/);
    expect(row).not.toMatch(/<small/);
    expect(text).toMatch(/This week’s boss \S/);
  });
});

describe("the booth the record stands in", () => {
  it("is the one ink panel on the page, with the record, its arrows and how full it is in it", () => {
    const { html, text } = draw();
    expect(html.match(/class="(?:[^"]* )?booth(?: [^"]*)?"/g)).toEqual(['class="today-number pane booth"', 'class="rc-deck booth"']);
    expect(html).toMatch(/<div class="rc-deck booth" data-dark=""[^>]*><span class="booth-rings" aria-hidden="true"><\/span><div class="rc"/);
    expect(html).toMatch(/<div class="today-swap"><button[^>]*aria-label="Another topic"/);
    expect(text).toContain("12 of 45 grooves");
  });
  it("says how full it is once: not where the words over it say which groove today's is, not before there is one, not while it reads, and not after words the support line came up for", () => {
    expect(draw(spoken(12, 0)).text.match(/of 45/g)).toHaveLength(1);
    expect(draw({ waiting: { ...TAKE, at: NOW.getTime() } }).text).toContain("12 of 45 grooves");
    expect(draw({ spine: [], said: { rows: [], weakest: [] }, streak: { current: 0 } as never }).text).not.toMatch(/grooves/);
    expect(draw({ ...NOT_READ, reading: true }).text).not.toMatch(/grooves/);
    expect(draw({ ...NOT_READ, failed: true }).text).not.toMatch(/grooves/);
    at.resting = true;
    expect(draw(spoken(12, 0)).text).not.toMatch(/groove/);
  });
  it("has him down behind the record: behind it he is too small to be a moment, and he is never furniture", () => {
    for (const over of [{}, spoken(12, 0), { ...NOT_READ, reading: true }, { here: "2026-11-08" }] as Over[]) expect(draw(over).html).toMatch(/<div class="rc"[^>]*data-him="down"/);
  });
});

describe("what the top of it is worked out from", () => {
  const at0 = (ago: number, n: number | null) => ({ created_at: day(ago), ethos_index: n });
  it("has the same best as the Log's line has in gold: the highest of all there are, once there are two", () => {
    for (const rows of [[], [at0(3, 640)], [at0(3, 640), at0(2, null)], [at0(3, 640), at0(2, 612)], [at0(4, 612), at0(3, 702), at0(2, 702), at0(1, null)]]) expect(bestScore(rows), JSON.stringify(rows)).toBe(bestRecording(rows)?.ethos_index ?? null);
  });
  it("knows which recording their last score is, and the score before it: no game or boss is either, and one score has none before it", () => {
    const row = (id: string, ago: number, n: number | null, lesson_id = "lesson:the-landing:1", mode = "daily") => ({ id, created_at: day(ago), ethos_index: n, lesson_id, mode });
    expect(scoreBefore([])).toBeNull();
    expect(scoreBefore([row("a", 3, null)])).toBeNull();
    expect(scoreBefore([row("a", 3, 640)])).toEqual({ last: "a", before: null });
    /* whatever order they are read in, and past one that has no score of its own */
    expect(scoreBefore([row("c", 1, 702), row("a", 3, 640), row("x", 2, null), row("b", 2.5, 612)])).toEqual({ last: "c", before: 612 });
    expect(scoreBefore([row("a", 3, 640), row("b", 2, 612), row("g", 1, 401, "boss:el-nino", "boss"), row("h", 0.5, 500, "game:rush")])).toEqual({ last: "b", before: 640 });
    /* and the last of them is the one the pane says */
    const { spine } = spoken(12, 0);
    expect(scoreBefore(spine as never)).toEqual({ last: "r11", before: 610 });
  });
  it("has a day a run got over without a recording as saved, never as spoken, and never one they spoke on as saved", () => {
    const { spine } = spoken(3, 2);
    const strip = weekStrip(spine, NOW, [new Date(NOW.getTime() - 86_400_000), new Date(NOW.getTime() - 2 * 86_400_000)]);
    /* spoken four, three and two days ago; yesterday and the day before were got over, and the day before was one they spoke on anyway */
    expect(strip.map((d) => (d.spoken ? "s" : d.saved ? "v" : "-")).join("")).toBe("--sssv-");
    expect(strip.at(-1)).toMatchObject({ today: true, spoken: false, saved: false });
    expect(strip.filter((d) => d.spoken && d.saved)).toEqual([]);
  });
});

describe("what in the row can be pressed", () => {
  const chevron = /M2 2 7 7-7 7|m2 2 7 7-7 7/;
  it("has a chevron, and goes to what it says", () => {
    for (const [kind, to] of [["unheard", "/rep?lesson=the-landing"], ["waiting", "/history"], ["kept", "/rep?lesson=the-landing&amp;q=1&amp;kept="], ["boss", "/boss?from=today"], ["today", "/rep/r11?from=today"], ["spent", "/rep?lesson="], ["offline", "/rep?lesson="]] as const) {
      const { row } = draw(BRINGS[kind]);
      expect(row, kind).toMatch(/^<a/);
      expect(row, kind).toContain(`href="${to}`);
      /* the boss's is a key, paper with a lip: that says press me, and a key has no chevron */
      if (kind === "boss") expect(row.slice(0, row.indexOf("</a>")), kind).not.toMatch(chevron);
      else expect(row.slice(0, row.indexOf("</a>")), kind).toMatch(chevron);
    }
    const { row } = draw();
    expect(row).toMatch(/^<button[^>]*aria-haspopup="dialog"/);
    expect(row.slice(0, row.indexOf("</button>"))).toMatch(chevron);
  });

  it("asks for the yes to the AI services itself, where that is all a recording is waiting for", () => {
    /* with a signal or without: said with none, the yes waits on the phone, and from then on it does send itself (lib/ai-consent.ts) */
    for (const online of [true, false]) {
      const { row, text } = draw({ waiting: { ...TAKE, consent: true }, online });
      expect(row).toMatch(/^<button[^>]*aria-haspopup="dialog"/);
      expect(text).toContain("It needs your yes before it can go");
      expect(text).not.toContain("sends itself");
    }
  });

  it("and what is only news is only words", () => {
    for (const kind of ["frozen", "failed"] as const) {
      const { row } = draw(BRINGS[kind]);
      expect(row, kind).toMatch(/^<div/);
      expect(row, kind).not.toMatch(chevron);
      expect(row, kind).not.toMatch(/^<div[^>]*data-press/);
    }
  });

  it("says that it is offline itself, so the strip over the tabs need not", () => {
    for (const over of [{ online: false }, { online: false, waiting: TAKE }, { online: false, failed: true, ...NOT_READ }]) expect(draw(over).row).toMatch(/^<\w+[^>]*data-says="offline"/);
    expect(draw({ waiting: TAKE }).row).not.toMatch(/data-says/);
  });

  it("deletes nothing, and sends nothing: that is the Log's", () => {
    for (const k of ROW_ORDER) expect(draw(BRINGS[k]).text, k).not.toMatch(/delete|send it/i);
  });

  it("says how many ums there are today, and day 1's beside them only where there were more", () => {
    const today = spoken(12, 0);
    expect(draw(today).text).toContain("1 um today Your 1:00, word for word");
    today.said.rows[0] = { ...today.said.rows[0], fillers: Array.from({ length: 7 }, (_, i) => ({ word: "um", t: i })) };
    expect(draw(today).text).toContain("1 um today 7 on day 1");
  });

  it("goes to the microphone where it says that they can talk anyway: the record's own way there", () => {
    for (const kind of ["spent", "offline"] as const) { const { row, talk, text } = draw(BRINGS[kind]); expect(text).toMatch(/[Tt]alk anyway/); expect(row.match(/^<a[^>]*href="([^"]*)"/)?.[1].replace(/&amp;/g, "&"), kind).toBe(talk); }
  });
});

describe("home with a new score", () => {
  /** Twelve of them, the last made this minute by the phone's own clock: that is what "just now" is measured by. */
  const made = (ago = 0) => {
    const { spine, said } = spoken(12, 0), shift = Date.now() - NOW.getTime() - ago;
    const on = <T extends { created_at: string }>(r: T): T => ({ ...r, created_at: new Date(Date.parse(r.created_at) + shift).toISOString() });
    return { spine: spine.map(on), said: { ...said, rows: said.rows.map(on) }, now: new Date() };
  };
  const pane = (over: Over) => draw(over).html.match(/<a[^>]*class="today-number pane booth"[\s\S]*?<\/a>/)?.[0] ?? "";
  /** what a number on its wheels says: the one figure of each wheel that is words (components/log/Roll.tsx) */
  const wheels = (html: string) => [...html.matchAll(/<i data-d="\d">(\d)<\/i>/g)].map((m) => m[1]).join("");

  it("stands on the score before it, on the Log's wheels, until the beat it rolls on; and is named by the new one from the first frame", () => {
    at.crossing = true;
    at.still = false;
    const now = pane(made());
    expect(now).toMatch(/class="log-wheels"/);
    expect(wheels(now)).toBe("610");
    /* the dial is on the one before as well, and has not swept yet */
    expect(now.match(/data-on=""/g)).toHaveLength(Math.round((610 / 1000) * 24));
    expect(now).not.toMatch(/data-arrives/);
    expect(now).toContain('aria-label="Your last score, 611 out of 1000. Open the Log"');
  });

  it("is simply there on an ordinary open, with less motion, home without one, and after words the support line came up for", () => {
    const plain = (over: Over, why: string) => { const html = pane(over); expect(html, why).not.toMatch(/log-wheels|data-arrives/); expect(html, why).toMatch(/<b class="fig">611<\/b>/); };
    plain(made(), "an ordinary open");
    at.crossing = true;
    plain(made(), "less motion");
    at.still = false;
    /* home from the recorder without a word: the newest was made yesterday, and was seen then */
    plain(made(86_400_000), "nothing new");
    /* the newest has no score of its own (the fourth of a day has stars only): the one in the pane is an old one */
    const starred = made(60_000), at12 = new Date().toISOString();
    starred.spine = [...starred.spine, { ...starred.spine.at(-1)!, id: "r12", created_at: at12, ethos_index: null }];
    starred.said = { ...starred.said, rows: [...starred.said.rows, { ...starred.said.rows.at(-1)!, id: "r12", created_at: at12 }] };
    plain(starred, "a new one with no score");
    at.resting = true;
    plain(made(), "after the support line");
  });
});

describe("a guest who has had their one recording", () => {
  const guest = (over: Partial<TodayState> = {}) => draw({ ...spoken(1, 0), signs: true, streak: { current: 1 } as never, ...over });

  it("reads on the record what pressing it does, and is asked for nothing else", () => {
    const { deck, says, text, html, record, talk, rows, row } = guest();
    expect([deck, says]).toEqual(["lit", "Sign up"]);
    expect(text).toContain("The next one needs an account");
    expect(text).toContain("It’s free, and it keeps your first one too.");
    expect(label(record)).toMatch(/^Sign up/);
    expect(talk).toBe("/welcome/name?next=%2F");
    expect(html).not.toMatch(/Another topic|today-topic/);
    expect(text).not.toMatch(/one more|today done/i);
    /* the row under the record is only what an account costs, which is nothing: news, said once, with nothing in it to press and no way anywhere */
    expect(rows).toEqual(["sign"]);
    expect(row).toMatch(/^<div role="status"/);
    expect(row).not.toMatch(/^<div[^>]*data-press|href=|M2 2 7 7-7 7|m2 2 7 7-7 7/);
    expect(text.match(/It’s free/g)).toHaveLength(1);
  });

  it("is still told what is theirs to deal with, and then what an account costs is under the title", () => {
    expect(guest({ kept: LEFT }).rows).toEqual(["kept"]);
    expect(guest({ waiting: TAKE }).rows).toEqual(["waiting"]);
    const { text } = guest({ kept: LEFT });
    expect(text).toContain("The next one needs an account It’s free, and it keeps your first one too.");
    expect(text.match(/It’s free/g)).toHaveLength(1);
  });
});

describe("home after words the support line came up for", () => {
  it("counts nothing at them, asks for nothing, and lights nothing; he is quiet, and the record can be pressed as ever", () => {
    const today = spoken(12, 0);
    today.said.rows[0] = { ...today.said.rows[0], fillers: Array.from({ length: 7 }, (_, i) => ({ word: "um", t: i })) };
    expect(draw(today).text).toMatch(/\d+ (um|filler)s? today/);
    at.resting = true;
    for (const signs of [false, true]) {
      const after = draw({ ...today, signs });
      expect(after.deck).toBe("done");
      expect(after.text).not.toMatch(/One more|on the record|groove|(ums?|likes) today|on day 1|needs an account/i);
      expect(after.html).toMatch(/data-pose="neutral"/);
      expect(after.record).not.toMatch(/aria-disabled/);
    }
    expect(draw(today).rows).toEqual(["lessons"]);
    expect(draw(today).says).toBe("Talk");
  });
});
