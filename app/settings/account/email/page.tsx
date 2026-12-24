"use client";

import { useEffect, useRef, useState, type FormEvent } from "react";
import { Counting } from "@/components/auth/Inbox";
import { OnKey } from "@/components/demos/OnKey";
import { Key, KeyLink } from "@/components/press/Key";
import { Address } from "@/components/settings/Address";
import { PAGE_CLASS, RowBones } from "@/components/settings/Rows";
import { SaveProgress } from "@/components/settings/SaveProgress";
import { Field } from "@/components/ui/Field";
import { ScreenHeader } from "@/components/ui/ScreenHeader";
import { changeEmail } from "@/lib/account-settings";
import { SETTINGS_ACCOUNT } from "@/lib/auth";
import { LINK_LASTS, WENT_AGAIN } from "@/lib/auth-words";
import { useTapAboveKeys } from "@/lib/keyboard-up";
import { useAccount } from "@/lib/use-account";
import { AGAIN_MS, useSecondsLeft } from "@/lib/use-seconds-left";

const BACK = { href: "/settings/account", label: "Account" };
/** He is as big as there is room for: on a small phone the key he stands on is still on the screen. */
const HIS = "min(280px, 72%, 26dvh)";

/**
 * Change email: one field and its key, at the top of the page, so the keyboard
 * never covers either (#441). Supabase keeps the old address until the link it
 * sends is opened, so what comes after says where to look, and not that anything
 * has changed. One that never came can be sent again from there, or its address put
 * right, as on every other page a letter goes from (components/auth/Inbox.tsx).
 */
export default function ChangeEmailPage() {
  const { account } = useAccount();
  const [email, setEmail] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [sent, setSent] = useState<{ to: string; at: number; note?: string } | null>(null);
  const left = useSecondsLeft(sent ? sent.at + AGAIN_MS : 0);
  const field = useRef<HTMLInputElement>(null);
  const key = useRef<HTMLButtonElement>(null);
  const room = useTapAboveKeys(key);

  // The one field is the one at fault: the cursor goes back into it.
  useEffect(() => {
    if (error) field.current?.focus();
  }, [error]);

  async function submit(e: FormEvent) {
    e.preventDefault();
    if (busy || email.trim() === "") return;
    setBusy(true);
    setError(null);
    const r = await changeEmail(email, account?.email ?? null);
    setBusy(false);
    if (r.ok) setSent({ to: email.trim(), at: Date.now(), note: r.note });
    else setError(r.error ?? "That didn’t go through. Try again.");
  }

  async function again() {
    if (busy || !sent) return;
    setBusy(true);
    setError(null);
    const r = await changeEmail(sent.to, account?.email ?? null);
    setBusy(false);
    if (r.ok) setSent({ ...sent, at: Date.now(), note: r.note ?? WENT_AGAIN.letter });
    else setError(r.error ?? "That didn’t go through. Try again.");
  }

  if (account && account.kind !== "account") return <main className={PAGE_CLASS}><SaveProgress next={SETTINGS_ACCOUNT} back={BACK} /></main>;

  if (sent) {
    return (
      <main className="whole-page">
        <div role="status">
          <h1 className="large-title">Check your inbox</h1>
          <p className="mt-2 text-read text-pretty text-ink-2">
            A link is on its way to <Address then="." onFix={() => { setError(null); setSent(null); }}>{sent.to}</Address> Your email changes when you open it. If <Address strong>{account?.email ?? ""}</Address> gets one too, open both.
          </p>
          <p role={error ? "alert" : undefined} className={`mt-3 text-body text-pretty ${error ? "text-bad-ink" : "text-ink-2"}`}>{error ?? sent.note ?? LINK_LASTS}</p>
        </div>
        <OnKey pose="speak" size={HIS} className="him-if-room mt-auto pt-6">
          <KeyLink href="/settings/account">Back to Account</KeyLink>
          <Key tone="quiet" className="mt-2" disabled={left > 0} busy={busy} onClick={() => void again()}><Counting left={left}>Send it again</Counting></Key>
        </OnKey>
      </main>
    );
  }

  return (
    <main className={PAGE_CLASS}>
      <ScreenHeader title="Change email" back={BACK} />
      {account === undefined ? (
        <div className="mt-4"><RowBones n={1} note /></div>
      ) : (
        <form onSubmit={submit} noValidate className="mt-2">
          <p className="text-read text-ink-2">You sign in with <Address strong>{account.email ?? ""}</Address> now.</p>
          <Field
            className="mt-6"
            ref={field}
            id="email"
            name="email"
            label="New email"
            type="email"
            autoComplete="email"
            autoCapitalize="none"
            spellCheck={false}
            enterKeyHint="send"
            required
            value={email}
            onChange={(e) => {
              setEmail(e.target.value);
              setError(null);
            }}
            placeholder="you@email.com"
            error={error}
          />
          <Key ref={key} type="submit" className="mt-5" disabled={email.trim() === ""} busy={busy}>Send the link</Key>
        </form>
      )}
      {room > 0 ? <div aria-hidden style={{ height: room }} /> : null}
    </main>
  );
}
