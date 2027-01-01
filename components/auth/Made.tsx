"use client";

import { useCallback, useEffect, useMemo, useRef, useState, type CSSProperties, type ReactNode } from "react";
import { FullRecord } from "@/components/auth/FullRecord";
import type { Theirs } from "@/components/auth/theirs";
import { Unread } from "@/components/press/Pitch";
import { Wordmark } from "@/components/press/Wordmark";
import { CUT } from "@/lib/groove";
import { bars, type Groove } from "@/lib/record";

/**
 * The booth every page about an account has, in all the room between its words and its keys
 * (components/auth/AuthPage.tsx draws it, and never takes it away): the record of what they have
 * said, with the booth's rings round it. It is a picture of a record, so it is never orange. Where
 * somebody has made something here it is that recording, signed, with its number on the label
 * (`theirs`). For anybody else it is a full record (components/auth/FullRecord.tsx): the page's
 * line says whose recordings they are, and no number is made up. `reading`: who this is, is not
 * known yet, so the record there is dots, as whatever is on its way is.
 *
 * Where something happened (a letter went, a link was read, a company answered) somebody comes in
 * front of it, `him`, standing on the page's key with his feet over the booth's foot:
 *
 *   held     it went well: he is holding their record up
 *   beside   it did not, or there is a letter to open first, and they have made something here: it
 *            makes room for him and is there behind him, whole and safe, with all of its label in
 *            sight, because whether that is safe is the only question they have
 *   front    and for anybody else he is in the middle, with a record behind his head in the booth's
 *            own steps, as he has on the landing: nobody has read it here, so its grooves are dots
 */
export function RecordBooth({ theirs = null, reading = false, him, held = false }: { theirs?: Theirs | null; reading?: boolean; him?: ReactNode; held?: boolean }) {
  const stands = !him ? undefined : held ? "held" : theirs ? "beside" : "front";
  const kind = reading ? null : stands ?? "rest";
  /* The same booth goes on from page to page. A record that lay in the last one is simply there in this one, or goes from where it lay to beside him, or up over his head; and where there is only him now it goes as he comes. It comes up into the booth only where there was none. */
  const [was] = useState(() => lastIn);
  useEffect(() => { lastIn = kind; }, [kind]);
  const record = theirs ? <Signed theirs={theirs} /> : <span className="signed" aria-hidden="true"><span className="signed-record rise" data-full=""><FullRecord /><span className="signed-label"><Wordmark size="6.8cqw" color="var(--paper-ink)" /><i /></span></span></span>;
  return (
    <>
      <span className="auth-booth booth" data-dark="" data-him={stands} data-was={was ?? undefined}>
        <span className="booth-rings" aria-hidden="true" />
        {stands === "front" && was === "rest" ? <span className="booth-goes" aria-hidden="true">{record}</span> : null}
        {stands === "front" || (reading && !stands) ? <Unread /> : stands === "held" ? null : record}
      </span>
      {/* in a room of ink he has the colours he has in the dark, and so has what he holds up */}
      {him ? <span className="booth-him" data-dark="" data-him={stands}>{held ? <span className="held-up">{record}{him}</span> : him}</span> : null}
    </>
  );
}
/** What the last of these booths had in it: their record at rest, held up, beside him, or him alone. */
let lastIn: string | null = null;

/**
 * The record, signed: their number, and who it is by. A picture, because the name was written
 * on the last screen and this one has other things to ask. It is as big as its booth has room for.
 */
function Signed({ theirs: { groove, score, name } }: { theirs: Theirs }) {
  const label = [score === null ? "Your first recording" : `Your first recording, ${score}`, name ? `by ${name}` : ""].filter(Boolean).join(", ");
  const record = useScaled();
  return (
    <span className="signed" role="img" aria-label={label}>
      <span ref={record} className="signed-record rise">
        <SignedFace groove={groove} />
        <span className="signed-label" aria-hidden="true">
          <span className="signed-words">
            {score === null ? null : <b>{score}</b>}
            {name ? <By name={name} /> : null}
          </span>
        </span>
      </span>
    </span>
  );
}

/** Across, as it is drawn: 361 is all of a phone but its margins, and its label is 188 of that. */
const DRAWN = 361;

/** What is on a record's label is laid out for one 361 across, and this says how much of that the record is (`--s`, app/globals.css). So one drawing does for every size, and nothing to be typed in is ever under 16, where an iPhone zooms the whole page in. */
export function useScaled(): (el: HTMLElement | null) => void {
  const watch = useRef<ResizeObserver | null>(null);
  return useCallback((el: HTMLElement | null) => {
    watch.current?.disconnect();
    watch.current = null;
    if (!el) return;
    const look = () => { if (el.offsetWidth) el.style.setProperty("--s", String(Math.round((el.offsetWidth / DRAWN) * 1000) / 1000)); };
    look();
    watch.current = new ResizeObserver(look);
    watch.current.observe(el);
  }, []);
}

