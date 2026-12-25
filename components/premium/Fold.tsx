"use client";

import { useEffect, useId, useRef, useState, type ReactNode } from "react";
import { still } from "@/components/press/still";
import { Disclosure } from "@/components/ui/Disclosure";

/** Something more to read that opens where it is, on any of these sheets: a question and its answer. */
export function Fold({ label, look, children }: { label: string; look?: string; children: ReactNode }) {
  const [open, setOpen] = useState(false);
  const id = useId();
  /* what was asked for is seen whole: one that opens low down comes up from behind the foot */
  const box = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (open) box.current?.scrollIntoView({ block: "nearest", behavior: still() ? "auto" : "smooth" });
  }, [open]);
  return (
    <div ref={box} data-look={look}>
      <button type="button" aria-expanded={open} aria-controls={id} onClick={() => setOpen((o) => !o)} className="go-row">
        <span className="min-w-0 flex-1">{label}</span>
        <Disclosure open={open} />
      </button>
      {open ? <div id={id} className="rise">{children}</div> : null}
    </div>
  );
}
