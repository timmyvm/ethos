"use client";

import { useEffect, useLayoutEffect, useRef, useState } from "react";
import { OnKey } from "@/components/demos/OnKey";
import { Key } from "@/components/press/Key";
import { openAppleSubscriptions } from "@/components/settings/GuestSignOut";
import { InfoRow, KeyRow, LinkRow, PAGE_CLASS, RowBones, Section } from "@/components/settings/Rows";
import { Confirm } from "@/components/ui/Confirm";
import { Field } from "@/components/ui/Field";
import { ScreenHeader } from "@/components/ui/ScreenHeader";
import { APPLE_BILLING, readAppleBilling } from "@/lib/account-settings";
import { aiConsentHere, withdrawAiConsent } from "@/lib/ai-consent";
import { deleteAccount } from "@/lib/auth";
import { fetchRepSpine, heldSpine } from "@/lib/client-data";
import { readable } from "@/lib/load";
import { DELETE_ANY_PLAN, appDeletePlanLine, deletePlanLine, type PlanKind } from "@/lib/plan-view";
import { deleteAllRecordings } from "@/lib/recordings-delete";
import { phoneAccount } from "@/lib/held";
import { keptTakes } from "@/lib/kept-take";
import { outboxAll, ownedBy } from "@/lib/rep-outbox";
import { useAccount } from "@/lib/use-account";
import { useNativeApp } from "@/lib/use-native";
import { usePlan } from "@/lib/use-plan";
import { wholeFile } from "@/lib/whole-file";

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

const NO_UNDO = "There’s no undo.";
const recordings = (n: number) => (n === 1 ? "1 recording" : `${n.toLocaleString("en-AU")} recordings`);

/**
 * Privacy and data (#479): what Ethos keeps, said plainly (#452); the yes to the
 * AI services, and taking it back (plan P2b; App Review 5.1.1(ii)); everything as
 * one file (in the iPhone app, handed to the share sheet); every recording
 * deleted with the account kept (app/api/recordings); and, last and alone, the
 * account itself. What cannot be undone asks first (components/ui/Confirm.tsx).
 *
 * `?delete=1` opens the page with the account's asking already up (Account's
 * Delete account, plan C2), and its back retraces to Account. An App Store plan is
 * never cancelled by deleting the account (plan C10): the asking says so, over
 * Manage subscription, before anyone types DELETE.
 *
 * A sheet can be put away while its answer is still coming, so how it went is
 * said on the row it came from as well.
 */
