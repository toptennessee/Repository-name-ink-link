#!/usr/bin/env bash
set -euo pipefail
psql -v ON_ERROR_STOP=1 -f supabase/tests/bootstrap.sql
psql -v ON_ERROR_STOP=1 -f supabase/migrations/20261228_studio.sql
psql -v ON_ERROR_STOP=1 -f supabase/migrations/20261230_cycle03.sql
psql -v ON_ERROR_STOP=1 -f supabase/migrations/20261230_cycle04.sql
psql -v ON_ERROR_STOP=1 -f supabase/tests/seed.sql
p1=$(mktemp);p2=$(mktemp)
set +e
psql -v ON_ERROR_STOP=1 -c "set role anon; select studio_submit('00000000-0000-4000-8000-000000000001','00000000-0000-4000-8000-000000000011','00000000-0000-4000-8000-000000000031','{\"message\":\"Concurrent one\"}','race-one','[]');" >"$p1" 2>&1 & a=$!
psql -v ON_ERROR_STOP=1 -c "set role anon; select studio_submit('00000000-0000-4000-8000-000000000001','00000000-0000-4000-8000-000000000011','00000000-0000-4000-8000-000000000032','{\"message\":\"Concurrent two\"}','race-two','[]');" >"$p2" 2>&1 & b=$!
wait "$a"; x=$?;wait "$b";y=$?
set -e
cat "$p1" "$p2"
test "$(( (x==0) + (y==0) ))" -eq 1
grep -q 'Flash is no longer available' "$p1" "$p2"
psql -v ON_ERROR_STOP=1 -f supabase/tests/assertions.sql
echo 'PostgreSQL: atomic exclusive race, repeatable, idempotency, RLS, decision and expiry passed'
psql -v ON_ERROR_STOP=1 -f supabase/tests/cycle03.sql
psql -v ON_ERROR_STOP=1 -f supabase/tests/cycle04.sql
psql -v ON_ERROR_STOP=1 -f supabase/migrations/20261230_cycle05.sql
psql -v ON_ERROR_STOP=1 -f supabase/tests/cycle05.sql
psql -v ON_ERROR_STOP=1 -f supabase/migrations/20261230_cycle05_push.sql
psql -v ON_ERROR_STOP=1 -f supabase/migrations/20261230_cycle05_push_late_optin.sql
psql -v ON_ERROR_STOP=1 -f supabase/tests/cycle05_push.sql
psql -v ON_ERROR_STOP=1 -f supabase/migrations/20261230_recalibrate_profile_privacy.sql
psql -v ON_ERROR_STOP=1 -f supabase/tests/recalibration.sql
