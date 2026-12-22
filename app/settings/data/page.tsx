"use client";

import Image from "next/image";
import Link from "next/link";
import { useEffect, useLayoutEffect, useRef, useState } from "react";
import { flushSync } from "react-dom";
import { ScreenHeader } from "@/components/ui/ScreenHeader";
import { ErrorLine } from "@/components/ui/ErrorState";
import { ActionRow, InfoRowSkeleton, LinkRow, PAGE_CLASS, Section } from "@/components/settings/Rows";
import { aiConsentHere, withdrawAiConsent } from "@/lib/ai-consent";
import { APPLE_BILLING, readAppleBilling } from "@/lib/account-settings";
import { deleteAccount } from "@/lib/auth";
import { fetchAllLexicon, fetchAllReps } from "@/lib/client-data";
import { fetchSavedWords } from "@/lib/saved-words";
import { fetchStates } from "@/lib/say-store";
import { avatarForExport } from "@/lib/avatar-client";
import { readable } from "@/lib/load";
import { prefersReducedMotion } from "@/lib/prefs";
import { emptyDevice } from "@/lib/device-empty";
import { deleteAllRecordings } from "@/lib/recordings-delete";
import { APPLE_SUBSCRIPTIONS_URL, DELETE_ANY_PLAN, appDeletePlanLine, deletePlanLine, type PlanKind } from "@/lib/plan-view";
import { manageSubscriptions } from "@/lib/native-store";
import { usePlan } from "@/lib/use-plan";
import { useAccount } from "@/lib/use-account";
import { useNativeApp } from "@/lib/use-native";
import { DISABLED_CLASS, INPUT_CLASS } from "@/lib/ui";

/** The confirm's two buttons: the way back leads, the deletion trails (#445). */
const CONFIRM_BUTTON = `press font-display min-h-11 flex-1 rounded-tap border border-edge px-3 py-2.5 text-row ${DISABLED_CLASS}`;

/**
 * Every word this page adds for the App Store build (plan P2b, C10;
 * COPY-RULES: the ledger, one sentence a caption, no full stop on a title).
 */
const DATA_COPY = {
  ai: {
    head: "AI scoring",
    /** The two services a recording goes to (lib/ai-consent.ts AI_PROCESSORS). */
    who: "OpenAI and Anthropic",
    allowed: "Allowed",
    notAllowed: "Not allowed",
    withdraw: "Withdraw",
    withdrawing: "Withdrawing…",
    footAllowed: "Withdraw, and Ethos asks before sending more.",
    footNot: "Ethos asks before it sends them anything.",
    failed: "That didn't save.",
  },
  file: {
    /** In the app: the file is built, and the share sheet saves it (Files, AirDrop, Mail). */
    save: "Save your file",
    shareFailed: "The share sheet didn't open.",
  },
  apple: {
    /** Deleting never cancels an App Store plan ([DEL]: "notify them that billing will continue through Apple"). */
    bills: APPLE_BILLING.account,
    manage: APPLE_BILLING.manage,
  },
} as const;

/**
 * The two lines under AI scoring share one slot (each one line at 390,
 * two at 320, so the slot never changes height): the old one fades out,
 * then the new one in (DESIGN: nothing teleports).
 */
const FOOT_SWAP =
  "[grid-area:1/1] transition-[opacity,visibility] duration-(--duration-fast) ease-(--ease-out) motion-reduce:transition-none";
const FOOT_IN = "delay-(--duration-fast)";

/** The back from Settings, Account's Delete account (`?delete=1`): it retraces to Account (#442). */
const ACCOUNT_BACK = { href: "/settings/account", label: "Account" };

/** The plans Stripe bills, which deleting the account ends (lib/account-delete.ts step 1). */
const WEB_PLAN_KINDS: readonly PlanKind[] = ["active", "floor", "ending", "pastDue", "unpaid", "incomplete"];

/**
 * Whether this web view can hand a file to the share sheet. Inside the
 * iPhone app a `blob:` download goes nowhere (Capacitor's web view has
 * no download handling, audit D4), so the file goes through
 * `navigator.share({ files })`, and where that is missing the row is not
 * drawn at all (a setting not drawn where the phone cannot do it, #440).
 */
function filesShareable(): boolean {
  try {
    if (typeof navigator.share !== "function") return false;
    if (typeof navigator.canShare !== "function") return true;
    return navigator.canShare({ files: [new File(["{}"], "ethos.json", { type: "application/json" })] });
  } catch {
    return false;
  }
}

