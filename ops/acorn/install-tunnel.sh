#!/bin/bash
# A dedicated remotely managed connector, with no local DNS or routing changes.
set -euo pipefail
cd -- "$(dirname -- "$0")"
[[ $EUID == 0 && -t 0 ]] || { echo 'Run with sudo in an SSH terminal.' >&2; exit 1; }
umask 077
systemctl is-active --quiet restact-acorn.service || { echo 'Start the guided service first.' >&2; exit 1; }
if [[ -e /etc/cloudflared/restact-token || -e /etc/systemd/system/cloudflared.service ]] || command -v cloudflared >/dev/null; then
  echo 'Existing connector detected. Review it before making changes.' >&2
  exit 1
fi
sha256sum -c cloudflared.sha256
read -r -s -p 'Cloudflare Tunnel token (hidden): ' token
echo
# Accept either the token or the dashboard installation line. Never execute it.
token=${token##* }
[[ $token =~ ^[A-Za-z0-9_+/=-]{80,}$ ]] || { echo 'Expected a tunnel token.' >&2; exit 1; }
install -d -m 0700 /etc/cloudflared
printf '%s' "$token" > /etc/cloudflared/restact-token
unset token
umask 022
dpkg -i ./cloudflared.deb
install -m 0644 cloudflared.service /etc/systemd/system/
systemd-analyze verify /etc/systemd/system/cloudflared.service
systemctl daemon-reload
systemctl enable --now cloudflared.service
for _ in {1..30}; do
  if curl -fs --max-time 2 http://127.0.0.1:20241/ready >/dev/null; then
    if [[ -x /usr/local/libexec/restact-monitor ]]; then
      touch /etc/restact-monitor/check-tunnel
      /usr/local/libexec/restact-monitor
    fi
    echo 'Tunnel connected. Check Access before adding any route.'
    exit 0
  fi
  sleep 2
done
echo 'Tunnel is not ready. Check its status before routing traffic.' >&2
exit 1
