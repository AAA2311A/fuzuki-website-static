#!/usr/bin/env bash
set -euo pipefail
export PUBLIC_BUILD_ID="${FUZUKI_RELEASE_ID:-local}"
case "${1:-preview}" in
  production) export PUBLIC_PREVIEW=0 ;;
  preview) export PUBLIC_PREVIEW=1 ;;
  *) exit 64 ;;
esac
export NODE_OPTIONS="--max-old-space-size=6144"
npm ci --ignore-scripts --no-audit --no-fund
npm run lint
npm run typecheck
npm run validate
npm test
python3 -B -m unittest discover -s tests -p 'test_*.py' -v
for file in scripts/*.sh scripts/server/*.sh; do bash -n "$file"; done
if [[ "${2:-}" == checks-only ]]; then exit 0; fi
target=staging
if [[ "$PUBLIC_PREVIEW" == 0 ]]; then target=prod; fi
node scripts/snapshot.mjs "$RUNNER_TEMP/catalog.snapshot" "${CATALOG_VERSION:-active}" "$target" "$RUNNER_TEMP/catalog.pin"
npm run validate
npm run build
npm run smoke
