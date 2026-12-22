#!/usr/bin/env bash
# Both private previews, rebuilt and restarted after a container start (setup.sh):
# the accepted prototype on synthetic data (5190) and the integrated release candidate (5191).
set -euo pipefail
cd "$(dirname "$0")/../.."
bash scripts/prototype/serve.sh
bash scripts/preview/serve-rc.sh
