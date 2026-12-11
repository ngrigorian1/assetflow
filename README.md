# assetflow
CS175 Project

## Setup
1. `npm install`
2. `cp .env.example .env` and fill in your Supabase values.
3. `npm run db:migrate` creates the tables (safe to run again).
4. `npm run seed` loads the demo data.
5. `npx supabase login` (once), then `npm run deploy:functions` uploads the server functions.
6. `npm run ios` opens the app in the simulator.

## Commands
| Command | What it does |
|---|---|
| `npm run check` | Typecheck, lint, unit tests |
| `npm run test:db` | Database security tests (changes nothing) |
| `npm run db:migrate` | Applies new files in `supabase/migrations/` |
| `npm run seed` | **Wipes the app's data** and reloads the demo data |
| `npm run deploy:functions` | Uploads the server functions in `supabase/functions/` |
| `npm run check:signin` | Signs in as each demo user to confirm the database works |

## Demo accounts (development only)
| Username | Who | Password |
|---|---|---|
| `dana` | Manager, all locations | `assetflow-demo` |
| `maria` | Staff, Burbank | `assetflow-demo` |
| `james` | Staff, Glendale | `assetflow-demo` |

Unused join code for Burbank: `KQ7-4F2`.

To use a different password, run `DEMO_PASSWORD=yourpassword npm run seed`.
