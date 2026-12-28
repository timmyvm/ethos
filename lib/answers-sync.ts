/**
 * The first run's answers, and the account they belong to (DECISIONS #232,
 * #249): one rule in one place.
 *
 * The answers on a phone are always those of whoever is signed in on it, and
 * the phone writes down whose they are (`whose`). So the first time it meets
 * an account, or meets one again after somebody else's:
 *
 *  - an account with answers of its own keeps them, and the phone takes them
 *    down. Nothing that was here is written over them, not a name and not an
 *    age, and nobody is dealt topics by the last person's age;
 *  - an account with none gets the walk that was finished here (#499), once.
 *    Who somebody is, their name, their age and their place, goes only to the
 *    first: on the next it may be another person's.
 *
 * After that a change made here goes up by itself (`owed`), onto the row as
 * the account has it now, so an old copy on this phone never undoes what was
 * changed on another. A device with no answers takes the account's down,
 * because the account is what follows someone to a new phone.
 *
 * Three of the answers have no column of their own on the onboarding row,
 * and all three travel here anyway:
 *
 *  - The NAME is `profiles.display_name`, which already existed and
 *    which /you edits. Storing a second copy on the onboarding row
 *    would be two truths about one string.
 *  - The HOUR is a device preference (lib/prefs.ts) that the push cron
 *    reads off the subscription, and a phone that never said yes to
 *    notifications has none. So the onboarding row carries it, and a new
 *    phone inherits the choice before it has been granted anything. A phone
 *    that has been set up keeps its own.
 *  - The MINUTES A DAY (lib/daily-goal.ts) go inside the plan that row
 *    already keeps, as `portfolio.daily`.
 */

import {
  fetchOnboarding,
  fetchProfile,
  fetchRepSpine,
  updateDisplayName,
  upsertOnboarding,
  type OnboardingRow,
} from "./client-data";
import {
  answered,
  changedIn,
  cleanAnswers,
  cleanName,
  readOnboarding,
  writeOnboarding,
  type Answers,
  type OnboardingState,
  type Owed,
} from "./answers";
import { TIMES } from "@/content/portfolio";
import { chosenDaily, dailyIn, forgetDaily, writeDaily, type Daily } from "./daily-goal";
import { withTimeout } from "./load";
import { buildPortfolio } from "./portfolio";
import { readPrefs, writePrefs } from "./prefs";
import { currentSession } from "./supabase-browser";

/** The account (or guest session) this device holds now, by user id. */
async function signedInAs(): Promise<string | null> {
  return (await currentSession())?.userId ?? null;
}

let before: Promise<unknown> = Promise.resolve();
/** One at a time: a pick made while another is on its way goes up after it, never under it. */
export function syncOnboarding(): Promise<OnboardingState> {
  const mine = withTimeout(before).then(() => sync(), () => sync());
  before = mine.catch(() => {});
  return mine;
}

async function sync(): Promise<OnboardingState> {
  const local = readOnboarding();
  if (local.done) {
    const who = await signedInAs();
    // No session, nobody to settle with: the walk waits on this device.
    if (!who || (local.synced && local.whose === who)) return local;
    return settle(who);
  }
  if (!answered(local.answers)) {
    const remote = await fetchOnboarding().catch(() => null);
    if (remote) return takeDown(remote, await signedInAs());
  }
  return local;
}

/** What a phone and an account agree on, once one has told the other. */
interface Agreed { answers: Answers; daily: Daily | null }

/**
 * This phone and the account signed in as `who`, told the same thing. What
 * could not be read or sent settles nothing, so the next sync asks again
 * rather than write over what it could not see.
 */
async function settle(who: string): Promise<OnboardingState> {
  const last = readOnboarding().whose;
  /* Somebody else's until now. What they had still to send is not this one's; what is changed here from now on is. */
  const local = last === null || last === who ? readOnboarding() : writeOnboarding({ whose: null, owed: [], synced: false });
  const daily = chosenDaily();
  let theirs: OnboardingRow | null;
  try {
    theirs = await fetchOnboarding();
  } catch {
    return local;
  }
  const agreed = theirs ? await putOn(theirs, local, daily, who) : await sendUp(local, daily, who);
  if (!agreed) return local;

  const syncedTo = [...readOnboarding().syncedTo, who];
  /* Changed again while that was on its way: it stays as it is here, and goes next. */
  const newer: Owed[] = changedIn(readOnboarding().answers, local.answers);
  if (chosenDaily() !== daily) newer.push("daily");
  if (newer.length) {
    writeOnboarding({ synced: false, syncedTo, whose: who, owed: newer });
    return sync();
  }
  keepDaily(agreed.daily);
  return writeOnboarding({ answers: agreed.answers, synced: true, syncedTo, whose: who });
}

