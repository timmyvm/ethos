import { readFileSync } from "node:fs";
import { afterEach, describe, expect, it, vi } from "vitest";
import {
  GAMES_LOG_HREF,
  GAMES_LOG_LABEL,
  LOG_VIEW_KEY,
  askedFor,
  logViewSearch,
  readLogView,
  storedLogView,
  storeLogView,
} from "./log-view";

/** #486: the Log's switch, Daily and Games. */
describe("which side the Log shows", () => {
  it("opens on Daily with nothing said", () => {
    expect(readLogView("", null)).toBe("daily");
    expect(readLogView("?from=rep", null)).toBe("daily");
  });

  it("opens on the side this phone last chose", () => {
    expect(readLogView("", "games")).toBe("games");
    expect(readLogView("", "daily")).toBe("daily");
  });

  it("lets the address name the side, over the phone's memory", () => {
    expect(readLogView("?view=games", null)).toBe("games");
    expect(readLogView("?view=games", "daily")).toBe("games");
    expect(readLogView("?view=daily", "games")).toBe("daily");
  });

  it("ignores a side it does not have, and a memory it did not write", () => {
    expect(readLogView("?view=weekly", null)).toBe("daily");
    expect(readLogView("?view=weekly", "games")).toBe("games");
    expect(readLogView("", "Games")).toBe("daily");
  });

  it("writes Games into the address and Daily out of it, keeping the rest", () => {
    expect(logViewSearch("", "games")).toBe("?view=games");
    expect(logViewSearch("?view=games", "daily")).toBe("");
    expect(logViewSearch("?paywall=1", "games")).toBe("?paywall=1&view=games");
    expect(logViewSearch("?paywall=1&view=games", "daily")).toBe("?paywall=1");
    expect(GAMES_LOG_HREF).toBe("/history?view=games");
    expect(readLogView(GAMES_LOG_HREF.slice(GAMES_LOG_HREF.indexOf("?")), null)).toBe("games");
  });
});

describe("the phone's memory of the side", () => {
  afterEach(() => vi.unstubAllGlobals());

  it("keeps the choice under its own key", () => {
    const store = new Map<string, string>();
    vi.stubGlobal("localStorage", {
      getItem: (k: string) => store.get(k) ?? null,
      setItem: (k: string, v: string) => void store.set(k, v),
    });
    expect(storedLogView()).toBeNull();
    storeLogView("games");
    expect(store.get(LOG_VIEW_KEY)).toBe("games");
    expect(storedLogView()).toBe("games");
  });

  it("reads nothing and throws nothing where storage refuses", () => {
    vi.stubGlobal("localStorage", {
      getItem: () => {
        throw new Error("denied");
      },
      setItem: () => {
        throw new Error("denied");
      },
    });
    expect(storedLogView()).toBeNull();
    expect(() => storeLogView("games")).not.toThrow();
  });
});

describe("a recording it is asked to open at", () => {
  it("is on Daily, whichever side was open last, and is in the address once", () => {
    expect(askedFor("?at=rep-7")).toBe("rep-7");
    expect([askedFor(""), askedFor("?at="), askedFor("?view=games")]).toEqual([null, null, null]);
    expect(readLogView("?at=rep-7", "games")).toBe("daily");
    expect(readLogView("?at=rep-7&view=games", null)).toBe("games");
    expect(logViewSearch("?at=rep-7", "daily")).toBe("");
    expect(logViewSearch("?at=rep-7&from=x", "games")).toBe("?from=x&view=games");
  });
});

describe("the switch on the Log", () => {
  const page = readFileSync("app/history/page.tsx", "utf8");
  const control = readFileSync("components/log/LogSwitch.tsx", "utf8");

  it("is the kit's two answers side by side, Daily then Games, on the title's own row whatever is under it", () => {
    expect(control).toContain("<Segmented");
    expect(control).toMatch(/value: "daily", label: "Daily"[\s\S]*value: "games", label: "Games"/);
    /* once, and outside both sides: a read that is out, failed or empty never moves it */
    expect(page.match(/<ScreenHeader title="Log"[^>]*\/>\n\s*<LogSwitch view=\{view\} onChange=\{setView\} \/>/g)).toHaveLength(1);
    expect(page.indexOf("<LogSwitch")).toBeLessThan(page.indexOf("<LogSides view={view}"));
    /* it comes after the title and is drawn at the other end of its row, as far up as it is tall */
    expect(readFileSync("app/look/log.css", "utf8")).toMatch(/\.log-page > \.log-halves \{ align-self: flex-end; margin: -36px 0 0; \}/);
    /* and the number under it is one on both, so that turning from one to the other rolls it over */
    expect(readFileSync("components/log/LogSides.tsx", "utf8").match(/<LogTop\b/g)).toHaveLength(1);
  });

  it("reads the address and the phone after mount, and writes both on a choice", () => {
    expect(control).toContain("readLogView(window.location.search, storedLogView())");
    expect(control).toContain("storeLogView(next)");
    expect(control).toContain("window.history.replaceState(");
    // Only a warm mount reads them in its first render (the server drew Daily).
    expect(control).toMatch(/warm \? readLogView\(/);
  });

  it("draws the same row on both sides, because a round is a recording too", () => {
    expect(readFileSync("components/log/LogList.tsx", "utf8")).toContain("<LogRow");
    expect(readFileSync("components/log/GamesList.tsx", "utf8")).toContain("<LogRow");
  });
});

/*
 * The Games side has a door where games are chosen, the row at the end of Games: one tap away,
 * and under a name that says what is behind it.
 */
describe("the door to the Log's Games side", () => {
  const games = readFileSync("app/games/page.tsx", "utf8");

  it("opens the Games side in one tap", () => {
    expect(GAMES_LOG_HREF.startsWith("/history?")).toBe(true);
    expect(readLogView(GAMES_LOG_HREF.slice(GAMES_LOG_HREF.indexOf("?")), "daily")).toBe("games");
  });

  it("is named in a few plain words", () => {
    expect(GAMES_LOG_LABEL).toBe("Your game scores");
    expect(GAMES_LOG_LABEL.split(" ").length).toBeLessThanOrEqual(5);
    expect(GAMES_LOG_LABEL).not.toMatch(/\u2014|[←→]|\.$/);
  });

  it("is a flat row on Games, because it takes you somewhere, and never one of its keys", () => {
    const door = games.split("\n").find((l) => l.includes("href={GAMES_LOG_HREF}"))!;
    expect(door).toMatch(/<LinkRow\b/);
    expect(door).toContain("{GAMES_LOG_LABEL}");
  });
});
