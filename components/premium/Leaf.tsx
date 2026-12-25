const MONTHS = ["January", "February", "March", "April", "May", "June", "July", "August", "September", "October", "November", "December"];
const DAYS = ["Sunday", "Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday"];

/**
 * The day that matters about a plan with no price of ours to show, as the page torn off
 * the calendar on that morning: when it renews, when it stops, or, while it is still
 * free, the day to stop it by. It is what the plan's page is about where there is no
 * staircase (components/premium/Steps.tsx), and the words over it have said it already.
 */
export function Leaf({ day, over = false }: { day: Date; /** it stops there */ over?: boolean }) {
  return (
    <div aria-hidden="true" data-look="plan-leaf" data-over={over ? "" : undefined} className="day-leaf">
      <p className="day-leaf-top"><b>{MONTHS[day.getMonth()]}</b><span>{DAYS[day.getDay()]}</span></p>
      {/* drawn, so it is as big as the page of the calendar is tall */}
      <p className="day-leaf-day"><svg viewBox="0 0 236 142" preserveAspectRatio="xMinYMid meet"><text x="-6" y="135">{day.getDate()}</text></svg></p>
    </div>
  );
}
