#!/usr/bin/env bash
set -euo pipefail
umask 077
: "${RUNNER_TEMP:?}" "${SSH_HOST:?}" "${SSH_KNOWN_HOSTS:?}" "${SSH_PRIVATE_KEY:?}"
if [[ "$GITHUB_REPOSITORY" != AAA2311A/fuzuki-website-static || ! "$SSH_HOST" =~ ^[A-Za-z0-9.-]+$ ]]; then
  echo "Unexpected repository or SSH target" >&2
  exit 64
fi
work="$(mktemp -d "$RUNNER_TEMP/website.XXXXXXXX")"
trap 'rm -f -- "$work/id" "$work/hosts" "$work/site.tgz"; rmdir "$work"' EXIT
printf '%s\n' "$SSH_KNOWN_HOSTS" > "$work/hosts"
printf '%s\n' "$SSH_PRIVATE_KEY" > "$work/id"
unset SSH_PRIVATE_KEY SSH_KNOWN_HOSTS
ssh_args=(-F /dev/null -T -p 22 -i "$work/id" -o BatchMode=yes -o ConnectTimeout=10
  -o StrictHostKeyChecking=yes -o "UserKnownHostsFile=$work/hosts" -o GlobalKnownHostsFile=/dev/null
  -o IdentitiesOnly=yes -o IdentityAgent=none -o UpdateHostKeys=no -o ClearAllForwardings=yes
  -o ForwardAgent=no -o ForwardX11=no -o ServerAliveInterval=10 -o ServerAliveCountMax=2)
start=$SECONDS
case "$OPERATION" in
  rollback)
    [[ "$GITHUB_REF" == refs/heads/main && "$GITHUB_EVENT_NAME" == workflow_dispatch ]]
    [[ "$TARGET" == previous || "$TARGET" =~ ^[0-9]{8}-[0-9]{6}-[0-9a-f]{12}$ ]]
    receipt="$(ssh "${ssh_args[@]}" "fuzuki-deploy@$SSH_HOST" "rollback $TARGET" </dev/null)"
    ;;
  deploy|drill-fail)
    [[ "$GITHUB_REF" == refs/heads/main || "$GITHUB_REF" == refs/heads/staging ]]
    if [[ "$OPERATION" == drill-fail ]]; then
      [[ "$GITHUB_REF" == refs/heads/main && "$GITHUB_EVENT_NAME" == workflow_dispatch ]]
    fi
    [[ "$FUZUKI_RELEASE_ID" =~ ^[0-9]{8}-[0-9]{6}-[0-9a-f]{12}$ ]]
    head_sha="$(curl --fail --silent --show-error --max-time 15 \
      -H "Authorization: Bearer $SOURCE_TOKEN" \
      "https://api.github.com/repos/$GITHUB_REPOSITORY/git/ref/heads/$GITHUB_REF_NAME" | jq -er .object.sha)"
    unset SOURCE_TOKEN
    if [[ "$head_sha" != "$GITHUB_SHA" ]]; then echo 'Stale deployment blocked' >&2; exit 1; fi
    if [[ "$GITHUB_REF" == refs/heads/staging ]]; then
      (cd dist && find . -type f ! -name .gitkeep -printf '%P\0' | LC_ALL=C sort -z |
        tar --null --no-recursion -T - -cf - | gzip -2 > "$work/site.tgz")
    else
      tar -czf "$work/site.tgz" -C dist index.html robots.txt
    fi
    digest="$(sha256sum "$work/site.tgz" | cut -d' ' -f1)"
    receipt="$(ssh "${ssh_args[@]}" "fuzuki-deploy@$SSH_HOST" \
      "$OPERATION $FUZUKI_RELEASE_ID $digest" < "$work/site.tgz")" || {
      printf '%s\n' "$receipt" >&2
      exit 1
    }
    ;;
  *) exit 64 ;;
esac
expected_env=prod
if [[ "$GITHUB_REF" == refs/heads/staging ]]; then expected_env=staging; fi
jq -e --arg env "$expected_env" --arg id "${FUZUKI_RELEASE_ID:-}" \
  '.status == "ok" and .environment == $env and ($id == "" or .current == $id)' <<< "$receipt" >/dev/null
printf 'Result: %s\nElapsed seconds: %s\n' "$receipt" "$((SECONDS-start))" | tee -a "$GITHUB_STEP_SUMMARY"
if [[ "$OPERATION" == rollback && $((SECONDS-start)) -ge 60 ]]; then exit 1; fi
