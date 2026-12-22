/**
 * The server's lines that end on the way to an account, in a module the
 * browser can import (lib/rate-limit.ts and lib/guest-minutes.ts are the
 * server's: they reach the database). The recorder reads them back off
 * a refusal (lib/take-outcome.ts) to know when the tap is Create an
 * account, so the words and the tap can never drift apart.
 */

/** What a guest can do about a shared limit: an account counts on its own (#409). */
export const ACCOUNT_WAY = "Create an account to keep going.";

/** A guest's file over GUEST_MAX_BYTES (lib/guest-minutes.ts), as /api/analyze answers it (413, `tooBig`). */
export const GUEST_TOO_BIG_COPY = "Without an account, a recording can be up to 4 MB. Create an account to send a longer one.";
