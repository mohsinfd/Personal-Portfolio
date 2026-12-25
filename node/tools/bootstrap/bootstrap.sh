#!/bin/sh
set -eu

offline=0
if [ "${1:-}" = "--offline" ]; then
  offline=1
elif [ "$#" -ne 0 ]; then
  echo "Usage: tools/bootstrap/bootstrap.sh [--offline]" >&2
  exit 2
fi

repository_root=$(CDPATH= cd -- "$(dirname -- "$0")/../.." && pwd)
tools_root="$repository_root/.tools"
cache_root="$repository_root/.cache/fnd002"
mkdir -p "$tools_root" "$cache_root" "$repository_root/.cache/terraform-plugin-cache"

if [ "$(uname -s)" != "Linux" ] || [ "$(uname -m)" != "x86_64" ]; then
  echo "Unsupported platform: FND-002 accepts Linux x86_64 only." >&2
  exit 1
fi

node_url="https://nodejs.org/dist/v22.23.2/node-v22.23.2-linux-x64.tar.xz"
node_sha="d60acfe00a2932254bb0ad20e01b0d74397a0875595de719654b214f4b03f307"
java_url="https://github.com/adoptium/temurin21-binaries/releases/download/jdk-21.0.11%2B10/OpenJDK21U-jdk_x64_linux_hotspot_21.0.11_10.tar.gz"
java_sha="4b2220e232a97997b436ca6ab15cbf70171ecff52958a46159dfa5a8c44ca4de"
terraform_url="https://releases.hashicorp.com/terraform/1.15.8/terraform_1.15.8_linux_amd64.zip"
terraform_sha="d25ce7b6902013ad905db3d2eab0be4cd905887fe88b81a6171b8d5503c31f3d"
corepack_url="https://registry.npmjs.org/corepack/-/corepack-0.35.0.tgz"
corepack_sha="f62535fc7be1f77e4b12cd1e420b8542b8e895cbb14178926963a41a9232a4fe"
pnpm_url="https://registry.npmjs.org/pnpm/-/pnpm-11.4.0.tgz"
pnpm_sha="e74106a5a0eb2569f4583504420ead5fc1c263e417a3216cab1cbe0ccdcb4eae"

assert_host() {
  case "$1" in
    https://nodejs.org/*|https://registry.npmjs.org/*|https://github.com/*|https://release-assets.githubusercontent.com/*|https://objects.githubusercontent.com/*|https://releases.hashicorp.com/*)
      ;;
    *)
      echo "Unexpected download host or scheme: $1" >&2
      exit 1
      ;;
  esac
}

assert_sha() {
  actual=$(sha256sum "$1" | awk '{print $1}')
  if [ "$actual" != "$2" ]; then
    echo "SHA-256 mismatch for $(basename "$1"): expected $2, got $actual" >&2
    exit 1
  fi
}

strict_download() {
  uri=$1
  destination=$2
  expected=$3
  if [ -f "$destination" ]; then
    assert_sha "$destination" "$expected"
    return
  fi
  if [ "$offline" -eq 1 ]; then
    echo "Offline cache miss: $(basename "$destination")" >&2
    exit 1
  fi
  current=$uri
  redirects=0
  while [ "$redirects" -le 8 ]; do
    assert_host "$current"
    headers="$cache_root/download.headers"
    part="$destination.part"
    status=$(curl --silent --show-error --proto '=https' -D "$headers" -o "$part" -w '%{http_code}' "$current")
    case "$status" in
      200)
        mv "$part" "$destination"
        rm -f "$headers"
        assert_sha "$destination" "$expected"
        return
        ;;
      301|302|303|307|308)
        location=$(awk 'BEGIN{IGNORECASE=1} /^location:/ {sub(/^[^:]*:[[:space:]]*/, ""); sub(/\r$/, ""); print; exit}' "$headers")
        rm -f "$part" "$headers"
        case "$location" in
          https://*) current=$location ;;
          *) echo "Relative or missing redirect rejected: $location" >&2; exit 1 ;;
        esac
        redirects=$((redirects + 1))
        ;;
      *)
        rm -f "$part" "$headers"
        echo "Download failed with HTTP $status: $current" >&2
        exit 1
        ;;
    esac
  done
  echo "Too many redirects: $uri" >&2
  exit 1
}

