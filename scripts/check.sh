#!/usr/bin/env bash
set -euo pipefail
npm ci --ignore-scripts --no-audit --no-fund
npm run ci
python3 -B -m unittest discover -s tests -p 'test_*.py' -v
for file in scripts/*.sh scripts/server/*.sh; do bash -n "$file"; done
