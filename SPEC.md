# AssetFlow: product spec

Tagline: "From breakdown to back in business."
Team 06, CS 175 startup class. This file is the single source of truth for how the app works. If this file and the canvas disagree, this file wins. If something is not in this file, ask the human before inventing it.

Reference design: `design/App.canvas.html` is the final canvas prototype (390 x 844 phone screen, plain HTML plus a small state machine). Open it in a browser to see every screen. `design/screen-text.txt` lists the visible text of every screen. Copy text from there exactly.

## 1. What AssetFlow is

A phone app for small restaurant chains (2 to 10 locations) to track physical equipment (walk-in freezer, fryer, ice machine, mixer), report breakdowns, get repair quotes from service companies by email, approve work, and keep a history of repairs, invoices and warranties. It also schedules recurring upkeep.

Only build what is described here. The project docs say not to add extras. Do not build price or billing screens (assume the subscription is $100 per month; it is handled administratively, outside the app).

Removed on purpose: cold-storage "food at risk" features. Do not add them.

## 2. People and roles

There are exactly two roles.

| | Admin (owner) | Logger (location manager) |
|---|---|---|
| Demo accounts | Dana R., username `dana` | Maria S., username `maria`, location Burbank. James T., username `james`, location Glendale |
| How the account is created | By AssetFlow when the business owner subscribes. There is NO self sign-up for admins. Seed them. | By the person, using an access code from an admin (see 2.1) |
| Locations they see | All locations, with a location switcher | Only their own location. They cannot see or switch to others |
| Report a problem | Yes | Yes |
| Work through "Things to try" | Yes | Yes |
| Request service, choose companies, approve repairs | Yes | No. They tap "Tell my manager" and the admin takes over |
| See Repair vs replace, Team, Providers, Add location | Yes | No |
| Add equipment | Yes | Only if the admin allowed it (permission toggle in Team) |
| Log a repair / snap an invoice | Yes | Yes (their location) |
| Mark upkeep jobs done | Any completable job | Only jobs assigned to them |
| Remove an upkeep task | Yes | No |
| Find a technician / Skip a technician job | Yes | Hidden |

Logger access is filtered by the database (row-level security), not just hidden in the UI. See section 12.

### 2.1 Sign-in and access codes

- Sign In screen, top to bottom: the logo (`assets/logo.png`, 208 wide, accessibility label "AssetFlow"), the heading "Log in", Username and Password fields, "Log in" button, a divider, "New to the team?" with the button "I have an access code", and at the bottom "From breakdown to back in business." There is NO helper line about admin accounts and NO demo-account hint (both were experiments in the canvas; removed by the human on Dec 10, 2026).
- Signing out always returns to Sign In (not Join).
- Error messages (source of truth: `AUTH_ERRORS` in `src/logic/auth.ts`): "Wrong username or password." / "Enter your username and password." / "This account no longer has access. Ask your admin if that's a mistake." / "That code isn't right. Check it with your admin." / "This code was already used. Ask your admin for a new one." / "This code has expired. Ask your admin for a new one." / "This code no longer works. Ask your admin for a new one." / "Enter the access code from your admin." / "Enter your name." / "Usernames need at least 3 letters or numbers. Dots and underscores are fine." / "That username is taken. Try another." / "Passwords need at least 8 characters." / "Can't connect. Check your internet and try again." (with a "Try again" button if this happens while the app opens).
- The access code field formats what is typed as `XXX-XXX` in capitals. Usernames are 3 to 30 letters, numbers, dots or underscores, saved in lowercase, and unique across all organizations.
- Admin creates a code in Team: pick a location, tap "Create access code". The code is per location (example `KQ7-4F2`). They give it to the person.
- Join screen ("Join your team", "Create your account with the code from your admin"): fields Access code, Your name, Choose a username, Choose a password (minimum 8 characters). After a valid code is entered the screen shows "Burbank · Logger" and "Added by Dana R. You will only see Burbank's equipment." Button "Create account".
- A code is single-use, valid for 7 days, and tied to one location and one organization. The Team screen shows it with the line "Logger at {Location} · works for 7 days · used once" (demo codes: `KQ7-4F2` Burbank, `MR3-9TD` Glendale; the app generates a new one per request). The new account is a logger in that organization and location. Invalid or used codes show a clear error and create nothing.
- In Team, "Your team" lists each logger with a "Can add equipment" toggle (Maria on, James off by default). "Remove access" is a small red text link, not a large button. Admin can "Remove access" for a logger: a confirm row asks "Remove {First name}'s access? They'll be signed out and their sign-up code stops working." with "Keep" and "Remove"; after Remove the person leaves the list and cannot sign in, and a toast with Undo says "{Name} removed / Create a new access code to add them again.". Undo is only in the toast: once it closes (about 5 seconds), the removal stays. Removed users cannot sign in.
- Team screen also has: an "AssetFlow email" section (the single address every company email is sent from and every reply lands in, example `maplegrill@jobs.assetflow.example`; "Forward any receipt or invoice here and we file it on the right machine."), "Repair companies" link, "Tell me when" notification toggles, "Add a location", "Reset demo data" (demo mode only), "Sign out". A logger sees a short role explanation instead ("You only see Burbank's equipment. Your admin picks repair people and approves repairs.") and "Sign out".

## 3. Navigation

Bottom tab bar on the main screens: Home, Equipment, Repairs, Schedule. Notifications and Team/account are opened from the header of Home. Location switcher: an Instagram-style bottom sheet opened from the header title (admin only) listing "All locations" and each location, plus "Add a location". Logger header shows only their location with no switcher.

Back buttons go to the previous screen in the same flow. After a flow finishes, go to Home or the relevant tab.

## 4. Screens and behavior

Screen names below match the canvas. Sections 5 to 9 describe the flows in detail.

Main tabs: `Main` (Home), `Equipment_List`, `Repairs`, `Maintenance` (Schedule).
Equipment: `Capture_Equipment`, `Add_Equipment`, `Asset_Detail`, `Documents`, `Repair_vs_Replace`. (The old `Covered` screen is removed; coverage is a card on `Asset_Detail`, SPEC 5.4.)
Repairs: `Past_Companies` (SPEC 15.11), `Report_Problem`, `Troubleshooting` ("Things to try"), `Request_Service`, `Providers`, `Dispatch`, `Job`, `Offers`, `Thread`, `Approved`, `Visit_Brief`, `Invoice_Found`, `Price_Check`, `Repair_Review`, `Log_Repair`, `Manual_Invoice`, `Visit_Review`, `Sent` (confirmation).
Schedule: `Maintenance`, `Upkeep_All`.
Team: `Team`, `Add_Location`, `Join`, `Sign_In`, `Notifications`.

## 5. Equipment

### 5.1 Equipment list
Shows equipment for the current location (admin: current switcher choice, or all). Empty state: "Tap Add equipment below. Photograph a receipt or label and we fill in the rest." A logger without permission sees: "Your admin decides who can add equipment. Ask them if you need a new machine added." Button "Add equipment".

### 5.2 Adding equipment (capture then confirm)
1. `Capture_Equipment`: camera first. A shutter button. Under it, on its own centered line, a link "Choose from photos or files" (opens the photo library or files; PDFs allowed, including one PDF that covers several machines). At least ONE photo is required. Up to three extra optional photos. Hint: "Tap a box to add a photo or a file. Tap an added one to remove it. Good extras: the serial number, a receipt, an error message on the display, a text from your technician, or a PDF that covers several machines." Buttons "Read and continue" and "Cancel". All document categories are optional.
2. Reading: a determinate progress bar (not a spinner) that fills smoothly all the time, quickly at first and then ever more slowly, never jumping or stalling in the middle; if the read is still going it waits just short of the end (about 92%) and closes the last gap quickly once the read finishes, with staged text "Finding the model", "Finding the serial number", "Finding the dates and price". About 3 seconds in the prototype; in the real app it runs until the read finishes. THIS IS A STUB for now (see 11): return fake data for the demo machine (KitchenAid 7-qt mixer).
3. `Add_Equipment` confirm screen. Title "Add equipment". Banner "One quick check on what we read". Question: "Is this the {name}?" (name only, no date). Unless an exact model and a serial number were both read, a small hint under the question says: "We could not read the exact model or serial number. For those, retake with a close-up of the nameplate sticker, or type them in below." Buttons "Yes, save it" and "No, retake".
4. Details table, EVERY row editable (tap a row, edit inline, Done): Name, Model, Serial, Type, Purchased, Store, Price. Also shows "Warranty ends" (e.g. Mar 14, 2028, "3 years from purchase, per the receipt"). The prototype demo values: KitchenAid 7-qt mixer, model 7QT-4410, serial W31822094, type Food prep, purchased Mar 14 2025, store Kitchen Supply Co., price $529.00.
5. Upkeep row "Keep it from breaking" with an on/off toggle. Subtitle "N jobs from the manual, assigned to Maria S." (N counts only non-technician jobs). Tap "See and edit the jobs" to open the list.
   - Only jobs a non-professional can do appear here (example: "Clean the attachment hub", Monthly). They are assigned automatically to the location manager of that location (no "who does it" picker).
   - Tapping a job opens its edit panel directly under that job: "How often" is a native select with Weekly, Every 2 weeks, Monthly, Every 3 months, Every 6 months, Yearly; plus "Remove this job" and "Done".
   - Technician jobs (example: "Check the gear grease", Yearly) are NOT listed or editable here. A single short amber note says "N job(s) needs a technician. See Schedule." They are handled in Schedule.
