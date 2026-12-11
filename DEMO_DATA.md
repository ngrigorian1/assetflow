# Demo data (seed)

This is the exact data the canvas prototype uses. `supabase/seed.sql` must produce it so the real app looks like the design. "Today" for the demo is Thursday, Dec 10, 2026 (use `EXPO_PUBLIC_DEMO_TODAY=2026-12-10`).

## Organization, people, locations
- Organization: Maple Grill. AssetFlow sending address: `maplegrill@jobs.assetflow.example` (placeholder domain, replaced in M13).
- Admin: Dana R., username `dana`. Loggers: Maria S. (`maria`, Burbank, can add equipment = yes), James T. (`james`, Glendale, can add equipment = no).
- Locations: Burbank (back kitchen), Glendale, Pasadena (no equipment, shows the empty state). Switcher blurbs in the prototype: Burbank "Walk-in freezer, fryers, ice machine", Glendale "Prep fridge, exhaust fan", Pasadena "No equipment yet". Compute these from data in the real app.
- Unused access code for Burbank: `KQ7-4F2`.
- Demo passwords (dev only, never in production): use any 8+ character value you document in the README, e.g. `assetflow-demo`.

## Equipment
| Name | Location | Model | Serial | Notes |
|---|---|---|---|---|
| Walk-in freezer | Burbank | WF-2200 | 40918-C | Bought Mar 14, 2024 for $1,300. Receipt and manual on file. Manufacturer warranty ended Jun 30, 2026. "Burbank, back kitchen" |
| KitchenAid 7-qt mixer | Burbank | 7QT-4410 | W31822094 | The mixer appears in the equipment list from the start ("Warranty to Mar 2028"); the Add equipment flow adds a second copy for the demo, or use a different machine name for the live demo. Bought Mar 14, 2025, Kitchen Supply Co., $529.00, type Food prep, warranty ends Mar 14, 2028 |
| Kitchen hood | Burbank | on file | on file | Category Other. Hood cleaning job is booked |
| Dish machine | Burbank | on file | on file | Category Dishwashing. Warranty to Jan 2028. Descale job |
| Water heater | Burbank | on file | on file | Category Dishwashing. Status "Service due Jan 6" |
| Kitchen exhaust fan | Glendale | on file | on file | Category Other. Status "Under contract" |
| Prep refrigerator | Glendale | on file | on file | One past repair, see below |
| Ice machine | Glendale | on file | on file | Has a service agreement with Coolpoint (2 visits a year, next Jan 14, 2027) |
| Fryer | Glendale | on file | on file | no repairs |

## Walk-in freezer repair history (total spent $1,140)
| Date | Issue | Company | Cost | Detail |
|---|---|---|---|---|
| Oct 3, 2026 | Door gasket replaced | Arctic Service Co. | $140 | parts $40, labor $100 |
| Jun 12, 2026 | Evaporator fan motor | Arctic Service Co. | $415 | parts $115, labor $300, parts warranty until Dec 20, 2026, invoice #4471 |
| Feb 20, 2026 | Diagnostic and thermostat | Coolpoint Service | $585 | |

Documents list for the freezer: Invoice door gasket (Oct 3, 2026, $140); Invoice fan motor (Jun 12, 2026, $415); Invoice diagnostic (Feb 20, 2026, $585); Purchase receipt (Mar 14, 2024, warranty details, $1,300); Equipment manual (added Mar 14, 2024).
Repair or replace: a new freezer costs about $2,400; half is $1,200; next repair about $400. Stored on the freezer (`replacement_cents`, `next_repair_cents`); no other machine has them.

## Other repair history (made-up demo details, approved 2026-12-10)
| Date | Equipment | Issue | Company | Cost | Detail |
|---|---|---|---|---|---|
| Nov 5, 2026 | Ice machine | Water inlet valve replaced | Coolpoint Service | $310 | visit $30, labor $220, parts $60. This is the invoice that is $70 over the $240 quote |
| Mar 18, 2026 | Prep refrigerator | Door seal replaced | Brightline Refrigeration | $165 | parts $45, labor $120 |

## Companies (providers)
Saved by Dana (shown first):
- Arctic Service Co. (`arctic`): "Your usual · 2 past jobs" (the count is computed from repair records), service@arcticservice.example. Usual.
- Brightline Refrigeration (`bright`): "Worked with you before", dispatch@brightline.example.
- Coolpoint Service (`cool`): "Worked with you before", service@coolpoint.example.
Found nearby (shown after, selected by default with the nearby toggle):
- ProChill Burbank (`prochill`): "4.7 rating · 3 mi away", hello@prochillburbank.example
- Valley Cold Systems (`valley`): "4.4 rating · 6 mi away", quotes@valleycold.example
- Metro Restaurant Repair (`metro`): "4.5 rating · 8 mi away", service@metrorepair.example

