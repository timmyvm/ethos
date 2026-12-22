"use client";

import Link from "next/link";
import { useEffect } from "react";
import { ACTION_CLASS } from "@/components/LessonScreen";
import { testerBoundary } from "@/lib/tester-signal";
import { problemMailto } from "@/content/settings-help";

/**
 * Something broke. Say so plainly and give one way forward, in the same
 * register as a failed recording: the cause in the title, one human line
 * about speech, then where the recordings stand. No apology theatre, no
 * cartoon sadness.
 */
export default function Error({
  error,
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  useEffect(() => {
    console.error(error);
    // A tester on consent version 3: what broke, and where (a no-op for
    // everyone else, lib/tester-signal.ts).
    testerBoundary(error, error.digest);
  }, [error]);

  return (
    <main className="flex min-h-dvh flex-col items-center justify-center px-5 text-center">
      <h1 className="font-display text-title">That screen didn&apos;t load</h1>
      <p className="mt-2 max-w-[300px] text-body leading-relaxed text-stone-500">
        It lost its place mid-sentence. Your recordings are safe.
      </p>
      {/* A person to tell, with what they need (the premium-states plan,
          P4; B13): the reference goes in the mail's body, so nobody has to
          copy a code off the screen. */}
      {error.digest && (
        <a
          data-look="error-email"
          href={problemMailto(`the error screen, reference ${error.digest}`)}
          className="text-link press mt-3 inline-flex min-h-11 items-center"
        >
          Email us this reference
        </a>
      )}
      <button onClick={reset} className={`${ACTION_CLASS} mt-7 max-w-[300px]`}>
        Try again
      </button>
      <Link
        href="/"
        className="text-link press mt-3 inline-flex min-h-11 items-center"
      >
        Back to today
      </Link>
    </main>
  );
}
