import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import type { TodayState } from "@/components/home/useToday";
import type { RepSpine } from "./client-data";
import { ROW_ORDER, type RowKind } from "./home";
import type { Said } from "./life";

/*
 * Today itself (components/home/Today.tsx), drawn for every state its reads can be in.
 * What each line says is lib/home.test.ts; this holds the page to its one shape: a
 * record that is always the key, named by what pressing it does, over one row and never
 * two. How it looks is scripts/look-today.mjs, and what a finger does is
 * scripts/check-today.mjs.
 */
const at = vi.hoisted(() => ({ state: null as unknown, tester: false, resting: false }));
vi.mock("next/navigation", () => ({ useRouter: () => ({ push() {}, replace() {}, prefetch() {} }), useSearchParams: () => new URLSearchParams(), usePathname: () => "/" }));
vi.mock("@/components/home/useToday", () => ({ useToday: () => at.state }));
vi.mock("./tester-client", async (real) => ({ ...(await real<typeof import("./tester-client")>()), useTestPresence: () => ({ shown: at.tester, day: 3, phase: "during", tester: null }) }));
vi.mock("./account-gate", async (real) => ({ ...(await real<typeof import("./account-gate")>()), resting: () => at.resting }));
vi.mock("./supabase-browser", () => ({ supabaseBrowser: () => null, sessionToken: async () => null, currentSession: async () => null }));
const { Today } = await import("@/components/home/Today");

/** Six in the evening on a Tuesday, so it is not the day the boss opens. */
const NOW = new Date(2026, 10, 10, 18);
const day = (ago: number) => new Date(NOW.getTime() - ago * 86_400_000).toISOString();
const PRACTICES = ["the-cold-open", "closed-mouth", "the-crutch", "the-landing", "inside-or-after", "the-long-one", "finish-it", "know-the-landing", "or-rather", "room-to-land", "one-gear-down", "change-gear", "name-it-once", "short-and-concrete", "second-pass"].flatMap((l) => [1, 2, 3].map((n) => `lesson:${l}:${n}`));
function spoken(n: number, last = 1) {
  const spine = Array.from({ length: n }, (_, i) => ({ id: `r${i}`, created_at: day(n - 1 - i + last), lesson_id: PRACTICES[i % 45], stars: 2, ethos_index: 600 + i, mode: "daily", scorable: true })) as unknown as RepSpine[];
  const rows = spine.map((r) => ({ ...r, duration_s: 60, fillers: [{ word: "um", t: 4 }], pauses: [{ t: 20, len: 1.5 }] })) as unknown as Said[];
  return { spine, said: { rows, weakest: [] as never[] } };
}
const quiet = { sending: null, failed: null, send: async () => {} };
const state = (over: Partial<TodayState> = {}): TodayState => ({
  ...spoken(12), streak: { current: 12, longest: 12, atRisk: true, didToday: false, frozenInRun: 0 } as never, now: NOW, me: { pool: "all", focus: null, minutes: 1 }, premium: false, anon: false, used: 0, rescued: 0,
  reading: false, failed: false, retry() {}, trying: false, online: true, kept: null, waiting: null, refresh() {}, send: quiet as never, ...over,
});
const draw = (over: Partial<TodayState> = {}) => {
  at.state = state(over);
  const html = renderToStaticMarkup(createElement(Today));
  return {
    html,
    rows: [...html.matchAll(/data-look="today-row" data-row="(\w+)"/g)].map((m) => m[1]),
    record: html.match(/<button[^>]*class="rc-disc"[^>]*>/)?.[0] ?? "",
    talk: html.match(/data-talk="([^"]*)"/)?.[1].replace(/&amp;/g, "&") ?? null,
    text: html.replace(/<svg[\s\S]*?<\/svg>/g, "").replace(/<[^>]+>/g, " ").replace(/\s+/g, " ").replace(/&#x27;/g, "'").trim(),
  };
};
const label = (record: string) => record.match(/aria-label="([^"]*)"/)?.[1];
const TAKE = { id: "1-x", name: "Your first sentence", topic: "x", seconds: 62, at: 0, consent: false, sending: false };
const LEFT = { id: "2-x", href: "/rep?lesson=the-landing&q=1", name: "x", seconds: 14, keptOn: "2026-11-10", rep: { createdAt: NOW.getTime() } } as never;

beforeEach(() => {
  at.tester = at.resting = false;
  const disk = new Map<string, string>();
  vi.stubGlobal("localStorage", { getItem: (k: string) => disk.get(k) ?? null, setItem: (k: string, v: string) => void disk.set(k, v), removeItem: (k: string) => void disk.delete(k), key: () => null, length: 0 });
});
afterEach(() => vi.unstubAllGlobals());

