"use client";

import { usePathname, useRouter } from "next/navigation";
import { useCallback, useEffect, useRef, useState } from "react";
import { Overlay, useOverlayClose } from "@/components/ui/Overlay";
import { TapTick } from "@/components/ui/TapTick";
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
import { flushOutbox } from "@/lib/outbox-flush";
import { useBackFrom } from "@/lib/use-back-from";
import { ACTION_CLASS } from "@/lib/ui";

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
      className="w-full max-w-[430px]"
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
 * that did not save says so and stays.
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
    <div
      data-ai-consent={where}
      className="elev-3 w-full max-w-[430px] rounded-t-sheet bg-raised px-6 pb-[max(1.25rem,env(safe-area-inset-bottom))] pt-2"
    >
      <div aria-hidden className="mx-auto h-1 w-10 rounded-full bg-stone-300" />
      <h2 className="font-display mt-5 text-title font-extrabold text-balance">{AI_CONSENT_COPY.title[where]}</h2>
      <p className="mt-2 text-read text-pretty text-stone-600">{AI_CONSENT_COPY.lead}</p>
      <ul className="mt-4 space-y-3">
        {AI_PROCESSORS.map((p) => (
          <li key={p.name} data-ai-processor={p.name} className="flex gap-3 text-read text-pretty text-stone-800">
            <span aria-hidden className="mt-[0.6em] size-1.5 shrink-0 rounded-full bg-stone-400" />
            <span>
              <span className="font-semibold text-ink">{p.name}</span>
              {p.line.slice(p.name.length)}
            </span>
          </li>
        ))}
      </ul>
      <p className="mt-4 text-read text-pretty text-stone-600">
        {AI_CONSENT_COPY.close}{" "}
        <a
          href="/privacy"
          target="_blank"
          rel="noopener"
          onClick={openPrivacy}
          className="press -my-3 inline-flex min-h-11 items-center font-semibold text-terracotta-700 underline decoration-[color-mix(in_srgb,currentColor_40%,transparent)] underline-offset-2"
        >
          {AI_CONSENT_COPY.privacy}
        </a>
      </p>
      {status === "failed" && (
        <p role="alert" className="mt-3 text-detail font-normal text-stone-500">
          {AI_CONSENT_COPY.failed}
        </p>
      )}
      <div className="mt-6">
        <button
          type="button"
          data-ai-consent-agree
          onClick={() => void agree()}
          disabled={saving}
          aria-busy={saving}
          className={`${ACTION_CLASS} relative ${saving ? "opacity-60" : ""}`}
        >
          {status === "failed" ? AI_CONSENT_COPY.retry : AI_CONSENT_COPY.agree}
          {!saving && <TapTick moment="primary" />}
        </button>
        <button
          type="button"
          data-ai-consent-not-now
          onClick={close}
          disabled={saving}
          className="press mt-1 min-h-11 w-full text-link font-semibold text-stone-500"
        >
          {AI_CONSENT_COPY.notNow}
        </button>
      </div>
    </div>
  );
}

/**
 * Privacy without leaving the take: in the app, Safari's sheet over the
 * screen (as another site's link opens, lib/native-shell.ts); in a
 * browser, a new tab (the link's own target).
 */
function openPrivacy(e: React.MouseEvent<HTMLAnchorElement>) {
  if (!isNativeApp()) return;
  e.preventDefault();
  const url = new URL("/privacy", window.location.origin).href;
  void import("@capacitor/browser")
    .then(({ Browser }) => Browser.open({ url, presentationStyle: "popover" }))
    .catch(() => window.location.assign(url));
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
