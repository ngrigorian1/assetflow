# Spec audit (M0, Dec 10, 2026)

Compared `design/App.canvas.html` with `SPEC.md`, `DEMO_DATA.md`, `INTEGRATIONS.md` and `PROGRESS.md`.

How: the canvas loads a `support.js` that is not in this repo, so it does not open on its own. It was run with a small temporary viewer, clicked through as admin and as logger, and its source was read.

## A. Fixed in the docs (canvas is clearly right)

| # | Where | Was | Now |
|---|---|---|---|
| A1 | SPEC 5.2, 15.3 | Editing a detail row ends with "Save" | The button reads "Done" |
| A2 | SPEC 5.3 | Separate buttons "Log a repair" and "Snap an invoice" | Three rows: "Documents" (sub "Receipt, 3 invoices, manual"), "Log a repair" (sub "Snap an invoice"), "Repair or replace?" |
| A3 | SPEC 6.6 | Sort view "Soonest" | The sort chip reads "Soonest visit" (the card badge is "Soonest") |
| A4 | SPEC 7.2 | Every upcoming row shows "In N days" | Only the flagged technician row within 3 days shows it. Overdue rows show "N days late". A row being booked reads "Finding a technician" |
| A5 | SPEC 7.2 | `Upkeep_All` subtitle "Next 12 months" | With one location selected the subtitle is the location name |
| A6 | SPEC 15.5 | Header "{Machine} · {Location}" for Request service and Dispatch | A problem's Request service header is "{Machine} · {Symptom}" (as in 6.4). Dispatch and upkeep use "{Machine} · {Location}" |
| A7 | SPEC 15.8 | `diff`, `price`, `replace` copy not written out | Added |
| A8 | SPEC 15.6 | Logger Home card and Repairs row lines not written out | Added |
| A9 | DEMO_DATA, "Simulated replies" | "ProChill first (cheapest, soonest), Coolpoint second, Brightline third" | Coolpoint 4s, Brightline 8s, ProChill 12s (matches the table above it). Brightline is cheapest, ProChill soonest |
| A10 | INTEGRATIONS 3.7 | Stub companies "Valley Cooling and Metro Refrigeration" | "Valley Cold Systems and Metro Restaurant Repair" |

## B. Needs your decision

Until answered, the spec is followed.

| # | Needed by | Question |
|---|---|---|
| B5 | M2 | The Sign In logo image is not in the repo. Is there a file? |
| B6 | M2 | No copy exists for sign-in and join errors. The app uses the wording in `AUTH_ERRORS` (`src/logic/auth.ts`); change it there if you want something else. |
| B7 | M5 | SPEC 15.2 has "Add another photo (N left)" and "Cancel" on capture step 2. The canvas shows neither (only the four slots and "Read and continue"). |
| B8 | M7 | SPEC 15.5 describes staged lists for "Finding companies" and "Writing the email". The canvas shows only a spinner with one cycling line, and it says "Adding what you tried" (SPEC 6.5: "Adding what you already tried"). |
| B9 | M7 | The canvas preselects "Pick a day". The spec does not say whether ASAP or Pick a day is the default. |
| B10 | M11 | Home: Option A ("N things need you")? The canvas still shows the old Home (SPEC 8, 14.1). |

Decided on Dec 10, 2026 (docs updated):

- B1 Visit times: ProChill "Today, 4 to 6 pm", Brightline "Tomorrow, morning", Coolpoint "Sat, afternoon".
- B2 Arctic shows "2 past jobs", computed from repair records.
- B3 Made-up demo details added for the Brightline (Mar 18) and Coolpoint (Nov 5) jobs; see DEMO_DATA "Other repair history".
- B4 Remove access says "They'll be signed out and their sign-up code stops working."

## C. Stale text, no change needed (SPEC already wins)

- `design/screen-text.txt` is older than the canvas: "Is this covered?" button, the `Covered` screen, "Location name" and "Street address (optional)".
- `PROGRESS.md` M3 says the location address is optional. SPEC 10 and 15.4 and the canvas say required.
- `PROGRESS.md` M6 says "Still {symptom}. Tell my manager". SPEC 6.2 and the canvas say "Still a problem. Tell my manager".
- `PROGRESS.md` M7 mentions a priority control. SPEC 6.4 says there is none; the email always says "Please send your best price."
- `INTEGRATIONS.md` 4.3 item 4 mentions the removed `Covered` screen.
- `DEMO_DATA.md` gives switcher blurbs. SPEC 15.4 and the canvas show the street address.
- SPEC 12 lists `providers` and `provider_reviews` (faces 1 to 5); SPEC 15.11 lists `companies` and `company_reviews` (faces 0 to 4). M1 will use one `providers` table (with phone) and `company_reviews` with faces 0 to 4.

## D. Canvas bugs, not to be copied

- "No, retake" opens the freezer page. The spec (return to capture) is right.
- Equipment rows all show a location even when one location is selected; Kitchen hood is missing from the list (SPEC 15.1, 16.7).
- A logger's new report appears as a second row next to the freezer repair, and still says "Get quotes" after it is fixed.
- The thread's first message is not the email that was sent (SPEC 16.4).
- The service brief mentions "a cold-storage fault"; cold storage features are removed (SPEC 13b). The wording of that line needs a look at M8.
- The ice machine filter reads "Not assigned" (SPEC 16.6).
