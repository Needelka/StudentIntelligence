# StudentRise

StudentRise turns looking for opportunities into a personal plan you can check.
A school student (main audience: 13–18, from Uzbekistan and other countries) fills in a short profile, sees
programmes that match it **and why**, sees each requirement with its status and source, and gets a short
weekly plan with dates.

It does not promise admission or a result, and it does not give a match percentage.

## The main scenario

1. **Profile**: birth date, grade and leaving year, country, interests.
2. **Recommendations**: each card shows age, countries, deadline, data status and the reasons it is shown.
3. **Requirement analysis**: every requirement is *confirmed*, *not required*, *not published*, *needs checking*,
   *not met* or *to confirm yourself*, with an example of proof, the next step, the source and the check date.
4. **Plan**: up to four weeks, each with a "done when" line; dates can be recalculated without losing finished tasks.
5. **Next step**: the home screen always shows one task to do now.

Also: compare up to three programmes, see what changed in the list after editing the profile, an AI chat
(Ustoz), achievements, English / Russian / Uzbek.

## Run it

Node 22.5 or newer (uses the built-in `node:sqlite`).

```bash
npm install
cp .env.example .env     # optional: add GROQ_API_KEY for the AI chat
npm run dev              # http://localhost:3000

npm run build && npm start   # production
npm test                     # eligibility and plan edge cases, then API journeys against a real server
npm run typecheck
npx tsx scripts/check-i18n.ts
```

Without an AI key the chat says it is not configured; everything else works.
All keys are read on the server only. See `.env.example` for every variable.

## Architecture

```
React (src/client) ──► Express API (src/server) ──► SQLite (accounts, profiles, plans)
                              │
                              ├─ data/*.json          programme records and their sources
                              ├─ eligibility.ts       deterministic rules, no AI
                              ├─ plan.ts              preparation outline + published requirements
                              ├─ sync.ts, links.ts    public feeds and daily link checks
                              └─ ai/                  chat through Groq or Anthropic
```

`src/shared` holds the zod schemas used to validate input and data.

## Where the data comes from

- `data/opportunities.json`: programmes read by hand from the organisers' pages. Each keeps its sources,
  `lastVerified`, gaps and conflicts. A record marked verified or partial must have an official source.
- `data/catalog.json`: recurring contests with name, organiser and official link only. Their rules have not been
  read, so the app says so and confirms nothing for them.
- Public feeds: Devpost, Codeforces, CTFtime, Lichess, marked as imported.
- Links are checked daily; a link that stops opening is flagged and no longer recommended (`/api/health/links`).

Records are a snapshot. Deadlines and rules change: the official page wins.

**Verification owner:** _[name of the team member who re-checks records]_, at least weekly and before the demo.

## Eligibility rules

`src/server/eligibility.ts` compares the profile only with rules a source published.

- An unpublished rule is unknown, never met.
- A missing profile field gives "needs checking".
- Unofficial and link-only records can never confirm eligibility.
- Conditions only the student can know are listed to confirm, not counted as met.
- The AI never decides eligibility and never writes programme facts.

Edge cases (age boundaries, unknown cut-off dates, countries, closed deadline) are in `scripts/test-rules.ts`.

## Privacy

Passwords are hashed with scrypt, tokens stored as SHA-256 hashes. Users can export and delete their data in
Profile. The privacy page is at `/privacy`; it has not been reviewed by a lawyer.

## Known limitations

- Few records have fully read rules; most of the list is link-only.
- "Proof" examples, skill gaps and weekly tasks are general advice, not organiser rules.
- The time estimate (about 3 hours a week) is a planning guess, not a measurement.
- AI replies have been tested against a local stub in development; test with a real key before relying on them.
- The Uzbek text needs review by a native speaker.
- No user study has been run yet (see `docs/USER_TEST.md`).
- Without a persistent disk on the host, the database is reset on redeploy.

## AI use (disclosure)

- **Building:** most of the code, texts and design were produced with Claude (Anthropic), following the team's
  requirements and feedback. _[Team: add any other AI tools you used.]_
- **In the product:** the Ustoz chat uses a model served by Groq (Anthropic as an alternative). It reads programme
  facts from the database through tools.

## Prior work and the hackathon window

Cosmo Hacks 2026 asks to disclose work done before 19 December 2026.

- Existed before 19 December: _[team: list it honestly. Project files and the data check are dated 4 December 2026.]_
- Added during the window: _[team: list it, matching the Git history.]_

## Team

_[Name — role — what this person built and can explain]_ (one line per member)
