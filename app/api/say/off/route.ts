/**
 * POST /api/say/off { swaps }: phrases taken off Say it better's list, gone for good.
 *
 * Taking one off hides it at once and offers it back (app/say), and that is a mark in
 * `say_better`, which the browser may write. The phrase itself, what they said and all, is
 * the coach's pair in `lexicon`, which the browser may only read: so it stayed there for
 * good, and in their download, off a list the privacy page said it could be deleted from.
 * Once one is no longer offered back the page asks for this (lib/say-store.ts `dropTakenOff`).
 *
 * What goes is what is both named here and marked off, on the account the token is for: a
 * page that is behind cannot take one that was put back, one still being offered is not
 * named, and nobody else's can be reached. Asking twice is asking once. The marks stay: an
 * id, a date and nothing that was said, which is how an empty list knows it had something
 * on it.
 */

import { NextRequest, NextResponse } from "next/server";
import { getUserFromAuthHeader, supabaseAdmin } from "@/lib/db";

export const runtime = "nodejs";

/** One of the coach's, in say_better's own spelling (0036). A word they saved themselves is theirs to delete, and goes when they press. */
const PAIR = /^c:([0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12})$/i;
/** As many as the page reads (lib/say-store.ts readPairs). */
const MOST = 500;
const NOT_GONE = "That didn’t go through. Try again.";

export async function POST(req: NextRequest) {
  const auth = await getUserFromAuthHeader(req.headers.get("authorization")).catch(() => null);
  if (!auth) return NextResponse.json({ error: "You’re signed out. Sign in, then try again." }, { status: 401 });
  const body = (await req.json().catch(() => null)) as { swaps?: unknown } | null;
  const named = new Set(Array.isArray(body?.swaps) ? body.swaps.filter((s): s is string => typeof s === "string" && PAIR.test(s)).slice(0, MOST) : []);
  if (named.size === 0) return NextResponse.json({ ok: true });
  const db = supabaseAdmin();
  if (!db) return NextResponse.json({ error: "Say it better isn’t configured on this server." }, { status: 503 });

  const { data, error } = await db.from("say_better").select("swap").eq("user_id", auth.id).eq("hidden", true);
  if (error) {
    console.error("say off: marks unread", error.message);
    return NextResponse.json({ error: NOT_GONE }, { status: 502 });
  }
  const ids = ((data as { swap: string }[] | null) ?? []).flatMap((r) => (named.has(r.swap) ? [r.swap.slice(2)] : []));
  for (let i = 0; i < ids.length; i += 100) {
    const { error: kept } = await db.from("lexicon").delete().eq("user_id", auth.id).in("id", ids.slice(i, i + 100));
    if (kept) {
      console.error("say off: pairs not deleted", kept.message);
      return NextResponse.json({ error: NOT_GONE }, { status: 502 });
    }
  }
  return NextResponse.json({ ok: true });
}
