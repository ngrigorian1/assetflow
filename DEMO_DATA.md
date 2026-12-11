# Demo data (seed)

`supabase/seed.sql` loads exactly this (`npm run seed`, which wipes everything first). "Today" is Thursday, Dec 10, 2026 (`EXPO_PUBLIC_DEMO_TODAY=2026-12-10`). It is kept small on purpose.

The database tests and the stubs still use the older, bigger data set from the design canvas: `supabase/tests/seed.sql`, described in `supabase/tests/DATA.md`.

## People and places
- Maple Grill. Sending address `maplegrill@<EMAIL_DOMAIN>`; the domain is read from `.env.secrets` when seeding (never written in the repository).
- `dana` (admin), `maria` (logger, Burbank, can add equipment), `james` (logger, Glendale). Password: `DEMO_PASSWORD`, default `assetflow-demo`.
- Burbank, 4120 W Olive Ave, Burbank, CA 91505. Glendale, 218 N Brand Blvd, Glendale, CA 91203.
- Unused access code for Burbank: `KQ7-4F2`.

## Equipment
| Machine | Location | State |
|---|---|---|
| Ice machine, Hoshizaki KM-515MAJ | Burbank | Healthy. One past repair, warranty items on file. **Reported live in the demo ("not making ice")** |
| Walk-in cooler, True TWT-48 | Burbank | Open repair, running warm, waiting for quotes. Two past repairs ($1,040); new one about $2,400 ("Repair or replace") |
| Stand mixer, Hobart HL200 | Burbank | Nothing open |
| Fryer, Pitco SG14 | Glendale | Booked: Brightline, tomorrow 9 to 11 am, $240. Service brief ready |
| Dishwasher, Hobart LXeR | Glendale | Fixed Dec 7 by Arctic ($275). Waiting to be reviewed |

## Companies
Only two: Arctic Service Co. (the usual) and Brightline Kitchen Repair. Their `.example` addresses can never receive email. Other companies appear only when the app searches the web.

## Home for Dana ("Needs you", 3)
1. Walk-in cooler is running warm
2. How was Arctic?
3. Your service brief is ready

Nothing is overdue.

## Demo mode replies
"DEMO: Simulate replies" gives each company waiting one of five written replies (`src/logic/demoReplies.ts`), $225 to $365, priced for an ice machine that won't make ice.

## The demo, step by step
1. Sign in as `maria`: Report a problem, Ice machine, "Other", "Not making any ice since this morning". Try a step or two, then request service.
2. Sign in as `dana`: open the ice machine repair, Get repair quotes, keep "Also look for companies near Burbank" on (a real web search, about 15 seconds).
3. On "Check the email" tap **DEMO: Simulate sending emails**. The "Send" button really emails the companies found online.
4. Tap **DEMO: Simulate replies**, compare prices, approve one, read the service brief.
5. Home also has the dishwasher review and the fryer's brief.