6. Save creates the equipment, stores the photos and documents, creates the upkeep tasks (all in one step, so nothing is half saved), and opens the new machine's page. Back from there goes to the equipment list.

Where it is saved (decided Dec 11, 2026): a logger's machine goes to their location; the admin's goes to the location picked in the switcher. If the admin is on "All locations", the confirm screen shows a "Location" row (first location pre-selected) that opens a list of locations.

The location manager is that location's longest-standing active logger. If a location has nobody yet, its jobs are saved unassigned and the upkeep line leaves out the name ("1 job from the manual").

If the camera cannot be used, the capture screen says "AssetFlow cannot use the camera. Allow it in Settings, or choose a photo." (permission refused) or "The camera isn't available. Choose from your photos or files instead." (no camera). Any other picker failure: "That didn't work. Try again or pick something else."

Jobs come from the equipment manual or an existing service agreement (that is what the project docs say). In the real app the proposal is generated by the AI stub; in the prototype it is fixed per machine.

### 5.3 Equipment detail (`Asset_Detail`)
Header: name, "Model WF-2200 · Serial 40918-C · Burbank, back kitchen", "spent on repairs" total, "Purchased for $1,300". Sections: "Warranty and coverage" (see 5.4; there is no "Is this covered?" button), "Service history" (repairs with issue, cost, date, company, parts and labor split, "Parts covered until Dec 20" tag when applicable), then three rows: "Documents" (sub "Receipt, 3 invoices, manual", computed from the files), "Log a repair" (sub "Snap an invoice"), and "Repair or replace?" (admin only, with the chip from 15.7).

The parts and labor split shows on every repair that has both amounts. Sections with nothing to show (no coverage items, no repairs) are left out.

### 5.4 Warranty and coverage (a card on `Asset_Detail`, replaces the old `Covered` screen)
Coverage is read ONCE, when a document is added (receipt at Add equipment, invoice at Log a repair or when an emailed invoice is attached), by the AI reader (STUB until M13). It is stored on the machine as `coverage_items` and shown on the machine page, above Service history, in a card titled "Warranty and coverage" with the line "Read from your receipt and invoices when they were added." It is never read on demand and there is no button for it. Each item has a check (covered) or a cross (not covered), a title and a sub line. Seed for the freezer: check "Replacement fan motor (parts)", "Covered until Dec 20, 2026 · 10 days left" (days left computed from today); cross "Labor on that repair", "Not covered. The invoice lists no labor guarantee."; cross "Manufacturer warranty", "Ended Jun 30, 2026, per the receipt". When the demo invoice is attached a new check item is added on top: "{Company short name} repair, Dec 10" with the company's terms and " · from Invoice #2231". Admin only: a link row at the bottom of the card, "Ask Arctic about the fan motor", sends the stub email (`Sent` kind `cov`) and stores it in `messages`. The link shows only while a covered part from a known company has not expired; "Arctic" is the first word of the company name. Items expire by date: after the end date show the cross style with "Ended {date}". Table: `coverage_items(id, org_id, equipment_id, title, covered bool, ends_on date null, detail text, source_document_id)`.

### 5.5 Repair or replace (`Repair_vs_Replace`, admin only)
Shows spent on repairs so far, the cost of a new one (example $2,400), half of it ($1,200), and "Spent plus next repair (about $400)". Rule of thumb text: when repairs pass half the price of a new machine, replacing usually costs less over time. Buttons "Ask providers for replacement prices" (emails each company that has worked on the machine, then shows `Sent`) and "Keep repairing". The price of a new one and the likely next repair are stored on the machine; the "Repair or replace?" row only appears on machines that have a replacement price (in the demo, only the walk-in freezer).

## 6. Reporting a problem and repair flow

This is the core flow. States of one repair: reported, things tried, service requested, replies in, approved and booked, invoice arrived, invoice checked, fixed.

### 6.1 Report a problem (`Report_Problem`)
Available from Home, Repairs and equipment. Fields:
- "Which machine?" limited to machines at the user's location (admin: the location scope they are in).
- Symptom chips, in this order (map to `sym` 0 to 5): Running warm, Won't turn on, Leaking, Odd noise, Error on display, Other. The chip says "Other"; everywhere else that symptom is written "Something else" (summary rows, emails). Chips are single-select; the first is selected by default. Below the chips: an optional photo box ("Add a photo" / "Photo added. Tap to remove"). "Something else" requires a written description ("Describe the problem (required)"); other symptoms have "More detail (optional)" with hint "Since when, what you have tried, any error codes".
- Button "Send report". Hint "Your manager is notified right away." The report is saved (and the admin notified) as soon as it is tapped.
- "Report a problem" on a machine's page opens this screen with that machine already chosen. The photo box offers "Take a photo" and "Choose from your photos". The description field's keyboard has a "Done" key.
- If a location has no equipment: "No equipment at {location} yet. Add equipment first, then you can report problems."

### 6.2 Things to try (`Troubleshooting`)
Formerly called "checks". NEVER use the word "checks" for these. User-facing wording:
- Title "Things to try". Banner "Keep it safe. Never open a panel or touch wiring. If something smells like burning, stop and call your manager."
- Text "Suggested for this problem. Tap each one you have tried, and we pass them on to the repair company." Footer text "What you try goes with the request."
- Four items. Each is a fix with a clear end result ("Open the water supply valve all the way", never "Check the water supply" or "Note when it started"), so a ticked item tells the repair company what state things are in. Each has a short sub line, and a past-tense form for the email ("Opened the water supply valve all the way"). The AI writes them for the machine and problem; the fixed lists used by the stub and as the fallback are in `src/integrations/fixtures.ts`. Tap to mark as tried (check circle). A short "Thinking about your {machine}" loading state precedes the list.
- Back from this screen returns to where the report was started, not to the form, because the report has already been sent.
- Two outcomes: "It's working now" (closes the report and goes Home), or the button "Still a problem. Tell my manager" for a logger, "Still a problem. Request service" for an admin.
- Wording for counts everywhere else: "N steps" / "None", labelled "Completed by {name}" or "Completed by you". In emails, the past-tense forms are listed under "We already tried these, and it is still not fixed:", or "No troubleshooting steps have been completed yet." Home line example: "You completed 2 steps and it is still warm."

### 6.3 Handoff from logger to admin (IMPORTANT, a known bug was fixed here)
- A logger's report (with the steps they completed saved with the report) creates a repair for the admin. The logger sees `Sent`: "Your manager has been told", "Dana will see it right away and choose a repair person. You can follow along on the Repairs tab." with the row "Steps you completed".
- When the admin opens that repair (from the Home card, the Repairs list, or a notification), they go DIRECTLY to `Request_Service`. They are NOT shown "Things to try" again, because the logger has already done them and may be at another location.
- On Request service the row reads "Completed by Maria S." with the count, and the email says "Maria S., our location manager, already tried these, and it is still not fixed:" followed by the list. If the admin made the report themselves it reads "Completed by you".
- Back from Request service for a taken-over repair goes to Home (not to Things to try). For scheduled upkeep it goes to Schedule.

### 6.4 Request service (`Request_Service`)
Header: "Request service" with subtitle "{Machine} · {Location}" (for a problem: "{Machine} · {Symptom}"; for upkeep: "{Machine} · {Location}").
- "When do you need it?" two options: "ASAP" (never "ASAP, today") and "Pick a day" (shows a Day field). There is NO priority control. The email always contains the line "Please send your best price." and a due line: "We need someone as soon as possible." or "We need someone on {day}."
- "Who should we ask?" a checklist: the admin's saved companies first ("Your usual · 2 past jobs" (count computed from repairs), "Worked with you before"), then companies found nearby, each with a line like "4.7 rating · 3 mi away". If more than fit, a link "Show all N companies". A toggle "Also look for companies near {location}" (on by default) with "Useful if you want more quotes to compare." The button reads "Continue", or "Pick at least one company" when none is selected.
  - First-time admin with no history: the list is empty and nearby search is on by default (known gap, see section 14).
