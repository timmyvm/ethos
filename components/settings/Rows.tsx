"use client";

import Link from "next/link";
import { Coming } from "@/components/press/Coming";
import { useId, useState, type ReactElement, type ReactNode } from "react";
import { Key } from "@/components/press/Key";
import { Chevron, Tick } from "@/components/press/icons";
import { useSecondTap } from "@/components/press/second-tap";
import { Disclosure } from "@/components/ui/Disclosure";
import { Skeleton } from "@/components/ui/Skeleton";
import { TapTick } from "@/components/ui/TapTick";

/**
 * A list, as Ethos draws one (DESIGN.md, section 5). Rows stand straight on the
 * ground: no box, no line between two of them, no picture beside a name. Parts
 * are kept apart by space and a small head. On Settings' own pages a group of
 * them is held in one surface (`Section held`), and the rows are the same rows.
 *
 * What is at the right end of a row says what pressing it does, and there are
 * five of those and no more:
 *   LinkRow   a chevron: it takes you to another page. Flat, and it dips in
 *             colour under a finger from one edge of the phone to the other.
 *   Toggle    a switch: its knob has the lip, because a switch acts.
 *   KeyRow    a small key with the verb on it: it acts here, and says how it went.
 *   FoldRow   the same mark pointing down, and up once it is open: there is more
 *             to read, here, under it.
 *   InfoRow   nothing: it is only read.
 *
 * The name is at the left and what it holds at the right. When the two do not
 * fit on a line, what it holds goes under the name, at the left edge, whole:
 * nothing in a list is ever cut short with three dots.
 */

/** Every settings page's frame. The tab bar stays: Settings is under You. */
export const PAGE_CLASS = "px-4 pb-[var(--nav-clear)] pt-7";

/**
 * A part of the page: a small head, its rows, and at most one line of explanation under them. Two parts are 32 apart, 20 of it the head's own.
 *
 * `held` is Settings' own way of it (app/look/settings.css): the rows lie on one flat surface with the group's
 * name over it in ink, and a row under a finger dips from one side of that surface to the other. Everywhere
 * else a list stands straight on the ground.
 */
export function Section({ title, footer, children, held = false, className = held ? "held-part" : title ? "mt-3" : "mt-8", look }: { title?: string; footer?: ReactNode; children: ReactNode; held?: boolean; className?: string; /** a name for a camera */ look?: string }) {
  const id = useId();
  return (
    <section className={className} aria-labelledby={title ? id : undefined} data-look={look}>
      {title ? <h2 id={id} className={held ? "held-name" : "go-head"}>{title}</h2> : null}
      <div className={held ? "held" : undefined} data-rows="">{children}</div>
      {footer ? <div className="go-foot">{footer}</div> : null}
    </section>
  );
}

/** What a row says: its name, what it holds, and a second line under both. `value` null is not known yet, and holds its place. */
function Words({ label, value, note, why = false }: { label: ReactNode; value?: ReactNode; note?: ReactNode; /** the row is no use just now: pressed, it says no, and these words stand out for a moment */ why?: boolean }) {
  return (
    <span className="go-words">
      <span data-why={why && !note ? "" : undefined}>{label}</span>
      {value === null ? <span className="aside"><Skeleton type="" lines={[56]} /></span> : value !== undefined ? <span className="aside">{value}</span> : null}
      {note ? <small data-why={why ? "" : undefined}>{note}</small> : null}
    </span>
  );
}

/** A row that takes you to another page. `value` is what that page holds, so nobody has to open it to know. `off` is that it is no use just now, and what would change that. */
export function LinkRow({ href, label, note, value, external = false, off, look }: { href: string; label: ReactNode; note?: ReactNode; /** words, a drawn unknown (components/ui/Unknown.tsx), or null while it is read */ value?: string | null | ReactElement; /** out of the app: a mail, a site */ external?: boolean; off?: ReactNode; look?: string }) {
  const second = useSecondTap();
  if (off) return <button type="button" aria-disabled="true" data-no="" className="go-row" data-look={look}><Words label={label} note={off} why /></button>;
  const inner = <><Words label={label} value={value} note={note} /><Chevron className="flex-none" /></>;
  return external
    ? <a href={href} className="go-row" data-look={look}>{inner}</a>
    : <Link href={href} className="go-row" data-look={look} onClick={(e) => { if (second(e)) e.preventDefault(); }}>{inner}<Coming /></Link>;
}

/**
 * One preference. The whole row is the switch, so it is easy to hit, and the
 * state is announced on the thing that has the focus. `on` null has not been
 * read yet: a rail with no knob, never a guess. `busy` is three dots where the
 * switch was: it heard you, and it is asking the phone or the server.
 * `disabled` is the same switch, off and down: it cannot work here, and the page
 * says beside it what would change that.
 */
export function Toggle({ label, note, on, onChange, busy = false, disabled = false }: { label: string; note?: ReactNode; on: boolean | null; onChange: (v: boolean) => void; busy?: boolean; disabled?: boolean }) {
  const up = !!on && !disabled;
  const waits = busy || on === null;
  return (
    <button type="button" role="switch" aria-checked={up} aria-busy={waits || undefined} aria-disabled={disabled || undefined} data-no={disabled ? "" : undefined} onClick={() => { if (!waits && !disabled) onChange(!on); }} className="go-row">
      <Words label={label} note={note} why={disabled} />
      {busy ? <span aria-hidden="true" className="dots go-dots"><i /><i /><i /></span> : <span aria-hidden="true" className="switch" data-on={up ? "" : undefined} data-unread={on === null ? "" : undefined} />}
      {waits || disabled ? null : <TapTick moment="toggle" />}
    </button>
  );
}

