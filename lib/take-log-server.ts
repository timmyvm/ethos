/**
 * Keeping a take's row (#546), on the server only: written with the
 * service role once the answer has gone (Next's `after`), so the take
 * never waits on it. A failed write is said in the function's log by its
 * code alone and never fails the take. Outside a request (the route's
 * tests) it writes at once.
 */

import { after } from "next/server";
import type { StageReport } from "./analyze-timing";
import { supabaseAdmin } from "./db";
import { takeLogRow } from "./take-log";

export function keepTakeLog(report: StageReport): void {
  const write = async () => {
    const db = supabaseAdmin();
    if (!db) return;
    const { error } = await db.from("take_log").insert(takeLogRow(report));
    if (error) console.warn("[take_log] write failed:", error.code ?? "unknown");
  };
  const quiet = () => write().catch(() => {});
  try {
    after(quiet);
  } catch {
    void quiet();
  }
}