- "What we send" summary rows: Machine, Past repairs, Completed by {name} (hidden for scheduled upkeep), Symptom (or "Job" for upkeep), Sent from ({AssetFlow email}).
- Button "Continue" goes to `Dispatch`.

### 6.5 Dispatch (`Dispatch`)
"Pick who to email": "Each company gets its own email. They cannot see each other or each other's replies." Shows "Companies you have used" and "Near {location}". Then the email preview: From (AssetFlow address), To (N companies, sent separately), Subject ("Walk-in freezer repair, Burbank: quote request"), body. "Edit email" lets the admin change the text (Save changes). "Change who gets it", and a Send button (the top-left arrow is the only back control on these screens, no big Back button at the bottom). "Nothing goes out until you tap Send." While sending: drafting text "Reading the manual / Adding the job / Writing the email" for upkeep, or "Adding what you already tried" etc. for repairs. THE REAL EMAIL SEND IS A STUB (see 11) but the state change is real: a repair request row and one recipient row per company. A report (or upkeep job) can only have one request in progress, so nothing is ever sent twice. If no email goes out: "Couldn't send. Nothing was sent. Try again." If only some do: "Couldn't send to {names}. Try again." Either way the Send button becomes "Try again", and trying again only emails the companies that did not get it. The repair history line is included for any machine that has past repairs.

Email body for a repair: greeting, "Our {machine} in {location} (Model, serial) has a problem: {symptom}. {due line}", priority line, steps completed list, repair history line if known ("Repair history is attached (3 repairs, last on Oct 3)."), "Please reply with your price, your earliest visit, and whether parts are included.", sign-off "Thank you, Dana R."
Email body for scheduled upkeep: "We would like a quote for scheduled upkeep on our {machine} in {location}: {job}. The manufacturer recommends a technician for it. {due line}", "Please reply with your price, your earliest visit, and what the visit includes." There is NO steps-completed paragraph for upkeep.

### 6.6 Job and replies (`Job`, `Offers`, `Thread`)
- `Job` ("Repair request"): list of companies with status "Email sent · waiting". Logger copy: "Your manager is waiting for prices and will pick a repair person."
- Replies arrive by email to the AssetFlow address, are read by the AI (STUB), and appear as offers with price, earliest visit, and whether parts are included. In the prototype they appear over a few seconds as a demo.
- `Offers` ("Compare prices"): cheapest first, no sort buttons; the approve button reads "Approve {Company short name}". Empty state "No replies yet. We will tell you the moment one arrives." plus "Still waiting: {names}". "Read the emails" opens `Thread`. Admin picks one and approves. Logger sees "Your manager will pick a provider and approve the repair."
- `Thread` ("Emails with companies"): per-company email thread. Empty: "No replies yet. AssetFlow emails companies for you. Their replies show up here."

### 6.7 Approved (`Approved`)
Admin approves a company and visit time. Screen sequence: "Approving", "Telling everyone", then "{Company} is booked for {when}". Rows: When, Estimate, "Sent to them: Repair history and steps completed", "Schedule: Added for {location}". Link "Read your service brief". Note "We flag it if the final invoice is higher than the estimate." Status "Waiting for the invoice email". Button "Back to home". Booking also appears in Schedule. (Demo-only button "Demo: skip to repair day".)

### 6.8 Service brief (`Visit_Brief`)
Optional one-minute read before the technician arrives. What they agreed to (visit, estimate, parts, extra quoted before they order, guarantee), "Typical for this repair" range ($200 to $500 total), "From your history" (e.g. a part still under warranty), "What to watch for", "Questions to ask" (tickable). Generated from history; STUB acceptable. Estimates are not quotes; say so.

### 6.9 Invoice and price check
- Invoices arrive as email attachments to the AssetFlow address. Matched to the machine by serial number and the approved repair (`Invoice_Found`: "Invoice found", "Emailed to your AssetFlow address", file name, From, "Matched to {machine} · {location}", "Same serial number and the repair you approved", line items, total). Read by the AI (STUB). Also: "Snap an invoice" (photo) and `Manual_Invoice` ("Type the invoice") for handwritten ones (What was fixed, Who did the work, Date, Cost, notes; the photo is kept as a PDF with the repair).
- If the invoice total is higher than the approved estimate, `Price_Check` shows Quote vs Invoice by line (Visit fee, Labor, Parts, Total), "The invoice is $70 higher than the quote." Buttons "Ask {company} to explain" (sends an email, `Sent` with the question text) and "Accept the invoice". A flagged invoice also shows as an amber alert on Home and Repairs ("Ice machine invoice is $70 over the quote. Check it before you pay.").
- `Repair_Review` ("Check the invoice"): fields read from the photo (Issue, Technician, Date, Cost with Parts and labor split, Warranty). "Save repair" adds the repair to the machine's history and total ("$140 added. Repairs now total $1,140.").
- After the repair is fixed: `Visit_Review` ("How was the visit?"): OPTIONAL. Five faces labelled Awful, Not great, Okay, Good, Great (shows "Tap a face" until one is chosen) and a notes field ("Anything to remember? (optional)"). "Save review" or "Skip for now". The rating shows next to the company the next time quotes are requested, as "You rated: Good · {note shortened to 38 characters}" ("We show your rating next to this company the next time you ask for quotes."). Only the team sees it.

### 6.10 Providers (`Providers`, admin)
Opened from the "Repair companies" row in Team.
"Repair companies": tap one to make it the "Usual". "Add a company" with email field. Added companies need no account and receive emails only.

## 7. Schedule and upkeep

Simulated "today" in the prototype is Thursday Dec 10 2026. In the real app use the real date, but keep a demo-date override setting (env var) so seeded data lines up for the class demo.

### 7.1 Recurring tasks
Each upkeep task: equipment, title, frequency (Weekly, Every 2 weeks, Monthly, Every 3 months, Every 6 months, Yearly), who does it (`manager` for a non-professional job, assigned to the location manager; `technician` for a job that needs a professional), and optional "covered by a service agreement". Technician tasks cover things like part replacements, gas line safety checks, hood cleaning, ice machine service visits.

Prototype task set (use as seed): Clean condenser coils (every 3 months, Maria S.); Check door gasket (monthly, Maria S., next Dec 8, so it is overdue); Defrost and clean interior (every 6 months, technician); Gas line safety check (Fryer, Glendale, technician, Dec 13); Replace ice machine filter (Glendale, manager); Ice machine service visit (technician, covered by the Coolpoint agreement, Jan 14 2027); Hood cleaning visit (technician, booked, Dec 29); Dish machine descale (manager); plus mixer tasks when the mixer was added.

### 7.2 Coming up
- Generated from the recurring tasks into dated occurrences for the next 12 months. Repeats count from the first due date (Weekly 7 days, Every 2 weeks 14, the rest by calendar month, so a job due on the 8th stays on the 8th).
- Dates: within 14 days (or past) with the weekday ("Sun, Dec 13"), otherwise "Jan 14", with the year only when it is not the current year.
- A booked repair visit (a `bookings` row with no upkeep job) also shows here: title "{Company short name} visit" (or "Repair visit"), sub "{Machine} · {Location} · Booked". It disappears after its date. A logger sees the visits at their location.
- The Schedule tab shows the first 3 occurrences and a plain "See all" link (no count). "See all" opens `Upkeep_All` titled "Upkeep" with subtitle "Next 12 months", grouped under month headers. When one location is selected the subtitle is the location name instead.
- Row layout: left tile; middle title and a short grey sub (equipment · location, who); right date plus a status line, and a ⋮ "More options" button.
  - Left tile: an amber "!" tile for the SOONEST unbooked, uncovered technician occurrence of a task; an empty circle (aria-label "Mark done") for jobs the user can complete; a calendar icon otherwise.
  - Right: date, plus "N days late" (red) when overdue, or "In N days" (amber) only on the flagged technician row when it is within 3 days. Other rows show just the date.
  - A technician occurrence the admin is currently getting quotes for reads "Finding a technician" and is not flagged. Tapping it opens that request (`Job`) again, to see the replies and approve one; its sub line is teal to show it can be tapped.
  - ⋮ opens a single line: "Find a technician" and "Skip this time" (flagged rows), "Remove task" (admin only).
