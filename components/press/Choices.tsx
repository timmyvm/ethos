"use client";

import type { CSSProperties, ReactNode } from "react";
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
  /** not now: it is down, and grey */
  off?: boolean;
}

/** Answers. One of many is a radio group (one stop for Tab, arrows inside it), some of many are checkboxes; both are the same key. */
export function Choices({ options, value, onPick, multi = false, big = false, label }: { options: Option[]; value: string[]; onPick: (id: string) => void; multi?: boolean; big?: boolean; label: string }) {
  const { getItemProps } = useRovingRadio({ values: options.map((o) => o.id), value: value[0] ?? null, onChange: onPick });
  return (
    <div role={multi ? "group" : "radiogroup"} aria-label={label} className="choices flex flex-col" data-many={options.length > 3 && !big ? "" : undefined} style={{ rowGap: big ? 22 : options.length > 6 ? "min(10px, 1.1cqh)" : "min(12px, 1.6cqh)" }}>
      {options.map((o, i) => (
        <button key={o.id} type="button" role={multi ? "checkbox" : "radio"} aria-checked={value.includes(o.id)} aria-disabled={o.off || undefined} {...(multi ? null : getItemProps(i))} data-look={o.look} className="choice rise" data-big={big ? "" : undefined} style={{ "--i": i } as CSSProperties} onClick={() => { if (!o.off) onPick(o.id); }}>
          {o.art ? <span className="art" aria-hidden="true">{o.art}</span> : null}
          <span className={o.his ? "min-w-0 flex-1" : "min-w-0"}>
            {/* what he says is on the line it is about, and the second line has the whole row */}
            {o.his ? <span className="flex items-baseline justify-between gap-3"><span>{o.label}</span><span className="aside" data-his="">my pick</span></span> : o.label}
            {o.note ? <small>{o.note}</small> : null}
          </span>
          {o.aside && !o.his ? <span className="aside">{o.aside}</span> : null}
          {multi ? <span className="box" aria-hidden="true"><Tick /></span> : null}
        </button>
      ))}
    </div>
  );
}
