/**
 * What Talk on Today would open, from what this phone holds: for the command menu
 * and for the pages that hand somebody back to practice. It asks nothing. Before
 * this visit has read their recordings it is Today itself, which will know.
 */
import { readOnboarding } from "./answers";
import { heldReps, heldSpine } from "./client-data";
import { todayHref } from "./home";
import { heldGrooves, weakestOf } from "./kept-grooves";
import { focusOf } from "./next-practice";
import { poolFor } from "./pool";

export function todayHrefHere(now: Date = new Date()): string {
  const rows = heldSpine();
  if (!rows) return "/";
  const { answers } = readOnboarding();
  const whole = heldReps();
  return todayHref(rows, now, { pool: poolFor(answers), focus: focusOf(answers.pains), goal: answers.goal, weakest: whole ? weakestOf(whole) : heldGrooves()?.weakest });
}
