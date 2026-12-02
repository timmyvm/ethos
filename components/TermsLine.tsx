import Link from "next/link";

/**
 * What creating an account agrees to (#543, future.md Next up 6; #446 put
 * the two pages a tap away and left the sentence to be worded). Under the
 * account asks at sign-up and in the introduction, and it must stand
 * before money is taken. The two names are links in the sentence, each
 * with a 44pt tap height that does not move the line (padding cancelled
 * by an equal negative margin), and each comes back to the ask it left
 * (lib/legal-href.ts).
 */
export const TERMS_LINE = "By creating an account, you agree to the Terms and Privacy Policy.";

const LINK = "-my-3 inline-block py-3 font-semibold text-ink underline decoration-stone-300 underline-offset-2";

export function TermsLine({ termsHref, privacyHref, className = "" }: { termsHref: string; privacyHref: string; className?: string }) {
  return (
    <p data-terms-line className={`text-caption text-balance text-stone-500 ${className}`}>
      By creating an account, you agree to the{" "}
      <Link href={termsHref} className={LINK}>
        Terms
      </Link>{" "}
      and{" "}
      <Link href={privacyHref} className={LINK}>
        Privacy Policy
      </Link>
      .
    </p>
  );
}
