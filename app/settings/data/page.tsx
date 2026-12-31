"use client";

import { useCallback, useEffect, useLayoutEffect, useState } from "react";
import { AiConsentGate } from "@/components/AiConsentGate";
import { AllGone, DeleteAccount, GuestLeaving } from "@/components/settings/Leaving";
import { InfoRow, KeyRow, LinkRow, PAGE_CLASS, Section } from "@/components/settings/Rows";
import { Confirm, NO_UNDO, RedRow } from "@/components/ui/Confirm";
import { ScreenHeader } from "@/components/ui/ScreenHeader";
import { aiConsentSaid, askAiConsent, withdrawAiConsent } from "@/lib/ai-consent";
import { deleteAccount } from "@/lib/auth";
import { fetchRepSpine, heldSpine } from "@/lib/client-data";
import { phoneAccount } from "@/lib/held";
import { keptTakes } from "@/lib/kept-take";
import { readable } from "@/lib/load";
import { deleteAllRecordings } from "@/lib/recordings-delete";
import { outboxAll, ownedBy } from "@/lib/rep-outbox";
import { consentWords, type Consent } from "@/lib/settings-index";
import { useAccount } from "@/lib/use-account";
import { useNativeApp } from "@/lib/use-native";
import { wholeFile } from "@/lib/whole-file";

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

/** How long the key that saved the file says so, before it can save another. */
const SAID_MS = 2000;

const recordings = (n: number) => (n === 1 ? "1 recording" : `${n.toLocaleString("en-AU")} recordings`);

/**
 * Privacy and data (#479): what Ethos keeps, said plainly (#452); what somebody said about
 * the two services that score them, and changing it (plan P2b; App Review 5.1.1(ii));
 * a copy to keep, as one file (in the iPhone app, handed to the share sheet); every recording
 * deleted with the account kept (app/api/recordings); and the account itself, asked about here
 * and now, by the same row that is at the foot of the page about it
 * (components/settings/Leaving.tsx `DeleteAccount`).
 *
 * For somebody with no account the last row takes all of it: what they recorded, what they
 * told the first run, and the session it is under.
 *
 * A sheet can be put away while its answer is still coming, so how it went is said on the
 * page it came from as well.
 */
