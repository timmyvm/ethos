/**
 * The guest login's addresses (docs/guest-login.md), for the browser and
 * the server alike: nothing secret is here.
 *
 * One shared email, guest@speakethos.com, with one password, for
 * TestFlight and App Review. Typed into the sign-in form it never signs
 * in to a shared user: app/api/guest makes this device an account of its
 * own, `guest-<id>@guest.speakethos.com`, flagged in app_metadata, which
 * only the server can write. Signing out deletes it; a sweep removes any
 * left after 7 days.
 *
 * Every address here is reserved: nobody signs up with one, resets a
 * password to one, moves an account to one or links Google with one.
 * The app refuses them before the auth server is asked (lib/auth.ts,
 * lib/account-settings.ts), and migration 0041's triggers refuse them in
 * the database for anything that asks the auth server directly.
 */

/** The address testers and App Review type. */
export const GUEST_LOGIN_EMAIL = "guest@speakethos.com";

/** The domain every guest account's own address is on. It receives no mail. */
export const GUEST_DOMAIN = "guest.speakethos.com";

function clean(addr: string | null | undefined): string {
  return (addr ?? "").trim().toLowerCase();
}

/** The guest login itself, as typed: any case, spaces round it. */
export function isGuestLoginEmail(addr: string | null | undefined): boolean {
  return clean(addr) === GUEST_LOGIN_EMAIL;
}

/** An address nobody may sign up, reset, move to or link with. */
export function reservedEmail(addr: string | null | undefined): boolean {
  const a = clean(addr);
  if (!a) return false;
  return a === GUEST_LOGIN_EMAIL || a.endsWith(`@${GUEST_DOMAIN}`) || a.endsWith(`.${GUEST_DOMAIN}`);
}

/** The one address a guest account holds: its own id's. */
export function guestAddressFor(id: string): string {
  return `guest-${id.toLowerCase()}@${GUEST_DOMAIN}`;
}

/** The parts of an auth user that say whether the guest login made it. */
export interface GuestUser {
  id?: string | null;
  email?: string | null;
  app_metadata?: Record<string, unknown> | null;
}

/**
 * The guest login made this account: the server's flag in app_metadata
 * (a person can write user_metadata, never app_metadata) and the address
 * naming the account's own id. Both, so neither a forged flag on another
 * account nor an address alone ever reads as a guest.
 */
export function isGuestAccount(user: GuestUser | null | undefined): boolean {
  if (!user?.id || !user.email) return false;
  return user.app_metadata?.guest_login === true && clean(user.email) === guestAddressFor(user.id);
}

/** What the form says for a reserved address it will not send. */
export const RESERVED_LINE = "That address is reserved. Use another email.";

/**
 * Rows with every guest account's taken out: what /active counts and
 * lists (the testers, the north star) is real people. `guests` null (the
 * list could not be read) leaves the rows as they are.
 */
export function withoutGuestAccounts<T extends { user_id: string | null }>(
  rows: T[],
  guests: ReadonlySet<string> | null
): T[] {
  if (!guests || guests.size === 0) return rows;
  return rows.filter((r) => r.user_id === null || !guests.has(r.user_id));
}

/**
 * What /active says when the guest list could not be read
 * (lib/guest-accounts.ts `guestAccountIds` null): its testers and north
 * star may then hold guest accounts.
 */
export const GUESTS_UNREAD_LINE = "Guest accounts didn’t load, so these counts may include them.";
