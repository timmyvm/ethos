"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useRef, useState, type FormEvent } from "react";
import { AuthPage } from "@/components/auth/AuthPage";
import { NewPasswordField, PASSWORD_HELP, ShowPassword, passwordWants, useHidOnSubmit } from "@/components/NewPassword";
import { Key } from "@/components/press/Key";
import { Address } from "@/components/settings/Address";
import { useTheirAccount } from "@/components/settings/useTheirAccount";
import { Field } from "@/components/ui/Field";
import { newPassword } from "@/lib/account-news";
import { changePassword, waysNow } from "@/lib/account-settings";
import { withEmail } from "@/lib/auth";
import { backRetraces, goBack } from "@/lib/back";
import { passwordState } from "@/lib/password";

const BACK = { href: "/settings/account", label: "Your account" };

/**
 * Password: change it, with the one they have now checked first; or, for an account that
 * has only ever signed in with Google or Apple, its first one (lib/account-settings.ts).
 * It is the page every form has, and the new one is the sign-up's own field. Once it is
 * done they are back on their account, and the row they pressed says so: a page that only
 * said "done" would be one more to leave.
 */
export default function PasswordPage() {
  const { account, email } = useTheirAccount();
  const router = useRouter();
  const [current, setCurrent] = useState("");
  const [next, setNext] = useState("");
  const [busy, setBusy] = useState(false);
  const [wrong, setWrong] = useState<{ text: string; field: "current" | "password" } | null>(null);
  const currentField = useRef<HTMLInputElement>(null);
  const nextField = useRef<HTMLInputElement>(null);
  const [shown, setShown] = useHidOnSubmit(currentField);
  const back = () => { if (backRetraces(BACK.href)) goBack(); else router.push(BACK.href); };

  const first = !!account && !account.password;
  const good = passwordState(next, email ?? "") === "good";

  // The field at fault takes the cursor back.
  useEffect(() => { if (wrong) (wrong.field === "current" ? currentField : nextField).current?.focus(); }, [wrong]);

  async function submit(e: FormEvent) {
    e.preventDefault();
    if (!good || busy || !email || (!first && current === "")) return;
    setBusy(true);
    setWrong(null);
    const r = await changePassword({ email, current: first ? undefined : current, next });
    if (r.ok) { newPassword(); return back(); }
    setBusy(false);
    setWrong({ text: r.error ?? "That didn’t go through. Try again.", field: r.field ?? "password" });
  }

  return (
    <AuthPage
      title="Password"
      line={first ? <>You sign in with {waysNow(account)} now. With a password, <Address strong>{email ?? ""}</Address> works too.</> : undefined}
      onBack={back}
      onSubmit={submit}
      busy={account === undefined}
      foot={
        <>
          <Key type="submit" wants={!first && current === "" ? "Write the one you have" : passwordWants(next, email ?? "")} disabled={account === undefined || !good || (!first && current === "")} busy={busy}>
            {first ? "Set password" : "Change password"}
          </Key>
          {/* after the key, so that Tab goes from box to box and then to the key, and drawn under the last box, as where they sign in (components/AuthForm.tsx) */}
          {first ? null : <p className="auth-under"><Link href={withEmail("/auth/forgot", email)} className="text-link">Forgot the one you have?</Link></p>}
        </>
      }
    >
      {/* The account's email, for a password manager to file the new one under. */}
      <input type="email" name="username" autoComplete="username" value={email ?? ""} readOnly hidden />
      {first ? null : (
        <Field
          ref={currentField}
          id="current-password"
          name="current-password"
          label="The one you have now"
          type={shown ? "text" : "password"}
          autoComplete="current-password"
          autoCapitalize="none"
          autoCorrect="off"
          spellCheck={false}
          required
          value={current}
          onChange={(e) => { setCurrent(e.target.value); setWrong(null); }}
          error={wrong?.field === "current" ? wrong.text : undefined}
          end={<ShowPassword shown={shown} onToggle={() => setShown(!shown)} />}
        />
      )}
      <Field id="password" label="New password">
        <NewPasswordField
          value={next}
          onChange={(v) => { setNext(v); setWrong(null); }}
          email={email ?? ""}
          inputRef={nextField}
          error={wrong?.field === "password" ? wrong.text : undefined}
          help={PASSWORD_HELP}
        />
      </Field>
    </AuthPage>
  );
}
