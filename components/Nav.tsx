"use client";

import Link, { useLinkStatus } from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useLayoutEffect, useRef, useState, useSyncExternalStore, type CSSProperties, type ReactNode } from "react";
import { Face, art } from "@/components/press/art";
import { isComing, isCrossing } from "@/components/press/carry";
import { Wordmark } from "@/components/press/Wordmark";
import { useSecondTap } from "@/components/press/second-tap";
import { still } from "@/components/press/still";
import { historyMove } from "@/lib/back";
import { prefersReducedMotion } from "@/lib/prefs";
import { forgetTab, leaveTab, tabPlace } from "@/lib/tab-places";
import { arrivedBySwipe, onSwipeHeading, swipeHeading } from "@/lib/tab-swipe";
import { STORED_RECORDING, TAB_HREFS, tabIndexFor } from "@/lib/tabs";

/**
 * The tab bar. Four places, each a picture and its word, straight on the ground
 * under one rule. A tab takes you somewhere, so it is flat: it dips under a
 * finger and nothing else.
 *
 * Under the one you are on is a bar, which slides across when you change, and
 * under the others is nothing: a mark there says that something is new.
 *
 * They are pictures of things that move, so each does its one thing, once, as it is
 * chosen: the record turns, the die lands on another face, the disc slides out of its
 * sleeve, the face winks (components/press/art.tsx has the parts, app/globals.css
 * `.tab[data-does]` the moves). It starts on the frame the tab is chosen, by a press, a key
 * or a swipe that lands, and the page never waits for it. The tab you are on does nothing.
 *
 * Lessons is not a tab: today's recording is the next practice, and all fifteen
 * are under the record on Today (docs/duo/plan.md, decisions 3 and 4).
 */
const TABS = [
  { href: "/", label: "Today", pic: art.record },
  { href: "/games", label: "Games", pic: art.games },
  { href: "/history", label: "Log", pic: art.sleeve },
  { href: "/you", label: "You", pic: <Face size={33} winks /> },
] satisfies readonly { href: (typeof TAB_HREFS)[number]; label: string; pic: ReactNode }[];

/** Inside a tab that was pressed: whether its page is still on its way. */
function OnItsWay({ tell }: { tell: (yes: boolean) => void }) {
  const { pending } = useLinkStatus();
  useEffect(() => { if (pending) { tell(true); return () => tell(false); } }, [pending, tell]);
  return null;
}

/** as long as the longest of the four moves, and a little over */
const DOES_MS = 460;

/** On a computer the tabs are a rail, and it goes off the side it stands at, with Search under it (app/globals.css `rail-out`). A phone's bar is gone with the page it was on: the next one's key is in its place. (The rail goes from beside a card's cover, which grows over the page and not over it.) */
const GOES_MS = 200;
const goesOff = (path: string) => typeof window !== "undefined" && window.matchMedia("(min-width: 900px)").matches && !still() && (isComing("cover") || !isCrossing(path));

/** Screens that are one thing and own the whole phone: a row of tabs under their key is four ways not to press it. */
const BARE = [
  "/rep",
  "/lesson",
  "/practice",
  "/workbench",
  "/hostile",
  "/calibrate",
  "/welcome",
  "/tester",
  "/active",
  "/about",
  "/privacy",
  "/terms",
  "/boss",
  "/upload",
  "/interview",
  "/signup",
  "/signin",
  "/auth",
];

/** One step in from a tab, with a key of its own at the foot: matched on the route plus a slash, so the page itself keeps the bar. */
const DETAIL = ["/lessons", "/say"];

