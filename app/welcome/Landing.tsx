"use client";

import type { MouseEvent } from "react";
import { Wordmark } from "@/components/press/brand";
import { Flow } from "@/components/press/Flow";
import { KeyLink } from "@/components/press/Key";
import { Opening } from "@/components/press/Pitch";

/**
 * The way in. The server draws it, so it is on a phone seconds before its code
 * is, and "Get started" is a real link to a place on this page (`#hello`): a
 * press made in that gap is felt, sends the words away and leaves the key down,
 * all of it CSS, and the walk goes on from there the moment it wakes
 * (app/welcome/FirstRun.tsx). Nothing here waits for React, so nothing here may
 * need it.
 *
 * Sign in is a link to its own page, and is not drawn for somebody who is in
 * (lib/walk-boot.ts hides it before paint, `account` keeps it away after).
 */
export function Landing({ onStart, going = false, account = false, been = false }: { onStart?: () => void; /** on its way to the first line: the words have gone, and the key is still down */ going?: boolean; account?: boolean; /** come back to: it is simply there, and says nothing twice */ been?: boolean }) {
  return (
    <Flow id="hello" className="landing" data-wide="" data-going={going ? "" : undefined} data-sudden={been ? "" : undefined}>
      <div className="landing-top"><Wordmark size="var(--name, min(34px, 4.4cqh))" /></div>
      <Opening>Speaking practice that counts your ums.</Opening>
      <div className="shelf relative flex flex-col gap-2" data-ruled="" style={{ flex: "none", zIndex: 2 }}>
        <KeyLink href="#hello" aria-disabled={going || undefined} onClick={(e: MouseEvent) => { if (!onStart) return; e.preventDefault(); onStart(); }}>Get started</KeyLink>
        {account ? null : <KeyLink tone="plain" href="/signin" data-login="">Sign in</KeyLink>}
      </div>
    </Flow>
  );
}
