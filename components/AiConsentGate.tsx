"use client";

import { usePathname, useRouter } from "next/navigation";
import { useCallback, useEffect, useLayoutEffect, useRef, useState, useSyncExternalStore, type ReactNode } from "react";
import { Key } from "@/components/press/Key";
import { art } from "@/components/press/art";
import { still } from "@/components/press/still";
import { useOverlayClose } from "@/components/ui/Overlay";
import { SheetPage } from "@/components/ui/SheetPage";
import {
  AI_CONSENT_COPY,
  AI_PROCESSORS,
  agreeAiConsent,
  aiConsentHere,
  aiConsentMissing,
  askAiConsent,
  isAskingAiConsent,
  onAiConsentAsk,
  watchAsking,
  type AiConsentPlace,
} from "@/lib/ai-consent";
import { haptic } from "@/lib/haptics";
import { isNativeApp } from "@/lib/native";
import { openOver } from "@/lib/open-over";
import { flushOutbox } from "@/lib/outbox-flush";
import { useBackFrom } from "@/lib/use-back-from";

/**
 * The yes to the two AI services (lib/ai-consent.ts; App Review
 * 5.1.2(i), plan C4 and C11), asked where something would go and never
 * right before iOS's mic prompt. Mounted by the segment layouts:
 *
 *  - `recorder` (app/rep/layout.tsx): asks after Stop, when the server
 *    has answered the take with 428 (lib/rep-outbox.ts). The sheet rises
 *    over the scoring screen. Agree sends the take; Not now keeps it in
 *    the outbox, goes back to Today, and Today says so once.
 *  - `hostile`, `say` (Say it better's test) and `upload`: on entry, once
 *    the server has said the yes is missing (`/api/ai-consent`). In the
 *    app, Hostile and Say it better's test first open and close the mic
 *    if iOS has not asked for it yet, so iOS's own prompt comes before
 *    anything of ours (C11). Not now goes back where the screen came from.
 *  - a word looked up in a stored recording or a result (`words`, from
 *    lib/words-client.ts) is asked in that word's own sheet, where the
 *    better words will be (`useAskHere`): there is never a sheet over a
 *    sheet. Where nothing of the kind is up, this asks.
 *  - `settings`: only when it is asked to, and Not now only closes.
 *
 * The ledger's register (COPY-RULES): no joke, no "Allow"; Agree and Not
 * now. Every way out that is not Agree (the scrim, Escape, a drag) is a
 * Not now.
 */
