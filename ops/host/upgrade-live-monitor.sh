#!/bin/bash
# Upgrade an installed monitor using a reviewed --inspect-live line.
set -euo pipefail
umask 077
cd -- "$(dirname -- "$0")"
config=/etc/restact-monitor
monitor=/usr/local/libexec/restact-monitor
pin=$config/check-live
[[ $EUID == 0 && $# == 1 ]] || { echo 'Usage: sudo bash upgrade-live-monitor.sh "HOST MODE FINGERPRINT"' >&2; exit 1; }
[[ -d $config && ! -L $config && $(stat -c %u:%a "$config") == 0:700 ]]
[[ -f $monitor && ! -L $monitor && -s $config/ping-url && -s $config/keys.sha256 ]]
[[ ! -L $pin && ( ! -e $pin || -f $pin ) ]]
systemctl is-active --quiet restact-monitor.timer
exec 9<"$config"
flock -n 9
read -r host mode fingerprint <<< "$1"
[[ $mode == private || $mode == public ]]
[[ $fingerprint =~ ^[0-9a-f]{64}$ ]]
candidate=$(mktemp /usr/local/libexec/.restact-monitor.XXXXXXXX)
trap 'unlink "$candidate"' EXIT
install -m 0755 monitor.py "$candidate"
observed=$(/usr/bin/python3 -I -B "$candidate" --inspect-live "$host")
[[ $observed == "$1" ]] || { echo 'Live check differs from the reviewed configuration.' >&2; exit 1; }
work=$(mktemp -d "$config/upgrade.XXXXXXXX")
printf '%s\n' "$observed" > "$work/new"
cp -p "$monitor" "$work/previous"
if [[ -f $pin ]]; then cp -p "$pin" "$work/check-live"; fi
rollback() {
  trap - EXIT
  trap '' INT TERM HUP
  if [[ -f $work/check-live ]]; then
    mv -fT "$work/check-live" "$pin"
  elif [[ -f $pin ]]; then
    unlink "$pin"
  fi
  cp -p "$work/previous" "$candidate"
  mv -fT "$candidate" "$monitor"
  echo 'Restored the previous monitor. Check the service before retrying.' >&2
}
trap rollback EXIT
trap 'exit 1' INT TERM HUP
mv -fT "$candidate" "$monitor"
mv -fT "$work/new" "$pin"
"$monitor"
systemctl start restact-monitor.service
trap - EXIT INT TERM HUP
echo "Live monitoring enabled. Previous files in $work"
