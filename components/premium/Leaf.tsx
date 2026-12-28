const MONTHS = ["January", "February", "March", "April", "May", "June", "July", "August", "September", "October", "November", "December"];
const DAYS = ["Sunday", "Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday"];

/** Our own figures at 180, from 0 to 9: where the ink of each begins and where it ends, and, for one that stands before another, how far on that one starts. */
const BEGINS = [9, 11, 1, 4, 2, 5, 5, 7, 6, 5];
const ENDS = [121, 98, 99, 105, 117, 102, 103, 95, 104, 102];
const NEXT = [0, 106, 98.6, 111.4];
/** As tall as the ink of the tallest, with the baseline it stands on. */
const TALL = 134, FOOT = 131;

/**
 * The day that matters about a plan with no price of ours to show, as the page torn off
 * the calendar on that morning: when it renews, when it stops, or, while it is still
 * free, the day to stop it by. It is what the plan's page is about where there is no
 * staircase (components/premium/Steps.tsx), and the words over it have said it already.
 *
 * The day is drawn, so it is as big as the page of the calendar has room for: from under
 * the first letter of the month to under the last of the weekday.
 */
export function Leaf({ day, over = false }: { day: Date; /** it stops there */ over?: boolean }) {
  const n = day.getDate();
  const first = n > 9 ? Math.floor(n / 10) : n;
  const width = (n > 9 ? NEXT[first] + ENDS[n % 10] : ENDS[n]) - BEGINS[first];
  return (
    <div aria-hidden="true" data-look="plan-leaf" data-over={over ? "" : undefined} className="day-leaf">
      <p className="day-leaf-top"><b>{MONTHS[day.getMonth()]}</b><span>{DAYS[day.getDay()]}</span></p>
      <p className="day-leaf-day"><svg viewBox={`0 0 ${width} ${TALL}`} preserveAspectRatio="xMinYMid meet"><text x={-BEGINS[first]} y={FOOT}>{n}</text></svg></p>
    </div>
  );
}
