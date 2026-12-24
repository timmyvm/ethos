"use client";

import { useEffect, useState } from "react";
import { Key } from "@/components/press/Key";
import { Confirm } from "@/components/ui/Confirm";
import { APPLE_BILLING, APPLE_SUBSCRIPTIONS_URL, readAppleBilling } from "@/lib/account-settings";
import { GUEST_SIGN_OUT_LINE } from "@/lib/auth";
import { manageSubscriptions } from "@/lib/native-store";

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

/** Apple's own subscriptions: the store's sheet in the app, Apple's page where it cannot open. `beside`: in a tab of its own, so what is on this page stays. */
export async function openAppleSubscriptions({ beside = false }: { beside?: boolean } = {}): Promise<void> {
  const shown = await manageSubscriptions().catch(() => ({ status: "unavailable" as const }));
  if (shown.status === "shown") return;
  if (beside) window.open(APPLE_SUBSCRIPTIONS_URL, "_blank", "noopener,noreferrer");
  else window.location.href = APPLE_SUBSCRIPTIONS_URL;
}

/**
 * A guest login's Sign out (docs/guest-login.md), on Settings and on its Account
 * page. Nobody can sign in to that account again, so signing out deletes it. The
 * line under the key says so before it is pressed, and pressing it asks, because
 * what goes is every recording on it. Ethos cannot cancel an App Store plan
 * (plan C2, [DEL]): one that still bills is named under the key and again in the
 * asking, with Manage subscription beside it.
 */
export function GuestSignOut({ onLeave }: { onLeave: () => Promise<void> }) {
  const known = useAppleBilling();
  const [bills, setBills] = useState(false);
  const [asking, setAsking] = useState(false);
  const [reading, setReading] = useState(false);
  const billing = known ?? bills;

  async function ask() {
    /* Not read yet: read it now, so a plan that bills is never left unsaid. */
    if (known === null) {
      setReading(true);
      setBills(await readAppleBilling());
      setReading(false);
    }
    setAsking(true);
  }

  return (
    <div className="mt-8">
      <Key tone="plain" danger busy={reading} onClick={() => void ask()}>Sign out</Key>
      <p className="go-foot">{billing ? `${GUEST_SIGN_OUT_LINE} ${APPLE_BILLING.guest}` : GUEST_SIGN_OUT_LINE}</p>
      {billing ? <Key tone="plain" className="mt-3" onClick={() => void openAppleSubscriptions()}>{APPLE_BILLING.manage}</Key> : null}
      {asking ? (
        <Confirm
          title="This guest account"
          goes="The account, and every recording on it."
          stays={billing ? APPLE_BILLING.guest : undefined}
          final="There’s no signing back in."
          action="Delete and sign out"
          keep="Keep signed in"
          onYes={() => onLeave()}
          onClose={() => setAsking(false)}
        />
      ) : null}
    </div>
  );
}
