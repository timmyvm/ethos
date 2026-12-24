"use client";

import Link from "next/link";
import { useEffect, useRef, useState, type FormEvent } from "react";
import { NewPasswordField, PASSWORD_HELP, ShowPassword, useHidOnSubmit } from "@/components/NewPassword";
import { OnKey } from "@/components/demos/OnKey";
import { Key, KeyLink } from "@/components/press/Key";
import { Address } from "@/components/settings/Address";
import { PAGE_CLASS, RowBones } from "@/components/settings/Rows";
import { SaveProgress } from "@/components/settings/SaveProgress";
import { Field } from "@/components/ui/Field";
import { ScreenHeader } from "@/components/ui/ScreenHeader";
import { changePassword } from "@/lib/account-settings";
import { SETTINGS_ACCOUNT, withEmail } from "@/lib/auth";
import { useTapAboveKeys } from "@/lib/keyboard-up";
import { useAccount } from "@/lib/use-account";

const BACK = { href: "/settings/account", label: "Account" };

/**
 * Password: change it, with the one they have now checked first; or, for an
 * account that has only ever signed in with Google or Apple, set its first one
 * (lib/account-settings.ts). The new one is the sign-up's own field
 * (components/NewPassword.tsx): its outline closes at eight characters, a
 * password everybody tries is said at once, and both fields have Show.
 */
export default function PasswordPage() {
  const { account } = useAccount();
  const [current, setCurrent] = useState("");
  const [next, setNext] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<{ text: string; field?: "current" | "password" } | null>(null);
  /* Which it was, kept: the account reads as having a password the moment it has one. */
  const [done, setDone] = useState<"set" | "changed" | null>(null);
  const currentField = useRef<HTMLInputElement>(null);
  const nextField = useRef<HTMLInputElement>(null);
  const [shown, setShown] = useHidOnSubmit(currentField);
  const key = useRef<HTMLButtonElement>(null);
  const room = useTapAboveKeys(key);

  const first = account?.kind === "account" && !account.password;
  const ready = next !== "" && (first || current !== "");

  // The field at fault takes the cursor back.
  useEffect(() => {
    if (error?.field === "current") currentField.current?.focus();
    else if (error?.field === "password") nextField.current?.focus();
  }, [error]);

  async function submit(e: FormEvent) {
    e.preventDefault();
    if (!ready || busy || account?.kind !== "account" || !account.email) return;
    setBusy(true);
    setError(null);
    const r = await changePassword({ email: account.email, current: first ? undefined : current, next });
    setBusy(false);
    if (r.ok) {
      setDone(first ? "set" : "changed");
      setCurrent("");
      setNext("");
    } else setError({ text: r.error ?? "That didn’t go through. Try again.", field: r.field });
  }

  if (account && account.kind !== "account") return <main className={PAGE_CLASS}><SaveProgress next={SETTINGS_ACCOUNT} back={BACK} /></main>;

  if (done) {
    return (
      <main className="whole-page">
        <div role="status">
          <h1 className="large-title">Password {done}</h1>
          <p className="mt-2 text-read text-pretty text-ink-2">{done === "set" ? "You can sign in with" : "Sign in with"} <Address strong>{account?.email ?? ""}</Address> {done === "set" ? "and that password now, too." : "and the new one from now on."}</p>
        </div>
        <OnKey pose="pleased" size="min(280px, 72%, 30dvh)" className="mt-auto pt-6"><KeyLink href="/settings/account">Back to Account</KeyLink></OnKey>
      </main>
    );
  }

  return (
    <main className={PAGE_CLASS}>
      <ScreenHeader title="Password" back={BACK} />
      {account === undefined ? (
        <div className="mt-4"><RowBones n={2} note /></div>
      ) : (
        <form onSubmit={submit} noValidate className="mt-5">
          {/* The account's email, for a password manager to file the new one under. */}
          <input type="email" name="username" autoComplete="username" value={account.email ?? ""} readOnly hidden />
          {first ? null : (
            <Field
              className="mb-5"
              ref={currentField}
              id="current-password"
              name="current-password"
              label="Current password"
              aside={<Link href={withEmail("/auth/forgot", account.email)} className="text-link">Forgot?</Link>}
              type={shown ? "text" : "password"}
              autoComplete="current-password"
              autoCapitalize="none"
              autoCorrect="off"
              spellCheck={false}
              required
              value={current}
              onChange={(e) => {
                setCurrent(e.target.value);
                setError(null);
              }}
              error={error?.field === "current" ? error.text : undefined}
              end={<ShowPassword shown={shown} onToggle={() => setShown(!shown)} />}
            />
          )}
          <Field id="password" label={first ? "Password" : "New password"}>
            <NewPasswordField
              value={next}
              onChange={(v) => {
                setNext(v);
                setError(null);
              }}
              email={account.email ?? ""}
              inputRef={nextField}
              error={error?.field === "password" ? error.text : undefined}
              help={PASSWORD_HELP}
            />
          </Field>
          {error && !error.field ? <p role="alert" className="mt-4 text-caption text-pretty text-bad-ink">{error.text}</p> : null}
          <Key ref={key} type="submit" className="mt-5" disabled={!ready} busy={busy}>{first ? "Set password" : "Change password"}</Key>
        </form>
      )}
      {room > 0 ? <div aria-hidden style={{ height: room }} /> : null}
    </main>
  );
}