/** "412 KB", "1.3 MB". */
function sizeLabel(bytes: number): string {
  if (bytes < 1024 * 1024) return `${Math.max(1, Math.round(bytes / 1024))} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}

/**
 * Privacy and data (#479): what Ethos keeps, said plainly (#452), the yes
 * to the AI services with its Withdraw (plan P2b; App Review 5.1.1(ii)),
 * your data as one file (built; in the iPhone app, handed to the share
 * sheet), every recording deleted with the account kept
 * (app/api/recordings), and the account itself, last and alone, behind a
 * typed confirmation. Each confirm opens in view with its way back first
 * (#445). `?delete=1` opens the page with that confirm already open
 * (Settings, Account's Delete account, plan C2), and its back retraces to
 * Account. An App Store plan is never cancelled by deleting the account
 * (plan C10): the confirm says so over Manage subscription, before anyone
 * types DELETE.
 */
export default function DataPage() {
  const { account } = useAccount();
  const plan = usePlan();
  const native = useNativeApp();
  const [exporting, setExporting] = useState(false);
  const [exportFailed, setExportFailed] = useState(false);
  /* In the app: whether the share sheet can take a file (null until read), and the built file. */
  const [shareable, setShareable] = useState<boolean | null>(null);
  const [ready, setReady] = useState<File | null>(null);
  const [shareFailed, setShareFailed] = useState(false);

  /* AI scoring: the yes as this phone holds it (null until read). */
  const [consent, setConsent] = useState<boolean | null>(null);
  const [withdrawing, setWithdrawing] = useState(false);
  const [withdrawFailed, setWithdrawFailed] = useState(false);

  /* An App Store plan that still bills (null until read): one Apple may
     renew (lib/apple-plan.ts `appleMayRenew`), the rule Settings, Plan
     and Help read, so a plan an hour past its end with auto-renew on,
     its renewal's notice on its way, is said here as there (#811). */
  const [bills, setBills] = useState<boolean | null>(null);
  /* Opened from Settings, Account's Delete account (`?delete=1`). */
  const [fromAccount, setFromAccount] = useState(false);

  /* Delete my recordings. */
  const [wiping, setWiping] = useState<"closed" | "asking" | "busy" | "failed">("closed");
  const [wipeError, setWipeError] = useState<string | null>(null);
  const [wiped, setWiped] = useState<number | null>(null);
  const wipeDoor = useRef<HTMLButtonElement>(null);
  const wipeCard = useRef<HTMLDivElement>(null);
  const wipeKeep = useRef<HTMLButtonElement>(null);

  /* Delete my account. */
  const [arming, setArming] = useState(false);
  const [confirmText, setConfirmText] = useState("");
  const [deleting, setDeleting] = useState(false);
  const [deleteError, setDeleteError] = useState<string | null>(null);
  const [deleted, setDeleted] = useState(false);
  const [hadPlan, setHadPlan] = useState(false);
  const deleteDoor = useRef<HTMLButtonElement>(null);
  const confirmCard = useRef<HTMLDivElement>(null);
  const confirmField = useRef<HTMLInputElement>(null);

  const signedIn = account?.kind === "account";
  /* Deleting ends a web plan at once, with no refund for the rest of its
     month: said in the confirm, before anyone types DELETE. In the app
     the line names no price (P1's appDeletePlanLine). An App Store plan
     that still bills is said by its own line instead, with Manage
     subscription under it: deleting never cancels it (C10). */
  const planKnown = plan.today !== null && plan.view.kind !== "unknown";
  const webPlan = planKnown && WEB_PLAN_KINDS.includes(plan.view.kind);
  const lineFor = native ? appDeletePlanLine : deletePlanLine;
  const viewLine = planKnown ? lineFor(plan.view, plan.today as Date) : signedIn ? DELETE_ANY_PLAN : null;
  const deleteLine = bills && !webPlan ? null : viewLine;
  /* The plan view says a running, grace or retried App Store plan bills
     as soon as it lands, whichever read answers first: the warning and
     Manage subscription then show from the view, never C1's line alone.
     This page's plan passes no profile, so its view never reads rows that
     could not be read ("billed") as Apple's; readAppleBilling asks the
     profile for those, as Settings, Plan does (#813). */
  const viewBills =
    planKnown && plan.view.kind === "apple" && plan.view.apple !== null && plan.view.apple.state !== "ending";

  useLayoutEffect(() => {
    setShareable(filesShareable());
    try {
      if (new URLSearchParams(window.location.search).get("delete") === "1") setFromAccount(true);
    } catch {
      // No query to read: the page as it always opens.
    }
  }, []);

  useEffect(() => {
    let live = true;
    void aiConsentHere().then((c) => live && setConsent(c));
    void readAppleBilling().then((b) => live && setBills((was) => was === true || b));
    return () => {
      live = false;
    };
  }, []);

  /* Once the plan view says an App Store plan bills, the page says so (sticky:
     the goodbye keeps its line after the account is gone). */
  useEffect(() => {
    if (viewBills) setBills(true);
  }, [viewBills]);

  /* `?delete=1`: the confirm opens as the page does, once, on the frame
     after the first paint (its flushSync never runs inside React's own
     commit). armDelete reads only refs and setters. */
  const armedFromQuery = useRef(false);
  useEffect(() => {
    if (!fromAccount || armedFromQuery.current) return;
    const frame = requestAnimationFrame(() => {
      armedFromQuery.current = true;
      armDelete();
    });
    return () => cancelAnimationFrame(frame);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [fromAccount]);

  /* The App Store warning can arrive after the confirm opened (its rows
     are read once the page is up): the card grows by two lines, so it is
     brought whole into view again, clear of the tab bar. */
  useEffect(() => {
    if (!bills || !arming) return;
    confirmCard.current?.scrollIntoView({ block: "nearest", behavior: prefersReducedMotion() ? "auto" : "smooth" });
  }, [bills, arming]);

  /**
   * Everything the app knows about you, as one JSON file. Every row,
   * paged, and a failed read is a failure: an empty file passed off as a
   * backup is the worst thing this row could do.
   */
  async function exportData() {
    setExporting(true);
    setExportFailed(false);
    try {
      // The profile photo too (#485), the picture itself, not a link.
      /* Say it better (#507) whole: the coach's pairs, the phrases saved
         from a transcript, and where each stands in the test. */
      const read = await readable(
        () => Promise.all([fetchAllReps(), fetchAllLexicon(), fetchSavedWords(), fetchStates(), avatarForExport()]),
        30_000
      );
      if (!read.ok) {
        setExportFailed(true);
        return;
      }
      const [reps, fromTheCoach, savedFromTranscripts, test, photo] = read.data;
      const sayItBetter = { fromTheCoach, savedFromTranscripts, test };
      const blob = new Blob([JSON.stringify({ exportedAt: new Date().toISOString(), reps, sayItBetter, photo }, null, 2)], {
        type: "application/json",
      });
      const name = `ethos-export-${new Date().toISOString().slice(0, 10)}.json`;
      if (native) {
        /* The share sheet opens only from a tap, and building took the
           tap's moment: the file waits on its own row, whose tap opens it. */
        setShareFailed(false);
        setReady(new File([blob], name, { type: "application/json" }));
        return;
      }
      const url = URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      a.download = name;
      a.click();
      URL.revokeObjectURL(url);
    } finally {
      setExporting(false);
    }
  }

  /** The built file to the share sheet (Save to Files, AirDrop, Mail), inside the tap. */
  async function shareFile() {
    if (!ready) return;
    setShareFailed(false);
    try {
      await navigator.share({ files: [ready] });
      setReady(null);
    } catch (e) {
      // Closed without choosing: the file stays ready on its row.
      if ((e as { name?: string } | null)?.name === "AbortError") return;
      setShareFailed(true);
    }
  }

  async function withdraw() {
    setWithdrawing(true);
    setWithdrawFailed(false);
    const done = await withdrawAiConsent();
    setWithdrawing(false);
    if (done) setConsent(false);
    else setWithdrawFailed(true);
  }

  /**
   * Apple's own subscriptions: the store's sheet in the app, Apple's page
   * where it cannot open (in a new tab on the web, so the confirm and
   * what was typed in it stay).
   */
  async function openAppleSubscriptions() {
    const shown = await manageSubscriptions().catch(() => ({ status: "unavailable" as const }));
    if (shown.status === "shown") return;
    if (native) window.location.href = APPLE_SUBSCRIPTIONS_URL;
    else window.open(APPLE_SUBSCRIPTIONS_URL, "_blank", "noopener,noreferrer");
  }

  function askWipe() {
    flushSync(() => {
      setWiping("asking");
      setWipeError(null);
      setWiped(null);
    });
    wipeKeep.current?.focus({ preventScroll: true });
    wipeCard.current?.scrollIntoView({ block: "nearest", behavior: prefersReducedMotion() ? "auto" : "smooth" });
  }
  function keepRecordings() {
    flushSync(() => setWiping("closed"));
    wipeDoor.current?.focus({ preventScroll: true });
  }
  async function wipe() {
    setWiping("busy");
    setWipeError(null);
    const r = await deleteAllRecordings();
    if (!r.ok) {
      setWiping("failed");
      setWipeError(r.error ?? "That didn't go through. Try again.");
      return;
    }
    setWiped(r.deleted ?? 0);
    setWiping("closed");
  }

  /* The account's confirm opens where its row stood and comes into view
     whole, its field focused in the tap's own stack so an iPhone raises
     its keyboard with it (#445). */
  function armDelete() {
    flushSync(() => {
      setArming(true);
      setConfirmText("");
      setDeleteError(null);
    });
    confirmField.current?.focus({ preventScroll: true });
    confirmCard.current?.scrollIntoView({ block: "nearest", behavior: prefersReducedMotion() ? "auto" : "smooth" });
  }
  function disarmDelete() {
    flushSync(() => setArming(false));
    deleteDoor.current?.focus({ preventScroll: true });
  }
  async function runDelete() {
    setDeleting(true);
    setDeleteError(null);
    /* Only a web plan is ended by deleting; an App Store plan is Apple's. */
    const withPlan = planKnown ? webPlan : signedIn;
    setHadPlan(webPlan);
    const result = await deleteAccount({ plan: withPlan });
    if (!result.ok) {
      setDeleteError(result.error ?? "That didn't go through.");
      setDeleting(false);
      return;
    }
    // The server side is gone; empty the device to match.
    emptyDevice();
    setDeleted(true);
    /* An App Store plan still bills: the goodbye keeps its Manage
       subscription on screen until it is tapped or left. */
    if (bills) return;
    setTimeout(() => {
      window.location.href = "/about";
    }, 3500);
  }

  // The goodbye: by the time this renders, the server holds nothing.
  if (deleted) {
    return (
      <main className="flex min-h-dvh flex-col items-center justify-center px-8 pb-[var(--nav-clear)] text-center">
        <Image src="/demos-asleep.webp" alt="" width={160} height={160} className="demos w-[160px]" />
        <h1 className="font-display mt-5 text-title font-extrabold">All gone</h1>
        <p className="mt-2 max-w-[280px] text-body text-pretty text-stone-500">
          {hadPlan && "Plan ended. "}Recordings, scores, streaks, account: deleted. Thanks for speaking with us.
        </p>
        {bills && (
          <>
            <p className="mt-3 max-w-[280px] text-body text-pretty text-stone-800">{DATA_COPY.apple.bills}</p>
            <button type="button" onClick={() => void openAppleSubscriptions()} className="text-link mt-5 text-terracotta-700">
              {DATA_COPY.apple.manage}
            </button>
          </>
        )}
        {/* 28 apart, so the two links' 44px hit areas never meet. */}
        <Link href="/about" className={`text-link text-terracotta-700 ${bills ? "mt-7" : "mt-6"}`}>
          The door stays open
        </Link>
      </main>
    );
  }

  return (
    <main className={PAGE_CLASS}>
      <ScreenHeader
        title="Privacy and data"
        back={{ href: "/settings", label: "Settings", ...(fromAccount ? ACCOUNT_BACK : {}) }}
      />

      <Section title="Privacy" className="mt-5">
        <LinkRow href="/settings/data/stored" label="What Ethos keeps" />
        <LinkRow href="/privacy?from=settings-data" label="Privacy policy" />
      </Section>

      {/* The yes to the two AI services (plan C4, P2b), and its Withdraw:
          the next recording asks again (App Review 5.1.1(ii)). Withdrawn,
          its row closes on the base spring and the line under the group
          crossfades in the same two-line slot, so nothing below jumps. */}
      <Section
        title={DATA_COPY.ai.head}
        footer={
          consent === null ? undefined : (
            <span className="grid">
              <span role="status" className="sr-only">
                {consent ? DATA_COPY.ai.footAllowed : DATA_COPY.ai.footNot}
              </span>
              <span aria-hidden className={`${FOOT_SWAP} ${consent ? FOOT_IN : "invisible opacity-0"}`}>
                {DATA_COPY.ai.footAllowed}
              </span>
              <span aria-hidden className={`${FOOT_SWAP} ${consent ? "invisible opacity-0" : FOOT_IN}`}>
                {DATA_COPY.ai.footNot}
              </span>
            </span>
          )
        }
      >
        {consent === null ? (
          <InfoRowSkeleton />
        ) : (
          /* InfoRow's shape, but the services' names wrap rather than
             truncate: on a 320 phone at a larger text size "Anthropic"
             would otherwise be cut, and it is the name being agreed to. */
          <div className="group-row">
            <div className="flex items-baseline justify-between gap-3">
              <span className="font-display min-w-0 text-row text-pretty">{DATA_COPY.ai.who}</span>
              <span className="shrink-0 text-row font-normal text-stone-500">
                {consent ? DATA_COPY.ai.allowed : DATA_COPY.ai.notAllowed}
              </span>
            </div>
          </div>
        )}
        {consent !== null && (
          <div
            data-open={consent}
            aria-hidden={!consent || undefined}
            inert={!consent || undefined}
            className={`group-row grid! min-h-0! p-0! transition-[grid-template-rows,visibility] duration-(--spring-base-duration) ease-(--spring-base) motion-reduce:transition-none [:root[data-motion=reduce]_&]:transition-none ${
              consent ? "grid-rows-[1fr]" : "invisible grid-rows-[0fr]"
            }`}
          >
            {/* Its words fade as it closes, so the spring never shows them
                cut in half, and keep "Withdrawing…" on the way out: the
                row never reads Withdraw again once the yes is gone. */}
            <div
              className={`min-h-0 overflow-hidden transition-opacity duration-(--duration-fast) ease-(--ease-out) motion-reduce:transition-none ${
                consent ? "" : "opacity-0"
              }`}
            >
              <ActionRow
                label={withdrawing || !consent ? DATA_COPY.ai.withdrawing : DATA_COPY.ai.withdraw}
                onClick={() => void withdraw()}
                disabled={withdrawing || !consent}
                busy={withdrawing}
                center
              />
            </div>
          </div>
        )}
        {withdrawFailed && (
          <div className="group-row">
            <ErrorLine onRetry={() => void withdraw()}>{DATA_COPY.ai.failed}</ErrorLine>
          </div>
        )}
      </Section>

      {(!native || shareable) && (
        <Section title="Your data" footer="Every recording, transcript, score and saved phrase, as one file.">
          {ready ? (
            <ActionRow
              label={DATA_COPY.file.save}
              note={`${ready.name}, ${sizeLabel(ready.size)}`}
              onClick={() => void shareFile()}
              trailing={<ShareGlyph />}
            />
          ) : (
            <ActionRow
              label={exporting ? "Building your file…" : "Download your data"}
              onClick={() => void exportData()}
              disabled={exporting}
              trailing={native ? <ShareGlyph /> : <DownloadGlyph />}
            />
          )}
          {exportFailed && (
            <div className="group-row">
              <ErrorLine onRetry={() => void exportData()}>Your file didn&apos;t build, so nothing was downloaded.</ErrorLine>
            </div>
          )}
          {shareFailed && (
            <div className="group-row">
              <ErrorLine onRetry={() => void shareFile()}>{DATA_COPY.file.shareFailed}</ErrorLine>
            </div>
          )}
        </Section>
      )}

      <Section title="Recordings" footer={wiping === "closed" && wiped === null ? "Your account, XP, coins and saved words stay." : undefined}>
        {wiping === "closed" ? (
          <ActionRow buttonRef={wipeDoor} label="Delete my recordings" tone="destructive" onClick={askWipe} center />
        ) : (
          <div ref={wipeCard} className="group-row scroll-mb-[var(--nav-clear)] scroll-mt-16 py-4">
            <p className="text-read text-pretty text-stone-800">
              Every recording goes, with its audio, transcript and scores. Saved words stay. Your streak, stars and Ethos score start again from your next one.
            </p>
            {wipeError && (
              <p role="alert" className="mt-2 text-caption font-semibold text-rust">
                {wipeError}
              </p>
            )}
            <div className="mt-3 flex gap-2">
              <button ref={wipeKeep} type="button" onClick={keepRecordings} disabled={wiping === "busy"} className={`${CONFIRM_BUTTON} bg-ground`}>
                Keep them
              </button>
              <button type="button" onClick={() => void wipe()} disabled={wiping === "busy"} className={`${CONFIRM_BUTTON} bg-ground text-destructive`}>
                {wiping === "busy" ? "Deleting…" : "Delete recordings"}
              </button>
            </div>
          </div>
        )}
      </Section>
      {wiped !== null && (
        <p role="status" className="group-foot">
          {wiped === 1 ? "1 recording deleted." : `${wiped} recordings deleted.`}
        </p>
      )}

      {/*
       * Last on the page, alone, behind a typed confirmation: an
       * irreversible action never sits where a thumb lands on the way to
       * something else, and it never wears the colour that means "tap
       * this".
       */}
      <div className="mt-10">
        {!arming ? (
          <>
            <div className="inset-group">
              <button
                ref={deleteDoor}
                type="button"
                onClick={armDelete}
                className="group-row press-row font-display w-full text-center text-row text-destructive"
              >
                Delete my account
              </button>
            </div>
            {bills && <p className="group-foot">{DATA_COPY.apple.bills}</p>}
          </>
        ) : (
          <div ref={confirmCard} className="card scroll-mb-[var(--nav-clear)] scroll-mt-16 p-4">
            <p className="text-read text-pretty text-stone-800">
              This permanently deletes your account and every recording, transcript, score and streak.
            </p>
            {deleteLine && <p className="mt-2 text-read text-pretty text-stone-800">{deleteLine}</p>}
            {bills && (
              <>
                <p data-apple-bills className="mt-2 text-read text-pretty text-stone-800">
                  {DATA_COPY.apple.bills}
                </p>
                <button
                  type="button"
                  onClick={() => void openAppleSubscriptions()}
                  className="text-link mt-1 text-terracotta-700"
                >
                  {DATA_COPY.apple.manage}
                </button>
              </>
            )}
            <label className="eyebrow mt-4 block" htmlFor="delete-confirm">
              Type DELETE to confirm
            </label>
            <input
              ref={confirmField}
              id="delete-confirm"
              name="confirm"
              value={confirmText}
              onChange={(e) => setConfirmText(e.target.value)}
              onKeyDown={(e) => {
                // Return puts the keyboard away and deletes nothing.
                if (e.key === "Enter") e.currentTarget.blur();
                if (e.key === "Escape" && !deleting) disarmDelete();
              }}
              autoComplete="off"
              autoCorrect="off"
              spellCheck={false}
              autoCapitalize="characters"
              enterKeyHint="done"
              placeholder="DELETE"
              className={`${INPUT_CLASS} mt-1.5`}
            />
            {deleteError && (
              <p role="alert" className="mt-2 text-caption font-semibold text-rust">
                {deleteError}
              </p>
            )}
            <div className="mt-3 flex gap-2">
              <button type="button" onClick={disarmDelete} disabled={deleting} className={`${CONFIRM_BUTTON} bg-surface`}>
                Keep it
              </button>
              <button
                type="button"
                onClick={() => void runDelete()}
                disabled={confirmText.trim() !== "DELETE" || deleting}
                className={`${CONFIRM_BUTTON} bg-surface text-destructive`}
              >
                {deleting ? "Deleting…" : "Delete everything"}
              </button>
            </div>
          </div>
        )}
      </div>
    </main>
  );
}

/** The download row's mark on the web. */
function DownloadGlyph() {
  return (
    <svg aria-hidden width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" className="shrink-0 text-stone-400">
      <path d="M12 4v11" />
      <path d="m7.5 10.5 4.5 4.5 4.5-4.5" />
      <path d="M5 19.5h14" />
    </svg>
  );
}

/** The app's mark: the file leaves through the share sheet, so the row wears its glyph. */
function ShareGlyph() {
  return (
    <svg aria-hidden width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" className="shrink-0 text-stone-400">
      <path d="M12 3.5v11" />
      <path d="m8 7.5 4-4 4 4" />
      <path d="M8.5 10.5H7a1.5 1.5 0 0 0-1.5 1.5v7A1.5 1.5 0 0 0 7 20.5h10a1.5 1.5 0 0 0 1.5-1.5v-7a1.5 1.5 0 0 0-1.5-1.5h-1.5" />
    </svg>
  );
}