/** A fact, not a control. */
export function InfoRow({ label, value, note }: { label: ReactNode; value?: ReactNode; note?: ReactNode }) {
  return <div className="go-row"><Words label={label} value={value} note={note} /></div>;
}

/**
 * A row with something to press in it. The key has the verb; `name` is the whole
 * sentence for somebody who hears it on its own ("Download your data"). While it
 * works it is down with three dots. What came of it is said in the row's second line
 * (`note`), where the eye already is; what went wrong (`wrong`) is said there in red,
 * and the key says "Try again", so a sentence that ends by saying it too leaves that to
 * the key. Where it worked the key turns over to `done` for a moment, down, and back. It is
 * as wide from the start as the widest thing it will ever say (`or`), so nothing beside it
 * moves.
 */
export function KeyRow({ label, note, value, action, or, name, onClick, busy = false, disabled = false, said = false, wrong, done }: {
  label: ReactNode;
  note?: ReactNode;
  value?: ReactNode;
  action: string;
  /** what else the key may come to say */
  or?: string;
  name?: string;
  onClick: () => void;
  busy?: boolean;
  disabled?: boolean;
  /** the second line changes as it goes: a screen reader is told */
  said?: boolean;
  /** it did not work, and why */
  wrong?: string | null;
  /** it worked a moment ago, and this is what the key says of it: "Saved" */
  done?: string | null;
}) {
  return (
    <div className="go-row">
      <Words label={label} value={value} note={wrong ? <span role="alert" className="text-bad-ink">{wrong.replace(/\s+Try again\.$/, "")}</span> : note ? (said ? <span role="status">{note}</span> : note) : undefined} />
      <Key tone="plain" size="s" or={or ?? (wrong === undefined ? undefined : AGAIN)} busy={busy} disabled={disabled || !!done} wants={done ?? undefined} data-did={done ? "" : undefined} aria-label={done ? done : wrong ? `${name ?? action}, try again` : name} onClick={onClick} className="flex-none">{wrong ? AGAIN : action}</Key>
    </div>
  );
}
const AGAIN = "Try again";

/** Rows that are on their way: a line where the name will be, and one where its note will be, each as tall as the words. */
export function RowBones({ n = 1, note = false }: { n?: number; note?: boolean }) {
  return (
    <div aria-busy="true">
      {Array.from({ length: n }, (_, i) => (
        <div key={i} className="go-row" aria-hidden="true">
          <span className="go-words">
            <span className="go-bone"><Skeleton className={i % 2 ? "h-3.5 w-28" : "h-3.5 w-36"} /></span>
            {note ? <small className="go-bone"><Skeleton className="h-3 w-52" /></small> : null}
          </span>
        </div>
      ))}
    </div>
  );
}

/**
 * A row that opens under itself, and shuts again: a question and its answer, or one
 * plain line (`says`) that is in view all along and the rest of it inside. Flat,
 * because nothing happens: there is only more to read. Its mark points down, where
 * that will be, and up once it is there. Shut, what is in it is on the page and out
 * of reach (`inert`).
 */
export function FoldRow({ label, says, children }: { label: string; says?: ReactNode; children: ReactNode }) {
  const [open, setOpen] = useState(false);
  const id = useId();
  return (
    <div>
      <button type="button" aria-expanded={open} aria-controls={id} onClick={() => setOpen((o) => !o)} className="go-row">
        <span className="go-words"><span>{label}</span>{says ? <span className="go-says">{says}</span> : null}</span>
        <Disclosure open={open} />
      </button>
      <div id={id} className="folds" data-open={open ? "" : undefined} inert={!open}><div><div className="pb-3 text-body text-pretty text-ink-2">{children}</div></div></div>
    </div>
  );
}

/**
 * A row that does something and has no key of its own, for a list where every row
 * is one press (leaving, on their account). Nothing stands at its right end, so
 * nobody takes it for a way to another page; while it works there are three dots
 * there. Red words are for the one that takes something away, and one that cannot
 * be undone is a `RedRow` (components/ui/Confirm.tsx).
 */
export function ActionRow({ label, onClick, disabled = false, busy = false, tone = "ink", trailing, asks = false }: { label: ReactNode; onClick: () => void; disabled?: boolean; busy?: boolean; tone?: "ink" | "destructive"; trailing?: ReactNode; /** it opens a question first */ asks?: boolean }) {
  const second = useSecondTap();
  return (
    <button type="button" onClick={(e) => { if (!disabled && !busy && !second(e)) onClick(); }} aria-disabled={disabled || undefined} data-no={disabled ? "" : undefined} aria-busy={busy || undefined} aria-haspopup={asks ? "dialog" : undefined} data-danger={tone === "destructive" ? "" : undefined} className="go-row">
      <Words label={label} why={disabled} />
      {busy ? <span aria-hidden="true" className="dots"><i /><i /><i /></span> : trailing}
    </button>
  );
}

/** The one that is chosen, in a list where only one is. */
export const CheckMark = () => <span aria-hidden="true" className="flex-none"><Tick size={17} /></span>;