safe_tar() {
  archive=$1
  destination=$2
  if tar -tf "$archive" | grep -E '(^/|(^|/)\.\.(/|$))' >/dev/null; then
    echo "Archive traversal entry rejected: $(basename "$archive")" >&2
    exit 1
  fi
  mkdir -p "$destination"
  tar -xf "$archive" -C "$destination"
}

safe_zip() {
  archive=$1
  destination=$2
  if "$java_home/bin/jar" tf "$archive" | grep -E '(^/|(^|/)\.\.(/|$))' >/dev/null; then
    echo "Archive traversal entry rejected: $(basename "$archive")" >&2
    exit 1
  fi
  mkdir -p "$destination"
  (cd "$destination" && "$java_home/bin/jar" xf "$archive")
}

strict_download "$node_url" "$cache_root/node-v22.23.2-linux-x64.tar.xz" "$node_sha"
strict_download "$java_url" "$cache_root/temurin-21.0.11+10-linux-x64.tar.gz" "$java_sha"
strict_download "$terraform_url" "$cache_root/terraform-1.15.8-linux-x64.zip" "$terraform_sha"
strict_download "$corepack_url" "$cache_root/corepack-0.35.0.tgz" "$corepack_sha"
strict_download "$pnpm_url" "$cache_root/pnpm-11.4.0.tgz" "$pnpm_sha"

node_home="$tools_root/node"
if [ ! -x "$node_home/bin/node" ]; then
  extract="$tools_root/node-extract"
  safe_tar "$cache_root/node-v22.23.2-linux-x64.tar.xz" "$extract"
  mv "$extract/node-v22.23.2-linux-x64" "$node_home"
fi
java_home="$tools_root/java"
if [ ! -x "$java_home/bin/java" ]; then
  extract="$tools_root/java-extract"
  safe_tar "$cache_root/temurin-21.0.11+10-linux-x64.tar.gz" "$extract"
  java_directory=$(find "$extract" -mindepth 1 -maxdepth 1 -type d | head -n 1)
  mv "$java_directory" "$java_home"
fi
terraform_home="$tools_root/terraform"
if [ ! -x "$terraform_home/terraform" ]; then
  safe_zip "$cache_root/terraform-1.15.8-linux-x64.zip" "$terraform_home"
  chmod 0755 "$terraform_home/terraform"
fi

node_exe="$node_home/bin/node"
npm_cli="$node_home/lib/node_modules/npm/bin/npm-cli.js"
corepack_home="$tools_root/corepack"
pnpm_home="$tools_root/pnpm"
if [ ! -x "$corepack_home/bin/corepack" ]; then
  "$node_exe" "$npm_cli" install --global --prefix "$corepack_home" "$cache_root/corepack-0.35.0.tgz" --ignore-scripts --offline --cache "$cache_root/npm"
fi
if [ ! -x "$pnpm_home/bin/pnpm" ]; then
  "$node_exe" "$npm_cli" install --global --prefix "$pnpm_home" "$cache_root/pnpm-11.4.0.tgz" --ignore-scripts --offline --cache "$cache_root/npm"
fi

chmod 0755 "$repository_root/gradlew"
export JAVA_HOME="$java_home"
export NYAYA_NODE="$node_exe"
export NYAYA_COREPACK="$corepack_home/lib/node_modules/corepack/dist/corepack.js"
export NYAYA_PNPM="$pnpm_home/lib/node_modules/pnpm/bin/pnpm.mjs"
export NYAYA_JAVA="$java_home/bin/java"
export NYAYA_TERRAFORM="$terraform_home/terraform"
export NYAYA_BOOTSTRAP_OFFLINE="$offline"
export NYAYA_LOCAL_PATH="$node_home/bin:$corepack_home/bin:$pnpm_home/bin:$java_home/bin:$terraform_home:/usr/bin:/bin"

exec "$node_exe" "$repository_root/tools/bootstrap/bootstrap.mjs"
