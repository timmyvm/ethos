"use client";

import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { Suspense, type ReactNode } from "react";
import { BackLink, ScreenHeader } from "@/components/ui/ScreenHeader";
import { authHref, useNextPath } from "@/lib/use-paywall-return";

/**
 * The way back off the marketing pages (marketing-2, marketing-3).
 *
 * /about, /privacy and /terms are the acquisition pages a stranger
 * reads, and also three rows in Settings (#283). A stranger's way on is
 * Sign in, and their way back from the legal pages is the landing page;
 * somebody inside the app came from Settings and wants to go back
 * there. Settings links in with `?from=settings` (or the page under it
 * that linked, `SETTINGS_ORIGINS`), and that is the only thing these
 * pages read.
 *
 * The two account asks link to Privacy and Terms too (#446,
 * lib/legal-href.ts). Their back is the ask that was left, with the
 * `next` it was carrying: `from=signup`, and `from=welcome`, which is
 * "Put your name on it" (app/welcome/name).
 *
 * Read here, in a client component under Suspense, so the pages stay
 * statically rendered: an async `searchParams` in the page would make
 * all three dynamic for the sake of one link. The static HTML is the
 * stranger's version (each page passes it as the Suspense fallback),
 * and somebody from Settings gets their back in the same slot once the
 * page hydrates, at the same height, so nothing below it moves.
 */
const ORIGINS = ["settings", "settings-data", "settings-stored", "settings-help", "signup", "welcome"] as const;
type Origin = (typeof ORIGINS)[number];

/**
 * The Settings pages that link here, each the back of the page it opens
 * (#479 review): Privacy from Privacy and data and from What Ethos
 * keeps, About from Help. Back
 * retraces (#442), so the parent is the page left, not Settings' index.
 */
const SETTINGS_ORIGINS = {
  settings: { href: "/settings", label: "Settings" },
  "settings-data": { href: "/settings/data", label: "Privacy and data" },
  "settings-stored": { href: "/settings/data/stored", label: "What Ethos keeps" },
  "settings-help": { href: "/settings/help", label: "Help" },
} as const;
type SettingsOrigin = keyof typeof SETTINGS_ORIGINS;

function useOrigin(): Origin | null {
  const from = useSearchParams().get("from");
  return (ORIGINS as readonly string[]).includes(from ?? "") ? (from as Origin) : null;
}

/** The Settings page this one was opened from, or null. */
function useFromSettings(): SettingsOrigin | null {
  const origin = useOrigin();
  return origin !== null && origin in SETTINGS_ORIGINS ? (origin as SettingsOrigin) : null;
}

/**
 * About's top row. From Settings: the back, on the leading edge where
 * every back in the app sits (BackLink's own geometry), and nothing
 * else. Otherwise: the stranger's row the page hands in (the wordmark
 * and Sign in).
 */
export function MarketingBack({ stranger }: { stranger: ReactNode }) {
  const from = useFromSettings();
  if (!from) return stranger;
  return (
    <div className="flex min-h-11 items-center">
      <BackLink href={SETTINGS_ORIGINS[from].href} label={SETTINGS_ORIGINS[from].label} />
    </div>
  );
}

/**
 * What only a stranger reads: About's sign-up asks ("Take the floor").
 * Somebody who opened About from Settings already has an account, so
 * the page asks them for none (review fix F3). Under Suspense with the
 * stranger's version as its fallback, as MarketingBack is.
 */
export function StrangerOnly({ children }: { children: ReactNode }) {
  return (
    <Suspense fallback={children}>
      <WhenStranger>{children}</WhenStranger>
    </Suspense>
  );
}

function WhenStranger({ children }: { children: ReactNode }) {
  return useFromSettings() ? null : <>{children}</>;
}

/** The legal pages' header: back to Settings from inside the app, to the ask
    that was left, or to `back` (the landing page) for everyone else. */
export function MarketingHeader({ title, back }: { title: string; back: { href: string; label: string } }) {
  const origin = useOrigin();
  const settings = useFromSettings();
  const next = useNextPath();
  return (
    <ScreenHeader
      title={title}
      back={
        settings
          ? { ...SETTINGS_ORIGINS[settings] }
          : origin === "signup"
            ? { href: authHref("signup", next), label: "Back" }
            : origin === "welcome"
              ? { href: authHref("signup", next).replace(/^\/signup/, "/welcome/name"), label: "Back" }
              : back
      }
    />
  );
}

/**
 * A link between the three pages that keeps `?from=settings`, so
 * somebody who opened About from Settings and then read the terms
 * still has Settings as their way back. (From an account ask the legal
 * pages are a step off it and back; they do not carry it between them.)
 */
export function MarketingLink({
  href,
  className,
  children,
}: {
  href: string;
  className?: string;
  children: ReactNode;
}) {
  return (
    <Suspense
      fallback={
        <Link href={href} className={className}>
          {children}
        </Link>
      }
    >
      <KeepFrom href={href} className={className}>
        {children}
      </KeepFrom>
    </Suspense>
  );
}

function KeepFrom({
  href,
  className,
  children,
}: {
  href: string;
  className?: string;
  children: ReactNode;
}) {
  const fromSettings = useFromSettings();
  return (
    <Link href={fromSettings ? `${href}?from=${fromSettings}` : href} className={className}>
      {children}
    </Link>
  );
}
