#!/bin/bash
# Run in a private directory as the unprivileged deployment user.
set -euo pipefail
cd -- "$(dirname -- "$0")"
[[ $EUID != 0 && $(uname -m) == x86_64 ]] || { echo 'Use a normal account on Linux x86_64.' >&2; exit 1; }
umask 077
sha256sum -c bundle.sha256
# Update the pins together after checking Node release signatures and the
# signed Cloudflare APT index. No external install scripts run as root.
version=v24.24.0
node_sha=e18f625c59096773a08eabc889e41a9b44a265478ca3ad36441b66f8216dde17
cloudflared_version=2026.12.2
cf_sha=a260a36f2ca67f64f71c8cdfda0e1c7a5c8bc32c6da0bb186f4a3e4481a11ac9
curl -fsS --proto '=https' --max-time 180 \
  "https://nodejs.org/dist/$version/node-$version-linux-x64.tar.xz" -o node.tar.xz
echo "$node_sha  node.tar.xz" | sha256sum -c -
tar xJf node.tar.xz --strip-components=2 "node-$version-linux-x64/bin/node"
sha256sum guided.tar.gz node > guided.sha256
curl -fsS --proto '=https' --max-time 180 \
  "https://pkg.cloudflare.com/cloudflared/pool/main/c/cloudflared/cloudflared_${cloudflared_version}_amd64.deb" -o cloudflared.deb
echo "$cf_sha  cloudflared.deb" > cloudflared.sha256
sha256sum -c cloudflared.sha256
./node --version