/** An account that has answers of its own: what was changed here goes onto them, and nothing else of this phone's does. */
async function putOn(row: OnboardingRow, local: OnboardingState, daily: Daily | null, who: string): Promise<Agreed | null> {
  const has = (k: Owed) => local.owed.includes(k);
  const mine = local.answers;
  if (has("name") && !(await updateDisplayName(mine.name ?? "").catch(() => false))) return null;
  if (local.owed.some((k) => k !== "name")) {
    const next: OnboardingRow = {
      ...row,
      ...(has("ageBand") ? { age_band: mine.ageBand } : null),
      ...(has("goal") ? { goal: mine.goal } : null),
      ...(has("pains") ? { pains: mine.pains } : null),
      ...(has("level") ? { level: mine.level } : null),
      ...(has("context") ? { context: mine.context } : null),
      ...(has("time") ? { reminder_hour: readPrefs().reminderHour } : null),
    };
    row = { ...next, ...planFor(answersOn(next, null), has("daily") ? daily : dailyIn(row.portfolio)) };
    if (!(await upsertOnboarding(row))) return null;
  }
  const name = local.whose === who || has("name") ? mine.name : ((await theirName()) ?? null);
  const theirs = answersOn(row, name);
  return {
    /* "No reminder" is an answer the row has no way to hold. */
    answers: local.syncedTo.includes(who) ? { ...theirs, time: mine.time } : theirs,
    /* One that was never asked keeps the minutes just picked here, by a walk nobody else has had. */
    daily: dailyIn(row.portfolio) ?? (local.syncedTo.length ? null : daily),
  };
}

/** An account that has none: this device's finished walk. */
async function sendUp(local: OnboardingState, daily: Daily | null, who: string): Promise<Agreed | null> {
  const first = local.syncedTo.every((id) => id === who);
  const answers = first ? local.answers : { ...local.answers, name: null, ageBand: null, context: null };
  const ok = await upsertOnboarding({
    age_band: answers.ageBand,
    goal: answers.goal,
    pains: answers.pains,
    level: answers.level,
    context: answers.context,
    reminder_hour: readPrefs().reminderHour,
    ...planFor(answers, daily),
  });
  if (!ok) return null;
  /*
   * The name rides along, to an account known to have none, but does not
   * gate the sync: a walk whose answers reached the account is synced even
   * if the profile did not, because the answers are what `synced` is about
   * and the name has its own screen to be fixed on.
   */
  const held = await theirName();
  if (held === null && answers.name !== null) await updateDisplayName(answers.name).catch(() => false);
  return { answers: { ...answers, name: held ?? answers.name }, daily };
}

/** The account's finished walk, onto a device with none: answers, name, minutes and hour. */
async function takeDown(remote: OnboardingRow, who: string | null): Promise<OnboardingState> {
  // The name is on the other table, and a missing profile is not a
  // reason to drop the answers we just successfully read.
  const name = (await theirName()) ?? null;
  /*
   * The hour round-trips; the "No reminder" ANSWER does not, since
   * the column holds an hour and "off" has none. A new phone reads
   * that as unanswered, which produces exactly the same silence, so
   * the loss costs nothing worth a second column.
   */
  if (remote.reminder_hour !== null) writePrefs({ reminderHour: remote.reminder_hour });
  keepDaily(dailyIn(remote.portfolio));
  const { syncedTo } = readOnboarding();
  /* The walk came from this account, so it is settled with it. */
  return writeOnboarding({ answers: answersOn(remote, name), done: true, synced: true, syncedTo: who ? [...syncedTo, who] : syncedTo, whose: who });
}

/** The account's name: null where it has none, undefined where it could not be read. */
const theirName = () => fetchProfile().then((p) => cleanName(p?.display_name), () => undefined);
const keepDaily = (daily: Daily | null) => (daily ? writeDaily(daily) : forgetDaily());

/** An account's row, as answers. */
function answersOn(row: OnboardingRow, name: string | null): Answers {
  return cleanAnswers({
    name,
    time: TIMES.find((t) => t.hour === row.reminder_hour)?.id ?? null,
    ageBand: row.age_band as never,
    goal: row.goal as never,
    pains: (row.pains ?? []) as never,
    level: row.level as never,
    context: row.context as never,
  });
}

/** The plan somebody's answers make, with their minutes in it. */
function planFor(answers: Answers, daily: Daily | null): Pick<OnboardingRow, "portfolio" | "rules_version"> {
  const portfolio = buildPortfolio(answers);
  return { portfolio: daily ? { ...portfolio, daily } : portfolio, rules_version: portfolio.rulesVersion };
}

/**
 * Whether the person just signed in has finished the introduction
 * (#497): this device's walk and the account's onboarding row, merged
 * as `syncOnboarding` merges them. A walk finished on this device counts,
 * a guest's included, and goes up to the account if it has none, whichever
 * account this device signed into before (#499); an account that
 * finished elsewhere comes down onto this device, over a walk left part
 * way here, so nobody is asked twice.
 *
 * An account that already has recordings has nothing left to be introduced
 * to, whatever its row says: it was made before the questions were, or its
 * answers were still on the phone it recorded on when its email was opened
 * somewhere else. It goes to its own record. Null when the account could not
 * be read: the caller leaves the person where they were going rather than
 * guess.
 */
export async function introFinished(): Promise<boolean | null> {
  const local = readOnboarding();
  if (local.done) {
    await syncOnboarding().catch(() => local);
    return true;
  }
  let remote: OnboardingRow | null;
  try {
    remote = await fetchOnboarding();
  } catch {
    return null;
  }
  if (remote) {
    await takeDown(remote, await signedInAs());
    return true;
  }
  return fetchRepSpine().then((rows) => rows.length > 0, () => null);
}
