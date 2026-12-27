#!/usr/bin/env bash
# One fresh cgroup per point. Run from the site root after building dist/.
set -euo pipefail
if [[ $# -lt 2 || $# -gt 4 ]]; then
  echo "usage: bash scripts/tracker/measure.sh restactd|restactd-dedicated|restact-js PROJECTS [warm|cold|turnover] [ACTIVE]" >&2
  exit 2
fi
env_args=()
for name in RESTACT_JS RESTACTD_BIN RESTACT_JS_RUNNER_WASM RESTACT_JS_RUNNER_SHA; do
  if [[ -n ${!name:-} ]]; then env_args+=("--setenv=$name"); fi
done
seconds=150
if [[ ${3:-} == turnover ]]; then seconds=480; fi
exec systemd-run --user --quiet --pipe --wait --collect --working-directory="$PWD" \
  -p CPUQuota=400% -p CPUAffinity=0-3 -p MemoryMax=3G -p MemorySwapMax=0 \
  -p TasksMax=512 -p RuntimeMaxSec="$seconds" "${env_args[@]}" \
  "$(command -v node)" --env-file-if-exists=.env.tracker.local scripts/tracker/bench.mjs "$@"
