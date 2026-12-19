#!/usr/bin/env bash
# The document engine (owner decision 2026-12-19): pinned Docling with CPU-only torch in its own
# venv at $1. Idempotent; the models download once on the first conversion, then run offline.
set -euo pipefail
venv="$1"
here="$(cd "$(dirname "$0")" && pwd)"
[ -x "$venv/bin/python" ] && "$venv/bin/python" -c 'import docling' 2>/dev/null && exit 0
python3 -m venv "$venv"
# CPU-only wheels from the PyTorch index; everything else (and its build tools) from PyPI.
"$venv/bin/pip" install --no-cache-dir -q --extra-index-url https://download.pytorch.org/whl/cpu \
  torch==2.16.0+cpu torchvision==0.29.2+cpu
"$venv/bin/pip" install --no-cache-dir -q -r "$here/requirements.txt"
