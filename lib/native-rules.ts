/**
 * The iPhone app's pure rules (#570), kept out of lib/native.ts so they
 * travel with the shell (lib/native-shell.ts, loaded inside the app
 * only) and never into a browser's first load.
 */

/**
 * The status bar's style for the app's resolved theme (`data-theme`):
 * @capacitor/status-bar's "DARK" is light text for a dark ground, and
 * "LIGHT" dark text for a light one. Anything unreadable is light, the
 * theme the boot script falls back to.
 */
export function statusBarStyleFor(theme: string | null | undefined): "DARK" | "LIGHT" {
  return theme === "dark" ? "DARK" : "LIGHT";
}

/**
 * What a tapped link does inside the app. The shell itself already sends
 * any page outside speakethos.com to the system (Capacitor's navigation
 * policy), which leaves Ethos for Safari; a web page is opened over the
 * app instead, in the system browser's sheet, so the way back is one
 * tap. Mail, phone and every other scheme stay with the system (Mail,
 * the dialler). Ethos's own pages, Privacy and Terms among them, stay in
 * the app.
 *
 *   "app"     this origin (or www., which redirects to it): leave it be
 *   "sheet"   another site over http(s): the in-app browser sheet
 *   "system"  mailto:, tel: and the rest: the shell hands it to iOS
 *   null      nothing to act on (no href, a fragment, javascript:)
 */
export type LinkAction = "app" | "sheet" | "system" | null;

export function linkAction(href: string | null | undefined, origin: string): LinkAction {
  if (!href) return null;
  let url: URL;
  let own: URL;
  try {
    own = new URL(origin);
    url = new URL(href, own);
  } catch {
    return null;
  }
  if (url.protocol === "javascript:") return null;
  if (url.protocol === "http:" || url.protocol === "https:") {
    const bare = (h: string) => h.toLowerCase().replace(/^www\./, "");
    return bare(url.hostname) === bare(own.hostname) ? "app" : "sheet";
  }
  return "system";
}