Simulated replies for the freezer request (used by "Simulate reply" and the demo; arrive in this order a few seconds apart):
| Company | Arrives after | Price | Fee line | Earliest visit | Terms | Reply text |
|---|---|---|---|---|---|---|
| Coolpoint Service | about 4s | $230 | "$230 flat, parts up to $100 included" (short: "$230 flat") | Sat, afternoon (short: "Sat afternoon") | Parts up to $100 included. 30-day labor guarantee. | "We can be there Saturday afternoon. $230 flat, with parts up to $100 included." |
| Brightline Refrigeration | about 8s | $180 | "$30 visit fee + $150 first hour" (short: "$30 visit + $150/hr") | Tomorrow, morning (short: "Tomorrow morning") | Parts extra. 90-day labor guarantee. | "We can send a technician tomorrow morning. $30 visit fee plus $150 for the first hour. Parts are extra." |
| ProChill Burbank | about 12s | $210 | "$60 call-out + $150 first hour" (short: "$60 + $150/hr") | Today, 4 to 6 pm | Same-day service. Parts extra. | "We have a technician free this afternoon, 4 to 6 pm. $60 call-out plus $150 for the first hour." |
Arctic, Valley and Metro never reply in the demo. (Dates are relative to the demo "today"; compute them from the demo date rather than hard-coding.)

Invoice demo for the ice machine (Coolpoint): quote $240 (visit fee $30, labor $150, parts $60) vs invoice $310 (visit fee $30, labor $220, parts $60): "$70 higher than the quote". Freezer invoice demo: Invoice_2231.pdf, #2231, Dec 10, 2026, visit fee, labor, door heater strip (parts), $35 over the estimate in the "ask about the difference" example (question text: "The invoice is $35 over the estimate. What is the door heater strip?").

## Open repairs at the start of the demo
1. Walk-in freezer, Burbank, "Running warm", reported by Maria S. today (2h ago notification), she completed 2 steps. Stage: Reported. Home card kicker "Burbank · Opened Monday".
2. Ice machine, Glendale, invoice $70 over the quote (alert on Home and Repairs).
Repair progress has four parts: Reported, Quotes, Booked, Fixed (the current part is amber, finished parts teal). Home card text by stage: "Walk-in freezer is running warm" (CTA "Get repair quotes"), then "N prices are in. The lowest is $X." (CTA "Compare prices" / "See who replied"), then "{Company} is booked for {when}" with "Estimate $X. We flag the invoice if it comes in higher." (CTA "See booking details" / "Review the invoice"), then "Walk-in freezer is fixed" (CTA "See the repair").

## Upkeep tasks (seed)
Columns: id, task, equipment, location, frequency, who, technician?, next due, notes.
| id | Task | Equipment | Location | Frequency | Who | Pro | Next due | Notes |
|---|---|---|---|---|---|---|---|---|
| coils | Clean condenser coils | Walk-in freezer | Burbank | Every 3 months | Maria S. | no | Dec 11, 2026 | |
| gasket | Check door gasket | Walk-in freezer | Burbank | Monthly | Maria S. | no | Dec 8, 2026 | overdue, "2 days late" |
| defrost | Defrost and clean interior | Walk-in freezer | Burbank | Every 6 months | technician | yes | Jan 15, 2027 | prototype lists Arctic as the usual |
| gas | Gas line safety check | Fryer | Glendale | Yearly | technician | yes | Dec 13, 2026 | flagged, within 3 days, shows the amber card |
| ice | Replace ice machine filter | Ice machine | Glendale | Every 6 months | James T. (location manager) | no | Dec 18, 2026 | |
| icesvc | Ice machine service visit | Ice machine | Glendale | Every 6 months | technician | yes | Jan 14, 2027 | covered by the Coolpoint agreement, never flagged |
| hood | Hood cleaning visit | Kitchen hood | Burbank | Every 3 months | technician | yes | Dec 29, 2026 | already booked |
| descale | Dish machine descale | Dish machine | Burbank | Every 3 months | Maria S. | no | Jan 6, 2027 | |
Mixer tasks created by the Add equipment demo: Clean the attachment hub (Monthly, Maria S., first due Jan 9, 2027) and Check the gear grease (Yearly, technician, first due Dec 10, 2027). Default first-due dates by frequency when a job is created on demo day: Weekly Dec 17, Every 2 weeks Dec 24, Monthly Jan 9, Every 3 months Mar 10, Every 6 months Jun 10, Yearly Dec 10, 2027. (In the real app compute `first_due` from the real date plus the frequency.)
Date display rule: within 14 days show the weekday ("Sun, Dec 13"), otherwise "Jan 14" and add the year only when it is not the current year ("Jan 14, 2027").

