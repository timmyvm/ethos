"use client";

import { useRouter } from "next/navigation";
import { useEffect, useRef, useState, type FormEvent } from "react";
import { AuthPage } from "@/components/auth/AuthPage";
import { Inbox } from "@/components/auth/Inbox";
import { Key } from "@/components/press/Key";
import { Address } from "@/components/settings/Address";
import { useTheirAccount } from "@/components/settings/useTheirAccount";
import { Field } from "@/components/ui/Field";
import { changeEmail } from "@/lib/account-settings";
import { SETTINGS_ACCOUNT, type AuthResult } from "@/lib/auth";
import { WENT_AGAIN } from "@/lib/auth-words";
import { backRetraces, goBack } from "@/lib/back";
import { useSocialBrowser } from "@/lib/use-in-app";

const BACK = { href: "/settings/account", label: "Your account" };

/**
 * Change email: one field, on the page every form has (components/auth/AuthPage.tsx). The
 * auth server keeps the old address until the link it sends is opened, so what comes after
 * is the page that opens their inbox (components/auth/Inbox.tsx), and it never says that
 * anything has changed.
 */
export default function ChangeEmailPage() {
  const { email: now } = useTheirAccount();
  const router = useRouter();
  const inside = useSocialBrowser() !== null;
  const [email, setEmail] = useState("");
  const [busy, setBusy] = useState(false);
  const [wrong, setWrong] = useState<string | null>(null);
  const [sent, setSent] = useState<{ to: string; at: number; note?: string } | null>(null);
  const field = useRef<HTMLInputElement>(null);
  const back = () => { if (backRetraces(BACK.href)) goBack(); else router.push(BACK.href); };

  // The one field is the one at fault: the cursor goes back into it.
  useEffect(() => { if (wrong) field.current?.focus(); }, [wrong]);

  async function submit(e: FormEvent) {
    e.preventDefault();
    if (busy || email.trim() === "") return;
    setBusy(true);
    setWrong(null);
    const r = await changeEmail(email, now);
    setBusy(false);
    if (r.ok) setSent({ to: email.trim(), at: Date.now(), note: r.note });
    else setWrong(r.error ?? "That didn’t go through. Try again.");
  }

  if (sent) {
    return (
      <Inbox
        to={sent.to}
        onFix={() => { setWrong(null); setSent(null); }}
        note={sent.note}
        asked={sent.at}
        onAgain={async (): Promise<AuthResult> => changeEmail(sent.to, now)}
        went={WENT_AGAIN.letter}
        onward={{ href: SETTINGS_ACCOUNT, label: "Back to your account" }}
        inside={inside}
        onBack={back}
      >
        {now ? <>Your email changes when you open it. If <Address strong>{now}</Address> gets one too, open both.</> : "Your email changes when you open it."}
      </Inbox>
    );
  }

  return (
    <AuthPage
      title="Change email"
      line={now ? <>You sign in with <Address strong>{now}</Address> now.</> : undefined}
      onBack={back}
      onSubmit={submit}
      foot={<Key type="submit" wants="Write your email" disabled={email.trim() === ""} busy={busy}>Send the link</Key>}
    >
      <Field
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
        onChange={(e) => { setEmail(e.target.value); setWrong(null); }}
        placeholder="you@email.com"
        help={<span className="said-here" />}
        error={wrong ? <span className="said-here">{wrong}</span> : undefined}
      />
    </AuthPage>
  );
}
