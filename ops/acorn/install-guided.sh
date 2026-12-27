#!/bin/bash
# First installation on a clean Ubuntu VPS, using a reviewed guided package.
set -euo pipefail
cd -- "$(dirname -- "$0")"
[[ $EUID == 0 ]] || { echo 'Run via sudo.' >&2; exit 1; }
umask 022
sha256sum -c guided.sha256
unit=restact-acorn.service
if [[ -e /opt/restact/site || -e /etc/systemd/system/$unit || -e /etc/systemd/system/$unit.d ]]; then
  echo 'Existing installation detected. Refusing to overwrite it.' >&2
  exit 1
fi
if getent passwd restact-acorn >/dev/null || getent group restact-acorn >/dev/null; then
  echo 'Review the existing restact-acorn user or group first.' >&2
  exit 1
fi
install -d -m 0755 /opt/restact/node/bin
install -m 0755 node /opt/restact/node/bin/node
tar --extract --gzip --file=guided.tar.gz --directory=/opt/restact --no-same-owner --no-same-permissions
chmod -R u=rwX,go=rX /opt/restact/site
useradd --system --user-group --no-create-home --home-dir /nonexistent --shell /usr/sbin/nologin restact-acorn
install -m 0644 /opt/restact/site/ops/acorn/$unit /etc/systemd/system/
systemd-analyze verify /etc/systemd/system/$unit
systemctl daemon-reload
systemctl enable --now "$unit"
cd /opt/restact/site
for _ in {1..12}; do
  if runuser -u restact-acorn -- /opt/restact/node/bin/node ops/acorn/probe.mjs https://demo.restact.org guided 8788 2>/dev/null; then
    if [[ -x /usr/local/libexec/restact-monitor ]]; then
      touch /etc/restact-monitor/check-demo
      /usr/local/libexec/restact-monitor
    fi
    echo 'Guided demo ready on 127.0.0.1:8788.'
    exit 0
  fi
  sleep 1
done
journalctl -u "$unit" --no-pager -n 12
exit 1
