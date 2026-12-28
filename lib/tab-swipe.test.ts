import { readFileSync } from "node:fs";
import { afterEach, describe, expect, it } from "vitest";
import { project } from "./spring";
import {
  SWIPE_EDGE_PX,
  SWIPE_SLOP_PX,
  arrivedBySwipe,
  onSwipeHeading,
  setSwipeHeading,
  swipeArrival,
  swipeAxis,
  swipeCommits,
  swipeHeading,
  swipeNeighbour,
  swipeTabIndex,
  wellAt,
} from "./tab-swipe";
import { TAB_HREFS } from "./tabs";

/**
 * The swipe between the tabs (#457), as numbers. What a finger's travel
 * means is decided here with no page under it; the hand that uses these
 * is components/TabSwipe.tsx, and `scripts/check-swipe.mjs` drives that
 * with a real touch against a build.
 */

/** A phone's width, px: one page of travel. */
const W = 390;

describe("which screens swipe", () => {
  it("is the four tabs, in the bar's order", () => {
    expect(TAB_HREFS.map(swipeTabIndex)).toEqual([0, 1, 2, 3]);
  });

  it("is nothing a step in from a tab", () => {
    // Settings and the Shop light You's tab but leave by their back link.
    for (const path of ["/settings", "/shop", "/lessons/the-cold-open", "/rep", "/history/abc", "/you/words"]) {
      expect(swipeTabIndex(path), path).toBe(-1);
    }
  });
});

describe("whose the finger is", () => {
  it("is nobody's inside the slop", () => {
    expect(swipeAxis(0, 0)).toBeNull();
    expect(swipeAxis(SWIPE_SLOP_PX - 1, 0)).toBeNull();
    expect(swipeAxis(0, -(SWIPE_SLOP_PX - 1))).toBeNull();
    expect(swipeAxis(6, 6)).toBeNull();
  });

  it("is the swipe's when it goes clearly sideways", () => {
    expect(swipeAxis(SWIPE_SLOP_PX, 0)).toBe("x");
    expect(swipeAxis(-14, 3)).toBe("x");
    expect(swipeAxis(30, -20)).toBe("x");
  });

  it("is the scroll's when it goes up, down or along a thumb's arc", () => {
    expect(swipeAxis(0, 12)).toBe("y");
    expect(swipeAxis(4, -30)).toBe("y");
    // Even, and a hair more across than down: a scroll's arc, not a swipe.
    expect(swipeAxis(12, 12)).toBe("y");
    expect(swipeAxis(12, 10)).toBe("y");
    expect(swipeAxis(-13, 10)).toBe("x");
  });

  it("leaves the screen's edges to the system's own gestures", () => {
    expect(SWIPE_EDGE_PX).toBeGreaterThanOrEqual(20);
    expect(SWIPE_EDGE_PX).toBeLessThan(W * 0.1);
  });
});

describe("the tab a pull makes room for", () => {
  it("is the next along the bar on a pull to the left, the one before on a pull to the right", () => {
    expect(swipeNeighbour(0, -40)).toBe(1);
    expect(swipeNeighbour(2, -1)).toBe(3);
    expect(swipeNeighbour(2, 1)).toBe(1);
    expect(swipeNeighbour(4, 200)).toBe(3);
  });

  it("is none past either end of the bar", () => {
    expect(swipeNeighbour(0, 40)).toBeNull();
    expect(swipeNeighbour(TAB_HREFS.length - 1, -40)).toBeNull();
  });

  it("is none at rest, and none on a screen that is not a tab", () => {
    expect(swipeNeighbour(2, 0)).toBeNull();
    expect(swipeNeighbour(-1, -40)).toBeNull();
    expect(swipeNeighbour(-1, 40)).toBeNull();
  });
});