- Mark done: allowed for non-technician jobs that are due within 30 days (or overdue). Admin can mark any such job; a logger only their own. A toast says "Marked done" and the next repeat takes its place. Jobs further out cannot be marked done.
- Covered jobs (e.g. Coolpoint agreement) are tagged "Covered by Coolpoint agreement" and are never flagged. Do not create a separate card for the agreement.
- Booked jobs show as booked, on the visit date, and are not flagged. Once the visit date has passed that occurrence disappears and the next repeat is the soonest.
- The sub line ends with the first that applies: "Covered by {Company} agreement", "Booked", "Finding a technician" (the request is sent and nobody is approved yet), "Needs a technician" (flagged), "Technician", or the assigned person ("Not assigned" if nobody).
- The ⋮ button is only there for the admin; a logger has nothing behind it.

### 7.3 Technician reminder card
When the flagged technician occurrence is within 3 days, an amber card appears at the top of Schedule (admin only): kicker "Upkeep due in N days", title the job, sub "{Equipment} · {Location}. This is a job for a professional.", buttons "Find a technician" and "Skip this time". If there is no technician job within 3 days, show NO card and nothing that implies the user must act. On the day the kicker reads "Upkeep due today", and once it has passed "Upkeep {N} days late".
- "Find a technician" opens Request service with the machine and the job ("{job} (scheduled upkeep)"), which hides the steps row, labels the row "Job", and uses the upkeep email text, then follows the normal dispatch, replies, approval flow.
- "Skip this time" drops only that occurrence; the next repeat becomes the soonest.
- The old "Review the upkeep schedule" card is removed. Non-technician tasks never need a review step; the user can remove them from the ⋮ menu.

## 8. Home (`Main`)

Designed with the human after M11. The canvas `Main` screen shows an older layout, which was not built.

A dark top, then a white sheet with rounded top corners.

**Dark top**: the location title and role (the admin taps it to switch), a bell with an amber dot when anything is unread, and the account button. Under them "Good morning," / "Good afternoon," (from noon) / "Good evening," (from 6 pm) with the first name on the next line, then "{N} things to take care of", "1 thing to take care of" or "You’re all caught up".

**Admin**, on the sheet:
1. "Needs you": one card each, all the same shape with a soft shadow: an icon, a title, one line, and an arrow. The icon says what kind of thing it is (repair: wrench; rating: star; invoice: receipt; overdue: warning; technician job: calendar; service brief: document), never what went wrong. Most urgent first:
   - an invoice over its estimate ("Ice machine invoice is $70 over the quote / Check it before you pay."), or one waiting to be attached ("An invoice arrived by email / Review it and attach it to the freezer.")
   - each open repair with no company booked yet: "{Machine} is running warm" / "won’t turn on" / "is leaking" / "is making an odd noise" / "is showing an error" (typed problems: "{Machine}: {what they typed}"), with the location and "Ready for quotes", "Waiting for replies" or "{n} price(s) in". No amounts on Home.
   - overdue upkeep, with "{n} days late" in red
   - a technician job due within 3 days, with "Needs a technician" and "In {n} days" in amber (not once companies have been asked)
   - "How was {Short}?" / "Rate their visit" (tapping opens the rating screen)
   - "Your service brief is ready / Read it before the technician arrives." (from booking until the invoice arrives)
2. "Recently fixed": repairs finished in the last 7 days, as plain lines (no card) with a check mark, the machine and "Today", "Yesterday" or the date. Tapping opens the repair.
3. "Coming up": the next 2 Schedule items that are not under "Needs you", as plain lines with a date block, with "See all" going to Schedule. Tapping one opens Schedule.
4. "Report a problem", the one primary button, fixed above the tab bar.

A section with nothing in it is left out.

**Logger**: the same dark top. On the sheet, first the card "Something not working? Tell us in a few taps. We'll walk you through safe things to try and let your manager know." with "Report a problem". Then "Needs you" holding only their own open reports ("{Machine}: report open" and a line by stage) and their own overdue jobs, "Recently fixed" with their own reports ("Fixed. Thank you for reporting it."), and Coming up.

## 9. Notifications
`Notifications`: empty state "Nothing new. Replies from repair companies and invoices we find will show up here." Each notification has a title, a sub line, an unread dot, a relative time ("2h ago", "Yesterday") and opens the related screen. Seed examples: "Maria S. reported a problem / Walk-in freezer is running warm" (admin), "Maintenance due Friday / Clean condenser coils · Burbank" (admin), "Clean condenser coils on Friday" (logger). Kinds: company replied ("{Company} replied: $230" with "Sat afternoon · $230 flat"), invoice found, maintenance due, a manager reports a problem. Notifications are filtered by role and location.
A logger's report notifies the admins: title "{Name} reported a problem", sub line by symptom: "{Machine} is running warm", "{Machine} won't turn on", "{Machine} is leaking", "{Machine} is making an odd noise", "{Machine} is showing an error", or for Something else "{Machine}: {what they typed}". An admin's own report notifies nobody.
"Tell me when" has four toggles in Team, all on by default: "A repair company replies", "An invoice is found", "Maintenance is due", "A manager reports a problem". While the app is open, an admin (never a logger) sees a toast for a new event of an enabled kind: title and sub line, auto-dismiss after about 5 seconds, tap opens the related screen. Push notifications are optional and come last; the in-app list is enough for the demo. The toggles are saved on the phone, separately for each person.

Built in M11: the bell shows a dot when something is unread (VoiceOver reads the count); opening a notification marks it read and opens its screen. A picked location shows only that location's notifications. While the app is open it looks for new ones every few seconds. Booking notices and the "How was {Short}?" reminder go to the list but never pop up.

## 10. Locations
- Admin can "Add a location" (short name and street address, both required). The short name is what every list, chip and header shows (for example "Burbank In-N-Out"); the address is shown under it in the location sheet and under the access code in Team, and is what AssetFlow gives the AI (INTEGRATIONS 3.4) to search for nearby companies. Admin accounts can store any number of locations with their addresses. "A logger gets in with an access code you make for this location in Team. They only see this location." Adding a location does not change the price.
- Switcher is a bottom sheet. Scope "All locations" shows everything with a location tag in rows. A selected location filters Equipment, Repairs, Schedule and Home.
- Demo data: see `DEMO_DATA.md` (the full seed). Summary: organization "Maple Grill". Locations: Burbank, Glendale and Pasadena (Pasadena has no equipment, to show the empty state). Burbank: Walk-in freezer (WF-2200, serial 40918-C, bought $1,300, 3 repairs: Oct 3 2026 door gasket $140 Arctic; Jun 12 2026 evaporator fan motor $415 Arctic, parts $115 labor $300, parts covered until Dec 20; Feb 20 2026 diagnostic and thermostat $585 Coolpoint), KitchenAid 7-qt mixer. Glendale: Prep refrigerator, Ice machine, Fryer. Companies (saved): Arctic Service Co. (usual, 2 past jobs), Brightline Refrigeration, Coolpoint Service.

## 11. Integrations (STUBS FIRST, build LAST)

Both integrations sit behind small interfaces so the app works end to end with fakes.

1. Photo and document reading (the human plans to use "GPT Luna", confirm the exact model/API before wiring). Interface: `readEquipmentPhotos(files) -> {name, model, serial, type, purchasedOn, store, price, warrantyYears}`; `readInvoice(file) -> {issue, company, date, total, lines[], warranty}`; `readEmailReply(text) -> {price, earliestVisit, partsIncluded}`; `proposeUpkeep(equipment) -> jobs[{title, frequency, needsTechnician}]`; `proposeThingsToTry(machineKind, symptom) -> items[]`. Stub returns the prototype's fixed data after a short delay with staged progress.
2. Email through Resend, one sending address for the whole product (the "AssetFlow email"). Interface: `sendEmail({to, subject, body, replyToThread}) -> messageId`. Inbound email (replies, invoices forwarded to the AssetFlow address) arrives via a Resend inbound webhook into a Supabase Edge Function that matches it to a request or machine. Stub: `sendEmail` logs and marks sent; an admin-only "simulate reply" dev button inserts fake replies.

Never put API keys in the app. They live in Supabase Edge Function secrets.

## 12. Data model (Supabase / Postgres)

These tables are BUILT (M1). The exact columns are in `supabase/migrations/`, which wins over this summary; it also has `coverage_items` and `bookings`. All rows carry `org_id`. Enable row-level security on every table.

