# StudentRise

A workspace for students: verified opportunities, an honest eligibility checker, an AI advisor,
an essay coach, a growth record, an application tracker — and **Next Move**, one clear next step
with the reasons and the source behind it. Built for CosmoHack 2026.

## Run it

Requires **Node ≥ 22.5** (uses the built-in `node:sqlite`, which prints an "experimental" warning).

```bash
npm install
cp .env.example .env          # then set GROQ_API_KEY (or ANTHROPIC_API_KEY)
npm run dev                   # http://localhost:3000  (Vite inside Express, hot reload)

# production-style
npm run build && npm start    # http://localhost:3000
npm test                      # 57 API journey checks (spawns the real server)
npm run typecheck
```

The app starts without a key. Then the Advisor, essay feedback and AI framing show a setup
screen / explicit message; everything else (opportunities, eligibility, Next Move ranking,
plan, growth, editor, versions) works.

## Credentials / integrations

| Variable | Needed for |
|---|---|
| `GROQ_API_KEY` | Advisor, essay feedback, Next Move wording through Groq. Server-side only; never sent to the browser. |
| `GROQ_MODEL` | optional, default `openai/gpt-oss-120b` |
| `ANTHROPIC_API_KEY` / `ANTHROPIC_MODEL` | alternative provider (default model `claude-sonnet-5-5`). Used only when no Groq key is set, unless `AI_PROVIDER` says otherwise. |

No other external service is used.

## How trust works

- `data/opportunities.json` holds 11 hand-checked records. Each keeps its sources (official / third party),
  `lastVerified`, listed gaps and conflicts. `verified`/`partial` records must have an official source (enforced at startup).
- The LLM **never writes opportunity facts**. It calls tools (search, get, profile, plan); results are
  rendered from the database via `[[opp:id]]` tokens, unknown ids are stripped server-side.
- Eligibility is a deterministic rule engine: `meets_published` / `cannot_verify` / `not_eligible`.
  An unpublished rule is *unknown*, never "met". Unverified records are capped at `cannot_verify`.
- Next Move ranking is transparent and computed without AI; AI only adds wording, validated with zod.
- Failed AI calls are shown as errors and are not stored; nothing is faked.
- Demo account is labelled everywhere and its entries say "Demo data".

## Known limitations (honest list)

- Accounts are anonymous cookie sessions tied to one browser (no email login yet). Export/delete is in Profile.
- AI paths were tested against a local stub of the Messages API (`scripts/stub-anthropic.ts`, test harness only),
  **not** against the live API in this build environment — run once with your key to confirm.
- Deadline strings inside records (`deadlineText`, cycle notes) are English-only; UI and eligibility text are EN/RU/UZ. Server error messages are English only.
- Data is a snapshot (last checked 2026-12-04). Re-verify against official pages before relying on any date.
- University Explorer is intentionally **not built** (see Roadmap in the app).
- CosmoHack: official dates, rules on pre-written code and team eligibility are unconfirmed — verify with the organisers.

## Structure

```
data/opportunities.json     curated records
src/shared                  schemas & labels (zod)
src/server                  Express API, SQLite, eligibility, next-move, AI (ai/)
src/client                  React app (pages/, components/, styles/app.css, dict.ts)
scripts/                    test-api.ts, check-i18n.ts, stub-anthropic.ts (test only)
```

## Landing page

Centred hero over a faint grid with light pulses running along it (top of the page only), then a scripted
21-second tour of the product, three stages of 7 s (Profile, Opportunities with the fit check, Plan; moving cursor, timeline underneath, click a
segment to jump), a wall of real organisers from the database (grey to ink on hover), a three-step story with real app screenshots,
a bento of capabilities, an animated community window, a "notes and spreadsheets" card, an FAQ, a closing card
and a footer with a large StudentRise wordmark. Nav: How it works, Features, Community, FAQ,
Log in, See how it works, Start now (sheet menu on mobile). Boot animation min 1.8 s, once per session.
Names, deadlines, criteria, sources and check dates come from real records (`/api/opportunities`). The example
student, tasks, essay feedback and bars are labelled examples. The community window is a concept preview only:
no Discord server exists. There are no testimonials, user counts or partner logos; the wall shows organisers
whose programmes are in the database, not partners.
Sign up and Sign in live in the top bar, the footer and on `/signup` and `/signin`.

Not built yet: password reset and email verification for accounts.

## App interface

