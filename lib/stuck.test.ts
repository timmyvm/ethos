import { readFileSync } from "node:fs";
import { createElement, type ReactElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it, vi } from "vitest";
import { Kept } from "@/components/rep/Kept";
import { ErrorLine, ErrorState } from "@/components/ui/ErrorState";
import { News, OnItsWay } from "@/components/ui/OnItsWay";
import { Skeleton } from "@/components/ui/Skeleton";
import { Unknown } from "@/components/ui/Unknown";
import { tryOnce, forgetTries } from "./again";
import { takeOutcome } from "./take-outcome";

/*
 * Waiting and failing (components/ui). What each looks like is app/workbench/wrong; these hold what a
 * picture cannot show: what a screen reader is told, what is never drawn, and that the count of tries
 * outlives the line that counted it.
 */
const html = (el: ReactElement) => renderToStaticMarkup(el).replace(/&#x27;/g, "'");
const words = (s: string) => s.replace(/<[^>]+>/g, " ").replace(/&nbsp;/g, " ").replace(/\s+/g, " ").trim();
const css = readFileSync("app/globals.css", "utf8");

describe("what is on its way", () => {
  it("is a row for each line there will be, as tall as a line of those very words and as long as it", () => {
    const rows = html(createElement(Skeleton, { type: "text-title", lines: ["80%", 120] }));
    expect(rows.match(/class="skeleton text-title"/g)).toHaveLength(2);
    expect(rows).toContain("width:80%");
    expect(rows).toContain("width:120px");
  });
  it("says nothing by itself: the region round it does", () => {
    for (const el of [createElement(Skeleton, { lines: [1] }), createElement(Skeleton, { shape: "disc" }), createElement(Skeleton, { className: "h-4 w-44" })]) expect(html(el)).toContain('aria-hidden="true"');
  });
  it("is dots for words and one plain shape for a picture, however it was asked for", () => {
    expect(html(createElement(Skeleton, { shape: "box", className: "h-9" }))).toContain('data-picture="box"');
    expect(html(createElement(Skeleton, { rounded: "rounded-full", className: "size-9" }))).toContain('data-picture="disc"');
    expect(html(createElement(Skeleton, { className: "h-4 w-44" }))).not.toContain("data-picture");
    expect(css).toMatch(/\.skeleton\[data-picture\] \{ background: var\(--well\); \}/);
    expect(css).toMatch(/\.skeleton\[data-picture\]::before \{ content: none; \}/);
  });
  it("is not known, and has a name", () => {
    expect(html(createElement(Unknown, { label: "Goal didn’t load" }))).toMatch(/role="img" aria-label="Goal didn’t load"/);
  });
});

describe("a page that did not load", () => {
  const page = (over = {}) => html(createElement(ErrorState, { page: true, title: "Your plan didn't load", body: "Nothing about it has changed.", back: { href: "/settings", label: "Settings" }, where: "Settings, Plan", onRetry: () => {}, ...over }));
  it("is the page: its title is what did not load, there is one line and one orange key, and the way back is where it was", () => {
    const h = page();
    expect(h.match(/<h1\b/g)).toHaveLength(1);
    expect(h).toMatch(/<h1 class="large-title">Your plan didn’t load<\/h1>/);
    expect(h).toMatch(/href="\/settings"/);
    expect(h.match(/data-tone="go"/g)).toHaveLength(1);
    expect(words(h)).toMatch(/Nothing about it has changed\. .*Try again/);
    expect(h).toContain('role="alert"');
  });
  it("offers nobody to write to until it has failed twice, and does not say so before", () => {
    forgetTries();
    expect(page()).toMatch(/class="stands-says"(?: inert="")?>/);
    expect(page()).not.toMatch(/class="stands-says" data-open/);
    expect(page({ where: undefined })).not.toContain("mailto:");
  });
  it("never says the word server", () => {
    for (const f of ["components/ui/ErrorState.tsx", "components/ui/Late.tsx", "components/ui/Confirm.tsx"]) expect(readFileSync(f, "utf8").replace(/\/\*[\s\S]*?\*\//g, ""), f).not.toMatch(/server/i);
  });
});

describe("a part that did not load", () => {
  const line = () => html(createElement(ErrorLine, { onRetry: () => {}, children: "Your skills didn’t load." }));
  it("is one line, and its last two words try again", () => {
    forgetTries();
    expect(line()).toMatch(/Your skills didn’t load\. <button type="button" class="text-link try-again">Try again/);
  });
  /* "saying 'try again' to a man for ever is no help" (the old phone, 25 Dec) */
  it("stops asking once it has failed again, on that page, even where the page put its dots up in between", () => {
    forgetTries();
    tryOnce("Your skills didn’t load.");
    expect(words(line())).toBe("Still nothing. Leave it with me and look again later.");
    expect(line()).not.toContain("<button");
    forgetTries();
  });
  it("and goes on trying by itself, because it said it would", () => {
    const src = readFileSync("components/ui/ErrorState.tsx", "utf8");
    expect(src).toMatch(/window\.addEventListener\("online", back\)/);
    expect(src).toMatch(/document\.addEventListener\("visibilitychange", look\)/);
  });
  it("is forgotten when they leave the page", () => {
    expect(readFileSync("components/OfflineNote.tsx", "utf8")).toMatch(/useEffect\(\(\) => forgetTries, \[path\]\)/);
  });
});

describe("a thing that is on its way", () => {
  it("is only read, unless it opens something: then all of it is pressed, and what is on it that is pressed for itself still is", () => {
    const read = html(createElement(OnItsWay, { title: "Your payment’s in", line: "Premium turns on by itself.", right: "dots" }));
    expect(read).not.toContain("<button");
    expect(read).toContain('role="status"');
    const opens = html(createElement(OnItsWay, { title: "Your 0:41 is safe", line: "It sends itself.", onPress: () => {}, opens: "Open your recording" }));
    expect(opens).toMatch(/<button type="button" class="on-its-way-press" aria-label="Open your recording"/);
    expect(css).toMatch(/\.on-its-way > :not\(\.on-its-way-press\) \{ position: relative; \}/);
  });
});

/* "At arm's length in a cab I see a grey slab. That is the line I most need to read. Dark letters, and not shaped like a button since it is not one." (somebody with a small old iPhone, 25 Dec) */
describe("what is only news", () => {
  const kept = (over: Partial<Parameters<typeof takeOutcome>[0]>) => html(createElement(Kept, { outcome: takeOutcome({ status: 0, data: null, online: true, now: new Date(2026, 11, 25, 15), seconds: 41, yes: true, ...over }), levels: [0.2, 0.5], seconds: 41, audioUrl: null, onLeave: () => {}, leaveLabel: "Today", onTap: () => {}, onLink: () => {} }));
  it("is words in ink and three dots, said aloud, and nothing that can be pressed", () => {
    expect(html(createElement(News, null, "Waiting for a signal"))).toBe('<p role="status" class="news ">Waiting for a signal<span class="dots" aria-hidden="true"><i></i><i></i><i></i></span></p>');
    const rule = /\n\.news \{([^}]*)\}/.exec(css)![1];
    expect(rule).toContain("font: 600 17px/24px");
    expect(rule).not.toMatch(/color:|background|border/);
  });
  it("on a recording that waits there is no grey key: what it waits for is news, and a new one is the key", () => {
    const off = kept({ online: false });
    expect(off).toMatch(/<p role="status" data-take-tap="" class="news ">Waiting for a signal/);
    expect(off).toMatch(/<button[^>]*data-tone="plain"[^>]*>Record a new one/);
    /* a limit has nothing to press at all, because another one would not go either: the way out is the cross */
    const spent = kept({ status: 429, data: { error: "for today", retryAfterS: 2400 } });
    expect(spent).toMatch(/class="news ">It sends itself at /);
    expect(spent).not.toMatch(/class="key/);
    for (const h of [off, spent]) expect(h).not.toMatch(/aria-disabled|data-tone="go"/);
  });
  it("and what can be done about one is the orange key, with one thing in quiet words under it at the most", () => {
    const [failed, unasked] = [kept({ status: 503 }), kept({ online: false, yes: false })];
    expect(failed).toMatch(/data-tone="go"[^>]*>Send it now/);
    expect(failed).toMatch(/data-tone="quiet"[^>]*>Record a new one/);
    expect(unasked).toMatch(/data-tone="go"[^>]*>Read and agree/);
    for (const h of [failed, unasked]) expect(h).not.toContain('class="news');
  });
});

describe("with no signal", () => {
  /* a page knows why it did not load then, whatever it calls itself (25 Dec: “Your plan didn’t load” offline, beside “Your list needs a signal”) */
  it("a page that did not load says it needs one, and that it opens by itself, and is where the page says it is offline", async () => {
    vi.resetModules();
    vi.doMock("@/lib/use-online", () => ({ useOnline: () => false }));
    const { ErrorState: Off } = await import("@/components/ui/ErrorState");
    const page = html(createElement(Off, { page: true, title: "Your plan didn’t load", body: "Nothing about it has changed.", onRetry: () => {} }));
    expect(words(page)).toContain("Your plan needs a signal");
    expect(words(page)).toContain("It opens by itself when you’re online.");
    expect(words(page)).not.toContain("didn’t load");
    expect(page).toContain('data-says="offline"');
    /* one that broke is not the signal's doing */
    expect(words(html(createElement(Off, { page: true, title: "That one’s on me", onRetry: () => {} })))).toContain("That one’s on me");
    vi.doUnmock("@/lib/use-online");
  });

  /* "It sends itself when you're back" to somebody who had not said yes, so it never did (25 Dec) */
  it("the strip promises that it sends itself only to somebody it is true of", () => {
    expect(readFileSync("components/OfflineNote.tsx", "utf8")).toContain('line={saidYes() ? "It sends itself when you’re online" : "It’s kept safe here"}');
  });

  /* The strip came up 300 ms before the page had given up on its read, and lay on the page's "Try again" for six seconds (25 Dec; scripts/check-in-transit.mjs, leg l). */
  it("the strip waits until the page has had time to say it, goes when the page does, and news never lies on a page's own key", () => {
    const note = readFileSync("components/OfflineNote.tsx", "utf8");
    expect(note).toMatch(/const SOON_MS = NO_SIGNAL_MS \+ [5-9]\d\d;/);
    expect(note).toMatch(/if \(saidHere\(\)\) setDone\(true\)/);
    expect(readFileSync("components/ui/Strip.tsx", "utf8")).toMatch(/const hasRoom = .*nav\.tabs.*data-live.*!onKey\(\);/);
  });
});
