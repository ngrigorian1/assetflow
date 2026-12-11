#!/usr/bin/env bash
# Uploads the server functions to your Supabase project.
# Run `npx supabase login` once first.
set -euo pipefail
cd "$(dirname "$0")/.."

ref=$({ grep -E '^EXPO_PUBLIC_SUPABASE_URL=' .env || true; } |
  sed -nE 's|.*https://([a-z0-9]+)\.supabase\.co.*|\1|p')
[ -n "$ref" ] || { echo "Add EXPO_PUBLIC_SUPABASE_URL to .env first." >&2; exit 1; }

# --no-verify-jwt: join is for people without an account yet, and the others let the
# database decide what the caller may do.
for name in join ingest-email read-photo send-email; do
  npx --yes supabase@3 functions deploy "$name" --project-ref "$ref" --no-verify-jwt --use-api
done
