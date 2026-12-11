#!/usr/bin/env bash
# Database commands. Reads SUPABASE_DB_URL from .env (never printed).
#   scripts/db.sh migrate   apply new files in supabase/migrations, in order
#   scripts/db.sh seed      wipe the app's data and load the demo data
#   scripts/db.sh test      run supabase/tests/*.sql (every test is rolled back)
set -euo pipefail
cd "$(dirname "$0")/.."

env_value() {
  [ -f .env ] || return 0
  { grep -E "^$1=" .env || true; } | head -1 | cut -d= -f2- |
    sed -e 's/[[:space:]]*$//' -e 's/^["'\'']//' -e 's/["'\'']$//'
}

DB_URL="${SUPABASE_DB_URL:-$(env_value SUPABASE_DB_URL)}"
if [ -z "$DB_URL" ]; then
  echo "Add SUPABASE_DB_URL to .env (Supabase > Connect > Session pooler)." >&2
  exit 1
fi
command -v psql >/dev/null || { echo "psql is not installed (brew install libpq)." >&2; exit 1; }
DEMO_PASSWORD="${DEMO_PASSWORD:-assetflow-demo}"

run() { PGOPTIONS='--client-min-messages=warning' psql "$DB_URL" -X -q -v ON_ERROR_STOP=1 "$@"; }

case "${1:-}" in
  migrate)
    run -c "set client_min_messages = warning;
            create schema if not exists app_private;
            create table if not exists app_private.migrations (
              name text primary key, applied_at timestamptz not null default now());"
    for file in supabase/migrations/*.sql; do
      name=$(basename "$file")
      done_already=$(run -tA -c "select 1 from app_private.migrations where name = '$name'")
      [ -n "$done_already" ] && continue
      echo "Applying $name"
      run --single-transaction -f "$file" -c "insert into app_private.migrations (name) values ('$name')"
    done
    echo "Database is up to date."
    ;;
  seed)
    # The sending domain stays out of the repository: it is read from .env.secrets.
    domain=""
    if [ -f .env.secrets ]; then
      domain=$({ grep -E '^EMAIL_DOMAIN=' .env.secrets || true; } | head -1 | cut -d= -f2- |
        tr -d "\"' ")
    fi
    run -v demo_password="$DEMO_PASSWORD" -v email_domain="${domain:-jobs.assetflow.example}" \
      -f supabase/seed.sql >/dev/null
    echo "Demo data loaded."
    ;;
  test)
    failed=0
    # Each file runs in one transaction: load fresh demo data, test, roll back.
    seed_body=$(mktemp)
    trap 'rm -f "$seed_body"' EXIT
    sed -e '/^begin;$/d' -e '/^commit;$/d' supabase/tests/seed.sql >"$seed_body"
    for file in supabase/tests/*.test.sql; do
      echo "== $(basename "$file")"
      if ! run -v demo_password="$DEMO_PASSWORD" -o /dev/null -c begin -f "$seed_body" \
        -f supabase/tests/helpers.sql -f "$file" -c rollback 2>&1 |
        sed -e 's/^psql:[^ ]* INFO:  //'; then failed=1; fi
    done
    [ "$failed" = 0 ] && echo "All database tests passed." || { echo "Database tests FAILED." >&2; exit 1; }
    ;;
  *)
    echo "Usage: scripts/db.sh migrate|seed|test" >&2
    exit 2
    ;;
esac
