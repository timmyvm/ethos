/**
 * What a form of Settings did, for the page it goes back to: that page says it where the
 * thing itself stands, and there is no page in between that only says "done". For the one
 * page that comes next and nobody else, so it is held here and never on the phone.
 */
let changed = false;
export const newPassword = (): void => { changed = true; };
/** Once. */
export function takeNewPassword(): boolean {
  const was = changed;
  changed = false;
  return was;
}