- `organizations(id, name)`
- `locations(id, org_id, name, address)`
- `profiles(id = auth.users.id, org_id, role 'admin'|'logger', display_name, username, location_id nullable for admins, can_add_equipment bool, disabled bool)`
- `access_codes(code unique, org_id, location_id, created_by, used_by, used_at, revoked_at)`
- `equipment(id, org_id, location_id, name, model, serial, type, purchased_on, store, price_cents, warranty_ends_on, notes)`
- `equipment_files(id, equipment_id, kind 'photo'|'receipt'|'serial'|'error'|'text'|'pdf'|'invoice', storage_path)`
- `providers(id, org_id, name, email, phone, trade, source 'saved'|'nearby', is_usual bool, rating, distance_miles)` and `company_reviews(id, org_id, provider_id, repair_request_id, face 0..4, note)` (0 Awful to 4 Great)
- `problem_reports(id, org_id, location_id, equipment_id, symptom 0..5, detail, reported_by, steps_done jsonb (array of {title, done}), status 'open'|'closed'|'resolved_by_steps', created_at)`
- `repair_requests(id, report_id nullable, upkeep_task_id nullable, equipment_id, priority, needed_by, email_subject, email_body, sent_at, status 'draft'|'sent'|'replied'|'approved'|'invoiced'|'fixed'|'closed', chosen_quote_id)`
- `request_recipients(id, request_id, provider_id, status 'sent'|'replied'|'declined')`
- `quotes(id, request_id, provider_id, price_cents, earliest_visit, parts_included, raw_email, created_at)`
- `repairs(id, org_id, equipment_id, request_id nullable, issue, provider_id, repaired_on, total_cents, parts_cents, labor_cents, warranty_note, parts_warranty_until, source 'email'|'photo'|'manual')` (service history)
- `invoices(id, request_id, repair_id, total_cents, lines jsonb, flagged_over_estimate bool, over_by_cents, decision 'accepted'|'asked'|'open')`
- `service_agreements(id, org_id, equipment_id, provider_id, visits_per_year, next_visit)`
- `upkeep_tasks(id, org_id, equipment_id, title, frequency enum, needs_technician bool, assignee_id (a profile, null for technician), first_due date, covered_by_agreement_id nullable, removed_at)`
- `upkeep_exceptions(id, task_id, due_on, kind 'done'|'skipped', by, at)` (the occurrences are computed on the client from tasks plus exceptions; do not store 12 months of rows)
- `notifications(id, org_id, user_id nullable, kind, text, ref_type, ref_id, read_at)`
- `messages(id, request_id, provider_id, direction 'out'|'in', subject, body, created_at)`

Row-level security rules (write these as SQL and TEST them):
- A user can only read rows whose `org_id` equals their profile's `org_id`.
- A logger can only read or write rows tied to their `location_id` (equipment, reports, upkeep, repairs). They cannot read other locations' rows, `providers` pricing/quotes details beyond their own location's open request status, `access_codes`, `service_agreements`, or other users' profiles.
- Only admins can insert/update `access_codes`, `locations`, `providers`, `repair_requests` (beyond reading), `quotes` decisions, `upkeep_tasks` removals, and profile `disabled`.
- A logger can insert `problem_reports` for their location and update their own report's `steps_done`.
- A logger can create `upkeep_exceptions` of kind `done` only for tasks assigned to them; admin for any non-technician task.
- Access-code redemption runs in a database function (`redeem_access_code(code, name, username, password)`) that is the only way a profile can be created without an admin; admins are created by seed/service role only.

Auth: Supabase Auth. Usernames: store `username`, sign in with the hidden email `{username}@login.assetflow.example` so people only type a username. Joining goes through the `join` Edge Function (`supabase/functions/join/`), which alone calls `redeem_access_code`; signed-out users have no database access at all.

## 13. Copy and tone rules
- Sentence case. No exclamation marks on system text. Short. Active voice.
- Never say "checks" for troubleshooting steps. Use "Things to try" and "steps".
- "ASAP" not "ASAP, today". "Mark done" (toast "Marked done"). "This is a job for a professional" (never "the manual says a technician should do it").
- Text size minimum 14px (use 16px for body where possible). Touch targets at least 44 points. Use colour plus text or an icon (never colour alone). Support dynamic type and VoiceOver labels.
- Dates like "Dec 18", relative text "In 3 days", "2 days late".

## 13b. Things in the canvas that must NOT be built
The canvas file still contains leftover screens from earlier ideas: `Google_Connect`, `Google_Consent`, `Google_Connecting`, `Inbox_Scan` (Gmail/inbox import), the "Visit review" duplicate entry points, and any cold-storage "food at risk" content. The human decided: no Gmail integration (all email goes through the single AssetFlow address), no cold-storage features. Ignore those screens. Also not built: the Sign In lines "Admin accounts are set up by your business owner..." and "Prototype: log in as dana (admin) or maria (logger)." The Team screen also leaves off "Admin accounts are set up by your business owner when they subscribe, not here."

## 14. Known gaps and open questions (ask the human before deciding)
1. Home redesign: settled (section 8).
2. First-time admin with no provider history: nearby company search is the plan, needs a places/search source (not decided; can seed a list for the demo).
3. Request service company list is currently Burbank refrigeration demo data even for a Glendale fryer; it should filter by machine trade and location.
4. Exact AI model and API for photo reading (the human wrote "GPT Luna").
5. Push notifications: optional, last.
6. Offers/replies automation depends on Resend inbound; until then use the simulate-reply dev tool.
7. Review and "Visit brief" content is generated; stub copy is acceptable.

---

# 15. Detailed behavior, verified line by line against the canvas code

This section was written by reading the canvas source (`design/App.canvas.html`, the script at the end of the file) in full. Where it is more specific than sections 1 to 14, this section wins.

## 15.1 Equipment list
- Grouped by category headers, in this order: Refrigeration and ice, Cooking, Dishwashing, Food prep, Other. A category with no visible machines at the current scope is hidden. Categories: refrigeration and ice, cooking, dishwashing, food prep, other.
- With "All locations" and no machines at all, the title is "No equipment yet".
- Each row: name, location (hidden when one location is selected), a status line, tap opens the machine. Status line (amber text only for an open repair): "Repair open" (Walk-in freezer), "Warranty to Aug 2027", "Filter due Dec 18", "Warranty ended", "Warranty to Jan 2028", "Service due Jan 6", "Warranty to Mar 2028", "Under contract". In the real app compute the status, first match wins: open problem report ("Repair open"); a location-manager job overdue or due within 14 days ("Filter due {date}" if the job mentions a filter, else "Service due {date}"; technician jobs do not count); the machine's next service date ("Service due {date}"); a service agreement ("Under contract"); warranty ("Warranty to {Mon YYYY}" or "Warranty ended"); else nothing. (Prototype rows all open the freezer detail; the real app must open the tapped machine.)
- Empty location: "No equipment at {Location} yet" with the Add equipment button.
- A logger without the add permission sees the line "Your admin decides who can add equipment. Ask them if you need a new machine added." instead of the button.

## 15.2 Capture (adding equipment), exact copy and slots
- Two steps. Step 1 label "Add equipment · Step 1 of 2", title "Photograph anything about it", help "A label, receipt, invoice, error message or a text from your technician all work. We read what we can." Frame text "Fit it inside the frame". Shutter button takes photo 1. Under it, the centered link "Choose from photos or files".
- Step 2 label "Add equipment · Step 2 of 2", title "Add more context", help "Optional. Add up to 3 more photos or files. You can always add more later."
- Four slots in a row: slot 1 is the photo from step 1 (cannot be removed once taken in this flow, but can be retaken by going back); slots 2 to 4 are optional. Empty slot caption "Photo N", filled "Photo N · added" or "File · added". Tap an empty slot opens a bottom sheet; tap a filled optional slot removes it.
- Sheet options: "Take a photo / Opens your camera" (not shown on step 1, where the shutter already is the camera), "Choose from your photos / Your photo library", "Choose a file / A PDF or document".
- A button "Add another photo (N left)" (becomes "4 of 4 photos added" and greyed at 4). Buttons "Read and continue" and "Cancel". At least one photo, document or file (any one piece of context) is required before "Read and continue".
- While reading: full-screen overlay titled "Reading your photo" (or "Reading your photos" when more than one), with the progress bar and the three staged lines ("Finding the model", "Finding the serial number", "Finding the dates and price"). For an invoice photo the overlay says "Reading the invoice" / "Finding the date, parts and total" and takes about 2 seconds.