/** Each kind of row, by the state that brings it. */
const BRINGS: Record<RowKind, Partial<TodayState>> = {
  waiting: { waiting: TAKE }, kept: { kept: LEFT }, failed: { failed: true }, test: {}, frozen: { rescued: 1 }, spent: { used: 3 }, offline: { online: false },
  boss: { now: new Date(2026, 10, 9, 18) }, guest: { anon: true }, lessons: {},
};

describe("Today is one thing to do", () => {
  it("has one row under the record, whatever is so, and the one lib/home.ts puts first", () => {
    for (const [i, first] of ROW_ORDER.entries()) {
      /* everything from this one down, all at once */
      const all = Object.assign({}, ...ROW_ORDER.slice(i).map((k) => BRINGS[k]).reverse()) as Partial<TodayState>;
      at.tester = i <= ROW_ORDER.indexOf("test");
      expect(draw(all).rows, first).toEqual([first]);
    }
  });

  it("has the record as its key in every one of them, named by what pressing it does", () => {
    for (const k of ROW_ORDER) {
      const { record, talk } = draw(BRINGS[k]);
      expect(label(record), k).toBe("Talk for a minute about: A time you were completely wrong in public");
      expect(record, k).not.toMatch(/aria-disabled|data-low/);
      expect(talk, k).toMatch(/^\/rep\?lesson=inside-or-after&q=1&/);
    }
  });

  it("says one heading, and it is the topic", () => {
    const { html } = draw();
    expect(html.match(/<h1\b/g)).toHaveLength(1);
    expect(html).toMatch(/<h1[^>]*>A time you were completely wrong in public<\/h1>/);
  });
});

describe("what it says when it does not know", () => {
  it("says nothing at all while it reads: no number, no days, no topic, and a record that is not a key yet", () => {
    const { text, record, rows, talk } = draw({ spine: null, said: null, streak: null, reading: true });
    /* the key's own word, which record.css hides until it is one */
    expect(text).toBe("Talk");
    expect(label(record)).toBe("Loading your record");
    expect(record).toMatch(/aria-disabled="true"/);
    expect(rows).toEqual([]);
    expect(talk).toBeNull();
  });

  it("never prints a nought for something it could not read, and still lets them talk", () => {
    const { text, record, talk, rows } = draw({ spine: null, said: null, streak: null, failed: true });
    expect(text).not.toMatch(/\d/);
    expect(text).not.toMatch(/days?\b/);
    expect(rows).toEqual(["failed"]);
    expect(label(record)).toMatch(/^Talk for a minute/);
    /* a topic by itself: it does not know which lesson is next, so it files it under none */
    expect(talk).toMatch(/^\/rep\?topic=t2&/);
  });

  it("is a record with nothing on it for somebody who has never spoken, and starts their first", () => {
    const { text, talk, rows, html } = draw({ spine: [], said: { rows: [], weakest: [] }, streak: { current: 0 } as never });
    expect(rows).toEqual(["lessons"]);
    expect(text).toContain("Your first sentence Lesson 1 of 15");
    expect(text).not.toMatch(/\b0\b|days/);
    expect(talk).toMatch(/&first=1/);
    expect(html).toContain('data-name=""');
  });
});

