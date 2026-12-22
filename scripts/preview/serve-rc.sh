#!/usr/bin/env bash
# The integrated release candidate's private preview (BE-15 opt-in), on port 5191: the real API
# and the built web app, on an isolated database (qbank_xr_rc) and data folder. AI is pointed at
# an address with no AI host, so no provider is reachable and nothing is sent anywhere.
# The database URL is the development one from .env.local with the database name swapped; it
# is never printed. The isolated database is created once, by the same owner, if it is missing.
set -euo pipefail
cd "$(dirname "$0")/../.."
dev_url="$(grep -m1 '^DATABASE_URL=' .env.local | cut -d= -f2-)"
export DATABASE_URL="${dev_url%/*}/qbank_xr_rc"
psql "$dev_url" -tAc "select 1 from pg_database where datname='qbank_xr_rc'" | grep -q 1 \
  || psql "$dev_url" -c 'create database qbank_xr_rc'
npm run migrate
npm run build
systemctl stop qbank-xr-rc-5191 2>/dev/null || true
systemctl reset-failed qbank-xr-rc-5191 2>/dev/null || true
systemd-run --unit=qbank-xr-rc-5191 --collect --service-type=exec \
  --working-directory="$(pwd)" --property=Restart=on-failure --property=RestartSec=2s \
  --setenv=DATABASE_URL --setenv=PATH \
  --setenv=QBANK_MODE=accounts --setenv=QBANK_API_HOST=0.0.0.0 --setenv=QBANK_API_PORT=5191 \
  --setenv=QBANK_DATA_DIR=.data/xr-rc --setenv=QBANK_WEB_DIR=dist/web \
  --setenv=QBANK_ALLOWED_ORIGINS=https://test--5191.dev.remote.e-m.sa,http://127.0.0.1:5191 \
  --setenv=QBANK_COOKIE_SECURE=false --setenv=QBANK_NEW_EXPERIENCE=opt_in \
  --setenv=QBANK_DEV_OUTBOX=true --setenv=QBANK_AI_HOSTS=single \
  --setenv=QBANK_AI_HOST_URL=http://127.0.0.1:9 \
  /usr/bin/env node --env-file-if-exists=.env.local dist/src/server/main.js
