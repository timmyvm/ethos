# The guest login

One shared email and password for TestFlight testers and App Review:
**guest@speakethos.com** and a generated password that lives only in the
`public.guest_login` row (as a hash), in App Store Connect and in
Timothy's password manager. It is never written in this repository,
which is public.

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
4. The landing says "You're signed in", and under it "This is a new guest account", once.

A guest account is otherwise an ordinary account: the same limits,
recording, results, streak, Premium purchase (Apple's sandbox in the
app). Settings shows "Guest" where the email would be, and the page under
that row has nothing to change: the address is the server's, the password
nobody's, and it links nothing. The only thing on it is the way out.

## Wiped

- **Signing out deletes it.** The guest's own page in Settings (the name
  at the top) has one red row, "Sign out and delete everything here", and
  pressing it always asks once before anything goes: "Delete everything
  here?", "Delete it and sign out" or "Stay signed in"
  (`GuestLeaving`, components/settings/Leaving.tsx). The phone reads the session it
  holds at the tap (never what the page drew: another tab, a refresh or
  an OAuth return can have put a real account there since) and asks
  `DELETE /api/guest`. The server deletes the account that session names
  only when the auth server says the guest login made it (flag and
  address), through the path every account is deleted by (`lib/account-delete.ts`):
  the plan if one was bought on the web, the photo and the stored audio,
  the rate-limit rows, a Sign in with Apple token revoked at Apple (never
  a reason to stop), then the auth user, whose cascade takes every row.
  An App Store plan is Apple's to cancel, so when the guest account has
  one that still bills, the line under that row says so, and the asking
  says it again with the way to Apple's own page beside it
  (plan C2, C10).
  Any other account answers 409 with nothing deleted, and the phone only
  signs it out. The phone is emptied as after any account is deleted
  (`lib/device-empty.ts`). A delete that does not go through still signs
  out; nobody can sign in to that account again, and the sweep removes it.
- **Signing in with the guest login** on a device that is already in an
  account puts the device in a fresh one. A guest account is deleted
  first, on the server, before the new one is made. Any other account is
  left on the server as every sign-in leaves it. What somebody recorded
  there with no account at all comes with them (`lib/bring.ts`), as it does
  to any account they sign in to. Either way the phone is
  emptied of the last account before the new session is set: its held
  numbers, carried cue, answers and settings. Only a guest's held
  recordings go with it; any other account's stay parked for it and are
  never sent as the guest.
