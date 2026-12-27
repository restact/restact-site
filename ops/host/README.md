# Ubuntu demo host

Use this guide to prepare a dedicated VPS for the demo. It assumes Ubuntu
Server 26.04 LTS with systemd, OpenSSH on TCP 22 and an administrator with
sudo. If your image uses a different account name or home directory, update
the SSH limits, installer and monitor together. Work
from a reviewed copy of this directory. The monitor uses system Python 3,
the system CA store and Ubuntu tools. It opens no inbound ports.

## Access and updates on a fresh host

Keep an existing SSH session open. Verify the host key independently, change
the provider password, and test two independent keys, including a recovery
key stored off the server. Confirm that sudo works in the second session.
Check for earlier drop-ins or Match blocks. The first effective value wins
for most [OpenSSH settings](https://ubuntu.com/server/docs/how-to/security/openssh-server/).

On a fresh server with no conflicting files, run

```sh
sudo install -m 0644 00-restact-*.conf /etc/ssh/sshd_config.d/
sudo sshd -t && sudo sshd -T | grep -Ei '^(allowusers|pubkeyauthentication|passwordauthentication|permitrootlogin|kbdinteractiveauthentication|x11forwarding|allowagentforwarding|maxauthtries|maxstartups|logingracetime) '
```

Compare the result to both files, then run `sudo systemctl reload ssh.service`.
Test a **new** connection with `ssh -o ControlPath=none -o IdentitiesOnly=yes -i ~/.ssh/id_ed25519 administrator@HOST`.
If the client offers too many keys, select the correct identity explicitly.
If validation or access fails, use the existing session to move the new files
out of the include directory, validate again and reload. Do not close the
working connection until a new one succeeds.

For an inactive UFW with no existing rules, check `sudo ufw show added`
and ensure IPv6 is enabled in `/etc/default/ufw`. Allow SSH first. Arrange
an automatic rollback before enabling the firewall.

```sh
sudo ufw allow 22/tcp &&
sudo ufw default deny incoming &&
sudo ufw default allow outgoing &&
sudo systemd-run --unit=ufw-rollback --on-active=10min /usr/sbin/ufw disable &&
sudo ufw enable
```

Reconnect in a fresh terminal. Within ten minutes, run
`sudo systemctl stop ufw-rollback.timer && sudo ufw status verbose`.
Confirm only SSH is allowed inbound over IPv4 and IPv6. Run
`sudo apt update --error-on=any && sudo apt upgrade` and review the package
changes. Wait for completion before enabling daily updates.

```sh
sudo install -m 0644 99-restact-security /etc/apt/apt.conf.d/
sudo systemctl unmask apt-daily.timer apt-daily-upgrade.timer
sudo systemctl enable --now unattended-upgrades.service apt-daily.timer apt-daily-upgrade.timer
apt-config dump | grep -E '^APT::Periodic|^Unattended-Upgrade::(Allowed-Origins|Automatic-Reboot)'
systemctl list-timers 'apt-daily*'
sudo dpkg --audit
sudo sshd -t
```

Verify Ubuntu's [security origins](https://ubuntu.com/server/docs/how-to/software/automatic-updates/).
Reboot during a maintenance window when `/run/reboot-required` exists.
After reconnecting check `uname -r`, `sudo ufw status verbose`,
`systemctl --failed` and `sudo ss -lntup`.

## Install and test alerts

1. Create one [Healthchecks.io check](https://healthchecks.io/docs/) on a
   simple five-minute schedule with five minutes of grace. Enable a verified
   email integration. Keep the UUID ping URL private. Anyone with it can
   report false results.
2. Copy these files to a private directory on the server. Run
   `python3 -B -m unittest` there for offline tests. Review the files, then
   run `sudo bash ./install.sh` in a terminal. Compare every printed key
   fingerprint with your independent records before answering `y`.
   Paste the ping URL at the hidden prompt. Reinstalling preserves the key
   baseline, initial installation time, secret and optional checks.
3. Confirm a success in the dashboard. Send a deliberate failure with
   `sudo /usr/local/libexec/restact-monitor --test-alert`. Verify the email
   and the recovery at the next scheduled healthy check. For a full outage
   test, temporarily stop the timer, wait through the period and grace,
   then enable it again and run the service. Keep SSH access throughout.

The timer starts the monitor every five minutes and shortly after boot.
Root access is needed to inspect UFW, SSH and the protected key baseline.
The root-only directory `/etc/restact-monitor` stores the ping URL and
baseline. To rotate the URL, run
`sudo /usr/local/libexec/restact-monitor --set-url` followed by
`sudo systemctl start restact-monitor.service`.

A healthy check sends an empty HTTPS POST. A problem sends fixed labels to
the [failure endpoint](https://healthchecks.io/docs/http_api/). The service
exits nonzero on an unhealthy result or failed delivery. A missed heartbeat
alerts after about ten minutes from the last ping. Healthchecks sees the
source IP, timing and labels. Logs, host credentials and key material stay
local. A compromised root account can forge pings. Use a separate external
HTTP check after deployment to monitor the actual visitor path.

## Investigate an alert

```sh
sudo /usr/local/libexec/restact-monitor
sudo journalctl -u restact-monitor.service -n 30 --no-pager
systemctl list-timers restact-monitor.timer
```

The first command runs locally without sending a ping. A label ending
in `-error` means the check itself failed. A simultaneous outage can mask
other failures while the single check is already down.

| Label | What to inspect |
|---|---|
| Missing heartbeat | Host, timer, DNS, HTTPS connectivity, secret and delivery errors |
| ssh-policy | Effective global SSH login and forwarding policy plus socket or service status. Also review any Match blocks manually. |
| authorized-keys | Changes to the administrator key file or unsafe write permissions. Review every line before accepting an intentional change. |
| firewall | Active UFW, startup flag and default incoming deny. Review individual exceptions with `sudo ufw status verbose`. |
| updates | APT timer state, daily configuration and last service results |
| updates-overdue | Update or upgrade success stamps older than 72 hours, with an initial 72-hour grace. Check APT logs and `/var/log/unattended-upgrades/`. |
| reboot-overdue | Pending reboot for at least seven days. Schedule it and verify access afterwards. |
| disk | Root filesystem at or above 80% used. Check logs and storage growth. |
| memory-pressure, oom | Full memory stalls at least 10% over five minutes or a kernel OOM event in this boot in the last 15 minutes |
| demo, tunnel | Inactive unit or at least three scheduled restarts in 15 minutes. The tunnel also requires local readiness. |
| demo-memory | Acorn's current service memory is at or above systemd MemoryHigh (2 GiB by default). Check project counts, workers and temporary storage. |
| demo-exits | At least three engine exits or cleanup failures in the last 15 minutes. Check the Acorn journal. |
| demo-config | Check the format and permissions of the live settings file. |
| demo-http | The local tracker or anonymous verb probe failed. Check the origin, live configuration and listener. |
| demo-runtime | Check the local operator socket and engine status. Launch backoff or a mode change triggers this alert. An idle engine is normal. |
| demo-route | Check tunnel identity, ingress, Access settings, DNS, TLS and the expected signed-out response. |

For an intentional key rotation test the new login, review the file and
compare all fingerprints first. Then refresh the baseline explicitly.

```sh
ssh-keygen -lf ~/.ssh/authorized_keys
sha256sum ~/.ssh/authorized_keys | cut -d' ' -f1 | sudo tee /etc/restact-monitor/keys.sha256 >/dev/null
sudo systemctl start restact-monitor.service
```

## Enable application checks at deployment

After the [Acorn service](../acorn/README.md) is running, use
`sudo touch /etc/restact-monitor/check-demo`. For the tunnel, bind
the metrics listener to `127.0.0.1:20241` in the cloudflared configuration,
confirm [readiness](https://developers.cloudflare.com/tunnel/reference/useful-commands/)
with `curl -fsS http://127.0.0.1:20241/ready`, then run
`sudo touch /etc/restact-monitor/check-tunnel`. Run the local check again.
Remove the corresponding marker when retiring a service.

### Monitor the live demo

The five-minute host check can also verify a dedicated, dashboard-managed
Acorn tunnel after you confirm the route and complete a browser save.
Keep the guided site and its `ops/acorn/probe.mjs` installed. The probe
runs as `restact-acorn` and expects the live editor, cache protections and
a 410 for an anonymous verb call on loopback. It never submits a challenge
or creates a project.

On the VPS, from a reviewed copy of this directory, run

```sh
python3 -B -m unittest
python3 -I -B monitor.py --inspect-live demo.restact.org
```

Inspect the result before installing. Expect the exact hostname, `private`
while testing or `public` after opening the demo, and a fingerprint of the
tunnel ID, Access team and audience. Verify the tunnel and Access settings
in the dashboard independently. The fingerprint detects later changes to
the accepted configuration. A connector restart can change the replica ID
without changing this fingerprint.

Copy the entire verified line as one quoted argument below.

```sh
sudo bash upgrade-live-monitor.sh 'demo.restact.org private FINGERPRINT'
```

This updates just the monitor and its root-only `check-live` file. The
timer, key baseline and Healthchecks URL stay in place. The script runs
a local check first, then the normal scheduled service once. It restores
the previous monitor and live settings on failure. The same command with
a newly reviewed line handles an intentional change of tunnel or access
mode. Investigate unexpected drift before accepting a new fingerprint.

During a planned pause in guided mode, move `check-live` aside and keep
`check-demo` and `check-tunnel` enabled. Restore the file when the live
service is back and run the monitor again. If left enabled it will alert
on a switch to guided mode.

The connector must serve all paths for just this hostname on
`http://127.0.0.1:8788` with no Host override, followed by a 404 fallback.
The monitor uses the local cloudflared diagnostics at `/config` and
`/diag/tunnel`. Recheck their format after connector upgrades. In private
mode, signed-out requests to the homepage, exercise, verb and session
endpoint must redirect to the expected team's Access login. In public
mode the same read-only probe used on loopback runs over HTTPS too.

These checks run from the VPS. They cannot validate the entire login,
Turnstile or JavaScript execution path. Repeat a real save after a release.

## Retire monitoring

To stop monitoring, disable the timer with
`sudo systemctl disable --now restact-monitor.timer` and pause the
external check. Retire its URL when decommissioning the VPS.
