#!/usr/bin/env bash
# The owner-accepted prototype as a read-only visual reference on port 5190 (synthetic data):
# built from the tag xr-prototype-reference (pixel-identical to xr-prototype-accepted) in a
# detached worktree under .data, never from the product tree. Used for parity screenshots.
set -euo pipefail
cd "$(dirname "$0")/../.."
ref=.data/xr-reference
[ -d "$ref/.git" ] || [ -f "$ref/.git" ] || git worktree add --detach "$ref" xr-prototype-reference
ln -sfn "$(pwd)/node_modules" "$ref/node_modules"
bash "$ref/scripts/prototype/serve.sh"
