# Hosting Acorn

The [public exercise](https://restact.org/issues/?implement=122) starts at
`restact.org` and checks `demo.restact.org` before opening the live editor.
The public launcher verifies new projects with Turnstile. Visitors can
also [use the guided version](https://restact.org/issues/?implement=122&guided=1)
without contacting the demo host.

For the running service, see [usage reports](#optional-daily-usage-report),
[abuse reports](#respond-to-a-report), [pause or rollback](#pause-or-roll-back)
and [upgrade precautions](RUNTIME.md#upgrade-an-active-live-trial).

**On a fresh host, start in guided mode with access restricted to testers.** The base service
only serves preset examples. Enabling uploads and linking to the demo from
the public site are separate steps. Every restart ends all projects and reader links.

Route the hostname through one tunnel to one supervised launcher. The browser
gets HTML, assets, session requests and `/act/` from the same origin. Only
the launcher talks to restactd. A second launcher wouldn’t know about the
first one’s cookies, reader links or quotas.

Prepare [SSH, the firewall, updates and monitoring](../host/README.md) before
deployment. Enable the optional service checks as each component comes online.

For a fresh host, follow the [private guided deployment](PRIVATE.md) through
the dashboard-managed tunnel. The manual procedure below also supports
a locally managed tunnel. Choose one connector setup per host.

## 1. Start guided on loopback

Use Linux with systemd, cgroup v2 and support for the required restactd worker
confinement. Check that the installed Node 24 binary is at `/opt/restact/node/bin/node`.
Use a dedicated, unprivileged system account and group named `restact-acorn`,
with no login. Keep deployed files root-owned and readable by the service.
Do the [build and local checks](../../TRACKER.md#run-it) as a build user.
Keep the guided files in place for rollback. [Stage and test a separate
live candidate](RUNTIME.md) before enabling edits.

| Path on the VPS | Contents |
|---|---|
| `/opt/restact/site` | Website checkout and verified `dist/` from `pnpm verify` with `PUBLIC_ACORN_LIVE` unset |
| `/opt/restact/releases/acorn.*/` | Separate live candidates, each with a website, matched host and runner, JWT dependency and checksums |

Only live deployments need a release directory. Check file permissions
and symlinks from the service account. Its home directories are hidden.
From `/opt/restact/site` on the trial host, with no live drop-in installed, run

```sh
sudo install -m 0644 ops/acorn/restact-acorn.service /etc/systemd/system/
sudo systemd-analyze verify /etc/systemd/system/restact-acorn.service
sudo systemctl daemon-reload
sudo systemctl enable --now restact-acorn.service
/opt/restact/node/bin/node ops/acorn/probe.mjs https://demo.restact.org guided 8788
```

The probe sends the public Host to loopback. It checks the tracker HTML,
an anonymous GET to the verb, cache and indexing headers and absence of
session state. It never starts a project or tests JavaScript execution.

The [service sandbox](https://man7.org/linux/man-pages/man5/systemd.exec.5.html)
uses a private 512 MiB temporary filesystem for the store and compilation
cache. The trial caps the group at 3 GiB RAM, three CPUs and 256 tasks to
leave headroom on a four-vCPU, 8 GiB host. Check actual cgroup limits and
set a journal size and retention budget. Remeasure under these limits.
Do not disable confinement to work around a failed startup.

## 2. Connect the private hostname

1. Restrict the demo hostname to testers before routing DNS. Keep inbound
   application ports closed. Place the tunnel credential outside either
   checkout, readable only by the connector account. For a locally managed
   tunnel, replace both UUIDs in [the template](cloudflared.yml.example).
   Preserve Host, Origin, cookies, query strings and Authorization. Keep
   HTTPS at the edge and the local hop on the same machine.
2. With that file as the connector's default [tunnel configuration](https://developers.cloudflare.com/cloudflare-one/networks/connectors/cloudflare-tunnel/do-more-with-tunnels/local-management/configuration-file/),
   run `cloudflared tunnel ingress validate` and
   `cloudflared tunnel ingress rule https://demo.restact.org/issues/`.
   Check that an unrelated hostname hits the 404 rule. Route only the
   demo hostname. Leave the static site's DNS and Worker routes alone.
3. Set a [cache rule](https://developers.cloudflare.com/cache/how-to/cache-rules/settings/)
   to bypass cache for the entire demo hostname. HTML can indicate that a
   browser has an active project. The public site uses Cloudflare Web
   Analytics for page visits and timing. Avoid other HTML rewriting,
   additional analytics scripts and request body or header logging.
   Check the beacon with dummy values after edge configuration changes.
   Keep code, credentials, verification proofs and reader links out of
   measurements. Keep project counts on the host.
4. Test an [edge rate limit](https://developers.cloudflare.com/waf/rate-limiting-rules/)
   for `/_issuetracker` and paths starting with `/act/`. Check which fields
   your plan supports. On a path-only rule check for other services using
   the same paths across the zone. Start with a private trial of 60 requests
   per IP per 10 seconds and check shared networks before tightening it.
   Keep the [launcher limits](../../TRACKER.md#admission-and-overload) active.
5. Check the guided exercise through the tunnel in an authorized browser.
   The probe without the port uses public HTTPS. It intentionally rejects
   redirects and cookies, so a tester login gate can prevent that check.
   Keep the gate and inspect the responses in DevTools during the trial.

## 3. Enable a private live trial

Register a Turnstile widget for the exact demo hostname. Allow the widget
and outbound [Siteverify](https://developers.cloudflare.com/turnstile/get-started/server-side-validation/).

### First activation from guided mode

Confirm that signed-out visitors reach Access on both the page and the verb,
then verify a signed-in visit reaches the guided site through the new tunnel.
Use a [rehearsed release](RUNTIME.md). Review the [activation helper](enable-live.sh)
and [template](live.conf.example). From the website checkout, copy both to a
new private directory on the verified host and compare SHA-256 digests before
running the helper.

```bash
remote=$(ssh demo-vps 'mktemp -d "$HOME/restact-live.XXXXXXXX"') &&
scp ops/acorn/{enable-live.sh,live.conf.example} "demo-vps:$remote/" &&
printf '%s\n' "$remote" &&
(cd ops/acorn && sha256sum enable-live.sh live.conf.example)
```

In that directory on the VPS, set `base` to the verified absolute release path
and `origin` to the exact HTTPS origin currently serving the guided site.

```bash
sha256sum enable-live.sh live.conf.example
```

After confirming the hashes match, run

```bash
sudo bash ./enable-live.sh "$base" "$origin"
```

Enter the site key and then the secret at the hidden prompts. Only the site
key appears in the browser. The helper verifies the candidate and guided
listener, refuses existing live files, installs a systemd credential and
restarts the launcher. If activation or the live probe fails, it attempts
to return to guided mode. Leave the hostname override in place.

A passing probe checks the page and anonymous verb response. Verify the
real keys in an authorized browser. Reload the page, run the original, then
apply issue 122 and confirm that #123 moves ahead of #124. If the challenge
or save fails, [pause the trial](#pause-or-roll-back) before troubleshooting.

### Manual configuration

For a manual installation, create a root-only `/etc/restact` directory.
Put the raw secret on one line in
`turnstile.secret` with mode 0600. systemd supplies it as a credential.
Create `/etc/restact/acorn.env` with just these two values, replacing both
placeholders. Compare the component with the trusted build before deployment.

```ini
ACORN_TURNSTILE_SITE_KEY=<public site key>
RESTACT_JS_RUNNER_SHA=<64 lowercase hex digits from the release>
```

Only after verifying the Access gate, prepare `live.conf` from the
[template](live.conf.example) as described in the [rehearsal guide](RUNTIME.md#prepare-a-future-live-configuration).
Review the paths and runner digest. From the directory containing that file, run

```sh
sudo install -D -m 0644 live.conf /etc/systemd/system/restact-acorn.service.d/live.conf &&
sudo systemd-analyze verify /etc/systemd/system/restact-acorn.service &&
sudo systemctl daemon-reload &&
sudo systemctl restart restact-acorn.service &&
cd /opt/restact/site &&
/opt/restact/node/bin/node ops/acorn/probe.mjs https://demo.restact.org live 8788
```

The first live operation starts the engine. A green probe alone cannot
confirm worker startup, Turnstile or correct permissions. Once the browser
save works, [enable the live checks](../host/README.md#monitor-the-live-demo)
for a dedicated dashboard-managed tunnel. Review the expected Access
mode again when opening the demo to the public.

## Optional daily usage report

The public launcher has [usage counters](usage.mjs) enabled. On a new
deployment, publish the [privacy page](../../src/pages/privacy.mdx) before
enabling them. They require live mode and a dedicated state directory.
There is no reporting URL. Browser-only actions such as downloading a
file or applying a guided preset stay uncounted.

For a live release with `usage.mjs`, add the following to
`/etc/systemd/system/restact-acorn.service.d/usage.conf`. Keep the base
unit and the existing live configuration unchanged.

```ini
[Service]
StateDirectory=restact-acorn-usage
StateDirectoryMode=0700
```

Run `sudo systemctl daemon-reload` before the next planned upgrade.
The new setting takes effect on restart. Restarting ends current projects
and reader links. After activation, check the report locally on the VPS.

```sh
site=$(systemctl show restact-acorn.service -p WorkingDirectory --value)
sudo -u restact-acorn /opt/restact/node/bin/node "$site/ops/acorn/usage.mjs" 7
```

Choose 1–30 UTC calendar days including today. The default is seven.
Activity belongs to the day a session opened, even across midnight.
Conversion divides sessions with a successful write by sessions started.
A new view and a restore each count as writes. Running the rule is a
separate step. Failed executions count 422 responses from running a rule,
excluding failed uploads, busy responses and expired links. A link counts
as used on its first successful read, even if the editor opened it.
Sessions and links do not identify distinct people.

One launcher writes `/var/lib/restact-acorn-usage/usage.json` (0600).
It replaces the snapshot at most once a minute during service and flushes
on orderly shutdown. A crash can lose the last interval. Storage errors
can leave gaps. A malformed file disables counting until repaired and
restarted. Successful snapshots drop days older than the 30-day window.
Exclude the directory from backups. To retire collection, remove just
`usage.conf`, reload systemd, restart between sessions and delete the
old counter file and any leftover `usage.json.next`.

## Respond to a report

Ask for the 20-character reference under **Report abuse** and a short
description. The editor and reader see the same reference. It grants no
access. Check aggregate counts and revoke from the host, substituting the
reference supplied privately.

```sh
site=$(systemctl show restact-acorn.service -p WorkingDirectory --value)
sudo -u restact-acorn /opt/restact/node/bin/node "$site/ops/acorn/operator.mjs" status
```

To revoke the reported project, run the following in the same shell
with its actual reference.

```sh
sudo -u restact-acorn /opt/restact/node/bin/node "$site/ops/acorn/operator.mjs" revoke 0123456789abcdef0123
```

The socket lives under `/run/restact-acorn/` with a private parent directory.
`revoked` means cleanup finished. `retiring` means access has ended and
cleanup is pending. Any active operation finishes and its result is discarded.
If deletion fails, the launcher retries after one second, doubling the delay
up to 30 seconds. The copy counts against capacity until deletion succeeds
or the host confirms the object is already gone.
`absent` means the session is already gone or the reference is unknown.
Check the copy count and service logs if cleanup fails. Revocation covers
one temporary project. A visitor can still complete a fresh challenge.

## Pause or roll back

For widespread abuse or suspected compromise, restrict traffic at the edge
and stop the demo service first. For an ordinary pause, remove just the live
drop-in and restart in guided mode.

```sh
sudo mv /etc/systemd/system/restact-acorn.service.d/live.conf /etc/restact/live.conf.disabled
sudo systemctl daemon-reload
sudo systemctl restart restact-acorn.service
/opt/restact/node/bin/node ops/acorn/probe.mjs https://demo.restact.org guided 8788
```

If the host is down, new visits from the public site automatically stay
in guided mode. The [explicit guided link](https://restact.org/issues/?implement=122&guided=1)
skips the check. For a longer pause, rebuild the static site without
`PUBLIC_ACORN_LIVE` to remove live invitations and stop checking the VPS.
Restore a known-good site, engine and component together. Repeat private
checks before reopening.

## First visits during an outage

Keep Access on the whole hostname throughout private testing. Leave
`PUBLIC_ACORN_LIVE` unset on the VPS. When approved for public traffic,
deploy the updated launcher first. From outside the tunnel, check that
`GET https://demo.restact.org/_issuetracker/ready` returns 204, no cookie,
`Cache-Control: no-store` and `Access-Control-Allow-Origin: https://restact.org`.
An Access login redirect will keep visitors in the guided exercise.

On the public build, the browser opens the static tracker first. It waits
up to 2.5 seconds for that credential-free GET. The launcher checks its
mode, restart delay and available slots without starting an engine. Only
a 204 sends the visitor to the live exercise. Capacity can change between
the check and the first save. If a request fails after the editor opens,
the draft stays put and the visitor can open a guided tab.

### Bookmarks on the demo hostname

The public site uses a [Cloudflare Single Redirect](https://developers.cloudflare.com/rules/url-forwarding/single-redirects/settings/)
on the `restact.org` zone for fresh browser visits to the old exercise URLs.
Keep the proxied tunnel DNS record in place. Use this custom expression.

```text
(http.host eq "demo.restact.org" and http.request.method eq "GET"
 and http.request.uri.path eq "/issues/"
 and http.request.uri.query in {"" "implement=122" "implement=114" "implement=119"}
 and any(http.request.headers["sec-fetch-mode"][*] eq "navigate")
 and not (http.cookie contains "__Host-acorn="))
```

Choose **Static**, target `https://restact.org/issues/`, status **302** and
**Preserve query string**. This rule skips existing editor cookies, reader
URLs with `view`, API calls, non-navigation probes and the one-time
`&live=1` return from the static page. The launcher page clears that flag
from the address bar. Keep the exact query list to prevent redirect loops.

Test a new browser at `https://demo.restact.org/issues/?implement=114`.
Expect one redirect to the public site, then the live unanswered exercise.
Block the readiness request in DevTools and repeat from a fresh tab. Expect
the guided version of #114. Remove the block and choose **Try live again**.
Verify that the guided result survives in its tab. Disable the redirect
rule to roll back bookmark handling. The public site works independently.

## Launch checklist

- [ ] Confirm fixed monthly cost, traffic terms and log limits. Verify the
      private report contact at `/.well-known/security.txt` reaches an operator.
- [ ] Run `pnpm test:admission` and `pnpm test:tracker restactd` on the chosen
      build. Verify private upload defaults and cross-project permissions.
- [ ] Test cold start, sustained arrivals, expiry and storage pressure on
      the VPS. [Measure locally](../../TRACKER.md#measure-a-local-hosting-trial)
      and separately test the actual tunnel with normal admission enabled.
- [ ] In a clean browser, check the challenge on first run, a failed challenge
      and a retry. Verify the secure host-only cookie. Save #122, refresh raw
      JSON and see 123 replace 124. Confirm a new browser gets 124. Check
      that the edge passes JavaScript PUT and POST bodies unchanged.
- [ ] Open a reader link in a separate profile. Revoke by reference and
      verify both sessions lose that project while a second project works.
      Check for cache leaks between profiles on HTML and JSON.
- [ ] Rehearse launcher crash and restart with disposable projects. Confirm
      old links fail, workers exit, temporary storage clears and a new save
      works. Rehearse the pause and a complete tunnel outage.
- [ ] Once public access is approved, run
      `node ops/acorn/probe.mjs https://demo.restact.org live` from outside.
      Repeat the browser checks. Only then set `PUBLIC_ACORN_LIVE=1` on the
      static site's build. Run `PUBLIC_ACORN_LIVE=1 pnpm verify` and
      `node scripts/tracker/entry.mjs` with the [browser test setup](../../TRACKER.md#run-it).
      Deploy and check the homepage's live and guided links independently.
      Follow the [bookmark checks](#bookmarks-on-the-demo-hostname). Search
      indexing is a separate release decision.
