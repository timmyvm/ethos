"use client";

import Link from "next/link";
import { AuthForm } from "@/components/AuthForm";
import { createAccount } from "@/lib/auth";
import { TermsLine } from "@/components/TermsLine";
import { legalHref } from "@/lib/legal-href";
import { authHref, useNextPath } from "@/lib/use-paywall-return";

/**
 * Sign-up (§0.2): Google, or email and password (Google since 27 Aug).
 *
 * Reached from the "save your progress" gate, which only ever appears
 * after a recording has landed (DECISIONS #15). Nobody is asked to make
 * an account before the product has worked once.
 *
 * The title claims what was earned only when there is something on this
 * device to keep; AuthForm decides that once its reads are in, so the
 * title never changes after it is drawn (auth-12).
 */
export default function SignUpPage() {
  // A paywall's account ask comes back through here (lib/use-paywall-return.ts).
  const next = useNextPath();
  return (
    <AuthForm
      mode="signup"
      title="Create your account"
      progressTitle="Keep what you've earned"
      submitLabel="Create my account"
      onSubmit={createAccount}
      footer={
        <>
          <p className="text-caption text-stone-500">
            Already have one?{" "}
            <Link
              href={authHref("signin", next)}
              className="text-link press inline-flex min-h-11 items-center px-1 text-terracotta-700"
            >
              Sign in
            </Link>
          </p>
          {/* #446, #543: what an account agrees to, in a sentence whose
              two names open the pages, before it is made. */}
          <TermsLine
            className="mt-2 text-center"
            termsHref={legalHref("/terms", "signup", next)}
            privacyHref={legalHref("/privacy", "signup", next)}
          />
        </>
      }
    />
  );
}
