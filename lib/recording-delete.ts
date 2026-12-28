/**
 * One recording, deleted from its own page (app/rep/[id]). The page takes it off the
 * screen at once and offers it back for a few seconds, and only when that offer has gone
 * is this called, so an undo is never a thing put back: it is a thing that never went.
 *
 * What was said was "Deleted", so it is a promise and not a request. It is written down
 * when they press (lib/going.ts), and until the server has done it, it is owed: asked again
 * when Ethos is next open or the network is back (components/DeleteOwed.tsx), for the
 * account that asked and no other. The one thing that takes it back is the server saying
 * no, and then the recording is back in the Log and they are told.
 */

import { clearPhone, clearTakes } from "./clear-phone";
import { beginGoing, going, hasGone, isDeleted, isOffering, letGo, refuse, stopGoing } from "./going";
import { phoneAccount, phoneToken } from "./held";
import { isNativeApp } from "./native";
import { supabaseBrowser } from "./supabase-browser";

export type Deleted =
  | { ok: true }
  /** nobody has said yes or no: it is still owed */
  | { ok: false; owed: true }
  /** the server would not: it is back, and this is shown as it is */
  | { ok: false; owed?: undefined; error: string };

const asking = new Map<string, Promise<Deleted>>();

/** The offer has gone, or they have left it standing. Asked twice, it is asked once. */
export function deleteRecording(id: string): Promise<Deleted> {
  const now = asking.get(id);
  if (now) return now;
  if (!isDeleted(id)) beginGoing(id);
  letGo(id);
  const answer = ask(id).finally(() => asking.delete(id));
  asking.set(id, answer);
  return answer;
}

async function ask(id: string): Promise<Deleted> {
  const it = going().find((g) => g.id === id);
  /* As the phone holds it, before anything is waited for: a page that is being left never runs what comes after. */
  let [token, me] = [phoneToken(), phoneAccount()];
  if (!token) {
    const session = (await supabaseBrowser()?.auth.getSession().catch(() => null))?.data.session;
    [token, me] = [session?.access_token ?? null, session?.user?.id ?? null];
  }
  if (!token || (it && it.of !== null && it.of !== me)) return { ok: false, owed: true };
  /* What was said in it goes now, whatever comes back: the sentence tomorrow would open on, the words they looked up, and a copy of it still waiting to send. */
  clearPhone("recording", true);
  void clearTakes({ sent: it?.sent });
  let res: Response;
  try {
    res = await fetch(`/api/recordings/${encodeURIComponent(id)}`, { method: "DELETE", headers: { Authorization: `Bearer ${token}` }, keepalive: true });
  } catch {
    return { ok: false, owed: true };
  }
  const body = (await res.json().catch(() => null)) as { error?: string } | null;
  /* 404 is one that could never have been there. A sign-in that has run out, and a gateway with nothing to say, are not a no. */
  if (!res.ok && res.status !== 404) {
    if (res.status === 401 || !body?.error) return { ok: false, owed: true };
    stopGoing(id);
    return { ok: false, error: body.error };
  }
  hasGone(id);
  clearPhone("recording");
  rebook();
  return { ok: true };
}

/** The app has a month of reminders booked, and each has the last recording's numbers in it. */
export function rebook(): void {
  if (isNativeApp()) void import("./native-reminders").then((m) => m.reschedule()).catch(() => {});
}

/** Longer than an offer stands on another tab (components/ui/Toast.tsx). Past it, the page that made it has gone. */
export const OFFER_MS = 60_000;

/** Everything still owed for whoever is here, one after another: not one a page is still offering back. */
export async function finishOwed(now = Date.now()): Promise<void> {
  const me = phoneAccount();
  for (const g of going()) {
    if ((g.of !== null && g.of !== me) || isOffering(g.id) || (g.offered && now - g.at < OFFER_MS)) continue;
    const r = await deleteRecording(g.id);
    if (!r.ok && !r.owed) refuse(g.id);
  }
}
