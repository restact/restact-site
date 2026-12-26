#!/bin/bash
# Stage by default. Only an explicit --upgrade-live can switch a running live trial.
set -euo pipefail
[[ $EUID == 0 && $(uname -m) == x86_64 && -x /opt/restact/node/bin/node ]] || exit 1
cd -- "$(dirname -- "$0")"
if (( $# )); then
  [[ $# == 2 && $1 == --upgrade-live && $2 =~ ^https://[a-z0-9.-]+$ ]] || exit 2
  origin=$2
  unit=restact-acorn.service
  dir=/etc/systemd/system/$unit.d
  live=$dir/live.conf
  previous=$(systemctl show "$unit" -p WorkingDirectory --value)
  [[ $previous =~ ^/opt/restact/releases/acorn\.[a-zA-Z0-9]+/site$ && -f $live && ! -L $live ]] || exit 1
  probe() {
    runuser -u restact-acorn -- /opt/restact/node/bin/node "$1/ops/acorn/probe.mjs" "$origin" live 8788
  }
  probe "$previous"
fi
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

if (( $# )); then
  # Only switch site builds that use the same pinned engine and service.
  old=${previous%/site}
  for path in engine/restactd engine/js_runner.wasm site/ops/acorn/restact-acorn.service; do
    cmp "$old/$path" "$base/$path"
  done
  [[ $(systemctl show "$unit" -p WorkingDirectory --value) == "$previous" ]] || exit 1
  grep -Fxq "WorkingDirectory=$previous" "$live"
  backup=$(mktemp -d "$dir/upgrade.XXXXXXXX")
  cp "$live" "$backup/previous"
  sed "s!$old!$base!g" "$live" > "$backup/next"
  ready() {
    for _ in {1..12}; do
      if probe "$1" >/dev/null 2>&1; then return 0; fi
      sleep 1
    done
    return 1
  }
  rollback() {
    trap - EXIT INT TERM HUP
    echo 'Upgrade failed. Restoring previous live release.' >&2
    mv -T "$backup/previous" "$live"
    systemctl daemon-reload
    systemctl restart "$unit"
    ready "$previous" || echo 'Check the service before retrying.' >&2
  }
  trap rollback EXIT
  trap 'exit 1' INT TERM HUP
  mv -T "$backup/next" "$live"
  systemd-analyze verify "/etc/systemd/system/$unit"
  systemctl daemon-reload
  systemctl restart "$unit"
  [[ $(systemctl show "$unit" -p WorkingDirectory --value) == "$base/site" ]]
  ready "$base/site"
  trap - EXIT INT TERM HUP
  unlink "$backup/previous"
  rmdir "$backup"
  echo 'Live site upgraded. Reload the issue tracker to start a fresh session.'
fi
