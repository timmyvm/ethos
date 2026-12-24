"use client";

/**
 * His notes. What he makes of the round is the heading, and he says it over the
 * edge of the page as if it were a desk; under it is what held and what did not,
 * each with the words of theirs it is about, where to hear them, and the one thing
 * to do. Then the opening, which is a recording like any other and is in the Log.
 *
 * All of the notes are a model's read, so they say so once, with the way to say one
 * is wrong. What the opening came to is measured, and is its own page.
 */

import { useEffect, useRef, useState, type CSSProperties, type ReactNode } from "react";
import { AiReport } from "@/components/AiReport";
import { Demos } from "@/components/demos/Demos";
import { LogRow, LogRowGhost } from "@/components/log/LogRow";
import { Bubble } from "@/components/press/Bubble";
import { FlowBar, Foot } from "@/components/press/Flow";
import { Key } from "@/components/press/Key";
import { KeyRow } from "@/components/settings/Rows";
import { useTakeAudio } from "@/components/TakeAudio";
import { Went } from "@/components/result/Numbers";
import { PlayMark } from "@/components/result/PlayMark";
import type { AnalyzeResponse } from "@/app/api/analyze/route";
import { HOSTILE_TAKE_ID, type HostileVerdict } from "@/lib/hostile";
import { nextTime, noteMoment, notesOf, openingLine, sayingSize, turnPlace, type Note, type SaidTurn } from "@/lib/hostile-view";
import { curly } from "@/lib/typeset";

/** One of the recordings, as this screen still has it. */
export interface Source extends SaidTurn { url: string }
/** The opening on its way to the Log: still going, there, or it did not get there. `nowhere` is a phone with no account to put it in. */
export type Banked = { state: "going" | "nowhere" } | { state: "stored"; take: AnalyzeResponse; at: string } | { state: "lost"; again: () => void; busy: boolean };

export function Notes({ verdict, said, banked, onLeave, leaveLabel, foot }: { verdict: HostileVerdict; said: readonly Source[]; banked: Banked; onLeave: () => void; leaveLabel: string; foot: ReactNode }) {
  const head = useRef<HTMLHeadingElement>(null);
  const [talking, setTalking] = useState(false);
  useEffect(() => { head.current?.focus({ preventScroll: true }); }, []);
  const words = banked.state === "stored" ? banked.take.words : null;
  const notes = notesOf(verdict, said.map((s, i) => (i === 0 ? { ...s, words } : s)));
  const line = curly(verdict.coachLine);
  return (
    <>
      <FlowBar onClose={onLeave} label={leaveLabel} />
      <div data-notes="" className="flex min-h-0 flex-1 flex-col overflow-y-auto" style={{ padding: "min(10px, 1.2cqh) var(--gutter) 18px" }}>
        <h1 ref={head} tabIndex={-1} className="sr-only">{line}</h1>
        <div className="desk" data-size={sayingSize(line)}>
          <span className="desk-him" data-behind=".desk-top" aria-hidden="true"><Demos pose="speak" size="100%" talking={talking} /></span>
          <Bubble say={line} bare told onTalk={setTalking} style={{ font: "inherit", letterSpacing: "inherit" }} />
        </div>
        <div className="desk-top">
          <section className="rise" data-next="" style={{ margin: "8px 0 10px", "--i": 2 } as CSSProperties}>
            <p style={{ font: "700 16px/22px var(--font-lexend)", color: "var(--ink-2)" }}>Next time</p>
            <p className="text-lead" style={{ marginTop: 3, textWrap: "balance" }}>{nextTime(notes)}</p>
          </section>
          {notes.map((n, i) => <One key={n.key} note={n} source={n.where ? said[n.where.turn] : null} i={i} />)}
          <p className="num-note">AI-generated feedback. <AiReport where="Hostile Q&A, his notes" id={banked.state === "stored" ? banked.take.repId : null} /></p>
          <div style={{ marginTop: 14 }}><Opening banked={banked} /></div>
        </div>
      </div>
      <Foot>{foot}</Foot>
    </>
  );
}

/** One of them: what it is, how it went out of a hundred, the words it is about and where they are, and what to do. */
function One({ note, source, i }: { note: Note; source: Source | null; i: number }) {
  const take = useTakeAudio(source?.url, source?.seconds ?? 0);
  const m = note.where && source ? noteMoment(note.where, source.seconds) : null;
  const on = take.span !== null;
  return (
    <section className="rise" data-note={note.key} data-band={note.went.band} style={{ padding: "11px 0", "--i": i + 3 } as CSSProperties}>
      {take.element}
      <div className="num-row" style={{ padding: 0 }}>
        <div className="min-w-0 flex-1">
          <b data-row-name="">{note.name}</b>
          <p>{note.heard}</p>
        </div>
        <p className="num"><b>{note.score}</b><Went went={{ ...note.went, score: note.score }} value={String(note.score)} first={!i} /></p>
      </div>
      {m && note.where && take.playable ? (
        <p className="num-why flex items-center" style={{ gap: 10, margin: "8px 0 2px" }}>
          <Key tone="plain" size="s" className="hear" data-kind="note" data-on={on ? "" : undefined} aria-pressed={on} aria-label={m.label} onClick={() => (on ? take.pause() : take.play(m.from, m.until))}><PlayMark on={on} />{note.where.at === null ? "Hear it" : m.clock}</Key>
          <span>in {turnPlace(note.where.turn)}</span>
        </p>
      ) : null}
    </section>
  );
}

/** The opening went to the Log as it was said, two questions ago. It is a row of the Log here, and opens its own page. */
function Opening({ banked }: { banked: Banked }) {
  if (banked.state === "lost") return <KeyRow label="Your opening didn’t save" note="It’s still on this screen." action="Send it again" name="Send your opening to your Log again" busy={banked.busy} onClick={banked.again} />;
  if (banked.state !== "stored") return banked.state === "going" ? <LogRowGhost wide="w-1/2" /> : null;
  const { take, at } = banked;
  const { day, more } = openingLine(take.metrics, take.scorable);
  if (!take.repId) return null;
  return (
    <LogRow
      id={take.repId}
      href={`/rep/${take.repId}`}
      title="Your opening"
      day={day}
      more={more}
      index={take.ethosIndex}
      of={{ id: take.repId, created_at: at, lesson_id: HOSTILE_TAKE_ID, duration_s: take.metrics.durationS, fillers: take.metrics.fillers, pauses: take.metrics.pauses }}
      off={!take.scorable}
      label={`Your opening, in your Log: ${day}${more ? `, ${more}` : ""}${take.ethosIndex === null ? "" : `, Ethos ${take.ethosIndex}`}`}
    />
  );
}
