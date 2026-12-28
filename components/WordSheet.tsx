"use client";

/**
 * A word with a better one to hand (#411): the word, large, their own sentence with it in it and a
 * key to hear it again, and under that the same sentence with each better word where theirs was. So
 * it is not a list of words but them, said better, and whether it fits is something they can see.
 * Each has a key that keeps it in Say it better.
 *
 * Where the better one takes the place of more than the word ("switch things up"), all of what goes
 * is set apart in their sentence, and that is what is kept.
 *
 * It is only opened once the answer is here (components/result/Words.tsx): the server has read the
 * word in its sentence by then (#428), so nothing here waits, or tells anybody to keep a word they
 * were invited to change. Where nobody could say, it has their sentence, and a line that says so and
 * tries again.
 */

import { useEffect, useMemo, useState, type CSSProperties } from "react";
import Link from "next/link";
import { AiReport } from "@/components/AiReport";
import { Key } from "@/components/press/Key";
import { CloseIcon, Tick } from "@/components/press/icons";
import { HearIt, useTakeSound } from "@/components/press/Player";
import type { TakeAudio } from "@/components/TakeAudio";
import { ErrorLine } from "@/components/ui/ErrorState";
import { Overlay, useOverlayClose } from "@/components/ui/Overlay";
import { haptic } from "@/lib/haptics";
import { inPlaceOf } from "@/lib/result-words";
import { knownSaved, noteRemoved, noteSaved, removeSavedWord, saveWord } from "@/lib/saved-words";
import type { TranscriptUnit } from "@/lib/transcript-words";
import { curly } from "@/lib/typeset";
import type { WordAnswer } from "@/lib/words";

/** A swap's save: the row's id once it landed, or on its way either way. */
type Saved = { id: string | null; busy: boolean };

interface SheetProps {
  unit: TranscriptUnit;
  /** what is better, and what of theirs it takes the place of; or why there is nothing to show */
  answer: WordAnswer | string;
  /** asks for it again */
  onRetry?: () => unknown;
  /** the recording, and the part of it that is this word; absent where nothing can play it */
  take?: TakeAudio | null;
  part?: { from: number; until: number } | null;
  repId: string | null;
  /** its row to Say it better goes there; in the middle of a result it only says where the word went */
  doorToWords: boolean;
  onClose: () => void;
}

export const WordSheet = (p: SheetProps) => <Overlay label={p.unit.display} onClose={p.onClose} className="w-full max-w-[var(--app)]"><Body {...p} /></Overlay>;

/** Hears the word again. It is sounding already as the sheet comes up: the press that opened it started it. */
function Again({ take, part, word }: { take: TakeAudio; part: { from: number; until: number }; word: string }) {
  const sound = useTakeSound(take, part.until - part.from, part);
  const on = sound.on || (!!take.span && Math.abs(take.span.from - part.from) < 0.02);
  return <HearIt sound={on ? { ...sound, on, stop: take.pause } : sound} label={`Hear “${word}” again`} />;
}

