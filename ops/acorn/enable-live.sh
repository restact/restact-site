#!/bin/bash
# First private activation. Run from a trusted terminal after checking Access.
set +x
set -euo pipefail
umask 077
die() { echo "$*" >&2; exit 1; }
[[ $EUID == 0 && -t 0 && $# == 2 ]] || die 'Use sudo bash enable-live.sh RELEASE HTTPS_ORIGIN in an SSH terminal.'
base=$(realpath -e -- "$1")
origin=$2
[[ $base =~ ^/opt/restact/releases/acorn\.[a-zA-Z0-9]+$ && $origin =~ ^https://[a-z0-9.-]+$ ]] || die 'Check the release path and HTTPS origin.'
template=$(realpath -e -- "$(dirname -- "$0")/live.conf.example")
unit=restact-acorn.service
units=/etc/systemd/system
config=/etc/restact
live=$units/$unit.d/live.conf
node=/opt/restact/node/bin/node
probe() {
  runuser -u restact-acorn -- "$node" "$base/site/ops/acorn/probe.mjs" "$origin" "$1" 8788
}
ready() {
  for _ in {1..12}; do
    if probe "$1" >/dev/null 2>&1; then return 0; fi
    sleep 1
  done
  return 1
}
cd "$base"
[[ $(stat -c %u .) == 0 ]] || die 'Expected a root-owned release.'
sha256sum --quiet -c SHA256SUMS
cmp "$units/$unit" site/ops/acorn/restact-acorn.service
runner=$(awk '$1 == "runner" {print $2}' VERSIONS)
[[ $runner =~ ^[a-f0-9]{64}$ ]] || die 'Missing runner pin.'
echo "$runner  engine/js_runner.wasm" | sha256sum -c -
systemctl is-active --quiet "$unit"
probe guided
for file in "$live" "$config/acorn.env" "$config/turnstile.secret"; do
  [[ ! -e $file && ! -L $file ]] || die "Existing $file. Review before activation."
done
if [[ -e $config || -L $config ]]; then
  [[ -d $config && ! -L $config && $(stat -c %u:%a "$config") == 0:700 ]] || die 'Expected root-only /etc/restact.'
fi

read -rs -p 'Turnstile site key (public, input hidden): ' site
echo
read -rs -p 'Turnstile secret key (private, input hidden): ' secret
echo
# Catch a likely swap before publishing a value in the page.
[[ $site =~ ^[A-Za-z0-9_-]{16,32}$ && $secret =~ ^[A-Za-z0-9_-]{33,128}$ ]] ||
  die 'Unexpected key format. Check the order and copy each key on its own.'
if [[ ! -d $config ]]; then mkdir -m 0700 "$config"; fi
if [[ ! -d $units/$unit.d ]]; then mkdir -m 0755 "$units/$unit.d"; fi
work=$(mktemp -d "$config/activate.XXXXXXXX")
rollback() {
  trap - EXIT
  echo 'Activation failed. Restoring the guided service.' >&2
  if [[ "$work/live.conf" -ef "$live" ]]; then
    unlink "$live"
    systemctl daemon-reload
    systemctl restart "$unit"
  fi
  for name in acorn.env turnstile.secret; do
    if [[ "$work/$name" -ef "$config/$name" ]]; then unlink "$config/$name"; fi
  done
  if ready guided; then echo 'Guided mode restored.' >&2
  else echo 'Check the service before retrying.' >&2; fi
}
cleanup() {
  for name in acorn.env turnstile.secret live.conf; do
    if [[ -f $work/$name ]]; then unlink "$work/$name"; fi
  done
  rmdir "$work"
}
trap 'rollback; cleanup' EXIT
trap 'exit 1' INT TERM HUP
printf '%s\n' "$secret" > "$work/turnstile.secret"
unset secret
printf 'ACORN_TURNSTILE_SITE_KEY=%s\nRESTACT_JS_RUNNER_SHA=%s\n' "$site" "$runner" > "$work/acorn.env"
unset site
sed "s|@RELEASE@|$base|g" "$template" > "$work/live.conf"
chmod 0644 "$work/live.conf"
# Link only complete files. An existing destination always wins.
ln -T "$work/turnstile.secret" "$config/turnstile.secret"
ln -T "$work/acorn.env" "$config/acorn.env"
ln -T "$work/live.conf" "$live"
systemd-analyze verify "$units/$unit"
systemctl daemon-reload
systemctl restart "$unit"
ready live || die 'Live probe failed.'
trap - EXIT INT TERM HUP
cleanup
echo 'Private live mode ready. Verify Turnstile and a save in an authorized browser.'
