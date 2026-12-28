/**
 * What a page that this phone never kept is called, for saying so with no signal
 * (app/offline). The worker comes there with the address somebody asked for
 * (public/sw.js), so the address is all there is to go by. One that has a sentence of its
 * own here is one that somebody can come to: from a tab, a row, or a link they were sent.
 */

/** The page they asked for, out of the address the worker made: a page of this app, or null. */
export function askedFor(search: string): string | null {
  const to = new URLSearchParams(search).get("for") ?? "";
  return /^\/(?![/\\])/.test(to) && !/^\/offline\b/.test(to) ? to : null;
}

/** The longest one that fits is the one, so what is under an address is that address unless it has a name of its own. */
const NAMES: readonly (readonly [string, string])[] = [
  ["/settings/plan", "Your plan needs"],
  ["/settings/account", "Your account needs"],
  ["/settings/data", "Privacy and data needs"],
  ["/settings/notifications", "Your reminder needs"],
  ["/settings", "Settings need"],
  ["/shop", "The Shop needs"],
  ["/say", "Say it better needs"],
  ["/words", "Your words need"],
  ["/hostile", "Hostile Q&A needs"],
  ["/upload", "Uploading needs"],
  ["/lessons", "The lessons need"],
  ["/lesson", "That lesson needs"],
  ["/history", "The Log needs"],
  ["/games", "Games need"],
  ["/boss", "The boss needs"],
  ["/interview", "Sell me this pen needs"],
  ["/rep", "The recorder needs"],
  ["/you", "Your page needs"],
  ["/auth", "Signing in needs"],
  ["/privacy", "The privacy policy needs"],
  ["/terms", "The terms need"],
];

/** "The Shop needs a signal", for the address it was asked for at. */
export function needsSignal(path: string): string {
  const at = path.replace(/[?#].*$/, "").replace(/\/+$/, "") || "/";
  if (/^\/rep\/[^/]+/.test(at)) return "That recording needs a signal";
  const found = NAMES.filter(([p]) => at === p || at.startsWith(`${p}/`)).sort((a, b) => b[0].length - a[0].length)[0];
  return `${found?.[1] ?? "That page needs"} a signal`;
}