## Notifications (seed)
- admin, Burbank: "Maria S. reported a problem / Walk-in freezer is running warm" (2h ago, unread, opens Home)
- admin, Burbank: "Maintenance due Friday / Clean condenser coils · Burbank" (Yesterday, read, opens Schedule)
- logger, Burbank: "Clean condenser coils on Friday / Walk-in freezer · Burbank" (Yesterday, unread, opens Schedule)

## Things to try (item text used in the prototype)
First item by machine kind: cold (freezer, refrigerator): "Check the door is fully closed" / "A door left ajar lets warm air in."; ice machine: "Check the water supply valve is open" / "No water means no ice."; fryer: "Check the power switch and breaker" / "A tripped breaker is the most common cause."; mixer: "Check the bowl and attachment are locked in" / "The safety guard stops it if they are not seated."
Then three by symptom (title / sub):
- Running warm: "Clear anything blocking the vents" / "Leave a few inches of space around the unit."; "Wait 30 minutes, then read the display" / "Note the temperature before you decide."; "Note when it started" / "Tell us if it followed a delivery or a power cut."
- Won't turn on: "Make sure it is plugged in and switched on" / "Look for a loose plug or a switched-off outlet."; "Check the breaker for this machine" / "Reset it once at most."; "Note any lights or sounds" / "Even a click helps."
- Leaking: "Look for where the water collects" / "Floor, drain line or door edge."; "Check the drain is not blocked" / "Clear visible debris only."; "Note how much and how often" / "A drip an hour is different from a puddle."
- Odd noise: "Check nothing is touching the machine" / "A loose tray or pan can rattle."; "Listen for when it happens" / "At start-up, all the time, or in cycles."; "Describe the sound" / "Buzzing, grinding, clicking or squealing."
- Error on display: "Write down the exact error code" / "Read it as shown on the display."; "Turn it off for one minute, then on" / "This clears many temporary errors."; "Check the manual for that code" / "We attach it to the request."
- Something else: "Note when you first noticed it" / "And what changed that day."; "Check it is plugged in and switched on" / "The simplest causes first."; "Write down anything unusual" / "Smells, sounds, lights or leaks."
In the real app these come from the `proposeThingsToTry` integration, with these as the stub and the fallback.

## Equipment list statuses and categories (shown in the list)
Refrigeration and ice: Walk-in freezer (Burbank) "Repair open" amber; Prep refrigerator (Glendale) "Warranty to Aug 2027"; Ice machine (Glendale) "Filter due Dec 18".
Cooking: Fryer (Glendale) "Warranty ended". Dishwashing: Dish machine (Burbank) "Warranty to Jan 2028"; Water heater (Burbank) "Service due Jan 6". Food prep: KitchenAid 7-qt mixer (Burbank) "Warranty to Mar 2028". Other: Kitchen exhaust fan (Glendale) "Under contract".

## Important: the freezer starts with exactly 3 repairs ($1,140). "Door heater strip and defrost" (Dec 10, 2026, estimate + $35) is created only when the demo invoice is attached (SPEC 15.7). Verdict at the start is "close" ($1,140 is at least $1,000 and under $1,200); after the invoice it becomes "replace".

## Access codes
KQ7-4F2 Burbank, MR3-9TD Glendale, then PL5-2HX, VB8-6NC, TD4-7JR, HW2-5KM for the next codes created. Codes work 7 days, single use.

## Simulated replies (demo only)
Replies arrive 4s, 8s, 12s after sending: Coolpoint first, Brightline second (cheapest), ProChill third (soonest). See SPEC 16.1 for the date fix; use today (Dec 10, 2026) relative dates.

## Location addresses (sample, stored on `locations.address`; the short name is `locations.name`)
Burbank: 4120 W Olive Ave, Burbank, CA 91505. Glendale: 218 N Brand Blvd, Glendale, CA 91203. Pasadena: 96 E Colorado Blvd, Pasadena, CA 91105. A new location in the demo: short name "Pasadena In-N-Out" style names are fine; address is required.

## Past reviews and companies (SPEC 15.11)
Arctic Service Co.: Good, "Fast and honest. Told us the fan motor price before starting."; 2 jobs, last Oct 3, 2026; Walk-in freezer; service@arcticservice.example; (818) 555-0142.
Coolpoint Service: Okay, "Good diagnosis, but the invoice came in higher than the quote."; 2 jobs, last Nov 5, 2026; Ice machine, walk-in freezer; service@coolpoint.example; (626) 555-0119.
Brightline Refrigeration: Great, "On time, tidy, and checked the whole unit for free."; 1 job, last Mar 18, 2026; Prep refrigerator; dispatch@brightline.example; (818) 555-0177.
ProChill Burbank (found nearby, no history): hello@prochillburbank.example, (818) 555-0163.

## Coverage items for the freezer (SPEC 5.4)
check "Replacement fan motor (parts)", ends Dec 20, 2026; cross "Labor on that repair", "Not covered. The invoice lists no labor guarantee."; cross "Manufacturer warranty", ended Jun 30, 2026.
