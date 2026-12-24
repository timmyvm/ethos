"use client";

/**
 * A word they pressed (#411): the word, large, in the sentence it was said in,
 * when it was said, and what to say instead.
 *
 *  - A small word ("the") has nothing to swap, and says so.
 *  - Any other word is read in its sentence by the server (#428) and answered one
 *    of two ways. Swap: one to three of them, each with a key that saves it; where
 *    the better phrase replaces more than the word ("switch things up"), the whole
 *    of it is set apart in the sentence and that is what is kept. Keep: "Keep it",
 *    and one line on why. While the server reads, the place of both is held, since
 *    nothing promises a list before the answer; a failure says so there, with its
 *    retry.
 *
 * A filler never opens this: it is played where it stands (components/result/Words.tsx).
 */

import { useEffect, useLayoutEffect, useMemo, useRef, useState, type CSSProperties } from "react";
import Link from "next/link";
import { Key } from "@/components/press/Key";
import { CloseIcon, Tick } from "@/components/press/icons";
import { PlayMark } from "@/components/result/PlayMark";
import { ErrorLine } from "@/components/ui/ErrorState";
import { Overlay, useOverlayClose } from "@/components/ui/Overlay";
import { Skeleton } from "@/components/ui/Skeleton";
import { haptic } from "@/lib/haptics";
import { prefersReducedMotion } from "@/lib/prefs";
import { knownSaved, noteRemoved, noteSaved, removeSavedWord, saveWord } from "@/lib/saved-words";
import { SPRING, springEasing, springMs } from "@/lib/spring";
import { clockOf, type TranscriptUnit } from "@/lib/transcript-words";
import { replacesPhrase, type WordAnswer } from "@/lib/words";
import { curly } from "@/lib/typeset";
import { WordsUnavailable, answerFor, askFor, heldAnswer } from "@/lib/words-client";

/** Rows the list holds its place for while it loads. */
const HELD_ROWS = 3;

type Answer = { state: "none" } | { state: "loading" } | { state: "ready"; answer: WordAnswer } | { state: "failed"; offline: boolean };
/** A swap's save: the row's id once it landed, or on its way either way. */
type Saved = { id: string | null; busy: boolean };

interface SheetProps {
  unit: TranscriptUnit;
  /** plays the recording from a second; absent where nothing can */
  onPlay?: (t: number) => void;
  repId: string | null;
  /** its row to Say it better goes there; in the middle of a result it only says where the word went */
  doorToWords: boolean;
  onClose: () => void;
}

export function WordSheet(p: SheetProps) {
  const abort = useRef<AbortController | null>(null);
  return <Overlay label={p.unit.display} onClose={p.onClose} onLeave={() => abort.current?.abort()} className="w-full max-w-[var(--app)]"><Body {...p} abort={abort} /></Overlay>;
}

