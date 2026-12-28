"use client";

import { usePathname, useRouter } from "next/navigation";
import { useCallback, useEffect, useRef, useState, useSyncExternalStore, type ReactNode } from "react";
import { Key } from "@/components/press/Key";
import { art } from "@/components/press/art";
import { useOverlayClose } from "@/components/ui/Overlay";
import { TermsLine } from "@/components/TermsLine";
import { SheetPage } from "@/components/ui/SheetPage";
import {
  AI_CONSENT_COPY,
  AI_PROCESSORS,
  agreeAiConsent,
  aiConsentHere,
  aiConsentMissing,
  askAiConsent,
  asksNext,
  isAskingAiConsent,
  onAiConsentAsk,
  saidYes,
  watchAsking,
  type AiConsentPlace,
} from "@/lib/ai-consent";
import { haptic } from "@/lib/haptics";
import { isNativeApp } from "@/lib/native";
import { openOver } from "@/lib/open-over";
import { flushOutbox } from "@/lib/outbox-flush";
import { phoneUser } from "@/lib/phone-session";
import { useBackFrom } from "@/lib/use-back-from";

/**
 * The yes to the two AI services (lib/ai-consent.ts; App Review
 * 5.1.2(i), plan C4 and C11), asked where something would go and never
 * right before iOS's mic prompt. Mounted by the segment layouts:
 *
 *  - `first` (app/welcome/FirstRun.tsx): on the way from the topic to the microphone,
 *    and either answer goes on to it. What somebody with no account agrees to by recording,
 *    and that a machine scores it, stand here and not on the page before it, where they were
 *    five lines of small print under the two topics. Every guest's recording passes this
 *    sheet before it goes anywhere: here, or after Stop (`recorder`).
 *  - `recorder` (app/rep/layout.tsx): asks after Stop, before anything goes
 *    (lib/rep-outbox.ts), and that there is something to ask is found out while
 *    they talk. The page they stop on makes room for the sheet, comes to rest,
 *    and the sheet rises over it. Agree sends the take. Not now keeps it in the
 *    outbox, and the page under the sheet says so: that it is safe, that it needs
 *    their yes before it can go, and where to read about it again
 *    (components/rep/Kept.tsx). It used to go to Today, and somebody who had only
 *    wanted their score stood on a page they had never seen.
 *  - `hostile`, `say` (Say it better's test) and `upload`: on entry, once
 *    the server has said the yes is missing (`/api/ai-consent`). In the
 *    app, Hostile and Say it better's test first open and close the mic
 *    if iOS has not asked for it yet, so iOS's own prompt comes before
 *    anything of ours (C11). Not now goes back where the screen came from.
 *  - `words` (lib/words-client.ts, from any page with somebody's words on it): the first time a
 *    word is pressed that may have a better one. It says what that one sends, and that the yes
 *    is the same one as for being scored. After Not now the word is as it was.
 *  - `settings`: only when it is asked to, and Not now only closes.
 *
 * The ledger's register (COPY-RULES): no joke, no "Allow"; Agree and Not
 * now. Every way out that is not Agree (the scrim, Escape, a drag) is a
 * Not now.
 */
export function AiConsentGate({ place }: {
  place: Exclude<AiConsentPlace, "words">;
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
  const later = useRef<number>(undefined);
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
          /* one they pressed for is there at once; one that comes of itself, once the page under it is at rest */
          window.clearTimeout(later.current);
          const left = restsAt - performance.now();
          if (left > 0) later.current = window.setTimeout(() => setAsking((now) => now ?? where), left);
          else setAsking((now) => now ?? where);
        })
    );
    return () => {
      off();
      window.clearTimeout(later.current);
      // Left with the sheet up: the take is kept, and nothing is sent.
      settle(false);
    };
  }, [settle]);

  /* Whether there will be something to ask as they stop. Whoever has said yes costs no question of the server's. */
  useEffect(() => { if (place === "recorder" && !saidYes() && !asksNext()) void aiConsentMissing(); }, [place]);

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

  /** Not now, by any way out. A page that sends as it is opened is left, by its own way back; everywhere else what they made is safe where they are, and the page says so. */
  const declined = useCallback(
    (where: AiConsentPlace) => {
      settle(false);
      if (where === "hostile" || where === "say" || where === "upload") router.replace(back);
    },
    [router, back, settle]
  );

  if (!asking) return null;
  const where = asking;
  /* nobody with an account: that was agreed to as it was made */
  const terms = where === "first" || (where === "recorder" && phoneUser()?.is_anonymous !== false);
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
            if (where !== "first") window.setTimeout(() => void flushOutbox().catch(() => {}), 1_500);
          }}
        />
      }
    >
      <div data-ai-consent={where} className="ask-ai">
        <ul>
          {where === "words" ? <li><span aria-hidden="true">{art.read}</span><p>{AI_CONSENT_COPY.word}</p></li> : AI_PROCESSORS.map((p, i) => (
            <li key={p.name} data-ai-processor={p.name}>
              <span aria-hidden="true">{GETS[i]}</span>
              <p><b>{p.name}</b>{p.line.slice(p.name.length)}</p>
            </li>
          ))}
        </ul>
        {terms ? (
          <div className="ask-terms">
            <p>{AI_CONSENT_COPY.first} {AI_CONSENT_COPY.close}</p>
            <p>{AI_CONSENT_COPY.machine}</p>
            <TermsLine doing="recording" />
          </div>
        ) : <Small>{where === "words" ? `${AI_CONSENT_COPY.wordToo} ` : null}{AI_CONSENT_COPY.first} {AI_CONSENT_COPY.close}</Small>}
      </div>
    </SheetPage>
  );
}

/** The last line of it, and where the rest is. With the Terms under it, that line leads there. */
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

/** How long the page they stop on takes to come to rest, and when the last one has. Two things that move at once are neither of them seen. */
const RESTS_MS = 480;
let restsAt = 0;

/**
 * The question is up or about to be, and nothing goes until it is answered: a wait behind it holds its
 * clock and its words ("Got all of that"), and does not say "Sending it" over what has not been sent.
 * Where the phone knew that it would be asked, the wait is in its place for it from the first frame. He
 * used to set off for the middle of the page, and turn round half way as the sheet came up.
 */
export function useAsking(): boolean {
  const up = useSyncExternalStore(watchAsking, isAskingAiConsent, () => false);
  const [soon, setSoon] = useState(asksNext);
  useEffect(() => { restsAt = performance.now() + RESTS_MS; }, []);
  useEffect(() => {
    if (!soon) return;
    /* it was not asked after all: the wait goes on as any other */
    const id = window.setTimeout(() => setSoon(false), up ? 0 : 3000);
    return () => window.clearTimeout(id);
  }, [soon, up]);
  return up || soon;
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
