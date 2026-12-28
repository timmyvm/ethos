"use client";

import { Component, Suspense, createElement, lazy, memo, useEffect, useState, type ComponentType, type LazyExoticComponent, type ReactNode } from "react";
import { createPortal } from "react-dom";
import { afterFirstScreen } from "@/lib/first-draw";
import { heldMark } from "@/lib/held";
import { PAGE_ATTR, keepDrawn, pictured } from "@/lib/tab-stand-in";
import { TAB_HREFS } from "@/lib/tabs";

/**
 * A tab nobody has opened yet, drawn for the thumb that pulls it in.
 *
 * The page that comes in beside a finger is a picture (lib/tab-stand-in.ts). For a tab that has
 * been open it is that tab as it was left. For one that has not it used to be the address's own
 * first paint, which knows nobody: a page of what is on its way, about somebody whose number,
 * name and recordings this phone had held for a minute.
 *
 * So the page's own code draws it, from what the phone last read, exactly as it will when it is
 * opened, and nothing in it runs. That is what React's `Activity` is, hidden: the tree is drawn
 * and none of its effects are, so no sheet opens, nothing is marked seen and nothing is asked of
 * a server. It is drawn into a box that is never on the page, one tab at a time, once this
 * screen is up and the phone is idle; the picture is kept and the tree is let go.
 *
 * A deployed build only: under `next dev` it would put every tab into every page's compile, and
 * a tab not opened yet slides in as bare ground there. If any of it fails there is bare ground
 * too, and nothing else notices.
 */

/* `Activity` came with React 19.2; the React that Next 15 brings with it draws one and has no name for it yet. */
const Hidden = Symbol.for("react.activity") as unknown as ComponentType<{ mode: "hidden"; children: ReactNode }>;

const PAGES: Record<string, LazyExoticComponent<ComponentType>> =
  process.env.NODE_ENV === "production"
    ? {
        "/": lazy(() => import("@/components/home/Today").then((m) => ({ default: m.Today }))),
        "/games": lazy(() => import("@/app/games/page")),
        "/history": lazy(() => import("@/app/history/page")),
        "/you": lazy(() => import("@/app/you/page")),
      }
    : {};

/** Whatever goes wrong in a picture goes wrong with the picture alone. */
class Quietly extends Component<{ children: ReactNode; onFail: () => void }, { failed: boolean }> {
  state = { failed: false };
  static getDerivedStateFromError() { return { failed: true }; }
  componentDidCatch() { this.props.onFail(); }
  render() { return this.state.failed ? null : this.props.children; }
}

function Drawing({ path, done }: { path: string; done: () => void }) {
  const [box] = useState(() => document.createElement("div"));
  const Page = PAGES[path];
  useEffect(() => {
    /* It comes a moment after the rest, when React has nothing better to do. Nothing on this page hears of it, so the box is watched. */
    const look = () => {
      const el = box.firstElementChild;
      if (!el?.firstElementChild) return;
      seen.disconnect();
      keepDrawn(path, el.cloneNode(true) as HTMLElement);
      done();
    };
    const seen = new MutationObserver(look);
    seen.observe(box, { childList: true, subtree: true });
    look();
    return () => seen.disconnect();
  }, [box, path, done]);
  return createPortal(
    createElement(Hidden, { mode: "hidden", children: (
      <div {...{ [PAGE_ATTR]: path }} className="overflow-x-clip"><Suspense fallback={null}><Page /></Suspense></div>
    ) }),
    box,
  );
}

/** `current`: the tab that is open, or less than nought where none is. */
export const TabPictures = memo(function TabPictures({ current }: { current: number }) {
  const [path, setPath] = useState<string | null>(null);
  /* The tabs a thumb can reach from here, and only those. One is drawn once for what the phone knows, and again when that has moved on: a recording made, a name changed. */
  const [tried] = useState(() => new Map<string, number>());
  const next = () => setPath([current + 1, current - 1].map((i) => TAB_HREFS[i]).find((p) => p !== undefined && p in PAGES && tried.get(p) !== heldMark() && !pictured(p)) ?? null);
  const done = () => { if (path) tried.set(path, heldMark()); setPath(null); };
  useEffect(() => {
    if (current < 0 || path !== null) return;
    /* it costs a tab's code before anybody has asked for it: not on a phone that saves data, nor over a thread of a signal */
    const line = (navigator as Navigator & { connection?: { saveData?: boolean; effectiveType?: string } }).connection;
    return line?.saveData || /2g/.test(line?.effectiveType ?? "") ? undefined : afterFirstScreen(next, 2500);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [current, path]);
  return path === null ? null : <Quietly key={path} onFail={done}><Drawing path={path} done={done} /></Quietly>;
});
