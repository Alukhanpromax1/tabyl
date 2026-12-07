#!/usr/bin/env bash
# Run a SQL file (or stdin) on the live Supabase project via the Management API.
#   scripts/sb-sql.sh supabase/schema.sql
#   echo "select public.reset_demo();" | scripts/sb-sql.sh
# Needs SUPABASE_ACCESS_TOKEN in the shell (or an HTTPS proxy that injects it). Never commit it.
set -euo pipefail
REF="${SUPABASE_REF:-jsfwycvnwoysvaroxyzt}"
SQL="$(cat "${1:-/dev/stdin}")"
AUTH=()
[ -n "${SUPABASE_ACCESS_TOKEN:-}" ] && AUTH=(-H "Authorization: Bearer $SUPABASE_ACCESS_TOKEN")
python3 -c 'import json,sys; print(json.dumps({"query": sys.stdin.read()}))' <<<"$SQL" |
  curl -sS -X POST "https://api.supabase.com/v1/projects/$REF/database/query" "${AUTH[@]}" \
    -H 'content-type: application/json' --data @-
echo
