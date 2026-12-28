# Ethos

Five minutes of speaking a day, measured, until speaking clearly under
pressure is a trait, not a performance.

## Run it

```
npm install
cp .env.example .env.local   # add keys, see below
npm run dev                  # http://localhost:3000
npm test                     # every unit test
```

No keys to hand? `STATE.md`, "Checking your work", has the line that runs the app
with none, and the script that photographs any screen of it with somebody's
stand-in recordings.

- `OPENAI_API_KEY`: required. The engine counts from the words and their times.
- `ANTHROPIC_API_KEY`: optional. The coach. Without it a recording still comes
  back with everything that is counted, and no Ethos number.
- Supabase vars: optional. Apply every file in `supabase/migrations/`, in
  order, to a project to store recordings; without them nothing is kept.
- `PREMIUM_UNLOCK_CODE`: the invite code `/api/redeem` accepts. Unset, codes
  are off.
- VAPID + `CRON_SECRET` vars: reminders on the web. The database's own clock
  sends them, and GitHub's is the spare: `docs/reminders-ops.md`.
- Everything else that changes behaviour is in the table in `STATE.md`.

A phone needs HTTPS for the mic. Every push to a branch gets its own private
preview from Vercel, and a push to `main` is a release: the website and the
iPhone app, which loads it. The app itself is `docs/native/ios.md`.

## Start a build session (Cowork / Claude Code)

Drop this folder in as the project root and say:
"Read CLAUDE.md, then STATE.md, then DESIGN.md."
What to do next is `future.md`, from the top.

## Map

- CLAUDE.md            : how to work here
- STATE.md             : the whole system on one page (start here)
- DESIGN.md            : how the app looks and feels, and the look loop
- COPY-RULES.md        : the words
- future.md            : what is next, and what waits on Timothy
- DECISIONS.md         : every decision and why, by number; search it
- docs/duo/plan.md     : the look of December 2026, and its reasons
- docs/vision.md       : what this is, hard constraints
- docs/native/         : the iPhone app and App Review
- docs/archive/        : what STATE.md, the build plan and the design rules used to say

History, from before that look: docs/brand.md, docs/mechanics.md, docs/look/,
design/ and prototype/.
