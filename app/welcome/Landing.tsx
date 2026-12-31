"use client";

import Link from "next/link";
import type { MouseEvent } from "react";
import { Wordmark } from "@/components/press/brand";
import { Flow } from "@/components/press/Flow";
import { KeyLink } from "@/components/press/Key";
import { Counted, Opening } from "@/components/press/Pitch";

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
      {/* the name stands on the booth, in the booth's ink; on a computer it is over it, on the page (app/look/front.css) */}
      <div className="landing-top" data-dark=""><Wordmark size="var(--name, min(24px, 3.9cqh))" color="var(--name-ink, var(--ink))" /></div>
      <Opening>Speaking practice that counts your ums.</Opening>
      {/* what else it counts, and what was counted in the sentence over it: only the landing's, because About goes on to say the rest, and the page after this one says what comes next. All of it is there from the first frame, and only the count goes on */}
      <div className="landing-more">
        <p className="landing-line">It counts your pauses and your pace too.</p>
        <Counted />
      </div>
      <div className="shelf relative flex flex-col gap-2" style={{ flex: "none", zIndex: 2 }}>
        <KeyLink href="#hello" aria-disabled={going || undefined} data-held={going ? "" : undefined} onClick={(e: MouseEvent) => { if (!onStart) return; e.preventDefault(); onStart(); }}>Get started</KeyLink>
        {account ? null : <KeyLink tone="plain" href="/signin" data-login="">Sign in</KeyLink>}
      </div>
      {/* a computer's window has room for it, and somebody deciding has somewhere to go. On a phone there is one thing on the screen */}
      <nav aria-label="About Ethos" className="landing-foot"><Link href="/about" prefetch={false} className="text-link">What Ethos is</Link><Link href="/privacy" prefetch={false} className="text-link">Privacy</Link><Link href="/terms" prefetch={false} className="text-link">Terms</Link></nav>
    </Flow>
  );
}
