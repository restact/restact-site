#!/bin/bash
# Run as root from a reviewed copy of this directory on the Ubuntu VPS.
set -euo pipefail
cd -- "$(dirname -- "$0")"
umask 077
config=/etc/restact-monitor
monitor=/usr/local/libexec/restact-monitor
keys=/home/administrator/.ssh/authorized_keys
[[ $EUID == 0 && -t 0 ]] || { echo 'Run with sudo in an SSH terminal.' >&2; exit 1; }
install -d -m 0700 "$config"
install -D -m 0755 monitor.py "$monitor"
install -m 0644 restact-monitor.{timer,service} /etc/systemd/system/
systemd-analyze verify /etc/systemd/system/restact-monitor.{timer,service}
systemctl daemon-reload
if [[ ! -e $config/keys.sha256 ]]; then
  [[ -f $keys && ! -L $keys && -s $keys ]] || exit 1
  ssh-keygen -lf "$keys"
  read -r -p 'Only expected administrator keys above? [y/N] ' answer
  [[ $answer == y ]] || exit 1
  sha256sum "$keys" | cut -d' ' -f1 > "$config/keys.sha256"
fi
[[ -e $config/installed ]] || touch "$config/installed"
"$monitor"
if [[ ! -s $config/ping-url ]]; then
  "$monitor" --set-url
fi
if ! systemctl start restact-monitor.service; then
  journalctl -u restact-monitor.service -n 12 --no-pager
  exit 1
fi
systemctl enable --now restact-monitor.timer
systemctl list-timers restact-monitor.timer --no-pager