describe("the days in a row", () => {
  const days = (over: Partial<TodayState>) => draw(over).html.match(/<a[^>]*class="today-days"[^>]*>/)?.[0] ?? null;
  const run = (current: number) => ({ streak: { current } as never });

  it("are the way to You, and say whether today is one of them", () => {
    expect(days({})).toMatch(/aria-label="12 days in a row, not yet today"/);
    expect(days({})).toMatch(/href="\/you"/);
    expect(days({})).not.toMatch(/data-today/);
    expect(days(spoken(12, 0))).toMatch(/data-today=""/);
    expect(days(spoken(12, 0))).toMatch(/aria-label="12 days in a row"/);
    expect(days({ ...spoken(1, 0), ...run(1) })).toMatch(/aria-label="1 day in a row"/);
  });

  it("are seen to change: the stripe at the tip is only its edge until they have spoken", () => {
    const hollow = /stroke="var\(--ground\)"/;
    const tail = (over: Partial<TodayState>) => draw(over).html.match(/<span class="today-tail">.*?<\/span>/)?.[0] ?? "";
    expect(tail({})).toMatch(hollow);
    expect(tail(spoken(12, 0))).toContain("#ffc21a");
    expect(tail(spoken(12, 0))).not.toMatch(hollow);
  });

  it("are on a tail that is whole: its round end is inside its own box, and its stripes come after it", () => {
    const svg = draw(spoken(12, 0)).html.match(/<span class="today-tail">(.*?)<\/span>/)?.[1] ?? "";
    const [left, top, , high] = (svg.match(/viewBox="([^"]+)"/)?.[1] ?? "").split(" ").map(Number);
    const coat = svg.match(/<path d="M([\d.]+) ([\d.]+)[^"]*" stroke="#ec6438" stroke-width="(\d+)" stroke-linecap="round"/);
    expect(coat, svg).not.toBeNull();
    const [x, y, wide] = coat!.slice(1).map(Number);
    expect(x - wide / 2).toBeGreaterThanOrEqual(left);
    expect(y + wide / 2).toBeLessThanOrEqual(top + high);
    /* nothing, then a gap, and only then the first of them */
    expect(svg).toMatch(/stroke="#ffc21a"[^>]*stroke-dasharray="0 [1-9]/);
  });

  it("are not there when there are none, and nothing says it failed", () => {
    const back = draw({ ...spoken(12, 5), ...run(0) });
    expect(back.html).not.toMatch(/today-tail|today-days/);
    expect(back.text).toContain("There you are.");
    expect(back.text).not.toMatch(/broke|lost|missed|again|ended|\bago\b/i);
  });

  it("say why today does not count yet when its only recording has not been sent", () => {
    expect(days({ waiting: { ...TAKE, at: NOW.getTime() } })).toContain("12 days in a row. Today counts once it’s sent");
    expect(days({ waiting: { ...TAKE, at: NOW.getTime() - 86_400_000 } })).toContain("not yet today");
    expect(days({ ...spoken(12, 0), waiting: { ...TAKE, at: NOW.getTime() } })).toContain('aria-label="12 days in a row"');
  });
});

describe("the row's own key", () => {
  const foot = (over: Partial<TodayState>) => { const { html } = draw(over); const at = html.slice(html.indexOf('class="today-foot"')); return { key: at.match(/<button[^>]*class="key[^>]*>(.*?)<\/button>/)?.[0] ?? null, row: at.match(/<(a|button|div)[^>]*data-look="today-row"[^>]*>/)?.[0] ?? "" }; };

  it("is the good act, plain, and nothing on Today deletes anything", () => {
    for (const [over, word] of [[{ waiting: TAKE }, "Send it"], [{ waiting: TAKE, send: { ...quiet, failed: TAKE.id } as never }, "Send again"], [{ waiting: { ...TAKE, consent: true } }, "Agree"], [{ failed: true }, "Try again"]] as const) {
      const { key } = foot(over);
      expect(key, word).toMatch(new RegExp(`>${word}<`));
      expect(key, word).toMatch(/data-tone="plain" data-size="s"/);
      expect(key, word).not.toMatch(/data-danger/);
    }
    expect(draw({ waiting: TAKE }).text).not.toMatch(/delete/i);
  });

  it("names the recording it is about, and the words beside it lead to the Log", () => {
    const { key, row } = foot({ waiting: TAKE });
    expect(key).toMatch(/aria-label="Send it, 1:02 of Your first sentence"/);
    expect(row).toMatch(/^<a/);
    expect(row).toMatch(/href="\/history"/);
  });

  it("stays where it is, down, while it is being done", () => {
    expect(foot({ waiting: { ...TAKE, sending: true } }).key).toMatch(/aria-busy="true"/);
    expect(foot({ failed: true, trying: true }).key).toMatch(/aria-busy="true"/);
  });

  it("is not there with no network: nothing would come of it, and the line says what happens instead", () => {
    expect(foot({ waiting: TAKE, online: false }).key).toBeNull();
    expect(draw({ waiting: TAKE, online: false }).text).toContain("Sends itself when you’re online");
    expect(foot({ failed: true, online: false }).key).toBeNull();
  });
});

describe("a guest", () => {
  it("is told where their recordings are, and the way to keep them is the page that asks for a name", () => {
    const { html, text } = draw({ ...spoken(1), anon: true, streak: { current: 1 } as never });
    expect(text).toContain("1 recording, only here");
    expect(html).toMatch(/<a[^>]*data-row="guest"[^>]*href="\/welcome\/name\?next=%2F"/);
  });
});

describe("home after words the support line came up for", () => {
  it("counts nothing at them, asks for no more, and he is quiet; the record and the way to the lessons are as ever", () => {
    const today = spoken(12, 0);
    today.said.rows[0] = { ...today.said.rows[0], fillers: Array.from({ length: 7 }, (_, i) => ({ word: "um", t: i })) };
    const any = draw(today);
    expect(any.text).toMatch(/One more\?/);
    expect(any.text).toMatch(/\d+ (ums?|fillers?) today/);
    at.resting = true;
    const after = draw(today);
    expect(after.text).not.toMatch(/One more|today done|(ums?|fillers?) today|on day 1/i);
    expect(after.html).toMatch(/data-pose="neutral"/);
    expect(after.rows).toEqual(["lessons"]);
    expect(label(after.record)).toMatch(/^Talk for a minute|^Take a minute/);
  });
});
