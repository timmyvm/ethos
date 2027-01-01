import { readFileSync } from "node:fs";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { fromWhen, newsNow, onNews, resetNews, said, sayingOf } from "./landed";
import { againHref } from "./rep-href";
import { reportDropped, reportLanded, takeLandings, type Landing } from "./rep-outbox";

const NOW = new Date(2026, 11, 25, 19, 30);
const HOUR = 3_600_000;
const key = (hours: number) => `${NOW.getTime() - hours * HOUR}-topic_t2-abcd1234`;
const one = (over: Partial<Landing> = {}): Landing => ({ id: key(10), repId: "r", seconds: 62, recordedAt: NOW.getTime() - 10 * HOUR, ethosIndex: 656, words: 160, at: 0, ...over });
const lost = (over: Partial<Landing> = {}) => one({ id: key(1), repId: null, ethosIndex: null, words: null, dropped: true, lessonId: "lesson:the-landing:2:t9", ...over });
const says = (all: Landing[], page: "today" | "log" = "today") => sayingOf(all, { again: againHref, now: NOW, page }).map(({ of, ...rest }) => ({ ...rest, of: of.length }));

beforeEach(() => { takeLandings(); resetNews(); });

describe("when a recording was made, as somebody would say it", () => {
  const at = (...d: [number, number, number, number]) => new Date(...d).getTime();
  it("is this morning, yesterday, a day of the week, and then a date", () => {
    expect(fromWhen(at(2026, 11, 25, 8), NOW)).toBe(" from this morning");
    expect(fromWhen(at(2026, 11, 25, 13), NOW)).toBe(" from this afternoon");
    expect(fromWhen(at(2026, 11, 25, 18), NOW)).toBe(" from this evening");
    expect(fromWhen(NOW.getTime() - 60_000, NOW)).toBe(" from just now");
    expect(fromWhen(at(2026, 11, 24, 23), NOW)).toBe(" from yesterday");
    expect(fromWhen(at(2026, 11, 22, 9), NOW)).toBe(" from Tuesday");
    expect(fromWhen(at(2026, 11, 12, 9), NOW)).toBe(" from 12 December");
    expect(fromWhen(null, NOW)).toBe("");
  });
});

describe("what the strip says of the ones that went on without them", () => {
  it("is the number, and which one it was, and it opens it: it is the score they waited for", () => {
    expect(says([one({ repId: "r7" })])).toEqual([{ number: 656, title: "Your 1:02 from this morning", line: null, href: "/rep/r7", again: null, of: 1 }]);
    /* stored, and the answer never said under what: it is the newest in the Log */
    expect(says([one({ repId: null })])[0].href).toBe("/history");
    expect(says([one({ recordedAt: null, seconds: null })])[0].title).toBe("Your recording");
  });

  it("says why where there is no number, if it is known, and where it is if it is not", () => {
    expect(says([one({ ethosIndex: null, words: 14 })])[0]).toMatchObject({ number: null, title: "14 words. It takes 20.", line: "Your 1:02 from this morning" });
    expect(says([one({ ethosIndex: null, words: 1 })])[0].title).toBe("1 word. It takes 20.");
    /* enough words, and measured all the same: that is the day's three, and the Log has the rest */
    for (const words of [90, null]) expect(says([one({ ethosIndex: null, words })])[0]).toMatchObject({ title: "Your 1:02 from this morning", line: "It’s in your Log" });
  });

  it("is one line however many landed, and on the Log it opens nothing that they are not looking at", () => {
    expect(says([one(), one({ id: key(9) })])).toEqual([{ number: null, title: "Your 2 recordings went through", line: "They’re in your Log", href: "/history", again: null, of: 2 }]);
    expect(says([one(), one({ id: key(9) })], "log")[0].href).toBeNull();
    expect(says([one({ repId: "r7" })], "log")[0].href).toBe("/rep/r7");
  });

  it("says what was lost first, each on its own, and offers it again on what it was about", () => {
    expect(says([one(), lost({ seconds: 34 }), lost({ seconds: 40 })]).map((s) => s.title)).toEqual(["Your 0:34 couldn’t be read", "Your 0:40 couldn’t be read", "Your 1:02 from this morning"]);
    expect(says([lost()])[0]).toMatchObject({ again: "/rep?lesson=the-landing&q=2&topic=t9&back=%2F&ready=1", href: null });
  });

  it("leaves one nobody could be heard in to Today's row, and says it on the Log", () => {
    const quiet = lost({ unheard: true, seconds: 14 });
    expect(says([quiet])).toEqual([]);
    expect(says([quiet], "log")[0].title).toBe("I couldn’t hear your 0:14");
  });

  it("says nothing of nothing, and every line plainly", () => {
    expect(says([])).toEqual([]);
    const lines = says([one(), lost({ seconds: 34 }), lost({ unheard: true })], "log").flatMap((s) => [s.title, s.line ?? ""]);
    for (const l of lines) expect(l).not.toMatch(/[—–]|server|\b(gym|workout|drill|reps?|training)\b/i);
  });
});

