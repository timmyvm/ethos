"use client";

import { createContext, useContext, useLayoutEffect, useRef, useState, type ComponentProps, type ReactNode } from "react";
import { Line, SLOTS } from "@/components/press/Line";
import { still } from "@/components/press/still";

/** Before it is met, and from then on. Neither is what the server sends, and what is left where nothing plays: all of it, finished. */
type At = "waits" | "plays" | undefined;
const Now = createContext<At>(undefined);

/** A picture starts once its foot is this far up the screen: the line stands at the foot of its booth and the tail comes in along it, and neither may be over before anybody has got to it. */
const CLEAR = 80;

/**
 * A part of About whose picture does what it does the first time somebody gets to it, once.
 *
 * The server sends the end of it, so a phone on one bar, a search engine and somebody with less
 * motion have the whole picture and never the start of one. Only a picture whose foot (`data-met`) is
 * still out of sight when the page wakes goes back to its beginning. What moves is the stylesheet's (app/look/front.css,
 * `[data-shows]`), and the pictures themselves are the server's (./Shown.tsx): this is all of the code
 * they need on a phone.
 */
export function Plays({ className, children }: { className: string; children: ReactNode }) {
  const el = useRef<HTMLElement>(null);
  const [at, setAt] = useState<At>();
  useLayoutEffect(() => {
    const foot = el.current?.querySelector("[data-met]");
    if (!foot || still() || foot.getBoundingClientRect().top < window.innerHeight - CLEAR) return;
    setAt("waits");
    const eye = new IntersectionObserver(([e]) => { if (e.isIntersecting) { eye.disconnect(); setAt("plays"); } }, { rootMargin: `0px 0px -${CLEAR}px`, threshold: 1 });
    eye.observe(foot);
    return () => eye.disconnect();
  }, []);
  return <Now.Provider value={at}><section ref={el} className={className} data-shows={at}>{children}</section></Now.Provider>;
}

/** The kit's line, in one of those: a row of dots until it is met, and then it stands up from one end to the other. */
export const Voice = (line: Omit<ComponentProps<typeof Line>, "to">) => <Line {...line} to={useContext(Now) === "waits" ? 0 : SLOTS} />;
