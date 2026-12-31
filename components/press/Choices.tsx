"use client";

import { useLayoutEffect, useRef, type CSSProperties, type ReactNode } from "react";
import { useRovingRadio } from "@/lib/use-roving-radio";
import { Tick } from "./icons";

export interface Option {
  id: string;
  label: string;
  /** what stands at the right end: a word ("Regular"), or a price */
  aside?: ReactNode;
  /** a second line under the label */
  note?: ReactNode;
  /** the name a camera or a gate finds it by */
  look?: string;
  art?: ReactNode;
  /** the one he would choose, and he says so */
  his?: boolean;
  /** not now: it is down, and grey. Pressed, it says no, and its second line (`note`) says why, or its own words do */
  off?: boolean;
  /** 32 of nothing before it: it is not one of the ones over it (Under 16) */
  apart?: boolean;
}

/**
 * Answers. One of many is a radio group (one stop for Tab, arrows inside it), some of many are checkboxes; both are the same key.
 *
 * `fill`: they share all the room there is, from the words over them to 32 over the key, all as
 * tall as each other: 58 at the least and 104 at the most, or taller than that where 104 would
 * leave more than 96 of nothing over the key (three answers on a tall phone). Where there is
 * less room than they need the pictures give way first, then the space between them, then the
 * words by one size; only then does the page scroll. What they stand in is a column with a
 * height of its own (`FlowBody` and a walk's `body` both are):
 *
 *   <FlowBody><h1 className="head">…</h1><Choices fill label="…" options={…} value={…} onPick={…} /></FlowBody>
 *   <Foot><Key wants="Pick one" disabled={!picked} onClick={next}>Continue</Key></Foot>
 */
export function Choices({ options, value, onPick, multi = false, big = false, fill = false, label }: { options: Option[]; value: string[]; onPick: (id: string) => void; multi?: boolean; big?: boolean; /** they hold all the room there is */ fill?: boolean; label: string }) {
  const { getItemProps } = useRovingRadio({ values: options.map((o) => o.id), value: value[0] ?? null, onChange: onPick });
  const room = useRef<HTMLDivElement>(null);
  /* How tall they are and how big their words is all the stylesheet's (`.choices-room`), so it is right in the page the server sends. What it cannot know is words that turn onto a line more than there is room for: then they are not the bigger ones, and where that is not enough the room is as tall as they are, and the page scrolls to the last of them. */
  useLayoutEffect(() => {
    const el = room.current;
    const list = el?.firstElementChild as HTMLElement | null | undefined;
    if (!el || !list) return;
    /* where they lie, and not where they are seen: they are still rising to it as they come */
    const tall = () => { const [first, last] = [list.firstElementChild, list.lastElementChild] as HTMLElement[]; return first && last ? last.offsetTop + last.offsetHeight - first.offsetTop : 0; };
    const fit = () => {
      const over = () => tall() > el.clientHeight + 1;
      el.style.minHeight = "";
      el.style.removeProperty("--roomy");
      if (over()) el.style.setProperty("--roomy", "0");
      if (over()) el.style.minHeight = `${tall()}px`;
    };
    fit();
    const watch = new ResizeObserver(fit);
    watch.observe(el);
    void document.fonts?.ready.then(fit);
    return () => watch.disconnect();
  }, [fill, options.length]);
  const list = (
    <div role={multi ? "group" : "radiogroup"} aria-label={label} className="choices flex flex-col" data-many={options.length > 3 && !big ? "" : undefined} data-fill={fill ? "" : undefined} style={fill ? undefined : { rowGap: big ? 22 : options.length > 6 ? "min(10px, 1.1cqh)" : "min(12px, 1.6cqh)" }}>
      {options.map((o, i) => (
        <button key={o.id} type="button" role={multi ? "checkbox" : "radio"} aria-checked={value.includes(o.id)} aria-disabled={o.off || undefined} data-no={o.off ? "" : undefined} data-why={o.off && !o.note ? "" : undefined} {...(multi ? null : getItemProps(i))} data-look={o.look} className="choice rise" data-big={big && !fill ? "" : undefined} data-apart={o.apart ? "" : undefined} style={{ "--i": i } as CSSProperties} onClick={() => { if (!o.off) onPick(o.id); }}>
          {o.art ? <span className="art" aria-hidden="true">{o.art}</span> : null}
          <span className={o.his ? "min-w-0 flex-1" : "min-w-0"}>
            {/* what he says is on the line it is about, and the second line has the whole row. Beside a picture there is no room for both, and it is under it. */}
            {o.his && !o.art ? <span className="flex items-baseline justify-between gap-3"><span>{o.label}</span><span className="aside" data-his="">my pick</span></span> : o.label}
            {o.his && o.art ? <span className="aside block" data-his="">my pick</span> : null}
            {o.note ? <small data-why={o.off ? "" : undefined}>{o.note}</small> : null}
          </span>
          {o.aside && !o.his ? <span className="aside">{o.aside}</span> : null}
          {multi ? <span className="box" aria-hidden="true"><Tick /></span> : null}
        </button>
      ))}
    </div>
  );
  return fill ? <div ref={room} className="choices-room" style={{ "--n": options.length, "--apart": options.filter((o) => o.apart).length } as CSSProperties}>{list}</div> : list;
}