describe("news is kept until it has been said", () => {
  const form = (seconds: number) => { const f = new FormData(); f.set("clientId", key(2)); f.set("recordedAt", String(NOW.getTime() - 2 * HOUR)); f.set("envelope", JSON.stringify({ rate: 20, levels: Array(seconds * 20).fill(0.3) })); return f; };
  it("whichever page is open when it comes, and said once", () => {
    vi.stubGlobal("window", new EventTarget());
    reportLanded(form(62), { repId: "r1", ethosIndex: null, metrics: { wordCount: 14 } });
    const hear = vi.fn();
    const off = onNews(hear);
    expect(newsNow()).toMatchObject([{ repId: "r1", seconds: 62, words: 14, recordedAt: NOW.getTime() - 2 * HOUR }]);
    reportDropped(form(14), { unheard: true });
    expect(newsNow()).toHaveLength(2);
    expect(hear).toHaveBeenCalled();
    off();
    /* the page has gone, and nobody was told about the second */
    said([newsNow()[0]]);
    const back = onNews(() => {});
    expect(newsNow()).toMatchObject([{ unheard: true }]);
    said(newsNow());
    expect(newsNow()).toEqual([]);
    back();
    vi.unstubAllGlobals();
  });
});

describe("where it is said", () => {
  it("stands on Today until it is pressed or they leave, and goes by itself only on the Log, where the recording has just come in", () => {
    const strip = readFileSync("components/OutboxRetry.tsx", "utf8");
    expect(strip).toMatch(/stays=\{!passing \|\| say\.again !== null\}/);
    expect(readFileSync("components/home/Today.tsx", "utf8")).toContain("<OutboxLandedToast again={againHref} />");
    expect(readFileSync("app/history/page.tsx", "utf8")).toContain("<OutboxLandedToast again={againHref} passing />");
  });
});

/* The Log became a month of days, and the strip went on looking for a row in a list: what had just landed on today's day, with its score over the line, was said a third time under it (1 Jan). */
it("what the Log shows as it lands is not said on the strip as well: its row, its day, or its score over the line", () => {
  const seen = readFileSync("components/OutboxRetry.tsx", "utf8").split("const inSight =")[1].split("\n});")[0];
  expect(seen).toContain('main a[data-rep="${id}"]');
  expect(seen).toContain("main .log-day[data-arriving]");
  expect(seen).toContain('main .log-top[data-look="daily"] .log-wheels');
});