- **The sweep.** Every hourly reminder tick (`app/api/push/cron`, the
  database's pg_cron job and its backups) deletes up to ten guest
  accounts older than 7 days, through the same path. It starts as soon
  as the tick's secret matches, before the push keys are checked, so a
  deployment without them still sweeps. The list comes from
  `public.guest_accounts()` (0041: the flag and the address both, oldest
  first), and each account is checked again against the auth server
  before it goes: flag, address and age. An account whose user_metadata
  claims to be a guest is never touched. The tick's answer says
  `guests: { swept, failed }`, on a 503 too.

## Limits

- Per address (an IPv4 address, or an IPv6 /64): 10 wrong guesses an
  hour and 30 a day (`guestGuess`; a right guess gives its slot back),
  and 50 guest accounts a day (`guestMade`).
- Per IPv6 /48, beside its /64s: 20 wrong guesses an hour and 60 a day
  (`guestGuessSite`), and the same 50 guest accounts a day
  (`guestMadeSite`). A /48 is free from a tunnel broker and holds 65,536
  /64s, so without these one sign-up could guess about two million times
  a day, or make 50 accounts on each of its /64s.
- Across everyone: `daily_cap` new guest accounts a day (40 by default),
  counted under `guestlogin:all`. Each sign-in it turns away logs one
  line, `{"evt":"limit.guestlogin",...}`, in Vercel's logs.
- The limiter failing refuses, as it does for every secret.

**Why 50 accounts a network (plan S2, C12).** It was 5. App Review
signs in from one network, on an iPhone and an iPad, and every sign-out
deletes the account, so one review signs in more than five times: the
sixth read "That's 5 guest accounts today on this network", which a
reviewer files as a broken demo account (Guideline 2.1(a)). A /48 counts
as one network, as one IPv4 address does, so a reviewer on IPv6 gets the
same 50. The hour's room is the day's, as it was, because the refusal
says "today". It stays at 50 through 1.1's review in January; take it
back to 5 only once no build is waiting on App Review. The password is
what keeps strangers out; the limits only slow someone who has it.

The limits slow guessing; the password is what stops it. It is
generated (below), about 79 bits, so even a full day of every limit's
room never comes close.

A refusal reads like the app's other limit lines: "Too many tries in a
row. Try again in about 40 minutes.", "That's 50 guest accounts today on
this network. It resets in about 9 hours.", "The guest login is full for
today. It resets in about 3 hours."

## While App Review has a build

Everyone who holds the password can make guest accounts, and the daily
cap is everyone's together. At 50 a network, one network can fill the
default cap of 40 by itself, App Review's included, and someone with
four networks can fill a cap of 200 for 24 hours; App Review's demo
sign-in then reads "The guest login is full for today." So, while a
build is in review:

1. Raise the cap, and put it back once the review is done:

   ```sql
   update public.guest_login set daily_cap = 200, updated_at = now();
   ```

2. Search Vercel's logs for `limit.guestlogin` now and then. A full day
   while only a few testers are signing in means someone is burning it:
   change the password (below), which shuts them out at once, and put
   the new one in App Store Connect before the reviewer next signs in.

## Reserved addresses

guest@speakethos.com and every address at guest.speakethos.com are
reserved. Nobody signs up with one, resets a password to one, moves an
account to one or links Google with one.

- The app refuses them before the auth server is asked: sign-up, the
  guest's email-only save, Forgot?, and Settings' email change
  (`lib/guest-address.ts` `reservedEmail`, "That address is reserved. Use
  another email.").
- The database refuses every write of one, for anything that asks the
  auth server directly (0041's triggers on `auth.users` and
  `auth.identities`): no user is made or moved to a reserved address
  except a guest account the server made under its own id, a Google
  identity with one cannot be made or linked, and a guest account links
  no other way in and never changes its address. A sign-up with one
  fails before its confirmation mail.
- The app sends no mail to a guest address: guest accounts are made
  confirmed, the app never asks for a reset, link or confirmation to
  one, and Checkout is given no email for a guest account, so Stripe
  asks the buyer for theirs.
- The database cannot stop every mail, though. The triggers hold writes
  of an address, and the auth server sends some mail without one, or
  before one: a reset or magic link asked with the public key for an
  existing `guest-<id>@guest.speakethos.com` (it writes only its token
  columns), and the email-change mail for a move to a reserved address
  (sent before the write the trigger refuses). Each such mail bounces,
  and bounces count against the sending mailbox (hello@speakethos.com,
  docs/email.md). So Going live makes guest.speakethos.com refuse mail
  at once (a null MX record), and makes guest@speakethos.com a real
  address that takes mail. The full fix, for later, is a Send Email
  auth hook that drops every reserved address before anything is sent.

## Left out of the counts

/active's testers and its north star leave guest accounts out
(`guestAccountIds`, `withoutGuestAccounts`). The take log keeps their
takes: it times the server's work and holds no account. A guest account
cannot join testing, which closed on 15 November, so the tester_admin
views never see one.

## Going live

1. Apply `supabase/migrations/0041_guest_login.sql` in the SQL editor.
   It is safe to run twice. If the host refuses its triggers on the
   auth tables, the whole file fails and nothing is applied: the guest
   login stays off until that is sorted. Then check both triggers are
   there; this must return two rows, `auth.users` and `auth.identities`:

   ```sql
   select tgrelid::regclass from pg_trigger where tgname = 'guard_reserved_email';
   ```

2. **Delete the account that already holds guest@speakethos.com**
   (Authentication, Users): Timothy tried the normal sign-up before this
   shipped, and that unconfirmed account is never signed into, since the
   guest login is answered before the auth server. 0041's notice counts
   it.
3. **Make guest.speakethos.com refuse mail.** Required. In the
   speakethos.com DNS, add a null MX record (RFC 7505): host `guest`,
   type MX, priority 0, value `.` (`guest.speakethos.com. MX 0 .`), and
   no other MX record on `guest`. A send to a guest account's address
   then fails at once instead of being tried.
4. **Make guest@speakethos.com take mail**: an alias of
   hello@speakethos.com at the mail provider. An email-change mail to it
   then lands in a real inbox and never bounces.
5. Make the password and its hash with the command below, put the
   password in Timothy's password manager, and put the row in:

   ```sql
   insert into public.guest_login (email, pass_hash)
   values ('guest@speakethos.com', '<the hash>');
   ```

6. Put the email and password in App Store Connect: App Review
   Information's sign-in, and TestFlight's test information.

## Making the password and its hash

The password is generated, never chosen: a person's choice is the one
thing the limits cannot make safe. One line makes both:

```sh
node -e 'const c=require("crypto"),a="abcdefghjkmnpqrstuvwxyz23456789",w=()=>Array.from({length:4},()=>a[c.randomInt(a.length)]).join(""),p=[w(),w(),w(),w()].join("-"),s=c.randomBytes(16);console.log(p);console.log("scrypt:"+s.toString("hex")+":"+c.scryptSync(p,s,32,{N:16384,r:8,p:1}).toString("hex"))'
```

It prints two lines, once: the password, four groups of four lowercase
letters and digits with nothing that reads as another (no l, 1, o, 0 or
i), easy to type on a phone, about 79 bits; then its hash,
`scrypt:<saltHex>:<hashHex>`, which goes in the row. The row refuses
anything else. Nothing is kept: the command line holds no secret, and
the password is in the terminal only until it is closed.
`lib/guest-login.test.ts` runs this exact line and checks the route
accepts the password it prints.

## Turning it off

```sql
update public.guest_login set enabled = false, updated_at = now();
```

Every guest sign-in then reads "The guest login is off." Accounts
already made stay until they sign out or the sweep takes them. `true`
turns it back on.

## Changing the password

Make a new password and hash (above), then:

```sql
update public.guest_login set pass_hash = '<the new hash>', updated_at = now();
```

Then change it in App Store Connect. Devices already signed in stay
signed in to their own accounts.

## Changing the daily cap

```sql
update public.guest_login set daily_cap = 80, updated_at = now();
```

Raise it while a build is in review (above).

## Code

- `lib/guest-address.ts`: the addresses, `reservedEmail`,
  `isGuestAccount`, `withoutGuestAccounts`. No secrets; the browser reads it.
- `lib/guest-login.ts`: the hash, the check, the refusals, the account.
- `lib/guest-accounts.ts`: the wipe, the sweep, the guest ids (every
  page of them; when they cannot be read, /active says its counts may
  include guest accounts).
- `lib/account-delete.ts`: how every account is deleted, shared.
- `app/api/guest/route.ts`: the route. POST signs in, DELETE signs a
  guest account out.
- `supabase/migrations/0041_guest_login.sql`: the row, the reservation,
  `guest_accounts()` and `guest_account_page()`.
- Tests: `lib/guest-login.test.ts`, `lib/guest-route.test.ts`,
  `lib/guest-accounts.test.ts`, `lib/guest-address.test.ts`;
  `scripts/check-testers-sql.mjs` tries 0041 on a real Postgres.