describe("go or stay, decided at the lift (#466)", () => {
  it("goes when the page would come to rest past 15% of the width", () => {
    expect(swipeCommits({ dx: -(W * 0.15 + 1), velocity: 0, width: W })).toBe(true);
    expect(swipeCommits({ dx: W * 0.15 + 1, velocity: 0, width: W })).toBe(true);
    const dx = -40;
    const velocity = -250;
    expect(Math.abs(dx + project(velocity))).toBeGreaterThan(W * 0.15);
    expect(swipeCommits({ dx, velocity, width: W })).toBe(true);
  });

  it("stays on a short slow pull that would come to rest short of it", () => {
    expect(swipeCommits({ dx: -(W * 0.15 - 1), velocity: 0, width: W })).toBe(false);
    expect(swipeCommits({ dx: -20, velocity: -40, width: W })).toBe(false);
  });

  it("a real flick goes the way it was thrown, from any distance", () => {
    expect(swipeCommits({ dx: -12, velocity: -300, width: W })).toBe(true);
    expect(swipeCommits({ dx: 12, velocity: 300, width: W })).toBe(true);
    expect(swipeCommits({ dx: -300, velocity: 400, width: W })).toBe(false);
    expect(swipeCommits({ dx: 300, velocity: -400, width: W })).toBe(false);
  });

  /* The bounce Timothy saw: dragged most of the way, the thumb rolls back
     a little as it leaves the glass. A roll back under a real flick only
     shortens the throw; it used to cancel the swipe at 150 px/s. */
  it("a thumb rolling back as it lifts does not bounce a swipe home", () => {
    for (const roll of [80, 150, 220]) {
      expect(swipeCommits({ dx: -200, velocity: roll, width: W }), `roll ${roll}`).toBe(true);
      expect(swipeCommits({ dx: 200, velocity: -roll, width: W }), `roll ${roll}`).toBe(true);
    }
    // A short drag rolled back far enough to come to rest short of 15% stays.
    expect(swipeCommits({ dx: -70, velocity: 250, width: W })).toBe(false);
  });

  it("stays at rest and on a page with no width", () => {
    expect(swipeCommits({ dx: 0, velocity: 2000, width: W })).toBe(false);
    expect(swipeCommits({ dx: -200, velocity: -900, width: 0 })).toBe(false);
  });
});

describe("the well under the finger", () => {
  it("sits on its tab at rest", () => {
    for (let i = 0; i < TAB_HREFS.length; i++) expect(wellAt(i, 0, W)).toBe(i);
  });

  it("goes the share of a tab the page has gone of its width", () => {
    expect(wellAt(1, -W / 2, W)).toBeCloseTo(1.5);
    expect(wellAt(1, W / 4, W)).toBeCloseTo(0.75);
    expect(wellAt(3, -W, W)).toBe(4);
    expect(wellAt(3, W, W)).toBe(2);
  });

  it("stays put on a page with no width", () => {
    expect(wellAt(2, -100, 0)).toBe(2);
  });
});

describe("a tab a swipe carried in", () => {
  afterEach(() => {
    swipeArrival.path = null;
    swipeArrival.landed = false;
  });

  it("is no tab until a swipe lands", () => {
    for (const path of TAB_HREFS) expect(arrivedBySwipe(path)).toBe(false);
  });

  it("is the one the swipe is taking the app to, and only that one", () => {
    swipeArrival.path = "/lessons";
    expect(arrivedBySwipe("/lessons")).toBe(true);
    expect(arrivedBySwipe("/")).toBe(false);
    expect(arrivedBySwipe("/games")).toBe(false);
  });
});

describe("the tab a let-go swipe is heading to", () => {
  afterEach(() => setSwipeHeading(null));

  it("is none at rest", () => {
    expect(swipeHeading()).toBeNull();
  });

  it("tells the bar once for each change, and not at all for the same tab twice", () => {
    let told = 0;
    const off = onSwipeHeading(() => told++);
    setSwipeHeading(1);
    expect(swipeHeading()).toBe(1);
    setSwipeHeading(1);
    expect(told).toBe(1);
    setSwipeHeading(null);
    expect(swipeHeading()).toBeNull();
    expect(told).toBe(2);
    off();
    setSwipeHeading(3);
    expect(told).toBe(2);
  });
});

/**
 * The two animations a tab change already has stand down for a swipe,
 * and the layers stack so the picture is under the bar. These are pinned
 * in the source because nothing but a phone in the hand shows them
 * otherwise: a page that pushes in after the finger already brought it,
 * a well that travels twice, a picture that slides over the tab bar.
 */
