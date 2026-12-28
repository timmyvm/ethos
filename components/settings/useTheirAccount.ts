"use client";

import { useRouter } from "next/navigation";
import { useEffect, useLayoutEffect, useState } from "react";
import { NAME_PAGE } from "@/lib/account-gate";
import type { AccountView } from "@/lib/account-settings";
import { fetchRepSpine, heldSpine } from "@/lib/client-data";
import { isOnRecord } from "@/lib/life";
import { phoneUser } from "@/lib/phone-session";
import { useAccount } from "@/lib/use-account";

/**
 * Whose account this is, for the pages about one. Its address is there on the first frame,
 * from the session this phone holds. Somebody with none has nothing here to change, so they
 * are on the page that makes one: the record they write their name on where there is a
 * recording for it (app/welcome/name), and the form where there is not. Leaving either comes
 * back to Settings, and never to the page that would send them there again.
 */
export function useTheirAccount(): { account: AccountView | undefined; email: string | null; reread: () => void } {
  const { account, reread } = useAccount();
  const [here, setHere] = useState<string | null>(null);
  useLayoutEffect(() => setHere(phoneUser()?.email ?? null), []);
  const router = useRouter();
  const nobody = !!account && account.kind !== "account";
  useEffect(() => {
    if (!nobody) return;
    let live = true;
    const go = (recorded: boolean) => { if (live) router.replace(recorded ? `${NAME_PAGE}?next=/settings` : "/signup?next=/settings"); };
    const held = heldSpine();
    if (held?.some(isOnRecord)) go(true);
    else fetchRepSpine().then((rows) => go(rows.some(isOnRecord)), () => go(false));
    return () => { live = false; };
  }, [nobody, router]);
  return { account: nobody ? undefined : account, email: account?.email ?? here, reread };
}
