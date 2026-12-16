#!/usr/bin/env bash
set -euo pipefail
export PUBLIC_BUILD_ID="${FUZUKI_RELEASE_ID:-local}"
export PUBLIC_PREVIEW=1
export NODE_OPTIONS="--max-old-space-size=6144"
npm ci --ignore-scripts --no-audit --no-fund
npm run ci
python3 -B -m unittest discover -s tests -p 'test_*.py' -v
for file in scripts/*.sh scripts/server/*.sh; do bash -n "$file"; done