/**
 * How "by" and the name are set. On one line, at 27, 23 or 20, the biggest at which all of it
 * stands on the label: a step and not a slope, so a name does not shrink a little at every
 * letter. A whole name is often longer than that, and then it is on two lines, as it is on a
 * record that has been printed, broken where the longer of the two is shortest. One word that
 * is too long for either is on one line of 17.
 *
 * Counted and not measured, so it is right in the first frame, before the font is in: a wide
 * letter is an m, a narrow one an i.
 */
const WIDE = /[mwMWQOGD@%]/, THIN = /[iljtfrI1.,'’ ]/;
const ems = (words: string): number => [...words].reduce((sum, c) => sum + (WIDE.test(c) ? 0.92 : THIN.test(c) ? 0.36 : /[A-Z]/.test(c) ? 0.74 : 0.6), 0);
/** Where one line stands there is this much of the label from rim to rim, */
const ACROSS = 146;
/** and the second of two is lower, where it is narrower. */
const LOWER = 1.18;
export function bySet(name: string): { px: number; lines: readonly string[] } {
  const all = `by ${name}`, one = ems(all);
  const whole = [27, 23, 20].find((px) => one * px <= ACROSS);
  if (whole) return { px: whole, lines: [all] };
  const words = name.split(" ").filter(Boolean);
  const [best] = words.slice(1).map((_, i) => {
    const lines = [`by ${words.slice(0, i + 1).join(" ")}`, words.slice(i + 1).join(" ")];
    return { lines, widest: Math.max(ems(lines[0]), ems(lines[1]) * LOWER) };
  }).sort((a, b) => a.widest - b.widest);
  return best ? { px: [23, 20, 17].find((px) => best.widest * px <= ACROSS) ?? 14, lines: best.lines } : { px: 17, lines: [all] };
}

/** Where a pen that is so many letters into the name stands in the lines it is set in: which of them, and how far along it. */
export function penAt(name: string, pen: number, lines: readonly string[]): readonly [line: number, at: number] {
  const before = name.slice(0, pen), spaced = /\s$/.test(before);
  let left = before.replace(/\s/g, "").length;
  for (let n = 0; n < lines.length; n++) {
    for (let i = n ? 0 : "by ".length; i <= lines[n].length; i++) {
      /* after a space it is with the word that comes, and not with the one before it */
      if (left === 0 && !(spaced && (lines[n][i] === " " || (i === lines[n].length && n < lines.length - 1)))) return [n, i];
      if (i < lines[n].length && lines[n][i] !== " ") left--;
    }
  }
  return [lines.length - 1, lines[lines.length - 1].length];
}

/** It, as it is printed; and while it is being written, a pen after so many letters of the name. */
export function By({ name, pen = null }: { name: string; pen?: number | null }) {
  const { px, lines } = bySet(name);
  const at = pen === null ? null : penAt(name, pen, lines);
  return <span className="signed-by" data-lines={lines.length} data-writing={at ? "" : undefined} style={{ "--by": px } as CSSProperties}>{lines.map((line, n) => <span key={n}>{at?.[0] === n ? <>{line.slice(0, at[1])}<i />{line.slice(at[1])}</> : line}</span>)}</span>;
}

/** What is on the vinyl is the vinyl's: it is one colour in either theme, so the marks on it are too, wherever it is drawn. */
const VINYL = "#141211", THREAD = "#3e3b39", REST = "#77716c";

/** The record with nothing on its label: its one groove, their first recording, close up. It is in the colour of the skill that recording was for, a dot wherever they kept quiet, and white at each um (DESIGN.md, section 6). */
export function SignedFace({ groove, rise = false }: { groove: Groove | null; /** the groove is cut as the page opens */ rise?: boolean }) {
  const cut = useMemo(() => (groove ? bars(groove, 152, 62, -90) : null), [groove]);
  return (
    <svg viewBox="0 0 400 400" width="100%" height="100%" aria-hidden="true" fill="none" strokeLinecap="round">
      <circle cx="200" cy="200" r="199" fill={VINYL} />
      {[187, 152, 117].map((r) => <circle key={r} cx="200" cy="200" r={r} stroke={THREAD} strokeWidth="1.1" />)}
      {cut && groove ? <g className={`face-cut ${rise ? "rise" : ""}`} style={{ transformOrigin: "200px 200px", ...(rise ? { "--i": 2 } : null) } as CSSProperties}><path d={cut.quiet} stroke={REST} strokeWidth="2.4" /><path d={cut.talk} stroke={CUT[groove.hue]} strokeWidth="3" /><path d={cut.ums} stroke="#fff" strokeWidth="3.6" /></g> : null}
    </svg>
  );
}
