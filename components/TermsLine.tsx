"use client";

import Link from "next/link";
import { openOver } from "@/lib/open-over";

const LINK = "-my-3 inline-block py-3 font-semibold text-ink underline decoration-go decoration-2 underline-offset-4";

/**
 * What they agree to by going on, in the two places they do: under every account
 * ask, and where the first recording begins, which comes before any account.
 * There both pages open over the one they are on, so nothing they have said is
 * left behind, and it is one line of several, as tall as the others.
 */
export function TermsLine({ doing = "creating an account", termsHref = "/terms", privacyHref = "/privacy", within = false, className = "" }: { doing?: "creating an account" | "recording"; termsHref?: string; privacyHref?: string; /** in a paragraph that is there already: under a field, where what is wrong would stand */ within?: boolean; className?: string }) {
  const read = (href: string, name: string) =>
    doing === "recording"
      ? <a href={href} target="_blank" rel="noopener" onClick={openOver} className={LINK}>{name}</a>
      : <Link href={href} className={LINK}>{name}</Link>;
  const says = <>By {doing}, you agree to the {read(termsHref, "Terms")} and {read(privacyHref, "Privacy Policy")}.</>;
  if (within) return <span data-terms-line className="block text-balance">{says}</span>;
  return <p data-terms-line className={`${doing === "recording" ? "" : "text-caption "}text-balance text-ink-2 ${className}`}>{says}</p>;
}