export function AiConsentGate({
  place,
  stay = false,
}: {
  place: "recorder" | "hostile" | "say" | "upload" | "settings";
  /** Not now leaves this screen as it is: Today's and the Log's waiting take, already kept (S4). */
  stay?: boolean;
}) {
  const router = useRouter();
  const pathname = usePathname();
  /* Where Not now goes on entry: Hostile's own back (Practice, or Today
     when Today opened it), Say it better from its test, Practice from
     Upload, as each screen's back names it. */
  const hostileBack = useBackFrom("games");
  const back = place === "say" ? "/say" : place === "upload" ? "/games" : hostileBack.href;
  const [asking, setAsking] = useState<AiConsentPlace | null>(null);
  const pending = useRef<((yes: boolean) => void)[]>([]);
  /** What the sheet's exit carries out: Agree (true), or nothing chosen. */
  const decided = useRef(false);

  const settle = useCallback((yes: boolean) => {
    const waiting = pending.current;
    pending.current = [];
    for (const resolve of waiting) resolve(yes);
  }, []);

  // The asker every send reaches (lib/ai-consent.ts askAiConsent).
  useEffect(() => {
    const off = onAiConsentAsk(
      (where) =>
        new Promise<boolean>((resolve) => {
          pending.current.push(resolve);
          setAsking((now) => now ?? where);
        })
    );
    return () => {
      off();
      // Left with the sheet up (Not now on the recorder goes to Today):
      // the take is kept, and nothing is sent.
      settle(false);
    };
  }, [settle]);

  /* On entry, where the page calls its route itself. Say it better's own
     list (/say) sends nothing; only its test does. */
  const onEntry =
    place === "hostile" || place === "upload" || (place === "say" && (pathname ?? "").startsWith("/say/test"));
  useEffect(() => {
    if (!onEntry) return;
    let live = true;
    void (async () => {
      if (await aiConsentHere()) return;
      if (!(await aiConsentMissing()) || !live) return;
      if (place !== "upload" && isNativeApp()) await micAnsweredFirst();
      if (!live) return;
      await askAiConsent(place);
    })();
    return () => {
      live = false;
    };
  }, [onEntry, place]);

  /** Not now, by any way out. */
  const declined = useCallback(
    (where: AiConsentPlace) => {
      /* A file that was being sent is on Upload's own page and nowhere else, so it stays there too, with why (lib/upload.ts). */
      if (where === "recorder" && (stay || place === "upload")) {
        settle(false);
        return;
      }
      if (where === "recorder") {
        // The take stays in the outbox; Today's row says so. The send is told
        // no as this screen goes (the effect above), so the recorder
        // never draws a failure on the way out; a moment later anyway,
        // should the screen stay.
        router.replace("/");
        window.setTimeout(() => settle(false), 2_500);
        return;
      }
      settle(false);
      if (where !== "words" && where !== "settings") router.replace(back);
    },
    [router, back, settle, stay, place]
  );

  if (!asking) return null;
  const where = asking;
  return (
    <SheetPage
      id="consent"
      label={AI_CONSENT_COPY.title[where]}
      title={AI_CONSENT_COPY.title[where]}
      cross={false}
      look="ai-consent"
      onClose={() => {
        const agreed = decided.current;
        decided.current = false;
        setAsking(null);
        if (!agreed) declined(where);
      }}
      foot={
        <Answer
          onAgreed={() => {
            decided.current = true;
            settle(true);
            // A take kept by an earlier Not now goes now, beside this one.
            window.setTimeout(() => void flushOutbox().catch(() => {}), 1_500);
          }}
        />
      }
    >
      <div data-ai-consent={where} className="ask-ai">
        <ul>
          {AI_PROCESSORS.map((p, i) => (
            <li key={p.name} data-ai-processor={p.name}>
              <span aria-hidden="true">{GETS[i]}</span>
              <p><b>{p.name}</b>{p.line.slice(p.name.length)}</p>
            </li>
          ))}
        </ul>
        <Small>{AI_CONSENT_COPY.first} {AI_CONSENT_COPY.close}</Small>
      </div>
    </SheetPage>
  );
}

/** The last line of it, and where the rest is. */
function Small({ children }: { children: ReactNode }) {
  return (
    <p className="text-caption text-pretty text-ink-2">
      {children}{" "}
      <a href="/privacy" target="_blank" rel="noopener" onClick={openOver} className="text-link">{AI_CONSENT_COPY.privacy}</a>
    </p>
  );
}

/** A voice, and the words it turns into; the words, on their way to him. */
const GETS = [art.heard, art.read];

/**
 * Agree and Not now. Agree saves the yes before the sheet leaves; one that did not save says so and
 * stays. It asks one thing, so it has no cross: its two keys are its answers, and both are in reach.
 */
function Answer({ onAgreed }: { onAgreed: () => void }) {
  const close = useOverlayClose(() => {});
  const { status, agree } = useAgree(() => { onAgreed(); close(); });
  return <Keys status={status} onAgree={agree} onNotNow={close} />;
}

type Status = "idle" | "saving" | "failed";
function useAgree(onAgreed: () => void): { status: Status; agree: () => void } {
  const [status, setStatus] = useState<Status>("idle");
  const agree = async () => {
    if (status === "saving") return;
    setStatus("saving");
    if (await agreeAiConsent()) return onAgreed();
    haptic("error");
    setStatus("failed");
  };
  return { status, agree: () => void agree() };
}

function Keys({ status, onAgree, onNotNow }: { status: Status; onAgree: () => void; onNotNow: () => void }) {
  const saving = status === "saving";
  return (
    <>
      {status === "failed" ? <p role="alert" className="text-row text-bad-ink">{AI_CONSENT_COPY.failed}</p> : null}
      <Key data-ai-consent-agree="" busy={saving} onClick={onAgree}>{status === "failed" ? AI_CONSENT_COPY.retry : AI_CONSENT_COPY.agree}</Key>
      <Key tone="quiet" data-ai-consent-not-now="" disabled={saving} onClick={onNotNow}>{AI_CONSENT_COPY.notNow}</Key>
    </>
  );
}