describe("the swipe and what it stands beside", () => {
  const css = readFileSync("app/globals.css", "utf8");
  const pt = readFileSync("components/PageTransition.tsx", "utf8");
  const nav = readFileSync("components/Nav.tsx", "utf8");
  const hook = readFileSync("components/TabSwipe.tsx", "utf8");

  it("plays no push on a page a swipe brought in, because tab to tab is a swap for everyone", () => {
    // #443: a tab change has no travel, however it was made, so the page
    // transition does not need to know a swipe brought this tab in.
    expect(pt).toContain('if (a !== -1 && b !== -1) return "swap";');
    // Decided once, as the screen arrives, so drawing it again never slides it in again.
    expect(pt).toMatch(/arrived\.current\?\.path !== path\) arrived\.current = \{ path, still: cold \|\| next === "swap" \|\|/);
    expect(pt).toContain("const still = arrived.current.still;");
    expect(pt).toMatch(/\$\{still \? "" : direction === "right" \? "push-right" : "push-left"\}/);
    expect(pt).not.toContain("arrivedBySwipe");
  });

  it("lands where the tab was left, and shows its picture there", () => {
    // #443 (lib/tab-places.ts): the bar restores a tab's place, so the
    // swipe asks the router to leave the scroll alone, both times.
    expect(hook.match(/router\.push\([^)]*\{ scroll: false \}\)/g)).toHaveLength(2);
    // The pane is scrolled to that place, which also sticks the picture's bar.
    expect(hook).toContain("el.scrollTop = tabPlace(TAB_HREFS[to]);");
    const drop = hook.slice(hook.indexOf("const dropPane = () => {"), hook.indexOf("/** Put `to`'s picture in the pane"));
    expect(drop).toContain("el.scrollTop = 0;");
    // And the bar still does the restoring: a tab link and its own slide leave the scroll too.
    expect(nav).toContain("const y = tabPlace(path, room);");
    expect(nav).toContain("scroll={false}");
  });

  it("holds a picture until the page under it has loaded, which then takes its place in one frame", () => {
    // #434: let go at once, a full page fell to a bare one before the words came.
    expect(hook).toContain('const waits = el.dataset.kind !== "blank";');
    /* and until it has got to where it is going, or everything on it is there twice for a moment (24 Dec) */
    expect(hook).toContain('const riding = el.getAnimations().some((a) => a.playState === "running");');
    expect(hook).toContain("if (riding || (waits && !loaded && performance.now() - since < HANDOFF_MAX_MS)) {");
    /* a fade shows two of every line that lies a hair differently in the two (25 Dec): only bare ground fades */
    expect(hook).toMatch(/if \(waits\) \{\s*if \(loaded\) finishEntrances\(fresh\);\s*dropPane\(\);\s*return;\s*\}\s*el\.setAttribute\("data-leaving", ""\);/);
  });

  it("does not send the bar's mark a second time", () => {
    expect(nav).toContain("const carried = arrivedBySwipe(path);");
    expect(nav).toContain('transition: carried && pressed === null ? "none" : undefined');
  });

  it("keeps the mark under the finger: the bar's own slide is off while one has it, and given back at rest", () => {
    /* `.tabs > i` slides by itself when a tab is tapped. Left on under a finger
       it was always a few frames behind it. */
    expect(css).toMatch(/\.tabs > i \{[^}]*transition: transform/);
    const grabbed = hook.slice(hook.indexOf("s.locked = true;"), hook.indexOf("e.currentTarget.style.userSelect = \"none\";"));
    expect(grabbed).toContain('s.well.style.transition = "none";');
    const rest = hook.slice(hook.indexOf("const rest = ("), hook.indexOf("/** The landing:"));
    expect(rest).toContain("free(well, `translateX(${current * 100}%)`)");
    expect(hook).toMatch(/function free\([\s\S]*?void well\.offsetWidth;\s*well\.style\.transition = "";/);
  });

  it("lights the tab a swipe is let go toward, and still names the page the app is on", () => {
    expect(nav).toContain("useSyncExternalStore(onSwipeHeading, swipeHeading, () => null)");
    expect(nav).toContain('data-lit={i === lit ? "" : undefined}');
    // A press lights it as soon as a lift does, whatever its page is doing.
    expect(nav).toContain("const lit = heading ?? pressed ?? current;");
    expect(nav).toContain('aria-current={i === current ? "page" : undefined}');
    // The mark's resting place is the route's, or a press's, never the
    // heading's: React must not write its transform while a swipe is moving it.
    expect(nav).toContain("transform: `translateX(${(pressed ?? current) * 100}%)`");
    // One light at a time: the page the app is still on does not keep its own.
    expect(css).toMatch(/\.tab\[data-lit\] small \{ color: var\(--ink\); font-weight: 600; \}/);
    expect(css).not.toMatch(/\.tab[^{]*aria-current[^{]*\{ color/);
    // Set at the lift; cleared on a catch, on a landing that came home
    // or was taken, on arrival and when the move never comes.
    expect(hook).toContain("setSwipeHeading(to);");
    expect(hook.match(/setSwipeHeading\(null\);/g)).toHaveLength(4);
  });

  it("only tab screens take a sideways touch from the browser", () => {
    expect(pt).toMatch(/swipeTabIndex\(path\) < 0 \? "" : "tab-swipe"/);
    expect(css).toMatch(/\.tab-swipe \{[^}]*touch-action: pan-y pinch-zoom;/);
    // The root itself never sets touch-action: a recording screen keeps its own.
    expect(css.match(/\.swipe-root \{[^}]*\}/)?.[0]).not.toContain("touch-action");
  });

  it("stacks the picture over the page's bar and under the tab bar and every sheet", () => {
    const z = (block: RegExp) => Number(css.match(block)?.[1]);
    const pane = z(/\.swipe-clip \{[^}]*z-index: (\d+);/);
    const bar = z(/\.screen-bar \{[^}]*z-index: (\d+);/);
    const dock = Number(nav.match(/tabs fixed bottom-0 z-(\d+)/)?.[1]);
    const sheet = Number(
      readFileSync("components/ui/Overlay.tsx", "utf8").match(/fixed inset-0 z-(\d+)/)?.[1]
    );
    expect(bar).toBeLessThan(pane);
    expect(pane).toBeLessThan(dock);
    expect(dock).toBeLessThan(sheet);
  });

  it("moves the app only once the motion has landed", () => {
    // One navigation for a landed swipe, and it is inside the landing's
    // own promise; the other is reduced motion's, which has no landing.
    const pushes = [...hook.matchAll(/router\.push\(/g)];
    expect(pushes).toHaveLength(2);
    const landing = hook.slice(hook.indexOf("Promise.all([pageRun, paneRun, wellRun])"), hook.indexOf("/* A tab's page, kept"));
    expect(landing).toContain("router.push(href, { scroll: false })");
    // Home is the only way a landing ends without moving the app (#466).
    expect(landing.indexOf("if (to === null) {")).toBeGreaterThan(-1);
    expect(landing.indexOf("if (to === null) {")).toBeLessThan(landing.indexOf("router.push(href, { scroll: false })"));
  });

  it("lands the page whoever takes the bar's well or the page mid-landing", () => {
    // The well's run is asked how it ended and never decides the landing:
    // only a finger on the page (flight replaced) or the page's own run can.
    const landing = hook.slice(hook.indexOf("Promise.all([pageRun, paneRun, wellRun])"), hook.indexOf("/* A tab's page, kept"));
    expect(landing.length).toBeGreaterThan(0);
    expect(landing).toContain("if (flight.current !== f) return;");
    expect(landing).toContain("const well = wellLanded ? s.well : null;");
    // A swipe decided at the lift always arrives: no run cut short sends it home (#466).
    expect(landing).toContain("if (to === null) {");
    expect(landing).not.toMatch(/!pageLanded|!paneLanded/);
    expect(landing).not.toMatch(/!wellLanded\)? return/);
  });

  it("shows a neighbour as a picture that cannot be touched, read or run", () => {
    expect(hook).toMatch(/className="swipe-clip" hidden aria-hidden/);
    expect(hook).toMatch(/className="swipe-pane" inert/);
    expect(css).toMatch(/\.swipe-clip \{[^}]*pointer-events: none;/);
    const standIn = readFileSync("lib/tab-stand-in.ts", "utf8");
    expect(standIn).toContain('"script, video, audio, iframe, [role=\'dialog\'], .sheet-scrim, .toast-dock"');
  });

  it("draws a tab nobody has opened with its own code, from what the phone knows, and runs none of it", () => {
    const pictures = readFileSync("components/TabPictures.tsx", "utf8");
    // Drawn hidden, so not one of its effects runs, and into a box that is never on the page.
    expect(pictures).toContain('Symbol.for("react.activity")');
    expect(pictures).toContain('mode: "hidden"');
    expect(pictures).toContain('document.createElement("div")');
    expect(pictures).not.toMatch(/\.append|appendChild|innerHTML/);
    // Every tab has one, and a server is asked for nothing.
    for (const href of TAB_HREFS) expect(pictures).toMatch(new RegExp(`"${href}": lazy\\(`));
    expect(pictures + readFileSync("lib/tab-stand-in.ts", "utf8")).not.toContain("fetch(");
    // It waits for this screen and an idle phone, costs a phone that saves data nothing, and one that fails is the picture's own trouble.
    expect(pictures).toContain("afterFirstScreen(next");
    expect(pictures).toContain("saveData");
    expect(pictures).toContain("getDerivedStateFromError");
    // Not under `next dev`: there it would put every tab into every page's compile.
    expect(pictures).toContain('process.env.NODE_ENV === "production"');
  });

  it("is felt once where letting go will do it, and not again until it is brought well back", () => {
    expect(hook).toContain('if (goes && !s.goes) haptic("detent");');
    const goes = (dx: number, was: boolean) => swipeCommits({ dx: dx * (was ? 1.5 : 1), velocity: 0, width: 393 });
    expect(goes(55, false)).toBe(false);
    expect(goes(62, false)).toBe(true);
    // a thumb that trembles on the line has passed it once
    expect(goes(55, true)).toBe(true);
    expect(goes(35, true)).toBe(false);
  });

  it("leaves a mouse, a field, a slider and an open sheet alone", () => {
    expect(hook).toContain('e.pointerType === "mouse"');
    expect(hook).toContain("[role='slider']");
    expect(hook).toContain("[data-no-swipe]");
    expect(hook).toContain("[role='dialog'][aria-modal='true']");
  });
});
