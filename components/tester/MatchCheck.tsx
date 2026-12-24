"use client";

import { useEffect, useRef, useState } from "react";
import { Choices } from "@/components/press/Choices";
import { Key } from "@/components/press/Key";
import { ErrorLine } from "@/components/ui/ErrorState";
import { Segmented } from "@/components/ui/Segmented";
import { TesterChip } from "@/components/tester/TesterChip";
import { MATCH_COPY } from "@/content/tester";
import { fetchMatch, saveMatch } from "@/lib/tester-client";
import {
  asksForNote,
  cleanNote,
  feedbackRow,
  NOTE_MAX,
  sameSave,
  type MatchAnswer,
  type ScoreSnapshot,
} from "@/lib/tester";

type Status = "idle" | "saving" | "saved" | "failed";

/**
 * The match check (migrations 0020 and 0022, docs/testers.md): a
 * tester's question about the score they were just shown, by its
 * number ("Did 665 feel right?", review D2: on the last step the score
 * is two steps back), answered as a direction. Testers only; the
 * results screen decides that (`showsMatchCheck`) and a non-tester's
 * screen never mounts this.
 *
 * It is the screen's quiet second thing, never its key: three small
 * answers side by side, one tap to answer, and the answer can change. Too low and Too high open a note, optional, saved
 * with its own secondary button or when the field is left. Every save
 * upserts the recording's row on its outbox key, so the last answer
 * wins and a retry sends exactly what is on screen; a save that has not
 * landed waits on the phone, with how it felt if that is waiting too,
 * and goes again from the next recording screen (lib/tester-client.ts).
 *
 * It asks on the last screen of the results, after the score and the numbers,
 * and again at the foot of the recording's page in the Log, where an
 * answer already given opens as it was left and the numbers it was
 * given about stay the ones stored with it.
 */