export default function DataPage() {
  const { account } = useAccount();
  const native = useNativeApp();
  const guest = account?.kind === "guest";

  const [consent, setConsent] = useState<Consent | null>(null);
  const [withdrawing, setWithdrawing] = useState<"no" | "asking" | "busy">("no");
  const [unwithdrawn, setUnwithdrawn] = useState(false);

  const [file, setFile] = useState<"idle" | "building" | "unbuilt" | "unshared">("idle");
  /* In the app: whether the share sheet can take a file (null until read), and the built file. */
  const [shareable, setShareable] = useState<boolean | null>(null);
  const [ready, setReady] = useState<File | null>(null);
  /** The name of the one that has been handed over, and whether that was only just now. */
  const [saved, setSaved] = useState<string | null>(null);
  const [just, setJust] = useState(false);
  useEffect(() => {
    if (!just) return;
    const id = window.setTimeout(() => { setJust(false); setReady(null); }, SAID_MS);
    return () => window.clearTimeout(id);
  }, [just]);

  /** How many recordings there are: null while it is read, undefined where it can't be. */
  const [count, setCount] = useState<number | null | undefined>(null);
  /** Theirs that this phone still holds, not sent yet or left part way: they go too (lib/recordings-delete.ts). */
  const [waiting, setWaiting] = useState(0);
  /** What came of deleting them, or why it did not. */
  const [wiped, setWiped] = useState<{ says: string; wrong: boolean } | null>(null);
  const [gone, setGone] = useState<{ plan: boolean; bills: boolean } | null>(null);
  /** An old link, and the App Store's notes, come here to delete the account: it is asked about as the page opens. */
  const [came, setCame] = useState(false);

  useLayoutEffect(() => {
    setShareable(filesShareable());
    setCount(heldSpine()?.length ?? null);
    setCame(new URLSearchParams(window.location.search).get("delete") === "1");
  }, []);

  const readConsent = useCallback(() => aiConsentSaid().then(setConsent), []);
  useEffect(() => {
    let live = true;
    void readConsent();
    fetchRepSpine().then((s) => live && setCount(s.length), () => live && setCount(heldSpine()?.length));
    void Promise.all([outboxAll(), keptTakes()]).then(([held, left]) => live && setWaiting(ownedBy([...held, ...left.map((t) => t.rep)], phoneAccount()).length), () => {});
    return () => {
      live = false;
    };
  }, [readConsent]);

  async function withdraw() {
    setWithdrawing("busy");
    setUnwithdrawn(false);
    const done = await withdrawAiConsent();
    setWithdrawing("no");
    setUnwithdrawn(!done);
    if (!done) return "That didn’t save. Try again.";
    setConsent({ yes: false, at: null });
    return null;
  }

  /** Everything the account holds about you, as one JSON file (lib/whole-file.ts). */
  async function exportData() {
    setFile("building");
    let went: "idle" | "unbuilt" = "unbuilt";
    try {
      const read = await readable(wholeFile, 30_000);
      if (!read.ok) return;
      const blob = new Blob([JSON.stringify(read.data, null, 2)], { type: "application/json" });
      const name = `ethos-export-${new Date().toISOString().slice(0, 10)}.json`;
      went = "idle";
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
      setSaved(name);
      setJust(true);
    } finally {
      setFile(went);
    }
  }

  /** The built file to the share sheet (Save to Files, AirDrop, Mail), inside the tap. */
  async function shareFile() {
    if (!ready) return;
    setFile("idle");
    try {
      await navigator.share({ files: [ready] });
      /* it went somewhere they chose, and the phone does not say where */
      setJust(true);
    } catch (e) {
      // Closed without choosing: the file stays ready on its row.
      if ((e as { name?: string } | null)?.name === "AbortError") return;
      setFile("unshared");
    }
  }

  async function wipe() {
    setWiped(null);
    const r = await deleteAllRecordings();
    if (!r.ok) {
      const why = r.error ?? "That didn’t go through. Try again.";
      setWiped({ says: why, wrong: true });
      return why;
    }
    setWiped({ says: r.deleted ? `${recordings(r.deleted)} deleted.` : "Deleted.", wrong: false });
    setCount(0);
    setWaiting(0);
    return null;
  }
  async function everything() {
    const r = await deleteAccount();
    if (!r.ok) return r.error ?? "That didn’t go through. Try again.";
    setGone({ plan: false, bills: false });
    return null;
  }

  if (gone) return <AllGone {...gone} />;

  const said = consent && consentWords(consent, count === 0 && waiting === 0);
  const them = count === 1 ? "it" : "them";
  return (
    <main className={PAGE_CLASS}>
      <ScreenHeader title="Privacy and data" back={{ href: "/settings", label: "Settings" }} />

      <Section held className="mt-3">
        <LinkRow href="/settings/data/stored" label="What Ethos keeps" />
        <LinkRow href="/privacy?from=settings-data" label="Privacy policy" />
      </Section>

      {/* The yes to the two AI services (plan C4, P2b), and taking it back: the next recording asks again (App Review 5.1.1(ii)). */}
      <Section held title="AI scoring" look="settings-consent">
        {!said ? (
          <InfoRow label="OpenAI and Anthropic" value={null} />
        ) : consent.yes ? (
          <KeyRow label={said.title} note={said.line} said wrong={unwithdrawn ? "That didn’t save, so they still get what you say." : null} action="Stop sending" name="Stop sending your recordings to OpenAI and Anthropic" busy={withdrawing === "busy"} onClick={() => setWithdrawing("asking")} />
        ) : said.changes ? (
          <KeyRow label={said.title} note={said.line} said action="Change it" name="Change your answer about OpenAI and Anthropic" onClick={() => void askAiConsent("settings").then((yes) => { if (yes) void readConsent(); })} />
        ) : (
          <InfoRow label={said.title} note={said.line} />
        )}
      </Section>

      <Section held title="Your data">
        {native && !shareable ? null : ready ? (
          <KeyRow label="Your file is ready" note={`${ready.name}, ${sizeLabel(ready.size)}`} wrong={file === "unshared" ? "That didn’t open. Try again." : null} said action="Save" done={just ? "Saved" : null} name="Save your file" onClick={() => void shareFile()} />
        ) : (
          <KeyRow label="A copy to keep" note={saved ? <>It’s in your downloads, as <span className="inline-block">{saved}</span></> : "Your words, scores, answers and plan, but not the sound."} said={saved !== null} wrong={file === "unbuilt" ? "Your file didn’t come, so nothing was downloaded." : null} action="Download" or="Try again" done={just ? "Saved" : null} name="Download your data" busy={file === "building"} onClick={() => void exportData()} />
        )}
      </Section>
      {/* what cannot be taken back stands by itself */}
      <Section held className="held-apart">
        {guest ? (
          <RedRow look="settings-wipe" ask={{ title: "Delete everything here?", goes: "What you recorded, what you told me, and every score.", action: "Delete everything", final: NO_UNDO, onYes: everything }}>Delete everything here</RedRow>
        ) : count === 0 && waiting === 0 ? null : (
          <RedRow
            look="settings-wipe"
            ask={{
              title: !count ? "Delete every recording?" : count === 1 ? "Delete your one recording?" : `Delete all ${recordings(count)}?`,
              goes: `${count === 1 ? "Its" : "Their"} sound, words and scores. Your record goes blank, and your days in a row and your stars start again.`,
              stays: "Your account, coins, points and saved phrases.",
              action: count === 1 ? "Delete it" : "Delete them all",
              keep: `Keep ${them}`,
              final: NO_UNDO,
              onYes: wipe,
            }}
          >
            {!count ? "Delete every recording" : count === 1 ? "Delete your one recording" : `Delete all ${recordings(count)}`}
          </RedRow>
        )}
        {/* where the row was, once they are gone */}
        {wiped ? <p role={wiped.wrong ? "alert" : "status"} className={`text-caption text-pretty ${wiped.wrong ? "text-bad-ink" : "text-ink-2"}`}>{wiped.says}</p> : null}
        {/* it is known whose it is by the time it is drawn, so it opens asking where that is what they came for */}
        {account?.kind !== "account" ? null : account.guestLogin ? <GuestLeaving>Delete everything here</GuestLeaving> : <DeleteAccount onGone={setGone} asked={came} />}
      </Section>

      {withdrawing !== "no" ? (
        <Confirm
          title="Take back your yes?"
          goes="New scores. What you record next waits on this phone until you say yes again."
          stays="Every recording and score you have."
          action="Stop sending"
          keep="Keep sending"
          tone="go"
          onYes={withdraw}
          onClose={() => setWithdrawing((w) => (w === "asking" ? "no" : w))}
        />
      ) : null}
      <AiConsentGate place="settings" />
    </main>
  );
}
