# Devpost description (draft)

Fill in every [bracket] with the truth before submitting. Division: **Middle & High School**.

## The problem
School students hear about olympiads, hackathons and summer programmes late, and the rules are spread over
many pages. It is hard to tell whether you are eligible, what is missing and what to do first.

## Who it is for
School students aged 13–18, starting with Uzbekistan.

## What it does
StudentRise turns the search into a plan you can check. A short profile gives a list of programmes with the
reasons each one is shown. Every requirement has a status, a source and a check date; what the organiser did not
publish is marked as such. The student gets a short weekly plan and one next step, and can compare three
programmes. It does not promise selection and shows no match score.

## How it works
React and TypeScript, an Express API and SQLite. Eligibility is a deterministic rule engine with tests.
Programme records keep their source links. The AI chat (Groq) reads those records through tools and does not
decide eligibility.

## AI disclosure
Most code, texts and design were produced with Claude (Anthropic) under the team's direction. [Other tools.]
Inside the product, Groq serves the chat model.

## Prior work
[What existed before 19 December 2026.] [What was added during the hackathon.]

## Team and contributions
[Name: what they did and can explain.]

## Limitations and next steps
Only a small set of records has fully read rules. Next: read more official rules, test with students, have the
Uzbek text reviewed.
