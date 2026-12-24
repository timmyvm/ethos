# Transactional email

Domain and mail are live (decisions 11 Aug, §9). This is the config the
app assumes, and the reasons behind the parts that look like details.

## The address

Everything sends **from `hello@speakethos.com`, with the reply-to set to
the same address**. There is no `noreply@` and there is not going to be
one: early replies to verification mails and streak reminders are free
user research, and the first hundred users replying to a confirmation
email with "hey does this work on iPhone" is worth more than a tidy
outbox.

Every template says so in the footer, so a reply is an obvious move
rather than a guess.

## Supabase Auth settings

Auth → Providers, Auth → Emails, and Auth → URL Configuration in the
Supabase dashboard:

| Setting | Value |
|---|---|
| Email provider | enabled |
| Confirm email | **on** — an unconfirmed address is not an account |
| Secure email change | on (confirms both the old and the new address) |
| Anonymous sign-ins | **on** — the whole product depends on it (DECISIONS #15) |
| Site URL | `https://speakethos.com` |
| Redirect allow-list | `https://speakethos.com/**`, the Vercel preview host, `http://localhost:3000/**` |

Custom SMTP (Auth → Emails → SMTP Settings) must be configured against
the live mailbox. Supabase's built-in sender is rate-limited to a
handful of emails an hour and sends from a Supabase address — fine for
one developer, not fine for a signup flow.

| SMTP field | Value |
|---|---|
| Sender email | `hello@speakethos.com` |
| Sender name | `Ethos` |
| Host / port / credentials | from the mail provider for `speakethos.com` |
| Minimum interval | leave at the default |

## Templates

`supabase/auth-email-templates/` holds the three that can actually be
sent by the flows in `lib/auth.ts`. Paste each into the matching template
in Auth → Emails:

| File | Supabase template | Subject | Sent when |
|---|---|---|---|
| `confirm-signup.html` | Confirm signup | `Confirm your email` | an account is made with an email and a password |
| `reset-password.html` | Reset password | `Set a new password` | `/auth/forgot` |
| `change-email.html` | Change Email Address | `{{ if .Email }}Confirm your new address{{ else }}Confirm your email{{ end }}` | an anonymous user attaches an email, **which is nearly every account**, and when an account with an email swaps it |

They are the app's own look (DESIGN.md), so paste the new ones in the day the new look goes
live and not before. They say a link lasts an hour, the same as the app does: check
Auth → Emails → Email OTP Expiration says 3600.

An anonymous user who gives an email is, to the auth server, an address changing from
nothing (`updateUser`, `sendEmailChange` in supabase/auth), so they are sent "Change Email
Address" and never "Confirm signup". `{{ .Email }}` is empty for them. That template and its
subject both ask, and say what `/signup`'s inbox page tells them to look for
(`lib/auth-words.ts` `LETTER`, held by `lib/emails.test.ts`). Paste the subject as it is:
Supabase reads it as a template too.

All three exist because Supabase picks between them itself. Leave one on
the stock template and it arrives in a different voice with a different
sender name, which reads as a phishing attempt.

Magic-link and invite templates are deliberately not provided: the app uses
email and password, Apple (in the iPhone app) and Google, and none of the
three sends either.

## Where the links land

Set in code, not in the dashboard, so the two can't drift:

- Signup → `${NEXT_PUBLIC_SITE_URL}/auth/callback`
- An anonymous user's email → `${NEXT_PUBLIC_SITE_URL}/auth/reset?first=1`, where they pick a password
- Password reset → `${NEXT_PUBLIC_SITE_URL}/auth/reset`

Every one the iPhone app sends carries `from=app` too (`markFromApp`). Mail opens it in Safari,
because there are no Universal Links before 1.1, and picking a password there signs the app out:
the auth server ends every session but the one that picked it. So the page it lands on ends with
a key that opens the app (`com.speakethos.app://`, `lib/native.ts`), and the app, coming forward,
is at a sign-in with the address already in it (`lib/email-news.ts`). `scripts/check-letter.mjs`
walks it in two browsers.

One person is sent one letter a minute, whichever address it is to, and only the newest link
works (supabase/auth, `mail.go` and `one_time_token.go`). "Check your inbox" counts that minute
by its own clock. A forgotten password's page says the same thing to an address that has no
account, because the server turns only the others away.

Reset points straight at the form rather than through the shared
callback. That's not a shortcut: routing both through one page means the
page has to work out which kind of link it is by reading the URL
fragment, and the Supabase client consumes that fragment as it starts
up. Picking the destination when the mail is sent removes the race
entirely.

`NEXT_PUBLIC_SITE_URL` must be set in Vercel (production and preview) or
the links come back to whatever origin the browser happened to be on.

## Not built yet

Reminders by email. The web has push (`app/api/push/cron`) and the iPhone app
books its own (`lib/native-reminders.ts`); email is the answer for a browser
that has neither, and it needs a sending path of its own rather than Supabase
Auth's. Nothing here blocks it.
