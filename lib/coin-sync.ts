/**
 * Coin reconciliation, run when a screen that shows the balance loads.
 *
 * Same shape as freeze-sync and for the same reason: the ledger is
 * derived from the recordings that exist, not incremented on an event, so a
 * dropped write, a second device or a recording that landed while the phone
 * was offline all heal on the next load instead of silently costing
 * someone a coin.
 */

import { fetchWholeLedger as fetchCoinLedger, grantCoins } from "./client-data";
import { balance, unpaidComebacks, unpaidDays, type CoinRow } from "./coins";
import { COINS_KEY, held, heldMark, hold, once } from "./held";

interface CoinSync {
  ledger: CoinRow[];
  balance: number;
  /** Days that just paid out, for the "+1" on the results screen. */
  granted: string[];
  /** Comeback days that just paid their 2 (#535), for the "+3". */
  cameBack: string[];
}

/**
 * The ledger and its balance as the last sync left them this visit
 * (lib/held.ts, #433): what You's count and its stage's pose open on.
 * The Shop never opens on it: a balance something is bought against is
 * read, not remembered. A payout is its own load's news, never held.
 */
export const heldCoins = (): CoinSync | null => held<CoinSync>(COINS_KEY) ?? null;

/**
 * Tab to tab inside a minute this hands back what the last sync held
 * (lib/held.ts `once`, #467): nothing is owed that was not owed a moment
 * ago, and a recording or a purchase drops it first.
 */
export function syncCoins(repDates: Date[]): Promise<CoinSync> {
  return once(COINS_KEY, () => runCoinSync(repDates));
}

async function runCoinSync(repDates: Date[]): Promise<CoinSync> {
  const mark = heldMark();
  // A failed first read rejects, so the caller draws the balance as
  // unread (a dash and a retry), never as zero.
  let ledger = await fetchCoinLedger();

  const owed = unpaidDays(repDates, ledger);
  let granted: string[] = [];
  if (owed.length > 0) {
    const written = await grantCoins(owed).catch(() => 0);
    if (written > 0) {
      granted = owed.slice(-written);
      ledger = await fetchCoinLedger().catch(() => ledger);
    }
  }

  /* The comeback's 2 (#535), one day per grant: the insert is one statement
     under row security, so a day the policy refuses must not sink the rest. */
  const comebacks = unpaidComebacks(repDates, ledger);
  const cameBack: string[] = [];
  for (const day of comebacks) {
    if ((await grantCoins([day], "comeback").catch(() => 0)) > 0) cameBack.push(day);
  }
  if (cameBack.length > 0) ledger = await fetchCoinLedger().catch(() => ledger);

  hold(COINS_KEY, { ledger, balance: balance(ledger), granted: [], cameBack: [] }, mark);
  return { ledger, balance: balance(ledger), granted, cameBack };
}
