# Rules for any AI agent working on AssetFlow

(This file is identical to AGENTS.md. Claude Code reads CLAUDE.md, other tools read AGENTS.md. Keep both in sync.)

AssetFlow is a native mobile app (Expo, React Native, TypeScript) with a Supabase backend. The human needs a working demo FAST and cannot afford surprises on demo day.

## Every session, in this order
1. Read `SPEC.md` (how the product works), `DEMO_DATA.md` (exact seed data), `DESIGN_TOKENS.md`, `INTEGRATIONS.md` (contracts for the AI reader and email), then `PROGRESS.md`.
2. Pick the FIRST milestone in `PROGRESS.md` that is not ticked. Do not choose your own scope. Do not skip ahead. If you think it is too big for one sitting, split it into smaller milestones in `PROGRESS.md` first, then start the first piece.
3. For a new milestone, write a short plan (files you will touch, tests you will add) and show it to the human BEFORE writing code, unless the human told you to go ahead. In Claude Code, use plan mode.
4. Build the milestone. Write the tests listed for it FIRST or alongside the code. Add any extra tests you think are needed.
5. Run `npm run check` (typecheck, lint, unit tests). For milestones that touch the database also run the database tests. For milestones with a screen flow, run the end-to-end flow listed (or walk it by hand on a simulator and say you did).
6. The milestone is done ONLY when every test and every "Done when" item passes. Never tick a box on a guess. If a test fails and you cannot fix it, leave the box unticked and write what fails in "Blockers".
7. Update `PROGRESS.md`: tick the boxes, add 2 to 4 lines to "Log" (date, what changed, what is next, anything surprising), update "Decisions".
8. Ship it through git (see "Git workflow" below), then STOP and tell the human what to try by hand on their phone. Do not start the next milestone in the same message unless asked.

## Keep the instructions current (the human's rule)
The next agent starts with no memory of any conversation. Whenever the human changes behavior, wording, design or how we work, or you fix a gap in the docs, update the instruction files in the SAME pull request:
- Behavior and wording: `SPEC.md` (and `design/screen-text.txt` if screen text changed)
- Seed data: `DEMO_DATA.md` (and `supabase/seed.sql`)
- Integration contracts: `INTEGRATIONS.md`
- Look: `DESIGN_TOKENS.md`
- How we work: this file AND `AGENTS.md`
- What was decided and what is done: `PROGRESS.md` ("Decisions" and "Log")

Replace the old statement instead of adding a second one that contradicts it. The canvas (`design/App.canvas.html`) is not edited; when the product differs from it, say so in SPEC 13b.

## Hard rules
- Supabase auto-grant is turned OFF on this project. In every migration, after creating a table: enable RLS, add the policies, and explicitly grant select, insert, update and delete on it to `authenticated`. NEVER grant anything to `anon`. Postgres lets anyone run a new function by default, so revoke that too (a database test fails otherwise).
- `SPEC.md` is the source of truth for behavior and copy. `design/App.canvas.html` is the picture reference (open it in a browser). If they disagree, SPEC.md wins. If SPEC.md is silent, ask the human instead of inventing features. Build nothing extra, and nothing about pricing or billing.
- Use the exact UI text from SPEC.md and `design/screen-text.txt`. Never say "checks" for troubleshooting steps (use "Things to try" and "steps").
- Colors, fonts, spacing come from `src/theme/tokens.ts`. No hard-coded hex values in screens. Text at least 14, touch targets at least 44, accessibility labels on icon buttons.
- Role safety lives in the database (row-level security), not only in the UI. Every new table gets RLS and a test for admin, logger at the right location, logger at another location, and signed-out.
- Secrets never go in the app or in git. API keys live in Supabase Edge Function secrets or local `.env` files that are git-ignored. Commit a `.env.example` only.
- The AI and Resend email sit behind interfaces in `src/integrations/`, chosen by `EXPO_PUBLIC_INTEGRATIONS` (`stub`, `ai`, `live`). The only AI model is `gpt-6-luna`. This repository is public: never write the real email domain or a key in it.
- Do not change the database by hand. All changes are migration files in `supabase/migrations/`, applied in order, with a matching update to `supabase/seed.sql` so the demo data can be reset.
- Keep a clean separation: pure logic in `src/logic/` (no React, fully unit tested), data access in `src/data/`, screens in `app/` (Expo Router), reusable parts in `src/components/`.
- If the human is about to run out of usage, commit what works, make sure `PROGRESS.md` says exactly where you stopped and what the next command to run is.

## Working with the human
- Work on one milestone, then stop and say what to check on the simulator and which PRs merged.
- Prefer one PR per milestone; split only if quality would suffer.
- Stop and ask when you need keys, accounts or a decision.
- The human is happy for the agent to do the testing, including signing in with the demo passwords, as far as the agent's own safety rules allow. If you cannot, give short numbered steps.
- The human is new to Supabase and the terminal: give exact clicks and one command per code block.

## Git workflow (the human wants to watch progress on GitHub)
- `main` is always working. Never commit broken code to `main`, never force-push `main`.
- One branch per milestone (or per piece if you split it): `m5-add-equipment`, `m6a-report-problem`. Create it from an up-to-date `main`.
- Commit small and often (every working step, at least every 30 to 45 minutes of work) with messages like `M5: capture screen with progress bar`. Push the branch after every few commits so progress is visible on GitHub.
- When the milestone's tests pass, open a pull request with `gh pr create` using the PR template: what changed, which PROGRESS boxes were ticked, how to try it by hand, test output summary. Title: `M5: Add equipment`.
- Wait for the CI check (`.github/workflows/check.yml`) to pass. If it fails, fix it on the branch. Then squash-merge into `main` yourself with `gh pr merge --squash --delete-branch` (the human pre-approved merging when checks are green) and `git pull` main.
- `PROGRESS.md` is updated inside the same PR, so the merge shows the ticked boxes.
- If the human says to work straight on `main`, still push after every milestone and every few commits; never leave more than one milestone unpushed.
- Never commit `.env`, keys, or `node_modules`. If a key is committed by mistake, tell the human immediately so they can rotate it.
- If `gh` is not logged in or the repo has no remote, stop and tell the human the exact commands to run (`gh auth login`, `git remote add origin ...`).

## Commands
- `npm run check` runs typecheck, lint, unit tests
- `npm run test:db` runs the SQL/RLS tests (rolled back, changes nothing)
- `npm run db:migrate` applies new files in `supabase/migrations/`
- `npm run seed` WIPES the app's data and reloads the demo data
- `npm run deploy:functions` uploads `supabase/functions/` (needs `npx supabase login` once)
- `npm run check:signin` signs in as each demo user against the real database
- `npm run ios` / `npm run start` starts Expo
- `npm run e2e` runs the Maestro flows (Maestro is not installed yet)

Setup, `.env` and demo accounts are described in `README.md`.