/**
 * The question is up, and nothing goes until it is answered: a wait behind it holds its clock and its
 * words ("Got all of that"), and does not say "Still sending" over what has not been sent.
 */
export const useAsking = (): boolean => useSyncExternalStore(watchAsking, isAskingAiConsent, () => false);

/**
 * For a sheet that looks something up with one of the two services: the question, asked in the sheet
 * itself, in the place of what was being looked up, and never on a second sheet over it. While the
 * sheet is up it is the one that is asked (lib/ai-consent.ts `onAiConsentAsk`), so whatever sends the
 * thing asks as it does anywhere.
 *
 *   const question = useAskHere();
 *   {question ? <AskHere {...question} /> : …the better words, the dots, or what went wrong}
 */
export function useAskHere(): { onAnswer: (yes: boolean) => void } | null {
  const [waiting, setWaiting] = useState<((yes: boolean) => void)[]>([]);
  const now = useRef(waiting);
  now.current = waiting;
  useEffect(() => {
    const off = onAiConsentAsk(() => new Promise<boolean>((answer) => setWaiting((all) => [...all, answer])));
    return () => { off(); for (const answer of now.current) answer(false); };
  }, []);
  const onAnswer = useCallback((yes: boolean) => { for (const answer of now.current) answer(yes); setWaiting([]); }, []);
  return waiting.length ? { onAnswer } : null;
}

/** The room the dots have (components/WordSheet.tsx): they were there before it, and after it whatever comes has their place. */
const DOTS = 216;
const GLIDE_MS = 180;

/**
 * Before a better word: what this one sends and to whom, that it is the same yes as for being scored,
 * and the same two keys. The sheet's top edge travels from the dots to it and back again: nothing in
 * a sheet that somebody is reading jumps.
 */
export function AskHere({ onAnswer }: { onAnswer: (yes: boolean) => void }) {
  const box = useRef<HTMLDivElement>(null);
  const { status, agree } = useAgree(() => leave(true));
  const glide = (from: number, to: number) => {
    const el = box.current;
    if (!el || still() || typeof el.animate !== "function") return null;
    el.style.overflow = "hidden";
    const run = el.animate([{ height: `${from}px` }, { height: `${to}px` }], { duration: GLIDE_MS, easing: "cubic-bezier(0.2, 0.8, 0.3, 1)", fill: to > from ? "none" : "forwards" });
    run.onfinish = () => { if (to > from) el.style.overflow = ""; };
    return run;
  };
  useLayoutEffect(() => {
    const tall = box.current?.offsetHeight ?? 0;
    if (tall > DOTS) glide(DOTS, tall);
    // as it comes, and once
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  const going = useRef(false);
  function leave(yes: boolean) {
    if (going.current) return;
    going.current = true;
    box.current?.toggleAttribute("inert", true);
    const run = glide(box.current?.offsetHeight ?? 0, DOTS);
    if (run) run.addEventListener("finish", () => onAnswer(yes)); else onAnswer(yes);
  }
  return (
    <div ref={box} data-ai-consent="words" className="ask-ai rise">
      <p className="text-body text-pretty">{AI_CONSENT_COPY.word}</p>
      <Small>{AI_CONSENT_COPY.wordToo} {AI_CONSENT_COPY.first} {AI_CONSENT_COPY.close}</Small>
      <div className="grid gap-2"><Keys status={status} onAgree={agree} onNotNow={() => leave(false)} /></div>
    </div>
  );
}

/**
 * In the app, before the sheet on Hostile and Say it better's test: if
 * iOS has not yet asked for the microphone (the permission reads
 * `prompt`, or cannot be read), open it once and close it at once, so
 * iOS's own prompt is answered before anything of ours appears (C11).
 * Denied or missing, the sheet still follows: the yes is about the AI
 * services, not the mic.
 */
async function micAnsweredFirst(): Promise<void> {
  try {
    const state = await navigator.permissions?.query({ name: "microphone" as PermissionName });
    if (state && state.state !== "prompt") return;
  } catch {
    // Cannot be read here: ask the mic itself.
  }
  try {
    const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
    stream.getTracks().forEach((t) => t.stop());
  } catch {
    // Denied, or no mic: answered either way.
  }
}
