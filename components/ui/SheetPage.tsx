"use client";

import { useCallback, useEffect, useLayoutEffect, useRef, useState, type ReactNode } from "react";
import { still } from "@/components/press/still";
import { Overlay } from "@/components/ui/Overlay";
import { SheetHead } from "@/components/ui/SheetHead";

/**
 * A sheet that can say one thing after another (your plan, then "Cancel your
 * plan?", then "Cancelled"). It is one sheet the whole time: the foot stays where it
 * is and the top edge travels to the new height, the keyboard's place stays inside
 * it, and a screen reader is told once what it now says.
 *
 * Three parts. The name and the cross stay at the top and the keys at the foot, on
 * the same line as every other screen's; what is between them scrolls if it has to,
 * and a part draws its rule only while something runs under it.
 */
export function SheetPage({
  id,
  label,
  title,
  aside,
  say,
  look,
  cross = true,
  close,
  toEnd = false,
  onClose,
  onLeave,
  felt,
  foot,
  className = "",
  coloured = false,
  children,
}: {
  /** What the sheet is saying. A new one is a new page of the same sheet. */
  id: string;
  /** What the dialog is called, whatever it says. */
  label: string;
  title: ReactNode;
  /** A few quiet words across from the name: how many. */
  aside?: ReactNode;
  /** What is read out when the sheet comes to say this. Nothing on opening: the dialog says its own name. */
  say?: string;
  look?: string;
  cross?: boolean;
  /** What the cross is called. */
  close?: string;
  /** Something came in over the keys: the end of what scrolls is kept in sight. */
  toEnd?: boolean;
  onClose: () => void;
  /** The moment it starts to go, by whatever way (Overlay.tsx). */
  onLeave?: () => void;
  /** false where a mic is open under it */
  felt?: boolean;
  foot?: ReactNode;
  className?: string;
  /** It stands on a ground of its own colour. */
  coloured?: boolean;
  children?: ReactNode;
}) {
  const box = useRef<HTMLDivElement>(null);
  const part = useRef<HTMLDivElement>(null);
  const [over, setOver] = useState(false);
  const [under, setUnder] = useState(false);
  const measure = useCallback(() => {
    const el = part.current;
    if (!el) return;
    const pad = parseFloat(getComputedStyle(el).paddingBottom) || 0;
    setOver(el.scrollTop > 1);
    setUnder(el.scrollHeight - el.scrollTop - el.clientHeight > pad + 1);
  }, []);
  useEffect(() => {
    const el = part.current;
    if (!el) return;
    measure();
    if (typeof ResizeObserver === "undefined") return;
    /* and once whatever moved as it arrived has landed (onAnimationEnd): a number that is still rolling is taller than it is */
    const watch = new ResizeObserver(measure);
    watch.observe(el);
    for (const child of Array.from(el.children)) watch.observe(child);
    return () => watch.disconnect();
  }, [measure, id]);
  useEffect(() => {
    const el = part.current;
    if (!toEnd || !el) return;
    const frame = requestAnimationFrame(() => el.scrollTo({ top: el.scrollHeight, behavior: still() ? "auto" : "smooth" }));
    return () => cancelAnimationFrame(frame);
  }, [toEnd]);

  const was = useRef<{ id: string; height: number } | null>(null);
  const [said, setSaid] = useState("");
  const [turned, setTurned] = useState(false);
  useLayoutEffect(() => {
    const el = box.current;
    if (!el) return;
    const before = was.current;
    /* drawn again while it is still growing into this page: half way is not its height, and turning back from it later would snap */
    if (before?.id === id && el.getAnimations().length) return;
    was.current = { id, height: el.offsetHeight };
    if (!before || before.id === id) return;
    setTurned(true);
    setSaid(say ?? "");
    /* the control that had the keyboard left with what it was for */
    const active = document.activeElement;
    if (!active || active === document.body) el.focus({ preventScroll: true });
    if (still() || Math.abs(before.height - el.offsetHeight) < 2) return;
    const frames = [{ height: `${before.height}px` }, { height: `${el.offsetHeight}px` }];
    let run: Animation;
    try {
      run = el.animate(frames, { duration: 400, easing: getComputedStyle(el).getPropertyValue("--move").trim() });
    } catch {
      /* an iPhone from before linear() */
      run = el.animate(frames, { duration: 400, easing: "cubic-bezier(0.23, 1, 0.32, 1)" });
    }
    /* what it says is whole while the box grows over it, and no rule is drawn for what is only not there yet (app/globals.css) */
    el.dataset.growing = "";
    const grown = () => { delete el.dataset.growing; measure(); };
    run.finished.then(grown, grown);
  });

  return (
    <Overlay label={label} onClose={onClose} onLeave={onLeave} felt={felt} className={`w-full max-w-[var(--app)] ${className}`}>
      <div ref={box} tabIndex={-1} data-look={look} data-ground={coloured ? "colour" : undefined} className="flex max-h-[calc(100dvh-max(1rem,var(--safe-t)))] flex-col overflow-hidden rounded-t-sheet outline-none!">
        <p role="status" className="sr-only">{said}</p>
        <div key={id} data-turned={turned ? "" : undefined} className="sheet-page flex min-h-0 flex-1 flex-col">
          <div data-sheet-head="" data-ruled={over ? "" : undefined} className="sheet-top">
            <SheetHead onClose={onClose} title={title} aside={aside} label={close} cross={cross} />
          </div>
          <div ref={part} onScroll={measure} onAnimationEnd={measure} data-sheet-scroll="" data-foot={foot ? "" : undefined} className="sheet-part">
            {children}
          </div>
          {foot ? <div className="shelf flex shrink-0 flex-col" data-ruled={under ? "" : undefined} style={{ gap: 8 }}>{foot}</div> : null}
        </div>
      </div>
    </Overlay>
  );
}
