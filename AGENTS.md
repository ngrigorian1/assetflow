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

## Hard rules
- `SPEC.md` is the source of truth for behavior and copy. `design/App.canvas.html` is the picture reference (open it in a browser). If they disagree, SPEC.md wins. If SPEC.md is silent, ask the human instead of inventing features. Build nothing extra, and nothing about pricing or billing.
- Use the exact UI text from SPEC.md and `design/screen-text.txt`. Never say "checks" for troubleshooting steps (use "Things to try" and "steps").
- Colors, fonts, spacing come from `src/theme/tokens.ts`. No hard-coded hex values in screens. Text at least 14, touch targets at least 44, accessibility labels on icon buttons.
- Role safety lives in the database (row-level security), not only in the UI. Every new table gets RLS and a test for admin, logger at the right location, logger at another location, and signed-out.
- Secrets never go in the app or in git. API keys live in Supabase Edge Function secrets or local `.env` files that are git-ignored. Commit a `.env.example` only.
- The AI photo reader and Resend email are STUBS behind interfaces in `src/integrations/`. Do not call real services until milestone M13, and only after the human confirms the accounts and keys exist.
- Do not change the database by hand. All changes are migration files in `supabase/migrations/`, applied in order, with a matching update to `supabase/seed.sql` so the demo data can be reset.
- Keep a clean separation: pure logic in `src/logic/` (no React, fully unit tested), data access in `src/data/`, screens in `app/` (Expo Router), reusable parts in `src/components/`.
- If the human is about to run out of usage, commit what works, make sure `PROGRESS.md` says exactly where you stopped and what the next command to run is.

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

## Commands (fill in after M0)
- `npm run check` runs typecheck, lint, unit tests
- `npm run test:db` runs the SQL/RLS tests
- `npm run e2e` runs the Maestro flows
- `npm run start` starts Expo
- `npm run seed` resets the demo data