export function MatchCheck({
  clientId,
  repId,
  scores,
  className = "",
  big = false,
}: {
  clientId: string;
  repId: string | null;
  scores: ScoreSnapshot;
  className?: string;
  /** the whole of a screen, straight after the score: its question is the heading, and its answers are the app's own */
  big?: boolean;
}) {
  const [answer, setAnswer] = useState<MatchAnswer | null>(null);
  const [note, setNote] = useState("");
  const head = useRef<HTMLHeadingElement>(null);
  useEffect(() => { if (big) head.current?.focus({ preventScroll: true }); }, [big]);
  /** The note as the last save that landed carried it. */
  const [savedNote, setSavedNote] = useState<string | null>(null);
  const [status, setStatus] = useState<Status>("idle");
  /* Saves run one after another, and only the newest one's outcome is
     said: an older answer landing late never reads as the current one. */
  const queue = useRef<Promise<void>>(Promise.resolve());
  const latest = useRef(0);
  const last = useRef<{ answer: MatchAnswer; note: string } | null>(null);
  /** The numbers this answer is about: the ones on screen, or the ones
      an earlier answer about this recording was given with. */
  const shown = useRef(scores);
  /** The Index the question names: those numbers' own. */
  const [index, setIndex] = useState<number | null>(scores.index);

  /* An answer already given about this recording opens as it was left,
     unless the tester has already picked. A failed read asks afresh. */
  useEffect(() => {
    let live = true;
    fetchMatch(clientId)
      .then((given) => {
        // How it felt alone is no answer to this question.
        if (!live || !given?.answer || last.current) return;
        if (given.scores) {
          shown.current = given.scores;
          setIndex(given.scores.index ?? null);
        }
        const n = given.note ?? "";
        last.current = { answer: given.answer, note: n };
        setAnswer(given.answer);
        setNote(n);
        setSavedNote(given.note);
      })
      .catch(() => {});
    return () => {
      live = false;
    };
  }, [clientId]);

  function save(a: MatchAnswer, n: string) {
    // Leaving the note's field saved it; the Save note tap that left it
    // is the same save (T6). A failed one always goes again.
    if (status !== "failed" && sameSave(last.current, { answer: a, note: n })) return;
    const mine = ++latest.current;
    last.current = { answer: a, note: n };
    setStatus("saving");
    queue.current = queue.current.then(async () => {
      const row = feedbackRow({ clientId, repId, answer: a, note: n, scores: shown.current });
      const ok = await saveMatch(row);
      if (mine !== latest.current) return;
      setStatus(ok ? "saved" : "failed");
      if (ok) {
        setSavedNote(row.note ?? null);
      }
    });
  }

  const retry = () => {
    const l = last.current;
    if (!l) return;
    last.current = null;
    save(l.answer, l.note);
  };

  const pick = (a: MatchAnswer) => {
    setAnswer(a);
    save(a, note);
  };
  const noteOpen = asksForNote(answer);
  const noteDirty = noteOpen && cleanNote(note) !== savedNote;
  const saveNote = () => {
    if (answer && noteDirty) save(answer, note);
  };

  return (
    <section id="match" aria-labelledby="match-question" className={`text-left ${className}`}>
      {/* The question and the tester's mark (#402); `#match` is where Today's Answer opens the Log's page. */}
      {big ? (
        <>
          <TesterChip />
          <h1 id="match-question" ref={head} tabIndex={-1} className="topic" style={{ margin: "10px 0 min(28px, 3.4cqh)", outline: "none" }}>{MATCH_COPY.questionFor(index)}</h1>
          <Choices label={MATCH_COPY.questionFor(index)} options={MATCH_COPY.options.map((o) => ({ id: o.value, label: o.label }))} value={answer ? [answer] : []} onPick={(v) => pick(v as MatchAnswer)} />
        </>
      ) : (
        <>
          <div className="flex items-center justify-between gap-3">
            <h2 id="match-question" className="text-lead">{MATCH_COPY.questionFor(index)}</h2>
            <TesterChip />
          </div>
          <Segmented label={MATCH_COPY.questionFor(index)} options={MATCH_COPY.options} value={answer} onChange={(v) => pick(v as MatchAnswer)} className="mt-3" />
        </>
      )}

      {noteOpen && (
        <div className="reveal mt-4">
          <label htmlFor="match-note" className="block pb-1.5 text-caption font-bold">
            {MATCH_COPY.notePrompt}
          </label>
          <textarea
            id="match-note"
            rows={2}
            maxLength={NOTE_MAX}
            value={note}
            onChange={(e) => setNote(e.target.value)}
            onBlur={saveNote}
            /* The key says done, so it is done: the field lets go and
               leaving it saves. Shift+Enter still breaks a line. */
            onKeyDown={(e) => {
              if (e.key === "Enter" && !e.shiftKey && !e.nativeEvent.isComposing) {
                e.preventDefault();
                e.currentTarget.blur();
              }
            }}
            placeholder={MATCH_COPY.notePlaceholder}
            enterKeyHint="done"
            /* While it has focus a sticky shelf steps back into the flow
               (app/globals.css, #match-note), so a keyboard that shrinks
               the page never leaves the shelf over the field. */
            className="field block resize-none"
          />
        </div>
      )}

      {/* One line says how the last save went, beside the note's own
          button when there is a note. Its height is held from the first
          answer on, so the line changing never moves the screen. */}
      {answer !== null && (
        <div
          className="mt-2 flex min-h-11 items-center justify-between gap-3"
        >
          {status === "failed" ? (
            <ErrorLine onRetry={retry}>
              {MATCH_COPY.failed}
            </ErrorLine>
          ) : (
            <p role="status" className="text-caption text-ink-2">
              {status === "saving"
                ? MATCH_COPY.saving
                : status === "saved"
                  ? noteOpen && savedNote && !noteDirty
                    ? MATCH_COPY.noteSaved
                    : MATCH_COPY.answerSaved
                  : ""}
            </p>
          )}
          {/* The note's own save, once there is a note to save: an empty
              field needs nothing, and a dead button beside a failed line
              was one control too many. */}
          {noteOpen && (cleanNote(note) !== null || savedNote !== null) && (
            <Key tone="plain" size="s" disabled={!noteDirty} onClick={saveNote} className="shrink-0">{MATCH_COPY.saveNote}</Key>
          )}
        </div>
      )}
    </section>
  );
}