describe("words the support line comes up for, in a recording that lands with nobody there", () => {
  const HEAVY = "I don't know. Some days I just want to kill myself and nobody would notice.";
  const form = (recordedAt: number) => { const f = new FormData(); f.set("clientId", "k1"); f.set("lessonId", "topic:t2"); f.set("recordedAt", String(recordedAt)); return f; };
  const landed = (recordedAt: number, transcript: string) => { reportLanded(form(recordedAt), { repId: "r1", ethosIndex: 905, transcript, metrics: { wordCount: 60 } }); return takeLandings().at(-1)!; };

  it("say so on the landing, and the visit is a quiet one before anybody hears of it; and not a word of it is kept", async () => {
    vi.resetModules();
    const outbox = await import("./rep-outbox"), gate = await import("./account-gate");
    outbox.reportLanded(form(1000), { repId: "r0", ethosIndex: 700, transcript: "The bell cuts everybody off in the middle of a sentence.", metrics: { wordCount: 60 } });
    expect(outbox.takeLandings().at(-1)!.heavy).toBeUndefined();
    expect(gate.resting()).toBe(false);
    outbox.reportLanded(form(2000), { repId: "r1", ethosIndex: 905, transcript: HEAVY, metrics: { wordCount: 60 } });
    const one = outbox.takeLandings().at(-1)!;
    expect(one).toMatchObject({ repId: "r1", heavy: true });
    expect(JSON.stringify(one)).not.toMatch(/kill|notice/);
    expect(gate.resting()).toBe(true);
    /* one that nobody got to in ten minutes is still said */
    vi.useFakeTimers({ now: Date.now() });
    outbox.reportLanded(form(3000), { repId: "r2", ethosIndex: 905, transcript: HEAVY });
    vi.setSystemTime(Date.now() + 20 * 60_000);
    expect(outbox.takeLandings().map((l) => l.repId)).toEqual(["r2"]);
    vi.useRealTimers();
  });

  it("raise it once: not again where the sheet has been up since they were said, and again for the next time", async () => {
    vi.resetModules();
    const outbox = await import("./rep-outbox"), gate = await import("./account-gate");
    gate.lineIsUp();
    outbox.reportLanded(form(Date.now() - 5000), { repId: "r1", ethosIndex: 905, transcript: HEAVY });
    expect(outbox.takeLandings().at(-1)!.heavy).toBeUndefined();
    outbox.reportLanded(form(Date.now() + 5000), { repId: "r2", ethosIndex: 905, transcript: HEAVY });
    expect(outbox.takeLandings().at(-1)!.heavy).toBe(true);
    /* and where nobody knows when it was said, it is raised */
    outbox.reportLanded(new FormData(), { repId: "r3", ethosIndex: 905, transcript: HEAVY });
    expect(outbox.takeLandings().at(-1)!.heavy).toBe(true);
  });

  it("are answered by the sheet before the strip says a word, and the strip counts nothing up", () => {
    const strip = readFileSync("components/OutboxRetry.tsx", "utf8");
    expect(strip).toMatch(/if \(support\) return <SupportSheet back=\{passing \? "log" : "today"\} onClose=\{\(\) => setShut\(key\)\} \/>;\n  if \(!say \|\| waits\) return null;/);
    expect(strip).toContain("resting() ? say.number : <Lands n={say.number} />");
    /* wherever the sheet is, it is what makes the visit quiet: not the one way out that used to */
    expect(readFileSync("components/SupportSheet.tsx", "utf8")).toContain("useEffect(lineIsUp, []);");
  });

  it("and every page that listens to them listens for these", () => {
    expect(readFileSync("app/rep/page.tsx", "utf8")).toContain("const leave = () => (owedMoment && !heavy ? setIdleExit(backHref) : go());");
    expect(readFileSync("app/say/test/page.tsx", "utf8")).toMatch(/if \(needsSupport\(body\.text\)\) \{ setLine\(null\); setPhase\("ask"\); return setSupport\(true\); \}/);
    /* and a stored one lights nothing until its words are there */
    expect(readFileSync("components/RepResult.tsx", "utf8")).toContain("<Dial value={plain || waits ? null : big.value} size={148}>");
    expect(landed(NOW.getTime(), "An ordinary minute about the bell at school.").heavy).toBeUndefined();
  });
});
