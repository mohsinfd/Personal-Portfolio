#!/bin/sh
set -eu

if [ "$#" -ne 2 ]; then
  echo "Usage: tools/bootstrap/accept-linux.sh <source-repository> <absolute-evidence-output>" >&2
  exit 2
fi

source_repository=$1
evidence_output=$2
workspace=$(mktemp -d /var/tmp/nyaya-fnd002-accept.XXXXXXXX)
host_home=$(mktemp -d /var/tmp/nyaya-fnd002-home.XXXXXXXX)
sanitized_path=/usr/bin:/bin

git clone --quiet --branch fnd/FND-002-toolchain-bom --single-branch "$source_repository" "$workspace"
tested_commit=$(git -C "$workspace" rev-parse HEAD)
if [ -n "$(git -C "$workspace" status --short)" ]; then
  echo "Acceptance clone is not clean." >&2
  exit 1
fi
if [ -e "$workspace/.tools" ] || [ -e "$workspace/.cache" ]; then
  echo "Acceptance clone did not start with empty tool/cache directories." >&2
  exit 1
fi

for program in node npm pnpm corepack java javac gradle terraform; do
  if env -i PATH="$sanitized_path" HOME="$host_home" /usr/bin/which "$program" >/dev/null 2>&1; then
    echo "Undeclared host tool available on sanitized PATH: $program" >&2
    exit 1
  fi
done
mkdir -p "$workspace/.cache/acceptance"

start=$(date +%s%3N)
env -i PATH="$sanitized_path" HOME="$host_home" LANG=C.UTF-8 \
  "$workspace/tools/bootstrap/bootstrap.sh" >"$workspace/.cache/acceptance/cold.log" 2>&1
cold_ms=$(($(date +%s%3N) - start))

set +e
unshare -Urn -- env -i PATH="$sanitized_path" HOME="$host_home" LANG=C.UTF-8 \
  curl --silent --show-error --fail --max-time 5 https://nodejs.org/ \
  >"$workspace/.cache/acceptance/network-probe.log" 2>&1
probe_exit=$?
set -e
if [ "$probe_exit" -eq 0 ]; then
  echo "Isolated external-network probe unexpectedly succeeded." >&2
  exit 1
fi

start=$(date +%s%3N)
unshare -Urn -- env -i PATH="$sanitized_path" HOME="$host_home" LANG=C.UTF-8 \
  "$workspace/tools/bootstrap/bootstrap.sh" --offline >"$workspace/.cache/acceptance/offline.log" 2>&1
offline_ms=$(($(date +%s%3N) - start))

start=$(date +%s%3N)
unshare -Urn -- env -i PATH="$sanitized_path" HOME="$host_home" LANG=C.UTF-8 \
  "$workspace/tools/bootstrap/bootstrap.sh" --offline >"$workspace/.cache/acceptance/idempotent.log" 2>&1
idempotent_ms=$(($(date +%s%3N) - start))

if [ -n "$(git -C "$workspace" status --short)" ]; then
  echo "Bootstrap changed tracked files." >&2
  exit 1
fi

os_version=$(. /etc/os-release && printf '%s' "$VERSION_ID")
kernel=$(uname -srvo)
"$workspace/.tools/node/bin/node" \
  "$workspace/tools/bootstrap/write-acceptance-evidence.mjs" \
  --platform ubuntu-24.04 \
  --output "$evidence_output" \
  --tested-commit "$tested_commit" \
  --cold-ms "$cold_ms" \
  --offline-ms "$offline_ms" \
  --idempotent-ms "$idempotent_ms" \
  --probe-exit "$probe_exit" \
  --os-version "$os_version" \
  --kernel "$kernel" \
  --wsl-version 2.7.11.0

printf 'PASS_LINUX_ACCEPTANCE commit=%s cold_ms=%s offline_ms=%s idempotent_ms=%s probe_exit=%s\n' \
  "$tested_commit" "$cold_ms" "$offline_ms" "$idempotent_ms" "$probe_exit"
