import { useSyncExternalStore } from "react";

const never = () => () => {};

/**
 * False on the server and in the first pass over its page, true the moment the
 * page is this phone's own.
 *
 * For a screen whose first words come from something only the phone knows: its
 * clock, its day, what is kept on it. The server's guess at those is a page that
 * has to be thrown away and drawn again (and React says so). Draw what is the
 * same for everybody until this is true, and mount the rest on it.
 */
export function useBrowser(): boolean {
  return useSyncExternalStore(never, () => true, () => false);
}
