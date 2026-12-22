#!/usr/bin/env bash
# Both private previews, rebuilt and restarted after a container start (setup.sh):
# the accepted prototype reference (5190, from its tag) and the integrated release candidate (5191).
set -euo pipefail
cd "$(dirname "$0")/../.."
bash scripts/preview/reference.sh
bash scripts/preview/serve-rc.sh
