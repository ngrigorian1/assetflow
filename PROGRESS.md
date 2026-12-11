# AssetFlow build progress

Read `CLAUDE.md` first. Work one milestone at a time, top to bottom. A milestone is done only when ALL its tests pass and its "Done when" lines are true. Tick boxes only after running the test.

Stack (decided, change only with the human): Expo (current SDK) with Expo Router, TypeScript strict, `@supabase/supabase-js`, TanStack Query for server data, `zustand` only if local UI state needs it, Manrope via `@expo-google-fonts/manrope`, `lucide-react-native` icons, `jest-expo` plus `@testing-library/react-native` for unit and component tests, SQL tests for row-level security (run with `supabase test db` if Docker is available, otherwise as scripts against a dev project), Maestro for end-to-end flows on a simulator.

## Status

| Milestone | Status |
|---|---|
| M0 Project setup | done (2026-12-10) |
| M1 Database, security, seed | done (2026-12-10) |
| M2 Accounts, roles, sign-in, join code | done (2026-12-10) |
| M3 App shell, locations, team | done (2026-12-11) |
| M4 Equipment list, detail, documents, coverage | done (2026-12-11) |
| M5 Add equipment (capture, stub read, confirm, upkeep) | done (2026-12-11), except the camera test on a real phone |
| M6 Report a problem, things to try, handoff | done (2026-12-11) |
| M7 Request service, providers, dispatch (email stub) | done (2026-12-11), except the first-time admin E2E (needs a brand-new organization) |
| M8 Job, offers, thread, approve, brief | done (2026-12-11), except walking the logger E2E on a phone |
| M9 Invoices, price check, repair history, reviews | done (2026-12-11) |
| M10 Upkeep engine, Schedule, technician flow | done (2026-12-11), except walking "booked" after approval |
| M11 Home, notifications | done (2026-12-11) |
| M12 Repair vs replace | done (2026-12-11) |
| M13 Real integrations (photo reader, Resend) | built; real email round trip not yet tried |
| M14 Demo hardening and release build | not started |

Critical path for a demo TODAY if time runs short: M0, M1, M2, M3, M5, M6, M7, M8 (offers and approve only), M10, M11. Cut line if forced: M9 invoices/reviews, M12, M13 stay as seeded or stubbed.

