/**
 * You's reads, made while Today is open (#508, the speed audit's fix 12).
 *
 * You's first open of a visit used to wait on reads Today never made:
 * every XP event (its Level), the lexicon and the auth server's word on
 * whether the session is a guest's, each behind its own preflight (649 ms
 * from Today on mobile data, the slowest tap on the bar). Once Today's
 * own numbers are drawn and the phone is idle, Today asks for them into
 * what the visit holds (lib/held.ts), so the tap to You draws its first
 * frame from them and reads again behind it, as every other tab does.
 *
 * Only what is not already held is asked for, and `once` shares a read
 * already out, so this costs nothing on a return to Today; a recording
 * stored drops them (forgetRecordings), and the next Today asks again.
 *
 * Say it better has a row on You that says how far they have got, so its read is
 * one of them (the final pass of 18 Nov: You's first open from Today drew its
 * skeleton, check-held's "You, visit 1"). Its store is fetched only here,
 * at idle, so none of it joins Today's own first load; You itself still
 * reads it on mount, so a direct open, or You opened before Today drew,
 * never waits for this.
 *
 * The Shop's row says how many coins they have, so those are one too, worked out
 * from the recordings Today has just read (lib/coin-sync.ts, as You and the Shop
 * do it themselves), and fetched here at idle for the same reason.
 *
 * Their picture is the first thing on You, and until it is known whether there is a
 * photo it is an empty coin. So that is asked for here too, where it could be one
 * (lib/picture.ts `needsPhoto`): somebody who wears one of the others needs no photo.
 *
 * The lexicon is no longer one of them: #507 took You's lexicon section
 * away, and Say it better reads the coach's pairs itself (lib/say-store.ts
 * readPairs), so a read of it here was 100 rows no screen drew (the
 * review of the final pass, 18 Nov).
 */
import { localSessionState } from "./auth";
import { fetchXp, heldReps, heldXp } from "./client-data";
import { GUEST_KEY, held, heldMark, hold } from "./held";

export function warmYou(): void {
  if (heldXp() === null) void fetchXp().catch(() => {});
  void import("./say-store")
    .then((say) => (say.heldSay() === null ? say.fetchSay() : undefined))
    .catch(() => {});
  const reps = heldReps();
  if (reps) {
    void import("./coin-sync")
      .then((coins) => (coins.heldCoins() === null ? coins.syncCoins(reps.map((r) => new Date(r.created_at))) : undefined))
      .catch(() => {});
  }
  void Promise.all([import("./avatar-client"), import("./picture"), import("./picture-client")])
    .then(([photo, picture, phone]) => (photo.heldAvatar() === undefined && picture.needsPhoto(phone.deviceChoice(), null) ? photo.fetchAvatar() : undefined))
    .catch(() => {});
  if (held<boolean>(GUEST_KEY) === undefined) {
    const mark = heldMark();
    void localSessionState()
      .then((s) => {
        if (s.signedIn) hold(GUEST_KEY, s.anonymous, mark);
      })
      .catch(() => {});
  }
}