export function Nav() {
  const path = usePathname();
  /* The tab a let-go swipe is on its way to, lit from the lift (lib/tab-swipe.ts). Null on the server and at rest. */
  const heading = useSyncExternalStore(onSwipeHeading, swipeHeading, () => null);
  const hidden =
    (BARE.some((b) => path === b || path.startsWith(`${b}/`)) && !STORED_RECORDING.test(path)) ||
    DETAIL.some((d) => path.startsWith(`${d}/`));

  /*
   * A tab keeps its place (lib/tab-places.ts): how far down it is gets noted as
   * it scrolls, kept as you leave, and given back in the frame it is drawn
   * again. A move through history is the browser's to restore.
   */
  const at = useRef({ path, y: 0 });
  useEffect(() => {
    const note = () => { at.current = { path: at.current.path, y: window.scrollY }; };
    window.addEventListener("scroll", note, { passive: true });
    return () => window.removeEventListener("scroll", note);
  }, []);
  useLayoutEffect(() => {
    const was = at.current;
    if (was.path === path) return;
    leaveTab(was.path, was.y);
    at.current = { path, y: window.scrollY };
    if (historyMove() || !(TAB_HREFS as readonly string[]).includes(path)) return;
    const room = document.documentElement.scrollHeight - window.innerHeight;
    const y = tabPlace(path, room);
    window.scrollTo(0, y);
    at.current = { path, y };
  }, [path]);

  /** The tab you are on, tapped: to the top, as an iPhone's does. */
  const toTop = () => {
    forgetTab(path);
    window.scrollTo({ top: 0, behavior: prefersReducedMotion() ? "auto" : "smooth" });
  };

  /* Back from a screen without the bar, it rises in with the page. A cold load starts with it there. */
  const [lastHidden, setLastHidden] = useState(hidden);
  const [returned, setReturned] = useState(false);
  const [going, setGoing] = useState(false);
  if (hidden !== lastHidden) {
    setLastHidden(hidden);
    setReturned(!hidden);
    setGoing(hidden && goesOff(path));
  }
  useEffect(() => {
    if (!going) return;
    const id = window.setTimeout(() => setGoing(false), GOES_MS);
    return () => window.clearTimeout(id);
  }, [going]);

  /* on its way off it is still at the tab they left */
  const [lastTab, setLastTab] = useState(-1);
  /* The built 404 is one page for every address, drawn with no tab lit. The address the phone asked for would light one, and React throws the page away for the difference. */
  const nowhere = typeof document !== "undefined" && !!document.querySelector("[data-nowhere]");
  const current = hidden ? lastTab : nowhere ? -1 : tabIndexFor(path);
  if (current !== lastTab) setLastTab(current);
  /*
   * A tab is chosen the moment it is pressed, whatever its page is doing: the light is on it and the bar under
   * it on its way from the frame of the press, and the page comes when it comes. With no page on its way after
   * all, a second later the light is back where they are.
   */
  const [pressed, setPressed] = useState<number | null>(null);
  const [coming, setComing] = useState(false);
  if (pressed !== null && pressed === current) setPressed(null);
  useEffect(() => {
    if (pressed === null || coming) return;
    const id = window.setTimeout(() => setPressed(null), 1000);
    return () => window.clearTimeout(id);
  }, [pressed, coming]);
  const lit = heading ?? pressed ?? current;
  /*
   * Its picture does its one thing as it is chosen, which is when the light comes to it: on a press, on the lift
   * of a swipe that goes, on its number, on a link. Not when the light comes back to the tab they never left, and
   * not when the bar is only back from a screen that has none.
   */
  const [does, setDoes] = useState<number | null>(null);
  /** a die stays as it fell */
  const [thrown, setThrown] = useState(false);
  const last = useRef({ lit, current, hidden });
  useLayoutEffect(() => {
    const was = last.current;
    last.current = { lit, current, hidden };
    if (lit === was.lit || lit === was.current || lit < 0 || was.lit < 0 || hidden || was.hidden) return;
    setDoes(lit);
    if (TAB_HREFS[lit] === "/games") setThrown((x) => !x);
  });
  useEffect(() => {
    if (does === null) return;
    const id = window.setTimeout(() => setDoes(null), DOES_MS);
    return () => window.clearTimeout(id);
  }, [does]);
  /* and as it does, a second tap on Not now is not a press on what has come under the thumb */
  const second = useSecondTap(!hidden);
  /* A swipe carried the mark here under the finger (components/TabSwipe.tsx): it does not travel twice. */
  const carried = arrivedBySwipe(path);

  if (hidden && !going) return null;

  /* `nav.tabs` is how the rest of the app asks whether a page has them: one that is leaving is only a picture of it */
  const Bar = going ? "div" : "nav";
  return (
    <Bar {...(going ? { inert: true, "data-leaving": "" } : { "aria-label": "Sections" })} className={`tabs fixed bottom-0 z-40 w-full max-w-[var(--app)] ${returned ? "nav-return" : ""}`}>
      {/* on a computer this is a rail down the left with the name over it (app/globals.css, the computer) */}
      <span aria-hidden="true" className="rail-name"><Wordmark size={30} /></span>
      {current >= 0 ? <i aria-hidden className="nav-well" style={{ "--at": pressed ?? current, transform: `translateX(${(pressed ?? current) * 100}%)`, transition: carried && pressed === null ? "none" : undefined } as CSSProperties} /> : null}
      {TABS.map((t, i) => (
        <Link
          key={t.href}
          href={t.href}
          /* Where the page lands is the tab's own place, set above; the router leaves the scroll alone. */
          scroll={false}
          onClick={(e) => {
            if (second(e)) return e.preventDefault();
            if (e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
            if (path !== t.href) return setPressed(i);
            e.preventDefault();
            toTop();
          }}
          aria-current={i === current ? "page" : undefined}
          /* Its number opens it from a keyboard (components/CommandMenu.tsx). */
          aria-keyshortcuts={String(i + 1)}
          data-lit={i === lit ? "" : undefined}
          data-does={i === does ? "" : undefined}
          data-thrown={thrown ? "" : undefined}
          draggable={false}
          className="tab nav-tab"
        >
          <span>
            <span aria-hidden="true" style={{ width: 29, height: 29, display: "grid", placeItems: "center" }}>{t.pic}</span>
            <small>{t.label}</small>
          </span>
          <OnItsWay tell={setComing} />
        </Link>
      ))}
    </Bar>
  );
}