## 15.3 Add equipment confirm and upkeep, exact copy
- Banner: "One quick check on what we read". Question: "Is this the {name}?". Buttons "Yes, save it", "No, retake".
- Details table rows in this order: Name, Model, Serial, Type, Purchased, Store, Price. Each row has an edit control; editing opens an inline text field with Done; an empty value keeps the old one. "Warranty ends" row: "Mar 14, 2028" with the note "3 years from purchase, per the receipt".
- Upkeep block title "Keep it from breaking" with a toggle (default on). Subtitle when on: "{N} job(s) from the manual, assigned to Maria S." ("jobs" plural; with no manager jobs but technician jobs: "Nothing your team can do on its own."; none at all: "No jobs found."). Subtitle when off: "Off. Add jobs later from the equipment page." Link "See and edit the jobs" / "Hide the jobs" shown only when the toggle is on and there is at least one manager job.
- Job rows show the job and "{Frequency} · {Maria S.}". Tapping a row opens its panel directly below that row (jobs below shift down): "How often" native select (Weekly, Every 2 weeks, Monthly, Every 3 months, Every 6 months, Yearly), "Remove this job", "Done". The edit panel title is the job name.
- Technician note (amber) when the toggle is on and there are technician jobs: "{N} job needs a technician. See Schedule." / "{N} jobs need a technician. See Schedule."
- Saving: if the toggle is on and any job exists, those jobs are created and appear in Schedule; then the app opens the new machine's detail.
- The first-due dates for jobs created on the demo day: Weekly Dec 17, Every 2 weeks Dec 24, Monthly Jan 9 2027, Every 3 months Mar 10 2027, Every 6 months Jun 10 2027, Yearly Dec 10 2027. In the real app: first due = creation date plus one period (Monthly is 30 days; the longer ones count calendar months).

## 15.4 Teams, codes, locations
- Team lists each logger with a toggle labelled "Can add equipment · On" or "Can add equipment · Off", and the sub line "Logger · Burbank". There is no explanation line under the toggle.
- "Add a teammate" card: choose a location from chips (one chip per location), button "Create access code" reveals the code and the line "Logger at {Location} · works for 7 days · used once". Changing the chosen location hides the code until created again. Demo codes in order: KQ7-4F2, MR3-9TD, PL5-2HX, VB8-6NC, TD4-7JR, HW2-5KM (the real app generates random 6-character codes). A copy icon button next to the code (label "Copy code") copies it, then shows a tick.
- Team order for an admin, top to bottom: your name card, "Add a teammate", "Add a location", "AssetFlow email", "Repair companies" ("Your usual and approved list", opens `Providers`), "Tell me when", "Reset demo data" (demo mode), "Your team".
- Location bottom sheet (admin): rows "All locations / Every location together" then each location (short name, with its street address under it) with a check on the selected one, and "Add a location". The header shows the selected location name and the sub line "Admin · 3 locations" (all) or "Admin · {Location}". Logger header shows "Burbank" and "Logger · Burbank". Initials in the avatar: DR (admin) and MS (logger).
- Add location: fields "Short name" (required; placeholder "e.g. Pasadena In-N-Out") and "Street address" (required; placeholder "123 Main St, Pasadena, CA"), with the note "We use the address to find repair companies near this location." The primary button reads "Enter a name to continue" while the name is empty, "Enter the address to continue" while the address is empty (both dimmed, do nothing), then "Add {name}". A duplicate short name (case-insensitive) shows a toast "{name} already exists / Pick a different name". On success: the new location is created and selected, the app goes to Home, and 0.3 s later a toast "{name} added / No equipment yet. Add some, then make an access code for its logger." that opens Equipment.
- Per-location Home states: a location with no open repair shows a card with the title ("Nothing is broken at Glendale" for Glendale, otherwise "Nothing to fix at {Location} yet"), the line ("One invoice needs a look before you pay it." for Glendale, otherwise "Add equipment and we track its repairs and upkeep."), and a button ("See equipment" for Glendale, otherwise "Add equipment"). Repairs tab empty states: "No repairs in progress at {Location}." and "No finished repairs at {Location} yet." Schedule empty: "Nothing scheduled at {Location}. Add equipment and we read its manual for the upkeep schedule." Notifications are filtered to the selected location and role.

## 15.5 Request service, exact flow and copy
1. `Request_Service`. "When do you need it?" chips ASAP and Pick a day. Pick a day shows a "Day" field (default today) that opens a list of today and the next 59 days, shown as e.g. "Thu, Dec 10". Each saved company shows its line ("Your usual · 2 past jobs", "Worked with you before", or "Added by email" for one with no history) and its rating under it. The "Who should we ask?" list shows the 3 highest ranked saved companies (rank: companies with a review score first (the face value times 10), the usual company gets +5, ties keep the saved order); "Show all {N} companies" reveals the rest. The "Also look for companies near {Location}" toggle is on by default. The primary button says "Continue", or "Pick at least one company" when no saved company is selected and the toggle is off.
2. `Dispatch` "Finding companies" (only when the nearby toggle is on): a staged list, each step with a sub line, about 1 second apart: "Searching near {Location} / Within 15 miles", "Checking they repair walk-in freezers / Reading their websites" (use the machine type), "Looking up hours and ratings / Public listings", "Removing companies you already have / So you do not get duplicates". Count line "Searching…" then "Found 3 companies you have not used". The spinner text cycles "Looking near {Location}", "Checking who can fix this", "Almost there".
3. `Dispatch` "Choose companies": two groups, "Companies you have used" (saved, with the rating line "You rated: Good · note" when reviewed) and "Near {Location}" (found, each pre-selected, showing rating and distance). Button "Write the email to {N} company/companies" ("Pick at least one" when none).
4. "Writing the email": staged list: "Reading the repair history / 3 past repairs and the invoices", "Adding what you already tried / Steps you completed", "Setting your priority and deadline / So replies are easy to compare", "Writing the email / In your voice, from your AssetFlow email". For upkeep the spinner words are "Reading the manual", "Adding the job", "Writing the email".
5. "Check the email": shows From (the AssetFlow address), To (one or two names, or "A, B and N more"), a subject line, the body, a note "Each company gets its own copy, sent separately. Nothing goes out until you tap Send.", buttons "Edit email" (text area; "Save changes"; a reset option restores the generated text), "Change who gets it", and the send button "Send to {N} company/companies".
6. "Sending": title "Sending from {AssetFlow address}", then "Sent" when finished; one row per company with "Waiting", "Sending…", "Sent", about 0.65 seconds apart. Then it opens `Job` and marks the request as sent. Back is disabled while sending.
- Header text: `Request_Service` for a problem reads "{Machine} · {Symptom}" (6.4); for scheduled upkeep, and on every `Dispatch` stage, it is "{Machine} · {Location}" (for example "Fryer · Glendale"), not a fixed freezer title.
- The request's data in the email: dueLine "We need someone as soon as possible." or "We need someone on {Weekday, Mon D}.", priority line "Please send your best price."

## 15.6 Job, offers, thread, approve (exact copy)
- Repair progress component (on Job): four steps Reported, Quotes, Booked, Fixed, a six-pixel segmented bar, current step amber, finished steps dark teal, text "Step 1 of 4: Reported" and so on. Stage rules: stage 1 reported (no request sent), 2 request sent, 3 approved or being booked, 4 invoice attached (fixed).
- `Job` summary line: before sending "Nothing sent yet." (admin) or "Your manager has been told. Companies will be emailed soon." (logger); after sending "Emailed {N} companies. Watching your inbox for replies."; with replies "{n} of {N} replied. Lowest is ${price}." Each company row shows "waiting" or the reply: earliest visit and fee in short form ("Sat afternoon · $230 flat") and the price, tappable to Offers (waiting rows open the Thread). Button: "Compare {n} price(s)" or the dimmed "Waiting for the first reply".
- Replies arrive automatically in the prototype (4s, 8s, 12s after sending) and each creates a notification ("{Company short name} replied: ${price}", sub "{short visit} · {short fee}") plus a toast for admins if that preference is on.
- `Offers` header "Compare prices", sub "{n} reply/replies · sorted by lowest price". The cheapest is first; there are no sort buttons (the human removed them). Each offer card: company, price, visit time, fee line, terms line, badges "Lowest price"/"Soonest" when more than one reply, and a button "Approve {Short name}" (the first card has the primary button, the others outlined). "Still waiting: {names}" lists companies without a reply. Empty state "No replies yet / We will tell you the moment one arrives."
- `Thread` shows the conversation per company in time order: our email ("You, from {AssetFlow address}"), each reply ("{Company}"), and an automatic follow-up from AssetFlow "AssetFlow, for you": "Thanks. Are parts included, and is there a labor guarantee?" followed by the company's terms reply (except where the first reply already covers it). This follow-up is part of the AI behavior (INTEGRATIONS 3.5): when a reply leaves parts or guarantee unclear, AssetFlow asks once, automatically.
- `Approved` shows a staged sequence (about 0.9 s each): "Telling {Short} you chose them / Sent from {AssetFlow address}", "Thanking the other companies / So they know it is taken", "Adding the visit to the {Location} schedule / Maria S. will see it", "Sending the repair history / 3 past repairs attached". Then the booked state. On completion two notifications are created for both roles: "{Short} is booked for {short visit}" and "Your service brief is ready / One minute to read before {Short} arrives".
- Logger Home card: "{Machine}: report open" with a line by stage: "Your manager has been told." / "Your manager is comparing prices." / "{Short} comes {when}." / "Fixed. Thank you for reporting it."
- Repairs tab layout: under the header (and any invoice alert) a two-part switch, "Open · {n}" (just "Open" when none) and "Done", showing one list at a time; "Open" is shown first. Each open row has a four-part progress bar (Reported, Quotes, Booked, Fixed: finished parts teal, current amber) between the location line and the stage line.
- Repairs tab open row (a finished repair leaves "Open" at once and is listed under "Done"; its screen says "This repair is done." with nothing to compare or approve): "{Machine}", "{Location} · {Symptom}", and a line by stage: "Ready for quotes" (admin) or "Your manager has been told" (logger) / "Waiting for replies" or "{n} prices in. Lowest is ${price}." / "{Short} · {when}".
- Who sees what: a logger can open `Job` (who was asked and who replied, never prices; rows are not tappable). `Compare prices` details, the emails, `Approved` and the service brief are the admin's.
- Tapping a repair on Home or Repairs opens `Job` once it has been sent. Before that an admin goes to Request service and a logger to `Job`.
- Demo mode (`EXPO_PUBLIC_DEMO=1`) looks and works like the normal app, with two extra buttons: "DEMO: Simulate sending emails" under Send on "Check the email" (records the request, emails nobody), and "DEMO: Simulate replies" on a request still waiting (every company answers with a written quote, no AI). Nothing arrives on its own. The normal buttons really send email and read real replies. In demo mode, emails to `.example` addresses, and later emails about a request whose send was simulated, go nowhere. The "Simulate reply" dev button delivers the next reply for the most recently sent request; with none waiting it says "No reply to simulate / Send a repair request first."
- A reply with no readable price shows "Replied. Read the email." and has no Approve button.
- `Thread` groups the emails under each company's name.
- If approving fails: "Couldn't approve. Try again." After the staged sequence the `Approved` header reads "Booked". Opened again later it shows the booked state straight away. The "Demo: skip to repair day" button shows only in demo mode; once the invoice has arrived it is replaced by "Review the invoice".
- The stub service brief tells the fan motor story only for a machine with that repair; other machines get general advice.