function Body({ unit, onPlay, repId, doorToWords, onClose, abort }: SheetProps & { abort: React.RefObject<AbortController | null> }) {
  const close = useOverlayClose(onClose);
  const ask = useMemo(() => askFor(unit.display, unit.sentence, unit.inSentence), [unit.display, unit.sentence, unit.inSentence]);
  const [alts, setAlts] = useState<Answer>(() => {
    if (unit.small) return { state: "none" };
    const held = heldAnswer(ask);
    return held ? { state: "ready", answer: held } : { state: "loading" };
  });
  const [attempt, setAttempt] = useState(0);
  const [saved, setSaved] = useState<Record<string, Saved>>({});
  /** What the line under the list says: nothing yet, a save landed, or one failed. */
  const [door, setDoor] = useState<"idle" | "saved" | "failed">("idle");
  const [said, setSaid] = useState("");

  // The server's answer, for a word the phone does not hold.
  useEffect(() => {
    if (alts.state !== "loading") return;
    const controller = new AbortController();
    abort.current = controller;
    answerFor(ask, controller.signal)
      .then((answer) => { if (!controller.signal.aborted) setAlts({ state: "ready", answer }); })
      .catch((e: unknown) => { if (!controller.signal.aborted) setAlts({ state: "failed", offline: e instanceof WordsUnavailable && e.offline }); });
    return () => controller.abort();
    // `ask` is the word's; the attempt is what re-asks.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [alts.state, attempt]);

  const answer = alts.state === "ready" ? alts.answer : null;
  const swap = answer?.verdict === "swap" ? answer : null;
  /** What a save keeps as the word said: the phrase a swap replaces, which is often the word itself. */
  const savedAs = swap ? swap.replaces : null;
  const phrase = swap && replacesPhrase(swap, unit.display) ? swap.replaces : null;

  // The swaps already saved for what this answer replaces, marked as saved once it lands.
  useEffect(() => {
    if (!savedAs) return;
    let live = true;
    const word = savedAs.trim().toLowerCase();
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
  }, [savedAs]);

  /* The answer's place goes from the held rows' height to its own on the sheet's spring, so its top glides and never jumps. */
  const region = useRef<HTMLElement>(null);
  const lastHeight = useRef<number | null>(null);
  useLayoutEffect(() => {
    const el = region.current;
    if (!el) return;
    const to = el.getBoundingClientRect().height;
    const from = lastHeight.current;
    lastHeight.current = to;
    if (from === null || Math.abs(from - to) < 1 || prefersReducedMotion() || typeof el.animate !== "function") return;
    el.style.overflow = "hidden";
    const run = el.animate([{ height: `${from}px` }, { height: `${to}px` }], { duration: springMs(SPRING.base), easing: springEasing(SPRING.base) });
    const settle = () => { el.style.overflow = ""; };
    run.onfinish = settle;
    run.oncancel = settle;
  }, [alts]);

  const toggle = async (instead: string) => {
    if (!savedAs) return;
    const key = instead.toLowerCase();
    const was = saved[key];
    if (was?.busy) return;
    if (was) {
      // Off the list, at once; back if the removal fails.
      setSaved(({ [key]: _gone, ...rest }) => rest);
      setSaid(`${instead} removed from Say it better`);
      noteRemoved(savedAs, instead);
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
      const row = await saveWord({ word: savedAs, instead, sentence: unit.sentence, repId });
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

  const kind = unit.mark === "vague" ? "A vague word" : unit.mark === "repeat" ? `Said ${unit.times} times` : null;
  const context = around(unit, answer?.replaces ?? null);
  return (
    <div className="overflow-y-auto overscroll-contain" style={{ maxHeight: "calc(100dvh - 12px)", padding: "8px var(--gutter) max(24px, calc(var(--safe-b) + 14px))" }}>
      <div aria-hidden="true" className="grab" />
      <div className="flex items-start justify-between" style={{ gap: 12, marginTop: 12 }}>
        <h2 className="topic min-w-0 break-words" data-word-mark={unit.mark ?? undefined}>{curly(unit.display)}</h2>
        <button type="button" onClick={close} data-look="sheet-done" aria-label="Close" className="ico" style={{ flex: "none", marginRight: -12, marginTop: -3 }}><CloseIcon /></button>
      </div>
      {kind ? <p style={{ font: "700 16px/22px var(--font-lexend)", color: "var(--violet-ink)" }}>{kind}</p> : null}
      {/* The sentence it was said in: the paragraph is under the dim, and a swap is chosen for a sentence, not a word. */}
      {context ? <p className="tip line-clamp-3" style={{ marginTop: 8 }}>{curly(context.before)}<b className="font-semibold text-ink">{curly(context.word)}</b>{curly(context.after)}</p> : null}
      {unit.start === null ? null : onPlay ? (
        <Key size="s" tone="plain" style={{ marginTop: 12, "--on": "var(--ink)" } as CSSProperties} aria-label={`Hear it from ${clockOf(unit.start)}`} onClick={() => onPlay(Math.max(0, unit.start! - 0.3))}><PlayMark />{clockOf(unit.start)}</Key>
      ) : <p className="tip" style={{ marginTop: 8, fontSize: 15, lineHeight: "21px" }}>Said at {clockOf(unit.start)}</p>}

      {unit.small ? <p className="tip" style={{ marginTop: 20 }}>Nothing to swap in a word this small.</p> : (
        <section ref={region} style={{ marginTop: 22 }} aria-busy={alts.state === "loading" || undefined}>
          {alts.state === "loading" ? <div aria-hidden="true" className="flex items-center" style={{ height: 26 }}><Skeleton className="h-5 w-28" /></div> : alts.state === "failed" ? null : <h3 className="text-lead">{answer?.verdict === "keep" ? "Keep it" : "Say this instead"}</h3>}
          {answer?.verdict === "keep" ? <p className="tip" style={{ marginTop: 4 }}>{curly(answer.note)}</p> : (
            <>
              {phrase ? <p className="tip" style={{ marginTop: 2 }}>In place of “{curly(phrase)}”</p> : null}
              {alts.state === "loading" ? (
                <ul aria-hidden="true">{Array.from({ length: HELD_ROWS }, (_, i) => <li key={i} className="flex items-center justify-between" style={{ minHeight: 56 }}><Skeleton className="h-5 w-32" /><Skeleton className="h-9 w-[72px]" /></li>)}</ul>
              ) : alts.state === "failed" ? (
                <ErrorLine onRetry={() => { setAlts({ state: "loading" }); setAttempt((n) => n + 1); }}>{alts.offline ? "You’re offline, so there are none to show yet." : "The better ones didn’t load."}</ErrorLine>
              ) : swap ? (
                <ul>
                  {swap.alternatives.map((alt, i) => {
                    const s = saved[alt.toLowerCase()];
                    return (
                      <li key={alt} className="flex items-center justify-between rise" style={{ minHeight: 56, padding: "6px 0", gap: 14, "--i": i } as CSSProperties}>
                        <span className="min-w-0 break-words" style={{ font: "700 20px/26px var(--font-lexend)", letterSpacing: "-0.008em" }}>{curly(alt)}</span>
                        <Key size="s" tone="plain" aria-pressed={!!s} aria-label={s ? `Saved: ${alt} instead of ${swap.replaces}` : `Save ${alt} instead of ${swap.replaces}`} style={{ flex: "none", minWidth: 78, "--on": s ? "var(--good-ink)" : undefined } as CSSProperties} onClick={() => void toggle(alt)}>{s ? <><Tick size={13} />Saved</> : "Save"}</Key>
                      </li>
                    );
                  })}
                </ul>
              ) : null}
              {/* After a save it says where the word went, and a save that failed says so here. */}
              {door === "failed" ? <p role="alert" className="tip" style={{ marginTop: 8, fontSize: 15, lineHeight: "25px", color: "var(--bad-ink)" }}>That didn’t save. Press Save to try again.</p>
                : !doorToWords ? <p className="tip" style={{ marginTop: 8, minHeight: 25, fontSize: 15, lineHeight: "25px" }}>{door === "saved" ? "It’s in Say it better, on You." : ""}</p>
                  : <p style={{ marginTop: 8, lineHeight: "25px" }}><Link className="text-link" href={repId ? `/say?from=${encodeURIComponent(`/rep/${repId}`)}` : "/say"}>{door === "saved" ? "See it in Say it better" : "Open Say it better"}</Link></p>}
            </>
          )}
        </section>
      )}
      <p role="status" className="sr-only">{said || (answer?.verdict === "keep" ? `Keep it. ${answer.note}` : "")}</p>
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
