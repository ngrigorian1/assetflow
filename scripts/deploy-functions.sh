#!/usr/bin/env bash
# Uploads the server functions to your Supabase project.
# Run `npx supabase login` once first.
set -euo pipefail
cd "$(dirname "$0")/.."

ref=$({ grep -E '^EXPO_PUBLIC_SUPABASE_URL=' .env || true; } |
  sed -nE 's|.*https://([a-z0-9]+)\.supabase\.co.*|\1|p')
[ -n "$ref" ] || { echo "Add EXPO_PUBLIC_SUPABASE_URL to .env first." >&2; exit 1; }

npx --yes supabase@latest functions deploy join --project-ref "$ref" --no-verify-jwt --use-api
