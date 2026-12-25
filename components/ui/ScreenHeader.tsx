"use client";

import Link from "next/link";
import { useEffect, useLayoutEffect, useRef, useState, type MouseEvent, type ReactNode, type Ref } from "react";
import { BackIcon } from "@/components/press/icons";
import { backRetraces, goBack } from "@/lib/back";
import { cutBetween, titleHandedOver } from "@/lib/title-handover";

/**
 * Back retraces (#442, lib/back.ts). The chevron is a link to its
 * parent, and stays one for a cold open, a new tab and a browser that
 * cannot say what lies under this screen. When the screen under this one
 * IS the parent, the tap goes back to it instead of opening it again:
 * the parent comes back where it was left, and the phone's own back
 * gesture and the chevron are one action.
 */
function retrace(e: MouseEvent<HTMLAnchorElement>, href: string): void {
  if (e.defaultPrevented || e.button !== 0 || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
  if (!backRetraces(href)) return;
  e.preventDefault();
  goBack();
}

/**
 * The chevron's word. A back that could only say "Back" says it to a
 * screen reader and draws the chevron alone (Apple: the standard symbol,
 * never a text label that says Back); a back named for where it goes
 * keeps its name.
 */
function BackWord({ label }: { label: string }) {
  return <span className={label === "Back" ? "sr-only" : undefined}>{label}</span>;
}

/** The page's name in its bar. One that is too long for it is cut between two of its words, with an ellipsis, and never in the middle of one. */
function BarName({ children }: { children: ReactNode }) {
  const el = useRef<HTMLDivElement>(null);
  const whole = typeof children === "string" ? children : null;
  const [shown, setShown] = useState<string | null>(null);
  useLayoutEffect(() => {
    const name = el.current, bar = name?.parentElement;
    if (!name || !bar || whole === null) return;
    const pen = document.createElement("canvas").getContext("2d");
    const fit = () => {
      const style = getComputedStyle(bar);
      const [left, , right] = [...bar.children] as HTMLElement[];
      /* the arrow has 44 at the left, whatever is at the right has as much as it is wide, and the name is in the middle of the two */
      const side = Math.max(44, right?.firstElementChild ? (right.firstElementChild as HTMLElement).offsetWidth : 0, left ? 44 : 0);
      const room = bar.clientWidth - parseFloat(style.paddingLeft) - parseFloat(style.paddingRight) - 2 * (side + parseFloat(style.columnGap || "0"));
      if (!pen || room <= 0) return;
      const { fontWeight, fontSize, fontFamily } = getComputedStyle(name);
      pen.font = `${fontWeight} ${fontSize} ${fontFamily}`;
      setShown(cutBetween(whole, (words) => pen.measureText(words).width <= room - 1));
    };
    fit();
    const watch = new ResizeObserver(fit);
    watch.observe(bar);
    void document.fonts?.ready.then(fit);
    return () => watch.disconnect();
  }, [whole]);
  return <div ref={el} className="screen-bar-title" aria-hidden>{whole === null ? children : shown ?? whole}</div>;
}

/** The bar itself: the way back at the left, the page's name in the middle once `gone`, and whatever is always there at the right. */
function Bar({ ref, back, name, edge, gone, children }: { ref?: Ref<HTMLDivElement>; back?: { href: string; label: string }; name: ReactNode; /** something has gone under it */ edge: boolean; gone: boolean; children?: ReactNode }) {
  return (
    <div ref={ref} className="screen-bar" data-edge={edge || undefined} data-collapsed={gone || undefined}>
      <div className="screen-bar-side">
        {back ? (
          <Link href={back.href} onClick={(e) => retrace(e, back.href)} className="screen-bar-back">
            <BackIcon />
            <BackWord label={back.label} />
          </Link>
        ) : null}
      </div>
      <BarName>{name}</BarName>
      <div className="screen-bar-side justify-end">{children}</div>
    </div>
  );
}

/**
 * The bar of a page that has no big title, because somebody on it says it (a question asked
 * again in Settings). It stays where it is as the page goes up, like every other, draws its
 * rule once something is under it, and says the page's name then: `title`.
 *
 *   <main className="px-4 pb-[var(--nav-clear)] pt-7"><BackBar back={{ href: "/settings", label: "Settings" }} title="Working on" /> …
 *
 * First in a `main` that has 28 over it (`pt-7`), as a page with a ScreenHeader has.
 */
export function BackBar({ back, title }: { back: { href: string; label: string }; title: string }) {
  const [edge, setEdge] = useState(false);
  useEffect(() => {
    const look = () => setEdge(window.scrollY > 2);
    look();
    window.addEventListener("scroll", look, { passive: true });
    return () => window.removeEventListener("scroll", look);
  }, []);
  return <Bar back={back} name={title} edge={edge} gone={edge} />;
}

/**
 * The top of a place and of every screen one step off it: a large title, 30/800,
 * that hands over to a small one in the bar as it scrolls away. The answer to
 * "where am I?" is always the same size in the same spot.
 *
 *  - At rest the bar has the way back in it, an arrow and the name of the page before, and
 *    nothing else: the large title IS the header.
 *  - Once something has gone under it, the bar draws its rule.
 *  - Once the large title is gone, its small twin comes up in the middle of the bar and the
 *    arrow stands alone, so there is one name in the bar at a time and it is this page's.
 *  - Pulled past the top, the large title swells a little, the way the phone's own does.
 *
 * It sits inside the screen's `main` and reaches out to its edges by itself.
 */
export function ScreenHeader({
  title,
  barTitle,
  eyebrow,
  subtitle,
  dated = false,
  back,
  trailing,
  around,
  barTrailing,
}: {
  title: React.ReactNode;
  /** The bar's small title, where it is not the large one: the Log says the month you have scrolled to. */
  barTitle?: string;
  /** A line above the title: when a recording was made. */
  eyebrow?: React.ReactNode;
  /**
   * One quiet line under the large title, which leaves with it. The line is there as
   * soon as the prop is passed, so a screen that fills it after a read passes a
   * placeholder meanwhile and nothing under it moves.
   */
  subtitle?: React.ReactNode;
  /**
   * Today's date as the eyebrow. Written after mount, in the device's
   * own zone and words: the server cannot know either, and a date that
   * disagrees between the two is a hydration error. The line holds its
   * height meanwhile so nothing moves when it lands.
   */
  dated?: boolean;
  /** A screen one step in: where back goes and what it is called. */
  back?: { href: string; label: string };
  /** Beside the large title, up to 40 tall: the Shop's coins. */
  trailing?: React.ReactNode;
  /**
   * The heading in a place of the page's own, where it is not a line of words
   * alone: You's name stands beside its picture. It is handed the heading and
   * draws it once; the bar still takes the name over as it goes under.
   */
  around?: (heading: React.ReactNode) => React.ReactNode;
  /** In the bar's right slot, always visible (a Settings button). */
  barTrailing?: React.ReactNode;
}) {
  const heading = useRef<HTMLHeadingElement>(null);
  const bar = useRef<HTMLDivElement>(null);
  const [edge, setEdge] = useState(false);
  const [collapsed, setCollapsed] = useState(false);
  const [date, setDate] = useState<string | null>(null);

  useEffect(() => {
    if (!dated) return;
    setDate(
      new Date().toLocaleDateString(undefined, {
        weekday: "long",
        day: "numeric",
        month: "long",
      })
    );
  }, [dated]);

  useEffect(() => {
    let frame = 0;
    const read = () => {
      frame = 0;
      const h = heading.current;
      const b = bar.current;
      if (!h || !b) return;
      const y = window.scrollY;
      const barBottom = b.getBoundingClientRect().bottom;
      const rect = h.getBoundingClientRect();
      setEdge(y > 2);
      /* On the title's line, not its box (lib/title-handover.ts). */
      setCollapsed(titleHandedOver(rect.bottom, getComputedStyle(h).paddingBottom, barBottom));
      // Overscroll only exists on a rubber-banding browser; elsewhere
      // scrollY never goes negative and this is always 1.
      const swell = y < 0 ? Math.min(1.1, 1 - y / 900) : 1;
      h.style.transform = swell === 1 ? "" : `scale(${swell})`;
    };
    const onScroll = () => {
      if (!frame) frame = requestAnimationFrame(read);
    };
    read();
    window.addEventListener("scroll", onScroll, { passive: true });
    window.addEventListener("resize", onScroll);
    return () => {
      window.removeEventListener("scroll", onScroll);
      window.removeEventListener("resize", onScroll);
      if (frame) cancelAnimationFrame(frame);
    };
  }, []);

  return (
    <>
      <Bar ref={bar} back={back} name={barTitle ?? title} edge={edge} gone={collapsed}>{barTrailing}</Bar>
      {/* Over the title row, not in it, so a date has the whole width at 320. */}
      {dated ? (
        <div className="large-title-eyebrow">{date ?? "\u00a0"}</div>
      ) : (
        eyebrow && <div className="large-title-eyebrow">{eyebrow}</div>
      )}
      {around ? (
        around(<h1 ref={heading} className="large-title">{title}</h1>)
      ) : (
        <div className="large-title-row">
          <div className="min-w-0">
            <h1 ref={heading} className="large-title">
              {title}
            </h1>
          </div>
          {trailing && <div className="large-title-trailing">{trailing}</div>}
        </div>
      )}
      {/* Outside the title row, so trailing objects still centre on the
          title's cap height rather than on this line. */}
      {subtitle !== undefined && (
        <p className="large-title-subtitle">{subtitle}</p>
      )}
    </>
  );
}

/**
 * The same way back as the bar's, for a screen whose title lives in
 * its own card (a lesson, a stored recording): the chevron and the
 * name of where it goes, never a text arrow.
 *
 * The bar's geometry exactly, so the chevron sits at one x on every screen. For one y
 * too, the row is the screen's first child and the screen starts at
 * `pt-[var(--safe-t)]`, where the bar starts. `self-start`, so in a column it is no
 * wider than its words.
 */
export function BackLink({
  href,
  label,
}: {
  href: string;
  label: string;
}) {
  return (
    <Link
      href={href}
      onClick={(e) => retrace(e, href)}
      className="screen-bar-back self-start"
    >
      <BackIcon />
      <BackWord label={label} />
    </Link>
  );
}