## 15.7 Invoice and cost (exact behavior)
- A demo-only button on `Approved`, "Demo: skip to repair day", simulates the technician visit; after about 2 seconds an invoice email "arrives" (state `arrived`): notification "Invoice found from {Short} / Matched to Walk-in freezer · ${estimate + 35}" and a toast if that preference is on. Home shows an invoice card ("An invoice arrived by email / Review it and attach it to the freezer.").
- `Invoice_Found` first shows a staged reading list: "Opening Invoice_2231.pdf / Attached to their email", "Reading the amounts / Visit fee, labor, parts", "Matching it to your equipment / Serial 40918-C", "Comparing with the estimate / You approved ${estimate}". Then the result: from, invoice number #2231, Dec 10 2026, visit fee $30, labor (estimate minus $30), parts (door heater strip) $35, total (estimate + $35), and the line "$35 more than the ${estimate} estimate. The extra is a door heater strip that was not in the quote." Buttons "Ask {Short} about the difference" (opens `Sent` with question "The invoice is $35 over the estimate. What is the door heater strip?", attached "Your approved estimate and the invoice") and "Attach to Walk-in freezer" (becomes "Back to the freezer" afterwards).
- Attaching: the total spent counts up smoothly from $1,140 to $1,140 plus the invoice total, a new repair row appears in the history ("Door heater strip and defrost", Dec 10 2026, the invoice total, tag "Estimate ${estimate}, invoice ${invoice}"), the document "Invoice #2231, {Short}" (highlighted) is added to Documents and the count text reads "Receipt, 4 invoices, manual", repair count becomes 4, a toast "Attached to Walk-in freezer / Total spent is now ${total}" appears after about 1.9 s, and a notification "How was {Short}? / Rate the visit so you remember next time" is created. The machine then shows under "Recently fixed" on Home (section 8).
- Static second example (kept as is): `Price_Check` for the Glendale ice machine, Coolpoint, quote $240 vs invoice $310: rows Visit fee $30 vs $30, Labor $150 vs $220, Parts $60 vs $60, Total $240 vs $310; "The invoice is $70 higher than the quote."; buttons "Ask Coolpoint to explain" (opens `Sent`: "Sent to Coolpoint Service", "They'll reply by email. You'll see their answer in Repairs.", question "The quote said one hour of labor. Why does the invoice bill two?", attached "Your approved quote and the invoice") and "Accept the invoice". Footer "We flag any invoice that is higher than the quote you approved." This alert shows only for admins and only when the location scope includes Glendale.
- `Repair_vs_Replace` is dynamic. Let S be the total spent on the machine. Verdict: S at least $1,200 means "replace", S at least $1,000 means "close", else "keep". Texts: replace: kicker "Repairs are past half the price of a new one", title "Plan to replace this freezer", line "You have spent ${S} on a machine bought for $1,300. A new one is about $2,400. Past half that price, replacing usually costs less over time."; close: kicker "Getting close to half the price of a new one", title "One more big repair tips it", line "You have spent ${S}. A new one is about $2,400, so $1,200 is the line." plus, when a repair is booked but not yet invoiced, " If this repair lands near ${estimate}, you will be at ${S + estimate}."; keep: kicker "Still worth repairing", title "Keep repairing for now", line "Repairs are well under half the price of a new one." Card colors: replace red tint (#FEF2F2, border #FCA5A5), close amber, keep mint. A meter shows spend against $2,400 with the $1,200 half-mark labelled "$1,200 is half of a new one", meter color teal under $1,000, amber from $1,000, red from $1,200. A stacked bar of each repair (colored segments) and a list of repairs below. The chip on the machine page reads "Replace soon", "Getting close" or "Admin". Buttons "Ask providers for replacement prices" (opens `Sent`: "Asked for replacement prices", question "Price to supply and install a new walk-in freezer, same size as the WF-2200", sent from the AssetFlow address) and "Keep repairing".
- Asset detail shows the spend bar: spent as a percentage of the purchase price, "{N}% of the purchase price", amber below the purchase price and red at or above it.
- Reviews: after the invoice is attached, Home shows a card "How was {Short}?". `Visit_Review` needs a face before saving ("Pick a face first / One tap is enough. Notes are optional." as a toast); saving shows the toast "Review saved / We will show it next time you pick a company". "Skip for now" hides the Home card.
- `Visit_Brief` content: header "{Short} · {visit time}", "What they agreed to" with the fee line, "{price} to start", and the terms line; "Typical for this repair: $200 to $500 total, Burbank"; "From your history" (the fan motor Arctic replaced Jun 12 with parts warranty to Dec 20); "What to watch for" with three items: "The same part again" (if they suggest a new evaporator fan motor, Arctic's parts warranty is active until Dec 20), "Refrigerant top-ups" (if it is low, ask whether they found a leak and whether fixing the leak is in the quote), "The visit fee" (ask whether the visit fee is credited toward the repair if you approve it); "Questions to ask" four tickable items: "What specifically caused it to run warm?", "Is this related to the fan motor Arctic replaced in June?", "Does the estimate include all parts, labor and any return visit?", "What guarantee comes with the finished repair?". Home shows the brief card ("Your service brief is ready / Read it before the technician arrives.") from booking until the invoice arrives.

- Built in M9: the invoice cards on Home and the amber alert on Repairs show to admins only. Every invoice over its estimate keeps the amber alert until it is accepted. An invoice already in the machine's history opens `Price_Check`; one that is not yet attached opens `Invoice_Found`. Attaching or accepting closes the report, removes the visit from the Schedule and, for an upkeep visit, marks that repeat done. A quote with terms adds a coverage line to the machine. The review card shows on Home only.
- Logging a paper invoice: every field read from the photo can be edited. "Save repair" shows "$140 added. Repairs now total $X." If "What was fixed" is empty it says "Say what was fixed."; if the cost is not an amount, "Enter the cost, like 140 or 140.50." Demo "Simulate invoice email" with nothing booked says "No invoice to simulate / Approve a price on a repair first." With no location picked, an empty history reads "No finished repairs yet."

## 15.8 Sent confirmation variants
`Sent` takes a kind: `mgr` (title "Your manager has been told", line "{Admin first name} will see it right away and choose a repair person. You can follow along on the Repairs tab.", row "Problem: {Machine}: {symptom lowercase}", row "Steps you completed: {count}", button "Back to home"); `cov` ("Sent to Arctic Service Co.", "They'll reply by email. Their answer will show up on the freezer's page.", "Question: Is the Jun 12 fan motor still covered?", "Attached: Invoice #4471 and serial 40918-C", "Back to the freezer"); `diff` ("Asked {Short} about the difference", "They reply by email. Their answer shows up on this invoice.", "Question: The invoice is $35 over the estimate. What is the door heater strip?", "Attached: Your approved estimate and the invoice", "Back to the invoice"), `price` ("Sent to Coolpoint Service", "They'll reply by email. You'll see their answer in Repairs.", "Question: The quote said one hour of labor. Why does the invoice bill two?", "Attached: Your approved quote and the invoice", "Back to Repairs"), `replace` ("Asked for replacement prices", "They reply by email. You can compare a new machine against more repairs.", "Request: Price to supply and install a new walk-in freezer, same size as the WF-2200", "Sent from: {AssetFlow address}", "Back to the verdict"). (A `cold` variant for cold storage exists in the canvas code; it is removed from the product, do not build it.)

## 15.9 Providers
List of companies with the usual one marked; the subtitle is the rating ("You rated: Good") if reviewed, else the email address. Tap a company to make it the usual. "Add a company" takes an email; it must look like an email (otherwise nothing happens); the company name is derived from the domain ("Metrorepair Repair" style: domain label capitalized plus " Repair"), sub line "Added by email". Added companies appear in the saved list and count toward "Show all N companies".

## 15.10 Role visibility summary (from the canvas)
- Hidden from loggers: the ice machine invoice alerts and Price Check entry, "Read the emails" links, the Repair or replace row on machine detail, the "Add a teammate"/team management section, the location switcher, "Find a technician"/"Skip this time" and the technician card, "Remove task", Request service and the approve controls (they see waiting copy).
- Shown to loggers only: "Something not working? Tell us in a few taps. We'll walk you through safe things to try and let your manager know." card on Home, the "What you can do" list in Team ("Report a problem and try safe things first", "See upkeep reminders and visits", "Log a repair from an invoice", "Add new equipment" only if permitted), and "Your manager has been told." cards.
- Toasts appear for admins only. Notifications have role lists (admin, logger, or both).
- Prototype sign-in treats any username starting with "maria" as the logger. The real app uses real accounts.

# 16. Prototype inconsistencies (decide, then fix; do not copy blindly)
1. Demo company visit times are inconsistent with "today" (Dec 10): Coolpoint says "Wed, Dec 9, afternoon" (yesterday), Brightline "Thu, Dec 10, morning" (already passed in the evening), and "Soonest" ranks ProChill (today), then Coolpoint, then Brightline. Proposed fix: generate times relative to the demo date: ProChill "Today, 4 to 6 pm", Brightline "Tomorrow, morning", Coolpoint "Sat, afternoon", keep the price ranks. DECIDED (Dec 10, 2026): use these relative times.
2. Only 5 machines can be reported (freezer, mixer, prep refrigerator, ice machine, fryer); the equipment list also has Dish machine, Water heater and Kitchen exhaust fan. Real app: any machine can be reported. The first "things to try" item exists for cold, ice, fryer and mixer; for other machine types use the generic first item "Check it is plugged in and switched on" / "The simplest causes first." and then the symptom items.
3. Every equipment row opens the freezer's detail. Real app: open the tapped machine's own detail.
4. The `Thread` first message in the prototype is a short text ("Walk-in freezer in Burbank is running warm. Please send your price and earliest visit. Repair history attached."). The real thread must show the exact email that was sent.
5. Names like "Dana will see it right away" and "Maria S. will see it" are hard-coded; use the real admin first name and the location manager's name.
6. The ice machine filter task shows "Not assigned" in the prototype; it must be assigned to the Glendale location manager (James T.).
7. Kitchen hood and Dish machine appear as equipment only through upkeep rows; create them as real equipment in the seed.
8. The `Defrost and clean interior` task lists Arctic Service Co. as the "who"; technician tasks have no assigned person in the real data model (company is chosen when booking), the prototype label is just the usual company.
9. "Nearby" companies (ProChill and others) in the prototype are hard-coded; the real app needs a places/search source or a seeded list (open question 14.2).
10. The canvas still contains screens for Gmail/inbox import, cold storage ("Emergency"), and an older "Visit_Review" entry; ignore them (13b).

# 17. Product decisions from the project chat (confirm these with the human at the first review)
These come from the human's messages over a long chat and from the project documents (Post-Feedback Startup Plan, investor pitch). They are written here so a new agent cannot miss them.
1. Mobile app only for now (React Native), phone-sized screens. No tablet, web or wide admin layout. Demoed on a Mac simulator. Only build features the project documents say AssetFlow offers.
2. Price is $100 per month for now; adding a location does not change it; no pricing UI.
3. Admins cannot self sign up; business owners sign up administratively with a subscription. Admins log in with username and password and create per-location access codes for loggers. Loggers only see their own location. Admins can do everything loggers can.
4. One AssetFlow email address with Resend for all communication; providers just reply by email and need no account. No Gmail integration.
5. Photo reading with "GPT Luna" (to confirm), stubbed until the end.
6. For new equipment at least ONE piece of context is required, and it can be a photo, a document or any file; up to three more are optional. The real app must use the phone's native pickers: camera for "Take a photo" (and the shutter), the photo library for "Choose from your photos", and the system file picker for "Choose a file" (PDF or document). Request camera and photo permissions with plain explanations. Documents are otherwise optional.
7. Optional review (five faces plus notes) after a repair, shown next to the company when asking for quotes next time. Optional pre-visit service brief.
8. Cold storage / "food at risk" features removed.
9. Upkeep: the app proposes tasks from the equipment manual or an existing service agreement, records who does each, and does not create a duplicate arrangement if a contract already includes scheduled visits. It does not predict breakdowns. Professional jobs are handled from Schedule with the same find-a-technician flow as a repair; manager jobs go to the location manager.
10. Wording: "Things to try" and "steps" instead of "checks"; "ASAP"; "This is a job for a professional".
11. Repair vs replace shows the data and a gentle verdict; the owner decides.
12. Design: teal accent, Manrope, flat cards, 44 pt targets, text at least 14, sentence case, one primary action per screen.

## 15.11 Companies we have used (admin only)
- Entry: on the Repairs tab, in the header at the top right, a plain teal text link "See past companies" with a chevron (no outline, no fill). Logger does not see it. (Do not put a card at the bottom of Repairs.)
- Screen `Past_Companies`: header "Companies we have used", sub "{N} companies · what you thought". List sorted by most recent job first. Each row (a card): a round face badge (face color by rating: Awful red tint, Not great amber tint, Okay grey, Good light teal, Great teal), company name, "{n} job(s) · last {date}", on the right the rating word ("Okay", "Good", "Great", or "Not rated") and "Show"/"Hide". Tap toggles that row open (one open at a time). Open row shows: "What you wrote" (the note, or "No note yet. You can rate them after their next visit."), "Worked on" (machines), "Contact" (email and phone). Footer note: "Your ratings show next to each company when you ask for quotes. Rate a visit from the freezer page after a repair."
- Data: a company is listed once the admin has had a completed job with it. Rating and note come from the post-visit review (5 faces Awful, Not great, Okay, Good, Great, optional note). A new review replaces the old one for that company. Job count and last date update when an invoice is attached. Contact details (email, phone) come from the company record (from the first email they replied from, phone from their reply or listing; may be empty).
- Demo seed: Arctic Service Co. Good "Fast and honest. Told us the fan motor price before starting." 2 jobs, last Oct 3, 2026, Walk-in freezer, service@arcticservice.example, (818) 555-0142. Coolpoint Service Okay "Good diagnosis, but the invoice came in higher than the quote." 2 jobs, last Nov 5, 2026, Ice machine and walk-in freezer, service@coolpoint.example, (626) 555-0119. Brightline Refrigeration Great "On time, tidy, and checked the whole unit for free." 1 job, last Mar 18, 2026, Prep refrigerator, dispatch@brightline.example, (818) 555-0177. After the demo repair is attached, the chosen company gets +1 job, last Dec 10, 2026, Walk-in freezer added to "Worked on". The same ratings show on Request service as "You rated: Good · note" and drive the ranking.
- The post-visit review card ("How was {Short}?") appears on Home only after the scheduled visit has happened and the invoice is attached (the repair is finished), once per repair, and has "Skip for now". It is optional. It must not be hidden just because the company already has an older rating.
- Table: `companies(id, org_id, name, email, phone)` and `company_reviews(id, org_id, company_id, repair_request_id, face smallint 0-4, note text, created_at)`; "current rating" is the latest review.

## 15.12 Parallel work (summary; the full map is in PROGRESS.md)
Milestones are not all strictly sequential. See "Parallel work map" in PROGRESS.md.
