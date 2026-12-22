#!/usr/bin/env bash
# Builds the experience prototype (synthetic data only) and (re)starts its private preview
# on port 5190 as a transient systemd unit. It never talks to the QBank server.
set -euo pipefail
cd "$(dirname "$0")/../.."
python3 scripts/prototype/make_media.py .data/xr-prototype-media
npx vite build --config vite.prototype.config.ts
systemctl stop qbank-xr-proto-5190 2>/dev/null || true
systemctl reset-failed qbank-xr-proto-5190 2>/dev/null || true
systemd-run --unit=qbank-xr-proto-5190 --collect --service-type=exec \
  --working-directory="$(pwd)" --property=Restart=on-failure \
  /usr/bin/env PATH="$PATH" npx vite preview --config vite.prototype.config.ts