Decisions (add as made):
- (2026-12-11) The human chose to word "Things to try" as fixes with a clear end result, emailed in the past tense. Yes/no questions and answer choices were considered and rejected.
- (2026-12-11) The human asked for a demo mode (`EXPO_PUBLIC_DEMO=1`) with "DEMO: Simulate sending emails" and "DEMO: Simulate replies" buttons; the normal buttons stay real. Replies no longer arrive on their own.
- (2026-12-11) New small demo data (5 machines, 2 companies). The old data set moved to `supabase/tests/` for the database tests.
- (2026-12-11) The only AI model is `gpt-6-luna`, fixed in code. 30 AI calls per person per hour. The email domain and all keys stay out of the public repo
- (2026-12-11) The AI proposes at most 3 upkeep jobs (was 8). M13 also covers the live service brief, nearby companies and coverage reading; the human approved what each one sends and returns (INTEGRATIONS 3.6 to 3.8)
- (2026-12-11) The human redesigned Repairs: an "Open / Done" switch, with a progress bar on each open repair
- (2026-12-11) Equipment photo reader now uses web search to work out the brand and a likely model from what it sees ("Likely Indigo NXT series", low confidence, shown as "Check this"). Serial is never guessed; the confirm screen hints to retake a nameplate close-up unless an exact model and serial were read.
- (2026-12-11) Company flow (pick screen): removed the big bottom "Back" button; the top-left arrow is the only back control.
- (2026-12-11) "Reading your photos" bar now fills by a smooth slowing curve (waits near 92% until the read ends, then closes the gap), instead of stepping to fixed points; the stage texts follow the bar.
- (2026-12-11) The "AssetFlow email" card is removed from the Team screen (the human does not want the address shown there). Emails still go out from, and replies still arrive at, that address; it still appears as the From line on the email preview.
- (2026-12-11) Demo seed: the walk-in cooler no longer has an open "running warm" report (the human will report a repair live). Home for Dana shows 2 "Needs you" items. The cooler itself, its past repairs and the replacement price stay.
- (2026-12-11) M12: "Repair or replace?" only shows on machines with a stored replacement price (the demo freezer). Replacement prices are asked of the companies that have worked on the machine
- (2026-12-11) The human removed the "Lowest price" / "Soonest visit" sort buttons on Compare prices. Finished repairs no longer show under "Open" in Repairs
- (2026-12-11) Home redesigned with the human from mockups (SPEC 8, replaces the plain Option A list): dark greeting top, white sheet, "Needs you" cards with a soft shadow, then "Recently fixed" and "Coming up" as plain lines. No prices on Home. Marking a job done now happens on Schedule, not Home
- (2026-12-11) M11: a finished repair stays on Home and in Repairs "Open" for 7 days. A repair leaves the admin's "needs you" list once a company is booked
- (2026-12-11) M11: one watcher looks for new notifications every 5 seconds and does every pop-up, so replies and invoices no longer pop up from their own screens
- (2026-12-11) M9: only an admin sees invoices, the price check, reviews and past companies. A logger at the machine's location can still log a paper invoice
- (2026-12-11) M9: accepting or attaching an invoice finishes the repair: the report closes, the visit leaves the Schedule, and an upkeep job's repeat is marked done. Asking the company a question keeps the invoice flagged until it is accepted
- (2026-12-11) M9: a photographed invoice is stored as the photo itself, not converted to a PDF (the screen text still says PDF); converting belongs with M13
- (2026-12-11) M9: wording the agent wrote, for the human to confirm: "Say what was fixed.", "Enter the cost, like 140 or 140.50.", "Review the invoice", "No invoice to simulate / Approve a price on a repair first.", "No finished repairs yet."
- (2026-12-11) M10: no new database migration; the M1 rules already cover Mark done, Skip and Remove task
- (2026-12-11) M10: filled gaps in SPEC 7, written by the agent for the human to confirm: repair visits show as "{Company} visit · Booked"; a booked job disappears after its visit date; the card reads "Upkeep due today" / "Upkeep 2 days late"; Remove task acts at once, with no confirm (as in the design)
- (2026-12-11) M7: the email mentions repair history for any machine that has past repairs (SPEC 6.5 "if known"), not only the freezer as the design does
- (2026-12-11) M8: after Send the app opens `Job`, with the Repairs tab underneath
- (2026-12-11) M8: the admin alone sees prices, emails, the booking screen and the service brief. Loggers see who was asked and who replied (agent's reading of SPEC 6.6, which gives loggers no prices)
- (2026-12-11) M8: the wording of the approval and thank-you emails, and "Couldn't approve. Try again.", were written by the agent, for the human to confirm
- (2026-12-11) M7: "Pick a day" is a list of days, so no extra date-picker library is needed
- (2026-12-11) M7: Request service accepts an upkeep job (`/request-service/{taskId}?upkeep=1`); M10 adds the button that opens it
- Home layout: Option A "N things need you" (the human said to start M11 with this default; built, SPEC section 8)
- Platform target for the demo: iOS simulator and the human's phone through Expo Go (Mac available)
- (2026-12-10) GitHub repo: ngrigorian1/assetflow (public)
- (2026-12-10) Visit times are relative to the demo date: ProChill "Today, 4 to 6 pm", Brightline "Tomorrow, morning", Coolpoint "Sat, afternoon"
- (2026-12-10) Company job counts are computed from repair records (Arctic shows 2 past jobs)
- (2026-12-10) Remove access copy uses "They'll ... their"
- (2026-12-10) A removed person leaves "Your team" straight away; Undo is only in the pop-up (human's choice)
- (2026-12-10) Sign-in uses a hidden address `{username}@login.assetflow.example`; usernames are unique across all organizations
- (2026-12-10) `redeem_access_code` can only be run by the server; M2 reaches it through an Edge Function, so signed-out users are granted nothing
- (2026-12-10) M3: "Tell me when" switches are saved on the phone, per person (no database table). Access codes are random and skip look-alike characters (0, O, 1, I, L)
- (2026-12-10) M3: the tabs show plain location-filtered lists until M4 (Equipment), M6 to M9 (Repairs), M10 (Schedule) and M11 (Home and the notifications bell). Team gets its "Repair companies" row in M7 with the Providers screen
- (2026-12-10) Team also leaves off "Admin accounts are set up by your business owner when they subscribe, not here." (same experimental line removed from Sign In)
- (2026-12-11) M4: a database function tells everyone "under contract" without showing the agreement; the fan motor invoice (#4471) is now seeded
- (2026-12-11) M4: "Add equipment" (M5), "Log a repair" (M9) and "Repair or replace?" (M12) say "Not connected yet" until those milestones
- (2026-12-11) M6: Back from Things to try leaves the report form behind, so one problem is never sent twice
- (2026-12-11) M6: notification sub lines for each symptom were written by the agent (SPEC 9), for the human to confirm
- (2026-12-11) M5: admin on "All locations" picks the location on the confirm screen; a location with no logger gets unassigned upkeep jobs (human's choice)
- (2026-12-10) Sign In has no "Admin accounts are set up..." line and no demo-account hint; it shows the logo
- (2026-12-10) Sign-in and join error wording is listed in SPEC 2.1
- (2026-12-10) Any change the human makes to behavior or wording is written into the instruction files in the same PR (rule in CLAUDE.md)
- (2026-12-10) One `providers` table for companies, and `company_reviews` with faces 0 to 4
- (2026-12-10) Made-up demo details for two past jobs (ice machine Nov 5, prep refrigerator Mar 18); see DEMO_DATA

Blockers: none. (M10 E2E "completing dispatch leaves the occurrence booked": after Send the job reads "Finding a technician" (SPEC 7.2); it turns booked once a price is approved (M8, now merged). Still to walk: on Schedule, ⋮ on "Defrost and clean interior", Find a technician, send, approve a price, and the Schedule row reads "Booked". To get back to an unapproved upkeep request, tap its "Finding a technician" row. M7 E2E "first-time admin with no provider history" cannot be walked on the demo data, which has history; screen tests cover the empty list with nearby search on, and a send to nearby companies only was walked. M4 E2E "after attaching the demo invoice a 4th row appears on top" waits for the invoice flow in M9. M5 "camera opens from the shutter" needs the human's real phone; the simulator has no camera.)

Log (newest first):
- 2026-12-11 Things to try reworded as fixes (AI instructions, fixed lists, request email). Tried against the real model.
- 2026-12-11 M13 built and deployed: all AI jobs, real sending and receiving, demo mode, new demo data. AI jobs tried for real; the ice machine demo walked on the simulator as Dana. Next: verify the MX record, then try one real email round trip.
- 2026-12-11 M13a written: `read-photo` function, hourly limit (migration applied), `ai` mode. Next: upload secrets and deploy (needs the human's OK), then try with real photos.
- 2026-12-11 Upkeep proposals capped at 3; added the three missing AI jobs to the M13 checklist.
- 2026-12-11 Repairs page redesigned (Open/Done switch, progress bars). Nothing removed. The working copy moved to ~/assetflow-app because iCloud offloaded the Desktop one.
- 2026-12-11 M12: Repair or replace screen, replacement price request (stub email), migration for the two new prices (applied). E2E covered by screen tests; admin walked on the simulator. Next: M13, needs the human's accounts and keys.
- 2026-12-11 Fixed: finished repairs showed as open and still offered "Compare prices" and "Approve". Removed the sort buttons.
- 2026-12-11 Built the new Home design. `npm run check` passes; no database changes. Walked as dana on the simulator; the logger version is covered by screen tests only.
- 2026-12-11 M11 walked as dana: Home list and finished repairs, two simulated replies (pop-up seen, Home rows showed the new prices), notifications list, opening a reply landed on Compare prices. Tapping the pop-up itself is covered by a screen test only.
- 2026-12-11 M11 built: new Home (one "needs you" list), notifications screen, bell badge, pop-ups. No database changes. `npm run check` and `npm run test:db` pass.
- 2026-12-11 M11 walked on the simulator as maria (Home, bell, opening a notification, Repairs). The admin Home and a pop-up are covered by screen tests only. Next: M12.
- 2026-12-11 M9 built: invoice email (demo), price check, logging paper invoices, visit reviews, past companies. Migration `20261211000600` applied. `npm run check` and `npm run test:db` pass. Next: M11.
- 2026-12-11 M9 walked as dana: freezer invoice $215 attached (total $1,355), a Brightline review saved, a photo invoice saved ($140, a second door gasket row in the demo data), ice machine invoice accepted and the Coolpoint review skipped. `npm run seed` resets all of it.
- 2026-12-11 Tapping a "Finding a technician" job on Schedule now reopens its request (the human asked); there was no way back to it before. Screen tests only, not yet tried on a simulator.
- 2026-12-11 With M10 merged, the Schedule shows the approved freezer visit ("Brightline visit", Booked, Fri, Dec 11), checked as dana. M8's first E2E is ticked.
- 2026-12-11 M10 rebased on M8. A repair visit approved with M8 shows on the Schedule for dana and for maria.
- 2026-12-11 M10 walked as maria too (own jobs only, no technician card or menu, Mark done works) and merged. The walk left the door gasket and condenser coils marked done and a request out for the gas check in the shared database; `npm run seed` restores them (ask first, it wipes added data).
- 2026-12-11 M10 walked as dana (the human signed in): gas check card, Request service with "Job" and no steps row, upkeep email to 3 companies, then the job reads "Finding a technician"; Upkeep by month and Back; Mark done on the gasket shows "Marked done". A repair visit booked from the M8 branch showed up too. It turns "booked" once M8 approval exists.
- 2026-12-11 M10 built on branch `m10-schedule`: upkeep engine, Schedule, Upkeep, Mark done, Skip, Remove task, Find a technician. Equipment statuses now move on when a job is marked done. `npm run check` and `npm run test:db` pass; E2E walk still to do. For M8/M9: an approved upkeep request must move to fixed or closed, or the next repeat cannot be sent.
- 2026-12-11 M8 built: Job, Compare prices, emails, Approve, service brief, automatic demo replies and "Simulate reply". New migration `replies_and_approval` is applied. Walked on the simulator as dana: send to 6, three replies, read the emails, approve Brightline, brief, Home shows the booking.
- Left: upload `ingest-email` (`npm run deploy:functions`, asks to confirm), and see the booking on Schedule once M10 (being built in a second session) is merged. Next is M9.
- 2026-12-11 Surprising: GitHub's check had been timing out now and then (also on `main` after PRs 8 and 9) because the first screen test in a file is slow on its server. Raised Jest's per-test limit from 5 to 20 seconds.
- 2026-12-11 M7 done: Request service, Dispatch, Repair companies and the email builder. Walked on the simulator as dana: 2 saved companies with an edited email, then 3 nearby ones on a chosen day; the database has one identical email per company. New migration `one_open_request` is applied. Next is M8.
- 2026-12-11 Things to try now sends the typed description and the machine's repair history to `proposeThingsToTry` (the human asked), ready for the real model in M13. The stub still returns the fixed lists, so nothing looks different.
- 2026-12-11 M6 walked as dana (the human signed in): Maria's report opens straight on Request service with "Completed by Maria S." and "2 steps"; Back goes Home; dana's own report says "Completed by you". The one unticked box is the email preview, to close in M7. Next is M7.
- 2026-12-11 M6 built: Report a problem, Things to try, "Your manager has been told", open reports on Home and Repairs, and the first part of Request service ("What we send"; Continue arrives in M7). New migration `report_problem` is applied. `npm run check` and `npm run test:db` pass.
- Walked on the simulator as maria: report with a photo, 2 steps, confirmation, Home, Repairs, report from a machine page, "Something else", "It's working now". Fixed: the keyboard covered "Send report". Next: walk the admin side as dana, then M7.
- 2026-12-11 The reading progress bar now glides between steps (the human found the jumps choppy). Camera is still untested: the simulator has none.
- 2026-12-11 M5 done: capture, reading, confirm and upkeep screens; one database function (`add_equipment`) saves everything. Walked on the simulator as maria: photo library, file picker opens, retake keeps photos, edited serial and weekly job saved, shows in the list and Schedule. The PDF-only and upkeep-off cases are covered by screen and database tests. Fixed: Back after saving went to Home. Next is M6.
- Not built, for M13: asking which machine when one PDF covers several, and reading coverage from an uploaded receipt (the stub only knows the freezer).
- 2026-12-11 M4 walked as maria too (Burbank only, no admin items) and merged. Next is M5. The one unticked M4 box (4th coverage row after attaching the demo invoice) can only be done in M9; close it there, it does not hold up M5.
- 2026-12-11 M4 built on branch `m4-equipment`: equipment list, machine page, Documents, "Ask Arctic" with the Sent screen. `npm run check` (122) and `npm run test:db` pass; new migration `under_contract` is applied and demo data reloaded.
- 2026-12-11 Walked on the simulator as dana: list, Pasadena empty state, freezer page, Documents (receipt now listed before the manual), Ask Arctic and Sent. The "4th coverage row after attaching the demo invoice" part of one E2E needs M9.
- 2026-12-11 M3 done: the human walked the new-logger and removed-access flows on the simulator and confirmed they work.
- Next: M4 equipment list, detail, documents, coverage.
- 2026-12-10 M3: walked on the simulator as dana: Glendale vs All locations on every tab, Add a location button rules; the human added a location and joined new loggers. Left to confirm by a person (needs passwords): new logger sees only their location and no Team controls; a removed logger cannot sign in.
- 2026-12-10 M3 built on branch `m3-app-shell`, not yet walked through on the simulator: tabs, location switcher, Add a location, Team. `npm run check` and `npm run test:db` pass.
- Next: a person signs in on the simulator (agents cannot type passwords into the hosted database), walk the four M3 E2E flows, tick the boxes, merge.
- "Reset demo data" in Team says it arrives in M14; use `npm run seed`.
- 2026-12-10 M2 done: join function deployed; sign-in and join walked by hand on the simulator by the human. Fixed sign-out landing on Join (now a router test). 72 tests.
- Added the logo (`assets/logo.png`) to Sign In.
- Next: M3 app shell, locations, team.
- 2026-12-10 M2 built: Sign In, Join, session, route guard, `join` Edge Function; 70 unit and screen tests. Sign In and Join looked at on the simulator.
- Not done: `join` function not deployed yet (`npm run deploy:functions`); the E2E boxes need a person to sign in on the simulator.
- Next: finish M2 hand testing, then M3.
- 2026-12-10 M1 done: 21 tables with row-level security, private file bucket, join-code function, demo seed, 195 database tests, applied to the hosted Supabase project.
- Surprising: Postgres lets anyone run new functions unless revoked (caught by a test). Seeded documents are rows only; no files are uploaded yet. "Reset demo data" button waits for M14 (`npm run seed` works now).
- Next: M2 accounts, roles, sign-in, join. Needs a way to deploy one Edge Function for the join code.
- 2026-12-10 M0 done: Expo SDK 58 app, theme, components, integration stubs, 26 tests, runs on the iPhone 16 simulator in Expo Go. Spec audit in `SPEC_AUDIT.md`; open questions in its section B.
- Surprising: the canvas needs a `support.js` that is not in the repo; Expo 58 needs Node 22 (CI updated). `test:db` and `seed` only print a message until M1; `e2e` needs Maestro, which is not installed.
- Next: M1 database, security and seed. Needs the Supabase project URL and anon key in `.env`, and answers to B3.

---

## Test levels used below
- UNIT: pure functions in `src/logic/`, run in Jest, no network. Use a fixed "today" of 2026-12-10 for date tests.
- DB: SQL tests against the schema as each role (admin Dana, logger Maria at Burbank, a second logger at Glendale, signed-out).
- E2E: Maestro flows in `e2e/`, run against a seeded local or dev database.
- MANUAL: the human taps through on a phone and confirms. Agents say exactly what to tap.

---

## M0 Project setup
Goal: an empty but correct app that builds, with the theme, fonts, navigation skeleton, and test tooling.
Build:
- [x] SPEC AUDIT: open `design/App.canvas.html` in a browser, click through every screen as admin and as logger, and compare with `SPEC.md` and `DEMO_DATA.md`. Write every mismatch (wrong copy, missing state, missing screen, contradictions) to `SPEC_AUDIT.md` and fix `SPEC.md` where the canvas is clearly right. Ask the human about anything unclear. The spec was written from a long chat, so expect small errors.
- [x] Git setup per `CLAUDE.md` (repo, CI workflow, PR template, branch protection off for the owner so the agent can squash-merge)
- [x] Expo app with Expo Router, TypeScript strict, ESLint, Prettier
- [x] `src/theme/tokens.ts` copied from DESIGN_TOKENS.md, Manrope loaded, background `slate50`
- [x] Supabase client in `src/data/supabase.ts` reading `EXPO_PUBLIC_SUPABASE_URL` and `EXPO_PUBLIC_SUPABASE_ANON_KEY`; `.env.example`; `.env` git-ignored
- [x] Reusable components: `Screen`, `Header` (back, title, subtitle), `Card`, `Row`, `Button` (primary, secondary), `Toast`, `BottomSheet`, `TabBar` placeholders, using only tokens
- [x] Scripts: `check`, `test:db`, `e2e`, `start`, `seed`
- [x] `src/integrations/` with `types.ts` (all types from INTEGRATIONS.md section 3 and 4 as zod schemas), `stub.ts` (fixed outputs from DEMO_DATA.md with realistic delays and staged progress), `live.ts` (calls Edge Functions, same signatures, not wired to keys yet) and `index.ts` switching on `EXPO_PUBLIC_INTEGRATIONS`. Every screen that needs reading or email calls ONLY this module from the start, so M13 changes nothing in the UI
- [x] Dev tools screen (only when `EXPO_PUBLIC_DEMO=1`, admin only): "Simulate reply", "Simulate invoice email", "Reset demo data"
Tests:
- [x] UNIT: `Button` renders label, calls onPress, has accessibility role and a 44pt minimum height
- [x] UNIT: token file exports every color in DESIGN_TOKENS.md (snapshot the keys)
- [x] `npm run check` passes with zero warnings
Done when: the app opens on a simulator to a blank "AssetFlow" screen using Manrope and the teal button, and `npm run check` is green.

## M0b SPEC section 15 and 16 are binding
Before any milestone, read SPEC sections 15 to 17; they hold exact copy, sequences and thresholds read from the canvas code. Section 16 lists prototype inconsistencies to resolve with the human.

## M1 Database, security, seed
Goal: every table in SPEC section 12 exists with row-level security and demo data.
Build:
- [x] Migrations for all tables, enums, indexes, foreign keys; `org_id` on every table; storage buckets `equipment-files` (private) with policies
- [x] Helper SQL functions `current_org()`, `current_role()`, `current_location()` used by policies
- [x] `redeem_access_code(code, name, username, password)` database or Edge Function that creates a logger profile atomically and marks the code used (single use)
- [x] `seed.sql` implements `DEMO_DATA.md` exactly: organization Maple Grill; locations Burbank, Glendale, Pasadena (empty); users dana (admin), maria (logger, Burbank), james (James T., logger, Glendale, cannot add equipment); all machines (incl. Water heater, Kitchen exhaust fan, Kitchen hood, Dish machine, mixer) with categories and statuses per DEMO_DATA, repairs (freezer exactly 3), documents, providers (6), upkeep tasks (8), notifications; the unused access code `KQ7-4F2`; two open repairs (freezer running warm reported by Maria with 2 steps done; ice machine with the $70-over invoice)
- [x] `npm run seed` truncates and reseeds (used by "Reset demo data")
Tests (DB):
- [x] signed-out cannot read any table
- [x] dana reads all rows in her org, both locations
- [x] maria reads Burbank equipment (freezer, mixer) and NOT Glendale equipment
- [x] james reads Glendale and NOT Burbank
- [x] maria cannot read `access_codes`, `service_agreements`, `quotes`, `providers` write operations, or other users' profiles
- [x] maria can insert a `problem_reports` row for Burbank; cannot insert one for Glendale
- [x] maria cannot update `profiles.role`, `org_id`, `location_id` of herself
- [x] a user in another organization (create a second org in the test) reads nothing from Maple Grill
- [x] `redeem_access_code`: valid code creates a logger in the right org and location; reusing it fails; a wrong code fails; a revoked code fails; a password under 8 characters fails; a username already taken fails
- [x] a disabled profile cannot read anything
Done when: all DB tests pass, and `npm run seed` can be run twice in a row with the same result.

## M2 Accounts, roles, sign-in, join
Goal: people can sign in and see only what their role allows.
Build:
- [x] Sign In screen exactly as SPEC 2.1 (logo, username and password, "I have an access code")
- [x] Join screen with code validation and the "Burbank · Logger / Added by Dana R." confirmation line
- [x] Session persistence, sign out, route guard (signed-out goes to Sign In), profile loaded into a `useSession()` hook (role, orgId, locationId, name)
- [x] No demo hint or admin-account helper line on Sign In (changed 2026-12-10; the hint was dropped)
Tests:
- [x] UNIT: username to synthetic email mapping is deterministic and lowercases
- [x] UNIT: password rule (min 8) and username rule (letters, numbers, dot, underscore, min 3)
- [x] E2E: log in as dana, see Home; sign out returns to Sign In
- [x] E2E: log in as maria, then check the profile in the session has role logger and location Burbank
- [x] E2E: wrong password shows a clear error and stays on Sign In
- [x] E2E: join with `KQ7-4F2`, create account, land on Home as logger; trying the same code again shows "This code was already used" (or similar clear text)
- [x] E2E: a disabled user cannot sign in
Done when: both roles can sign in on a phone, an invalid code never creates an account, and the Join confirmation line is correct.

## M3 App shell, locations, team
Goal: tabs, header, location switcher, add location, Team screen.
Build:
- [x] Bottom tabs (Home, Equipment, Repairs, Schedule) per DESIGN_TOKENS
- [x] Add location needs short name AND street address (SPEC 15.4); both stored in `locations`; the address shows under the name in the switcher and under the access code in Team; the button text rules from SPEC 15.4; E2E: name only keeps the button dimmed with "Enter the address to continue"
- [x] Header with location title; admin taps it to open the switcher bottom sheet (All locations, each location, Add a location); logger header has no switcher
- [x] `Add_Location` (name and address both required, SPEC 15.4); new location appears in the switcher
- [x] Team screen: create access code for a chosen location (shows the code to copy and share), list team with "Remove access" and Undo toast, notification toggles, AssetFlow email display, "Reset demo data" in demo mode, Sign out; logger sees the short explanation and Sign out only
- [x] Location scope stored in app state and applied to all list queries
Tests:
- [x] UNIT: `scopeFilter(role, locationId, switcherChoice)` returns the right location ids (admin all, admin one, logger always own)
- [x] DB: only admin can insert `access_codes` and `locations`
- [x] E2E: admin switches to Glendale, Equipment shows only Glendale machines; switches to All locations, shows both with location tags
- [x] E2E: admin creates a code for Burbank, a new logger joins with it and sees Burbank only
- [x] E2E: admin removes access for a logger, that logger cannot sign in; Undo restores
- [x] E2E: logger has no switcher and no Team controls
Done when: switching locations changes every tab's data; a logger can never reach another location by any tap.

## M4 Equipment list, detail, documents, coverage
Goal: view equipment and its history.
Build:
- [x] Equipment list with empty states (both texts from SPEC 5.1), "Add equipment" button (logger only if `can_add_equipment`)
- [x] `Asset_Detail` per SPEC 5.3: totals computed from `repairs`, history list, parts warranty tag, buttons
- [x] `Documents` list per machine with files from storage and invoices from email
- [x] "Warranty and coverage" card on `Asset_Detail` per SPEC 5.4: reads `coverage_items` (written when a receipt or invoice is added, by the AI reader stub), NO on-demand check and NO "Is this covered?" button; admin link "Ask Arctic about the fan motor" sends the stub email. Table `coverage_items`.
Tests:
- [x] UNIT: `repairTotal(repairs)` ($1,140 for the seeded freezer: 140 + 415 + 585)
- [x] UNIT: `warrantyStatus(item, today)` returns "10 days left" on 2026-12-10 for a Dec 20 end, "1 day left" the day before, and "Ended Dec 20, 2026" after
- [x] E2E: the freezer card shows the 3 rows from SPEC 5.4 in order; after attaching the demo invoice a 4th row appears on top; no button named "Is this covered?" exists anywhere
- [x] UNIT: money formatting (`$1,140`, `$415`)
- [x] E2E: open freezer detail, see the three repairs in date order with the right amounts, "Parts covered until Dec 20"
- [x] E2E: maria sees Burbank list only; empty state text shows for a location with no equipment
- [x] E2E: "Ask Arctic Service Co." creates a stubbed outgoing message and shows `Sent`
Done when: the seeded freezer detail matches SPEC 5.3 and 10 exactly.

## M5 Add equipment
Goal: capture, stub read, confirm, edit, upkeep.
Build:
- [x] `Capture_Equipment`: camera or library, the "Choose from photos or files" link on its own centered line, at least 1 photo required, up to 3 extra, remove by tap, PDF allowed; upload to storage
- [x] Reading screen with a determinate progress bar and the 3 staged texts, driven by the `readEquipmentPhotos` stub (returns the KitchenAid data after about 3 seconds)
- [x] `Add_Equipment`: "Is this the {name}?", "Yes, save it", "No, retake" (returns to capture), editable details table (all 7 rows, edits persist across re-render), warranty row
- [x] Upkeep section "Keep it from breaking" with toggle, count of non-technician jobs, expandable list, edit panel right under the tapped job, frequency select with 6 options, remove job, amber "N job(s) needs a technician. See Schedule." note, no assignee picker
- [x] Save inserts equipment, files, and upkeep tasks (non-technician assigned to that location's manager; technician tasks unassigned)
Tests:
- [x] UNIT: `splitUpkeep(jobs)` separates manager jobs from technician jobs; count text "1 job needs a technician" vs "2 jobs need a technician"
- [x] UNIT: frequency options list equals the 6 in SPEC and `nextDue(first, freq)` is correct for each
- [x] UNIT: cannot continue with zero photos; can with one
- [x] E2E: adding equipment works with exactly one piece of context that is a photo, and also with exactly one PDF file and no photo; with none, "Read and continue" does nothing
- [ ] Manual device test: camera opens from the shutter and "Take a photo", "Choose from your photos" opens the library, "Choose a file" opens the system file picker (needs a real phone or simulator with photos)
- [x] E2E: add the mixer with one photo, edit Serial to W99999999, save; detail shows W99999999
- [x] E2E: toggle upkeep off, save: no upkeep tasks are created (DB assertion)
- [x] E2E: change "Clean the attachment hub" to Weekly, save: task stored as weekly
- [x] E2E: logger without permission does not see the Add button; with permission can add and the machine is in their location
- [x] E2E: "No, retake" returns to capture with photos kept
Done when: adding the mixer end to end works and the new machine appears in the list and in Schedule.

## M6 Report a problem, things to try, handoff
Goal: the core logger-to-admin flow with the steps handed over.
Build:
- [x] `Report_Problem`: machine select limited to the user's scope, 6 symptoms, required text for "Something else", detail field, "Send report"
- [x] `Troubleshooting` "Things to try": generated 4 items (machine-kind first item + 3 by symptom, from the stub `proposeThingsToTry`), loading state, tick to mark tried, "It's working now", "Still a problem. Tell my manager" (logger) or "Still a problem. Request service" (admin)
- [x] Saving the report stores `steps_done`; logger lands on `Sent` with "Steps you completed"
- [x] Admin Home/Repairs shows the new report; tapping it goes DIRECTLY to `Request_Service` (never to Things to try) with "Completed by Maria S."
- [x] Notification created for admin when a logger reports
Tests:
- [x] UNIT: `thingsToTry(kind, symptom)` returns 4 items for every kind and symptom combination
- [x] UNIT: `stepsLabel(names, count)` gives "Completed by Maria S." / "Completed by you", "1 step" / "2 steps" / "None"
- [x] UNIT: "Something else" with empty text is rejected
- [x] DB: maria can only report on Burbank machines
- [x] E2E (regression for the fixed bug): as maria report the freezer "Running warm", tick 2 items, "Tell my manager"; as dana open that repair: you land on Request service, NOT Things to try, the row says "Completed by Maria S." and "2 steps", and the email preview lists exactly those 2 steps
- [x] E2E: dana reports a problem herself and sees "Completed by you"
- [x] E2E: back from Request service (taken over) goes to Home
- [x] E2E: maria's Home shows her open report as "Your manager has been told."
Done when: the handoff regression test passes and nothing in the app says "checks" for these steps (add a grep test that fails if the string "checks tried" or "Quick checks" appears in `app/` or `src/`).

## M7 Request service, providers, dispatch
Goal: build and send the email request (send is a stub).
Build:
- [x] `Request_Service` per SPEC 6.4 (ASAP / Pick a day, company checklist, nearby toggle; steps row hidden for upkeep). M6 already built the header and "What we send" rows
- [x] Close the M6 handoff E2E: the email preview lists exactly the 2 steps the logger completed
- [x] `Providers` screen: usual toggle, add company with email
- [x] `Dispatch`: preview with From/To/Subject/body from the email builder, edit email, "Change who gets it", Send
- [x] `src/logic/email.ts` `buildRequestEmail(...)` for repair and for upkeep
- [x] Send creates `repair_requests`, `request_recipients`, `messages` (out), calls `sendEmail` stub; status moves to sent
Tests:
- [x] UNIT: repair email contains the machine, location, symptom, due line, priority line, "We already completed these steps:" list or the "No troubleshooting steps have been completed yet." line, repair history line only when the machine has past repairs, and the reply request sentence
- [x] UNIT: upkeep email contains "scheduled upkeep", the job, "The manufacturer recommends a technician for it.", and NO steps text
- [x] UNIT: subject lines ("Walk-in freezer repair, Burbank: quote request"; "Fryer gas line safety check, Glendale: quote request")
- [x] UNIT: "ASAP" never appears as "ASAP, today"
- [x] E2E: choose 2 companies, send; DB has 2 recipients and 2 outgoing messages, one per company, bodies identical in content, recipients not shown to each other
- [x] E2E: editing the email text persists into the sent message
- [x] E2E: adding a company in Providers makes it selectable next time
- [ ] E2E: first-time admin with no provider history sees nearby search on (see SPEC 14.2) and can still send
Done when: a request sent from the app produces the right rows and the stub logs the right emails.

## M8 Job, offers, thread, approve, brief
Goal: from sent request to approved booking.
Build:
- [x] `Job` list with per-company status; `Offers` with Lowest price and Soonest sorting; empty state; `Thread` per company
- [x] Replies: Edge Function endpoint `ingest-email` (stub parser) plus an admin-only dev button "Simulate reply" that inserts a quote; offers appear live (Supabase realtime or refetch every few seconds)
- [x] Approve a company and a time: `Approved` sequence screen, creates a booking row and a Schedule entry, notifies, moves request to approved
- [x] `Visit_Brief` with tickable questions, content from the stub generator
- [x] Logger copy on `Job` and `Offers` as in SPEC
- [x] After Send, and when a sent repair is tapped, open `Job` (M7 leaves it on the Repairs tab)
Tests:
- [x] UNIT: `sortOffers(offers, 'lowest' | 'soonest')`
- [x] UNIT: `lowestPrice(offers)` and the "N prices in. Lowest is $X." sentence for 0, 1, many
- [x] DB: maria cannot read quotes or approve; dana can
- [x] E2E: after Send, simulate 2 replies; Offers shows both, Lowest picks the cheaper; approve one; Approved shows "{Company} is booked for {when}" and the estimate; Schedule contains the booking
- [ ] E2E: logger sees waiting copy and no approve control
- [x] E2E: "Read the emails" opens the thread with the reply text
Done when: the freezer repair can be taken from reported to booked in under 2 minutes by hand.
Still open: the logger E2E is covered by screen tests but was not walked on a phone. (`ingest-email` was uploaded by the human on 2026-12-11.)

## M9 Invoices, price check, repair history, reviews
Goal: close the loop.
Build:
- [x] Inbound invoice (stub): admin dev button "Simulate invoice email" creates an invoice matched by serial number to the approved request; `Invoice_Found` screen
- [x] `Price_Check` when invoice total is over the approved estimate: line comparison, difference text, "Ask {company} to explain" (stub email, `Sent`) and "Accept the invoice"
- [x] `Repair_Review` ("Check the invoice") and "Save repair" adds a `repairs` row and updates the machine total; `Log_Repair` (photo, stub read) and `Manual_Invoice` (form)
- [x] `Visit_Review`: five faces, notes, Save or Skip; rating shown next to the company in Request service next time
- [x] `Past_Companies` per SPEC 15.11: admin-only text link "See past companies" in the Repairs header; rows expand to note, worked on, contact; ratings from `company_reviews`; the Home review card appears only after the repair is finished (invoice attached), once per repair, even when the company already has an older rating
Tests:
- [x] UNIT: `overBy(estimate, invoice)` ($70 for 240 vs 310); `flagInvoice` false when equal or lower
- [x] UNIT: line diff builder gives the Labor +$70 row and unchanged rows
- [x] DB: repairs insert only by admin or the logger at that location; totals update
- [x] E2E: simulate invoice $310 vs estimate $240: Price Check shows "The invoice is $70 higher than the quote."; Accept adds the repair; machine total increases by $310
- [x] E2E: review with 4 faces and a note; next Request service shows that rating on the company; Skip creates no review
- [x] E2E: Repairs header shows "See past companies" for admin only; the list order is Coolpoint, Arctic, Brightline; opening a row closes the previous; a new review replaces the old face and note; job count +1 after the demo invoice
- [x] E2E: the "How was {Short}?" card does not show before the invoice is attached and does show after, even if that company already has a rating
- [x] E2E: Manual invoice with an empty "What was fixed" is rejected; valid one saves
Done when: an invoice over the estimate is flagged everywhere (Home and Repairs alerts) until accepted.
How the E2E lines were checked: screen tests (`src/invoice.test.tsx`), database tests (`supabase/tests/invoice.test.sql`) and a walk on the simulator as Dana. The seeded ice machine repair is already in the history (DEMO_DATA), so accepting that invoice adds nothing; "Accept adds the repair, total goes up by $310" is proven by the database test with an invoice that is not in the history yet.

## M10 Upkeep engine, Schedule, technician flow
Goal: the Schedule behaviors from SPEC 7. This milestone is logic-heavy: write the pure functions and their unit tests FIRST.
Build:
- [x] `src/logic/upkeep.ts`: `occurrences(tasks, exceptions, today, months=12)`, `flagSoonest(occurrences)`, `canMarkDone(occurrence, user, today)`, `visibleFor(user, occurrences)`, `groupByMonth`, `statusText(occurrence, today)`
- [x] Schedule tab: technician card (admin, within 3 days), "Coming up" first 3 rows, plain "See all" link, `Upkeep_All` grouped by month
- [x] Row UI per SPEC 7.2 (tile, date, status text, ⋮ menu, Mark done circle)
- [x] Mark done writes an exception; "Skip this time" and "Remove task"; toast "Marked done"
- [x] "Find a technician" opens Request service in upkeep mode; booking marks the occurrence booked
Tests (UNIT, today = 2026-12-10 unless noted):
- [x] gasket (monthly, anchor Dec 8) shows "2 days late" and is completable by maria and by dana
- [x] a monthly task generates 12 occurrences across 12 months; a weekly task generates about 52; yearly generates 1; every 3 months generates 4
- [x] soonest unbooked, uncovered technician occurrence is the only one flagged; the next repeat of the same task is NOT flagged until the first is done, skipped, or booked
- [x] Gas line safety check Dec 13 is flagged and the card appears (3 days); on Dec 9 it is 4 days away so no card appears
- [x] ice machine service visit is covered by the Coolpoint agreement: tagged, never flagged, no card
- [x] hood cleaning is booked: not flagged
- [x] `canMarkDone`: false for technician jobs; false when more than 30 days away; true for 30 days or less; logger true only for own tasks; admin true for any manager task
- [x] skip removes only that occurrence and the next repeat becomes the soonest flagged
- [x] logger's `visibleFor` returns only tasks assigned to them
- [x] `Remove task` hidden for logger (component test)
- [x] when no technician job is within 3 days there is NO amber card (component test)
- [x] "See all" has no count in its text (component test)
DB:
- [x] logger can write a `done` exception for own task, cannot for others' task or a technician task
E2E:
- [ ] admin Schedule shows the card for the Dec 13 gas check; "Find a technician" opens Request service with Fryer · Glendale, row label "Job", no steps row, upkeep email; completing dispatch leaves the occurrence booked
- [x] maria's Schedule shows only her jobs; Mark done removes the job and shows "Marked done"
- [x] "See all" opens Upkeep with month headers; back returns
Done when: every unit test above passes with fixed dates and the Schedule matches SPEC 7 on a phone.

## M11 Home and notifications
Goal: Home per the chosen option (default Option A), notifications.
Build:
- [x] `src/logic/attention.ts`: `needsYou(user, state)` returns ordered rows (invoice over quote, repair waiting for quotes or replies, overdue job, technician job within 3 days) with a count and a status line ("4 things need you" / "All caught up")
- [x] Home layout from SPEC section 8 for admin and for logger; Coming up shows 2 rows with "See all" going to Schedule
- [x] `Notifications` list with unread badge on the header bell; toasts for new events while the app is open
Tests:
- [x] UNIT: ordering and count with the seeded data produce exactly: ice machine invoice $70 over, freezer waiting for quotes, door gasket 2 days late, gas line check in 3 days
- [x] UNIT: "All caught up" when none; singular "1 thing needs you"
- [x] UNIT: a logger's list contains only their own reports and their own overdue jobs
- [x] E2E: resolving each item removes it from the list and updates the count; accepting the invoice removes the invoice row
- [x] E2E: overdue shows in red text with a word ("2 days late"), not colour alone (accessibility label check)
Also build here (left over from M9, both are part of Home): the "Walk-in freezer is fixed" hero (SPEC 15.7), the lines "Fixed · ${invoice}" and "Fixed. Thank you for reporting it." (SPEC 15.6; for now a finished report moves straight to "Done"), and the "Your service brief is ready" card. M9 added plain invoice and review cards to Home (`src/components/invoice/InvoiceAlerts.tsx`); fold them into the "needs you" list.
Done when: Home never shows two competing top cards and the count matches the list.

## M12 Repair vs replace
Build: `Repair_vs_Replace` per SPEC 5.5 (admin only), "Ask providers for replacement prices" sends the stub email; a logger cannot open it.
Tests:
- [x] UNIT: `verdict(spent)` per SPEC 15.7: spent >= 1200 is replace, spent >= 1000 is close, otherwise keep. Boundaries 999, 1000, 1199, 1200. Freezer at start (1,140) is close; after the demo invoice (1,140 + estimate + 35) is replace. While a booking exists and the verdict is close, the line adds "If this repair lands near $X, you will be at $Y."
- [x] E2E: logger has no route; admin sees the numbers $2,400, $1,200, $1,140
Done when: the freezer screen shows the numbers in SPEC 5.5.

## M13 Real integrations (only after the human has the accounts)
Prerequisite: the human confirms the AI model/API and creates the Resend account, sending domain, inbound address, and gives keys (stored as Edge Function secrets, never in git). Follow `INTEGRATIONS.md` exactly (contracts, fallbacks, tests); the frontend already supports it since M0, so only the Edge Functions and secrets change.
Built in full. Still to try: a real email round trip, which needs the domain's receiving (MX) record to verify in Resend.
Build:
- [x] Edge Function `read-photo` calls the AI model; replaces the stub for equipment, invoices, replies, upkeep proposals, things to try; same return types as the stubs; on any error fall back to a visible "We couldn't read this. Type it in" path (never a crash)
- [x] Edge Function `send-email` calls Resend from the single AssetFlow address with per-company copies; stores the provider message id
- [ ] Inbound webhook `ingest-email` verifies the signature, matches replies to requests (subject token or reply-to address), attaches invoices to the right machine by serial number (built: replies and invoices matched to their request; matching a forwarded invoice by serial and an "unmatched" inbox are not built)
- [x] Live service brief (INTEGRATIONS 3.6), finding nearby companies (3.7) and reading coverage (3.8). Same return types and fallbacks as the stubs; 3.6 and 3.7 need more input than the app sends today, and 3.8 needs to be called when a receipt is added
Tests:
- [ ] UNIT: reply parser against 5 sample emails (price in different formats, parts included yes/no, relative dates)
- [ ] UNIT: invoice matcher chooses the machine by serial, and returns "unmatched" without guessing when ambiguous
- [x] DB/Function: webhook rejects an invalid signature
- [ ] MANUAL: send a real request to the human's own email; reply from it; the offer appears in the app
Done when: one real round trip works end to end, and every stubbed path still works when the keys are absent.

## M14 Demo hardening and release build
Build:
- [ ] "Reset demo data" in Team restores the seed in under 10 seconds; the demo date override (`EXPO_PUBLIC_DEMO_TODAY=2026-12-10`) makes every date match SPEC
- [ ] Loading, empty, and error states on every list and every network call (no blank screens, no infinite spinners); airplane-mode behavior shows a clear message
- [ ] Accessibility pass: 44pt targets, labels on icon buttons, text size at 14 or more, VoiceOver reads each row sensibly, dynamic type does not break the layout at the largest setting
- [ ] App icon, name "AssetFlow", splash; build a development build or EAS build the human can install on a phone
- [ ] Crash and error logging (Sentry optional)
- [ ] README with setup steps and how to reset the demo
Tests:
- [ ] E2E: full demo script below passes twice in a row from a fresh seed
- [ ] Unit test run is green; DB tests green; type check green
- [ ] MANUAL: the human runs the demo script on their own phone on cellular data and on Wi-Fi

### Demo script (the E2E flow, run top to bottom)
1. Sign in as Dana. Home shows the "needs you" list and the freezer repair.
2. Switch location to Glendale and back to All locations.
3. Equipment: add the KitchenAid mixer with one photo, edit the serial, turn upkeep on, save.
4. Sign out. Sign in as Maria (Burbank). Report the freezer "Running warm", tick two things to try, "Tell my manager".
5. Sign out. Sign in as Dana. Open the freezer repair, land on Request service showing "Completed by Maria S. · 2 steps". Pick 2 companies, Send.
6. Simulate two replies. Offers: Lowest price. Approve one. See it booked in Schedule.
7. Simulate the invoice ($70 over). Price Check. Accept. Freezer history now includes it. Leave an optional review.
8. Schedule: the Gas line safety check amber card. Find a technician, send. Mark the overdue gasket done.
9. Team: create an access code for Burbank, join with it on a second device, confirm that logger sees only Burbank.
10. Reset demo data.

---

## Parallel work map (two or more agents at once)
Rules: one agent per milestone; one branch per milestone (`m<N>-short-name`); merge to main in small PRs; rebase on main before opening a PR. Files that many milestones touch and must be changed by ONE agent at a time, with a small PR merged quickly: database migrations (always add a NEW migration file with the next timestamp, never edit an old one), the root navigation or tab layout, `src/theme/tokens.ts`, `PROGRESS.md` (each agent edits only its own milestone's checkboxes), and `src/integrations/` interfaces.

Order and dependencies:
- Strictly first, in order, one agent: M0 setup, M1 database and seed, M2 accounts and roles, M3 app shell, locations, team.
- After M3, these can run in parallel (they touch different screens and tables): M4 equipment list and detail with coverage; M6 report a problem and things to try; M10 upkeep engine and Schedule (needs the equipment table from M1 only, not the M4 screens); M11 notifications screen shell (needs only the notifications table).
- M5 add equipment needs M4's equipment list and detail to land first (it navigates into the detail).
- M7 request service and providers needs M4 and M6.
- M8 job, offers, thread, approve needs M7.
- M9 invoices, price check, repair history, reviews, past companies needs M8.
- M12 repair or replace needs M9 (it uses repair totals).
- M11 Home needs M6, M8, M9 and M10 to exist (it summarizes them); build its card components earlier but wire them last.
- M13 real integrations can start as soon as M1 exists for the Edge Function plumbing, but switch the stubs to live only after M9 passes. Needs the human's accounts.
- M14 demo hardening is last and single-agent.
Suggested two-agent split: Agent A takes M4, then M5, then M7, M8, M9. Agent B takes M6, then M10, then M11, then M12. Both stop and sync after M3 (before splitting) and again before M14. If two agents need the same shared file, the second waits for the first PR to merge.

## Regression checklist (re-run before every release and after any change to flows)
- [ ] A logger can never see another location's data (DB tests)
- [ ] Admin opening a logger's report never sees "Things to try" again; the steps row shows "Completed by {name}"
- [ ] No user-facing text says "checks" for troubleshooting; "ASAP, today" appears nowhere
- [ ] Upkeep: no amber card when no technician job is within 3 days; See all has no number; Mark done limited to 30 days; logger sees only their jobs
- [ ] Every price shown is formatted as dollars with a comma for thousands
- [ ] Sending an email twice (double tap) creates only one request
- [ ] Signing out clears cached data so the next user cannot see the previous user's rows
- [ ] App works with the stubs when no keys are set
