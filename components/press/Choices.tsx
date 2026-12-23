"use client";

import type { CSSProperties, ReactNode } from "react";
import { Demos } from "@/components/demos/Demos";
import { useRovingRadio } from "@/lib/use-roving-radio";
import { Tick } from "./icons";

export interface Option {
  id: string;
  label: string;
  /** a word at the right end: "Regular" */
  aside?: string;
  /** a second line under the label */
  note?: string;
  art?: ReactNode;
  /** the one he would choose: he looks over the top of it and says so */
  his?: boolean;
}

/** Answers. One of many is a radio group (one stop for Tab, arrows inside it), some of many are checkboxes; both are the same key. */
export function Choices({ options, value, onPick, multi = false, big = false, label }: { options: Option[]; value: string[]; onPick: (id: string) => void; multi?: boolean; big?: boolean; label: string }) {
  const { getItemProps } = useRovingRadio({ values: options.map((o) => o.id), value: value[0] ?? null, onChange: onPick });
  return (
    <div role={multi ? "group" : "radiogroup"} aria-label={label} className="flex flex-col" style={{ gap: big ? 22 : "min(12px, 1.6cqh)" }}>
      {options.map((o, i) => (
        <button key={o.id} type="button" role={multi ? "checkbox" : "radio"} aria-checked={value.includes(o.id)} {...(multi ? null : getItemProps(o.id, i))} className="choice rise" data-big={big ? "" : undefined} style={{ "--i": i } as CSSProperties} onClick={() => onPick(o.id)}>
          {o.his ? <span className="peek" aria-hidden="true"><Demos size={38} idle={false} /></span> : null}
          {o.art ? <span className="art" aria-hidden="true">{o.art}</span> : null}
          <span className="min-w-0">
            {o.label}
            {o.note ? <small>{o.note}</small> : null}
          </span>
          {o.aside || o.his ? <span className="aside" data-his={o.his ? "" : undefined}>{o.his ? "my pick" : o.aside}</span> : null}
          {multi ? <span className="box" aria-hidden="true"><Tick /></span> : null}
        </button>
      ))}
    </div>
  );
}
