/**
 * POST /api/bring { guest }: what a guest recorded, given to the account they have
 * just signed in to (lib/bring-guest.ts; the phone's half is lib/bring.ts).
 *
 * The account is the Authorization's and the guest is the body's access token, both the
 * sessions this phone holds or held a moment ago, so both are proof. The auth server says
 * who each of them is, and nothing happens unless one is an account, the other is a guest
 * and they are two people:
 *
 *   200 { recordings, score, emptied }  it has come. `emptied` false: ask again, there is a
 *                                       guest's login left over with nothing on it
 *   401                                 the account's session has lapsed
 *   409                                 not a guest: they have an account of their own by now
 *   410                                 nobody the auth server knows by that token. It has
 *                                       lapsed (the phone asks for another) or they have gone
 *   423                                 another tab is already at it
 *   429, 502, 503                       not now. Nothing has moved, and the phone asks again
 *
 * A slot is taken before the guest is looked at, per address and per account, at the
 * account's rate (10 an hour, 30 a day), and given back when it went through.
 */

import { NextRequest, NextResponse } from "next/server";
import { bringGuest } from "@/lib/bring-guest";
import { resolveAuthHeader, supabaseAdmin } from "@/lib/db";
import { clientIp, consumeRateLimit, limitMessage, refundRateLimit } from "@/lib/rate-limit";

export const runtime = "nodejs";
export const maxDuration = 60;

const no = (status: number, error: string) => NextResponse.json({ error }, { status, headers: { "Cache-Control": "no-store" } });
const NOT_NOW = "Your recordings didn’t come along yet. They’re safe, and Ethos tries again when it next opens.";

export async function POST(req: NextRequest) {
  const account = await resolveAuthHeader(req.headers.get("authorization")).catch(() => ({ kind: "unavailable" }) as const);
  if (account.kind === "unavailable") return no(503, NOT_NOW);
  if (account.kind !== "user") return no(401, "You’re signed out. Sign in, then try again.");
  if (account.user.anonymous) return no(409, "Recordings go to an account, and this isn’t one yet.");
  const db = supabaseAdmin();
  if (!db) return no(503, "Accounts aren’t configured on this server.");

  const slots = [`bring:ip:${clientIp(req.headers)}`, `bring:u:${account.user.id}`];
  for (const [i, subject] of slots.entries()) {
    const verdict = await consumeRateLimit(subject, "user");
    if (verdict.allowed) continue;
    if (i) await refundRateLimit(slots[0]);
    return no(429, limitMessage(verdict));
  }

  const body = (await req.json().catch(() => null)) as { guest?: unknown } | null;
  const token = typeof body?.guest === "string" ? body.guest : "";
  const guest = await resolveAuthHeader(token ? `Bearer ${token}` : null).catch(() => ({ kind: "unavailable" }) as const);
  if (guest.kind === "unavailable") return no(503, NOT_NOW);
  if (guest.kind !== "user") return no(410, "That session is over.");
  if (!guest.user.anonymous || guest.user.id === account.user.id) return no(409, "That isn’t a guest’s session.");

  /* One at a time for one guest: the limiter's own lock, held for as long as this runs, and let go of by itself if this never comes back. */
  const turn = `bringing:${guest.user.id}`;
  if (!(await consumeRateLimit(turn, "user", { limits: { hour: 1, day: 1000 } })).allowed) return no(423, NOT_NOW);
  const came = await bringGuest(db, guest.user.id, account.user.id);
  await refundRateLimit(turn);
  if (!came) return no(502, NOT_NOW);
  await Promise.all(slots.map((s) => refundRateLimit(s)));
  return NextResponse.json(came, { headers: { "Cache-Control": "no-store" } });
}
