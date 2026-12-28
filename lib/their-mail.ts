/**
 * Where somebody's own mail is, by their address: for "Check your inbox", whose one job is
 * to get them there (components/auth/Inbox.tsx). Only what an address says for certain. A
 * company's own domain may be anybody's mail behind it, so for that there is no key: one
 * that opened the wrong inbox would be worse than none.
 *
 * Nothing goes with them: it is the front door of their own mail and no more.
 */
const GMAIL = /^(?:gmail|googlemail)\.com$/;
const OUTLOOK = /^(?:outlook|hotmail|live|msn)\.[a-z.]+$/;

export function theirMail(address: string, app: boolean): { href: string; label: string } | null {
  const at = address.trim().toLowerCase().split("@").pop() ?? "";
  if (GMAIL.test(at)) return { href: "https://mail.google.com/", label: "Open Gmail" };
  if (OUTLOOK.test(at)) return { href: "https://outlook.live.com/mail/", label: "Open Outlook" };
  /* an iPhone's own Mail has an address, and only the app is sure to be on an iPhone */
  return app ? { href: "message://", label: "Open Mail" } : null;
}
