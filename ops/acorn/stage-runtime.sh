#!/bin/bash
# Install a new candidate only. Never switch the active service.
set -euo pipefail
[[ $EUID == 0 && $(uname -m) == x86_64 && -x /opt/restact/node/bin/node ]] || exit 1
cd -- "$(dirname -- "$0")"
sha256sum -c runtime.sha256
umask 022
install -d -m 0755 /opt/restact/releases
base=$(mktemp -d /opt/restact/releases/acorn.XXXXXXXX)
echo "Candidate: $base"
tar -xzf runtime.tar.gz -C "$base" --no-same-owner --no-same-permissions
cd "$base"
sha256sum --quiet -c SHA256SUMS
chmod -R u=rwX,go=rX .
bash ./check-runtime.sh
