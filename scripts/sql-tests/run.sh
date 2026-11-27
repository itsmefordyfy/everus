#!/usr/bin/env bash
# Tests every file in supabase/migrations (in name order) on a throwaway local Postgres (Homebrew's): Supabase
# stand-ins (stubs.sql), each migration applied and its own verification query (the "-- Check (run after)"
# block at its end) run right after it, then all of them applied a second time (they must be safe to re-run,
# and the second run must change nothing), a check that nothing outside everus_* changed, then every
# scripts/sql-tests/*.test.sql (linking, RLS, sync, the server-enforced reveals, unlink, answered gates).
# Never touches a real Supabase project and reads no keys.
# Usage: npm run test:sql
set -euo pipefail

ROOT="$(cd "$(dirname "$0")/../.." && pwd)"
HERE="$ROOT/scripts/sql-tests"
# EVERUS_MIGRATION lets a check run against an edited copy of the first migration (e.g. to prove a test fails
# without a rule); the later migrations are always the files in supabase/migrations.
BASE="$ROOT/supabase/migrations/20261122100000_everus.sql"
MIGRATIONS=()
for file in "$ROOT"/supabase/migrations/*.sql; do
  if [ "$file" = "$BASE" ] && [ -n "${EVERUS_MIGRATION:-}" ]; then MIGRATIONS+=("$EVERUS_MIGRATION"); else MIGRATIONS+=("$file"); fi
done
export PATH="/opt/homebrew/bin:/opt/homebrew/opt/postgresql@14/bin:$PATH"
WORK="$(mktemp -d)"
PORT=54341
psql_on() { env PGOPTIONS=-cclient_min_messages=warning psql -X -q -h "${WORK:?}" -p $PORT -U postgres -d "$1" -v ON_ERROR_STOP=1 "${@:2}"; }

cleanup() {
  pg_ctl -D "${WORK:?}/data" -m immediate stop >/dev/null 2>&1 || true
  rm -rf "${WORK:?}"
}
trap cleanup EXIT

for tool in initdb pg_ctl psql createdb; do
  command -v "$tool" >/dev/null || { echo "SKIP: $tool not found (install Postgres, e.g. brew install postgresql@14)"; exit 2; }
done

initdb -D "$WORK/data" -U postgres --auth=trust >/dev/null
pg_ctl -D "$WORK/data" -o "-p $PORT -k $WORK -c listen_addresses='' -c timezone=UTC" -l "$WORK/log" -w start >/dev/null

PASSED=0

# Every object that isn't EverUs', before and after: the migration must not change any of them.
OTHERS="select string_agg(line, E'\n' order by line) from (
  select 'table ' || n.nspname || '.' || c.relname || ' ' || c.relrowsecurity || ' ' || coalesce(array_to_string(c.relacl, ','), '') as line
  from pg_class c join pg_namespace n on n.oid = c.relnamespace
  where n.nspname in ('public', 'auth', 'storage', 'extensions') and c.relkind in ('r', 'v', 'i') and c.relname not like 'everus\_%'
  union all select 'function ' || n.nspname || '.' || p.proname || '(' || pg_get_function_identity_arguments(p.oid) || ') ' || md5(p.prosrc) || ' ' || coalesce(array_to_string(p.proacl, ','), '')
  from pg_proc p join pg_namespace n on n.oid = p.pronamespace where n.nspname in ('public', 'auth', 'storage') and p.proname not like 'everus\_%'
  union all select 'policy ' || schemaname || '.' || tablename || ' ' || policyname from pg_policies where policyname not like 'everus:%'
  union all select 'bucket ' || id || ' ' || public from storage.buckets where id <> 'everus-media'
) lines"

# Everything the migration made, in a stable text form: the second run must leave it identical.
OURS="select string_agg(line, E'\n' order by line) from (
  select 'table ' || c.relname || ' ' || c.relrowsecurity || ' ' || coalesce(array_to_string(c.relacl, ','), '') as line
  from pg_class c where c.relnamespace = 'public'::regnamespace and c.relname like 'everus\_%'
  union all select 'column ' || attrelid::regclass || '.' || attname || ' ' || format_type(atttypid, atttypmod) || ' ' || attnotnull
  from pg_attribute where attrelid::regclass::text like 'everus\_%' and attnum > 0 and not attisdropped
  union all select 'constraint ' || conrelid::regclass || ' ' || pg_get_constraintdef(oid) from pg_constraint where conrelid::regclass::text like 'everus\_%'
  union all select 'index ' || indexdef from pg_indexes where schemaname = 'public' and tablename like 'everus\_%'
  union all select 'function ' || p.proname || '(' || pg_get_function_identity_arguments(p.oid) || ') ' || md5(p.prosrc) || ' ' || coalesce(array_to_string(p.proacl, ','), '')
  from pg_proc p where p.pronamespace = 'public'::regnamespace and p.proname like 'everus\_%'
  union all select 'policy ' || tablename || ' ' || policyname || ' ' || coalesce(qual, '') || ' ' || coalesce(with_check, '') from pg_policies where policyname like 'everus:%'
  union all select 'bucket ' || id || ' ' || public || ' ' || file_size_limit from storage.buckets where id = 'everus-media'
) lines"

createdb -h "$WORK" -p $PORT -U postgres check
psql_on check -f "$HERE/stubs.sql"
before="$(psql_on check -At -c "$OTHERS")"
for file in "${MIGRATIONS[@]}"; do
  psql_on check -f "$file"
  # The verification query printed at the end of the migration: pulled out of the file so the two can't drift.
  CHECK="$(sed -n '/^-- Check (run after)/,$p' "$file" | sed -e '1d' -e 's/^--   //' -e 's/;$//')"
  [ -n "$CHECK" ] || continue
  CHECKS="$(psql_on check -At -F '|' -c "$CHECK")"
  while IFS='|' read -r what pass; do
    [ "$pass" = "t" ] || { echo "FAIL: verification query of $(basename "$file"): $what"; exit 1; }
    echo "ok: verification query: $what"; PASSED=$((PASSED + 1))
  done <<< "$CHECKS"
done
first="$(psql_on check -At -c "$OURS")"
for file in "${MIGRATIONS[@]}"; do psql_on check -f "$file"; done
second="$(psql_on check -At -c "$OURS")"
after="$(psql_on check -At -c "$OTHERS")"
echo "Migrations applied twice: $(for file in "${MIGRATIONS[@]}"; do basename "$file"; done | paste -sd ' ' -)."
[ "$first" = "$second" ] || { echo "FAIL: running the migrations a second time changed something:"; diff <(echo "$first") <(echo "$second") || true; exit 1; }
echo "ok: a second run changes nothing"; PASSED=$((PASSED + 1))
if [ "$before" != "$after" ]; then
  echo "FAIL: objects outside everus_* changed:"
  diff <(echo "$before") <(echo "$after") || true
  exit 1
fi
echo "ok: nothing outside everus_* changed (other apps' tables, functions, policies, buckets)"; PASSED=$((PASSED + 1))

# The tests, each file on its own fresh database with the migrations applied once.
n=0
for test in "$HERE"/*.test.sql; do
  n=$((n + 1))
  createdb -h "$WORK" -p $PORT -U postgres "everus$n"
  sed '/^create role /d' "$HERE/stubs.sql" | psql_on "everus$n"
  for file in "${MIGRATIONS[@]}"; do psql_on "everus$n" -f "$file"; done
  OUT="$WORK/test$n.out"
  status=0
  echo "$(basename "$test"):"
  psql_on "everus$n" -t -f "$test" >"$OUT" 2>&1 || status=$?
  sed -e "s/^psql:[^ ]* WARNING:  /  /" -e "s/^psql:[^ ]* ERROR:  /  ERROR: /" "$OUT" | grep -E "ok:|FAIL|ERROR|DETAIL|CONTEXT" || true
  TESTS="$(grep -c "WARNING:  ok:" "$OUT" || true)"
  PASSED=$((PASSED + TESTS))
  if [ "$status" != 0 ] || grep -q "FAIL" "$OUT"; then
    echo
    echo "FAILED in $(basename "$test") after $PASSED passing checks."
    exit 1
  fi
done
echo
echo "All $PASSED checks passed."
