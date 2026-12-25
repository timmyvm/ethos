import { LESSONS } from "@/content/lessons";
import { FREE_DAYS } from "@/lib/allowance-copy";
import { DAILY_GRANT } from "@/lib/metering";

/** What the free plan gives, each a number and what it counts, from the numbers the app keeps. */
const GIVES = [
  { n: DAILY_GRANT, what: "numbers a day", more: "After that, stars." },
  { n: FREE_DAYS, what: "days of your Log", more: "And day 1, always." },
  { n: LESSONS.length, what: "lessons", more: "And games, every day." },
] as const;

/**
 * Settings, Plan for somebody who is on none: three numbers as big as the page has room
 * for. Nothing on it is about what they have not got.
 */
export function FreePlan() {
  return (
    <ul data-look="free-gives" className="free-gives">
      {GIVES.map((g) => (
        <li key={g.what}>
          <b>{g.n}</b>
          <span>{g.what} <small>{g.more}</small></span>
        </li>
      ))}
    </ul>
  );
}
