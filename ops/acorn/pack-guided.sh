#!/bin/bash
# Build a transport directory on Linux after pnpm verify.
set -euo pipefail
cd -- "$(dirname -- "$0")/../.."
test -s dist/issues/index.html
if [[ -n ${PUBLIC_ACORN_LIVE:-} ]] || grep -q 'name="tracker-runtime"' dist/issues/index.html; then
  echo 'Rebuild with PUBLIC_ACORN_LIVE unset.' >&2
  exit 1
fi
umask 077
out=$(mktemp -d)
mkdir -p "$out/site"
git rev-parse HEAD > "$out/site/REVISION"
cp -R --parents dist package.json src/lib/issues.ts scripts/club/runtime.mjs \
  scripts/tracker/{admission,project,server,shared}.mjs \
  ops/acorn/{launcher,operator,probe,usage}.mjs ops/acorn/restact-acorn.service "$out/site/"
if [[ -n $(find "$out/site" -type l -print -quit) ]]; then
  echo 'Unexpected symlink. Review the build before deployment.' >&2
  exit 1
fi
tar -C "$out" -czf "$out/guided.tar.gz" site
cp ops/acorn/{install-guided.sh,install-tunnel.sh,prepare-vps.sh,cloudflared.service} "$out/"
(cd "$out" && sha256sum guided.tar.gz install-guided.sh install-tunnel.sh prepare-vps.sh cloudflared.service > bundle.sha256)
echo "$out"
