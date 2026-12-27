# Guided deployment on a private hostname

Follow these steps to give testers access to the guided demo on a clean
Ubuntu 26.04 x86-64 host. Set up [SSH, UFW and monitoring](../host/README.md) first. The guided site
runs without restactd, a JavaScript runner or Turnstile. Its presets run
in the browser. Only the launcher and the connector run on the VPS.
The static site at `restact.org` does not change.

## Protect the hostname first

In [Cloudflare Access](https://developers.cloudflare.com/cloudflare-one/access-controls/applications/http-apps/self-hosted-public-app/)
create a self-hosted application for `demo.restact.org`. Leave the path
empty so the whole host is covered, including assets, `/act/` and
`/_issuetracker`. Add one Allow policy with the individual tester emails.
Choose an identity provider or One-time PIN. Avoid public paths, Bypass
policies and overlapping applications. Check the saved policy before
publishing any route. Add a [cache bypass](https://developers.cloudflare.com/cache/how-to/cache-rules/settings/)
for the hostname. The expression is `(http.host eq "demo.restact.org")`.

## Stage and verify

Review the scripts before running them. After a clean build on Linux with
`PUBLIC_ACORN_LIVE` unset, run these from the website repository. The sample
assumes the SSH alias `demo-vps` for the administrator. Use a verified host key.

```bash
pnpm verify
pnpm test:admission
bundle=$(bash ops/acorn/pack-guided.sh)
remote=$(ssh demo-vps 'mktemp -d "$HOME/restact-guided.XXXXXXXX"')
printf '%s\n' "$remote"
scp "$bundle"/{bundle.sha256,guided.tar.gz,install-guided.sh,install-tunnel.sh,prepare-vps.sh,cloudflared.service} "demo-vps:$remote/"
```

On the VPS, change to the printed private directory and run
`bash ./prepare-vps.sh` without sudo. This verifies the transferred files
and downloads pinned binaries with SHA-256 checks. Only run reviewed
packages over trusted SSH. Checksums transferred with a package detect
corruption but do not establish authorship.

Run `sudo bash ./install-guided.sh`. This first-install script refuses to
replace an existing site, account or service. It installs a dedicated Node
runtime and a root-owned site tree, starts the launcher under a non-login
account, runs the [probe](probe.mjs) and enables the host monitor's demo
check if installed. The probe expects 200 for the page and a deliberate
503 for the paused verb. Check the binding and guided status on the VPS.

```sh
cd /opt/restact/site
ss -lnt | grep 8788
/opt/restact/node/bin/node ops/acorn/probe.mjs https://demo.restact.org guided 8788
sudo -u restact-acorn /opt/restact/node/bin/node ops/acorn/operator.mjs status
```

You can now [rehearse live execution privately](RUNTIME.md) while waiting for
Cloudflare access. The rehearsal uses its own network and leaves port 8788 alone.

## Optional temporary hostname

To try the demo on a domain you already control, use the same VPS and a
dedicated test subdomain. Use the [Cloudflare account that holds its DNS
zone](https://developers.cloudflare.com/cloudflare-one/networks/connectors/cloudflare-tunnel/routing-to-tunnel/dns/).
Check for existing records, wildcard routes and Access policies first.
Substitute the temporary hostname for `demo.restact.org` in the Access
policy, cache bypass, route, probes and visitor checks. Keep the whole host
behind Access. For live edits, restrict the [Turnstile widget](https://developers.cloudflare.com/turnstile/additional-configuration/hostname-management/)
to the test hostname. Leave `PUBLIC_ACORN_LIVE` unset on the static site.

After the initial guided installation and before adding a route, replace
the example hostname below. Review any existing service drop-ins first.
This changes the one accepted HTTPS origin and ends any current sessions.

```bash
origin=https://trial.example.com
dir=/etc/systemd/system/restact-acorn.service.d
sudo install -d -m 0755 "$dir" &&
sudo test ! -e "$dir/trial-origin.conf" &&
printf '[Service]\nEnvironment=ACORN_PUBLIC_ORIGIN=%s\n' "$origin" | sudo tee "$dir/trial-origin.conf" &&
sudo systemd-analyze verify /etc/systemd/system/restact-acorn.service &&
sudo systemctl daemon-reload &&
sudo systemctl restart restact-acorn.service &&
cd /opt/restact/site &&
/opt/restact/node/bin/node ops/acorn/probe.mjs "$origin" guided 8788
```

Verify the original Host now receives 403. Use the temporary hostname in
every probe until the override is removed. The temporary site's guided link
uses the same hostname, so it cannot cover a complete tunnel outage.

To switch back, remove the temporary tunnel route and its DNS record first.
Keep Access until the hostname no longer serves the application. If live
edits were enabled, [return to guided mode](README.md#pause-or-roll-back)
using the temporary origin in the probe. Then move `trial-origin.conf` out
of the drop-in directory, reload systemd, restart the service and repeat
the original guided probe. Old sessions and reader links expire on restart.

If the permanent zone is in another account, create its own Access policy,
tunnel and widget. Reuse the installed connector with the new token file
and restart it. The first-install script refuses to overwrite an existing
connector. Retire the test credentials and rules after the switch.

## Connect without publishing

Create a fresh [dashboard-managed tunnel](https://developers.cloudflare.com/cloudflare-one/networks/connectors/cloudflare-tunnel/get-started/create-remote-tunnel/)
named `restact-demo`. Leave it without routes. In the staging directory
run `sudo bash ./install-tunnel.sh` and paste the tunnel token at its
hidden prompt. The prompt also accepts a Linux service installation
line ending in the token and extracts only the last field. Never paste
it at a shell prompt or into a chat. Avoid running the dashboard installer
on top of this service.

The connector uses a dynamic user. Systemd reads the root-only token in
`/etc/cloudflared/restact-token` and supplies it via
[`--token-file`](https://developers.cloudflare.com/tunnel/reference/run-parameters/).
Metrics stay on loopback. Check that `curl -fsS http://127.0.0.1:20241/ready`
succeeds and the dashboard reports a healthy connector. An error here can
mean outbound TCP or UDP 7844 is blocked. Leave inbound ports closed.
Recheck readiness and `sudo /usr/local/libexec/restact-monitor` after
connector updates. If initial readiness timed out, enable the tunnel
check with `sudo touch /etc/restact-monitor/check-tunnel` once healthy.

## Publish just the protected route

Confirm Access and cache bypass first. Under the tunnel's routes add a
published application for `demo.restact.org`, all paths, service type HTTP,
URL `127.0.0.1:8788`. Leave the HTTP Host header override empty. Enable
[Protect with Access](https://developers.cloudflare.com/cloudflare-one/networks/connectors/cloudflare-tunnel/configure-tunnels/origin-parameters/#access-settings)
for this Access application so the connector verifies its token too.
Do not replace an existing DNS record without reviewing its purpose.

From a signed-out browser check that both the page and the verb require
login. In a permitted browser open
[issue 122](https://demo.restact.org/issues/?implement=122), confirm the
guided exercise loads and check for `Cache-Control: no-store` and
`X-Robots-Tag: noindex`. A signed-in GET of `/act/issues:priority` should
return the paused response. Confirm the edge does not cache it. Remove the
published route immediately if a signed-out visitor receives the demo.
Follow the [private trial checklist](README.md#launch-checklist) before
enabling live execution.

## Maintenance

Review Node and cloudflared security releases separately from Ubuntu's
automatic updates. The bundled binaries are pinned. For a refresh, verify
the [signed Node checksums](https://github.com/nodejs/node#verifying-binaries)
and the package digest from the [signed Cloudflare APT repository](https://pkg.cloudflare.com/).
Update version and checksum pairs in `prepare-vps.sh`. Prepare and verify
fresh artifacts before a maintenance window. Keep a known-good copy of
each previous version. Replace the app-specific Node binary via an atomic
rename and restart `restact-acorn.service`. Use `dpkg -i` on the verified
connector package and restart `cloudflared.service`. Recheck loopback,
readiness, the access gate and the authorized browser. A launcher restart
ends all live sessions.
