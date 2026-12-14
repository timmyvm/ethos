"use client";

import { useEffect, useRef, useState } from "react";
import { flushSync } from "react-dom";
import { ActionRow, Section } from "@/components/settings/Rows";
import { APPLE_BILLING, APPLE_SUBSCRIPTIONS_URL, readAppleBilling } from "@/lib/account-settings";
import { GUEST_SIGN_OUT_LINE } from "@/lib/auth";
import { manageSubscriptions } from "@/lib/native-store";
import { prefersReducedMotion } from "@/lib/prefs";

/**
 * Whether this account has an App Store plan that still bills: null
 * until read, then the answer (false when it cannot be read).
 */
export function useAppleBilling(): boolean | null {
  const [bills, setBills] = useState<boolean | null>(null);
  useEffect(() => {
    let live = true;
    void readAppleBilling().then((b) => live && setBills(b));
    return () => {
      live = false;
    };
  }, []);
  return bills;
}

/** Apple's own subscriptions: the store's sheet in the app, Apple's page anywhere else. */
export async function openAppleSubscriptions(): Promise<void> {
  const shown = await manageSubscriptions().catch(() => ({ status: "unavailable" as const }));
  if (shown.status !== "shown") window.location.href = APPLE_SUBSCRIPTIONS_URL;
}

/**
 * A guest login's Sign out (docs/guest-login.md), on Settings and on
 * Settings, Account: signing out deletes the account, and the line under
 * the row says so first. When the account has an App Store plan that
 * still bills (plan C2, [DEL]), Ethos cannot cancel it, so the line adds
 * that it keeps billing, Manage subscription stands beside Sign out, and
 * Sign out asks once before it deletes, its way back first and focused
 * (#445). Without one, Sign out is the one tap it always was.
 */
export function GuestSignOut({ onLeave }: { onLeave: () => Promise<void> }) {
  const bills = useAppleBilling();
  const [asking, setAsking] = useState(false);
  const [leaving, setLeaving] = useState(false);
  const door = useRef<HTMLButtonElement>(null);
  const keep = useRef<HTMLButtonElement>(null);
  const card = useRef<HTMLDivElement>(null);

  async function leave() {
    setLeaving(true);
    await onLeave();
  }
  function ask() {
    flushSync(() => setAsking(true));
    keep.current?.focus({ preventScroll: true });
    card.current?.scrollIntoView({ block: "nearest", behavior: prefersReducedMotion() ? "auto" : "smooth" });
  }
  function back() {
    flushSync(() => setAsking(false));
    door.current?.focus({ preventScroll: true });
  }

  return (
    <Section footer={bills ? `${GUEST_SIGN_OUT_LINE} ${APPLE_BILLING.guest}` : GUEST_SIGN_OUT_LINE}>
      {bills && <ActionRow label={APPLE_BILLING.manage} onClick={() => void openAppleSubscriptions()} center />}
      {!asking ? (
        <ActionRow
          buttonRef={door}
          label={leaving ? "Signing out…" : "Sign out"}
          onClick={() =>
            void (async () => {
              /* Not read yet: read it now, so a plan that bills is never left unsaid. */
              const b = bills ?? (await readAppleBilling());
              if (b) ask();
              else await leave();
            })()
          }
          disabled={leaving}
          center
        />
      ) : (
        <div ref={card} className="group-row scroll-mb-[var(--nav-clear)] scroll-mt-16 py-4">
          <p className="text-read text-pretty text-stone-800">
            This guest account and its recordings are deleted. Its App Store plan keeps billing until you cancel it with Apple.
          </p>
          {/* The way back leads, as every confirm on the phone does (#445). */}
          <div className="mt-3 flex gap-2">
            <button
              ref={keep}
              type="button"
              onClick={back}
              disabled={leaving}
              className="press font-display min-h-11 flex-1 rounded-tap border border-edge bg-ground px-4 py-2.5 text-row disabled:opacity-60"
            >
              Keep signed in
            </button>
            <button
              type="button"
              onClick={() => void leave()}
              disabled={leaving}
              className="press font-display min-h-11 flex-1 rounded-tap border border-edge bg-ground px-4 py-2.5 text-row text-destructive disabled:opacity-60"
            >
              {leaving ? "Signing out…" : "Delete and sign out"}
            </button>
          </div>
        </div>
      )}
    </Section>
  );
}