export default function DataPage() {
  const { account } = useAccount();
  const plan = usePlan();
  const native = useNativeApp();
  /** What is being asked, over the page. */
  const [asking, setAsking] = useState<"withdraw" | "recordings" | "account" | null>(null);
  /* Opened from Settings, Account's Delete account (`?delete=1`). */
  const [fromAccount, setFromAccount] = useState(false);

  /* AI scoring: the yes as this phone holds it (null until read). */
  const [consent, setConsent] = useState<boolean | null>(null);
  const [withdrawing, setWithdrawing] = useState<"idle" | "busy" | "failed">("idle");

  const [file, setFile] = useState<"idle" | "building" | "unbuilt" | "unshared">("idle");
  /* In the app: whether the share sheet can take a file (null until read), and the built file. */
  const [shareable, setShareable] = useState<boolean | null>(null);
  const [ready, setReady] = useState<File | null>(null);

  /** How many recordings there are: null while it is read, undefined where it can't be. */
  const [count, setCount] = useState<number | null | undefined>(null);
  /** Theirs that this phone still holds, not sent yet or left part way: they go too (lib/recordings-delete.ts). */
  const [waiting, setWaiting] = useState(0);
  const [wiping, setWiping] = useState(false);
  const [wiped, setWiped] = useState<string | null>(null);

  const [typed, setTyped] = useState("");
  const [deleting, setDeleting] = useState(false);
  const [undeleted, setUndeleted] = useState<string | null>(null);
  const [deleted, setDeleted] = useState(false);
  const [hadPlan, setHadPlan] = useState(false);

  /* An App Store plan that still bills (null until read): one Apple may
     renew (lib/apple-plan.ts `appleMayRenew`), the rule Settings, Plan
     and Help read, so a plan an hour past its end with auto-renew on,
     its renewal's notice on its way, is said here as there (#811). */
  const [bills, setBills] = useState<boolean | null>(null);

  const signedIn = account?.kind === "account";
  /* Deleting ends a web plan at once, with no refund for the rest of its
     month: said in the asking, before anyone types DELETE. In the app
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
    fetchRepSpine().then((s) => live && setCount(s.length), () => live && setCount(heldSpine()?.length));
    void Promise.all([outboxAll(), keptTakes()]).then(([held, left]) => live && setWaiting(ownedBy([...held, ...left.map((t) => t.rep)], phoneAccount()).length), () => {});
    return () => {
      live = false;
    };
  }, []);

  /* Once the plan view says an App Store plan bills, the page says so (sticky:
     the goodbye keeps its line after the account is gone). */
  useEffect(() => {
    if (viewBills) setBills(true);
  }, [viewBills]);

  /* `?delete=1`: the page is seen for a frame, and the asking rises over it, once. */
  const askedFromQuery = useRef(false);
  useEffect(() => {
    if (!fromAccount || askedFromQuery.current) return;
    const frame = requestAnimationFrame(() => {
      askedFromQuery.current = true;
      setAsking("account");
    });
    return () => cancelAnimationFrame(frame);
  }, [fromAccount]);

  async function withdraw() {
    setWithdrawing("busy");
    const done = await withdrawAiConsent();
    setWithdrawing(done ? "idle" : "failed");
    if (!done) return "That didn’t save. Try again.";
    setConsent(false);
    return null;
  }

  /** Everything the account holds about you, as one JSON file (lib/whole-file.ts). */
  async function exportData() {
    setFile("building");
    let came: "idle" | "unbuilt" = "unbuilt";
    try {
      const read = await readable(wholeFile, 30_000);
      if (!read.ok) return;
      const blob = new Blob([JSON.stringify(read.data, null, 2)], { type: "application/json" });
      const name = `ethos-export-${new Date().toISOString().slice(0, 10)}.json`;
      came = "idle";
      if (native) {
        /* The share sheet opens only from a tap, and building took the
           tap's moment: the file waits on its own row, whose key opens it. */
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
      setFile(came);
    }
  }

  /** The built file to the share sheet (Save to Files, AirDrop, Mail), inside the tap. */
  async function shareFile() {
    if (!ready) return;
    setFile("idle");
    try {
      await navigator.share({ files: [ready] });
      setReady(null);
    } catch (e) {
      // Closed without choosing: the file stays ready on its row.
      if ((e as { name?: string } | null)?.name === "AbortError") return;
      setFile("unshared");
    }
  }

  async function wipe() {
    setWiping(true);
    setWiped(null);
    const r = await deleteAllRecordings();
    setWiping(false);
    if (!r.ok) {
      const why = r.error ?? "That didn’t go through. Try again.";
      setWiped(why);
      return why;
    }
    setWiped(r.deleted ? `${recordings(r.deleted)} deleted.` : "Deleted.");
    setCount(0);
    setWaiting(0);
    return null;
  }

  async function runDelete() {
    setDeleting(true);
    setUndeleted(null);
    /* Only a web plan is ended by deleting; an App Store plan is Apple's. */
    const withPlan = planKnown ? webPlan : signedIn;
    setHadPlan(webPlan);
    const result = await deleteAccount({ plan: withPlan });
    setDeleting(false);
    if (!result.ok) {
      const why = result.error ?? "That didn’t go through. Try again.";
      setUndeleted(why);
      return why;
    }
    setDeleted(true);
    return null;
  }

  /** Apple's own page opens beside this one on the web, so the asking and what was typed in it stay. */
  const manage = () => void openAppleSubscriptions({ beside: !native });
  const none = count === 0 && waiting === 0;

  return (
    <>
      {deleted ? (
        // The goodbye: by the time this renders, the server holds nothing. So there are no tabs under it, and nothing moves them on but them.
        <main className="whole-page" data-no-tabs="">
          <div role="status">
            <h1 className="large-title">All gone</h1>
            <p className="mt-2 text-read text-pretty text-ink-2">Every recording, every number{hadPlan ? ", your plan" : ""} and your account. Thanks for talking to us.</p>
            {bills ? <p className="mt-3 text-read text-pretty">{APPLE_BILLING.account}</p> : null}
          </div>
          <OnKey pose="asleep" size="min(300px, 80%, 36dvh)" className="mt-auto pt-4">
            {bills ? <Key onClick={manage}>{APPLE_BILLING.manage}</Key> : null}
            {/* eslint-disable-next-line @next/next/no-html-link-for-pages -- a fresh load: what this visit has read of them goes with it */}
            <a href="/about" className={bills ? "key mt-2" : "key"} data-tone={bills ? "quiet" : "go"}>Back to the start</a>
          </OnKey>
        </main>
      ) : (
        <main className={PAGE_CLASS}>
          <ScreenHeader title="Privacy and data" back={{ href: "/settings", label: "Settings", ...(fromAccount ? ACCOUNT_BACK : {}) }} />

          <div className="mt-4">
            <LinkRow href="/settings/data/stored" label="What Ethos keeps" />
            <LinkRow href="/privacy?from=settings-data" label="Privacy policy" />
          </div>

          {/* The yes to the two AI services (plan C4, P2b), and taking it back:
              the next recording asks again (App Review 5.1.1(ii)). */}
          <Section title="AI scoring">
            {consent === null ? (
              <RowBones note />
            ) : consent ? (
              <KeyRow label="OpenAI and Anthropic" note={withdrawing === "failed" ? "That didn’t save. Try again." : "Allowed to score your recordings."} said action="Withdraw" name="Withdraw consent" busy={withdrawing === "busy"} onClick={() => setAsking("withdraw")} />
            ) : (
              <InfoRow label="OpenAI and Anthropic" note={<span role="status">Not allowed. Ethos asks before it sends them anything.</span>} />
            )}
          </Section>

          <Section title="Your data">
            {native && !shareable ? null : ready ? (
              <KeyRow label="Your file is ready" note={file === "unshared" ? "The share sheet didn’t open." : `${ready.name}, ${sizeLabel(ready.size)}`} said action="Save" name="Save your file" onClick={() => void shareFile()} />
            ) : (
              <KeyRow label="Everything, as one file" note={file === "unbuilt" ? "Your file didn’t build, so nothing was downloaded." : "Your transcripts, numbers, answers and plan. The audio plays on each recording’s page."} said action={file === "unbuilt" ? "Try again" : "Download"} name="Download your data" busy={file === "building"} onClick={() => void exportData()} />
            )}
            <KeyRow
              label={count ? `Your ${recordings(count)}` : "Your recordings"}
              note={wiped ?? (none ? "None yet." : "With their audio, transcripts and scores.")}
              said
              action="Delete"
              name="Delete my recordings"
              danger
              busy={wiping}
              disabled={none}
              onClick={() => setAsking("recordings")}
            />
          </Section>

          {/* Last on the page, alone, and typed: what can't be undone never
              stands where a thumb lands on the way to something else. */}
          <div className="mt-8">
            <Key tone="plain" danger busy={deleting} onClick={() => { setTyped(""); setAsking("account"); }}>Delete my account</Key>
            {undeleted && asking !== "account" ? <p role="alert" className="go-foot">{undeleted}</p> : null}
            {bills ? <p className="go-foot">{APPLE_BILLING.account}</p> : null}
          </div>
        </main>
      )}

      {asking === "withdraw" ? (
        <Confirm
          title="Ethos will ask again"
          goes="Your yes. The next thing you record waits on this device until you give it again."
          stays="Every recording and score you have."
          action="Withdraw consent"
          keep="Keep scoring"
          tone="go"
          onYes={withdraw}
          onClose={() => setAsking(null)}
        />
      ) : null}
      {asking === "recordings" ? (
        <Confirm
          title={!count ? "Every recording" : count === 1 ? "Your one recording" : `All ${recordings(count)}`}
          goes={`${count === 1 ? "Its" : "The"} audio, transcript${count === 1 ? "" : "s"} and scores. Your record goes blank, and your days in a row, stars and Ethos number start again.`}
          stays="Your account, XP, coins and saved phrases."
          final={NO_UNDO}
          action={count ? `Delete ${recordings(count)}` : "Delete every recording"}
          keep="Keep them"
          onYes={wipe}
          onClose={() => setAsking(null)}
        />
      ) : null}
      {asking === "account" ? (
        <Confirm
          title="Your whole account"
          goes={<>Your account, and every recording, transcript and score on it.{deleteLine ? <span className="mt-2 block">{deleteLine}</span> : null}</>}
          stays={bills ? <span data-apple-bills="">{APPLE_BILLING.account} <button type="button" onClick={manage} className="text-link">{APPLE_BILLING.manage}</button></span> : undefined}
          final={NO_UNDO}
          action="Delete everything"
          keep="Keep it"
          ready={typed.trim() === "DELETE"}
          onYes={runDelete}
          onClose={() => setAsking(null)}
        >
          <Field
            className="mt-5"
            id="delete-confirm"
            name="confirm"
            label="Type DELETE to confirm"
            value={typed}
            onChange={(e) => setTyped(e.target.value)}
            // Return puts the keyboard away and deletes nothing.
            onKeyDown={(e) => { if (e.key === "Enter") e.currentTarget.blur(); }}
            autoComplete="off"
            autoCorrect="off"
            spellCheck={false}
            autoCapitalize="characters"
            enterKeyHint="done"
            placeholder="DELETE"
          />
        </Confirm>
      ) : null}
    </>
  );
}
