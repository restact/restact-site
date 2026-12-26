#!/bin/bash
# Rehearse the candidate in disposable network namespaces without credentials.
set -euo pipefail
here=$(realpath -e -- "$(dirname -- "$0")")
if [[ $# == 0 ]]; then
  base=$here
elif [[ $# == 2 && ($1 == --capacity || $1 == --recovery) ]]; then
  base=$(realpath -e -- "$2")
else
  echo 'Usage: check-runtime.sh [--capacity|--recovery /opt/restact/releases/acorn.XXXXXXXX]' >&2
  exit 2
fi
[[ $EUID == 0 && $base =~ ^/opt/restact/releases/acorn\.[a-zA-Z0-9]+$ ]] || exit 1
cd -- "$base"
sha256sum --quiet -c SHA256SUMS
cat VERSIONS
node=/opt/restact/node/bin/node
"$node" --version
runner=$(awk '$1 == "runner" {print $2}' VERSIONS)
[[ $runner =~ ^[a-f0-9]{64}$ ]] || exit 1
# Keep resource and filesystem restrictions aligned with restact-acorn.service.
seconds=240
rehearse() {
  systemd-run --quiet --pipe --wait --collect --working-directory="$base/site" \
    -p DynamicUser=yes -p PrivateNetwork=yes -p RuntimeMaxSec="$seconds" -p UMask=0077 \
    -p TemporaryFileSystem=/tmp:rw,nosuid,nodev,size=512M,mode=1777 \
    -p ProtectSystem=strict -p ProtectHome=yes -p PrivateDevices=yes \
    -p NoNewPrivileges=yes -p CapabilityBoundingSet= -p ProtectKernelTunables=yes \
    -p ProtectKernelModules=yes -p ProtectControlGroups=yes \
    -p 'RestrictAddressFamilies=AF_UNIX AF_INET AF_INET6' \
    -p LimitCORE=0 -p LimitNOFILE=4096 -p TasksMax=256 \
    -p MemoryHigh=2G -p MemoryMax=3G -p MemorySwapMax=0 -p CPUQuota=300% \
    --setenv=TMPDIR=/tmp --setenv=PATH=/opt/restact/node/bin:/usr/bin:/bin \
    --setenv="RESTACTD_BIN=$base/engine/restactd" --setenv="RESTACT_JS=$base/restact-js" \
    --setenv="RESTACT_JS_RUNNER_WASM=$base/engine/js_runner.wasm" \
    --setenv="RESTACT_JS_RUNNER_SHA=$runner" "$node" "$@"
}
if [[ ${1:-} == --recovery ]]; then
  # Forward the test source to the isolated Node process, never to the active service.
  rehearse --input-type=module - < "$here/check-recovery.mjs"
  exit 0
fi
if [[ ${1:-} == --capacity ]]; then
  # Keep the copy limit fixed as client concurrency changes.
  for active in 4 8; do
    echo "64 private copies, $active active clients"
    rehearse scripts/tracker/bench.mjs restactd 64 warm "$active"
  done
  echo '12 expiry waves, 4 continuing editors and 16 abandoned projects per wave'
  seconds=480
  rehearse scripts/tracker/bench.mjs restactd 20 turnover 4
  echo 'Private capacity checks passed. The active service is unchanged.'
  exit 0
fi
rehearse --input-type=module -e "import {checkPermissions} from './scripts/tracker/permissions.mjs'; await checkPermissions()"
rehearse --test scripts/tracker/admission.test.mjs
rehearse scripts/tracker/bench.mjs restactd 8 warm 4
echo 'Private runtime checks passed. The active service is unchanged.'
