/**
 * What the strip over the tabs says of recordings that went on without anybody: sent by
 * themselves once there was a signal, or let go because nothing could be made of them
 * (components/OutboxRetry.tsx). It says them the way they would: the number, and which one
 * it was, "Your 1:02 from this morning". One with no number says why.
 *
 * What has happened is kept here until it has been said, whichever page is open when it
 * does: the outbox (lib/rep-outbox.ts) only holds it for the next screen that asks.
 */

import { recordingHref } from "./late-show";
import { MIN_WORDS_TO_SCORE } from "./metrics";
import { DROPPED_EVENT, LANDED_EVENT, takeLandings, type Landing } from "./rep-outbox";

const NONE: Landing[] = [];
let news: Landing[] = NONE;
const hearing = new Set<() => void>();
const set = (next: Landing[]): void => { news = next.length ? next : NONE; for (const hear of hearing) hear(); };

const take = (): void => {
  const more = takeLandings();
  if (more.length) set([...news, ...more]);
};

/** For useSyncExternalStore: the first to listen brings what came while nobody was. */
export function onNews(hear: () => void): () => void {
  hearing.add(hear);
  if (hearing.size === 1) {
    window.addEventListener(LANDED_EVENT, take);
    window.addEventListener(DROPPED_EVENT, take);
  }
  take();
  return () => {
    hearing.delete(hear);
    if (hearing.size) return;
    window.removeEventListener(LANDED_EVENT, take);
    window.removeEventListener(DROPPED_EVENT, take);
  };
}
export const newsNow = (): Landing[] => news;
export const noNews = (): Landing[] => NONE;
/** These have been said, or answered. */
export const said = (of: readonly Landing[]): void => { if (of.length) set(news.filter((l) => !of.includes(l))); };

const DAYS = ["Sunday", "Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday"];
const MONTHS = ["January", "February", "March", "April", "May", "June", "July", "August", "September", "October", "November", "December"];
/** " from this morning", " from Tuesday": when it was said, as somebody would say it. Nothing where nobody knows. */
export function fromWhen(at: number | null, now: Date): string {
  if (at === null) return "";
  if (now.getTime() - at < 10 * 60_000) return " from just now";
  const then = new Date(at);
  const day = (d: Date) => new Date(d.getFullYear(), d.getMonth(), d.getDate()).getTime();
  const ago = Math.round((day(now) - day(then)) / 86_400_000);
  if (ago <= 0) return ` from this ${then.getHours() < 12 ? "morning" : then.getHours() < 18 ? "afternoon" : "evening"}`;
  return ` from ${ago === 1 ? "yesterday" : ago < 7 ? DAYS[then.getDay()] : `${then.getDate()} ${MONTHS[then.getMonth()]}`}`;
}

const clock = (s: number): string => `${Math.floor(Math.round(s) / 60)}:${String(Math.round(s) % 60).padStart(2, "0")}`;
/** "Your 1:02", or where nobody knows how long it was, "Your recording". */
const yours = (l: Landing): string => `Your ${l.seconds === null ? "recording" : clock(l.seconds)}`;

export interface Say {
  number: number | null;
  title: string;
  line: string | null;
  /** all of it opens this */
  href: string | null;
  /** what can be done about one that is not coming back */
  again: string | null;
  of: Landing[];
}

/**
 * What there is to say, in the order it is said: what was lost first, each on its own, and
 * then those that landed, in one line however many there are. `again` is the recorder, on
 * what one was about. On `today` one that could not be heard is the row's to say.
 */
export function sayingOf(all: readonly Landing[], { again, now, page }: { again: (lessonId: string | null) => string; now: Date; page: "today" | "log" }): Say[] {
  const lost = all.filter((l) => l.dropped && !(l.unheard && page === "today")).map((l): Say => ({
    number: null,
    title: l.unheard ? `I couldn’t hear ${l.seconds === null ? "that one" : `your ${clock(l.seconds)}`}` : `${yours(l)} couldn’t be read`,
    line: null, href: null, again: again(l.lessonId ?? null), of: [l],
  }));
  const landed = all.filter((l) => !l.dropped);
  if (!landed.length) return lost;
  /* the Log is where they are: there is nothing for it to open but the one */
  const log = page === "log" ? null : "/history";
  if (landed.length > 1) return [...lost, { number: null, title: `Your ${landed.length} recordings went through`, line: "They’re in your Log", href: log, again: null, of: landed }];
  const [l] = landed, which = `${yours(l)}${fromWhen(l.recordedAt, now)}`, href = l.repId ? recordingHref(l.repId) : log;
  const short = l.ethosIndex === null && l.words !== null && l.words < MIN_WORDS_TO_SCORE;
  const why = short ? `${l.words} ${l.words === 1 ? "word" : "words"}. It takes ${MIN_WORDS_TO_SCORE}.` : null;
  return [...lost, {
    number: l.ethosIndex,
    title: why ?? which,
    line: why ? which : l.ethosIndex === null ? "It’s in your Log" : null,
    href, again: null, of: landed,
  }];
}

/** Tests only: a page that has just loaded. */
export function resetNews(): void { news = NONE; hearing.clear(); }
