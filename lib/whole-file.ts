/**
 * "Everything, as one file" (Settings, Privacy and data): what the account holds about
 * somebody, read with their own rights and nobody else's.
 *
 * One read that fails is no file at all. Half of it, passed off as a backup, is the worst
 * thing this could be. Their name, answers, plan and what they have earned are read as the
 * tables have them, every column, so something kept later is in here without being thought
 * of again, and lib/whole-file.test.ts fails on a table that is neither in the file nor
 * said why not (lib/what-is-kept.ts has them all).
 *
 * What is not in it: the audio, which plays on each recording's own page, and three tables
 * the browser has no right to (when they asked for something, where a reminder is sent, and
 * a key of Apple's).
 */
import { avatarForExport } from "./avatar-client";
import { fetchAllLexicon, fetchAllReps, fetchStreakRow, fetchTable, fetchWholeLedger } from "./client-data";
import { fetchSavedWords } from "./saved-words";
import { fetchStates } from "./say-store";
import { supabaseBrowser } from "./supabase-browser";

type Row = Record<string, unknown>;
/** Whose it is is said once, at the top. */
const theirs = (rows: Row[]): Row[] => rows.map((r) => Object.fromEntries(Object.entries(r).filter(([k]) => k !== "user_id")));
const one = (rows: Row[]): Row | null => theirs(rows)[0] ?? null;

export async function wholeFile(): Promise<Row> {
  const db = supabaseBrowser();
  const me = db ? (await db.auth.getSession()).data.session?.user : null;
  const [recordings, fromTheCoach, savedFromTranscripts, test, photo, profile, answers, web, appStore, xp, coins, held, spent, agreed, said, used] = await Promise.all([
    fetchAllReps(),
    /* Say it better (#507) whole: the coach's pairs, the phrases saved from a transcript, and where each stands in the test */
    fetchAllLexicon(),
    fetchSavedWords(),
    fetchStates(),
    /* the picture itself (#485), not a link to it */
    avatarForExport(),
    fetchTable("profiles"),
    fetchTable("onboarding", "answered_at"),
    fetchTable("billing", "updated_at"),
    fetchTable("apple_subscriptions"),
    fetchTable("xp_events"),
    fetchWholeLedger(),
    /* the table's own run of days is not kept up: the run is counted from the recordings (lib/streak.ts) */
    fetchStreakRow(),
    fetchTable("streak_freezes"),
    fetchTable("testers"),
    fetchTable("tester_feedback"),
    fetchTable("tester_events", "id"),
  ]);
  return {
    exportedAt: new Date().toISOString(),
    account: { email: me?.email ?? null, since: me?.created_at ?? null, signIn: me?.user_metadata ?? {}, ...one(profile) },
    answers: one(answers),
    plan: { web: one(web), appStore: theirs(appStore) },
    xp: theirs(xp),
    coins,
    daysOff: { held: held?.freezes_equipped ?? 0, spent: theirs(spent) },
    recordings,
    sayItBetter: { fromTheCoach, savedFromTranscripts, test },
    photo,
    ...(agreed.length ? { testing: { agreed: one(agreed), answers: theirs(said), use: theirs(used) } } : {}),
  };
}
