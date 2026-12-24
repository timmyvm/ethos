"use client";

import { usePathname, useRouter } from "next/navigation";
import { useCallback, useEffect, useRef, useState } from "react";
import { Key } from "@/components/press/Key";
import { Overlay, useOverlayClose } from "@/components/ui/Overlay";
import { SheetHead } from "@/components/ui/SheetHead";
import {
  AI_CONSENT_COPY,
  AI_PROCESSORS,
  agreeAiConsent,
  aiConsentHere,
  aiConsentMissing,
  askAiConsent,
  markKeptForConsent,
  onAiConsentAsk,
  type AiConsentPlace,
} from "@/lib/ai-consent";
import { haptic } from "@/lib/haptics";
import { isNativeApp } from "@/lib/native";
import { openOver } from "@/lib/open-over";
import { flushOutbox } from "@/lib/outbox-flush";
import { curly } from "@/lib/typeset";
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
 *    lib/words-client.ts) is asked by whichever gate is on screen; Not
 *    now just closes, and the word sheet says the words did not load.
 *
 * The ledger's register (COPY-RULES): no Demos, no joke, no "Allow";
 * Agree and Not now. Every way out that is not Agree (the scrim, Escape,
 * a drag) is a Not now.
 */
export function AiConsentGate({
  place,
  stay = false,
}: {
  place: "recorder" | "hostile" | "say" | "upload";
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
      if (where === "recorder" && stay) {
        settle(false);
        return;
      }
      if (where === "recorder") {
        // The take stays in the outbox; Today says so. The send is told
        // no as this screen goes (the effect above), so the recorder
        // never draws a failure on the way out; a moment later anyway,
        // should the screen stay.
        markKeptForConsent();
        router.replace("/");
        window.setTimeout(() => settle(false), 2_500);
        return;
      }
      settle(false);
      if (where !== "words") router.replace(back);
    },
    [router, back, settle, stay]
  );

  if (!asking) return null;
  const where = asking;
  return (
    <Overlay
      label={AI_CONSENT_COPY.title[where]}
      className="w-full max-w-[var(--app)]"
      onClose={() => {
        const agreed = decided.current;
        decided.current = false;
        setAsking(null);
        if (!agreed) declined(where);
      }}
    >
      <ConsentSheet
        where={where}
        onAgreed={() => {
          decided.current = true;
          settle(true);
          // A take kept by an earlier Not now goes now, beside this one.
          window.setTimeout(() => void flushOutbox().catch(() => {}), 1_500);
        }}
      />
    </Overlay>
  );
}

/**
 * The sheet: what is sent and to whom, the one negation, Privacy, then
 * Agree and Not now. Agree saves the yes before the sheet leaves; one
 * that did not save says so and stays. It asks one thing, so it has no cross:
 * its two keys are its answers, and both are in reach.
 */
function ConsentSheet({ where, onAgreed }: { where: AiConsentPlace; onAgreed: () => void }) {
  const close = useOverlayClose(() => {});
  const [status, setStatus] = useState<"idle" | "saving" | "failed">("idle");
  const saving = status === "saving";
  const agree = async () => {
    if (saving) return;
    setStatus("saving");
    const ok = await agreeAiConsent();
    if (!ok) {
      haptic("error");
      setStatus("failed");
      return;
    }
    onAgreed();
    close();
  };
  return (
    <div data-ai-consent={where} style={{ padding: "0 var(--gutter) calc(16px + var(--safe-b))" }}>
      <SheetHead title={AI_CONSENT_COPY.title[where]} onClose={() => {}} cross={false} />
      <p className="tip mt-1.5">{AI_CONSENT_COPY.lead}</p>
      <ul className="mt-4 flex flex-col gap-2.5">
        {AI_PROCESSORS.map((p) => (
          <li key={p.name} data-ai-processor={p.name} className="text-read text-pretty text-ink">
            <b className="font-bold">{p.name}</b>
            {curly(p.line.slice(p.name.length))}
          </li>
        ))}
      </ul>
      <p className="tip mt-4">
        {AI_CONSENT_COPY.close}{" "}
        <a href="/privacy" target="_blank" rel="noopener" onClick={openOver} className="text-link">
          {AI_CONSENT_COPY.privacy}
        </a>
      </p>
      {status === "failed" && <p role="alert" className="mt-4 text-body text-bad-ink">{curly(AI_CONSENT_COPY.failed)}</p>}
      <div className="mt-6 flex flex-col gap-2">
        <Key data-ai-consent-agree="" busy={saving} onClick={() => void agree()}>
          {status === "failed" ? AI_CONSENT_COPY.retry : AI_CONSENT_COPY.agree}
        </Key>
        <Key tone="quiet" data-ai-consent-not-now="" disabled={saving} onClick={close}>
          {AI_CONSENT_COPY.notNow}
        </Key>
      </div>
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
