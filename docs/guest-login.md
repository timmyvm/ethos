# The guest login

One shared email and password for TestFlight testers and App Review:
**guest@speakethos.com** and a password that lives only in the
`public.guest_login` row (as a hash), in App Store Connect and in
Timothy's head. It is never written in this repository, which is public.

The same credentials are **App Review's demo account** (App Store
Connect, the app's version page, App Review Information, Sign-in
required) and the login in TestFlight's test information.

## What it does

Typing guest@speakethos.com and its password into the normal sign-in
form does not sign into one shared user. It signs this device into a
**brand-new account of its own**, so testers never see each other's
recordings and every device starts fresh, at the introduction.

1. `lib/auth.ts` `signIn` sees the guest login's address (any case) and
   sends it to `POST /api/guest` instead of the auth server. The sign-up
   form does the same with it, as a sign-up that meets an account signs
   in to it (#426). Nothing ever signs up with guest@speakethos.com.
2. `app/api/guest/route.ts` reads the row with the service role, checks
   the limits and the password (scrypt, constant-time), and makes an
   account with the Supabase admin API: the address
   `guest-<id>@guest.speakethos.com` (the account's own id, chosen by the
   server), a 256-bit random password nobody sees, the email confirmed,
   and `app_metadata.guest_login = true`. app_metadata is the service
   role's to write, never the person's (user_metadata is theirs).
3. The route signs that account in once and hands back its session. The
   phone sets it as the auth client's own (`setSession`), so the browser
   and the iPhone app's web view are signed in exactly as after any
   sign-in, and refresh it the same way.
4. The landing says "Signed in to a new guest account." once.

A guest account is otherwise an ordinary account: the same limits,
recording, results, streak, Premium purchase (Apple's sandbox in the
app), and Delete my account. Settings shows "Guest account" where the
email would be, and its Account page has nothing to change: the address
is the server's, the password nobody's, and it links nothing.

## Wiped

- **Signing out deletes it.** Settings' Sign out, and the Account page's,
  say so first, in one line under the row: "Signing out deletes this
  guest account and its recordings." The phone then asks `DELETE
  /api/account`, Delete my account's own path (`lib/account-delete.ts`):
  the plan if one was bought, the photo and the stored audio, the
  rate-limit rows, then the auth user, whose cascade takes every row.
  The phone is emptied as after Delete my account (`lib/device-empty.ts`).
  A delete that does not go through still signs out; nobody can sign in
  to that account again, and the sweep removes it.
- **Signing in with the guest login again** on a device that is in a
  guest account deletes that one first, on the server, before the new
  one is made.
- **The sweep.** Every hourly reminder tick (`app/api/push/cron`, the
  database's pg_cron job and its backups) deletes up to ten guest
  accounts older than 7 days, through the same path. The list comes from
  `public.guest_accounts()` (0041: the flag and the address both, oldest
  first), and each account is checked again against the auth server
  before it goes: flag, address and age. An account whose user_metadata
  claims to be a guest is never touched. The tick's answer says
  `guests: { swept, failed }`.

## Limits

- Per address: 10 wrong guesses an hour and 30 a day (`guestGuess`; a
  right guess gives its slot back), and 5 guest accounts a day
  (`guestMade`).
- Across everyone: `daily_cap` new guest accounts a day (40 by default),
  counted under `guestlogin:all`.
- The limiter failing refuses, as it does for every secret.

A refusal reads like the app's other limit lines: "Too many tries in a
row. Try again in about 40 minutes.", "That's 5 guest accounts today on
this network. It resets in about 9 hours.", "The guest login is full for
today. It resets in about 3 hours."

## Reserved addresses

guest@speakethos.com and every address at guest.speakethos.com are
reserved. Nobody signs up with one, resets a password to one, moves an
account to one or links Google with one.

- The app refuses them before the auth server is asked: sign-up, the
  guest's email-only save, Forgot?, and Settings' email change
  (`lib/guest-address.ts` `reservedEmail`, "That address is reserved. Use
  another email.").
- The database refuses them for anything that asks the auth server
  directly (0041's triggers on `auth.users` and `auth.identities`): no
  user is made or moved to a reserved address except a guest account the
  server made under its own id, a Google identity with one cannot be made
  or linked, and a guest account links no other way in and never changes
  its address. A sign-up with one fails before its confirmation mail.
- No mail goes to a guest address: guest accounts are made confirmed,
  the app never asks for a reset, link or confirmation to one, and
  Checkout is given no email for a guest account, so Stripe asks the
  buyer for theirs. A reset asked of the auth server directly for a
  guest account's address could only go to a mailbox that does not
  exist; a null MX record on guest.speakethos.com (`MX 0 .`) makes any
  such send fail at once.

## Left out of the counts

/active's testers and its north star leave guest accounts out
(`guestAccountIds`, `withoutGuestAccounts`). The take log keeps their
takes: it times the server's work and holds no account. A guest account
cannot join testing, which closed on 15 November, so the tester_admin
views never see one.

## Going live

1. Apply `supabase/migrations/0041_guest_login.sql` in the SQL editor.
   It is safe to run twice. Its notice says if the host refused the
   triggers on the auth tables (then the app's own checks stand alone).
2. **Delete the account that already holds guest@speakethos.com**
   (Authentication, Users): Timothy tried the normal sign-up before this
   shipped, and that unconfirmed account is never signed into, since the
   guest login is answered before the auth server. 0041's notice counts
   it.
3. Pick the password (12 characters or more; it is shared with App
   Review) and make its hash, below. Put the row in:

   ```sql
   insert into public.guest_login (email, pass_hash)
   values ('guest@speakethos.com', '<the hash>');
   ```

4. Put the email and password in App Store Connect: App Review
   Information's sign-in, and TestFlight's test information.
5. Optional: a null MX record on guest.speakethos.com.

## Making the hash

One line, the password typed at a hidden prompt (never on the command
line, where the shell keeps it):

```sh
read -rs P && printf %s "$P" | node -e 'const c=require("crypto"),s=c.randomBytes(16);let p="";process.stdin.on("data",d=>p+=d).on("end",()=>console.log("scrypt:"+s.toString("hex")+":"+c.scryptSync(p,s,32,{N:16384,r:8,p:1}).toString("hex")))'; unset P
```

It prints `scrypt:<saltHex>:<hashHex>`. The row refuses anything else.
`lib/guest-login.test.ts` runs this exact line and checks the route
accepts what it prints.

## Turning it off

```sql
update public.guest_login set enabled = false, updated_at = now();
```

Every guest sign-in then reads "The guest login is off." Accounts
already made stay until they sign out or the sweep takes them. `true`
turns it back on.

## Changing the password

Make a new hash (above), then:

```sql
update public.guest_login set pass_hash = '<the new hash>', updated_at = now();
```

Then change it in App Store Connect. Devices already signed in stay
signed in to their own accounts.

## Changing the daily cap

```sql
update public.guest_login set daily_cap = 80, updated_at = now();
```

## Code

- `lib/guest-address.ts`: the addresses, `reservedEmail`,
  `isGuestAccount`, `withoutGuestAccounts`. No secrets; the browser reads it.
- `lib/guest-login.ts`: the hash, the check, the refusals, the account.
- `lib/guest-accounts.ts`: the wipe, the sweep, the guest ids.
- `lib/account-delete.ts`: Delete my account's path, shared.
- `app/api/guest/route.ts`: the route.
- `supabase/migrations/0041_guest_login.sql`: the row, the reservation,
  `guest_accounts()`.
- Tests: `lib/guest-login.test.ts`, `lib/guest-route.test.ts`,
  `lib/guest-accounts.test.ts`, `lib/guest-address.test.ts`;
  `scripts/check-testers-sql.mjs` tries 0041 on a real Postgres.
