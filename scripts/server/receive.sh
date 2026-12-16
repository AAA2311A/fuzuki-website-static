#!/usr/bin/env bash
set -euo pipefail
umask 027
if [[ $# != 1 || ( "$1" != staging && "$1" != prod ) ]]; then exit 64; fi
# Only a forced command in authorized_keys selects the environment.
if [[ "$1" == staging ]]; then
  exec /usr/bin/python3 -IB "$(dirname "$0")/staging.py"
fi
exec /usr/bin/python3 -IB "$(dirname "$0")/release.py" receive "$1"