function Body({ unit, answer, take = null, part = null, repId, doorToWords, onRetry, onClose }: SheetProps) {
  const close = useOverlayClose(onClose);
  const missed = typeof answer === "string" ? answer : null;
  const { replaces, alternatives } = typeof answer === "string" ? { replaces: unit.text, alternatives: [] } : answer;
  const [saved, setSaved] = useState<Record<string, Saved>>({});
  /** What the line under the list says: nothing yet, a save landed, or one failed. */
  const [door, setDoor] = useState<"idle" | "saved" | "failed">("idle");
  const [said, setSaid] = useState("");

  // The ones already saved for what this replaces, marked as saved.
  useEffect(() => {
    let live = true;
    const word = replaces.trim().toLowerCase();
    void knownSaved().then((known) => {
      if (!live || !known) return;
      setSaved((now) => {
        const next = { ...now };
        for (const [key, id] of known) {
          const [w, instead] = key.split("|");
          if (w === word && !next[instead]) next[instead] = { id, busy: false };
        }
        return next;
      });
    });
    return () => { live = false; };
  }, [replaces]);

  const toggle = async (instead: string) => {
    const key = instead.toLowerCase();
    const was = saved[key];
    if (was?.busy) return;
    if (was) {
      // Off the list, at once; back if the removal fails.
      setSaved(({ [key]: _gone, ...rest }) => rest);
      setSaid(`${instead} removed from Say it better`);
      noteRemoved(replaces, instead);
      if (!was.id) return;
      try {
        await removeSavedWord(was.id);
      } catch {
        setSaved((now) => ({ ...now, [key]: was }));
        setDoor("failed");
        setSaid("That didn’t save.");
      }
      return;
    }
    setSaved((now) => ({ ...now, [key]: { id: null, busy: true } }));
    setDoor("saved");
    setSaid(`${instead} saved to Say it better`);
    try {
      const row = await saveWord({ word: replaces, instead, sentence: unit.sentence, repId });
      noteSaved(row);
      setSaved((now) => (now[key] ? { ...now, [key]: { id: row.id, busy: false } } : now));
      /* Kept: felt as done. The press itself was the key's. */
      haptic("saved");
    } catch {
      setSaved(({ [key]: _gone, ...rest }) => rest);
      setDoor("failed");
      setSaid("That didn’t save.");
      haptic("error");
    }
  };

  const kind = unit.mark === "vague" ? "Could mean anything" : unit.mark === "repeat" ? `You said it ${unit.times} times` : null;
  const theirs = useMemo(() => around(unit, replaces), [unit, replaces]);
  return (
    <div className="word-sheet overflow-y-auto overscroll-contain" style={{ maxHeight: "calc(100dvh - 12px)", padding: "8px var(--gutter) max(24px, calc(var(--safe-b) + 14px))" }}>
      <div aria-hidden="true" className="grab" />
      <div className="flex items-start justify-between" style={{ gap: 12, marginTop: 12 }}>
        <h2 className="topic min-w-0 break-words" data-word-mark={unit.mark ?? undefined}>{curly(unit.display)}</h2>
        <button type="button" onClick={close} data-look="sheet-done" aria-label="Close" className="ico" style={{ flex: "none", marginRight: -12, marginTop: -3 }}><CloseIcon /></button>
      </div>
      {kind ? <p className="tip" style={{ fontSize: 15, lineHeight: "21px" }}>{kind}</p> : null}
      {theirs || (take && part) ? (
        <div className="word-line" data-theirs="">
          {theirs ? <p>{curly(theirs.before)}<b>{curly(theirs.word)}</b>{curly(theirs.after)}</p> : null}
          {take && part ? <Again take={take} part={part} word={curly(unit.display)} /> : null}
        </div>
      ) : null}
      {missed ? <ErrorLine className="mt-5 mb-2" onRetry={onRetry ?? close}>{missed}</ErrorLine> : <>
      <h3 className="text-lead" style={{ marginTop: 20 }}>Say it like this</h3>
      <ul>
        {alternatives.map((alt, i) => {
          const s = saved[alt.toLowerCase()], put = theirs ? inPlaceOf(theirs.before, theirs.word, alt) : null;
          return (
            <li key={alt} className="word-line rise" style={{ "--i": i } as CSSProperties}>
              <p>{put ? <>{curly(put.before)}<b>{curly(put.word)}</b>{curly(theirs!.after)}</> : <b>{curly(alt)}</b>}</p>
              <Key size="s" tone="plain" or="Saved" aria-pressed={!!s} aria-label={s ? `Saved: ${alt} instead of ${replaces}` : `Save ${alt} instead of ${replaces}`} style={{ "--on": s ? "var(--good-ink)" : undefined } as CSSProperties} onClick={() => void toggle(alt)}>{s ? <span className="flex items-center" style={{ gap: 6 }}><Tick size={13} />Saved</span> : "Save"}</Key>
            </li>
          );
        })}
      </ul>
      {/* After a save it says where the word went, and a save that failed says so here. */}
      {door === "failed" ? <p role="alert" className="tip" style={{ marginTop: 8, fontSize: 15, lineHeight: "25px", color: "var(--bad-ink)" }}>That didn’t save. Press Save to try again.</p>
        : !doorToWords ? <p className="tip" style={{ marginTop: 8, minHeight: 25, fontSize: 15, lineHeight: "25px" }}>{door === "saved" ? "It’s in Say it better, on You." : ""}</p>
          : <p style={{ marginTop: 8, lineHeight: "25px" }}><Link className="text-link" href={repId ? `/say?from=${encodeURIComponent(`/rep/${repId}`)}` : "/say"}>{door === "saved" ? "See it in Say it better" : "Open Say it better"}</Link></p>}
      <p className="take-whose" style={{ marginTop: 6 }}>AI-generated feedback. <AiReport where="A better word" id={repId} /></p>
      </>}
      <p role="status" className="sr-only">{said}</p>
    </div>
  );
}

/** Characters of the sentence kept either side of the word, so a long one still shows it. */
const CONTEXT = 70;

/**
 * Where `phrase` stands in the sentence over the pressed word, by the word's own
 * place: whole words, any case, any run of spaces between them. Null when it is
 * not there.
 */
function phraseAt(unit: TranscriptUnit, phrase: string): { from: number; to: number } | null {
  const words = phrase.trim().split(/\s+/).filter(Boolean).map((w) => w.replace(/[.*+?^${}()|[\]\\]/g, "\\$&").replace(/['’]/g, "['’]"));
  if (words.length === 0) return null;
  // No lookbehind: older iPhones' Safari cannot compile one.
  const re = new RegExp(words.join("\\s+"), "giu");
  const inWord = (c: string | undefined) => !!c && /[\p{L}\p{N}'’]/u.test(c);
  const s = unit.sentence;
  const wordEnd = unit.inSentence + unit.text.length;
  for (const m of s.matchAll(re)) {
    const from = m.index ?? 0;
    const to = from + m[0].length;
    if (inWord(s[from - 1]) || inWord(s[to])) continue;
    if (from <= unit.inSentence && to >= wordEnd) return { from, to };
  }
  return null;
}

/** The sentence around the word, or around the phrase an answer replaces: whole when short, cut at word breaks either side when long. */
function around(unit: TranscriptUnit, replaces: string | null): { before: string; word: string; after: string } | null {
  const s = unit.sentence;
  if (!s) return null;
  const span = (replaces && phraseAt(unit, replaces)) || { from: unit.inSentence, to: unit.inSentence + unit.text.length };
  let before = s.slice(0, span.from);
  let after = s.slice(span.to);
  if (before.length > CONTEXT) {
    const cut = before.slice(-CONTEXT);
    before = `…${cut.slice(Math.max(0, cut.indexOf(" ") + 1))}`;
  }
  if (after.length > CONTEXT) {
    const cut = after.slice(0, CONTEXT);
    after = `${cut.slice(0, Math.max(1, cut.lastIndexOf(" ")))}…`;
  }
  return { before, word: s.slice(span.from, span.to), after };
}
