#!/usr/bin/env bash
# Compares what Client gets from API v2 (/api/v2/config/:map, read from
# App_Data) with what it gets from API v3 (/api/v3/public/maps/:map, read from
# a database seeded from the same App_Data).
#
# Usage: scripts/compare-client-config/run.sh <v2-worktree> [map] [app-data-dir]
#   <v2-worktree>  a checkout of develop, with npm ci run in apps/backend
#   map            map name, default map_1
#   app-data-dir   default apps/backend/App_Data of this checkout
#
# Uses (and drops first) the database COMPARE_DB, default hajk_compare, on the
# server in PG_CONNECTION_STRING of apps/backend/.env. Your own database is not
# touched. Ports 3003 (v2) and 3004 (v3) must be free.
# Output goes to OUT_DIR, default /tmp/hajk-compare.
set -euo pipefail

V2_DIR=$(cd "${1:?path to a develop checkout}" && pwd)
MAP=${2:-map_1}
HERE=$(cd "$(dirname "$0")" && pwd)
REPO=$(cd "$HERE/../.." && pwd)
APP_DATA=$(cd "${3:-$REPO/apps/backend/App_Data}" && pwd)
DB=${COMPARE_DB:-hajk_compare}
OUT=${OUT_DIR:-/tmp/hajk-compare}
PSQL=${PSQL:-$(command -v psql || echo /Applications/Postgres.app/Contents/Versions/latest/bin/psql)}
mkdir -p "$OUT"

BASE_URL=$(grep -E '^PG_CONNECTION_STRING=' "$REPO/apps/backend/.env" | cut -d= -f2- | tr -d '"')
SERVER_URL=${BASE_URL%%\?*}
SERVER_URL=${SERVER_URL%/*}
COMPARE_URL="$SERVER_URL/$DB?schema=public"

pids=()
cleanup() { for p in "${pids[@]:-}"; do kill "$p" 2>/dev/null || true; done; }
trap cleanup EXIT

echo "== Seeding $DB from $APP_DATA"
"$PSQL" "$SERVER_URL/postgres" -qc "DROP DATABASE IF EXISTS $DB" -c "CREATE DATABASE $DB"
cd "$REPO/apps/backend"
# Seed reads App_Data from the working directory, so point it at the chosen one.
SEED_DIR=$(mktemp -d)
ln -s "$APP_DATA" "$SEED_DIR/App_Data"
PG_CONNECTION_STRING="$COMPARE_URL" npx prisma db push >/dev/null
(cd "$SEED_DIR" && PG_CONNECTION_STRING="$COMPARE_URL" node --env-file="$REPO/apps/backend/.env" "$REPO/apps/backend/prisma/seed.js") >"$OUT/seed.log" 2>&1

echo "== Starting v3 on :3004 and v2 on :3003"
PG_CONNECTION_STRING="$COMPARE_URL" PORT=3004 npx tsx --env-file=.env server/index.ts >"$OUT/v3.log" 2>&1 &
pids+=($!)
rm -rf "$V2_DIR/apps/backend/App_Data"
cp -R "$APP_DATA" "$V2_DIR/apps/backend/App_Data"
[ -f "$V2_DIR/apps/backend/.env" ] || cp "$V2_DIR/apps/backend/.env.example" "$V2_DIR/apps/backend/.env"
(cd "$V2_DIR/apps/backend" && PORT=3003 node server/index.js >"$OUT/v2.log" 2>&1) &
pids+=($!)

for _ in $(seq 1 60); do
  curl -sf -o /dev/null "localhost:3003/api/v2/config/$MAP" &&
    curl -sf -o /dev/null "localhost:3004/api/v3/public/maps/$MAP" && break
  sleep 1
done
curl -sf "localhost:3003/api/v2/config/$MAP" >"$OUT/v2.json"
curl -sf "localhost:3004/api/v3/public/maps/$MAP" >"$OUT/v3.json"

# Layers the tools name but layersConfig lacks (remap.py would hide these).
python3 -I "$HERE/check-refs.py" "$OUT/v2.json" "$OUT/v3.json" || true
python3 -I "$HERE/remap.py" "$OUT/v2.json" "$OUT/v3.json" "$OUT/v3-remapped.json"
python3 -I "$HERE/compare.py" "$OUT/v2.json" "$OUT/v3-remapped.json" >"$OUT/diff.txt"
grep '^==' "$OUT/diff.txt"
echo "Full report: $OUT/diff.txt"
