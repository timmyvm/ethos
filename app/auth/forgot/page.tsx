"use client";

import { useRouter } from "next/navigation";
import { useEffect, useRef, useState, type FormEvent } from "react";
import { flushSync } from "react-dom";
import { AuthPage } from "@/components/auth/AuthPage";
import { Inbox } from "@/components/auth/Inbox";
import { Key } from "@/components/press/Key";
import { Address } from "@/components/settings/Address";
import { Field } from "@/components/ui/Field";
import { emailFrom, sendReset, withEmail } from "@/lib/auth";
import { LETTER, WENT_AGAIN } from "@/lib/auth-words";
import { goBack, pathUnder } from "@/lib/back";
import { curly } from "@/lib/typeset";
import { AGAIN_MS } from "@/lib/use-seconds-left";

/**
 * When each address was last asked for here (ms). The same one again inside its minute goes
 * back to the letter that is on its way, and nothing is asked: the auth server turns only an
 * address with an account away, so its answer would have told.
 */
const asked = new Map<string, number>();

/**
 * A forgotten password: their email, and a link to set a new one. The page never
 * says whether that email has an account, so nobody can use it to find out: every
 * address gets the same words, the same letter and the same minute under it.
 */
export default function ForgotPage() {
  const router = useRouter();
  const [email, setEmail] = useState("");
  const [busy, setBusy] = useState(false);
  const [sent, setSent] = useState<{ to: string; at: number } | null>(null);
  /** `here`: it is the address that is wrong. A lost signal is no fault of the field's, so it is not marked. */
  const [error, setError] = useState<{ line: string; here: boolean } | null>(null);
  const field = useRef<HTMLInputElement>(null);

  // The field at fault takes the cursor back.
  useEffect(() => {
    if (error?.here) field.current?.focus();
  }, [error]);

  /* Forgot? carries the address that was typed (#426): it is filled, never typed twice. Read after mount. */
  useEffect(() => {
    const carried = emailFrom(window.location.search);
    if (carried) setEmail((typed) => typed || carried);
  }, []);

  async function submit(e: FormEvent) {
    e.preventDefault();
    const to = email.trim();
    if (busy || to === "") return;
    setError(null);
    const last = asked.get(to.toLowerCase()) ?? 0;
    if (Date.now() - last < AGAIN_MS) return setSent({ to, at: last });
    setBusy(true);
    const result = await send(to);
    setBusy(false);
    if (!result.ok) return setError({ line: result.error ?? "That didn’t go through. Try again.", here: result.field === "email" });
    /* A phone may load this page again while they are in Mail: the address is still in its field then. */
    window.history.replaceState({ ...window.history.state }, "", withEmail(window.location.pathname, to));
    setSent({ to, at: Date.now() });
  }

  async function send(to: string) {
    const result = await sendReset(to);
    if (result.ok) asked.set(to.toLowerCase(), Date.now());
    return result;
  }

  if (sent) {
    return (
      <Inbox subject={LETTER.reset} asked={sent.at} onAgain={() => send(sent.to)} went={WENT_AGAIN.reset} onBack={() => setSent(null)} action={{ href: withEmail("/signin", sent.to), label: "Back to sign in" }}>
        If <Address onFix={() => { flushSync(() => setSent(null)); field.current?.focus(); }}>{sent.to}</Address> has an Ethos account, a link to set a new password is on its way.
      </Inbox>
    );
  }
  return (
    <AuthPage title="Forgot your password?" line="We’ll send you a link to set a new one." onBack={() => (pathUnder() ? goBack() : router.push("/signin"))}>
      <form onSubmit={submit} noValidate className="flex-none" style={{ marginTop: "min(22px, 2.6cqh)" }}>
        <Field
          ref={field}
          id="email"
          name="email"
          label="Email"
          type="email"
          autoComplete="username"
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
          error={error?.here ? curly(error.line) : undefined}
        />
        {error && !error.here ? <p role="alert" id="form-error" className="pt-2 text-caption text-pretty text-bad-ink">{curly(error.line)}</p> : null}
        <Key type="submit" className="mt-5" disabled={email.trim() === ""} busy={busy}>Send me the link</Key>
      </form>
    </AuthPage>
  );
}
