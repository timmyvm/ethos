import { readFailure } from "./load";
import { curly } from "./typeset";

/** A read that did not come, in the app's own words for it (lib/load.ts), set as the rest of the page is. */
export function wentWrong(subject: string, safe?: string): { title: string; body: string } {
  const { title, body } = readFailure(subject, safe);
  return { title: curly(title), body: curly(body) };
}
