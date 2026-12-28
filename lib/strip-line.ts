/**
 * Whose turn it is on the strip over the tabs (components/ui/Strip.tsx). There is one
 * strip, and what has something to say on it stands in line: a second waits for the
 * first to go. What answers a press they have just made ("Deleted", with its Undo) goes
 * to the front, because it is being waited for; what it took the place of is said after.
 */

interface Place { tell: (mine: boolean) => void; now: boolean }

let line: Place[] = [];

const change = (next: Place[]): void => {
  const [was, is] = [line[0], next[0]];
  line = next;
  if (was === is) return;
  was?.tell(false);
  is?.tell(true);
};

/** In line, and told when it is its turn, and when it no longer is. What comes back takes it out of the line. */
export function joinLine(tell: (mine: boolean) => void, now = false): () => void {
  const place: Place = { tell, now };
  change(now ? [place, ...line] : [...line, place]);
  return () => { place.tell = () => {}; change(line.filter((p) => p !== place)); };
}

/** Whether anything is on it. */
export const isSaying = (): boolean => line.length > 0;