All signed-in pages share one skin (the block marked "app skin" at the end of `src/client/styles/app.css`):
type scale 12/14/15/18/24/32, controls 40/32 px with 10 px radius, one primary (blue), one secondary (outline)
and one text button, a compact page header, quiet dot markers in lists, and a dark "next move" panel on Overview.
Reference research was limited to what was reachable: Resend's public page, Linear's published redesign notes and
Stripe's published colour-system notes. Vercel, Raycast and Notion could not be opened from this environment.

## Language

English, Russian and Uzbek, each at its own address (`/en`, `/ru`, `/uz`) with its own HTML document (written by `scripts/pages.mjs` after the build) and its own string file. An address without a language redirects to the visitor's last choice, then the browser's language, then English. The header button shows the current language and opens the list; choosing one loads that language's page. Uzbek record texts are in `data/opportunities.uz.json`. The Uzbek translation still needs a native speaker's review.

A loading screen is shown on every load and every page change.

### Landing v6.3
- The Discord concept window is now flush to the right viewport edge at any width (the cause was an old `max-width` rule on `.dc`).
- New: a route band (Ambition → Achievement) that draws itself, a scroll-driven tagline reveal, a scroll-linked progress line beside the steps, per-word hero entrance. All respect `prefers-reduced-motion`.
- Warm paper background with ink borders, a hard-offset shadow on the demo and an ink-navy closing card.


## Accounts (real, no mock)

- **Email + password.** Sign-up creates an *unverified* account and sends a confirmation link through Resend. Nothing signs in until the link is opened (24 h, single use). Sign-in before that returns a clear "confirm your email" error with a resend option.
- **Password reset.** `/forgot` sends a one-hour, single-use link; the reply is identical whether or not the address exists.
- **Google.** Authorization-code flow with a state cookie; the code is exchanged server-side with the client secret, and `aud`, `iss`, `exp` and `email_verified` are checked. A Google sign-in with an address that already has an account links to it. If that account was never confirmed, its password is discarded, so nobody can pre-register someone else's address.
- Tokens are stored only as SHA-256 hashes. Passwords use scrypt. Per-IP and per-email rate limits apply.
- Buttons are honest: "Continue with Google" appears only when the Google keys are set, and sign-up refuses (503) in production when no email key is set instead of creating accounts nobody can confirm. In development (no `NODE_ENV=production`, no key) the confirmation link is printed in the server console and shown on screen, labelled as development only.

### Setting it up on Render (Environment tab)

| Key | Value |
| --- | --- |
| `RESEND_API_KEY` | from resend.com → API Keys |
| `EMAIL_FROM` | `StudentRise <hello@your-verified-domain>` |
| `GOOGLE_CLIENT_ID` / `GOOGLE_CLIENT_SECRET` | Google Cloud Console → APIs & Services → Credentials → OAuth client ID (Web application) |
| `APP_URL` | your public URL (optional on Render, which provides `RENDER_EXTERNAL_URL`) |
| `GROQ_API_KEY` | for the AI features (or `ANTHROPIC_API_KEY`) |
| `DB_PATH` | a path on a Render persistent disk, for example `/var/data/app.db` |

In Google Cloud Console add `https://YOUR-APP.onrender.com/api/auth/google/callback` as an **Authorised redirect URI** and set the OAuth consent screen (while it is in "Testing", only listed test users can sign in). Without a persistent disk the SQLite file is wiped on every deploy.

Build command `npm install && npm run build`, start command `npm start` (with `NODE_ENV=production`).

## App interface (after sign-in)

Side menu (bottom bar on phones), a seven-step path on the home screen that fills in from the student's own records, and a stats column. The landing page no longer has a demo button; the labelled demo session is still available through `POST /api/session/demo`.

Essay Lab was removed from the interface (its API endpoints remain). Home shows three steps: profile, opportunities, plan.

## Events (r30)

- `data/opportunities.json`: 11 hand-checked records.
- `data/catalog.json`: ~160 recurring contests and programmes. Name, organiser, official link only. Dates and rules are not stored; links have not all been opened by hand. The server drops links that answer 404/410.
- Live feeds (`src/server/sync.ts`): Devpost, Codeforces, CTFtime, Lichess. Refreshed on start and every 6 hours. `SYNC=0` turns it off.
- `/api/session/demo` exists only when `ENABLE_DEMO=1` (tests).
- If the configured Groq model has been retired, the server switches to an available one and logs a warning.
