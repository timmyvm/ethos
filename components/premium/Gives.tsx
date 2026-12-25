"use client";

import { useEffect, useId, useRef, useState, type ReactNode } from "react";
import { art } from "@/components/press/art";
import { still } from "@/components/press/still";
import { Disclosure } from "@/components/ui/Disclosure";
import type { Give, GiveId } from "@/lib/paywall-gives";

/** Each thing Premium gives has the picture it has everywhere else in the app. */
export const GIVE_ART: Record<GiveId, ReactNode> = {
  scored: art.paddle,
  video: art.camera,
  log: art.sleeve,
  skills: art.four,
  boss: art.boss,
  games: art.brief,
};

/** What Premium gives, three of them, big, each with its line (lib/paywall-gives.ts). */
export function Gives({ rows }: { rows: readonly Give[] }) {
  return (
    <ul data-look="paywall-benefits" className="gives">
      {rows.map((r) => (
        <li key={r.id} data-give={r.id}>
          <span className="art" aria-hidden="true">{GIVE_ART[r.id]}</span>
          <span className="min-w-0">
            <b>{r.name}</b> <small>{r.more}</small>
          </span>
        </li>
      ))}
    </ul>
  );
}

/** Something more to read that opens where it is, on any of these sheets: a question and its answer, and the rest of what Premium gives. */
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

const COUNT = ["", "one", "two", "three"];
/** The others, under one row that folds. */
export const MoreGives = ({ rows }: { rows: readonly Give[] }) => (rows.length ? <Fold label={`And ${COUNT[rows.length] ?? rows.length} more`} look="paywall-more"><div className="pt-1 pb-3"><Gives rows={rows} /></div></Fold> : null);
