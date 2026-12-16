#!/usr/bin/env bash
set -euo pipefail
if [[ $# != 4 ]]; then
  echo 'usage: deploy-website.sh <staging|prod> <release-id> <tar.gz> <health-url>' >&2
  exit 64
fi
exec /usr/bin/python3 -IB "$(dirname "$0")/release.py" deploy "$@"
